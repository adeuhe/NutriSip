import {
  getSugarLevel,
  getSodiumLevel,
  getFatLevel,
  calculateNutriGrade,
} from '../src/services/nutritionCalculator';

describe('FASE 2: nutritionCalculator.js - Batas Level & Normalisasi', () => {
  describe('2a. Nilai batas PERSIS per 100 ml', () => {
    test.each([
      [0, 'A'],
      [0.5, 'A'],
      [0.51, 'B'],
      [6.0, 'B'],
      [6.01, 'C'],
      [12.5, 'C'],
      [12.51, 'D'],
    ])('getSugarLevel(%s) => %s', (val, expected) => {
      expect(getSugarLevel(val)).toBe(expected);
    });

    test.each([
      [0, 'A'],
      [5, 'A'],
      [5.01, 'B'],
      [120, 'B'],
      [120.01, 'C'],
      [500, 'C'],
      [500.01, 'D'],
    ])('getSodiumLevel(%s) => %s', (val, expected) => {
      expect(getSodiumLevel(val)).toBe(expected);
    });

    test.each([
      [0, 'A'],
      [0.5, 'A'],
      [0.51, 'B'],
      [3, 'B'],
      [3.01, 'C'],
      [17, 'C'],
      [17.01, 'D'],
    ])('getFatLevel(%s) => %s', (val, expected) => {
      expect(getFatLevel(val)).toBe(expected);
    });

    test('Floating point precision: 0.1 + 0.2 <= 0.5 stays A', () => {
      expect(getSugarLevel(0.1 + 0.2)).toBe('A');
    });
  });

  describe('2b. Normalisasi per 100 ml & input takaran saji invalid', () => {
    test.each([0, -100, '', null, undefined, NaN, 'abc', Infinity])(
      'servingSize invalid (%p) harus ditolak dengan pesan validasi atau error',
      badSize => {
        const res = calculateNutriGrade({
          sugar: 10,
          sodium: 50,
          fat: 1,
          servingSize: badSize,
        });
        expect(res.validationError).toBeTruthy();
      }
    );

    test('Nilai gizi negatif harus ditolak dengan pesan validasi', () => {
      const res = calculateNutriGrade({
        sugar: -5,
        sodium: 10,
        fat: 0,
        servingSize: 100,
      });
      expect(res.validationError).toBeTruthy();
    });

    test('Desimal kecil dan volume besar (5000 ml) tidak menghasilkan NaN/Infinity', () => {
      const small = calculateNutriGrade({ sugar: 0.05, sodium: 0.5, fat: 0.01, servingSize: 10 });
      expect(Number.isFinite(small.sugar)).toBe(true);
      expect(small.sugar).toBeCloseTo(0.5, 5);

      const large = calculateNutriGrade({ sugar: 250, sodium: 1000, fat: 10, servingSize: 5000 });
      expect(Number.isFinite(large.sugar)).toBe(true);
      expect(large.sugar).toBeCloseTo(5.0, 5);
    });
  });

  describe('2c. Kasus nyata: botol 450 ml, takaran saji 200 ml, gula 20 g', () => {
    test('Menghitung 10 g/100ml (Level C) dan total gula satu botol 45 g (90% dari 50 g)', () => {
      const res = calculateNutriGrade({
        sugar: 20,
        sodium: 10,
        fat: 0,
        servingSize: 200,
        packageSize: 450,
        userProfile: { healthFocus: 'umum', dailySugarLimit: 50 },
      });
      expect(res.sugar).toBeCloseTo(10, 2);
      expect(res.sugarLevel).toBe('C');
      expect(res.overallGrade).toBe('C');
      expect(res.totalPackageSugar).toBeCloseTo(45, 2);
      expect(res.dailySugarPercent).toBeCloseTo(90, 1);
    });
  });

  describe('2c-2. Kasus uji: takaran saji 240 ml, 1.5 sajian/kemasan (360 ml), gula 22 g, natrium 60 mg, lemak 0 g', () => {
    test('Menghasilkan per 100 ml (gula 9,2 g, natrium 25 mg, lemak 0 g), total 33 g (66%), Grade C, skor 59', () => {
      const servingSize = 240;
      const servingsPerContainer = 1.5;
      const packageSize = servingSize * servingsPerContainer;
      const res = calculateNutriGrade({
        sugar: 22,
        sodium: 60,
        fat: 0,
        servingSize,
        packageSize,
        userProfile: { healthFocus: 'umum', dailySugarLimit: 50 },
      });
      expect(res.isValid).toBe(true);
      expect(res.packageSize).toBe(360);
      expect(res.sugar).toBeCloseTo(22 * (100 / 240), 2);
      expect(res.sodium).toBeCloseTo(25, 2);
      expect(res.fat).toBe(0);
      expect(res.sugarLevel).toBe('C');
      expect(res.sodiumLevel).toBe('B');
      expect(res.fatLevel).toBe('A');
      expect(res.overallGrade).toBe('C');
      expect(res.score).toBe(59);
      expect(res.totalPackageSugar).toBe(33);
      expect(res.dailySugarPercent).toBe(66);
      expect(res.summary).toContain('Gula level C (sedang)');
      expect(res.summary).not.toContain('natrium');
      expect(res.summary).not.toContain('lemak');
    });
  });

  describe('2d. Skor 0-100: rentang, deterministik, monoton, dan konsisten dengan grade', () => {
    test('Skor dapat mencapai 0 untuk kasus terburuk dan 100 untuk terbaik', () => {
      const best = calculateNutriGrade({ sugar: 0, sodium: 0, fat: 0, servingSize: 100 });
      expect(best.score).toBe(100);
      expect(best.overallGrade).toBe('A');

      const worst = calculateNutriGrade({ sugar: 50, sodium: 1000, fat: 30, servingSize: 100 });
      expect(worst.score).toBeGreaterThanOrEqual(0);
      expect(worst.score).toBeLessThanOrEqual(100);
      expect(worst.overallGrade).toBe('D');
    });

    test('Konsistensi grade vs skor: Grade C tidak boleh memiliki skor lebih rendah dari Grade D', () => {
      const allC = calculateNutriGrade({ sugar: 10, sodium: 200, fat: 5, servingSize: 100 });
      const oneD = calculateNutriGrade({ sugar: 15, sodium: 0, fat: 0, servingSize: 100 });
      expect(allC.overallGrade).toBe('C');
      expect(oneD.overallGrade).toBe('D');
      expect(allC.score).toBeGreaterThan(oneD.score);
    });
  });

  describe('2e & 2f. Kombinasi 64 level x 4 profil kesehatan', () => {
    const sampleByLevel = {
      sugar: { A: 0, B: 3, C: 10, D: 20 },
      sodium: { A: 0, B: 50, C: 250, D: 600 },
      fat: { A: 0, B: 1.5, C: 8, D: 20 },
    };
    const profiles = ['umum', 'diabetes', 'hipertensi', 'lemak'];
    const levels = ['A', 'B', 'C', 'D'];

    test('Semua 64 x 4 = 256 kombinasi menghasilkan output valid tanpa undefined', () => {
      for (const s of levels) {
        for (const na of levels) {
          for (const f of levels) {
            for (const focus of profiles) {
              const res = calculateNutriGrade({
                sugar: sampleByLevel.sugar[s],
                sodium: sampleByLevel.sodium[na],
                fat: sampleByLevel.fat[f],
                servingSize: 100,
                userProfile: { healthFocus: focus },
              });
              expect(res.overallGrade).toBeDefined();
              expect(['A', 'B', 'C', 'D']).toContain(res.overallGrade);
              expect(res.score).toBeGreaterThanOrEqual(0);
              expect(res.score).toBeLessThanOrEqual(100);
              expect(Array.isArray(res.personalizedAlerts)).toBe(true);

              if (focus === 'diabetes' && (s === 'C' || s === 'D')) {
                expect(res.personalizedAlerts.length).toBeGreaterThan(0);
              }
              if (focus === 'hipertensi' && (na === 'C' || na === 'D')) {
                expect(res.personalizedAlerts.length).toBeGreaterThan(0);
              }
              if (focus === 'lemak' && (f === 'C' || f === 'D')) {
                expect(res.personalizedAlerts.length).toBeGreaterThan(0);
              }
            }
          }
        }
      }
    });
  });
});
