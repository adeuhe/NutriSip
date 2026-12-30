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
    item =>
      item &&
      typeof item === 'object' &&
      !Array.isArray(item) &&
      typeof item.id === 'string' &&
      !item.id.startsWith('sample-') &&
      typeof item.productName === 'string'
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
        await AsyncStorage.setItem(key, JSON.stringify([]));
        return [];
      }
      const parsed = JSON.parse(data);
      if (!Array.isArray(parsed)) {
        return [];
      }
      const sanitized = sanitizeHistoryArray(parsed);
      if (sanitized.length !== parsed.length) {
        await AsyncStorage.setItem(key, JSON.stringify(sanitized));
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
