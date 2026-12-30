import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authService, validateStrongPassword } from '../src/services/authService';
import LoginScreen from '../src/screens/LoginScreen';
import { ThemeProvider } from '../src/theme/ThemeContext';
import * as WebBrowser from 'expo-web-browser';

const mockGoogleOAuthStart = jest.fn();
const mockGoogleOAuthExchange = jest.fn();
const mockGoogleOAuthGetSession = jest.fn();
const mockGoogleOAuthSignOut = jest.fn();
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    auth: {
      signInWithOAuth: mockGoogleOAuthStart,
      exchangeCodeForSession: mockGoogleOAuthExchange,
      getSession: mockGoogleOAuthGetSession,
      signOut: mockGoogleOAuthSignOut,
    },
  })),
}));

describe('authService & LoginScreen', () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  beforeEach(async () => {
    await AsyncStorage.clear();
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';
    global.fetch = jest.fn();
    mockGoogleOAuthStart.mockReset();
    mockGoogleOAuthExchange.mockReset();
    mockGoogleOAuthGetSession
      .mockReset()
      .mockResolvedValue({ data: { session: null }, error: null });
    mockGoogleOAuthSignOut.mockReset().mockResolvedValue({ error: null });
  });

  afterEach(() => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = originalKey;
    jest.restoreAllMocks();
  });

  test('validateStrongPassword mewajibkan huruf besar dan karakter khusus', () => {
    expect(validateStrongPassword('abcdef').valid).toBe(false);
    expect(validateStrongPassword('Abcdef').valid).toBe(false);
    expect(validateStrongPassword('Ab1!').valid).toBe(false);
    expect(validateStrongPassword('Abcdef!1').valid).toBe(true);
  });

  test('signUp menolak kata sandi tanpa huruf besar atau karakter khusus', async () => {
    const res = await authService.signUp({
      email: 'user@nutrisip.id',
      password: 'password123',
      fullName: 'Ahmad',
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('huruf besar');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('signIn menyimpan session dan mengembalikan user saat kredensial valid', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: 'tok-123',
        refresh_token: 'ref-123',
        user: { id: 'u-1', email: 'user@nutrisip.id', user_metadata: { full_name: 'Ahmad' } },
      }),
    });

    const res = await authService.signIn({ email: 'user@nutrisip.id', password: 'Password!1' });
    expect(res.ok).toBe(true);
    expect(res.session.user.email).toBe('user@nutrisip.id');

    const saved = await authService.getSession();
    expect(saved.access_token).toBe('tok-123');
  });

  test('signIn mengembalikan pesan error Bahasa Indonesia saat password salah', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error_description: 'Invalid login credentials' }),
    });

    const res = await authService.signIn({ email: 'user@nutrisip.id', password: 'wrong' });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('Email atau kata sandi salah.');
  });

  test('startGoogleOAuth meminta URL autentikasi Google dari Supabase', async () => {
    mockGoogleOAuthStart.mockResolvedValueOnce({
      data: { url: 'https://example.supabase.co/auth/v1/authorize?provider=google' },
      error: null,
    });

    const res = await authService.startGoogleOAuth('nutrisip://auth/callback');

    expect(mockGoogleOAuthStart).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: 'nutrisip://auth/callback',
        skipBrowserRedirect: true,
      },
    });
    expect(res).toEqual({
      ok: true,
      url: 'https://example.supabase.co/auth/v1/authorize?provider=google',
    });
  });

  test('startGoogleOAuth dapat menggunakan redirect halaman penuh untuk web', async () => {
    mockGoogleOAuthStart.mockResolvedValueOnce({
      data: { url: 'https://example.supabase.co/auth/v1/authorize?provider=google' },
      error: null,
    });

    await authService.startGoogleOAuth('https://nutrisip.vercel.app/auth/callback', {
      skipBrowserRedirect: false,
    });

    expect(mockGoogleOAuthStart).toHaveBeenCalledWith({
      provider: 'google',
      options: {
        redirectTo: 'https://nutrisip.vercel.app/auth/callback',
        skipBrowserRedirect: false,
      },
    });
  });

  test('getSession memulihkan sesi OAuth yang terdeteksi dari URL callback web', async () => {
    mockGoogleOAuthGetSession.mockResolvedValueOnce({
      data: {
        session: {
          access_token: 'callback-access-token',
          refresh_token: 'callback-refresh-token',
          user: {
            id: 'callback-user',
            email: 'callback@nutrisip.id',
            user_metadata: { full_name: 'Callback User' },
          },
        },
      },
      error: null,
    });

    await expect(authService.getSession()).resolves.toEqual({
      access_token: 'callback-access-token',
      refresh_token: 'callback-refresh-token',
      user: {
        id: 'callback-user',
        email: 'callback@nutrisip.id',
        fullName: 'Callback User',
      },
    });
  });

  test('exchangeGoogleCode menukar kode PKCE, menyimpan sesi, dan mengambil nama profil', async () => {
    mockGoogleOAuthExchange.mockResolvedValueOnce({
      data: {
        session: {
          access_token: 'google-access-token',
          refresh_token: 'google-refresh-token',
          user: {
            id: 'google-user',
            email: 'google@nutrisip.id',
            user_metadata: { name: 'Google User' },
          },
        },
      },
      error: null,
    });

    const res = await authService.exchangeGoogleCode({ code: 'oauth-code' });

    expect(mockGoogleOAuthExchange).toHaveBeenCalledWith('oauth-code');
    expect(res).toMatchObject({
      ok: true,
      session: {
        access_token: 'google-access-token',
        user: { id: 'google-user', email: 'google@nutrisip.id', fullName: 'Google User' },
      },
    });
    await expect(authService.getSession()).resolves.toMatchObject(res.session);
  });

  test('exchangeGoogleCode menolak respons tanpa kode PKCE', async () => {
    const res = await authService.exchangeGoogleCode({ code: '', codeVerifier: '' });

    expect(res.ok).toBe(false);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('signOut menghapus session dari AsyncStorage', async () => {
    await authService.saveSession({
      access_token: 'tok-123',
      refresh_token: 'ref-123',
      user: { id: 'u-1', email: 'user@nutrisip.id' },
    });
    global.fetch.mockResolvedValueOnce({ ok: true });

    await authService.signOut();
    const saved = await authService.getSession();
    expect(saved).toBeNull();
  });

  test('LoginScreen merender tab Masuk & Daftar Akun serta memanggil onAuthSuccess saat login berhasil', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: 'tok-abc',
        refresh_token: 'ref-abc',
        user: { id: 'u-2', email: 'test@nutrisip.id' },
      }),
    });

    const onAuthSuccess = jest.fn();
    await render(
      <ThemeProvider>
        <LoginScreen onAuthSuccess={onAuthSuccess} />
      </ThemeProvider>
    );

    expect(screen.getByText('Masuk')).toBeTruthy();
    expect(screen.getByText('Daftar Akun')).toBeTruthy();

    await fireEvent.changeText(screen.getByPlaceholderText('nama@email.com'), 'test@nutrisip.id');
    await fireEvent.changeText(screen.getByPlaceholderText('Masukkan kata sandi Anda'), 'Secret!123');
    await fireEvent.press(screen.getByText('Masuk ke NutriSip'));

    await waitFor(() => {
      expect(onAuthSuccess).toHaveBeenCalledTimes(1);
    });
  });

  test('LoginScreen menampilkan tombol login Google', async () => {
    await render(
      <ThemeProvider>
        <LoginScreen onAuthSuccess={jest.fn()} />
      </ThemeProvider>
    );

    expect(screen.getByText('Lanjutkan dengan Google')).toBeTruthy();
  });

  test('LoginScreen memproses redirect Google dan memanggil onAuthSuccess', async () => {
    mockGoogleOAuthStart.mockResolvedValueOnce({
      data: { url: 'https://example.supabase.co/auth/v1/authorize?provider=google' },
      error: null,
    });
    mockGoogleOAuthExchange.mockResolvedValueOnce({
      data: {
        session: {
          access_token: 'google-access-token',
          refresh_token: 'google-refresh-token',
          user: { id: 'google-user', email: 'google@nutrisip.id', user_metadata: {} },
        },
      },
      error: null,
    });
    WebBrowser.openAuthSessionAsync.mockResolvedValueOnce({
      type: 'success',
      url: 'nutrisip://auth/callback?code=oauth-code',
    });
    const onAuthSuccess = jest.fn();
    await render(
      <ThemeProvider>
        <LoginScreen onAuthSuccess={onAuthSuccess} />
      </ThemeProvider>
    );

    await fireEvent.press(screen.getByText('Lanjutkan dengan Google'));

    await waitFor(() => {
      expect(onAuthSuccess).toHaveBeenCalledWith({
        access_token: 'google-access-token',
        refresh_token: 'google-refresh-token',
        user: {
          id: 'google-user',
          email: 'google@nutrisip.id',
          fullName: '',
        },
      });
    });
  });
});
