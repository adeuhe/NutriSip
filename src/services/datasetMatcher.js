import AsyncStorage from '@react-native-async-storage/async-storage';
import { SEED_BEVERAGE_DATASET } from '../data/beverageDataset';
import { normalizeProductName } from './productNormalize';
import { getCachedRemoteBeverages } from './configService';

export { normalizeProductName };

const CUSTOM_DATASET_KEY = '@nutrisip_custom_dataset';
const CUSTOM_MIGRATED_KEY = '@nutrisip_custom_dataset_migrated_v1';

export const GENERIC_PRODUCT_NAMES = [
  'minuman kemasan',
  'minuman',
  'produk',
  'unknown',
  'tanpa nama',
];

export function isGenericProductName(name) {
  const norm = normalizeProductName(name);
  if (!norm || norm.length < 3) return true;
  return GENERIC_PRODUCT_NAMES.includes(norm);
}

/**
 * Ambil seluruh dataset (custom hasil verifikasi user + beverages published dari backend + dataset bawaan).
 * Beverages published menimpa seed berdasarkan id atau nama yang dinormalisasi.
 */
export async function getFullDataset() {
  try {
    const [raw, remoteList] = await Promise.all([
      AsyncStorage.getItem(CUSTOM_DATASET_KEY),
      getCachedRemoteBeverages(),
    ]);
    const parsed = raw ? JSON.parse(raw) : [];
    const customList = Array.isArray(parsed) ? parsed.filter(i => i && typeof i === 'object' && i.name) : [];

    const remoteIds = new Set(remoteList.map(r => r.id));
    const remoteNames = new Set(remoteList.map(r => normalizeProductName(r.name)));
    const remainingSeed = SEED_BEVERAGE_DATASET.filter(
      s => !remoteIds.has(s.id) && !remoteNames.has(normalizeProductName(s.name))
    );

    return [...customList, ...remoteList, ...remainingSeed];
  } catch (e) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.error('Error reading custom dataset:', e);
    }
    return [...SEED_BEVERAGE_DATASET];
  }
}

/**
 * Hitung kemiripan kata antara dua nama produk (0.0 - 1.0)
 */
function computeTokenSimilarity(queryNorm, targetNorm) {
  if (!queryNorm || !targetNorm) return 0;
  if (queryNorm === targetNorm) return 1.0;
  if (queryNorm.includes(targetNorm) || targetNorm.includes(queryNorm)) {
    const shorter = Math.min(queryNorm.length, targetNorm.length);
    const longer = Math.max(queryNorm.length, targetNorm.length);
    return 0.75 + 0.25 * (shorter / longer);
  }

  const qTokens = new Set(queryNorm.split(' ').filter(t => t.length > 1));
  const tTokens = new Set(targetNorm.split(' ').filter(t => t.length > 1));
  if (qTokens.size === 0 || tTokens.size === 0) return 0;

  let overlap = 0;
  qTokens.forEach(token => {
    if (tTokens.has(token)) overlap += 1;
  });

  return overlap / Math.max(qTokens.size, tTokens.size);
}

/**
 * Cari produk minuman paling cocok di dataset berdasarkan nama produk hasil OCR.
 * Mengembalikan { item, confidence } jika cocok, atau null jika tidak ditemukan.
 */
export async function findBestDatasetMatch(productName) {
  if (isGenericProductName(productName)) return null;
  const queryNorm = normalizeProductName(productName);
  if (!queryNorm || queryNorm.length < 3) return null;

  const dataset = await getFullDataset();
  let bestMatch = null;
  let bestScore = 0;

  for (const item of dataset) {
    const candidates = [item.name, ...(item.aliases || [])];
    for (const candidate of candidates) {
      const score = computeTokenSimilarity(queryNorm, normalizeProductName(candidate));
      if (score > bestScore) {
        bestScore = score;
        bestMatch = item;
      }
    }
  }

  if (bestMatch && bestScore >= 0.65) {
    return { item: bestMatch, confidence: bestScore };
  }
  return null;
}

/**
 * Cari daftar produk dari dataset untuk fitur pencarian manual
 */
export async function searchDataset(query) {
  const dataset = await getFullDataset();
  const qNorm = normalizeProductName(query);
  if (!qNorm) return dataset.slice(0, 8);

  return dataset.filter(item => {
    const allNames = [item.name, ...(item.aliases || [])].map(normalizeProductName);
    return allNames.some(n => n.includes(qNorm) || qNorm.includes(n));
  });
}

