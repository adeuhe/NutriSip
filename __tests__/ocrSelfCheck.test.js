import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  extractNutritionFromImage,
  saveGeminiApiKey,
  clearOcrSessionCache,
} from '../src/services/visionOcr';
import { storageService } from '../src/services/storage';

function makeGeminiResponse(payload) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify(payload) }],
          },
        },
      ],
    }),
  };
}

const VALID_OCR_PAYLOAD = {
  imageContent: 'NUTRITION_TABLE',
  columnHeaders: ['Per sajian', '% AKG'],
  rows: [
    { rawLine: 'Energi Total 90 kkal', label: 'Energi Total', values: ['90 kkal'] },
    { rawLine: 'Lemak Total 0 g 0%', label: 'Lemak Total', values: ['0 g', '0%'] },
    { rawLine: 'Lemak Jenuh 0 g 0%', label: 'Lemak Jenuh', values: ['0 g', '0%'] },
    { rawLine: 'Protein 0 g 0%', label: 'Protein', values: ['0 g', '0%'] },
    { rawLine: 'Karbohidrat Total 22 g 7%', label: 'Karbohidrat Total', values: ['22 g', '7%'] },
    { rawLine: 'Gula 17 g', label: 'Gula', values: ['17 g'] },
    { rawLine: 'Garam (Natrium) 75 mg 5%', label: 'Garam (Natrium)', values: ['75 mg', '5%'] },
  ],
  servingSizeText: '250 ml',
  servingsPerContainerText: '1',
  netVolumeText: 'Isi bersih 250 ml',
  productName: 'Teh Melati Uji',
  cropped: false,
  croppedNote: null,
};

const VALID_CONFIRM_PAYLOAD = {
  servingSize: { verdict: 'YES', quotedText: 'Takaran saji 250 ml' },
  sugar: { verdict: 'YES', quotedText: 'Gula 17 g' },
  sodium: { verdict: 'YES', quotedText: 'Garam (Natrium) 75 mg' },
  fat: { verdict: 'YES', quotedText: 'Lemak Total 0 g' },
  packageInfo: { verdict: 'YES', quotedText: 'Isi bersih 250 ml' },
};

