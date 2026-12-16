import { parseNumberStrict } from './ocrValidation';

export const CONFIRM_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    servingSize: {
      type: 'OBJECT',
      properties: {
        verdict: { type: 'STRING', enum: ['YES', 'NO', 'CANNOT_TELL'] },
        quotedText: { type: 'STRING', nullable: true },
      },
      required: ['verdict', 'quotedText'],
    },
    sugar: {
      type: 'OBJECT',
      properties: {
        verdict: { type: 'STRING', enum: ['YES', 'NO', 'CANNOT_TELL'] },
        quotedText: { type: 'STRING', nullable: true },
      },
      required: ['verdict', 'quotedText'],
    },
    sodium: {
      type: 'OBJECT',
      properties: {
        verdict: { type: 'STRING', enum: ['YES', 'NO', 'CANNOT_TELL'] },
        quotedText: { type: 'STRING', nullable: true },
      },
      required: ['verdict', 'quotedText'],
    },
    fat: {
      type: 'OBJECT',
      properties: {
        verdict: { type: 'STRING', enum: ['YES', 'NO', 'CANNOT_TELL'] },
        quotedText: { type: 'STRING', nullable: true },
      },
      required: ['verdict', 'quotedText'],
    },
    packageInfo: {
      type: 'OBJECT',
      properties: {
        verdict: { type: 'STRING', enum: ['YES', 'NO', 'CANNOT_TELL'] },
        quotedText: { type: 'STRING', nullable: true },
      },
      required: ['verdict', 'quotedText'],
    },
  },
  required: ['servingSize', 'sugar', 'sodium', 'fat', 'packageInfo'],
};

/**
 * Bangun prompt konfirmasi netral (tahap 3) dengan jebakan kontrol agar model
 * tidak mengonfirmasi Lemak Jenuh sebagai Lemak Total, %AKG sebagai nilai gizi,
 * atau kolom Per 100 ml sebagai Per sajian.
 */
export function buildConfirmPrompt(agreedValues = {}) {
  const pkgLine =
    agreedValues.packageSize !== null && agreedValues.packageSize !== undefined
      ? `- Volume kemasan / sajian per kemasan terhitung: ${agreedValues.packageSize} ml`
      : '- Volume kemasan: tidak diketahui (jawab CANNOT_TELL atau YES jika memang tidak tertulis)';

  return `Periksa foto label gizi ini secara objektif. JANGAN mengasumsikan benar; jawab "NO" atau "CANNOT_TELL" jika ada keraguan sedikit pun.
Kandidat nilai per sajian yang akan dikonfirmasi:
- Takaran saji: ${agreedValues.servingSize} ml (pastikan ini volume metrik per sajian tercetak, BUKAN hitungan wadah seperti "1 botol")
- Gula (Sugars): ${agreedValues.sugar} g (pastikan BUKAN Karbohidrat Total dan BUKAN persentase %AKG/%DV)
- Natrium / Garam (Sodium / Salt): ${agreedValues.sodium} mg (pastikan BUKAN persentase %AKG/%DV)
- Lemak Total (Total Fat): ${agreedValues.fat} g (pastikan ini Lemak Total, BUKAN Lemak Jenuh / Saturated Fat, dan BUKAN %AKG/%DV)
${pkgLine}

Untuk setiap field, berikan:
- "verdict": "YES" hanya jika angka persis tersebut terlihat jelas pada foto di baris dan kolom yang benar; "NO" jika berbeda atau tertukar (misalnya ternyata Lemak Jenuh atau %AKG); "CANNOT_TELL" jika buram/terpotong/ragu.
- "quotedText": kutip teks persis dari foto yang menjadi dasar (wajib memuat angka tersebut jika verdict "YES").`;
}

function numbersMatch(a, b) {
  if (a === null || a === undefined || b === null || b === undefined) {
    return a === b;
  }
  const numA = Number(a);
  const numB = Number(b);
  if (!Number.isFinite(numA) || !Number.isFinite(numB)) return false;
  return Math.abs(numA - numB) <= 0.01;
}

function hasBlockingTableIssue(res) {
  if (!res || res.analysisStatus === 'NO_TABLE') return 'NO_TABLE';
  if (res.cropped) return 'CROPPED';
  const details = res.fieldDetails || {};
  const reasons = Object.values(details).map((d) => d?.reason).filter(Boolean);
  if (reasons.includes('AMBIGUOUS_COLUMN')) return 'AMBIGUOUS_COLUMN';
  if (reasons.includes('CONFLICT')) return 'CONFLICT';
  if (res.packageSizeReason === 'AMBIGUOUS_PACK') return 'AMBIGUOUS_PACK';
  if (res.packageSizeReason === 'CONFLICT') return 'PACKAGE_CONFLICT';
  if (res.isPowderMass) return 'POWDER_MASS';
  if (details.servingSize?.isFlOzConversion) return 'FL_OZ_CONVERSION';
  return null;
}