/**
 * Simpan atau perbarui produk minuman ke dataset lokal (dinormalisasi ke per 100 ml)
 * agar pemindaian berikutnya untuk minuman yang sama selalu menghasilkan nilai identik.
 */
export async function saveToCustomDataset({ productName, servingSize, sugar, sodium, fat, source }) {
  if (source !== 'ocr' && source !== 'manual' && source !== 'ocr_incomplete') {
    return false;
  }
  const cleanName = (productName || '').trim();
  if (isGenericProductName(cleanName)) return false;
  const norm = normalizeProductName(cleanName);

  const size = Number(servingSize);
  const gSugar = Number(sugar);
  const mgSodium = Number(sodium);
  const gFat = Number(fat);
  if (
    !Number.isFinite(size) ||
    size <= 0 ||
    size > 5000 ||
    !Number.isFinite(gSugar) ||
    gSugar < 0 ||
    !Number.isFinite(mgSodium) ||
    mgSodium < 0 ||
    !Number.isFinite(gFat) ||
    gFat < 0
  ) {
    return false;
  }

  const ratio = 100 / size;

  const entry = {
    id: 'custom-' + norm.replace(/\s+/g, '-'),
    name: cleanName,
    aliases: [cleanName],
    sugar: Number((gSugar * ratio).toFixed(2)),
    sodium: Number((mgSodium * ratio).toFixed(2)),
    fat: Number((gFat * ratio).toFixed(2)),
    servingSize: 100,
    category: 'Tersimpan',
    updatedAt: new Date().toISOString(),
  };

  try {
    const raw = await AsyncStorage.getItem(CUSTOM_DATASET_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const current = Array.isArray(parsed) ? parsed.filter(i => i && typeof i === 'object' && i.name) : [];
    const filtered = current.filter(item => normalizeProductName(item.name) !== norm);
    const updated = [entry, ...filtered];
    await AsyncStorage.setItem(CUSTOM_DATASET_KEY, JSON.stringify(updated));
    return true;
  } catch (e) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.error('Error saving to custom dataset:', e);
    }
    return false;
  }
}

export async function migrateCustomDataset() {
  try {
    const done = await AsyncStorage.getItem(CUSTOM_MIGRATED_KEY);
    if (done === 'true') return false;

    const raw = await AsyncStorage.getItem(CUSTOM_DATASET_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed.filter(
          item =>
            item &&
            typeof item === 'object' &&
            !isGenericProductName(item.name) &&
            Number.isFinite(Number(item.sugar)) &&
            Number(item.sugar) >= 0 &&
            Number.isFinite(Number(item.sodium)) &&
            Number(item.sodium) >= 0 &&
            Number.isFinite(Number(item.fat)) &&
            Number(item.fat) >= 0
        );
        await AsyncStorage.setItem(CUSTOM_DATASET_KEY, JSON.stringify(cleaned));
      }
    }
    await AsyncStorage.setItem(CUSTOM_MIGRATED_KEY, 'true');
    return true;
  } catch {
    return false;
  }
}

export async function clearCustomDataset() {
  try {
    await AsyncStorage.removeItem(CUSTOM_DATASET_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * Pemeriksa silang dengan dataset (HANYA sebagai pemeriksa, TIDAK pernah mengisi atau menimpa nilai).
 * Mengembalikan { matchedName, warnings } bila nama cocok >= 0.85 dan selisih > 25%.
 */
export async function crossCheckWithDataset({ productName, servingSize, sugar, sodium, fat }) {
  const match = await findBestDatasetMatch(productName);
  if (!match || match.confidence < 0.85) return null;

  const size = Number(servingSize);
  if (!Number.isFinite(size) || size <= 0) return null;
  const ratio = 100 / size;
  const ref = match.item;
  const warnings = [];

  const checks = [
    { label: 'Gula', val: sugar, refVal: ref.sugar },
    { label: 'Natrium', val: sodium, refVal: ref.sodium },
    { label: 'Lemak', val: fat, refVal: ref.fat },
  ];
  for (const c of checks) {
    if (c.val === null || c.val === undefined || !Number.isFinite(Number(c.val))) continue;
    const per100 = Number(c.val) * ratio;
    const base = Math.max(1, Number(c.refVal) || 0);
    if (Math.abs(per100 - Number(c.refVal)) / base > 0.25) {
      warnings.push(c.label);
    }
  }

  return warnings.length > 0
    ? { matchedName: ref.name, warnings }
    : null;
}

