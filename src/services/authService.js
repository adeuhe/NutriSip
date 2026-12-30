import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';

const AUTH_SESSION_KEY = '@nutrisip_auth_session_v1';
const AUTH_TIMEOUT_MS = 8000;
const GOOGLE_OAUTH_STORAGE_KEY = '@nutrisip_google_oauth';
let oauthClient = null;
let oauthClientConfig = '';

function getSupabaseEnv() {
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  const configured =
    Boolean(url && anonKey) &&
    !url.includes('your-project-ref') &&
    !anonKey.includes('your-supabase-anon-key');
  return { url, anonKey, configured };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = AUTH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function mapAuthError(rawMessage) {
  const msg = String(rawMessage || '').toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return 'Email atau kata sandi salah.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Silakan cek kotak masuk email Anda.';
  }
  if (msg.includes('user already registered') || msg.includes('already been registered')) {
    return 'Email ini sudah terdaftar. Silakan masuk menggunakan tab Masuk.';
  }
  if (msg.includes('password should be at least')) {
    return 'Kata sandi minimal 6 karakter.';
  }
  if (msg.includes('unable to validate email')) {
    return 'Format email tidak valid.';
  }
  return rawMessage || 'Terjadi kesalahan autentikasi. Coba lagi.';
}

function getSupabaseOAuthClient() {
  const { url, anonKey, configured } = getSupabaseEnv();
  if (!configured) return null;

  const configKey = `${url}\n${anonKey}`;
  if (oauthClient && oauthClientConfig === configKey) return oauthClient;

  oauthClient = createClient(url, anonKey, {
    auth: {
      storage: AsyncStorage,
      storageKey: GOOGLE_OAUTH_STORAGE_KEY,
      autoRefreshToken: false,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
      flowType: 'pkce',
    },
  });
  oauthClientConfig = configKey;
  return oauthClient;
}

function mapSupabaseSessionToAppSession(session) {
  if (!session?.access_token || !session.user?.id) return null;
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    user: {
      id: session.user.id,
      email: session.user.email || '',
      fullName:
        session.user.user_metadata?.full_name ||
        session.user.user_metadata?.name ||
        '',
    },
  };
}

export function validateStrongPassword(password) {
  const val = String(password || '');
  const hasMinLength = val.length >= 6;
  const hasUppercase = /[A-Z]/.test(val);
  const hasSpecialChar = /[^A-Za-z0-9\s]/.test(val);
  const valid = hasMinLength && hasUppercase && hasSpecialChar;
  return {
    valid,
    hasMinLength,
    hasUppercase,
    hasSpecialChar,
  };
}

