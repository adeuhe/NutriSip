export const RECOMMENDED_SUGAR_LIMIT_G = 50;
export const RECOMMENDED_SODIUM_LIMIT_MG = 2000;
export const SUGAR_LIMIT_MIN = 5;
export const SUGAR_LIMIT_MAX = 200;
export const SODIUM_LIMIT_MIN = 200;
export const SODIUM_LIMIT_MAX = 5000;
export const AGE_MIN = 1;
export const AGE_MAX = 120;
export const HEIGHT_MIN_CM = 50;
export const HEIGHT_MAX_CM = 250;
export const WEIGHT_MIN_KG = 10;
export const WEIGHT_MAX_KG = 400;
export const EMAIL_MAX_LENGTH = 254;
export const NAME_MAX_LENGTH = 100;

export const GENDER_OPTIONS = ['Laki-laki', 'Perempuan'];
export const THEME_PREFERENCES = ['light', 'dark', 'system'];

export const HEALTH_FOCUS_OPTIONS = [
  {
    id: 'umum',
    title: 'Pola sehat seimbang',
    shortLabel: 'Pola sehat seimbang',
    desc: 'Panduan umum untuk memantau asupan gula, natrium, dan lemak harian.',
  },
  {
    id: 'diabetes',
    title: 'Diabetes atau batasi gula',
    shortLabel: 'Waspada gula (Diabetes)',
    desc: 'Menampilkan peringatan tegas saat kadar gula minuman berada di level C atau D.',
  },
  {
    id: 'hipertensi',
    title: 'Hipertensi atau batasi natrium',
    shortLabel: 'Waspada natrium (Hipertensi)',
    desc: 'Memantau natrium (garam) tinggi pada minuman isotonik dan kemasan.',
  },
  {
    id: 'lemak',
    title: 'Rendah lemak dan kolesterol',
    shortLabel: 'Batasi lemak total',
    desc: 'Memberi tanda pada minuman tinggi lemak total seperti susu penuh dan krimer.',
  },
];

// Semua warna latar berikut memiliki rasio kontras >= 5.0:1 dengan teks putih (#FFFFFF)
export const AVATAR_COLORS = [
  { id: 'forest', label: 'Hijau Hutan', bg: '#1F7A45', text: '#FFFFFF' },
  { id: 'cobalt', label: 'Biru Kobalt', bg: '#0B5ED7', text: '#FFFFFF' },
  { id: 'teal', label: 'Teal Tua', bg: '#0E7490', text: '#FFFFFF' },
  { id: 'purple', label: 'Ungu Tua', bg: '#6D28D9', text: '#FFFFFF' },
  { id: 'amber', label: 'Oranye Tua', bg: '#9A3412', text: '#FFFFFF' },
  { id: 'rose', label: 'Merah Mawar', bg: '#BE123C', text: '#FFFFFF' },
  { id: 'slate', label: 'Abu Arang', bg: '#374151', text: '#FFFFFF' },
];

export const DEFAULT_AVATAR_COLOR = AVATAR_COLORS[0].bg;

export function getAvatarPalette(colorHex) {
  return AVATAR_COLORS.find(c => c.bg.toLowerCase() === String(colorHex || '').toLowerCase()) || AVATAR_COLORS[0];
}

export function getProfileInitials(name) {
  if (typeof name !== 'string') return '?';
  const cleaned = name.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '?';
  const parts = cleaned.split(' ').filter(Boolean);
  if (parts.length === 1) {
    const chars = Array.from(parts[0]);
    return (chars[0] || '?').toUpperCase();
  }
  const first = Array.from(parts[0])[0] || '';
  const second = Array.from(parts[1])[0] || '';
  return `${first}${second}`.toUpperCase() || '?';
}

export function validateName(raw) {
  if (typeof raw !== 'string') {
    return { valid: false, value: null, error: 'Nama tidak boleh kosong.' };
  }
  const normalized = raw.trim().replace(/\s+/g, ' ');
  if (!normalized) {
    return { valid: false, value: null, error: 'Nama tidak boleh kosong.' };
  }
  if (normalized.length > NAME_MAX_LENGTH) {
    return { valid: false, value: null, error: `Nama maksimal ${NAME_MAX_LENGTH} karakter.` };
  }
  return { valid: true, value: normalized, error: null };
}

