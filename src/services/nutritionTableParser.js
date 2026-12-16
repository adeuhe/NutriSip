import {
  COLUMN_HEADERS,
  NON_TARGET_LABELS,
  TARGET_FIELDS,
} from '../data/labelReference';
import {
  convertToCanonicalUnit,
  extractUnit,
  parseNumberStrict,
} from './ocrValidation';

function normalizeLabel(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[/():,;-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function containsPercent(valStr) {
  return String(valStr || '').includes('%');
}

function classifyHeader(headerText) {
  const norm = normalizeLabel(headerText);
  if (!norm) return 'unknown';
  if (COLUMN_HEADERS.percentDaily.some(h => norm.includes(normalizeLabel(h))) || headerText.includes('%')) {
    return 'percent';
  }
  if (COLUMN_HEADERS.perServing.some(h => norm.includes(normalizeLabel(h)))) {
    return 'per_serving';
  }
  if (COLUMN_HEADERS.per100.some(h => norm.includes(normalizeLabel(h)))) {
    return 'per_100ml';
  }
  return 'unknown';
}

function isNonTargetLabel(normLabel) {
  if (!normLabel) return false;
  return NON_TARGET_LABELS.some(nt => {
    const normNt = normalizeLabel(nt);
    return normLabel === normNt || normLabel.startsWith(`${normNt} `) || normLabel.includes(normNt);
  });
}

function matchTargetField(labelText) {
  const norm = normalizeLabel(labelText);
  if (!norm) return null;

  // Cek non-target terlebih dahulu (mis. "Lemak Jenuh", "Karbohidrat Total", "Serat Pangan")
  // Pengecualian eksplisit: "Gula (dari Karbohidrat)" tetap mengandung "gula" sebagai subjek utama
  if (isNonTargetLabel(norm)) {
    const startsWithSugar = TARGET_FIELDS.sugar.synonyms.some(s => norm.startsWith(normalizeLabel(s)));
    if (!startsWithSugar) return null;
  }

  for (const [fieldKey, cfg] of Object.entries(TARGET_FIELDS)) {
    for (const syn of cfg.synonyms) {
      const normSyn = normalizeLabel(syn);
      if (norm === normSyn || norm.startsWith(`${normSyn} `) || norm.includes(normSyn)) {
        return fieldKey;
      }
    }
  }
  return null;
}

/**
 * Memilih kolom nilai yang tepat dari array `values` menggunakan `columnHeaders`.
 */
function selectColumnValue(values, columnHeaders = []) {
  const safeValues = Array.isArray(values) ? values.map(v => String(v || '').trim()).filter(Boolean) : [];
  if (safeValues.length === 0) return { status: 'EMPTY', text: null, basis: 'unknown' };

  const headerTypes = (columnHeaders || []).map(classifyHeader);

  // Cari indeks non-persen
  const candidateIndices = [];
  for (let i = 0; i < safeValues.length; i += 1) {
    if (containsPercent(safeValues[i])) continue;
    if (headerTypes[i] === 'percent') continue;
    candidateIndices.push(i);
  }

  if (candidateIndices.length === 0) {
    return { status: 'EMPTY', text: null, basis: 'unknown' };
  }

  if (candidateIndices.length === 1) {
    const idx = candidateIndices[0];
    const basis = headerTypes[idx] === 'per_100ml' ? 'per_100ml' : 'per_serving';
    return { status: 'OK', text: safeValues[idx], basis };
  }

  // Lebih dari 1 kolom non-persen: pilih 'per_serving' jika teridentifikasi jelas
  const servingIdx = candidateIndices.find(idx => headerTypes[idx] === 'per_serving');
  if (servingIdx !== undefined) {
    return { status: 'OK', text: safeValues[servingIdx], basis: 'per_serving' };
  }

  const per100Idx = candidateIndices.find(idx => headerTypes[idx] === 'per_100ml');
  if (per100Idx !== undefined && candidateIndices.length === 1) {
    return { status: 'OK', text: safeValues[per100Idx], basis: 'per_100ml' };
  }

  // Dua kolom angka tanpa header yang jelas -> AMBIGUOUS_COLUMN (jangan menebak!)
  return { status: 'AMBIGUOUS_COLUMN', text: null, basis: 'ambiguous' };
}

function splitHorizontalSegments(rawLine) {
  return String(rawLine || '')
    .split(/[,;|]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

/**
 * Parser deterministik lokal untuk output OCR murni (rows + columnHeaders).
 */
export function parseNutritionRows({
  imageContent = 'OTHER',
  rows = [],
  columnHeaders = [],
  servingSizeText = null,
  servingsPerContainerText = null,
  productName = null,
  cropped = false,
  croppedNote = null,
}) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const fields = {
    servingSize: { value: null, unit: null, evidenceRowIndex: null, rawLine: null, tier: 'MISSING', reason: 'NULL_FROM_MODEL' },
    servingsPerContainer: { value: null, unit: null, evidenceRowIndex: null, rawLine: null, tier: 'MISSING', reason: 'NULL_FROM_MODEL' },
    sugar: { value: null, unit: null, evidenceRowIndex: null, rawLine: null, tier: 'MISSING', reason: 'NULL_FROM_MODEL' },
    sodium: { value: null, unit: null, evidenceRowIndex: null, rawLine: null, tier: 'MISSING', reason: 'NULL_FROM_MODEL' },
    fat: { value: null, unit: null, evidenceRowIndex: null, rawLine: null, tier: 'MISSING', reason: 'NULL_FROM_MODEL' },
  };
  let basis = 'per_serving';
  let recognizedRowCount = 0;

  // 1. Proses rows tabel
  safeRows.forEach((row, idx) => {
    if (!row || typeof row !== 'object') return;
    const rawLine = String(row.rawLine || '').trim();
    const label = String(row.label || '').trim();
    const values = Array.isArray(row.values) ? row.values : [];

    // Coba cocokkan label baris langsung
    const directField = matchTargetField(label);
    if (directField && fields[directField].tier !== 'VERIFIED') {
      recognizedRowCount += 1;
      const col = selectColumnValue(values, columnHeaders);
      const allowThousands = directField === 'sodium';

      if (col.status === 'AMBIGUOUS_COLUMN') {
        fields[directField] = {
          value: null,
          unit: null,
          evidenceRowIndex: idx,
          rawLine,
          tier: 'MISSING',
          reason: 'AMBIGUOUS_COLUMN',
        };
        return;
      }

      const candidateText = col.text || rawLine;
      const parsedNum = parseNumberStrict(candidateText, {
        min: 0,
        max: 100000,
        allowZero: TARGET_FIELDS[directField].range.allowZero,
        allowThousands,
      });

      if (parsedNum === null) {
        fields[directField].reason = 'NUMBER_MISMATCH';
        return;
      }

      const unit = extractUnit(candidateText);
      const { value: canonicalVal, unitValid } = convertToCanonicalUnit(directField, parsedNum, unit);
      const range = TARGET_FIELDS[directField].range;
      const inRange =
        canonicalVal !== null &&
        (range.allowZero ? canonicalVal >= range.min : canonicalVal > range.min) &&
        canonicalVal <= range.max;

      if (!inRange) {
        fields[directField] = {
          value: null,
          unit,
          evidenceRowIndex: idx,
          rawLine,
          tier: 'MISSING',
          reason: 'OUT_OF_RANGE',
        };
        return;
      }

      if (col.basis === 'per_100ml') basis = 'per_100ml';

      if (directField === 'sodium' && !unitValid) {
        // Natrium tanpa satuan eksplisit: tanda UNVERIFIED (tidak boleh dianggap mg diam-diam sebagai VERIFIED)
        fields[directField] = {
          value: canonicalVal,
          unit: null,
          evidenceRowIndex: idx,
          rawLine,
          tier: 'UNVERIFIED',
          reason: 'UNIT_MISSING',
        };
        return;
      }

      const tier = col.status === 'OK' && unitValid ? 'VERIFIED' : 'UNVERIFIED';
      fields[directField] = {
        value: canonicalVal,
        unit: TARGET_FIELDS[directField].defaultUnit,
        evidenceRowIndex: idx,
        rawLine,
        tier,
        reason: tier === 'VERIFIED' ? 'ACCEPTED' : 'UNIT_MISSING',
      };
      return;
    }

    // Fallback: baris horizontal/linier di rawLine ("Lemak 0g, Gula 17g, Natrium 75mg")
    const segments = splitHorizontalSegments(rawLine);
    if (segments.length > 1) {
      for (const seg of segments) {
        const segField = matchTargetField(seg);
        if (!segField || fields[segField].tier !== 'MISSING') continue;
        recognizedRowCount += 1;
        const parsedNum = parseNumberStrict(seg, {
          min: 0,
          max: 100000,
          allowZero: TARGET_FIELDS[segField].range.allowZero,
          allowThousands: segField === 'sodium',
        });
        if (parsedNum === null) continue;
        const unit = extractUnit(seg);
        const { value: canonicalVal, unitValid } = convertToCanonicalUnit(segField, parsedNum, unit);
        const range = TARGET_FIELDS[segField].range;
        if (
          canonicalVal !== null &&
          (range.allowZero ? canonicalVal >= range.min : canonicalVal > range.min) &&
          canonicalVal <= range.max
        ) {
          fields[segField] = {
            value: canonicalVal,
            unit: TARGET_FIELDS[segField].defaultUnit,
            evidenceRowIndex: idx,
            rawLine: seg,
            tier: unitValid ? 'UNVERIFIED' : 'UNVERIFIED',
            reason: unitValid ? 'ACCEPTED' : 'UNIT_MISSING',
          };
        }
      }
    }
  });

  // 2. Proses servingSizeText & servingsPerContainerText bila belum ditemukan di rows
  const textExtras = [
    { key: 'servingSize', raw: servingSizeText },
    { key: 'servingsPerContainer', raw: servingsPerContainerText },
  ];
  for (const extra of textExtras) {
    if (fields[extra.key].tier === 'MISSING' && extra.raw && String(extra.raw).trim()) {
      const rawStr = String(extra.raw).trim();
      const parsedNum = parseNumberStrict(rawStr, {
        min: 0,
        max: 10000,
        allowZero: false,
      });
      if (parsedNum !== null) {
        const unit = extractUnit(rawStr);
        const { value: canonicalVal, unitValid } = convertToCanonicalUnit(extra.key, parsedNum, unit);
        const range = TARGET_FIELDS[extra.key].range;
        if (canonicalVal !== null && canonicalVal > range.min && canonicalVal <= range.max) {
          recognizedRowCount += 1;
          fields[extra.key] = {
            value: canonicalVal,
            unit: TARGET_FIELDS[extra.key].defaultUnit,
            evidenceRowIndex: null,
            rawLine: rawStr,
            tier: unitValid ? 'VERIFIED' : 'UNVERIFIED',
            reason: unitValid ? 'ACCEPTED' : 'UNIT_MISSING',
          };
        }
      }
    }
  }

  // Jika basis per 100 ml dan servingSize masih MISSING, catat basis 100 ml hanya bila ada row per_100ml
  if (basis === 'per_100ml' && fields.servingSize.tier === 'MISSING') {
    fields.servingSize = {
      value: 100,
      unit: 'ml',
      evidenceRowIndex: null,
      rawLine: columnHeaders.join(' | '),
      tier: 'VERIFIED',
      reason: 'ACCEPTED',
    };
  }

  // Tandai field yang masih MISSING jika foto terpotong
  if (cropped) {
    for (const k of ['servingSize', 'sugar', 'sodium', 'fat']) {
      if (fields[k].tier === 'MISSING' && fields[k].reason === 'NULL_FROM_MODEL') {
        fields[k].reason = 'NOT_VISIBLE_CROPPED';
      }
    }
  }

  const requiredKeys = ['servingSize', 'sugar', 'sodium', 'fat'];
  const hasAnyValid = requiredKeys.some(k => fields[k].tier !== 'MISSING');
  const allVerified = requiredKeys.every(k => fields[k].tier === 'VERIFIED');

  let analysisStatus = 'NO_TABLE';
  if ((imageContent === 'NUTRITION_TABLE' || recognizedRowCount > 0) && hasAnyValid) {
    analysisStatus = allVerified ? 'OK' : 'INCOMPLETE';
  }

  if (analysisStatus === 'NO_TABLE') {
    for (const k of Object.keys(fields)) {
      fields[k] = {
        value: null,
        unit: null,
        evidenceRowIndex: null,
        rawLine: null,
        tier: 'MISSING',
        reason: fields[k].reason === 'ACCEPTED' ? 'NULL_FROM_MODEL' : fields[k].reason,
      };
    }
  }

  return {
    analysisStatus,
    productName: productName ? String(productName).trim() || null : null,
    basis,
    cropped: Boolean(cropped),
    croppedNote: croppedNote ? String(croppedNote).trim() || null : null,
    fields: {
      servingSize: fields.servingSize.value,
      servingsPerContainer: fields.servingsPerContainer.value,
      sugar: fields.sugar.value,
      sodium: fields.sodium.value,
      fat: fields.fat.value,
    },
    fieldDetails: fields,
    rejectedFields: requiredKeys.filter(k => fields[k].tier === 'MISSING'),
  };
}
