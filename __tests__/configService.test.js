import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_NUTRI_CONFIG, calculateNutriGrade } from '../src/services/nutritionCalculator';
import { validateNutriConfig, runGoldenTests, computeContrastRatio } from '../src/services/configValidation';
import { getCachedConfig, syncRemoteConfig } from '../src/services/configService';
import { getFullDataset } from '../src/services/datasetMatcher';

describe('Config Validation, Golden Tests & Injectable Calculator', () => {
  test('DEFAULT_NUTRI_CONFIG lolos validateNutriConfig dan 4 uji emas', () => {
    const val = validateNutriConfig(DEFAULT_NUTRI_CONFIG);
    expect(val.valid).toBe(true);
    expect(val.errors).toHaveLength(0);

    const golden = runGoldenTests(DEFAULT_NUTRI_CONFIG);
    expect(golden.passed).toBe(true);
    expect(golden.results).toHaveLength(4);
    expect(golden.results.every(r => r.passed)).toBe(true);
  });

  test('validateNutriConfig menolak batas tidak naik-ketat, band tidak bersambung, bobot salah, dan kontras rendah', () => {
    const bad = {
      ...DEFAULT_NUTRI_CONFIG,
      thresholds: { sugar: [6, 5, 12.5], sodium: [5, 120, 500], fat: [0.5, 3, 17] },
      score_bands: {
        A: { min: 90, max: 100 },
        B: { min: 75, max: 89 }, // gap ke C (69)
        C: { min: 40, max: 69 },
        D: { min: 0, max: 39 },
      },
      score_weights: {
        ...DEFAULT_NUTRI_CONFIG.score_weights,
        A: { sugar: 1, sodium: 1, fat: 1 }, // sum 3 != 10
      },
      colors: {
        ...DEFAULT_NUTRI_CONFIG.colors,
        A: { bg: '#FFFFFF', text: '#EEEEEE' }, // kontras < 4.5
      },
    };
    const res = validateNutriConfig(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(4);
    expect(computeContrastRatio('#FFFFFF', '#EEEEEE')).toBeLessThan(4.5);
  });

  test('calculateNutriGrade dengan config suntikan mengubah hasil & menyimpan configVersion', () => {
    const customConfig = {
      ...DEFAULT_NUTRI_CONFIG,
      version: 7,
      thresholds: {
        sugar: [0.5, 10.0, 15.0], // 9.17 g/100ml kini menjadi Level B
        sodium: [5.0, 120.0, 500.0],
        fat: [0.5, 3.0, 17.0],
      },
    };
    const defaultRes = calculateNutriGrade({
      sugar: 22,
      sodium: 60,
      fat: 0,
      servingSize: 240,
      packageSize: 360,
    });
    const customRes = calculateNutriGrade({
      sugar: 22,
      sodium: 60,
      fat: 0,
      servingSize: 240,
      packageSize: 360,
      config: customConfig,
    });

    expect(defaultRes.overallGrade).toBe('C');
    expect(defaultRes.configVersion).toBe(1);
    expect(customRes.overallGrade).toBe('B');
    expect(customRes.configVersion).toBe(7);
  });
});

describe('configService fallback (online / offline / cache rusak)', () => {
  const origUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const origKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const origFetch = global.fetch;

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = origUrl;
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = origKey;
    global.fetch = origFetch;
  });

  test('cache rusak jatuh kembali ke DEFAULT_NUTRI_CONFIG tanpa crash', async () => {
    await AsyncStorage.setItem('@nutrisip_active_config_v1', '{broken-json');
    const cfg = await getCachedConfig();
    expect(cfg.version).toBe(DEFAULT_NUTRI_CONFIG.version);
    expect(cfg.thresholds.sugar).toEqual(DEFAULT_NUTRI_CONFIG.thresholds.sugar);
  });

  test('offline / fetch gagal tetap mengembalikan cache atau default', async () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-test';
    global.fetch = jest.fn().mockRejectedValue(new Error('Network offline'));

    const res = await syncRemoteConfig();
    expect(res.config.version).toBe(1);
    expect(res.updated).toBe(false);
  });

  test('online mengambil versi terbaru & beverages published dan menggabungkannya dengan dataset', async () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key-test';

    const remoteConfig = {
      ...DEFAULT_NUTRI_CONFIG,
      version: 3,
      regulation_source: 'BPOM 10/2026',
    };

    global.fetch = jest.fn(async url => {
      if (url.includes('select=version&')) {
        return { ok: true, json: async () => [{ version: 3 }] };
      }
      if (url.includes('config_versions')) {
        return { ok: true, json: async () => [remoteConfig] };
      }
      if (url.includes('beverages')) {
        return {
          ok: true,
          json: async () => [
            {
              id: 'ds-teh-botol-sosro',
              name: 'Teh Botol Melati Kemasan',
              aliases: ['teh botol'],
              category: 'Teh Kemasan',
              sugar_per100: 9.2,
              sodium_per100: 25,
              fat_per100: 0,
              serving_size_ml: 240,
              servings_per_container: 1.5,
              package_size_ml: 360,
              sweetener: 'natural',
              source: 'admin',
            },
          ],
        };
      }
      return { ok: false };
    });

    const syncRes = await syncRemoteConfig();
    expect(syncRes.updated).toBe(true);
    expect(syncRes.config.version).toBe(3);

    const dataset = await getFullDataset();
    const tehBotol = dataset.find(d => d.id === 'ds-teh-botol-sosro');
    expect(tehBotol.servingsPerContainer).toBe(1.5);
    expect(tehBotol.packageSize).toBe(360);
  });
});
