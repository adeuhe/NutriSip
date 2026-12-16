import AsyncStorage from '@react-native-async-storage/async-storage';
import { extractNutritionFromImage, getLastOcrDiagnostics } from '../src/services/visionOcr';
import * as datasetMatcher from '../src/services/datasetMatcher';

describe('ocrPipeline (Kasus H–K: Eskalasi, Anti-Halusinasi, Diagnostik)', () => {
  const origKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  const origFetch = global.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
    process.env.EXPO_PUBLIC_GEMINI_API_KEY = 'secret-test-key-123';
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_GEMINI_API_KEY = origKey;
    global.fetch = origFetch;
    jest.restoreAllMocks();
  });

  test('H & J. Gambar polos / non-label + dataset tercemar "Minuman Kemasan" -> NO_TABLE tanpa angka & tanpa dataset', async () => {
    await AsyncStorage.setItem(
      '@nutrisip_custom_dataset',
      JSON.stringify([{ id: 'custom-minuman-kemasan', name: 'Minuman Kemasan', sugar: 9.17, sodium: 0, fat: 0, servingSize: 100 }])
    );
    const matchSpy = jest.spyOn(datasetMatcher, 'findBestDatasetMatch');

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    imageContent: 'NO_TEXT',
                    columnHeaders: [],
                    rows: [],
                    servingSizeText: null,
                    servingsPerContainerText: null,
                    productName: null,
                    cropped: false,
                    croppedNote: null,
                  }),
                },
              ],
            },
          },
        ],
      }),
    });

    const res = await extractNutritionFromImage({ base64: 'AAAA' });
    expect(res.analysisStatus).toBe('NO_TABLE');
    expect(res.fields.sugar).toBeNull();
    expect(matchSpy).not.toHaveBeenCalled();

    const diag = getLastOcrDiagnostics();
    expect(diag).toBeTruthy();
    expect(JSON.stringify(diag)).not.toContain('secret-test-key-123');
    expect(JSON.stringify(diag)).not.toContain('AAAA');
  });

  test('K1. Eskalasi model: percobaan 1 NO_TABLE pada NUTRITION_TABLE -> percobaan 2 model fallback berhasil', async () => {
    const progressCalls = [];
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      imageContent: 'NUTRITION_TABLE',
                      columnHeaders: [],
                      rows: [],
                      servingSizeText: null,
                      servingsPerContainerText: null,
                      productName: null,
                      cropped: false,
                      croppedNote: null,
                    }),
                  },
                ],
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      imageContent: 'NUTRITION_TABLE',
                      columnHeaders: ['Per sajian'],
                      rows: [
                        { rawLine: 'Lemak Total 0 g', label: 'Lemak Total', values: ['0 g'] },
                        { rawLine: 'Gula 17 g', label: 'Gula', values: ['17 g'] },
                        { rawLine: 'Natrium 75 mg', label: 'Natrium', values: ['75 mg'] },
                      ],
                      servingSizeText: '250 ml',
                      servingsPerContainerText: '1',
                      productName: 'Teh',
                      cropped: false,
                      croppedNote: null,
                    }),
                  },
                ],
              },
            },
          ],
        }),
      });

    const res = await extractNutritionFromImage({
      base64: 'AAAA',
      onProgress: p => progressCalls.push(p.attempt),
    });
    expect(progressCalls).toEqual([1, 2]);
    expect(res.analysisStatus).toBe('OK');
    expect(res.fields.sugar).toBe(17);
    expect(res.fields.sodium).toBe(75);
  });

  test('K2. Dua percobaan memberi nilai berbeda -> field ditandai UNVERIFIED', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      imageContent: 'NUTRITION_TABLE',
                      columnHeaders: ['Per sajian'],
                      rows: [{ rawLine: 'Gula 17 g', label: 'Gula', values: ['17 g'] }],
                      servingSizeText: '250 ml',
                      servingsPerContainerText: null,
                      productName: null,
                      cropped: false,
                      croppedNote: null,
                    }),
                  },
                ],
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      imageContent: 'NUTRITION_TABLE',
                      columnHeaders: ['Per sajian'],
                      rows: [{ rawLine: 'Gula 19 g', label: 'Gula', values: ['19 g'] }],
                      servingSizeText: '250 ml',
                      servingsPerContainerText: null,
                      productName: null,
                      cropped: false,
                      croppedNote: null,
                    }),
                  },
                ],
              },
            },
          ],
        }),
      });

    const res = await extractNutritionFromImage({ base64: 'AAAA' });
    expect(res.fieldDetails.sugar.tier).toBe('UNVERIFIED');
    expect(res.fieldDetails.sugar.reason).toBe('CONFLICT_BETWEEN_ATTEMPTS');
  });
});