export const authService = {
  isAuthConfigured() {
    return getSupabaseEnv().configured;
  },

  async getSession() {
    try {
      const client = getSupabaseOAuthClient();
      if (client) {
        try {
          const { data, error } = await client.auth.getSession();
          if (error) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
              console.error('Error restoring Supabase OAuth session:', error);
            }
          } else {
            const session = mapSupabaseSessionToAppSession(data?.session);
            if (session) {
              await AsyncStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
              return session;
            }
          }
        } catch (error) {
          if (typeof __DEV__ !== 'undefined' && __DEV__) {
            console.error('Error restoring Supabase OAuth session:', error);
          }
        }
      }

      const raw = await AsyncStorage.getItem(AUTH_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.access_token || !parsed.user) return null;
      return parsed;
    } catch {
      return null;
    }
  },

  async saveSession(session) {
    if (!session) return false;
    await AsyncStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
    return true;
  },

  async signIn({ email, password }) {
    const { url, anonKey, configured } = getSupabaseEnv();
    if (!configured) {
      return { ok: false, error: 'Supabase Auth belum dikonfigurasi.' };
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
    }

    try {
      const res = await fetchWithTimeout(`${url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
        },
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error: mapAuthError(data?.error_description || data?.msg || data?.message),
        };
      }

      const session = {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        user: {
          id: data.user?.id,
          email: data.user?.email || cleanEmail,
          fullName: data.user?.user_metadata?.full_name || '',
        },
      };
      await this.saveSession(session);
      return { ok: true, session };
    } catch {
      return { ok: false, error: 'Gagal terhubung ke server. Periksa koneksi internet Anda.' };
    }
  },

  async startGoogleOAuth(redirectTo, { skipBrowserRedirect = true } = {}) {
    const client = getSupabaseOAuthClient();
    if (!client) {
      return { ok: false, error: 'Supabase Auth belum dikonfigurasi.' };
    }
    if (!redirectTo) {
      return { ok: false, error: 'URL pengalihan Google OAuth tidak tersedia.' };
    }

    try {
      const { data, error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect,
        },
      });
      if (error) {
        return { ok: false, error: mapAuthError(error.message) };
      }
      if (!data?.url) {
        return { ok: false, error: 'Supabase tidak mengembalikan URL login Google.' };
      }
      return { ok: true, url: data.url };
    } catch (error) {
      return {
        ok: false,
        error: mapAuthError(error?.message) || 'Gagal memulai login Google.',
      };
    }
  },

  async exchangeGoogleCode({ code }) {
    const client = getSupabaseOAuthClient();
    if (!client) {
      return { ok: false, error: 'Supabase Auth belum dikonfigurasi.' };
    }
    if (!code) {
      return { ok: false, error: 'Kode Google OAuth tidak tersedia. Silakan coba lagi.' };
    }

    try {
      const { data, error } = await client.auth.exchangeCodeForSession(code);
      if (error) {
        return { ok: false, error: mapAuthError(error.message) };
      }
      if (!data.session?.access_token || !data.session.user?.id) {
        return { ok: false, error: 'Google OAuth tidak mengembalikan sesi pengguna yang valid.' };
      }

      const session = mapSupabaseSessionToAppSession(data.session);
      if (!session) {
        return { ok: false, error: 'Google OAuth tidak mengembalikan sesi pengguna yang valid.' };
      }
      await this.saveSession(session);
      return { ok: true, session };
    } catch (error) {
      return {
        ok: false,
        error: mapAuthError(error?.message) || 'Gagal menyelesaikan login Google.',
      };
    }
  },

  async signUp({ email, password, fullName = '' }) {
    const { url, anonKey, configured } = getSupabaseEnv();
    if (!configured) {
      return { ok: false, error: 'Supabase Auth belum dikonfigurasi.' };
    }
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(fullName || '').trim();
    if (!cleanEmail || !password) {
      return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
    }
    const pwCheck = validateStrongPassword(password);
    if (!pwCheck.valid) {
      return {
        ok: false,
        error: 'Kata sandi wajib minimal 6 karakter, mengandung huruf besar (A-Z), dan karakter khusus (misal !@#).',
      };
    }

    try {
      const res = await fetchWithTimeout(`${url}/auth/v1/signup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
        },
        body: JSON.stringify({
          email: cleanEmail,
          password,
          data: cleanName ? { full_name: cleanName } : {},
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error: mapAuthError(data?.error_description || data?.msg || data?.message),
        };
      }

      if (data.access_token && data.user) {
        const session = {
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          user: {
            id: data.user.id,
            email: data.user.email || cleanEmail,
            fullName: data.user.user_metadata?.full_name || cleanName,
          },
        };
        await this.saveSession(session);
        return { ok: true, session, needsEmailConfirmation: false };
      }

      return { ok: true, session: null, needsEmailConfirmation: true };
    } catch {
      return { ok: false, error: 'Gagal terhubung ke server. Periksa koneksi internet Anda.' };
    }
  },

  async signOut() {
    const { url, anonKey, configured } = getSupabaseEnv();
    const current = await this.getSession();
    try {
      if (oauthClient) {
        const { error } = await oauthClient.auth.signOut({ scope: 'local' });
        if (error && typeof __DEV__ !== 'undefined' && __DEV__) {
          console.error('Error clearing local Supabase OAuth session:', error);
        }
      }
      if (configured && current?.access_token) {
        await fetchWithTimeout(`${url}/auth/v1/logout`, {
          method: 'POST',
          headers: {
            apikey: anonKey,
            Authorization: `Bearer ${current.access_token}`,
          },
        }).catch(() => {});
      }
    } finally {
      await AsyncStorage.removeItem(AUTH_SESSION_KEY);
    }
  },
};

