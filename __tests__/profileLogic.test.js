import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getProfileInitials,
  validateName,
  validateAge,
  validateGender,
  validateEmail,
  validateHeightCm,
  validateWeightKg,
  calculateBmi,
  validateHealthTargets,
  normalizeProfileObject,
  AVATAR_COLORS,
  RECOMMENDED_SUGAR_LIMIT_G,
  RECOMMENDED_SODIUM_LIMIT_MG,
} from '../src/services/profileValidation';
import { computeProfileActivityStats } from '../src/services/profileStats';
import { buildHistoryCsv, escapeCsvCell } from '../src/services/csvExport';
import { storageService } from '../src/services/storage';

describe('Fase 1 — Matriks Kasus Tepi Logika Profil', () => {
  describe('Inisial & Warna Avatar (C1)', () => {
    test.each([
      ['', '?'],
      ['   ', '?'],
      [null, '?'],
      ['Budi', 'B'],
      ['  Budi   Santoso  ', 'BS'],
      ['Ahmad Zaen Asy', 'AZ'],
      ['😊 Budi', '😊B'],
    ])('getProfileInitials(%p) -> %p', (input, expected) => {
      expect(getProfileInitials(input)).toBe(expected);
    });

    test('tersedia 6–8 pilihan warna avatar dengan teks kontras tinggi', () => {
      expect(AVATAR_COLORS.length).toBeGreaterThanOrEqual(6);
      expect(AVATAR_COLORS.length).toBeLessThanOrEqual(8);
      for (const c of AVATAR_COLORS) {
        expect(c.bg).toMatch(/^#[0-9A-F]{6}$/i);
        expect(c.text).toBe('#FFFFFF');
      }
    });
  });

  describe('Validasi Nama (Matriks F)', () => {
    test('menolak kosong dan spasi saja, serta > 100 karakter', () => {
      expect(validateName('').valid).toBe(false);
      expect(validateName('   ').valid).toBe(false);
      expect(validateName('a'.repeat(101)).valid).toBe(false);
    });

    test('menerima emoji, karakter RTL, dan menormalisasi spasi ganda', () => {
      expect(validateName('  Budi   Santoso  ')).toEqual({
        valid: true,
        value: 'Budi Santoso',
        error: null,
      });
      expect(validateName('Budi 😊').valid).toBe(true);
      expect(validateName('أحمد').valid).toBe(true);
      expect(validateName('a'.repeat(100)).valid).toBe(true);
    });
  });

  describe('Validasi Usia (Matriks F)', () => {
    test.each([
      ['21', true, 21],
      [' 21 ', true, 21],
      ['1', true, 1],
      ['120', true, 120],
      ['0', false, null],
      ['121', false, null],
      ['-1', false, null],
      ['21.5', false, null],
      ['2e1', false, null],
      ['12abc', false, null],
      ['abc', false, null],
      ['', false, null],
      ['   ', false, null],
      ['9999999999', false, null],
    ])('validateAge(%p) -> valid=%p', (input, valid, expectedVal) => {
      const res = validateAge(input);
      expect(res.valid).toBe(valid);
      expect(res.value).toBe(expectedVal);
    });
  });

  describe('Validasi Jenis Kelamin', () => {
    test('menerima Laki-laki dan Perempuan, menolak nilai di luar daftar', () => {
      expect(validateGender('Laki-laki').valid).toBe(true);
      expect(validateGender('Perempuan').valid).toBe(true);
      expect(validateGender('Lainnya').valid).toBe(false);
      expect(validateGender('').valid).toBe(false);
    });
  });

  describe('Validasi Email (Matriks F)', () => {
    test.each([
      ['', true, undefined],
      ['   ', true, undefined],
      [null, true, undefined],
      [' A@B.CO ', true, 'a@b.co'],
      ['user@example.com', true, 'user@example.com'],
      ['a@b', false, null],
      ['a b@c.com', false, null],
      ['@c.com', false, null],
      ['a@@c.com', false, null],
      ['a@.com', false, null],
      ['a@b..com', false, null],
      [`${'a'.repeat(248)}@b.com`, true, `${'a'.repeat(248)}@b.com`], // 254 chars
      [`${'a'.repeat(249)}@b.com`, false, null], // 255 chars
    ])('validateEmail(%p) -> valid=%p', (input, valid, expectedVal) => {
      const res = validateEmail(input);
      expect(res.valid).toBe(valid);
      expect(res.value).toBe(expectedVal);
    });
  });

  describe('Validasi Tinggi, Berat, dan IMT (Matriks F)', () => {
    test('menerima koma desimal, kosong opsional, dan menolak di luar rentang', () => {
      expect(validateHeightCm('170')).toEqual({ valid: true, value: 170, error: null });
      expect(validateHeightCm('170,5')).toEqual({ valid: true, value: 170.5, error: null });
      expect(validateHeightCm('').value).toBeUndefined();
      expect(validateHeightCm('49').valid).toBe(false);
      expect(validateHeightCm('251').valid).toBe(false);
      expect(validateHeightCm('abc').valid).toBe(false);

      expect(validateWeightKg('65,5')).toEqual({ valid: true, value: 65.5, error: null });
      expect(validateWeightKg('').value).toBeUndefined();
      expect(validateWeightKg('9').valid).toBe(false);
      expect(validateWeightKg('401').valid).toBe(false);
      expect(validateWeightKg('abc').valid).toBe(false);
    });

    test('IMT batas 18,5 dan 25 + catatan non-diagnosis', () => {
      expect(calculateBmi(170, undefined)).toBeNull();
      expect(calculateBmi(undefined, 60)).toBeNull();
      expect(calculateBmi(undefined, undefined)).toBeNull();

      // 18.4 -> Berat badan kurang
      const under = calculateBmi(100, 18.4);
      expect(under.bmi).toBe(18.4);
      expect(under.category).toBe('Berat badan kurang');
      expect(under.note).toBe('Perkiraan umum, bukan diagnosis');

      // 18.5 -> Normal
      const normalLow = calculateBmi(100, 18.5);
      expect(normalLow.bmi).toBe(18.5);
      expect(normalLow.category).toBe('Normal');

      // 25.0 -> Berat badan berlebih
      const over = calculateBmi(100, 25);
      expect(over.bmi).toBe(25);
      expect(over.category).toBe('Berat badan berlebih');
    });
  });

  describe('Validasi Target Kesehatan (Matriks F)', () => {
    test.each([
      [4, 2000, false],
      [5, 2000, true],
      [200, 2000, true],
      [201, 2000, false],
      [50, 199, false],
      [50, 200, true],
      [50, 5000, true],
      [50, 5001, false],
      ['abc', '2000', false],
      ['50', 'xyz', false],
    ])('sugar=%p, sodium=%p -> valid=%p', (sugar, sodium, valid) => {
      const res = validateHealthTargets({
        healthFocus: 'umum',
        dailySugarLimit: sugar,
        dailySodiumLimit: sodium,
      });
      expect(res.valid).toBe(valid);
    });

    test('konstanta rekomendasi Kemenkes / umum', () => {
      expect(RECOMMENDED_SUGAR_LIMIT_G).toBe(50);
      expect(RECOMMENDED_SODIUM_LIMIT_MG).toBe(2000);
    });
  });

  describe('Ringkasan Aktivitas Lokal (profileStats - Matriks F)', () => {
    test('riwayat kosong -> total 0, avg null, streak 0', () => {
      const stats = computeProfileActivityStats([], 50, new Date(2026, 11, 16, 12, 0));
      expect(stats).toEqual({
        totalScans: 0,
        avgSugar7Days: null,
        activeDays7: 0,
        gradeDistribution: { A: 0, B: 0, C: 0, D: 0 },
        streakDays: 0,
      });
    });

    test('item tanpa totalPackageSugar, timestamp rusak, dan 00:30 WIB (17:30Z H-1)', () => {
      // Simulasi lokal: buat timestamp pada hari referensi 16 Des 2026 pukul 00:30 lokal
      const ref = new Date(2026, 11, 16, 10, 0, 0);
      const todayEarly = new Date(2026, 11, 16, 0, 30, 0).toISOString();
      const yesterday = new Date(2026, 11, 15, 14, 0, 0).toISOString();
      const twoDaysAgo = new Date(2026, 11, 14, 14, 0, 0).toISOString();

      const history = [
        { id: '1', productName: 'A', timestamp: todayEarly, sugar: 10, servingSize: 250, overallGrade: 'C' }, // 25g (<= 50)
        { id: '2', productName: 'B', timestamp: yesterday, totalPackageSugar: 30, overallGrade: 'B' }, // 30g (<= 50)
        { id: '3', productName: 'C', timestamp: twoDaysAgo, totalPackageSugar: 60, overallGrade: 'D' }, // 60g (> 50, memutus streak)
        { id: '4', productName: 'Bad', timestamp: 'invalid-date', totalPackageSugar: 10 },
      ];

      const stats = computeProfileActivityStats(history, 50, ref);
      expect(stats.totalScans).toBe(4);
      expect(stats.streakDays).toBe(2);
      expect(stats.avgSugar7Days).toBe(Number(((25 + 30 + 60) / 3).toFixed(1)));
      expect(stats.gradeDistribution).toEqual({ A: 0, B: 1, C: 1, D: 1 });

      // Jika batas harian diturunkan ke 20g, hari ini (25g) melebihi batas -> streak 0
      const strictStats = computeProfileActivityStats(history, 20, ref);
      expect(strictStats.streakDays).toBe(0);
    });

    test('hari ini tanpa data -> streak 0 meski kemarin patuh', () => {
      const ref = new Date(2026, 11, 16, 10, 0, 0);
      const yesterday = new Date(2026, 11, 15, 14, 0, 0).toISOString();
      const stats = computeProfileActivityStats(
        [{ id: '1', productName: 'Teh', timestamp: yesterday, totalPackageSugar: 10, overallGrade: 'A' }],
        50,
        ref
      );
      expect(stats.streakDays).toBe(0);
      expect(stats.avgSugar7Days).toBe(10);
    });
  });

  describe('Ekspor CSV (Matriks F)', () => {
    test('escaping RFC 4180 dan proteksi CSV injection', () => {
      expect(escapeCsvCell('Teh, "Melati"\nSegar')).toBe('"Teh, ""Melati""\nSegar"');
      expect(escapeCsvCell('=cmd|calc')).toBe("'=cmd|calc");
      expect(escapeCsvCell('+1')).toBe("'+1");
      expect(escapeCsvCell('-1')).toBe("'-1");
      expect(escapeCsvCell('@x')).toBe("'@x");
      expect(escapeCsvCell('\tcell')).toBe("'\tcell");
    });

    test('BOM UTF-8 dan performa 5000 item cepat (< 1000 ms)', () => {
      const items = Array.from({ length: 5000 }, (_, i) => ({
        id: `id-${i}`,
        productName: i === 0 ? '=SUM(A1)' : `Produk, "Uji" ${i}`,
        timestamp: '2026-12-16T01:00:00.000Z',
        servingSize: 250,
        packageSize: 250,
        sugar: 5,
        sodium: 10,
        fat: 0,
        totalPackageSugar: 12.5,
        overallGrade: 'B',
        score: 80,
      }));
      const start = Date.now();
      const csv = buildHistoryCsv(items);
      const elapsed = Date.now() - start;
      expect(csv.startsWith('\uFEFF')).toBe(true);
      expect(csv).toContain("'=SUM(A1)");
      expect(csv).toContain('"Produk, ""Uji"" 1"');
      expect(elapsed).toBeLessThan(1000);
    });
  });

  describe('Normalisasi & Penyimpanan Profil (D1, D2, C2a)', () => {
    beforeEach(async () => {
      await AsyncStorage.clear();
    });

    test('profil lama tanpa field baru tetap valid dan dinormalisasi aman', async () => {
      const legacy = {
        name: 'Budi',
        age: 22,
        gender: 'Laki-laki',
        healthFocus: 'umum',
        dailySugarLimit: 50,
        isConfigured: true,
      };
      await AsyncStorage.setItem('@nutrisip_user_profile', JSON.stringify(legacy));
      const loaded = await storageService.getUserProfile();
      expect(loaded).not.toBeNull();
      expect(loaded.name).toBe('Budi');
      expect(loaded.email).toBeUndefined();
      expect(loaded.heightCm).toBeUndefined();
      expect(loaded.weightKg).toBeUndefined();
      expect(loaded.dailySodiumLimit).toBe(2000);
    });

    test('menghapus email/tinggi/berat benar-benar menghapus field dari penyimpanan', async () => {
      await storageService.saveUserProfile({
        name: 'Sari',
        age: 25,
        gender: 'Perempuan',
        email: 'SARI@MAIL.COM',
        heightCm: '160,5',
        weightKg: '55',
        isConfigured: true,
      });
      let saved = await storageService.getUserProfile();
      expect(saved.email).toBe('sari@mail.com');
      expect(saved.heightCm).toBe(160.5);
      expect(saved.weightKg).toBe(55);

      await storageService.saveUserProfile({
        ...saved,
        email: '',
        heightCm: '',
        weightKg: '',
      });
      const rawJson = JSON.parse(await AsyncStorage.getItem('@nutrisip_user_profile'));
      expect('email' in rawJson).toBe(false);
      expect('heightCm' in rawJson).toBe(false);
      expect('weightKg' in rawJson).toBe(false);
    });

    test('JSON korup dan tipe salah tidak membuat crash', async () => {
      await AsyncStorage.setItem('@nutrisip_user_profile', '{broken-json');
      expect(await storageService.getUserProfile()).toBeNull();

      const badTypes = normalizeProfileObject({
        name: 'Andi',
        email: 123,
        heightCm: -50,
        weightKg: 'abc',
        themePreference: 'neon-pink',
      });
      expect(badTypes.email).toBeUndefined();
      expect(badTypes.heightCm).toBeUndefined();
      expect(badTypes.weightKg).toBeUndefined();
      expect(badTypes.themePreference).toBe('light');
    });

    test('saveUserProfile gagal saat disk penuh mengembalikan false tanpa melempar error', async () => {
      const spy = jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('Disk full'));
      const ok = await storageService.saveUserProfile({ name: 'Budi', isConfigured: true });
      expect(ok).toBe(false);
      spy.mockRestore();
    });
  });
});
