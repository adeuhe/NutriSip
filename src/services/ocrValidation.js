const LABEL_WORDS_RE =
  /sajian\s*per\s*kemasan|servings?\s*per\s*(?:container|pack|bottle|can)|takaran\s*saji|serving\s*size|lemak\s*total|total\s*fat|gula|sugars?|natrium|sodium|garam|salt|sajian|servings?|kemasan|container|pack|approx\.?|sekitar|kurang\s*lebih|mg|ml|g\b/gi;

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

export function parseServingsPerContainer(raw) {
  return parseOcrNumber(raw, { min: 0, max: 1000, allowZero: false });
}

function normalizeWs(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const FIELD_RULES = {
  servingSize: {
    keywords: ['takaran saji', 'serving size'],
    min: 1,
    max: 5000,
    allowZero: false,
  },
  servingsPerContainer: {
    keywords: ['sajian per kemasan', 'servings per'],
    min: 0,
    max: 1000,
    allowZero: false,
  },
  sugar: {
    keywords: ['gula', 'sugar', 'sugars'],
    min: 0,
    max: 200,
    allowZero: true,
  },
  sodium: {
    keywords: ['natrium', 'garam', 'sodium', 'salt'],
    min: 0,
    max: 10000,
    allowZero: true,
  },
  fat: {
    keywords: ['lemak total', 'total fat', 'lemak', 'fat'],
    min: 0,
    max: 100,
    allowZero: true,
  },
};

function hasUnit(rawText, unitHint, targetUnit) {
  const combined = `${rawText || ''} ${unitHint || ''}`.toLowerCase();
  if (targetUnit === 'mg') return /\bmg\b/.test(combined);
  if (targetUnit === 'g') return /\bg\b/.test(combined) && !/\bmg\b/.test(combined);
  return false;
}

/**
 * Validator lokal berbasis bukti (fail-closed) untuk hasil ekstraksi OCR.
 * Nilai hanya diterima bila rawText ada di transcription, memuat kata kunci field,
 * angka yang di-parse cocok dengan value, dan berada dalam rentang wajar.
 */
export function validateOcrEvidence(parsed) {
  const imageContent = parsed?.imageContent || 'OTHER';
  const transcription = Array.isArray(parsed?.transcription)
    ? parsed.transcription.map(line => String(line || '').trim()).filter(Boolean)
    : [];
  const normTranscription = transcription.map(normalizeWs);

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

  for (const key of Object.keys(FIELD_RULES)) {
    const rule = FIELD_RULES[key];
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

    const normRaw = normalizeWs(rawText);
    const inTranscription = normTranscription.some(line => line.includes(normRaw));
    if (!inTranscription) {
      rejectedFields.push(key);
      continue;
    }

    const hasKeyword = rule.keywords.some(kw => normRaw.includes(kw));
    if (!hasKeyword) {
      rejectedFields.push(key);
      continue;
    }

    const parsedNum = parseOcrNumber(rawText, {
      min: 0,
      max: 100000,
      allowZero: rule.allowZero,
    });
    if (parsedNum === null) {
      rejectedFields.push(key);
      continue;
    }

    let finalVal = Number(val);
    if (key === 'sodium') {
      const isGram = hasUnit(rawText, entry.unit, 'g');
      const isMg = hasUnit(rawText, entry.unit, 'mg');
      if (!isGram && !isMg) {
        rejectedFields.push(key);
        continue;
      }
      const expectedMg = isGram ? Number((parsedNum * 1000).toFixed(2)) : parsedNum;
      if (Math.abs(expectedMg - finalVal) > 0.001) {
        rejectedFields.push(key);
        continue;
      }
      finalVal = expectedMg;
    } else if (Math.abs(parsedNum - finalVal) > 0.001) {
      rejectedFields.push(key);
      continue;
    }

    if (
      (rule.allowZero ? finalVal < rule.min : finalVal <= rule.min) ||
      finalVal > rule.max
    ) {
      rejectedFields.push(key);
      continue;
    }

    fields[key] = finalVal;
  }

  const requiredKeys = ['servingSize', 'sugar', 'sodium', 'fat'];
  const anyValid = requiredKeys.some(k => fields[k] !== null);
  const allValid = requiredKeys.every(k => fields[k] !== null);

  let analysisStatus = 'NO_TABLE';
  if (allValid) analysisStatus = 'OK';
  else if (anyValid) analysisStatus = 'INCOMPLETE';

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
