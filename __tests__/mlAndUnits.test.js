import { parseMeasure, selectServingVolume } from '../src/services/ocrValidation';
import { parseNutritionRows } from '../src/services/nutritionTableParser';
import { calculateNutriGrade } from '../src/services/nutritionCalculator';

function createRng(seed = 20261216) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

describe('Bagian 1 — Pembacaan ml, satuan, dan volume kemasan', () => {
  test('menghindari hitungan wadah rumah tangga dan memilih ml metrik tercetak', () => {
    expect(selectServingVolume('Takaran saji 1 botol (250 ml)')).toMatchObject({
      value: 250,
      tier: 'VERIFIED',
      isFlOzConversion: false,
    });
    expect(selectServingVolume('1 gelas (240 ml)')).toMatchObject({
      value: 240,
      tier: 'VERIFIED',
    });
    expect(selectServingVolume('1 kaleng (330 ml)')).toMatchObject({
      value: 330,
      tier: 'VERIFIED',
    });
    expect(selectServingVolume('250 ml (1 gelas)')).toMatchObject({
      value: 250,
      tier: 'VERIFIED',
    });
    expect(selectServingVolume('1 kotak (200 ml)')).toMatchObject({
      value: 200,
      tier: 'VERIFIED',
    });
    expect(selectServingVolume('65 ml')).toMatchObject({
      value: 65,
      tier: 'VERIFIED',
    });
  });

  test('mengonversi liter dan menangani salah baca OCR satuan (m1, rnl, ML., ℓ, Liter)', () => {
    expect(selectServingVolume('Takaran saji 0,25 L')?.value).toBe(250);
    expect(selectServingVolume('1,5 Liter')?.value).toBe(1500);
    expect(selectServingVolume('0,25 ℓ')?.value).toBe(250);
    expect(selectServingVolume('250 m1')?.value).toBe(250);
    expect(selectServingVolume('250 rnl')?.value).toBe(250);
    expect(selectServingVolume('250 mI')?.value).toBe(250);
    expect(selectServingVolume('250 ML.')?.value).toBe(250);
  });

  test('memprioritaskan ml metrik daripada fl oz bila keduanya tercetak, dan menandai fl oz saja sebagai UNVERIFIED', () => {
    const both = selectServingVolume('8 fl oz (240 ml)');
    expect(both.value).toBe(240);
    expect(both.tier).toBe('VERIFIED');
    expect(both.isFlOzConversion).toBe(false);

    const both2 = selectServingVolume('12 fl oz (355 mL)');
    expect(both2.value).toBe(355);
    expect(both2.isFlOzConversion).toBe(false);

    const flOzOnly = selectServingVolume('8 fl oz');
    expect(flOzOnly.value).toBeCloseTo(236.6, 1);
    expect(flOzOnly.tier).toBe('UNVERIFIED');
    expect(flOzOnly.isFlOzConversion).toBe(true);
  });

  test('minuman serbuk (hanya gram) menghasilkan MISSING dengan reason NOT_VOLUME', () => {
    const res = selectServingVolume('1 sachet (25 g)');
    expect(res.value).toBeNull();
    expect(res.tier).toBe('MISSING');
    expect(res.reason).toBe('NOT_VOLUME');
  });

  test('mengambil takaran saji dari header kolom jika baris tidak ada, dan menandai CONFLICT bila bertentangan', () => {
    const fromHeader = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per sajian (250 ml)', '% AKG'],
      rows: [
        { rawLine: 'Gula 17 g', label: 'Gula', values: ['17 g'] },
        { rawLine: 'Natrium 75 mg', label: 'Natrium', values: ['75 mg'] },
        { rawLine: 'Lemak Total 0 g', label: 'Lemak Total', values: ['0 g'] },
      ],
      servingSizeText: null,
      servingsPerContainerText: null,
      netVolumeText: null,
      cropped: false,
    });
    expect(fromHeader.fields.servingSize).toBe(250);
    expect(fromHeader.fieldDetails.servingSize.tier).toBe('VERIFIED');

    const conflict = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per sajian (250 ml)', '% AKG'],
      rows: [
        { rawLine: 'Gula 17 g', label: 'Gula', values: ['17 g'] },
        { rawLine: 'Natrium 75 mg', label: 'Natrium', values: ['75 mg'] },
        { rawLine: 'Lemak Total 0 g', label: 'Lemak Total', values: ['0 g'] },
      ],
      servingSizeText: '200 ml',
      servingsPerContainerText: null,
      netVolumeText: null,
      cropped: false,
    });
    expect(conflict.fieldDetails.servingSize.tier).toBe('UNVERIFIED');
    expect(conflict.fieldDetails.servingSize.reason).toBe('CONFLICT');
  });

  test('prioritas volume kemasan (a)/(b)/(c), konflik >5%, dan multi-pack AMBIGUOUS_PACK', () => {
    // (a) servingSize * servingsPerContainer
    const viaServings = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per sajian'],
      rows: [
        { rawLine: 'Gula 12 g', label: 'Gula', values: ['12 g'] },
        { rawLine: 'Natrium 30 mg', label: 'Natrium', values: ['30 mg'] },
        { rawLine: 'Lemak Total 0 g', label: 'Lemak Total', values: ['0 g'] },
      ],
      servingSizeText: '240 ml',
      servingsPerContainerText: '1.5',
      netVolumeText: 'Isi bersih 360 ml',
      cropped: false,
    });
    expect(viaServings.packageSize).toBe(360);
    expect(viaServings.packageSizeAssumed).toBe(false);
    expect(viaServings.packageSizeTier).toBe('VERIFIED');

    // (b) netVolume ketika servingsPerContainer tidak ada
    const viaNetVol = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per sajian'],
      rows: [
        { rawLine: 'Gula 12 g', label: 'Gula', values: ['12 g'] },
        { rawLine: 'Natrium 30 mg', label: 'Natrium', values: ['30 mg'] },
        { rawLine: 'Lemak Total 0 g', label: 'Lemak Total', values: ['0 g'] },
      ],
      servingSizeText: '250 ml',
      servingsPerContainerText: null,
      netVolumeText: 'Isi bersih 500 ml',
      cropped: false,
    });
    expect(viaNetVol.packageSize).toBe(500);
    expect(viaNetVol.packageSizeAssumed).toBe(false);
    expect(viaNetVol.packageSizeTier).toBe('VERIFIED');

    // Konflik > 5% antara (a) dan (b)
    const pkgConflict = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per sajian'],
      rows: [
        { rawLine: 'Gula 12 g', label: 'Gula', values: ['12 g'] },
        { rawLine: 'Natrium 30 mg', label: 'Natrium', values: ['30 mg'] },
        { rawLine: 'Lemak Total 0 g', label: 'Lemak Total', values: ['0 g'] },
      ],
      servingSizeText: '250 ml',
      servingsPerContainerText: '2',
      netVolumeText: 'Isi bersih 330 ml',
      cropped: false,
    });
    expect(pkgConflict.packageSizeTier).toBe('UNVERIFIED');
    expect(pkgConflict.packageSizeReason).toBe('CONFLICT');

    // Multi-pack AMBIGUOUS_PACK
    const multiPack = parseNutritionRows({
      imageContent: 'NUTRITION_TABLE',
      columnHeaders: ['Per sajian'],
      rows: [
        { rawLine: 'Gula 12 g', label: 'Gula', values: ['12 g'] },
        { rawLine: 'Natrium 30 mg', label: 'Natrium', values: ['30 mg'] },
        { rawLine: 'Lemak Total 0 g', label: 'Lemak Total', values: ['0 g'] },
      ],
      servingSizeText: '250 ml',
      servingsPerContainerText: null,
      netVolumeText: 'Isi bersih 6 x 250 ml',
      cropped: false,
    });
    expect(multiPack.packageSize).toBeNull();
    expect(multiPack.packageSizeAssumed).toBe(true);
    expect(multiPack.packageSizeReason).toBe('AMBIGUOUS_PACK');
  });

  test('kalkulator menandai packageSizeAssumed bila volume kemasan tidak diberikan eksplisit', () => {
    const res = calculateNutriGrade({
      sugar: 10,
      sodium: 20,
      fat: 0,
      servingSize: 250,
    });
    expect(res.isValid).toBe(true);
    expect(res.packageSizeAssumed).toBe(true);

    const explicit = calculateNutriGrade({
      sugar: 10,
      sodium: 20,
      fat: 0,
      servingSize: 250,
      packageSize: 500,
    });
    expect(explicit.isValid).toBe(true);
    expect(explicit.packageSizeAssumed).toBe(false);
    expect(explicit.packageSize).toBe(500);
  });

  test('property-based (600 kombinasi sintetis): hitungan wadah tidak pernah mengalahkan ml tercetak', () => {
    const rng = createRng(424242);
    const counts = [1, 2, 3];
    const containers = ['botol', 'gelas', 'kaleng', 'kotak', 'cup', 'pouch'];
    const volumes = [65, 100, 150, 200, 225, 240, 250, 300, 330, 355, 500, 1000];
    const unitVariants = ['ml', 'mL', 'ML', 'm1', 'rnl', 'mI'];

    for (let i = 0; i < 600; i += 1) {
      const c = counts[Math.floor(rng() * counts.length)];
      const container = containers[Math.floor(rng() * containers.length)];
      const vol = volumes[Math.floor(rng() * volumes.length)];
      const unit = unitVariants[Math.floor(rng() * unitVariants.length)];
      const sp = rng() > 0.5 ? ' ' : '';
      const pattern =
        rng() > 0.5
          ? `Takaran saji ${c} ${container} (${vol}${sp}${unit})`
          : `${vol}${sp}${unit} (${c} ${container})`;

      const selected = selectServingVolume(pattern);
      expect(selected.value).toBe(vol);
      expect(selected.value).not.toBe(c);
      expect(selected.tier).toBe('VERIFIED');
    }

    // Tidak ada angka diterima tanpa satuan volume
    expect(parseMeasure('Takaran saji 250').measures).toHaveLength(0);
    expect(selectServingVolume('Takaran saji 250').value).toBeNull();
  });
});
