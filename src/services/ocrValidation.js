import {
  HOUSEHOLD_CONTAINER_WORDS,
  INSIGNIFICANT_TOKENS,
  TARGET_FIELDS,
} from '../data/labelReference';

const LABEL_WORDS_RE =
  /sajian\s*per\s*kemasan|servings?\s*per\s*(?:container|pack|bottle|can|pouch)|takaran\s*saji|serving\s*size|lemak\s*total|total\s*fat|gula\s*total|total\s*sugars?|added\s*sugars?|karbohidrat\s*total|total\s*carbohydrates?|gula|sugars?|natrium|sodium|garam|salt|sajian|servings?|kemasan|container|pack|approx\.?|sekitar|kurang\s*lebih|fl\s*oz|mg|ml|cl|kg|(?<=\d|\s)g\b|(?<=\d|\s)l\b/gi;

/**
 * Ekstrak angka murni dari teks nilai gizi setelah kata label dibuang.
 * Pemetaan salah baca OCR (O->0, l/I/|->1) HANYA dilakukan di dalam token
 * yang sudah mengandung minimal satu digit asli (0-9).
 * Huruf lepas di dalam kata (mis. "Total", "Karbohidrat", "O g") TIDAK pernah menjadi angka.
 */
export function parseNumberStrict(raw, { min = 0, max = 100000, allowZero = true, allowThousands = false } = {}) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    if (allowZero ? raw < min : raw <= min) return null;
    if (raw > max) return null;
    return raw;
  }
  if (raw === null || raw === undefined) return null;

  const text = String(raw).trim();
  if (!text) return null;

  const lower = text.toLowerCase();
  if (INSIGNIFICANT_TOKENS.includes(lower) || lower.startsWith('<')) {
    return null;
  }

  // Buang kata label & satuan terlebih dahulu, lalu rapatkan spasi di sekitar pemisah desimal
  const stripped = text.replace(LABEL_WORDS_RE, ' ').replace(/\s*([.,])\s*/g, '$1');

  // Token wajib mengandung minimal satu digit asli [0-9]
  const match = stripped.match(/(?=.*\d)[0-9OoIl|]+(?:[.,][0-9OoIl|]+)?/);
  if (!match) return null;

  let token = match[0].replace(/[Oo]/g, '0').replace(/[lI|]/g, '1');

  // Penanganan pemisah ribuan vs desimal secara eksplisit
  if (token.includes('.') && token.includes(',')) {
    const lastDot = token.lastIndexOf('.');
    const lastComma = token.lastIndexOf(',');
    if (lastComma > lastDot) {
      token = token.replace(/\./g, '').replace(',', '.');
    } else {
      token = token.replace(/,/g, '');
    }
  } else if (/[.,]/.test(token)) {
    const sep = token.includes(',') ? ',' : '.';
    const parts = token.split(sep);
    if (parts.length === 2 && parts[1].length === 3 && allowThousands) {
      token = parts.join('');
    } else if (parts.length > 2) {
      const dec = parts.pop();
      token = `${parts.join('')}.${dec}`;
    } else {
      token = token.replace(',', '.');
    }
  }

  const parsed = Number(token);
  if (!Number.isFinite(parsed)) return null;
  if (allowZero ? parsed < min : parsed <= min) return null;
  if (parsed > max) return null;
  return parsed;
}

export function parseOcrNumber(raw, opts) {
  return parseNumberStrict(raw, opts);
}

export function parseServingsPerContainer(raw) {
  return parseNumberStrict(raw, {
    min: TARGET_FIELDS.servingsPerContainer.range.min,
    max: TARGET_FIELDS.servingsPerContainer.range.max,
    allowZero: false,
  });
}

/**
 * Ekstrak satuan eksplisit dari teks nilai (mis. "17 g", "75mg", "0,09 g", "250 ml", "0.25 l").
 */
