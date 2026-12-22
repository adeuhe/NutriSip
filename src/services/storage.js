import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearCustomDataset } from './datasetMatcher';
import { saveGeminiApiKey } from './visionOcr';
import { normalizeProfileObject, THEME_PREFERENCES } from './profileValidation';

const USER_PROFILE_KEY = '@nutrisip_user_profile';
const SCAN_HISTORY_KEY = '@nutrisip_scan_history';
const DARK_MODE_KEY = '@nutrisip_dark_mode';
const THEME_PREF_KEY = '@nutrisip_theme_preference_v1';
const AUTO_CALC_KEY = '@nutrisip_auto_calculate_v1';

const logDevError = (msg, err) => {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.error(msg, err);
  }
};

function localDayIso(daysAgo, hour = 10, minute = 15) {
  const now = new Date();
  if (daysAgo === 0) {
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
    if (candidate.getTime() <= now.getTime()) return candidate.toISOString();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.max(0, now.getHours() - 1), now.getMinutes(), 0, 0).toISOString();
  }
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour, minute, 0, 0).toISOString();
}

// Contoh data awal sampel minuman 7 hari (1 minggu) dengan totalPackageSugar bervariasi
const INITIAL_BEVERAGE_HISTORY = [
  {
    id: 'sample-1',
    productName: 'Teh Melati Kemasan Botol (Rendah Gula)',
    timestamp: localDayIso(0, 9, 30),
    imageUri: null,
    servingSize: 250,
    packageSize: 250,
    totalPackageSugar: 0.8,
    sugar: 0.3,
    sodium: 17.0,
    fat: 0.2,
    sugarLevel: 'A',
    sodiumLevel: 'B',
    fatLevel: 'A',
    overallGrade: 'B',
    overallColor: '#22c55e',
    score: 85,
    configVersion: 1,
    statusText: 'Komposisi moderat: natrium level B (rendah).',
  },
  {
    id: 'sample-2',
    productName: 'Susu Kedelai UHT Murni',
    timestamp: localDayIso(1, 14, 20),
    imageUri: null,
    servingSize: 250,
    packageSize: 250,
    totalPackageSugar: 7.5,
    sugar: 3.0,
    sodium: 3.0,
    fat: 0.7,
    sugarLevel: 'B',
    sodiumLevel: 'A',
    fatLevel: 'B',
    overallGrade: 'B',
    overallColor: '#22c55e',
    score: 82,
    configVersion: 1,
    statusText: 'Komposisi moderat: gula level B (rendah), lemak total level B (rendah).',
  },
  {
    id: 'sample-3',
    productName: 'Air Mineral Kemasan',
    timestamp: localDayIso(1, 10, 5),
    imageUri: null,
    servingSize: 600,
    packageSize: 600,
    totalPackageSugar: 0.0,
    sugar: 0.0,
    sodium: 1.0,
    fat: 0.0,
    sugarLevel: 'A',
    sodiumLevel: 'A',
    fatLevel: 'A',
    overallGrade: 'A',
    overallColor: '#00873E',
    score: 100,
    configVersion: 1,
    statusText: 'Sangat rendah gula, natrium, dan lemak total. Aman untuk hidrasi rutin.',
  },
  {
    id: 'sample-4',
    productName: 'Kopi Susu Gula Aren Kaleng',
    timestamp: localDayIso(2, 16, 10),
    imageUri: null,
    servingSize: 240,
    packageSize: 360,
    totalPackageSugar: 28.8,
    sugar: 8.0,
    sodium: 100.0,
    fat: 2.0,
    sugarLevel: 'C',
    sodiumLevel: 'B',
    fatLevel: 'B',
    overallGrade: 'C',
    overallColor: '#eab308',
    score: 58,
    configVersion: 1,
    statusText: 'Perhatikan porsi — pemicu: Gula level C (sedang).',
  },
  {
    id: 'sample-5',
    productName: 'Minuman Isotonik Botol',
    timestamp: localDayIso(3, 15, 45),
    imageUri: null,
    servingSize: 250,
    packageSize: 500,
    totalPackageSugar: 32.5,
    sugar: 6.5,
    sodium: 160.0,
    fat: 0.0,
    sugarLevel: 'C',
    sodiumLevel: 'C',
    fatLevel: 'A',
    overallGrade: 'C',
    overallColor: '#eab308',
    score: 59,
    configVersion: 1,
    statusText: 'Perhatikan porsi — pemicu: Gula level C (sedang), natrium level C (sedang).',
  },
  {
    id: 'sample-6',
    productName: 'Teh Hijau Tawar (Tanpa Gula)',
    timestamp: localDayIso(4, 11, 30),
    imageUri: null,
    servingSize: 250,
    packageSize: 500,
    totalPackageSugar: 1.5,
    sugar: 0.3,
    sodium: 17.0,
    fat: 0.2,
    sugarLevel: 'A',
    sodiumLevel: 'B',
    fatLevel: 'A',
    overallGrade: 'B',
    overallColor: '#22c55e',
    score: 86,
    configVersion: 1,
    statusText: 'Komposisi moderat: natrium level B (rendah).',
  },
  {
    id: 'sample-7',
    productName: 'Minuman Jeruk Bulir Manis',
    timestamp: localDayIso(5, 13, 15),
    imageUri: null,
    servingSize: 350,
    packageSize: 350,
    totalPackageSugar: 52.0,
    sugar: 14.9,
    sodium: 25.0,
    fat: 0.0,
    sugarLevel: 'D',
    sodiumLevel: 'B',
    fatLevel: 'A',
    overallGrade: 'D',
    overallColor: '#D32F2F',
    score: 31,
    configVersion: 1,
    statusText: 'Waspada tinggi — pemicu: Gula level D (tinggi).',
  },
  {
    id: 'sample-8',
    productName: 'Susu UHT Full Cream',
    timestamp: localDayIso(6, 8, 40),
    imageUri: null,
    servingSize: 250,
    packageSize: 250,
    totalPackageSugar: 11.3,
    sugar: 4.5,
    sodium: 45.0,
    fat: 3.5,
    sugarLevel: 'B',
    sodiumLevel: 'B',
    fatLevel: 'C',
    overallGrade: 'C',
    overallColor: '#eab308',
    score: 62,
    configVersion: 1,
    statusText: 'Perhatikan porsi — pemicu: Lemak total level C (sedang).',
  },
];

