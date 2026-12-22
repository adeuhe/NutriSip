import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authService, validateStrongPassword } from '../src/services/authService';
import LoginScreen from '../src/screens/LoginScreen';
import { ThemeProvider } from '../src/theme/ThemeContext';

describe('authService & LoginScreen', () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  beforeEach(async () => {
    await AsyncStorage.clear();
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';
    global.fetch = jest.fn();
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
});
