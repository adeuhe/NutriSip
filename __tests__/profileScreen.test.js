import React from 'react';
import { Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native';
import ProfileScreen from '../src/screens/ProfileScreen';
import App from '../App';
import { storageService } from '../src/services/storage';
import { saveGeminiApiKey, exportOcrDiagnosticsReport } from '../src/services/visionOcr';
import { ThemeProvider } from '../src/theme/ThemeContext';

describe('Fase 2 & 3 — ProfileScreen & Integrasi App.js', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.restoreAllMocks();
  });

  test('render profil lama tanpa field baru dan profil baru dengan IMT', async () => {
    const legacyProfile = {
      name: 'Budi Santoso',
      age: 24,
      gender: 'Laki-laki',
      healthFocus: 'umum',
      dailySugarLimit: 50,
      isConfigured: true,
    };

    const { rerender } = await render(
      <ThemeProvider initialDarkMode={false}>
        <ProfileScreen userProfile={legacyProfile} scanHistory={[]} />
      </ThemeProvider>
    );

    expect(screen.getByText('Budi Santoso')).toBeTruthy();
    expect(screen.getByText('BS')).toBeTruthy();
    expect(screen.getByText('Belum diisi')).toBeTruthy();
    expect(screen.getByText(/Belum ada minuman yang dipindai/)).toBeTruthy();

    await rerender(
      <ThemeProvider initialDarkMode={false}>
        <ProfileScreen
          userProfile={{
            ...legacyProfile,
            email: 'budi@mail.com',
            heightCm: 170,
            weightKg: 65,
          }}
          scanHistory={[]}
        />
      </ThemeProvider>
    );

    expect(screen.getByText('budi@mail.com')).toBeTruthy();
    expect(screen.getByText(/22,5 · Normal/)).toBeTruthy();
  });

  test('edit data diri -> validasi -> batal dengan penjaga perubahan -> simpan sukses', async () => {
    const onProfileUpdated = jest.fn();
    const onShowToast = jest.fn();
    const baseProfile = {
      name: 'Budi',
      age: 21,
      gender: 'Laki-laki',
      healthFocus: 'umum',
      dailySugarLimit: 50,
      dailySodiumLimit: 2000,
      isConfigured: true,
    };

    await render(
      <ThemeProvider initialDarkMode={false}>
        <ProfileScreen
          userProfile={baseProfile}
          scanHistory={[]}
          onProfileUpdated={onProfileUpdated}
          onShowToast={onShowToast}
        />
      </ThemeProvider>
    );

    await fireEvent.press(screen.getByLabelText('Edit data diri'));

    // Validasi error: usia tidak valid
    await fireEvent.changeText(screen.getByLabelText('Usia dalam tahun'), '2e1');
    await fireEvent.press(screen.getByLabelText('Simpan data diri'));
    expect(screen.getByText(/angka bulat/)).toBeTruthy();
    expect(onProfileUpdated).not.toHaveBeenCalled();

    // Batal saat dirty -> muncul dialog "Buang perubahan?"
    await fireEvent.press(screen.getByLabelText('Batal ubah data diri'));
    expect(screen.getByText('Buang perubahan?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Buang'));
    expect(screen.queryByLabelText('Simpan data diri')).toBeNull();

    // Buka edit lagi, ubah nama dan simpan
    await fireEvent.press(screen.getByLabelText('Edit data diri'));
    await fireEvent.changeText(screen.getByLabelText('Nama panggilan'), '  Andi   Wijaya  ');
    await fireEvent.changeText(screen.getByLabelText('Email opsional'), 'ANDI@DOMAIN.COM');
    await fireEvent.press(screen.getByLabelText('Simpan data diri'));

    await waitFor(() => expect(onProfileUpdated).toHaveBeenCalledTimes(1));
    expect(onProfileUpdated.mock.calls[0][0]).toMatchObject({
      name: 'Andi Wijaya',
      email: 'andi@domain.com',
    });
    expect(onShowToast).toHaveBeenCalledWith('Profil diperbarui');
  });

  test('double-tap Simpan tidak menyimpan dua kali, dan save gagal mempertahankan isi form', async () => {
    let resolveSave;
    const saveSpy = jest.spyOn(storageService, 'saveUserProfile').mockImplementation(
      () =>
        new Promise(res => {
          resolveSave = res;
        })
    );
    const onShowToast = jest.fn();

    await render(
      <ThemeProvider initialDarkMode={false}>
        <ProfileScreen
          userProfile={{ name: 'Budi', age: 21, gender: 'Laki-laki', isConfigured: true }}
          onShowToast={onShowToast}
        />
      </ThemeProvider>
    );

    await fireEvent.press(screen.getByLabelText('Edit data diri'));
    await fireEvent.changeText(screen.getByLabelText('Nama panggilan'), 'Siti Rahma');

    // Ketuk Simpan 2x cepat
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Simpan data diri'));
      fireEvent.press(screen.getByLabelText('Simpan data diri'));
    });
    expect(saveSpy).toHaveBeenCalledTimes(1);

    // Simulasikan save gagal
    await act(async () => {
      resolveSave(false);
    });
    await waitFor(() =>
      expect(screen.getByText(/Gagal menyimpan ke perangkat/)).toBeTruthy()
    );
    // Form tetap terbuka dengan isi user tidak hilang
    expect(screen.getByDisplayValue('Siti Rahma')).toBeTruthy();
  });

  test('Target kesehatan: tombol Kembalikan ke rekomendasi mengisi 50 g / 2000 mg', async () => {
    await render(
      <ThemeProvider initialDarkMode={false}>
        <ProfileScreen
          userProfile={{
            name: 'Budi',
            age: 21,
            gender: 'Laki-laki',
            dailySugarLimit: 30,
            dailySodiumLimit: 1200,
            isConfigured: true,
          }}
        />
      </ThemeProvider>
    );

    await fireEvent.press(screen.getByLabelText('Sesuaikan target dan kondisi pantauan'));
    await fireEvent.press(screen.getByLabelText('Kembalikan ke rekomendasi'));
    expect(screen.getByDisplayValue('50')).toBeTruthy();
    expect(screen.getByDisplayValue('2000')).toBeTruthy();
  });

  test('Ekspor CSV: kosong -> toast; ada data -> panggil Share.share', async () => {
    const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' });
    const onShowToast = jest.fn();

    const { rerender } = await render(
      <ThemeProvider initialDarkMode={false}>
        <ProfileScreen
          userProfile={{ name: 'Budi', age: 21, isConfigured: true }}
          scanHistory={[]}
          onShowToast={onShowToast}
        />
      </ThemeProvider>
    );

    await fireEvent.press(screen.getByLabelText('Ekspor riwayat CSV'));
    await waitFor(() => expect(onShowToast).toHaveBeenCalledWith('Belum ada riwayat untuk diekspor'));
    expect(shareSpy).not.toHaveBeenCalled();

    await rerender(
      <ThemeProvider initialDarkMode={false}>
        <ProfileScreen
          userProfile={{ name: 'Budi', age: 21, isConfigured: true }}
          scanHistory={[
            {
              id: 's1',
              productName: 'Teh Uji',
              timestamp: '2026-12-16T01:00:00.000Z',
              servingSize: 250,
              packageSize: 250,
              sugar: 4,
              sodium: 10,
              fat: 0,
              totalPackageSugar: 10,
              overallGrade: 'B',
              score: 85,
            },
          ]}
          onShowToast={onShowToast}
        />
      </ThemeProvider>
    );

    await fireEvent.press(screen.getByLabelText('Ekspor riwayat CSV'));
    await waitFor(() => expect(shareSpy).toHaveBeenCalledTimes(1));
  });

  test('Pengaturan lanjutan: API key tidak pernah tampil utuh dan diagnostik bebas PII', async () => {
    await saveGeminiApiKey('AIzaSySecretKey1234567890');
    await render(
      <ThemeProvider initialDarkMode={false}>
        <ProfileScreen
          userProfile={{
            name: 'Budi',
            age: 21,
            email: 'rahasia@pribadi.id',
            heightCm: 172,
            weightKg: 68,
            isConfigured: true,
          }}
        />
      </ThemeProvider>
    );

    // Default tertutup
    expect(screen.queryByText(/Tersimpan/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Pengaturan lanjutan'));
    expect(screen.getByText('Status: Tersimpan ••••')).toBeTruthy();
    expect(screen.queryByText(/AIzaSySecretKey1234567890/)).toBeNull();

    const report = await exportOcrDiagnosticsReport();
    expect(report).not.toContain('rahasia@pribadi.id');
    expect(report).not.toContain('172');
    expect(report).not.toContain('AIzaSySecretKey1234567890');
  });

  test('Hapus semua data menghapus seluruh data profil dan memanggil onResetProfile', async () => {
    const onResetProfile = jest.fn();
    await saveGeminiApiKey('AIzaSyTestKey');
    await storageService.saveUserProfile({
      name: 'Budi',
      age: 21,
      email: 'budi@mail.com',
      heightCm: 170,
      weightKg: 65,
      isConfigured: true,
    });

    await render(
      <ThemeProvider initialDarkMode={false}>
        <ProfileScreen
          userProfile={{ name: 'Budi', age: 21, email: 'budi@mail.com', isConfigured: true }}
          onResetProfile={onResetProfile}
        />
      </ThemeProvider>
    );

    await fireEvent.press(screen.getByLabelText('Hapus semua data saya'));
    await fireEvent.press(screen.getByText('Hapus semua'));

    await waitFor(() => expect(onResetProfile).toHaveBeenCalledTimes(1));
    expect(await storageService.getUserProfile()).toBeNull();
  });

  test('Integrasi App.js: Profil tamu menawarkan masuk atau daftar, bukan data profil default', async () => {
    await render(<App />);
    await fireEvent.press(screen.getByLabelText('Mulai sekarang tanpa akun'));
    await waitFor(() => expect(screen.getByLabelText('Pindai minuman')).toBeTruthy());

    await fireEvent.press(screen.getByLabelText('Profil'));
    await waitFor(() => expect(screen.getByText('Profil tamu')).toBeTruthy());
    expect(screen.queryByText('Data diri')).toBeNull();
    expect(screen.queryByText('Tamu')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Masuk ke akun NutriSip'));
    expect(screen.getByPlaceholderText('nama@email.com')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Kembali ke halaman sebelumnya'));
    await fireEvent.press(screen.getByLabelText('Daftar akun NutriSip'));
    expect(screen.getByPlaceholderText('Contoh: Ahmad Zaenasy')).toBeTruthy();
  });
});
