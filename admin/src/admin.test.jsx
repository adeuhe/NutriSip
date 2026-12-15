import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { DEFAULT_NUTRI_CONFIG } from '@shared/services/nutritionCalculator';
import ThresholdsPage from './components/ThresholdsPage';
import ScoreColorsPage from './components/ScoreColorsPage';
import BeveragesPage from './components/BeveragesPage';

describe('NutriSip Admin Panel', () => {
  test('ThresholdsPage menampilkan penggaris 3 nutrisi, simulator kasus uji (Grade C, skor 59, 360 ml, 33 g), dan 4/4 uji emas lulus', () => {
    const onChangeDraft = vi.fn();
    render(
      <ThresholdsPage
        draftConfig={structuredClone(DEFAULT_NUTRI_CONFIG)}
        onChangeDraft={onChangeDraft}
        onSaveDraft={vi.fn()}
        onOpenPublish={vi.fn()}
        saving={false}
        userRole="admin"
      />
    );

    expect(screen.getByLabelText('Penggaris level Gula')).toBeInTheDocument();
    expect(screen.getByLabelText('Penggaris level Natrium')).toBeInTheDocument();
    expect(screen.getByLabelText('Penggaris level Lemak total')).toBeInTheDocument();
    expect(screen.getByText(/Grade C · Skor 59 \/ 100/)).toBeInTheDocument();
    expect(screen.getAllByText(/360 ml/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/33 g/).length).toBeGreaterThan(0);
    expect(screen.getByText('4/4 lulus')).toBeInTheDocument();
  });

  test('ScoreColorsPage menampilkan error bila kontras warna di bawah 4.5:1', () => {
    const bad = structuredClone(DEFAULT_NUTRI_CONFIG);
    bad.colors.A = { ...bad.colors.A, bg: '#FFFFFF', text: '#EEEEEE' };

    render(
      <ScoreColorsPage
        draftConfig={bad}
        onChangeDraft={vi.fn()}
        onSaveDraft={vi.fn()}
        onOpenPublish={vi.fn()}
        saving={false}
        userRole="admin"
      />
    );

    expect(screen.getByText(/Validasi skor & warna gagal/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publikasikan' })).toBeDisabled();
  });

  test('BeveragesPage menampilkan produk, chip grade dari draft, dan mendeteksi duplikat', () => {
    const items = [
      {
        id: 'ds-1',
        name: 'Teh Melati Botol',
        aliases: ['teh melati'],
        category: 'Teh Kemasan',
        sugar_per100: 9.2,
        sodium_per100: 25,
        fat_per100: 0,
        serving_size_ml: 240,
        servings_per_container: 1.5,
        package_size_ml: 360,
        status: 'published',
      },
    ];

    render(
      <BeveragesPage
        beverages={items}
        draftConfig={structuredClone(DEFAULT_NUTRI_CONFIG)}
        onSaveBeverage={vi.fn()}
        onDeleteBeverage={vi.fn()}
        userRole="admin"
      />
    );

    expect(screen.getByText('Teh Melati Botol')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Tambah produk'));
    fireEvent.change(screen.getByLabelText('Nama produk'), { target: { value: 'teh melati botol!' } });
    expect(screen.getByText(/Peringatan duplikat/i)).toBeInTheDocument();
  });
});
