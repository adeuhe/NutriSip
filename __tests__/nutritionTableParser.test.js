import { TARGET_FIELDS, NON_TARGET_LABELS } from '../src/data/labelReference';
import { parseNumberStrict } from '../src/services/ocrValidation';
import { parseNutritionRows } from '../src/services/nutritionTableParser';

// PRNG deterministik untuk property-based testing
function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('nutritionTableParser & parseNumberStrict (Kasus A–G)', () => {
  test('A. Tabel terpotong (Gula 17g, Garam (Natrium) 75mg, Lemak Jenuh 0g, Karbohidrat Total 24g) -> INCOMPLETE', () => {
    const res = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per sajian', '% AKG'],
      rows: [
        { rawLine: 'Karbohidrat Total 24g 7%', label: 'Karbohidrat Total', values: ['24g', '7%'] },
        { rawLine: 'Serat Pangan 0g 0%', label: 'Serat Pangan', values: ['0g', '0%'] },
        { rawLine: 'Gula 17g', label: 'Gula', values: ['17g'] },
        { rawLine: 'Garam (Natrium) 75mg 5%', label: 'Garam (Natrium)', values: ['75mg', '5%'] },
        { rawLine: 'Lemak Jenuh 0g 0%', label: 'Lemak Jenuh', values: ['0g', '0%'] },
        { rawLine: 'Protein 0g 0%', label: 'Protein', values: ['0g', '0%'] },
      ],
      servingSizeText: null,
      servingsPerContainerText: null,
      cropped: true,
      croppedNote: 'bagian atas tabel terpotong',
    });

    expect(res.analysisStatus).toBe('INCOMPLETE');
    expect(res.fields.sugar).toBe(17);
    expect(res.fieldDetails.sugar.tier).toBe('VERIFIED');
    expect(res.fields.sodium).toBe(75);
    expect(res.fieldDetails.sodium.tier).toBe('VERIFIED');
    expect(res.fields.fat).toBeNull();
    expect(res.fieldDetails.fat.tier).toBe('MISSING');
    expect(res.fieldDetails.fat.reason).toBe('NOT_VISIBLE_CROPPED');
    expect(res.fields.servingSize).toBeNull();
  });

  test('B. Label dan angka di sel terpisah tetap diterima (bukan NO_TABLE)', () => {
    const res = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: [],
      rows: [
        { rawLine: 'Gula 17g', label: 'Gula', values: ['17g'] },
        { rawLine: 'Garam (Natrium) 75mg', label: 'Garam (Natrium)', values: ['75mg'] },
      ],
    });
    expect(res.analysisStatus).toBe('INCOMPLETE');
    expect(res.fields.sugar).toBe(17);
    expect(res.fields.sodium).toBe(75);
  });

  test('C. Variasi spasi, desimal koma, dan konversi gram natrium eksplisit', () => {
    const res = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per sajian'],
      rows: [
        { rawLine: 'Lemak Total 0,5 g', label: 'Lemak Total', values: ['0,5 g'] },
        { rawLine: 'Gula 17,5g', label: 'Gula', values: ['17,5g'] },
        { rawLine: 'Garam 0,09 g', label: 'Garam', values: ['0,09 g'] },
      ],
      servingSizeText: '250 ml',
      servingsPerContainerText: '1,5',
    });
    expect(res.analysisStatus).toBe('OK');
    expect(res.fields.servingSize).toBe(250);
    expect(res.fields.servingsPerContainer).toBe(1.5);
    expect(res.fields.sugar).toBe(17.5);
    expect(res.fields.sodium).toBe(90);
    expect(res.fields.fat).toBe(0.5);
  });

  test('D. parseNumberStrict menangani label kata dan OCR noise secara aman', () => {
    expect(parseNumberStrict('Total Sugars 17 g')).toBe(17);
    expect(parseNumberStrict('Karbohidrat Total 24g')).toBe(24);
    expect(parseNumberStrict('Lemak Total 0g')).toBe(0);
    expect(parseNumberStrict('Gula l7 g')).toBe(17);
    expect(parseNumberStrict('Gula 1O g')).toBe(10);
    expect(parseNumberStrict('Total Fat O g')).toBeNull();
    expect(parseNumberStrict('tr')).toBeNull();
    expect(parseNumberStrict('tidak signifikan')).toBeNull();
    expect(parseNumberStrict('-')).toBeNull();
    expect(parseNumberStrict('< 1 g')).toBeNull();
    expect(parseNumberStrict('1.250 mg', { allowThousands: true })).toBe(1250);

    const noUnitSodium = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      rows: [{ rawLine: 'Natrium 75', label: 'Natrium', values: ['75'] }],
    });
    expect(noUnitSodium.fields.sodium).toBe(75);
    expect(noUnitSodium.fieldDetails.sodium.tier).toBe('UNVERIFIED');
  });

  test('E. Tabel penuh bersih -> OK, semua VERIFIED', () => {
    const res = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per sajian', '% AKG'],
      rows: [
        { rawLine: 'Lemak Total 0g 0%', label: 'Lemak Total', values: ['0g', '0%'] },
        { rawLine: 'Gula 22g', label: 'Gula', values: ['22g'] },
        { rawLine: 'Natrium 90mg 6%', label: 'Natrium', values: ['90mg', '6%'] },
      ],
      servingSizeText: '250 ml',
    });
    expect(res.analysisStatus).toBe('OK');
    expect(res.fields).toEqual({
      servingSize: 250,
      servingsPerContainer: null,
      sugar: 22,
      sodium: 90,
      fat: 0,
    });
  });

  test('F. Dua kolom "Per sajian | Per 100 ml" pakai per sajian; header ambigu -> AMBIGUOUS_COLUMN', () => {
    const clear = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per sajian', 'Per 100 ml'],
      rows: [{ rawLine: 'Gula 22g 9.2g', label: 'Gula', values: ['22g', '9.2g'] }],
      servingSizeText: '240 ml',
    });
    expect(clear.basis).toBe('per_serving');
    expect(clear.fields.sugar).toBe(22);

    const ambiguous = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Kolom A', 'Kolom B'],
      rows: [{ rawLine: 'Gula 22g 9.2g', label: 'Gula', values: ['22g', '9.2g'] }],
    });
    expect(ambiguous.fields.sugar).toBeNull();
    expect(ambiguous.fieldDetails.sugar.reason).toBe('AMBIGUOUS_COLUMN');
  });

  test('G. Bilingual & tata letak horizontal/linier', () => {
    const bilingual = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per serving', '% DV'],
      rows: [
        { rawLine: 'Lemak Total / Total Fat 1.5 g 2%', label: 'Lemak Total / Total Fat', values: ['1.5 g', '2%'] },
        { rawLine: 'Gula / Sugars 12 g', label: 'Gula / Sugars', values: ['12 g'] },
        { rawLine: 'Garam (Natrium) / Salt (Sodium) 45 mg 2%', label: 'Garam (Natrium) / Salt (Sodium)', values: ['45 mg', '2%'] },
      ],
      servingSizeText: '200 ml',
    });
    expect(bilingual.analysisStatus).toBe('OK');
    expect(bilingual.fields.sugar).toBe(12);
    expect(bilingual.fields.sodium).toBe(45);
    expect(bilingual.fields.fat).toBe(1.5);

    const horizontal = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      rows: [{ rawLine: 'Lemak Total 0g, Gula 17g, Natrium 75mg', label: '', values: [] }],
      servingSizeText: '250 ml',
    });
    expect(horizontal.fields.sugar).toBe(17);
    expect(horizontal.fields.sodium).toBe(75);
    expect(horizontal.fields.fat).toBe(0);
  });
});