export function extractUnit(text) {
  const lower = String(text || '').toLowerCase();
  if (/\bfl\s*oz\b/.test(lower)) return 'fl oz';
  if (/\bmg\b/.test(lower) || /\d\s*mg\b/.test(lower)) return 'mg';
  if (/\bml\b/.test(lower) || /\d\s*ml\b/.test(lower)) return 'ml';
  if (/\bcl\b/.test(lower) || /\d\s*cl\b/.test(lower)) return 'cl';
  if (/\bkg\b/.test(lower) || /\d\s*kg\b/.test(lower)) return 'kg';
  if ((/\bg\b/.test(lower) || /\d\s*g\b/.test(lower)) && !/\bmg\b/.test(lower) && !/\bkg\b/.test(lower)) {
    return 'g';
  }
  if ((/\bl\b/.test(lower) || /\d\s*l\b/.test(lower)) && !/\bml\b/.test(lower) && !/\bcl\b/.test(lower)) {
    return 'l';
  }
  return null;
}

/**
 * Konversi nilai + satuan ke satuan kanonik field.
 * Mengembalikan { value, unitValid }.
 */
export function convertToCanonicalUnit(fieldKey, numericValue, unit) {
  if (numericValue === null || !Number.isFinite(numericValue)) {
    return { value: null, unitValid: false };
  }
  if (fieldKey === 'servingsPerContainer') {
    return { value: numericValue, unitValid: true };
  }
  if (fieldKey === 'servingSize') {
    if (unit === 'ml') return { value: numericValue, unitValid: true };
    if (unit === 'l') return { value: Number((numericValue * 1000).toFixed(2)), unitValid: true };
    if (unit === 'cl') return { value: Number((numericValue * 10).toFixed(2)), unitValid: true };
    if (unit === 'fl oz') return { value: Number((numericValue * 29.5735).toFixed(1)), unitValid: true };
    return { value: numericValue, unitValid: false };
  }
  if (fieldKey === 'sodium') {
    if (unit === 'mg') return { value: numericValue, unitValid: true };
    if (unit === 'g') return { value: Number((numericValue * 1000).toFixed(2)), unitValid: true };
    return { value: numericValue, unitValid: false };
  }
  // sugar, fat -> kanonik g
  if (unit === 'g') return { value: numericValue, unitValid: true };
  if (unit === 'mg') return { value: Number((numericValue / 1000).toFixed(3)), unitValid: true };
  if (unit === 'kg') return { value: Number((numericValue * 1000).toFixed(2)), unitValid: true };
  return { value: numericValue, unitValid: false };
}