describe('Bagian 2 & 3 — Pemeriksaan mandiri AI (ocrSelfCheck)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    clearOcrSessionCache();
    await saveGeminiApiKey('test-key-123');
    global.fetch = jest.fn();
  });

  test('A & B sama persis + konfirmasi YES + fisika lolos -> autoCalculate true (3 panggilan)', async () => {
    global.fetch
      .mockResolvedValueOnce(makeGeminiResponse(VALID_OCR_PAYLOAD))
      .mockResolvedValueOnce(makeGeminiResponse(VALID_OCR_PAYLOAD))
      .mockResolvedValueOnce(makeGeminiResponse(VALID_CONFIRM_PAYLOAD));

    const res = await extractNutritionFromImage({
      base64: 'AAAABBBBCCCC1',
      autoEnabled: true,
    });

    expect(global.fetch).toHaveBeenCalledTimes(3);
    expect(res.analysisStatus).toBe('OK');
    expect(res.autoCalculate).toBe(true);
    expect(res.agreedValues).toMatchObject({
      servingSize: 250,
      sugar: 17,
      sodium: 75,
      fat: 0,
      packageSize: 250,
    });
  });

  test('A & B berbeda pada satu field (mis. gula 17 vs 11) -> tidak auto', async () => {
    const payloadB = {
      ...VALID_OCR_PAYLOAD,
      rows: VALID_OCR_PAYLOAD.rows.map(r =>
        r.label === 'Gula' ? { rawLine: 'Gula 11 g', label: 'Gula', values: ['11 g'] } : r
      ),
    };
    global.fetch
      .mockResolvedValueOnce(makeGeminiResponse(VALID_OCR_PAYLOAD))
      .mockResolvedValueOnce(makeGeminiResponse(payloadB));

    const res = await extractNutritionFromImage({
      base64: 'AAAABBBBCCCC2',
      autoEnabled: true,
    });

    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(res.autoCalculate).toBe(false);
    expect(res.selfCheckReason).toContain('DISAGREEMENT');
  });

  test('Konfirmasi memberi NO atau CANNOT_TELL atau kutipan tanpa angka -> tidak auto', async () => {
    global.fetch
      .mockResolvedValueOnce(makeGeminiResponse(VALID_OCR_PAYLOAD))
      .mockResolvedValueOnce(makeGeminiResponse(VALID_OCR_PAYLOAD))
      .mockResolvedValueOnce(
        makeGeminiResponse({
          ...VALID_CONFIRM_PAYLOAD,
          fat: { verdict: 'CANNOT_TELL', quotedText: null },
        })
      );

    const res = await extractNutritionFromImage({
      base64: 'AAAABBBBCCCC3',
      autoEnabled: true,
    });

    expect(res.autoCalculate).toBe(false);
    expect(res.selfCheckReason).toBe('CONFIRM_REJECTED_FAT');
  });

  test('Cek fisika gagal (gula > 0.6 * ml atau lemak jenuh > lemak total atau Atwater mismatch) -> tidak auto', async () => {
    const badPhysics = {
      ...VALID_OCR_PAYLOAD,
      rows: VALID_OCR_PAYLOAD.rows.map(r =>
        r.label === 'Lemak Jenuh'
          ? { rawLine: 'Lemak Jenuh 5 g', label: 'Lemak Jenuh', values: ['5 g'] }
          : r
      ),
    };
    global.fetch
      .mockResolvedValueOnce(makeGeminiResponse(badPhysics))
      .mockResolvedValueOnce(makeGeminiResponse(badPhysics));

    const res = await extractNutritionFromImage({
      base64: 'AAAABBBBCCCC4',
      autoEnabled: true,
    });

    expect(res.autoCalculate).toBe(false);
    expect(res.selfCheckReason).toBe('PHYSICS_SATURATED_FAT_GT_TOTAL_FAT');
  });

  test('Perbedaan >25% dari dataset untuk produk dikenal -> tidak auto', async () => {
    global.fetch
      .mockResolvedValueOnce(makeGeminiResponse(VALID_OCR_PAYLOAD))
      .mockResolvedValueOnce(makeGeminiResponse(VALID_OCR_PAYLOAD));

    const res = await extractNutritionFromImage({
      base64: 'AAAABBBBCCCC5',
      autoEnabled: true,
      crossCheckFn: async () => true,
    });

    expect(res.autoCalculate).toBe(false);
    expect(res.selfCheckReason).toBe('DATASET_CROSSCHECK_MISMATCH');
  });

  test('Foto terpotong (cropped=true) -> tidak auto', async () => {
    const cropped = { ...VALID_OCR_PAYLOAD, cropped: true, croppedNote: 'atas terpotong' };
    global.fetch
      .mockResolvedValueOnce(makeGeminiResponse(cropped))
      .mockResolvedValueOnce(makeGeminiResponse(cropped));

    const res = await extractNutritionFromImage({
      base64: 'AAAABBBBCCCC6',
      autoEnabled: true,
    });

    expect(res.autoCalculate).toBe(false);
    expect(res.selfCheckReason).toBe('CROPPED');
  });

  test('Saklar Profil nonaktif (autoEnabled=false) -> tidak pernah auto dan hemat panggilan', async () => {
    global.fetch.mockResolvedValueOnce(makeGeminiResponse(VALID_OCR_PAYLOAD));

    const res = await extractNutritionFromImage({
      base64: 'AAAABBBBCCCC7',
      autoEnabled: false,
    });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(res.autoCalculate).toBe(false);
    expect(res.selfCheckReason).toBe('AUTO_DISABLED_BY_USER');

    // Cek default storageService.getAutoCalculateEnabled = true dan bisa dimatikan
    expect(await storageService.getAutoCalculateEnabled()).toBe(true);
    await storageService.saveAutoCalculateEnabled(false);
    expect(await storageService.getAutoCalculateEnabled()).toBe(false);
  });

  test('Error jaringan pada tahap konfirmasi (3/3) -> jatuh ke form verifikasi tanpa melempar error', async () => {
    global.fetch
      .mockResolvedValueOnce(makeGeminiResponse(VALID_OCR_PAYLOAD))
      .mockResolvedValueOnce(makeGeminiResponse(VALID_OCR_PAYLOAD))
      .mockRejectedValue(new Error('Network down'));

    const res = await extractNutritionFromImage({
      base64: 'AAAABBBBCCCC8',
      autoEnabled: true,
    });

    expect(res.analysisStatus).toBe('OK');
    expect(res.autoCalculate).toBe(false);
  });

  test('Volume kemasan tidak diketahui padahal semua nilai lain lolos -> needsMissingQuestion=true', async () => {
    const noPkg = {
      ...VALID_OCR_PAYLOAD,
      servingsPerContainerText: null,
      netVolumeText: null,
    };
    global.fetch
      .mockResolvedValueOnce(makeGeminiResponse(noPkg))
      .mockResolvedValueOnce(makeGeminiResponse(noPkg))
      .mockResolvedValueOnce(makeGeminiResponse(VALID_CONFIRM_PAYLOAD));

    const res = await extractNutritionFromImage({
      base64: 'AAAABBBBCCCC9',
      autoEnabled: true,
    });

    expect(res.autoCalculate).toBe(false);
    expect(res.needsMissingQuestion).toBe(true);
    expect(res.missingQuestionType).toBe('package_volume');
  });

  test('Gambar polos NO_TEXT -> NO_TABLE, tidak auto, tanpa angka', async () => {
    const noText = {
      imageContent: 'NO_TEXT',
      columnHeaders: [],
      rows: [],
      servingSizeText: null,
      servingsPerContainerText: null,
      netVolumeText: null,
      productName: null,
      cropped: false,
      croppedNote: null,
    };
    global.fetch
      .mockResolvedValueOnce(makeGeminiResponse(noText))
      .mockResolvedValueOnce(makeGeminiResponse(noText));

    const res = await extractNutritionFromImage({
      base64: 'AAAABBBBCCCC10',
      autoEnabled: true,
    });

    expect(res.analysisStatus).toBe('NO_TABLE');
    expect(res.autoCalculate).toBe(false);
    expect(res.fields.sugar).toBeNull();
    expect(res.fields.sodium).toBeNull();
  });
});
