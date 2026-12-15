import { parseServingsPerContainer } from '../src/services/visionOcr';

describe('visionOcr.js - parseServingsPerContainer', () => {
  test('menerima angka desimal titik dan koma ("1.5", "1,5", 1.5)', () => {
    expect(parseServingsPerContainer('1.5')).toBe(1.5);
    expect(parseServingsPerContainer('1,5')).toBe(1.5);
    expect(parseServingsPerContainer(1.5)).toBe(1.5);
  });

  test('menerima teks bilingual Sajian per Kemasan / Servings per Container', () => {
    expect(parseServingsPerContainer('Sajian per Kemasan: 1,5')).toBe(1.5);
    expect(parseServingsPerContainer('Servings per Container 1.5')).toBe(1.5);
    expect(parseServingsPerContainer('Sajian per Kemasan / Servings per Container: 2')).toBe(2);
  });

  test('menangani salah baca OCR umum (O<->0, l/I<->1, spasi)', () => {
    expect(parseServingsPerContainer('l.5')).toBe(1.5);
    expect(parseServingsPerContainer('I,5')).toBe(1.5);
    expect(parseServingsPerContainer('1.O')).toBe(1);
    expect(parseServingsPerContainer('1 . 5')).toBe(1.5);
    expect(parseServingsPerContainer('l , 5 sajian')).toBe(1.5);
  });

  test('mengembalikan null bila tidak terbaca atau kosong (bukan 1, bukan 100)', () => {
    expect(parseServingsPerContainer(null)).toBeNull();
    expect(parseServingsPerContainer(undefined)).toBeNull();
    expect(parseServingsPerContainer('')).toBeNull();
    expect(parseServingsPerContainer('   ')).toBeNull();
    expect(parseServingsPerContainer('tidak ada')).toBeNull();
    expect(parseServingsPerContainer('none')).toBeNull();
    expect(parseServingsPerContainer('N/A')).toBeNull();
    expect(parseServingsPerContainer(0)).toBeNull();
    expect(parseServingsPerContainer(-1)).toBeNull();
  });
});
