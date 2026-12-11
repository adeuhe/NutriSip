import { StyleSheet } from 'react-native';

export const PALETTE = {
  light: {
    bg: '#FFFFFF',
    surface: '#F7F7F7',
    text: '#1A1A1A',
    muted: '#6B6B6B',
    border: '#E7E7E7',
    danger: '#B3261E',
    onAccent: '#FFFFFF',
    overlay: 'rgba(0, 0, 0, 0.45)',
    grade: {
      A: '#1F7A45',
      B: '#4F8A2E',
      C: '#A87400',
      D: '#B3261E',
    },
  },
  dark: {
    bg: '#121212',
    surface: '#1C1C1C',
    text: '#ECECEC',
    muted: '#8C8C8C',
    border: '#2A2A2A',
    danger: '#E5736B',
    onAccent: '#121212',
    overlay: 'rgba(0, 0, 0, 0.65)',
    grade: {
      A: '#4CAF7A',
      B: '#8DC26F',
      C: '#E0B040',
      D: '#E5736B',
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
  control: 8,
  modalTop: 12,
};

export const HAIRLINE = StyleSheet.hairlineWidth;

export function getTheme(isDarkMode) {
  return isDarkMode ? PALETTE.dark : PALETTE.light;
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