export function validateAge(raw) {
  const str = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : '';
  if (!str || !/^\d+$/.test(str)) {
    return { valid: false, value: null, error: `Usia harus berupa angka bulat (${AGE_MIN}–${AGE_MAX}).` };
  }
  if (str.length > 4) {
    return { valid: false, value: null, error: `Usia harus antara ${AGE_MIN} sampai ${AGE_MAX} tahun.` };
  }
  const parsed = Number(str);
  if (!Number.isSafeInteger(parsed) || parsed < AGE_MIN || parsed > AGE_MAX) {
    return { valid: false, value: null, error: `Usia harus antara ${AGE_MIN} sampai ${AGE_MAX} tahun.` };
  }
  return { valid: true, value: parsed, error: null };
}

export function validateGender(raw) {
  if (typeof raw !== 'string' || !GENDER_OPTIONS.includes(raw)) {
    return { valid: false, value: null, error: 'Pilih jenis kelamin yang tersedia.' };
  }
  return { valid: true, value: raw, error: null };
}

export function validateEmail(raw) {
  if (raw === null || raw === undefined) {
    return { valid: true, value: undefined, error: null };
  }
  if (typeof raw !== 'string') {
    return { valid: false, value: null, error: 'Format email tidak valid.' };
  }
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) {
    return { valid: true, value: undefined, error: null };
  }
  if (trimmed.length > EMAIL_MAX_LENGTH) {
    return { valid: false, value: null, error: `Email maksimal ${EMAIL_MAX_LENGTH} karakter.` };
  }
  if (/\s/.test(trimmed)) {
    return { valid: false, value: null, error: 'Email tidak boleh mengandung spasi.' };
  }
  const atParts = trimmed.split('@');
  if (atParts.length !== 2 || !atParts[0] || !atParts[1]) {
    return { valid: false, value: null, error: 'Masukkan alamat email yang valid (contoh: nama@domain.com).' };
  }
  const domain = atParts[1];
  if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return { valid: false, value: null, error: 'Domain email harus valid (contoh: nama@domain.com).' };
  }
  return { valid: true, value: trimmed, error: null };
}

function validateOptionalMetric(raw, min, max, label, unit) {
  if (raw === null || raw === undefined) {
    return { valid: true, value: undefined, error: null };
  }
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < min || raw > max) {
      return { valid: false, value: null, error: `${label} harus antara ${min}–${max} ${unit}.` };
    }
    return { valid: true, value: Number(raw.toFixed(1)), error: null };
  }
  if (typeof raw !== 'string') {
    return { valid: false, value: null, error: `${label} harus berupa angka (${min}–${max} ${unit}).` };
  }
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) {
    return { valid: true, value: undefined, error: null };
  }
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return { valid: false, value: null, error: `${label} harus berupa angka valid (${min}–${max} ${unit}).` };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return { valid: false, value: null, error: `${label} harus antara ${min}–${max} ${unit}.` };
  }
  return { valid: true, value: Number(parsed.toFixed(1)), error: null };
}

export function validateHeightCm(raw) {
  return validateOptionalMetric(raw, HEIGHT_MIN_CM, HEIGHT_MAX_CM, 'Tinggi badan', 'cm');
}

export function validateWeightKg(raw) {
  return validateOptionalMetric(raw, WEIGHT_MIN_KG, WEIGHT_MAX_KG, 'Berat badan', 'kg');
}

export function calculateBmi(heightCm, weightKg) {
  const h = Number(heightCm);
  const w = Number(weightKg);
  if (!Number.isFinite(h) || !Number.isFinite(w) || h < HEIGHT_MIN_CM || h > HEIGHT_MAX_CM || w < WEIGHT_MIN_KG || w > WEIGHT_MAX_KG) {
    return null;
  }
  const meters = h / 100;
  const bmi = Number((w / (meters * meters)).toFixed(1));
  let category = 'Normal';
  if (bmi < 18.5) category = 'Berat badan kurang';
  else if (bmi >= 25) category = 'Berat badan berlebih';
  return {
    bmi,
    category,
    note: 'Perkiraan umum, bukan diagnosis',
  };
}

