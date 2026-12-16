import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearCustomDataset } from './datasetMatcher';
import { saveGeminiApiKey } from './visionOcr';

const USER_PROFILE_KEY = '@nutrisip_user_profile';
const SCAN_HISTORY_KEY = '@nutrisip_scan_history';
const DARK_MODE_KEY = '@nutrisip_dark_mode';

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

// Contoh data awal sampel minuman (hari ini, kemarin, 2 hari lalu dengan totalPackageSugar bervariasi)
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
    statusText: 'Pilihan Baik: Komposisi gizi minuman masih dalam batas moderat yang dianjurkan.',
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
    statusText: 'Pilihan Baik: Komposisi gizi minuman masih dalam batas moderat yang dianjurkan.',
  },
  {
    id: 'sample-3',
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
    statusText: 'Perhatikan Porsi: Minuman ini memiliki kadar gula atau natrium cukup tinggi.',
  },
];

function isValidProfileObject(obj) {
  return Boolean(obj && typeof obj === 'object' && !Array.isArray(obj) && typeof obj.name === 'string');
}

function sanitizeHistoryArray(list) {
  if (!Array.isArray(list)) return [];
  return list.filter(
    item => item && typeof item === 'object' && !Array.isArray(item) && typeof item.id === 'string' && typeof item.productName === 'string'
  );
}

export const storageService = {
  // --- Profile Methods ---
  async getUserProfile() {
    try {
      const data = await AsyncStorage.getItem(USER_PROFILE_KEY);
      if (!data) return null;
      const parsed = JSON.parse(data);
      return isValidProfileObject(parsed) ? parsed : null;
    } catch (e) {
      logDevError('Error fetching user profile:', e);
      return null;
    }
  },

  async saveUserProfile(profile) {
    try {
      if (!isValidProfileObject(profile)) return false;
      await AsyncStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
      return true;
    } catch (e) {
      logDevError('Error saving user profile:', e);
      return false;
    }
  },

  async clearUserProfile() {
    try {
      await AsyncStorage.removeItem(USER_PROFILE_KEY);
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

  // --- Scan History Methods ---
  async getScanHistory() {
    try {
      const data = await AsyncStorage.getItem(SCAN_HISTORY_KEY);
      if (!data) {
        await AsyncStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(INITIAL_BEVERAGE_HISTORY));
        return INITIAL_BEVERAGE_HISTORY;
      }
      const parsed = JSON.parse(data);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return sanitizeHistoryArray(parsed);
    } catch (e) {
      logDevError('Error fetching scan history:', e);
      return [];
    }
  },

  async addScanItem(item) {
    try {
      if (!item || typeof item !== 'object' || !item.id) return await this.getScanHistory();
      const current = await this.getScanHistory();
      const updated = [item, ...current];
      await AsyncStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(updated));
      return updated;
    } catch (e) {
      logDevError('Error adding scan item:', e);
      return [];
    }
  },

  async deleteScanItem(id) {
    try {
      const current = await this.getScanHistory();
      const updated = current.filter(item => item.id !== id);
      await AsyncStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify(updated));
      return updated;
    } catch (e) {
      logDevError('Error deleting scan item:', e);
      return [];
    }
  },

  async clearScanHistory() {
    try {
      await AsyncStorage.setItem(SCAN_HISTORY_KEY, JSON.stringify([]));
      return [];
    } catch (e) {
      logDevError('Error clearing scan history:', e);
      return [];
    }
  },

  // --- Privacy: Hapus Semua Data Saya ---
  async clearAllData() {
    try {
      await AsyncStorage.removeItem(USER_PROFILE_KEY);
      await AsyncStorage.removeItem(SCAN_HISTORY_KEY);
      await AsyncStorage.removeItem(DARK_MODE_KEY);
      await clearCustomDataset();
      await saveGeminiApiKey('');
      return true;
    } catch (e) {
      logDevError('Error clearing all data:', e);
      return false;
    }
  },
};
