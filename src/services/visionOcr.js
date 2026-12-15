import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const GEMINI_API_KEY_STORAGE = 'nutrisip_gemini_api_key';
const LEGACY_ASYNC_KEY = '@nutrisip_gemini_api_key';
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
const MAX_BASE64_LENGTH = 5 * 1024 * 1024; // ~5 MB base64 limit
const REQUEST_TIMEOUT_MS = 20000;

const logDevError = (msg, err) => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.error(msg, err);
  }
};

/**
 * Ambil API Key Gemini dari env EXPO_PUBLIC_GEMINI_API_KEY, SecureStore (native), atau AsyncStorage (web/legacy)
 */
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

/**
 * Simpan API Key Gemini ke SecureStore (native) atau AsyncStorage (web)
 */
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

const LABEL_WORDS_RE =
  /sajian\s*per\s*kemasan|servings?\s*per\s*(?:container|pack|bottle|can)|takaran\s*saji|serving\s*size|sajian|servings?|kemasan|container|pack|approx\.?|sekitar|kurang\s*lebih|ml/gi;

/**
 * Parse angka OCR dengan toleransi salah baca umum (koma desimal, spasi, O<->0, l/I<->1).
 * Mengembalikan null bila kosong atau tidak valid (tidak pernah fallback diam-diam ke 1 atau 100).
 */
export function parseOcrNumber(raw, { min = 0, max = 10000, allowZero = true } = {}) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    if (allowZero ? raw < min : raw <= min) return null;
    if (raw > max) return null;
    return raw;
  }
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text) return null;

  const cleaned = text.replace(LABEL_WORDS_RE, ' ').replace(/\s*([.,])\s*/g, '$1');
  const match = cleaned.match(/(?=.*\d)[0-9OoIl|]+(?:[.,][0-9OoIl|]+)?/);
  if (!match) return null;

  const normalized = match[0]
    .replace(/[Oo]/g, '0')
    .replace(/[lI|]/g, '1')
    .replace(',', '.');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return null;
  if (allowZero ? parsed < min : parsed <= min) return null;
  if (parsed > max) return null;
  return parsed;
}

/**
 * Parse jumlah sajian per kemasan (servingsPerContainer) dari hasil OCR / teks label.
 * Mengembalikan number (> 0) atau null jika tidak terbaca.
 */
export function parseServingsPerContainer(raw) {
  return parseOcrNumber(raw, { min: 0, max: 1000, allowZero: false });
}

/**
 * Ekstraksi Informasi Nilai Gizi minuman dari gambar menggunakan Gemini Vision
 * dengan temperature = 0 agar output deterministik dan konsisten.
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

  const prompt = `Kamu adalah sistem OCR nutrisi kemasan minuman.
Periksa apakah foto ini menampilkan tabel "Informasi Nilai Gizi" (Nutrition Facts) atau hanya tampak depan kemasan.
Ekstrak data berikut secara akurat dan deterministik ke dalam format JSON:
{
  "productName": string (nama merek & varian produk minuman jika terlihat, misal "Torabika Cappuccino" atau "Ichitan Thai Milk Tea"),
  "isTableVisible": boolean (true jika angka tabel Informasi Nilai Gizi / Nutrition Facts terlihat jelas di foto, false jika hanya foto tampak depan kemasan atau tabel tidak terbaca),
  "servingSize": number | null (PENTING: harus volume cairan SIAP KONSUMSI dalam mililiter (ml), BUKAN berat serbuk dalam gram! Untuk minuman cair botol/kaleng/kotak, ambil angka ml pada Takaran Saji misal 240 atau 250. Untuk minuman serbuk/sachet yang takaran sajinya dalam gram misal "25 g", cari volume air seduhan di cara penyajian misal 150 atau 180 ml; jika tidak tertulis, kembalikan null — JANGAN isi berat gram bubuk atau mengasumsikan 100!),
  "servingsPerContainer": number | null (jumlah "Sajian per Kemasan" / "Servings per Container" / "Servings per Pack" yang tertulis pada tabel Informasi Nilai Gizi, misal 1.5 atau 2. Jika tidak tertulis atau tidak terbaca di foto, kembalikan null — JANGAN mengasumsikan 1!),
  "sugar": number (kandungan Gula / Sugar per takaran saji dalam gram (g). Baca persis dari tabel. Jika tidak terlihat di foto, isi 0),
  "sodium": number (kandungan Natrium / Garam / Sodium per takaran saji dalam miligram (mg). Jika tertulis dalam gram (g), kalikan 1000. Jika tidak terlihat di foto, isi 0),
  "fat": number (kandungan Lemak Total / Total Fat per takaran saji dalam gram (g). Baca persis dari tabel. Jika tidak terlihat di foto, isi 0)
}
Hanya kembalikan JSON valid tanpa teks tambahan.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(GEMINI_ENDPOINT, {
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
    return {
      productName: String(parsed.productName || 'Minuman Kemasan').trim(),
      isTableVisible: Boolean(parsed.isTableVisible),
      servingSize: parseOcrNumber(parsed.servingSize, { min: 0, max: 5000, allowZero: false }),
      servingsPerContainer: parseServingsPerContainer(parsed.servingsPerContainer),
      sugar: parseOcrNumber(parsed.sugar, { min: 0, max: 1000, allowZero: true }) ?? 0,
      sodium: parseOcrNumber(parsed.sodium, { min: 0, max: 50000, allowZero: true }) ?? 0,
      fat: parseOcrNumber(parsed.fat, { min: 0, max: 1000, allowZero: true }) ?? 0,
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Koneksi ke layanan OCR melebihi batas waktu (timeout). Periksa koneksi internet Anda.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
