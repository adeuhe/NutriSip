import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { extractNutritionFromImage, validateOcrEvidence } from '../src/services/visionOcr';
import {
  saveToCustomDataset,
  findBestDatasetMatch,
  migrateCustomDataset,
  getFullDataset,
} from '../src/services/datasetMatcher';
import ScannerScreen from '../src/screens/ScannerScreen';
import VerificationModal from '../src/components/VerificationModal';

function mockGeminiResponse(payload) {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
    }),
  });
}

describe('OCR Fail-Closed & Dataset Integrity (15 Kasus Wajib)', () => {
  const origKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  const origFetch = global.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
    process.env.EXPO_PUBLIC_GEMINI_API_KEY = 'test-gemini-key';
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_GEMINI_API_KEY = origKey;
    global.fetch = origFetch;
    jest.restoreAllMocks();
  });

  test('1. Gambar hijau polos / hitam / putih (NO_TEXT) -> NO_TABLE, tidak ada angka', async () => {
    mockGeminiResponse({
      imageContent: 'NO_TEXT',
      transcription: [],
      productName: null,
      servingSize: { value: null, unit: null, rawText: null },
      servingsPerContainer: { value: null, unit: null, rawText: null },
      sugar: { value: null, unit: null, rawText: null },
      sodium: { value: null, unit: null, rawText: null },
      fat: { value: null, unit: null, rawText: null },
    });

    const res = await extractNutritionFromImage({ base64: 'AAAA' });
    expect(res.analysisStatus).toBe('NO_TABLE');
    expect(res.fields).toEqual({
      servingSize: null,
      servingsPerContainer: null,
      sugar: null,
      sodium: null,
      fat: null,
    });
  });

  test('2. Foto non-label (OTHER) -> NO_TABLE', async () => {
    mockGeminiResponse({
      imageContent: 'OTHER',
      transcription: ['Pemandangan Gunung'],
      productName: null,
      servingSize: { value: null, unit: null, rawText: null },
      servingsPerContainer: { value: null, unit: null, rawText: null },
      sugar: { value: null, unit: null, rawText: null },
      sodium: { value: null, unit: null, rawText: null },
      fat: { value: null, unit: null, rawText: null },
    });

    const res = await extractNutritionFromImage({ base64: 'AAAA' });
    expect(res.analysisStatus).toBe('NO_TABLE');
  });

  test('3. Halaman teks acak tanpa tabel gizi -> NO_TABLE', async () => {
    const res = validateOcrEvidence({
      imageContent: 'OTHER',
      transcription: ['Ini adalah paragraf cerita biasa tanpa angka gizi.'],
      productName: null,
      servingSize: { value: 250, unit: 'ml', rawText: 'Takaran Saji 250 ml' },
      sugar: { value: 10, unit: 'g', rawText: 'Gula 10 g' },
    });
    expect(res.analysisStatus).toBe('NO_TABLE');
    expect(res.fields.sugar).toBeNull();
  });

  test('4. Tampak depan kemasan saja (FRONT_OF_PACK) -> NO_TABLE; tidak ambil dari dataset', async () => {
    mockGeminiResponse({
      imageContent: 'FRONT_OF_PACK',
      transcription: ['Teh Botol Sosro'],
      productName: 'Teh Botol Sosro',
      servingSize: { value: null, unit: null, rawText: null },
      servingsPerContainer: { value: null, unit: null, rawText: null },
      sugar: { value: null, unit: null, rawText: null },
      sodium: { value: null, unit: null, rawText: null },
      fat: { value: null, unit: null, rawText: null },
    });

    const res = await extractNutritionFromImage({ base64: 'AAAA' });
    expect(res.analysisStatus).toBe('NO_TABLE');
    expect(res.fields.sugar).toBeNull();
  });

  test('5. Model berhalusinasi: sugar 9.17 tapi rawText kosong/tidak ada di transcription -> ditolak', () => {
    const res = validateOcrEvidence({
      imageContent: 'NUTRITION_TABLE',
      transcription: ['INFORMASI NILAI GIZI'],
      productName: null,
      servingSize: { value: null, unit: null, rawText: null },
      sugar: { value: 9.17, unit: 'g', rawText: 'Gula 9.17 g' },
      sodium: { value: null, unit: null, rawText: null },
      fat: { value: null, unit: null, rawText: null },
    });
    expect(res.fields.sugar).toBeNull();
    expect(res.rejectedFields).toContain('sugar');
    expect(res.analysisStatus).toBe('NO_TABLE');
  });

  test('6. rawText ada di transcription tetapi angkanya tidak sama dengan value -> ditolak', () => {
    const res = validateOcrEvidence({
      imageContent: 'NUTRITION_TABLE',
      transcription: ['Takaran Saji 250 ml', 'Gula 22 g'],
      servingSize: { value: 250, unit: 'ml', rawText: 'Takaran Saji 250 ml' },
      sugar: { value: 9.17, unit: 'g', rawText: 'Gula 22 g' },
      sodium: { value: null, unit: null, rawText: null },
      fat: { value: null, unit: null, rawText: null },
    });
    expect(res.fields.sugar).toBeNull();
    expect(res.rejectedFields).toContain('sugar');
    expect(res.analysisStatus).toBe('INCOMPLETE');
  });

  test('7. rawText tidak memuat kata kunci field (mis. Karbohidrat 12 g untuk gula) -> ditolak', () => {
    const res = validateOcrEvidence({
      imageContent: 'NUTRITION_TABLE',
      transcription: ['Takaran Saji 250 ml', 'Karbohidrat 12 g'],
      servingSize: { value: 250, unit: 'ml', rawText: 'Takaran Saji 250 ml' },
      sugar: { value: 12, unit: 'g', rawText: 'Karbohidrat 12 g' },
      sodium: { value: null, unit: null, rawText: null },
      fat: { value: null, unit: null, rawText: null },
    });
    expect(res.fields.sugar).toBeNull();
    expect(res.rejectedFields).toContain('sugar');
  });

  test('8. Tabel terbaca penuh dan valid -> OK, semua angka sama persis', async () => {
    mockGeminiResponse({
      imageContent: 'NUTRITION_TABLE',
      transcription: [
        'Takaran Saji 250 ml',
        'Sajian per Kemasan 1.5',
        'Gula 22 g',
        'Natrium 90 mg',
        'Lemak Total 0 g',
      ],
      productName: 'Teh Melati',
      servingSize: { value: 250, unit: 'ml', rawText: 'Takaran Saji 250 ml' },
      servingsPerContainer: { value: 1.5, unit: null, rawText: 'Sajian per Kemasan 1.5' },
      sugar: { value: 22, unit: 'g', rawText: 'Gula 22 g' },
      sodium: { value: 90, unit: 'mg', rawText: 'Natrium 90 mg' },
      fat: { value: 0, unit: 'g', rawText: 'Lemak Total 0 g' },
    });

    const res = await extractNutritionFromImage({ base64: 'AAAA' });
    expect(res.analysisStatus).toBe('OK');
    expect(res.fields).toEqual({
      servingSize: 250,
      servingsPerContainer: 1.5,
      sugar: 22,
      sodium: 90,
      fat: 0,
    });
  });

  test('9. "Gula 0 g" tertulis -> 0 DITERIMA; gula tidak terbaca -> null', () => {
    const okZero = validateOcrEvidence({
      imageContent: 'NUTRITION_TABLE',
      transcription: ['Takaran Saji 250 ml', 'Gula 0 g', 'Natrium 5 mg', 'Lemak Total 0 g'],
      servingSize: { value: 250, unit: 'ml', rawText: 'Takaran Saji 250 ml' },
      sugar: { value: 0, unit: 'g', rawText: 'Gula 0 g' },
      sodium: { value: 5, unit: 'mg', rawText: 'Natrium 5 mg' },
      fat: { value: 0, unit: 'g', rawText: 'Lemak Total 0 g' },
    });
    expect(okZero.analysisStatus).toBe('OK');
    expect(okZero.fields.sugar).toBe(0);

    const missingSugar = validateOcrEvidence({
      imageContent: 'NUTRITION_TABLE',
      transcription: ['Takaran Saji 250 ml', 'Natrium 5 mg', 'Lemak Total 0 g'],
      servingSize: { value: 250, unit: 'ml', rawText: 'Takaran Saji 250 ml' },
      sugar: { value: null, unit: null, rawText: null },
      sodium: { value: 5, unit: 'mg', rawText: 'Natrium 5 mg' },
      fat: { value: 0, unit: 'g', rawText: 'Lemak Total 0 g' },
    });
    expect(missingSugar.analysisStatus).toBe('INCOMPLETE');
    expect(missingSugar.fields.sugar).toBeNull();
  });

  test('10. Natrium dalam gram ("Garam 0.09 g") -> 90 mg; tanpa satuan -> ditolak', () => {
    const withGram = validateOcrEvidence({
      imageContent: 'NUTRITION_TABLE',
      transcription: ['Takaran Saji 250 ml', 'Gula 10 g', 'Garam 0.09 g', 'Lemak Total 0 g'],
      servingSize: { value: 250, unit: 'ml', rawText: 'Takaran Saji 250 ml' },
      sugar: { value: 10, unit: 'g', rawText: 'Gula 10 g' },
      sodium: { value: 90, unit: 'g', rawText: 'Garam 0.09 g' },
      fat: { value: 0, unit: 'g', rawText: 'Lemak Total 0 g' },
    });
    expect(withGram.analysisStatus).toBe('OK');
    expect(withGram.fields.sodium).toBe(90);

    const noUnit = validateOcrEvidence({
      imageContent: 'NUTRITION_TABLE',
      transcription: ['Takaran Saji 250 ml', 'Gula 10 g', 'Natrium 90', 'Lemak Total 0 g'],
      servingSize: { value: 250, unit: 'ml', rawText: 'Takaran Saji 250 ml' },
      sugar: { value: 10, unit: 'g', rawText: 'Gula 10 g' },
      sodium: { value: 90, unit: null, rawText: 'Natrium 90' },
      fat: { value: 0, unit: 'g', rawText: 'Lemak Total 0 g' },
    });
    expect(noUnit.fields.sodium).toBeNull();
  });

  test('11. Tabel terpotong (INCOMPLETE) -> field gula kosong, tombol Hitung grade nonaktif', async () => {
    await render(
      <VerificationModal
        visible
        initialData={{
          productName: 'Teh Melati',
          servingSize: 250,
          sugar: null,
          sodium: 10,
          fat: 0,
          source: 'ocr_incomplete',
        }}
        onClose={jest.fn()}
        onConfirmCalculation={jest.fn()}
      />
    );

    const btn = screen.getByLabelText('Hitung grade');
    expect(btn.props.accessibilityState).toEqual({ disabled: true });
    expect(screen.getByLabelText('Kadar gula dalam gram').props.value).toBe('');
  });

  test('12. Dataset kustom tercemar "Minuman Kemasan" + migrasi menghapusnya', async () => {
    await AsyncStorage.setItem(
      '@nutrisip_custom_dataset',
      JSON.stringify([
        { id: 'custom-minuman-kemasan', name: 'Minuman Kemasan', sugar: 9.17, sodium: 0, fat: 0, servingSize: 100 },
        { id: 'custom-kopi-asli', name: 'Kopi Susu Asli', sugar: 8, sodium: 50, fat: 2, servingSize: 100 },
      ])
    );

    await migrateCustomDataset();
    const ds = await getFullDataset();
    expect(ds.find(i => i.name === 'Minuman Kemasan')).toBeUndefined();
    expect(ds.find(i => i.name === 'Kopi Susu Asli')).toBeDefined();
  });

  test('13. saveToCustomDataset menolak nama generik/kosong dan nilai tidak numerik; menerima nama asli', async () => {
    expect(
      await saveToCustomDataset({ productName: 'Minuman Kemasan', servingSize: 250, sugar: 10, sodium: 10, fat: 0, source: 'ocr' })
    ).toBe(false);
    expect(
      await saveToCustomDataset({ productName: 'Teh Asli', servingSize: 250, sugar: NaN, sodium: 10, fat: 0, source: 'ocr' })
    ).toBe(false);
    expect(
      await saveToCustomDataset({ productName: 'Teh Melati Asli', servingSize: 250, sugar: 10, sodium: 10, fat: 0, source: 'ocr' })
    ).toBe(true);
  });

  test('14. findBestDatasetMatch("Minuman Kemasan") dan query kosong -> null', async () => {
    expect(await findBestDatasetMatch('Minuman Kemasan')).toBeNull();
    expect(await findBestDatasetMatch('')).toBeNull();
    expect(await findBestDatasetMatch('ab')).toBeNull();
  });

  test('15. Regresi: preset Quick Beverage Samples tetap berfungsi dengan label referensi', async () => {
    await render(<ScannerScreen userProfile={{ healthFocus: 'umum', dailySugarLimit: 50 }} />);
    await fireEvent.press(screen.getByText('Air Mineral Kemasan'));
    await waitFor(() =>
      expect(screen.getByText(/Nilai referensi, bukan dari foto Anda/)).toBeTruthy()
    );
  });
});
