import React from 'react';
import { Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import ScannerScreen from '../src/screens/ScannerScreen';
import { ConfirmDialog } from '../src/components/FeedbackUI';
import * as visionOcr from '../src/services/visionOcr';
import * as datasetMatcher from '../src/services/datasetMatcher';
import App from '../App';

describe('ScannerScreen - Dialog Gagal Baca & Pilihan Manual / Beranda', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.spyOn(ImagePicker, 'launchImageLibraryAsync').mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file://dummy-green.png', base64: 'AAAA', mimeType: 'image/png' }],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function pickImageAndAnalyze(onNavigateToHome = jest.fn()) {
    await render(
      <ScannerScreen
        userProfile={{ healthFocus: 'umum', dailySugarLimit: 50 }}
        onNavigateToHome={onNavigateToHome}
      />
    );
    await fireEvent.press(screen.getByLabelText('Pilih dari galeri'));
    await waitFor(() => expect(screen.getByLabelText('Analisis label foto')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Analisis label foto'));
  }

  test('1. Tabel tidak terdeteksi (NO_TABLE) -> dialog muncul, VerificationModal tidak terbuka, dataset tidak dipanggil', async () => {
    const matchSpy = jest.spyOn(datasetMatcher, 'findBestDatasetMatch');
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockResolvedValue({
      analysisStatus: 'NO_TABLE',
      productName: null,
      fields: { servingSize: null, servingsPerContainer: null, sugar: null, sodium: null, fat: null },
      rejectedFields: ['servingSize', 'sugar', 'sodium', 'fat'],
      transcription: [],
    });

    await pickImageAndAnalyze();
    await waitFor(() => expect(screen.getByText('Aplikasi tidak dapat membaca')).toBeTruthy());
    expect(screen.getByText(/Tabel nilai gizi pada foto ini tidak terbaca/)).toBeTruthy();
    expect(screen.getByText('Ya, tulis manual')).toBeTruthy();
    expect(screen.getByText('Tidak')).toBeTruthy();
    expect(screen.queryByText('Periksa nilai gizi')).toBeNull();
    expect(matchSpy).not.toHaveBeenCalled();
  });

  test('2. Tekan "Ya, tulis manual" -> dialog tertutup, VerificationModal terbuka kosong & Hitung grade nonaktif', async () => {
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockResolvedValue({
      analysisStatus: 'NO_TABLE',
      productName: null,
      fields: { servingSize: null, servingsPerContainer: null, sugar: null, sodium: null, fat: null },
      rejectedFields: [],
      transcription: [],
    });

    await pickImageAndAnalyze();
    await waitFor(() => expect(screen.getByText('Ya, tulis manual')).toBeTruthy());
    await fireEvent.press(screen.getByText('Ya, tulis manual'));

    await waitFor(() => expect(screen.getByText('Periksa nilai gizi')).toBeTruthy());
    expect(screen.queryByText('Aplikasi tidak dapat membaca')).toBeNull();
    expect(screen.getByLabelText('Nama minuman').props.value).toBe('');
    expect(screen.getByLabelText('Kadar gula dalam gram').props.value).toBe('');
    expect(screen.getByLabelText('Hitung grade').props.accessibilityState).toEqual({ disabled: true });
  });

  test('3. Tekan "Tidak" -> dialog tertutup, onNavigateToHome dipanggil 1x, foto ter-reset, tidak ada modal', async () => {
    const onHome = jest.fn();
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockResolvedValue({
      analysisStatus: 'NO_TABLE',
      productName: null,
      fields: { servingSize: null, servingsPerContainer: null, sugar: null, sodium: null, fat: null },
      rejectedFields: [],
      transcription: [],
    });

    await pickImageAndAnalyze(onHome);
    await waitFor(() => expect(screen.getByText('Tidak')).toBeTruthy());
    await fireEvent.press(screen.getByText('Tidak'));

    expect(onHome).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Aplikasi tidak dapat membaca')).toBeNull();
    expect(screen.queryByText('Periksa nilai gizi')).toBeNull();
    expect(screen.getByLabelText('Isi angka manual')).toBeTruthy();
  });

  test('4. Error OCR (timeout / HTTP 500) -> dialog muncul dengan detail error', async () => {
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockRejectedValue(
      new Error('Koneksi ke layanan OCR melebihi batas waktu (timeout).')
    );

    await pickImageAndAnalyze();
    await waitFor(() => expect(screen.getByText('Aplikasi tidak dapat membaca')).toBeTruthy());
    expect(screen.getByText(/Detail: Koneksi ke layanan OCR melebihi batas waktu/)).toBeTruthy();
  });

  test('5. API_KEY_MISSING -> dialog versi kunci OCR muncul; Ya membuka manual, Tidak ke beranda', async () => {
    const err = new Error('API_KEY_MISSING');
    err.code = 'API_KEY_MISSING';
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockRejectedValue(err);

    const onHome = jest.fn();
    await pickImageAndAnalyze(onHome);
    await waitFor(() => expect(screen.getByText(/Kunci OCR belum diatur/)).toBeTruthy());
    await fireEvent.press(screen.getByText('Tidak'));
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  test('6. Sentuh latar belakang / onRequestClose pada dialog non-dismissible -> dialog tetap tampil', async () => {
    const onCancel = jest.fn();
    await render(
      <ConfirmDialog
        visible
        title="Aplikasi tidak dapat membaca"
        message="Pesan"
        confirmLabel="Ya, tulis manual"
        cancelLabel="Tidak"
        dismissible={false}
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />
    );
    screen.root.props.onRequestClose();
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByText('Aplikasi tidak dapat membaca')).toBeTruthy();
  });

  test('7. Tekan "Batal" saat membaca -> tidak ada dialog dan tidak ada navigasi', async () => {
    let rejectPromise;
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockImplementation(
      () => new Promise((_, reject) => { rejectPromise = reject; })
    );
    const onHome = jest.fn();

    await render(
      <ScannerScreen
        userProfile={{ healthFocus: 'umum', dailySugarLimit: 50 }}
        onNavigateToHome={onHome}
      />
    );
    await fireEvent.press(screen.getByLabelText('Pilih dari galeri'));
    await waitFor(() => expect(screen.getByLabelText('Analisis label foto')).toBeTruthy());
    fireEvent.press(screen.getByLabelText('Analisis label foto'));

    await waitFor(() => expect(screen.getByLabelText('Batalkan analisis')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Batalkan analisis'));

    if (rejectPromise) rejectPromise(new Error('timeout'));
    expect(screen.queryByText('Aplikasi tidak dapat membaca')).toBeNull();
    expect(onHome).not.toHaveBeenCalled();
  });

  test('8. Regresi: ConfirmDialog default (dismissible=true) tetap bisa ditutup lewat onRequestClose', async () => {
    const onCancel = jest.fn();
    await render(
      <ConfirmDialog
        visible
        title="Hapus semua riwayat?"
        message="Yakin?"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />
    );
    screen.root.props.onRequestClose();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('9. OCR lengkap menampilkan konfirmasi read-only sebelum grade dihitung', async () => {
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockResolvedValue({
      analysisStatus: 'COMPLETE',
      productName: 'Teh Manis',
      fields: { servingSize: 250, servingsPerContainer: 1, sugar: 10, sodium: 20, fat: 0 },
      packageSize: 250,
      fieldDetails: {},
      autoCalculate: false,
      needsMissingQuestion: false,
    });

    await pickImageAndAnalyze();
    await waitFor(() => expect(screen.getByLabelText('Ya, hitung grade')).toBeTruthy());
    expect(screen.getByText('Langkah 2 dari 3 · Verifikasi angka')).toBeTruthy();
    expect(screen.getByText(/sudah sesuai dengan angka yang tertulis di kemasan/)).toBeTruthy();
    expect(screen.getByText('OCR bisa keliru membaca teks. Periksa kembali label kemasan.')).toBeTruthy();
    expect(screen.queryByText('Periksa nilai gizi')).toBeNull();
    expect(screen.queryByLabelText('Koreksi angka')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Ya, hitung grade'));
    await waitFor(() => expect(screen.getByText(/Skor/)).toBeTruthy());
    expect(screen.getByText('Hasil OCR telah dikonfirmasi')).toBeTruthy();
    expect(screen.getByText('Langkah 3 dari 3 · Hasil Nutri-Grade')).toBeTruthy();
  });

  test('10. OCR dengan nilai gizi yang hilang meminta foto ulang, bukan membuka verifikasi manual', async () => {
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockResolvedValue({
      analysisStatus: 'INCOMPLETE',
      productName: 'Teh Manis',
      fields: { servingSize: 250, servingsPerContainer: null, sugar: 10, sodium: null, fat: 0 },
      packageSize: null,
      fieldDetails: {},
      autoCalculate: false,
      needsMissingQuestion: false,
    });

    await pickImageAndAnalyze();
    await waitFor(() => expect(screen.getByText('Data gizi belum terbaca lengkap')).toBeTruthy());
    expect(screen.queryByText('Periksa nilai gizi')).toBeNull();
    expect(screen.getByLabelText('Foto ulang')).toBeTruthy();
  });

  test('11. Volume kemasan yang tidak terbaca tidak menghalangi konfirmasi OCR', async () => {
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockResolvedValue({
      analysisStatus: 'COMPLETE',
      productName: 'Teh Manis',
      fields: { servingSize: 250, servingsPerContainer: null, sugar: 10, sodium: 20, fat: 0 },
      packageSize: null,
      fieldDetails: {},
      autoCalculate: false,
      needsMissingQuestion: true,
      missingQuestionType: 'package_volume',
    });

    await pickImageAndAnalyze();
    await waitFor(() => expect(screen.getByLabelText('Ya, hitung grade')).toBeTruthy());
    expect(screen.queryByText('Periksa nilai gizi')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Ya, hitung grade'));
    await waitFor(() => expect(screen.getByText(/Skor/)).toBeTruthy());
  });

  test('12. OCR yang tidak sesuai meminta foto ulang tanpa editor manual', async () => {
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockResolvedValue({
      analysisStatus: 'COMPLETE',
      productName: 'Teh Manis',
      fields: { servingSize: 250, servingsPerContainer: 1, sugar: 10, sodium: 20, fat: 0 },
      packageSize: 250,
      fieldDetails: {},
      autoCalculate: false,
      needsMissingQuestion: false,
    });

    await pickImageAndAnalyze();
    await waitFor(() => expect(screen.getByLabelText('Tidak, foto ulang')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Tidak, foto ulang'));

    await waitFor(() => expect(screen.getByLabelText('Isi angka manual')).toBeTruthy());
    expect(screen.queryByText('Periksa nilai gizi')).toBeNull();
  });

  test('13. App.js: menekan Tidak pada dialog gagal baca memindahkan activeTab ke home', async () => {
    await AsyncStorage.setItem(
      '@nutrisip_user_profile',
      JSON.stringify({ name: 'Budi', age: 25, healthFocus: 'umum', dailySugarLimit: 50, isConfigured: true })
    );
    jest.spyOn(visionOcr, 'extractNutritionFromImage').mockResolvedValue({
      analysisStatus: 'NO_TABLE',
      productName: null,
      fields: { servingSize: null, servingsPerContainer: null, sugar: null, sodium: null, fat: null },
      rejectedFields: [],
      transcription: [],
    });

    await render(<App />);
    await fireEvent.press(screen.getByLabelText('Mulai sekarang tanpa akun'));
    await waitFor(() => expect(screen.getByLabelText('Pilih dari galeri')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Pilih dari galeri'));
    await waitFor(() => expect(screen.getByLabelText('Analisis label foto')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Analisis label foto'));

    await waitFor(() => expect(screen.getByText('Tidak')).toBeTruthy());
    await fireEvent.press(screen.getByText('Tidak'));

    await waitFor(() => expect(screen.getByText('Halo, Budi')).toBeTruthy());
  });
});