function normalizeUnitToken(rawUnit) {
  const u = String(rawUnit || '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (u === 'ml' || u === 'm1' || u === 'mi' || u === 'rnl') return 'ml';
  if (u === 'cl') return 'cl';
  if (u === 'l' || u === 'liter' || u === 'litre' || u === 'ℓ') return 'l';
  if (u === 'fl oz' || u === 'oz cair') return 'fl oz';
  if (u === 'mg') return 'mg';
  if (u === 'g' || u === 'gram') return 'g';
  if (u === 'kg') return 'kg';
  return null;
}

const MEASURE_PAIR_RE =
  /([0-9OoIl|]+(?:[.,][0-9OoIl|]+)?)\s*(fl\.?\s*oz|oz\s*cair|rnl|m[lL1I]|ml|cl|liter|litre|ℓ|mg|gram|kg|g|l)(?![a-zA-Z])/gi;

const BREWING_RE = /diseduh\s+dengan|campurkan\s+dengan|larutkan\s+dalam|prepared\s+with|dilute\s+with/i;
const MULTIPACK_RE = /\b\d+\s*[x×]\s*\d+(?:[.,]\d+)?\s*(?:ml|m1|mi|rnl|cl|l|liter|ℓ|g|gram)\b/i;

/**
 * Ekstrak semua pasangan (angka, satuan) dari teks dengan mengikat angka ke satuan
 * yang langsung mengikutinya, serta mendeteksi hitungan rumah tangga, multi-pack, dan instruksi seduh.
 */
export function parseMeasure(text) {
  const raw = String(text || '').trim();
  if (!raw) {
    return { measures: [], householdCount: null, hasBrewingInstruction: false, isMultiPack: false };
  }

  const isMultiPack = MULTIPACK_RE.test(raw);
  const hasBrewingInstruction = BREWING_RE.test(raw);

  // Deteksi hitungan rumah tangga (mis. "1 botol", "2 gelas") agar tidak dianggap ukuran
  const containerPattern = new RegExp(
    `\\b(\\d+)\\s+(?:${HOUSEHOLD_CONTAINER_WORDS.join('|')})\\b`,
    'i'
  );
  const hcMatch = raw.match(containerPattern);
  const householdCount = hcMatch ? Number(hcMatch[1]) : null;

  const measures = [];
  MEASURE_PAIR_RE.lastIndex = 0;
  let m;
  while ((m = MEASURE_PAIR_RE.exec(raw)) !== null) {
    const numToken = m[1];
    if (!/\d/.test(numToken)) continue;
    const normNumStr = numToken.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(',', '.');
    const numVal = Number(normNumStr);
    if (!Number.isFinite(numVal)) continue;

    const unit = normalizeUnitToken(m[2]);
    if (!unit) continue;

    let kind = null;
    let canonicalValue = numVal;
    let canonicalUnit = unit;
    let isConverted = false;

    if (unit === 'ml' || unit === 'cl' || unit === 'l' || unit === 'fl oz') {
      kind = 'volume';
      canonicalUnit = 'ml';
      if (unit === 'cl') canonicalValue = Number((numVal * 10).toFixed(2));
      else if (unit === 'l') canonicalValue = Number((numVal * 1000).toFixed(2));
      else if (unit === 'fl oz') {
        canonicalValue = Number((numVal * 29.5735).toFixed(1));
        isConverted = true;
      }
    } else if (unit === 'mg' || unit === 'g' || unit === 'kg') {
      kind = 'mass';
      canonicalUnit = 'g';
      if (unit === 'mg') canonicalValue = Number((numVal / 1000).toFixed(3));
      else if (unit === 'kg') canonicalValue = Number((numVal * 1000).toFixed(2));
    }

    measures.push({
      value: numVal,
      unit,
      kind,
      canonicalValue,
      canonicalUnit,
      isConverted,
      raw: m[0],
    });
  }

  return { measures, householdCount, hasBrewingInstruction, isMultiPack };
}

/**
 * Pilih takaran saji volume (ml) secara umum:
 * 1. Prioritaskan ukuran volume metrik tercetak (ml/cl/l) -> VERIFIED.
 * 2. Jika hanya ada fl oz -> konversi ke ml & tandai UNVERIFIED.
 * 3. Jika hanya ada massa (g/mg/kg) tanpa instruksi seduh -> MISSING (reason: NOT_VOLUME).
 */
export function selectServingVolume(text) {
  const parsed = parseMeasure(text);
  const volumes = parsed.measures.filter(m => m.kind === 'volume');
  const metricVolumes = volumes.filter(m => !m.isConverted);
  const flOzVolumes = volumes.filter(m => m.isConverted);
  const masses = parsed.measures.filter(m => m.kind === 'mass');

  if (metricVolumes.length > 0) {
    // Jika ada ml langsung, prioritaskan ml
    const exactMl = metricVolumes.find(m => m.unit === 'ml') || metricVolumes[0];
    return {
      value: exactMl.canonicalValue,
      unit: 'ml',
      tier: 'VERIFIED',
      reason: 'ACCEPTED',
      isConverted: false,
      isFlOzConversion: false,
      householdCount: parsed.householdCount,
    };
  }

  if (flOzVolumes.length > 0) {
    return {
      value: flOzVolumes[0].canonicalValue,
      unit: 'ml',
      tier: 'UNVERIFIED',
      reason: 'CONVERTED_FL_OZ',
      isConverted: true,
      isFlOzConversion: true,
      householdCount: parsed.householdCount,
    };
  }

  if (masses.length > 0 && !parsed.hasBrewingInstruction) {
    return {
      value: null,
      unit: null,
      tier: 'MISSING',
      reason: 'NOT_VOLUME',
      isConverted: false,
      householdCount: parsed.householdCount,
      isPowderMass: true,
    };
  }

  return {
    value: null,
    unit: null,
    tier: 'MISSING',
    reason: 'NULL_FROM_MODEL',
    isConverted: false,
    householdCount: parsed.householdCount,
  };
}