export function validateHealthTargets({ healthFocus, dailySugarLimit, dailySodiumLimit }) {
  const errors = {};
  const validFocusIds = HEALTH_FOCUS_OPTIONS.map(o => o.id);
  const focus = validFocusIds.includes(healthFocus) ? healthFocus : 'umum';

  const sugarStr = typeof dailySugarLimit === 'number'
    ? String(dailySugarLimit)
    : typeof dailySugarLimit === 'string'
      ? dailySugarLimit.trim()
      : '';
  let sugarVal = null;
  if (!sugarStr || !/^\d+$/.test(sugarStr) || sugarStr.length > 4) {
    errors.dailySugarLimit = `Batas gula harus berupa angka (${SUGAR_LIMIT_MIN}–${SUGAR_LIMIT_MAX} g).`;
  } else {
    const parsed = Number(sugarStr);
    if (parsed < SUGAR_LIMIT_MIN || parsed > SUGAR_LIMIT_MAX) {
      errors.dailySugarLimit = `Batas gula harus antara ${SUGAR_LIMIT_MIN}–${SUGAR_LIMIT_MAX} g.`;
    } else {
      sugarVal = parsed;
    }
  }

  const sodiumStr = typeof dailySodiumLimit === 'number'
    ? String(dailySodiumLimit)
    : typeof dailySodiumLimit === 'string'
      ? dailySodiumLimit.trim()
      : '';
  let sodiumVal = null;
  if (!sodiumStr || !/^\d+$/.test(sodiumStr) || sodiumStr.length > 5) {
    errors.dailySodiumLimit = `Batas natrium harus berupa angka (${SODIUM_LIMIT_MIN}–${SODIUM_LIMIT_MAX} mg).`;
  } else {
    const parsed = Number(sodiumStr);
    if (parsed < SODIUM_LIMIT_MIN || parsed > SODIUM_LIMIT_MAX) {
      errors.dailySodiumLimit = `Batas natrium harus antara ${SODIUM_LIMIT_MIN}–${SODIUM_LIMIT_MAX} mg.`;
    } else {
      sodiumVal = parsed;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    values: {
      healthFocus: focus,
      dailySugarLimit: sugarVal,
      dailySodiumLimit: sodiumVal,
    },
  };
}

/**
 * Normalisasi objek profil dari AsyncStorage atau form agar aman dari field rusak/legacy.
 * Field opsional yang kosong dihapus (tidak disimpan sebagai string kosong).
 */
export function normalizeProfileObject(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (typeof raw.name !== 'string') return null;

  const trimmedName = raw.name.trim().replace(/\s+/g, ' ');
  const ageCheck = validateAge(raw.age);
  const genderCheck = validateGender(raw.gender);
  const focusIds = HEALTH_FOCUS_OPTIONS.map(o => o.id);
  const targets = validateHealthTargets({
    healthFocus: raw.healthFocus,
    dailySugarLimit: raw.dailySugarLimit ?? RECOMMENDED_SUGAR_LIMIT_G,
    dailySodiumLimit: raw.dailySodiumLimit ?? RECOMMENDED_SODIUM_LIMIT_MG,
  });

  const normalized = {
    ...raw,
    name: trimmedName || raw.name,
    age: ageCheck.valid ? ageCheck.value : 21,
    gender: genderCheck.valid ? genderCheck.value : GENDER_OPTIONS[0],
    healthFocus: focusIds.includes(raw.healthFocus) ? raw.healthFocus : 'umum',
    dailySugarLimit: targets.values.dailySugarLimit ?? RECOMMENDED_SUGAR_LIMIT_G,
    dailySodiumLimit: targets.values.dailySodiumLimit ?? RECOMMENDED_SODIUM_LIMIT_MG,
    avatarColor: getAvatarPalette(raw.avatarColor).bg,
    themePreference: THEME_PREFERENCES.includes(raw.themePreference) ? raw.themePreference : 'light',
  };

  // Bersihkan field opsional bila kosong atau bertipe salah
  const emailRes = validateEmail(raw.email);
  if (emailRes.valid && emailRes.value) {
    normalized.email = emailRes.value;
  } else {
    delete normalized.email;
  }

  const heightRes = validateHeightCm(raw.heightCm);
  if (heightRes.valid && heightRes.value !== undefined) {
    normalized.heightCm = heightRes.value;
  } else {
    delete normalized.heightCm;
  }

  const weightRes = validateWeightKg(raw.weightKg);
  if (weightRes.valid && weightRes.value !== undefined) {
    normalized.weightKg = weightRes.value;
  } else {
    delete normalized.weightKg;
  }

  return normalized;
}