describe('Property-Based Testing (600 tabel sintetis acak)', () => {
  test('Semua 5 properti berlaku pada 600 tabel sintetis acak (seed tetap)', () => {
    const rand = mulberry32(20261216);
    const pick = arr => arr[Math.floor(rand() * arr.length)];

    for (let i = 0; i < 600; i += 1) {
      const hasSugar = rand() > 0.15;
      const hasSodium = rand() > 0.15;
      const hasFat = rand() > 0.2;
      const hasServing = rand() > 0.2;

      const truth = {
        sugar: hasSugar ? Number((rand() * 40).toFixed(1)) : null,
        sodium: hasSodium ? Math.round(rand() * 600) : null,
        fat: hasFat ? Number((rand() * 15).toFixed(1)) : null,
        servingSize: hasServing ? Math.round(100 + rand() * 350) : null,
      };

      const useComma = rand() > 0.5;
      const space = rand() > 0.5 ? ' ' : '';
      const fmtNum = n => (useComma ? String(n).replace('.', ',') : String(n));
      const addAkg = rand() > 0.4;

      const rows = [];
      if (hasSugar) {
        const lbl = pick(TARGET_FIELDS.sugar.synonyms);
        const valStr = `${fmtNum(truth.sugar)}${space}g`;
        const vals = addAkg ? [valStr, `${Math.round(rand() * 80)}%`] : [valStr];
        rows.push({ rawLine: `${lbl} ${vals.join(' ')}`, label: lbl, values: vals });
      }
      if (hasSodium) {
        const lbl = pick(TARGET_FIELDS.sodium.synonyms);
        const valStr = `${truth.sodium}${space}mg`;
        const vals = addAkg ? [valStr, `${Math.round(rand() * 50)}%`] : [valStr];
        rows.push({ rawLine: `${lbl} ${vals.join(' ')}`, label: lbl, values: vals });
      }
      if (hasFat) {
        const lbl = pick(TARGET_FIELDS.fat.synonyms);
        const valStr = `${fmtNum(truth.fat)}${space}g`;
        const vals = addAkg ? [valStr, `${Math.round(rand() * 30)}%`] : [valStr];
        rows.push({ rawLine: `${lbl} ${vals.join(' ')}`, label: lbl, values: vals });
      }

      // Sisipkan 2 baris pengecoh (Lemak Jenuh, Karbohidrat Total, Serat, Protein, dll.)
      for (let d = 0; d < 2; d += 1) {
        const distractorLbl = pick(NON_TARGET_LABELS);
        const dVal = `${Math.round(rand() * 99)} g`;
        rows.push({ rawLine: `${distractorLbl} ${dVal} 12%`, label: distractorLbl, values: [dVal, '12%'] });
      }

      // Acak urutan baris
      rows.sort(() => rand() - 0.5);

      const input = {
        imageContent: 'NUTRITION_TABLE',
        columnHeaders: addAkg ? ['Per sajian', '% AKG'] : ['Per sajian'],
        rows,
        servingSizeText: hasServing ? `${truth.servingSize}${space}ml` : null,
      };

      const res1 = parseNutritionRows(input);
      const res2 = parseNutritionRows(input);

      // Properti 5: Idempoten
      expect(res1).toEqual(res2);

      // Properti 1, 2, 4: Zero false accept, zero field swap, zero false reject pada tabel bersih
      if (hasSugar || hasSodium || hasFat || hasServing) {
        for (const k of ['sugar', 'sodium', 'fat', 'servingSize']) {
          if (truth[k] === null) {
            expect(res1.fields[k]).toBeNull();
            expect(res1.fieldDetails[k].tier).toBe('MISSING');
          } else {
            expect(res1.fields[k]).toBe(truth[k]);
            expect(res1.fieldDetails[k].tier).toBe('VERIFIED');
          }
        }
      }
    }

    // Properti 3: Transkripsi acak non-tabel -> NO_TABLE
    const nonTable = parseNutritionRows({
      imageContent: 'OTHER',
      rows: [{ rawLine: 'Selamat datang di toko kami diskon 50%', label: 'Selamat datang', values: ['50%'] }],
    });
    expect(nonTable.analysisStatus).toBe('NO_TABLE');
    expect(nonTable.fields.sugar).toBeNull();
    expect(nonTable.fields.sodium).toBeNull();
  });
});
