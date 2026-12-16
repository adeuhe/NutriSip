import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {
  parseOcrNumber,
  parseServingsPerContainer,
  validateOcrEvidence,
} from './ocrValidation';

export { parseOcrNumber, parseServingsPerContainer, validateOcrEvidence };

const GEMINI_API_KEY_STORAGE = 'nutrisip_gemini_api_key';
const LEGACY_ASYNC_KEY = '@nutrisip_gemini_api_key';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_BASE64_LENGTH = 5 * 1024 * 1024; // ~5 MB base64 limit
const REQUEST_TIMEOUT_MS = 20000;

function getGeminiEndpoint() {
  const model = (process.env.EXPO_PUBLIC_GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

const logDevError = (msg, err) => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.error(msg, err);
  }
};

export async function getGeminiApiKey() {
  const envKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (envKey && envKey.trim().length > 0) {
    return envKey.trim();
  }
  try {
    if (Platform.OS !== 'web' && SecureStore?.getItemAsync) {
      const secureVal = await SecureStore.getItemAsync(GEMINI_API_KEY_STORAGE);
      if (secureVal && secureVal.trim()) return secureVal.trim();
    }
    const saved = await AsyncStorage.getItem(LEGACY_ASYNC_KEY);
    return saved ? saved.trim() : '';
  } catch (e) {
    logDevError('Error reading Gemini API key:', e);
    return '';
  }
}

export async function saveGeminiApiKey(apiKey) {
  try {
    const trimmed = (apiKey || '').trim();
    if (Platform.OS !== 'web' && SecureStore?.setItemAsync) {
      if (!trimmed) {
        await SecureStore.deleteItemAsync(GEMINI_API_KEY_STORAGE);
        await AsyncStorage.removeItem(LEGACY_ASYNC_KEY);
      } else {
        await SecureStore.setItemAsync(GEMINI_API_KEY_STORAGE, trimmed);
        await AsyncStorage.removeItem(LEGACY_ASYNC_KEY);
      }
      return true;
    }

    if (!trimmed) {
      await AsyncStorage.removeItem(LEGACY_ASYNC_KEY);
    } else {
      await AsyncStorage.setItem(LEGACY_ASYNC_KEY, trimmed);
    }
    return true;
  } catch (e) {
    logDevError('Error saving Gemini API key:', e);
    return false;
  }
}

const FIELD_SCHEMA = {
  type: 'OBJECT',
  properties: {
    value: { type: 'NUMBER', nullable: true },
    unit: { type: 'STRING', nullable: true },
    rawText: { type: 'STRING', nullable: true },
  },
  required: ['value', 'unit', 'rawText'],
};

const OCR_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    imageContent: {
      type: 'STRING',
      enum: ['NUTRITION_TABLE', 'FRONT_OF_PACK', 'NO_TEXT', 'OTHER'],
    },
    transcription: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    productName: { type: 'STRING', nullable: true },
    servingSize: FIELD_SCHEMA,
    servingsPerContainer: FIELD_SCHEMA,
    sugar: FIELD_SCHEMA,
    sodium: FIELD_SCHEMA,
    fat: FIELD_SCHEMA,
  },
  required: [
    'imageContent',
    'transcription',
    'productName',
    'servingSize',
    'servingsPerContainer',
    'sugar',
    'sodium',
    'fat',
  ],
};

/**
 * Ekstraksi Informasi Nilai Gizi berbasis bukti (fail-closed) menggunakan Gemini Vision.
 */
export async function extractNutritionFromImage({ base64, mimeType = 'image/jpeg' }) {
  const apiKey = await getGeminiApiKey();
  if (!apiKey) {
    const err = new Error('API_KEY_MISSING');
    err.code = 'API_KEY_MISSING';
    throw err;
  }

  if (!base64 || typeof base64 !== 'string') {
    throw new Error('Data gambar base64 tidak tersedia. Silakan pilih ulang foto.');
  }

  if (base64.length > MAX_BASE64_LENGTH) {
    throw new Error('Ukuran gambar terlalu besar (maksimal ~3.7 MB). Silakan pilih atau kompres foto.');
  }

  const prompt = `Kamu adalah sistem OCR nutrisi kemasan minuman yang ketat dan berbasis bukti.
ATURAN WAJIB:
- Jika gambar polos, buram, atau tidak memiliki teks, isi imageContent="NO_TEXT", transcription=[], dan semua field null.
- DILARANG mengarang angka atau mengisi 0 jika tidak tertulis. Nilai 0 hanya sah jika foto benar-benar menulis nol (mis. "Gula 0 g").
- DILARANG memberi nama generik seperti "Minuman Kemasan"; jika nama merek/produk tidak tertulis jelas, isi productName: null.
- Untuk tiap field (servingSize, servingsPerContainer, sugar, sodium, fat), isi rawText dengan potongan teks PERSIS dari foto tempat angka dibaca. Jika tidak terbaca, semua { value: null, unit: null, rawText: null }.
- Untuk sodium, jika tertulis dalam gram (g), konversi value ke miligram (mg) dan isi unit: "g" (sesuai teks asli).`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(getGeminiEndpoint(), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: base64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: OCR_RESPONSE_SCHEMA,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gagal memanggil Gemini Vision (HTTP ${response.status}). Periksa API Key atau koneksi Anda.`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Respons OCR kosong. Pastikan foto tabel nilai gizi terlihat jelas.');
    }

    const parsed = JSON.parse(rawText);
    return validateOcrEvidence(parsed);
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Koneksi ke layanan OCR melebihi batas waktu (timeout). Periksa koneksi internet Anda.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
