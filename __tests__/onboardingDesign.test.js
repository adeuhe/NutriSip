import React from 'react';
import { StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import OnboardingScreen from '../src/screens/OnboardingScreen';
import SectionCard from '../src/components/SectionCard';
import { ThemeProvider } from '../src/theme/ThemeContext';
import { PALETTE, RADIUS, SPACE, HAIRLINE, TYPE } from '../src/theme';
import HomeScreen from '../src/screens/HomeScreen';
import ProfileScreen from '../src/screens/ProfileScreen';

describe('OnboardingScreen — Keselarasan Desain Dashboard & Regresi', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  test('(a) merender tiga SectionCard dengan judul Data diri, Kondisi pantauan, dan Target harian', async () => {
    await render(
      <ThemeProvider initialDarkMode={false}>
        <OnboardingScreen onComplete={jest.fn()} />
      </ThemeProvider>
    );

    expect(screen.getByTestId('onboarding-card-personal')).toBeTruthy();
    expect(screen.getByTestId('onboarding-card-focus')).toBeTruthy();
    expect(screen.getByTestId('onboarding-card-targets')).toBeTruthy();
    expect(screen.getByText('Data diri')).toBeTruthy();
    expect(screen.getByText('Kondisi pantauan')).toBeTruthy();
    expect(screen.getByText('Target harian')).toBeTruthy();
    expect(screen.getByText('NutriSip')).toBeTruthy();
  });

  test('(b) SectionCard memakai token gaya kartu yang sama dengan dashboard', async () => {
    await render(
      <ThemeProvider initialDarkMode={false}>
        <SectionCard title="Kartu Uji" testID="test-section-card">
          <></>
        </SectionCard>
      </ThemeProvider>
    );

    const card = screen.getByTestId('test-section-card');
    const flat = StyleSheet.flatten(card.props.style);
    expect(flat.borderRadius).toBe(RADIUS.card);
    expect(flat.borderWidth).toBe(HAIRLINE);
    expect(flat.padding).toBe(SPACE.lg);
    expect(flat.marginBottom).toBe(SPACE.md);
    // AnimatedInterpolation di web/RN mengekspose outputRange [light, dark]
    expect(flat.backgroundColor).toBeDefined();
  });

  test('(c) semua perilaku lama tetap: default, pilihan gender/fokus, validasi, submit, dan lewati', async () => {
    const onComplete = jest.fn();
    await render(
      <ThemeProvider initialDarkMode={false}>
        <OnboardingScreen onComplete={onComplete} />
      </ThemeProvider>
    );

    // Nilai default
    expect(screen.getByDisplayValue('50')).toBeTruthy();
    expect(screen.getByDisplayValue('2000')).toBeTruthy();

    // Ubah gender & fokus
    await fireEvent.press(screen.getByText('Perempuan'));
    await fireEvent.press(screen.getByText('Diabetes atau batasi gula'));

    // Validasi error saat nama kosong
    await fireEvent.press(screen.getByLabelText('Simpan profil'));
    expect(screen.getByText('Masukkan nama Anda untuk melanjutkan.')).toBeTruthy();
    expect(onComplete).not.toHaveBeenCalled();

    // Isi nama valid & submit
    await fireEvent.changeText(screen.getByLabelText('Nama panggilan'), 'Sari');
    await fireEvent.press(screen.getByLabelText('Simpan profil'));

    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(onComplete.mock.calls[0][0]).toMatchObject({
      name: 'Sari',
      age: 21,
      gender: 'Perempuan',
      healthFocus: 'diabetes',
      dailySugarLimit: 50,
      dailySodiumLimit: 2000,
      isConfigured: true,
    });
  });

  test('(c2) tombol Lewati dengan setelan bawaan tetap berfungsi', async () => {
    const onComplete = jest.fn();
    await render(
      <ThemeProvider initialDarkMode={false}>
        <OnboardingScreen onComplete={onComplete} />
      </ThemeProvider>
    );

    await fireEvent.press(screen.getByLabelText('Lewati pengaturan awal'));
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    expect(onComplete.mock.calls[0][0]).toMatchObject({
      name: 'Pengguna',
      age: 21,
      gender: 'Laki-laki',
      healthFocus: 'umum',
      dailySugarLimit: 50,
      dailySodiumLimit: 2000,
    });
  });

  test('(d & e) seluruh label aksesibilitas lama ada dan render mulus di tema terang & gelap', async () => {
    const { rerender } = await render(
      <ThemeProvider initialDarkMode={false}>
        <OnboardingScreen isDarkMode={false} onComplete={jest.fn()} />
      </ThemeProvider>
    );

    expect(screen.getByLabelText('Nama panggilan')).toBeTruthy();
    expect(screen.getByLabelText('Usia dalam tahun')).toBeTruthy();
    expect(screen.getByLabelText('Target batas gula harian dalam gram')).toBeTruthy();
    expect(screen.getByLabelText('Target batas natrium harian dalam miligram')).toBeTruthy();
    expect(screen.getByLabelText('Simpan profil')).toBeTruthy();
    expect(screen.getByLabelText('Lewati pengaturan awal')).toBeTruthy();

    await rerender(
      <ThemeProvider initialDarkMode>
        <OnboardingScreen isDarkMode onComplete={jest.fn()} />
      </ThemeProvider>
    );
    expect(screen.getByText('Atur profil kesehatan')).toBeTruthy();
    expect(PALETTE.dark.surface).toBe('#17201B');
  });

  test('(f) perbandingan nilai gaya kartu Onboarding vs HomeScreen vs ProfileScreen identik', async () => {
    const onb = await render(
      <ThemeProvider initialDarkMode={false}>
        <OnboardingScreen onComplete={jest.fn()} />
      </ThemeProvider>
    );
    const onbCard = StyleSheet.flatten(onb.getByTestId('onboarding-card-personal').props.style);
    const onbTitle = StyleSheet.flatten(onb.getByText('Data diri').props.style);

    const home = await render(
      <ThemeProvider initialDarkMode={false}>
        <HomeScreen userProfile={{ name: 'Budi', dailySugarLimit: 50 }} scanHistory={[]} />
      </ThemeProvider>
    );
    const homeTitle = StyleSheet.flatten(home.getByText('Tentang Nutri-Grade & MBDK').props.style);

    const prof = await render(
      <ThemeProvider initialDarkMode={false}>
        <ProfileScreen userProfile={{ name: 'Budi', age: 21, isConfigured: true }} scanHistory={[]} />
      </ThemeProvider>
    );
    const profTitle = StyleSheet.flatten(prof.getByText('Data diri').props.style);

    expect(onbCard.borderRadius).toBe(RADIUS.card);
    expect(onbCard.borderWidth).toBe(HAIRLINE);
    expect(onbCard.padding).toBe(SPACE.lg);
    expect(onbCard.marginBottom).toBe(SPACE.md);
    expect(onbTitle.fontSize).toBe(TYPE.subSemi.fontSize);
    expect(onbTitle.fontWeight).toBe(TYPE.subSemi.fontWeight);
    expect(homeTitle.fontSize).toBe(TYPE.subSemi.fontSize);
    expect(profTitle.fontSize).toBe(TYPE.subSemi.fontSize);
  });
});
