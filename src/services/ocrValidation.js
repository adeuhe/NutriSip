import { INSIGNIFICANT_TOKENS, TARGET_FIELDS } from '../data/labelReference';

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