function isValidProfileObject(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  if (typeof obj.name !== 'string') return false;
  if (obj.email !== undefined && obj.email !== null && typeof obj.email !== 'string') return false;
  if (obj.avatarColor !== undefined && obj.avatarColor !== null && typeof obj.avatarColor !== 'string') return false;
  if (obj.themePreference !== undefined && obj.themePreference !== null && typeof obj.themePreference !== 'string') return false;
  return true;
}

function sanitizeHistoryArray(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(
    item => item && typeof item === 'object' && !Array.isArray(item) && typeof item.id === 'string' && typeof item.productName === 'string'
  );
}

const getProfileKey = userId => (userId ? `${USER_PROFILE_KEY}_${userId}` : USER_PROFILE_KEY);
const getHistoryKey = userId => (userId ? `${SCAN_HISTORY_KEY}_${userId}` : SCAN_HISTORY_KEY);

export const storageService = {
  // --- Profile Methods ---
  async getUserProfile(userId = null) {
    try {
      const data = await AsyncStorage.getItem(getProfileKey(userId));
      if (!data) return null;
      const parsed = JSON.parse(data);
      return isValidProfileObject(parsed) ? normalizeProfileObject(parsed) : null;
    } catch (e) {
      logDevError('Error fetching user profile:', e);
      return null;
    }
  },

  async saveUserProfile(profile, userId = null) {
    try {
      if (!isValidProfileObject(profile)) return false;
      const normalized = normalizeProfileObject(profile);
      if (!normalized) return false;
      await AsyncStorage.setItem(getProfileKey(userId), JSON.stringify(normalized));
      return true;
    } catch (e) {
      logDevError('Error saving user profile:', e);
      return false;
    }
  },

  async clearUserProfile(userId = null) {
    try {
      await AsyncStorage.removeItem(getProfileKey(userId));
      return true;
    } catch (e) {
      logDevError('Error clearing profile:', e);
      return false;
    }
  },

  // --- Dark Mode Preference ---
  async getDarkMode() {
    try {
      const val = await AsyncStorage.getItem(DARK_MODE_KEY);
      return val === 'true';
    } catch {
      return false;
    }
  },

  async saveDarkMode(enabled) {
    try {
      await AsyncStorage.setItem(DARK_MODE_KEY, enabled ? 'true' : 'false');
      return true;
    } catch {
      return false;
    }
  },

  async getThemePreference() {
    try {
      const pref = await AsyncStorage.getItem(THEME_PREF_KEY);
      if (THEME_PREFERENCES.includes(pref)) return pref;
      const legacyDark = await AsyncStorage.getItem(DARK_MODE_KEY);
      return legacyDark === 'true' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  },

  async saveThemePreference(pref) {
    try {
      const safePref = THEME_PREFERENCES.includes(pref) ? pref : 'light';
      await AsyncStorage.setItem(THEME_PREF_KEY, safePref);
      return true;
    } catch {
      return false;
    }
  },

  // --- Scan History Methods ---
  async getScanHistory(userId = null) {
    try {
      const key = getHistoryKey(userId);
      const data = await AsyncStorage.getItem(key);
      if (!data) {
        // Akun login baru dimulai kosong (0 asupan), tanpa data dummy
        if (userId) {
          await AsyncStorage.setItem(key, JSON.stringify([]));
          return [];
        }
        await AsyncStorage.setItem(key, JSON.stringify(INITIAL_BEVERAGE_HISTORY));
        return INITIAL_BEVERAGE_HISTORY;
      }
      const parsed = JSON.parse(data);
      if (!Array.isArray(parsed)) {
        return [];
      }
      const sanitized = sanitizeHistoryArray(parsed);
      if (!userId) {
        const isLegacySeedOnly =
          sanitized.length > 0 &&
          sanitized.length <= 3 &&
          sanitized.every(item => item.id === 'sample-1' || item.id === 'sample-2' || item.id === 'sample-3');
        if (isLegacySeedOnly) {
          await AsyncStorage.setItem(key, JSON.stringify(INITIAL_BEVERAGE_HISTORY));
          return INITIAL_BEVERAGE_HISTORY;
        }
      }
      return sanitized;
    } catch (e) {
      logDevError('Error fetching scan history:', e);
      return [];
    }
  },

  async setScanHistory(items, userId = null) {
    try {
      const sanitized = sanitizeHistoryArray(Array.isArray(items) ? items : []);
      await AsyncStorage.setItem(getHistoryKey(userId), JSON.stringify(sanitized));
      return sanitized;
    } catch (e) {
      logDevError('Error setting scan history:', e);
      return [];
    }
  },

  async addScanItem(item, userId = null) {
    try {
      if (!item || typeof item !== 'object' || !item.id) return await this.getScanHistory(userId);
      const current = await this.getScanHistory(userId);
      const updated = [item, ...current.filter(existing => existing.id !== item.id)];
      await AsyncStorage.setItem(getHistoryKey(userId), JSON.stringify(updated));
      return updated;
    } catch (e) {
      logDevError('Error adding scan item:', e);
      return [];
    }
  },

  async deleteScanItem(id, userId = null) {
    try {
      const current = await this.getScanHistory(userId);
      const updated = current.filter(item => item.id !== id);
      await AsyncStorage.setItem(getHistoryKey(userId), JSON.stringify(updated));
      return updated;
    } catch (e) {
      logDevError('Error deleting scan item:', e);
      return [];
    }
  },

  async clearScanHistory(userId = null) {
    try {
      await AsyncStorage.setItem(getHistoryKey(userId), JSON.stringify([]));
      return [];
    } catch (e) {
      logDevError('Error clearing scan history:', e);
      return [];
    }
  },

  async getAutoCalculateEnabled() {
    try {
      const val = await AsyncStorage.getItem(AUTO_CALC_KEY);
      if (val === null || val === undefined) return true;
      return val !== 'false';
    } catch {
      return true;
    }
  },

  async saveAutoCalculateEnabled(enabled) {
    try {
      await AsyncStorage.setItem(AUTO_CALC_KEY, enabled ? 'true' : 'false');
      return true;
    } catch {
      return false;
    }
  },

  // --- Privacy: Hapus Semua Data Saya ---
  async clearAllData() {
    try {
      await AsyncStorage.removeItem(USER_PROFILE_KEY);
      await AsyncStorage.removeItem(SCAN_HISTORY_KEY);
      await AsyncStorage.removeItem(DARK_MODE_KEY);
      await AsyncStorage.removeItem(THEME_PREF_KEY);
      await AsyncStorage.removeItem(AUTO_CALC_KEY);
      await clearCustomDataset();
      await saveGeminiApiKey('');
      return true;
    } catch (e) {
      logDevError('Error clearing all data:', e);
      return false;
    }
  },
};