/**
 * Bandingkan dua pembacaan independen A dan B secara deterministik.
 */
export function compareReadings(resA, resB) {
  if (!resA || !resB) {
    return { agreed: false, conflicts: [], agreedValues: null, reason: 'MISSING_READING' };
  }

  const issueA = hasBlockingTableIssue(resA);
  if (issueA) {
    return { agreed: false, conflicts: [], agreedValues: null, reason: issueA };
  }
  const issueB = hasBlockingTableIssue(resB);
  if (issueB) {
    return { agreed: false, conflicts: [], agreedValues: null, reason: issueB };
  }

  const requiredFields = ['servingSize', 'sugar', 'sodium', 'fat'];
  const conflicts = [];

  for (const field of requiredFields) {
    const detA = resA.fieldDetails?.[field];
    const detB = resB.fieldDetails?.[field];
    const valA = resA.fields?.[field];
    const valB = resB.fields?.[field];

    if (detA?.tier !== 'VERIFIED' || detB?.tier !== 'VERIFIED') {
      conflicts.push(field);
      continue;
    }
    if (!numbersMatch(valA, valB)) {
      conflicts.push(field);
    }
  }

  // Bandingkan informasi kemasan bila salah satu memiliki nilai
  const pkgA = resA.packageSize ?? null;
  const pkgB = resB.packageSize ?? null;
  if (!numbersMatch(pkgA, pkgB)) {
    conflicts.push('packageSize');
  }

  if (conflicts.length > 0) {
    return {
      agreed: false,
      conflicts,
      agreedValues: null,
      reason: `DISAGREEMENT:${conflicts.join(',')}`,
    };
  }

  return {
    agreed: true,
    conflicts: [],
    agreedValues: {
      servingSize: resA.fields.servingSize,
      sugar: resA.fields.sugar,
      sodium: resA.fields.sodium,
      fat: resA.fields.fat,
      servingsPerContainer: resA.fields.servingsPerContainer ?? null,
      packageSize: resA.packageSize ?? null,
      packageSizeAssumed: Boolean(resA.packageSizeAssumed),
      packageSizeTier: resA.packageSizeTier ?? 'MISSING',
    },
    reason: null,
  };
}

/**
 * Pemeriksaan kewajaran fisika dan konsistensi energi Atwater (lokal, deterministik).
 */
export function checkPhysicsAndAtwater(parsedResult) {
  if (!parsedResult || !parsedResult.fields) {
    return { ok: false, reason: 'NO_FIELDS' };
  }

  const { servingSize, sugar, fat } = parsedResult.fields;
  const extras = parsedResult.extras || {};

  if (Number.isFinite(sugar) && Number.isFinite(servingSize) && servingSize > 0) {
    if (sugar > 0.6 * servingSize) {
      return { ok: false, reason: 'PHYSICS_SUGAR_EXCEEDS_SERVING' };
    }
  }

  if (Number.isFinite(fat) && Number.isFinite(extras.saturatedFat)) {
    if (extras.saturatedFat > fat + 0.01) {
      return { ok: false, reason: 'PHYSICS_SATURATED_FAT_GT_TOTAL_FAT' };
    }
  }

  if (Number.isFinite(sugar) && Number.isFinite(extras.carbs)) {
    if (sugar > extras.carbs + 0.01) {
      return { ok: false, reason: 'PHYSICS_SUGAR_GT_CARBS' };
    }
  }

  if (
    Number.isFinite(extras.energy) &&
    Number.isFinite(extras.carbs) &&
    Number.isFinite(extras.protein) &&
    Number.isFinite(fat)
  ) {
    const expectedKcal = 4 * extras.carbs + 4 * extras.protein + 9 * fat;
    const tolerance = Math.max(0.2 * expectedKcal, 10);
    if (Math.abs(extras.energy - expectedKcal) > tolerance) {
      return { ok: false, reason: 'PHYSICS_ATWATER_MISMATCH' };
    }
  }

  return { ok: true, reason: null };
}

function quoteContainsNumber(quotedText, targetValue) {
  if (!quotedText || typeof quotedText !== 'string') return false;
  if (!Number.isFinite(targetValue)) return false;

  const normalized = quotedText.replace(/,/g, '.');
  const matches = normalized.match(/\d+(?:\.\d+)?/g);
  if (!matches) return false;

  return matches.some((token) => {
    const num = Number(token);
    if (!Number.isFinite(num)) return false;
    if (Math.abs(num - targetValue) <= 0.05) return true;
    // Dukungan konversi g <-> mg (mis. natrium 0.09 g = 90 mg)
    if (Math.abs(num * 1000 - targetValue) <= 0.5) return true;
    return false;
  });
}

