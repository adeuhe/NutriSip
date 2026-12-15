import AsyncStorage from '@react-native-async-storage/async-storage';
import { SEED_BEVERAGE_DATASET } from '../data/beverageDataset';
import { normalizeProductName } from './productNormalize';
import { getCachedRemoteBeverages } from './configService';

export { normalizeProductName };

const CUSTOM_DATASET_KEY = '@nutrisip_custom_dataset';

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
  const queryNorm = normalizeProductName(productName);
  if (!queryNorm) return null;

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
export async function saveToCustomDataset({ productName, servingSize, sugar, sodium, fat }) {
  const cleanName = (productName || '').trim();
  const norm = normalizeProductName(cleanName);
  if (!norm) return false;

  const size = parseFloat(servingSize) || 100;
  const ratio = size > 0 ? 100 / size : 1;

  const entry = {
    id: 'custom-' + norm.replace(/\s+/g, '-'),
    name: cleanName,
    aliases: [cleanName],
    sugar: Number(((parseFloat(sugar) || 0) * ratio).toFixed(2)),
    sodium: Number(((parseFloat(sodium) || 0) * ratio).toFixed(2)),
    fat: Number(((parseFloat(fat) || 0) * ratio).toFixed(2)),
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

export async function clearCustomDataset() {
  try {
    await AsyncStorage.removeItem(CUSTOM_DATASET_KEY);
    return true;
  } catch {
    return false;
  }
}

