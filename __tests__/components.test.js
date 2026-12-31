import React from 'react';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import * as Expo from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';
import OnboardingScreen from '../src/screens/OnboardingScreen';
import HomeScreen from '../src/screens/HomeScreen';
import HistoryScreen from '../src/screens/HistoryScreen';
import VerificationModal from '../src/components/VerificationModal';
import ResultModal from '../src/components/ResultModal';
import ScannerScreen from '../src/screens/ScannerScreen';
import App from '../App';

jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  reloadAppAsync: jest.fn().mockResolvedValue(undefined),
}));

describe('Component & E2E Flow Tests (Minimalist Redesign)', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  test('Onboarding: menampilkan validasi inline saat nama kosong dan menerima input valid', async () => {
    const onComplete = jest.fn();
    await render(<OnboardingScreen onComplete={onComplete} />);

    await fireEvent.press(screen.getByText('Simpan profil'));
    expect(screen.getByText('Masukkan nama Anda untuk melanjutkan.')).toBeTruthy();
    expect(onComplete).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByPlaceholderText('Contoh: Budi'), 'Budi <script>alert(1)</script>');
    await fireEvent.changeText(screen.getByPlaceholderText('21'), '25');
    await fireEvent.press(screen.getByText('Simpan profil'));

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(onComplete.mock.calls[0][0].name).toBe('Budi <script>alert(1)</script>');
    expect(onComplete.mock.calls[0][0].age).toBe(25);
  });

  test('Onboarding: menolak usia invalid (-5) dengan pesan inline', async () => {
    const onComplete = jest.fn();
    await render(<OnboardingScreen onComplete={onComplete} />);

    await fireEvent.changeText(screen.getByPlaceholderText('Contoh: Budi'), 'Siti');
    await fireEvent.changeText(screen.getByPlaceholderText('21'), '-5');
    await fireEvent.press(screen.getByText('Simpan profil'));

    expect(screen.getByText('Usia harus berupa angka bulat (1–120).')).toBeTruthy();
    expect(onComplete).not.toHaveBeenCalled();
  });

  test('HomeScreen: tidak menghasilkan NaN/undefined saat riwayat kosong', async () => {
    await render(
      <HomeScreen
        userProfile={{ name: 'Budi', healthFocus: 'diabetes', dailySugarLimit: 50 }}
        scanHistory={[]}
        onNavigateToScan={jest.fn()}
      />
    );
    expect(screen.getAllByText('0').length).toBeGreaterThan(0);
    expect(screen.getByText(/Belum ada minuman yang disimpan hari ini/)).toBeTruthy();
    expect(screen.getByText('Tren 7 hari terakhir')).toBeTruthy();
    expect(screen.queryByText(/NaN/)).toBeNull();
    expect(screen.queryByText(/undefined/)).toBeNull();
  });

  test('HomeScreen: menjumlahkan asupan gula hari ini berdasarkan tanggal lokal', async () => {
    const todayIso = new Date().toISOString();
    await render(
      <HomeScreen
        userProfile={{ name: 'Budi', healthFocus: 'umum', dailySugarLimit: 50 }}
        scanHistory={[
          {
            id: 'today-1',
            productName: 'Teh Manis',
            timestamp: todayIso,
            servingSize: 240,
            packageSize: 360,
            totalPackageSugar: 33,
            sugar: 9.2,
            sodium: 25,
            fat: 0,
            overallGrade: 'C',
            score: 59,
          },
        ]}
        onNavigateToScan={jest.fn()}
      />
    );
    expect(screen.getByText('33,0 / 50 g')).toBeTruthy();
    expect(screen.getByText(/66% dari target harian Anda/)).toBeTruthy();
  });

  test('VerificationModal: menerima koma desimal & nilai koreksi user dipakai untuk kalkulasi', async () => {
    const onConfirm = jest.fn();
    await render(
      <VerificationModal
        visible
        initialData={{
          productName: 'Teh Botol',
          servingSize: 100,
          sugar: 8,
          sodium: 10,
          fat: 0,
          source: 'dataset',
        }}
        onClose={jest.fn()}
        onConfirmCalculation={onConfirm}
      />
    );

    await fireEvent.changeText(screen.getAllByDisplayValue('100')[0], '200');
    await fireEvent.changeText(screen.getByDisplayValue('8'), '6,5');
    await fireEvent.press(screen.getByText('Hitung grade'));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        servingSize: 200,
        sugar: 6.5,
      })
    );
  });

  test('VerificationModal: menolak angka negatif dan notasi e secara inline', async () => {
    const onConfirm = jest.fn();
    await render(
      <VerificationModal
        visible
        initialData={{
          productName: 'Teh',
          servingSize: 100,
          sugar: 5,
          sodium: 10,
          fat: 0,
          source: 'manual',
        }}
        onClose={jest.fn()}
        onConfirmCalculation={onConfirm}
      />
    );

    await fireEvent.changeText(screen.getByDisplayValue('5'), '-5');
    await fireEvent.press(screen.getByText('Hitung grade'));
    expect(screen.getByText('Gula harus berupa angka 0 atau lebih.')).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByDisplayValue('-5'), '1e3');
    await fireEvent.press(screen.getByText('Hitung grade'));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('ResultModal: menampilkan grade, skor, peringatan diabetes, dan disclaimer medis', async () => {
    await render(
      <ResultModal
        visible
        productName="Teh Manis"
        result={{
          sugar: 10,
          sodium: 10,
          fat: 0,
          sugarLevel: 'C',
          sodiumLevel: 'A',
          fatLevel: 'A',
          overallGrade: 'C',
          score: 60,
          summary: 'Perhatikan Porsi',
          personalizedAlerts: [
            {
              type: 'danger',
              title: 'Peringatan Bahaya Diabetes',
              message: 'Tinggi gula',
            },
          ],
        }}
        onSaveAndClose={jest.fn()}
        onCloseOnly={jest.fn()}
      />
    );

    expect(screen.getByText('Skor 60 / 100')).toBeTruthy();
    expect(screen.getByText('C')).toBeTruthy();
    expect(screen.getByText('Peringatan Bahaya Diabetes')).toBeTruthy();
    expect(screen.getByText(/Disclaimer:/)).toBeTruthy();
    expect(screen.getByText(/kriteria pemanis tidak diperiksa/i)).toBeTruthy();
  });

  test('VerificationModal: Sajian per kemasan & Volume kemasan saling terhubung dan menampilkan peringatan bila asumsi', async () => {
    const onConfirm = jest.fn();
    await render(
      <VerificationModal
        visible
        initialData={{
          productName: 'Teh Manis',
          servingSize: 240,
          servingsPerContainer: null,
          packageSize: null,
          packageSizeAssumed: true,
          sugar: 22,
          sodium: 60,
          fat: 0,
          source: 'ocr',
        }}
        onClose={jest.fn()}
        onConfirmCalculation={onConfirm}
      />
    );

    expect(screen.getByText('Sajian per kemasan tidak terbaca, mohon isi sesuai label')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Sajian per kemasan'), '1.5');
    expect(screen.getByLabelText('Volume kemasan dalam mililiter').props.value).toBe('360');
    await fireEvent.press(screen.getByText('Hitung grade'));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        servingSize: 240,
        servingsPerContainer: 1.5,
        packageSize: 360,
        packageSizeAssumed: false,
      })
    );
  });

  test('ScannerScreen (regresi): jalur manual tanpa servingsPerContainer menampilkan penanda asumsi di ResultModal', async () => {
    await render(<ScannerScreen userProfile={{ healthFocus: 'umum', dailySugarLimit: 50 }} />);

    await fireEvent.press(screen.getByText('Isi angka manual'));
    expect(screen.getByText('Sajian per kemasan tidak terbaca, mohon isi sesuai label')).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText('Nama minuman'), 'Teh Manis');
    await fireEvent.changeText(screen.getByLabelText('Takaran saji dalam mililiter'), '250');
    await fireEvent.changeText(screen.getByLabelText('Kadar gula dalam gram'), '20');
    await fireEvent.changeText(screen.getByLabelText('Kadar natrium dalam miligram'), '10');
    await fireEvent.changeText(screen.getByLabelText('Kadar lemak total dalam gram'), '0');
    await fireEvent.press(screen.getByText('Hitung grade'));

    await waitFor(() => expect(screen.getByText(/Total gula satu kemasan \(250 ml\): 20,0 g/)).toBeTruthy());
    expect(screen.getByText('(asumsi 1 sajian per kemasan)')).toBeTruthy();
    expect(screen.getByText('Per sajian (250 ml)')).toBeTruthy();
  });

  test('HistoryScreen: filter grade dan render 200+ item tanpa crash', async () => {
    const items = Array.from({ length: 200 }, (_, i) => ({
      id: `item-${i}`,
      productName: `Minuman sangat panjang sekali nomor ${i} untuk uji ellipsis dua baris`,
      timestamp: new Date(Date.now() - i * 1000).toISOString(),
      servingSize: 100,
      sugar: i % 2 === 0 ? 0.2 : 15,
      sodium: 10,
      fat: 0,
      sugarLevel: i % 2 === 0 ? 'A' : 'D',
      sodiumLevel: 'B',
      fatLevel: 'A',
      overallGrade: i % 2 === 0 ? 'B' : 'D',
      score: i % 2 === 0 ? 85 : 20,
    }));

    await render(<HistoryScreen history={items} onHistoryUpdated={jest.fn()} />);
    expect(screen.getByText('200 produk · Total per kemasan')).toBeTruthy();
    await fireEvent.press(screen.getByText('Grade D'));
    expect(screen.getByText('100 produk · Total per kemasan')).toBeTruthy();
  });

  test('HistoryScreen: mengelompokkan per hari dengan total berbeda per tanggal dan tetap memakai total hari saat difilter', async () => {
    const now = new Date();
    const todayTs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 10, 0, 0).toISOString();
    const yesterdayTs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 0, 0).toISOString();

    const items = [
      {
        id: 'h-today-1',
        productName: 'Minuman Hari Ini C',
        timestamp: todayTs,
        servingSize: 240,
        packageSize: 360,
        totalPackageSugar: 33,
        sugar: 9.2,
        sodium: 25,
        fat: 0,
        sugarLevel: 'C',
        sodiumLevel: 'B',
        fatLevel: 'A',
        overallGrade: 'C',
        score: 59,
      },
      {
        id: 'h-today-2',
        productName: 'Minuman Hari Ini A',
        timestamp: todayTs,
        servingSize: 250,
        packageSize: 250,
        totalPackageSugar: 0,
        sugar: 0,
        sodium: 1,
        fat: 0,
        sugarLevel: 'A',
        sodiumLevel: 'A',
        fatLevel: 'A',
        overallGrade: 'A',
        score: 100,
      },
      {
        id: 'h-yesterday-1',
        productName: 'Minuman Kemarin B',
        timestamp: yesterdayTs,
        servingSize: 200,
        packageSize: 200,
        totalPackageSugar: 8,
        sugar: 4,
        sodium: 10,
        fat: 0,
        sugarLevel: 'B',
        sodiumLevel: 'B',
        fatLevel: 'A',
        overallGrade: 'B',
        score: 82,
      },
    ];

    await render(<HistoryScreen history={items} dailyLimit={50} onHistoryUpdated={jest.fn()} />);
    expect(screen.getByText('Hari ini · 2 produk')).toBeTruthy();
    expect(screen.getByText('33,0 / 50 g · 66%')).toBeTruthy();
    expect(screen.getByText('Kemarin · 1 produk')).toBeTruthy();
    expect(screen.getByText('8,0 / 50 g · 16%')).toBeTruthy();

    // Filter Grade C: section Kemarin hilang, section Hari ini tetap menampilkan total semua item hari ini (33,0 g)
    await fireEvent.press(screen.getByText('Grade C'));
    expect(screen.queryByText('Kemarin · 1 produk')).toBeNull();
    expect(screen.getByText('33,0 / 50 g · 66%')).toBeTruthy();
  });

  test('App: landing membuka scanner tamu dan tema tetap dapat diganti', async () => {
    const errSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await AsyncStorage.setItem(
      '@nutrisip_user_profile',
      JSON.stringify({ name: 'Budi Pratama', age: 25, gender: 'Laki-laki', healthFocus: 'umum', dailySugarLimit: 50, isConfigured: true })
    );

    await render(<App />);
    await waitFor(() => expect(screen.getByText(/Kenali isi minuman/)).toBeTruthy());
    expect(screen.queryByText('Pindai label gizi')).toBeNull();
    expect(screen.getByLabelText('Mulai sekarang tanpa akun')).toBeTruthy();
    expect(screen.getByText('Lihat alur NutriSip')).toBeTruthy();
    expect(screen.getByLabelText('Ilustrasi botol minuman dalam bingkai pemindaian')).toBeTruthy();
    expect(screen.getByText(/Ilustrasi proses\. Pembacaan OCR bisa keliru/)).toBeTruthy();
    expect(screen.getAllByText('COBA TANPA AKUN')).toHaveLength(1);

    await fireEvent.press(screen.getByLabelText('Tampilkan panel 2 dari 3'));
    expect(screen.getByLabelText('Ilustrasi tabel gizi yang sedang dipindai')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Tampilkan panel 3 dari 3'));
    expect(screen.getByLabelText('Ilustrasi informasi gizi minuman dengan grade A')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Mulai sekarang tanpa akun'));
    await waitFor(() => expect(screen.getByText('Pindai label gizi')).toBeTruthy());
    expect(screen.queryByLabelText('Masuk atau daftar akun')).toBeNull();
    expect(screen.getAllByRole('tab').map(tab => tab.props.accessibilityLabel)).toEqual([
      'Beranda',
      'Pindai minuman',
      'Riwayat',
      'Profil',
    ]);
    expect(screen.getAllByLabelText('Riwayat')).toHaveLength(1);
    expect(screen.queryByLabelText('Pengaturan profil')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Aktifkan mode gelap'));
    await fireEvent.press(screen.getByLabelText('NutriSip'));
    await waitFor(() => expect(screen.getByText(/Kenali isi minuman/)).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Mulai sekarang tanpa akun'));
    await waitFor(() => expect(screen.getByText('Pindai label gizi')).toBeTruthy());
    expect(errSpy).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });

  test('App: pull-to-refresh di landing memuat ulang app', async () => {
    const reloadApp = Expo.reloadAppAsync;
    reloadApp.mockClear();

    await render(<App />);
    await waitFor(() =>
      expect(screen.getByLabelText('Mulai sekarang tanpa akun')).toBeTruthy()
    );

    const refreshControl = screen.getByTestId('landing-page-scroll-view').props.refreshControl;
    await act(async () => refreshControl.props.onRefresh());

    expect(reloadApp).toHaveBeenCalledTimes(1);
    expect(reloadApp).toHaveBeenCalledWith('Landing page pull-to-refresh');
  });

  test('App: halaman awal menawarkan login dan kembali dari form masuk', async () => {
    const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
    const originalKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-test-key';

    try {
      await render(<App />);

      await waitFor(() => {
        expect(screen.getByText(/Kenali isi minuman/)).toBeTruthy();
      });
      expect(screen.getByText('Lihat alur NutriSip')).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('Tampilkan panel 2 dari 3'));
      expect(screen.getByTestId('landing-carousel-image-read')).toBeTruthy();
      expect(screen.getByText('2 / 3')).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('Sudah punya akun? Masuk'));
      expect(screen.getByPlaceholderText('nama@email.com')).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('Kembali ke halaman sebelumnya'));
      expect(screen.getByText(/Kenali isi minuman/)).toBeTruthy();
      await fireEvent.press(screen.getByLabelText('Daftar akun NutriSip'));
      expect(screen.getByPlaceholderText('Contoh: Ahmad Zaenasy')).toBeTruthy();
    } finally {
      process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = originalKey;
    }
  });

  test('App: riwayat akun tamu menampilkan scan asli tanpa data dummy', async () => {
    await AsyncStorage.setItem(
      '@nutrisip_scan_history',
      JSON.stringify([
        {
          id: 'drink-scan-real-1',
          productName: 'Teh Hasil Scan',
          timestamp: new Date().toISOString(),
          servingSize: 250,
          packageSize: 250,
          totalPackageSugar: 10,
          sugar: 4,
          sodium: 10,
          fat: 0,
          sugarLevel: 'B',
          sodiumLevel: 'B',
          fatLevel: 'A',
          overallGrade: 'B',
          score: 80,
        },
      ])
    );

    await render(<App />);
    await waitFor(() => expect(screen.getByLabelText('Mulai sekarang tanpa akun')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Mulai sekarang tanpa akun'));
    await fireEvent.press(screen.getByText('Riwayat'));

    await waitFor(() => expect(screen.getByText('Teh Hasil Scan')).toBeTruthy());
    expect(screen.queryByText('Teh Melati Kemasan Botol (Rendah Gula)')).toBeNull();
  });
});
