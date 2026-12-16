import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as ImageManipulator from 'expo-image-manipulator';
import { PROMPT_REFERENCE_SUMMARY } from '../data/labelReference';
import {
  parseNumberStrict,
  parseOcrNumber,
  parseServingsPerContainer,
  extractUnit,
  convertToCanonicalUnit,
} from './ocrValidation';
import { parseNutritionRows } from './nutritionTableParser';

export {
  parseNumberStrict,
  parseOcrNumber,
  parseServingsPerContainer,
  parseNutritionRows,
};

const GEMINI_API_KEY_STORAGE = 'nutrisip_gemini_api_key';
const LEGACY_ASYNC_KEY = '@nutrisip_gemini_api_key';
const OCR_CORRECTIONS_KEY = '@nutrisip_ocr_corrections_v1';
const MAX_CORRECTIONS = 200;

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_GEMINI_FALLBACK_MODEL = 'gemini-3.8-flash';
const MAX_BASE64_LENGTH = 7 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 45000;

let lastDiagnostics = null;

export function getLastOcrDiagnostics() {
  return lastDiagnostics;
}

export function getPrimaryGeminiModel() {
  return (process.env.EXPO_PUBLIC_GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
}

export function getFallbackGeminiModel() {
  return (process.env.EXPO_PUBLIC_GEMINI_MODEL_FALLBACK || DEFAULT_GEMINI_FALLBACK_MODEL).trim();
}

function getGeminiEndpoint(model) {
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

export async function saveOcrCorrection(entry) {
  try {
    const raw = await AsyncStorage.getItem(OCR_CORRECTIONS_KEY);
    const current = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(current) ? current : [];
    const updated = [{ ...entry, timestamp: new Date().toISOString() }, ...list].slice(0, MAX_CORRECTIONS);
    await AsyncStorage.setItem(OCR_CORRECTIONS_KEY, JSON.stringify(updated));
    return true;
  } catch {
    return false;
  }
}

export async function getOcrCorrections() {
  try {
    const raw = await AsyncStorage.getItem(OCR_CORRECTIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Ekspor laporan diagnostik OCR (tanpa API key dan tanpa base64 gambar).
 */
export async function exportOcrDiagnosticsReport() {
  const corrections = await getOcrCorrections();
  return JSON.stringify(
    {
      lastDiagnostics,
      recentCorrections: corrections.slice(0, 20),
    },
    null,
    2
  );
}

const ROW_SCHEMA = {
  type: 'OBJECT',
  properties: {
    rawLine: { type: 'STRING' },
    label: { type: 'STRING' },
    values: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
  required: ['rawLine', 'label', 'values'],
};

const OCR_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    imageContent: {
      type: 'STRING',
      enum: ['NUTRITION_TABLE', 'FRONT_OF_PACK', 'NO_TEXT', 'OTHER'],
    },
    columnHeaders: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    rows: {
      type: 'ARRAY',
      items: ROW_SCHEMA,
    },
    servingSizeText: { type: 'STRING', nullable: true },
    servingsPerContainerText: { type: 'STRING', nullable: true },
    productName: { type: 'STRING', nullable: true },
    cropped: { type: 'BOOLEAN' },
    croppedNote: { type: 'STRING', nullable: true },
  },
  required: [
    'imageContent',
    'columnHeaders',
    'rows',
    'servingSizeText',
    'servingsPerContainerText',
    'productName',
    'cropped',
    'croppedNote',
  ],
};

function buildPureOcrPrompt() {
  return `Kamu adalah mesin OCR murni untuk label Informasi Nilai Gizi minuman.
TUGAS: SALIN teks yang benar-benar terlihat di foto, baris demi baris. JANGAN menafsirkan, JANGAN menghitung, JANGAN mengonversi satuan, dan JANGAN mengisi baris yang tidak terlihat.
- Jika gambar polos/buram tanpa teks: imageContent="NO_TEXT", rows=[], columnHeaders=[], productName=null.
- Jika hanya tampak depan kemasan tanpa tabel gizi: imageContent="FRONT_OF_PACK", rows=[].
- DILARANG mengarang nama generik seperti "Minuman Kemasan"; isi productName=null jika nama merek tidak terlihat.
- Jaga agar label dan nilai pada satu baris tabel tetap berada dalam satu objek rows ({ rawLine, label, values }), meskipun secara visual dipisahkan kolom.
- Jika tepi tabel terpotong, set cropped=true dan tulis bagian yang terpotong di croppedNote.

Kamus acuan istilah label:
${PROMPT_REFERENCE_SUMMARY}

Contoh output 1 (tabel BPOM Indonesia berkolom "Per sajian | %AKG"):
{"imageContent":"NUTRITION_TABLE","columnHeaders":["Per sajian","% AKG"],"rows":[{"rawLine":"Lemak Total 0 g 0%","label":"Lemak Total","values":["0 g","0%"]},{"rawLine":"Gula 17 g","label":"Gula","values":["17 g"]},{"rawLine":"Garam (Natrium) 75 mg 5%","label":"Garam (Natrium)","values":["75 mg","5%"]}],"servingSizeText":"250 ml","servingsPerContainerText":"1","productName":null,"cropped":false,"croppedNote":null}

Contoh output 2 (bilingual dengan sajian per kemasan):
{"imageContent":"NUTRITION_TABLE","columnHeaders":["Per serving","% DV"],"rows":[{"rawLine":"Total Fat / Lemak Total 0g 0%","label":"Total Fat / Lemak Total","values":["0g","0%"]},{"rawLine":"Sugars / Gula 22g","label":"Sugars / Gula","values":["22g"]},{"rawLine":"Sodium / Natrium 60mg 3%","label":"Sodium / Natrium","values":["60mg","3%"]}],"servingSizeText":"240 ml","servingsPerContainerText":"1.5","productName":"Teh Melati","cropped":false,"croppedNote":null}`;
}

/**
 * Validator kompatibilitas: mendukung format lama (transcription + field objek)
 * maupun format baru (rows + columnHeaders).
 */
export function validateOcrEvidence(parsed) {
  if (Array.isArray(parsed?.rows)) {
    return parseNutritionRows(parsed);
  }

  // Jalur kompatibilitas format transcription + { value, unit, rawText }
  const imageContent = parsed?.imageContent || 'OTHER';
  const transcription = Array.isArray(parsed?.transcription)
    ? parsed.transcription.map(line => String(line || '').trim()).filter(Boolean)
    : [];
  const normTranscription = transcription.map(l => l.toLowerCase().replace(/\s+/g, ' ').trim());

  const fields = {
    servingSize: null,
    servingsPerContainer: null,
    sugar: null,
    sodium: null,
    fat: null,
  };
  const rejectedFields = [];

  if (imageContent !== 'NUTRITION_TABLE' || transcription.length === 0) {
    return {
      analysisStatus: 'NO_TABLE',
      productName: parsed?.productName ? String(parsed.productName).trim() || null : null,
      fields,
      rejectedFields: ['servingSize', 'sugar', 'sodium', 'fat'],
      transcription,
    };
  }

  const legacyKeywords = {
    servingSize: ['takaran saji', 'serving size'],
    servingsPerContainer: ['sajian per kemasan', 'servings per'],
    sugar: ['gula', 'sugar', 'sugars'],
    sodium: ['natrium', 'garam', 'sodium', 'salt'],
    fat: ['lemak total', 'total fat', 'lemak', 'fat'],
  };

  for (const key of Object.keys(legacyKeywords)) {
    const entry = parsed?.[key];
    if (!entry || typeof entry !== 'object') {
      if (key !== 'servingsPerContainer') rejectedFields.push(key);
      continue;
    }
    const rawText = typeof entry.rawText === 'string' ? entry.rawText.trim() : '';
    const val = entry.value;
    if (!rawText || val === null || val === undefined || !Number.isFinite(Number(val))) {
      if (key !== 'servingsPerContainer') rejectedFields.push(key);
      continue;
    }
    const normRaw = rawText.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!normTranscription.some(line => line.includes(normRaw))) {
      rejectedFields.push(key);
      continue;
    }
    if (!legacyKeywords[key].some(kw => normRaw.includes(kw))) {
      rejectedFields.push(key);
      continue;
    }
    const parsedNum = parseNumberStrict(rawText, {
      min: 0,
      max: 100000,
      allowZero: key !== 'servingSize' && key !== 'servingsPerContainer',
      allowThousands: key === 'sodium',
    });
    if (parsedNum === null) {
      rejectedFields.push(key);
      continue;
    }

    const unit = extractUnit(rawText) || (entry.unit ? String(entry.unit).toLowerCase() : null);
    if (key === 'sodium') {
      const { value: mgVal, unitValid } = convertToCanonicalUnit('sodium', parsedNum, unit);
      if (!unitValid || Math.abs(mgVal - Number(val)) > 0.001) {
        rejectedFields.push(key);
        continue;
      }
      fields[key] = mgVal;
    } else if (Math.abs(parsedNum - Number(val)) > 0.001) {
      rejectedFields.push(key);
      continue;
    } else {
      fields[key] = Number(val);
    }
  }

  const requiredKeys = ['servingSize', 'sugar', 'sodium', 'fat'];
  const anyValid = requiredKeys.some(k => fields[k] !== null);
  const allValid = requiredKeys.every(k => fields[k] !== null);
  const analysisStatus = allValid ? 'OK' : anyValid ? 'INCOMPLETE' : 'NO_TABLE';

  return {
    analysisStatus,
    productName: parsed?.productName ? String(parsed.productName).trim() || null : null,
    fields: analysisStatus === 'NO_TABLE'
      ? { servingSize: null, servingsPerContainer: null, sugar: null, sodium: null, fat: null }
      : fields,
    rejectedFields,
    transcription,
  };
}

/**
 * Praproses gambar sebelum dikirim ke OCR: perbaiki orientasi EXIF & perkecil ke max ~2000px.
 */
export async function preprocessImageForOcr({ uri, base64, mimeType = 'image/jpeg', width, height }) {
  let finalBase64 = base64;
  let finalMime = mimeType;
  let finalWidth = width || null;
  let finalHeight = height || null;

  if (uri && ImageManipulator?.manipulateAsync) {
    try {
      const actions = [];
      const maxDim = Math.max(width || 0, height || 0);
      if (maxDim > 2000) {
        if ((width || 0) >= (height || 0)) actions.push({ resize: { width: 2000 } });
        else actions.push({ resize: { height: 2000 } });
      }
      const manipulated = await ImageManipulator.manipulateAsync(uri, actions, {
        compress: 0.88,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      });
      if (manipulated?.base64) {
        finalBase64 = manipulated.base64;
        finalMime = 'image/jpeg';
        finalWidth = manipulated.width || finalWidth;
        finalHeight = manipulated.height || finalHeight;
      }
      if (finalBase64 && finalBase64.length > MAX_BASE64_LENGTH) {
        const smaller = await ImageManipulator.manipulateAsync(
          manipulated.uri || uri,
          [{ resize: { width: 1600 } }],
          { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG, base64: true }
        );
        if (smaller?.base64) {
          finalBase64 = smaller.base64;
          finalWidth = smaller.width || finalWidth;
          finalHeight = smaller.height || finalHeight;
        }
      }
    } catch {
      // Fallback ke base64 asli bila manipulator gagal di platform tertentu
    }
  }

  return {
    base64: finalBase64,
    mimeType: finalMime,
    width: finalWidth,
    height: finalHeight,
  };
}

async function callGeminiOnce({ apiKey, model, base64, mimeType, prompt }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(getGeminiEndpoint(model), {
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
              { inlineData: { mimeType, data: base64 } },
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
      const err = new Error(`Gagal memanggil Gemini Vision (HTTP ${response.status}).`);
      err.status = response.status;
      err.retryable = response.status >= 500 || response.status === 429;
      throw err;
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Respons OCR kosong. Pastikan foto tabel nilai gizi terlihat jelas.');
    }
    return JSON.parse(rawText);
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('Koneksi ke layanan OCR melebihi batas waktu (timeout).');
      timeoutErr.retryable = true;
      throw timeoutErr;
    }
    if (err.status === undefined && !err.message?.includes('Respons OCR kosong')) {
      err.retryable = true;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiWithRetry(params) {
  try {
    return { parsed: await callGeminiOnce(params), attempts: 1 };
  } catch (err) {
    if (!err.retryable) throw err;
    await new Promise(r => setTimeout(r, 400));
    return { parsed: await callGeminiOnce(params), attempts: 2 };
  }
}

function countVerified(result) {
  const details = result?.fieldDetails || {};
  return ['servingSize', 'sugar', 'sodium', 'fat'].filter(k => details[k]?.tier === 'VERIFIED').length;
}

function mergeEscalatedResults(res1, res2) {
  const v1 = countVerified(res1);
  const v2 = countVerified(res2);
  const best = v2 >= v1 ? res2 : res1;
  const other = best === res2 ? res1 : res2;

  const mergedFields = { ...best.fields };
  const mergedDetails = { ...best.fieldDetails };

  for (const key of ['servingSize', 'servingsPerContainer', 'sugar', 'sodium', 'fat']) {
    const dBest = mergedDetails[key];
    const dOther = other.fieldDetails?.[key];
    if (
      dBest?.value !== null &&
      dOther?.value !== null &&
      Math.abs(Number(dBest.value) - Number(dOther.value)) > 0.001
    ) {
      mergedDetails[key] = {
        ...dBest,
        tier: 'UNVERIFIED',
        reason: 'CONFLICT_BETWEEN_ATTEMPTS',
      };
    }
  }

  return {
    ...best,
    fields: mergedFields,
    fieldDetails: mergedDetails,
  };
}

function buildHumanReasonId(result, parsed) {
  if (result.analysisStatus !== 'NO_TABLE') {
    if (result.analysisStatus === 'INCOMPLETE') {
      const missing = (result.rejectedFields || []).join(', ');
      return result.cropped
        ? `Foto terpotong: ${missing} tidak terlihat.`
        : `Sebagian baris tidak terbaca: ${missing}.`;
    }
    return 'Tabel terbaca lengkap.';
  }
  if (parsed?.imageContent === 'NO_TEXT' || (parsed?.rows || []).length === 0) {
    return 'Tidak ada teks terbaca pada foto.';
  }
  if (parsed?.imageContent !== 'NUTRITION_TABLE') {
    return 'Teks terbaca tetapi bukan tabel Informasi Nilai Gizi.';
  }
  return 'Baris gizi tidak dapat diverifikasi dari teks yang terbaca.';
}

/**
 * Ekstraksi Informasi Nilai Gizi berbasis bukti dengan preprocessing, retry, eskalasi model, dan diagnostik.
 */
export async function extractNutritionFromImage({
  uri = null,
  base64,
  mimeType = 'image/jpeg',
  width = null,
  height = null,
  onProgress = null,
}) {
  const apiKey = await getGeminiApiKey();
  if (!apiKey) {
    const err = new Error('API_KEY_MISSING');
    err.code = 'API_KEY_MISSING';
    throw err;
  }

  if (!base64 || typeof base64 !== 'string') {
    throw new Error('Data gambar base64 tidak tersedia. Silakan pilih ulang foto.');
  }

  const startedAt = Date.now();
  const prep = await preprocessImageForOcr({ uri, base64, mimeType, width, height });

  if (!prep.base64 || prep.base64.length > MAX_BASE64_LENGTH) {
    throw new Error('Ukuran gambar terlalu besar untuk diproses OCR.');
  }

  const prompt = buildPureOcrPrompt();
  const primaryModel = getPrimaryGeminiModel();
  const fallbackModel = getFallbackGeminiModel();

  onProgress?.({ attempt: 1, total: 2 });
  const firstCall = await callGeminiWithRetry({
    apiKey,
    model: primaryModel,
    base64: prep.base64,
    mimeType: prep.mimeType,
    prompt,
  });

  let finalResult = validateOcrEvidence(firstCall.parsed);
  let totalAttempts = firstCall.attempts;
  let modelUsed = primaryModel;
  let finalRaw = firstCall.parsed;

  const shouldEscalate =
    (finalResult.analysisStatus === 'NO_TABLE' || finalResult.analysisStatus === 'INCOMPLETE') &&
    (firstCall.parsed?.imageContent === 'NUTRITION_TABLE' || (firstCall.parsed?.rows || []).length > 0) &&
    fallbackModel &&
    fallbackModel !== primaryModel;

  if (shouldEscalate) {
    onProgress?.({ attempt: 2, total: 2 });
    try {
      const secondCall = await callGeminiWithRetry({
        apiKey,
        model: fallbackModel,
        base64: prep.base64,
        mimeType: prep.mimeType,
        prompt,
      });
      totalAttempts += secondCall.attempts;
      const secondResult = validateOcrEvidence(secondCall.parsed);
      finalResult = mergeEscalatedResults(finalResult, secondResult);
      modelUsed = `${primaryModel} -> ${fallbackModel}`;
      finalRaw = secondCall.parsed;
    } catch {
      // Pertahankan hasil pertama bila eskalasi gagal
    }
  }

  const diagnostics = {
    timestamp: new Date().toISOString(),
    modelUsed,
    attempts: totalAttempts,
    durationMs: Date.now() - startedAt,
    imageSizeKB: Math.round((prep.base64.length * 3) / 4 / 1024),
    imageDimensions: prep.width && prep.height ? `${prep.width}x${prep.height}` : null,
    analysisStatus: finalResult.analysisStatus,
    humanReason: buildHumanReasonId(finalResult, finalRaw),
    fieldReasons: finalResult.fieldDetails
      ? Object.fromEntries(
          Object.entries(finalResult.fieldDetails).map(([k, v]) => [k, v.reason])
        )
      : {},
    rawResponse: finalRaw,
  };
  lastDiagnostics = diagnostics;

  return {
    ...finalResult,
    diagnostics,
  };
}