/**
 * Validasi jawaban tahap 3: setiap field wajib harus VERDICT "YES"
 * dan quotedText harus memuat angka yang disepakati.
 */
export function validateConfirmationVerdicts(confirmResponse, agreedValues) {
  if (!confirmResponse || typeof confirmResponse !== 'object' || !agreedValues) {
    return { ok: false, reason: 'CONFIRM_INVALID_RESPONSE' };
  }

  const requiredFields = ['servingSize', 'sugar', 'sodium', 'fat'];
  for (const field of requiredFields) {
    const item = confirmResponse[field];
    if (!item || item.verdict !== 'YES') {
      return { ok: false, reason: `CONFIRM_REJECTED_${field.toUpperCase()}` };
    }
    if (!quoteContainsNumber(item.quotedText, agreedValues[field])) {
      return { ok: false, reason: `CONFIRM_QUOTE_MISMATCH_${field.toUpperCase()}` };
    }
  }

  return { ok: true, reason: null };
}

/**
 * Evaluasi menyeluruh apakah hasil OCR memenuhi seluruh kriteria auto-hitung.
 */
export function evaluateAutoCalculate({
  resA,
  resB,
  confirmResponse = null,
  crossCheckMismatch = false,
  autoEnabled = true,
}) {
  if (!autoEnabled) {
    return {
      autoCalculate: false,
      needsMissingQuestion: false,
      missingQuestionType: null,
      reason: 'AUTO_DISABLED_BY_USER',
      agreedValues: null,
    };
  }

  // Kasus khusus Bagian 3: minuman serbuk (takaran saji hanya gram)
  if (
    resA?.isPowderMass &&
    resB?.isPowderMass &&
    resA?.fieldDetails?.sugar?.tier === 'VERIFIED' &&
    resB?.fieldDetails?.sugar?.tier === 'VERIFIED' &&
    resA?.fieldDetails?.sodium?.tier === 'VERIFIED' &&
    resB?.fieldDetails?.sodium?.tier === 'VERIFIED' &&
    resA?.fieldDetails?.fat?.tier === 'VERIFIED' &&
    resB?.fieldDetails?.fat?.tier === 'VERIFIED' &&
    numbersMatch(resA.fields?.sugar, resB.fields?.sugar) &&
    numbersMatch(resA.fields?.sodium, resB.fields?.sodium) &&
    numbersMatch(resA.fields?.fat, resB.fields?.fat) &&
    !resA.cropped &&
    !resB.cropped &&
    !crossCheckMismatch
  ) {
    return {
      autoCalculate: false,
      needsMissingQuestion: true,
      missingQuestionType: 'powder_water',
      reason: 'MISSING_POWDER_WATER_VOLUME',
      agreedValues: {
        servingSize: null,
        sugar: resA.fields.sugar,
        sodium: resA.fields.sodium,
        fat: resA.fields.fat,
        servingsPerContainer: resA.fields.servingsPerContainer ?? null,
        packageSize: null,
      },
    };
  }

  const cmp = compareReadings(resA, resB);
  if (!cmp.agreed) {
    return {
      autoCalculate: false,
      needsMissingQuestion: false,
      missingQuestionType: null,
      reason: cmp.reason,
      agreedValues: null,
      conflicts: cmp.conflicts,
    };
  }

  const physics = checkPhysicsAndAtwater(resA);
  if (!physics.ok) {
    return {
      autoCalculate: false,
      needsMissingQuestion: false,
      missingQuestionType: null,
      reason: physics.reason,
      agreedValues: cmp.agreedValues,
    };
  }

  if (crossCheckMismatch) {
    return {
      autoCalculate: false,
      needsMissingQuestion: false,
      missingQuestionType: null,
      reason: 'DATASET_CROSSCHECK_MISMATCH',
      agreedValues: cmp.agreedValues,
    };
  }

  const confirm = validateConfirmationVerdicts(confirmResponse, cmp.agreedValues);
  if (!confirm.ok) {
    return {
      autoCalculate: false,
      needsMissingQuestion: false,
      missingQuestionType: null,
      reason: confirm.reason,
      agreedValues: cmp.agreedValues,
    };
  }

  // Bagian 3: jika semua lolos tetapi volume kemasan belum diketahui secara VERIFIED
  if (
    cmp.agreedValues.packageSize === null ||
    cmp.agreedValues.packageSizeAssumed ||
    cmp.agreedValues.packageSizeTier !== 'VERIFIED'
  ) {
    return {
      autoCalculate: false,
      needsMissingQuestion: true,
      missingQuestionType: 'package_volume',
      reason: 'MISSING_PACKAGE_VOLUME',
      agreedValues: cmp.agreedValues,
    };
  }

  return {
    autoCalculate: true,
    needsMissingQuestion: false,
    missingQuestionType: null,
    reason: null,
    agreedValues: cmp.agreedValues,
  };
}

export { parseNumberStrict };
