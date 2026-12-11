import { StyleSheet } from 'react-native';

export const GRADE_PALETTE = {
  A: { bg: '#00873E', text: '#FFFFFF', tintLight: 'rgba(0, 135, 62, 0.14)', tintDark: 'rgba(76, 208, 138, 0.16)' },
  B: { bg: '#8BC34A', text: '#1B2A05', tintLight: 'rgba(139, 195, 74, 0.22)', tintDark: 'rgba(165, 217, 107, 0.16)' },
  C: { bg: '#F5B301', text: '#3A2A00', tintLight: 'rgba(245, 179, 1, 0.18)', tintDark: 'rgba(255, 201, 60, 0.16)' },
  D: { bg: '#D32F2F', text: '#FFFFFF', tintLight: 'rgba(211, 47, 47, 0.14)', tintDark: 'rgba(255, 107, 99, 0.16)' },
};

export const PALETTE = {
  light: {
    bg: '#F4F8F5',
    surface: '#FFFFFF',
    surfaceMuted: '#EDF3EF',
    text: '#16201A',
    muted: '#5E6B63',
    border: '#DCE6DF',
    brand: '#1F7A45',
    onBrand: '#FFFFFF',
    danger: '#C62828',
    overlay: 'rgba(22, 32, 26, 0.45)',
    gradeText: {
      A: '#00873E',
      B: '#4C7A1A',
      C: '#8F5B00', // >= 4.5:1 di atas #FFFFFF dan #F4F8F5 (pengganti #A86B00 ~4.1:1)
      D: '#C62828',
    },
  },
  dark: {
    bg: '#0F1512',
    surface: '#17201B',
    surfaceMuted: '#1F2B24',
    text: '#E8F0EA',
    muted: '#8A9A90',
    border: '#26332B',
    brand: '#4CAF7A',
    onBrand: '#0B1A11',
    danger: '#FF6B63',
    overlay: 'rgba(0, 0, 0, 0.65)',
    gradeText: {
      A: '#4CD08A',
      B: '#A5D96B',
      C: '#FFC93C',
      D: '#FF6B63',
    },
  },
};

export const TYPE = {
  h1: { fontSize: 24, fontWeight: '600', lineHeight: 30 },
  h2: { fontSize: 18, fontWeight: '600', lineHeight: 24 },
  body: { fontSize: 16, fontWeight: '400', lineHeight: 22 },
  bodyMedium: { fontSize: 16, fontWeight: '500', lineHeight: 22 },
  sub: { fontSize: 14, fontWeight: '400', lineHeight: 20 },
  subMedium: { fontSize: 14, fontWeight: '500', lineHeight: 20 },
  subSemi: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  caption: { fontSize: 13, fontWeight: '400', lineHeight: 18 },
  captionMedium: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  small: { fontSize: 11, fontWeight: '500', lineHeight: 15 },
};

export const SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  screen: 20,
  xl: 24,
};

export const RADIUS = {
  control: 10,
  card: 12,
  modalTop: 12,
};

export const HAIRLINE = StyleSheet.hairlineWidth;

export function getTheme(isDarkMode) {
  return isDarkMode ? PALETTE.dark : PALETTE.light;
}

export function getGradeBadgeStyle(grade) {
  return GRADE_PALETTE[grade] || GRADE_PALETTE.B;
}

export function formatDecimalId(value, digits = 1) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return num.toFixed(digits).replace('.', ',');
}

const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatDateId(isoString) {
  if (!isoString) return 'Tanggal tidak valid';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return 'Tanggal tidak valid';
  const day = d.getDate();
  const month = MONTHS_ID[d.getMonth()] || '';
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year}, ${hh}.${mm}`;
}
