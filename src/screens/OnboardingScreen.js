import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { storageService } from '../services/storage';
import { useTheme } from '../theme/ThemeContext';
import { TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

const HEALTH_OPTIONS = [
  {
    id: 'umum',
    title: 'Pola sehat seimbang',
    desc: 'Panduan umum untuk memantau asupan gula, natrium, dan lemak harian.',
  },
  {
    id: 'diabetes',
    title: 'Diabetes atau batasi gula',
    desc: 'Menampilkan peringatan tegas saat kadar gula minuman berada di level C atau D.',
  },
  {
    id: 'hipertensi',
    title: 'Hipertensi atau batasi natrium',
    desc: 'Memantau natrium (garam) tinggi pada minuman isotonik dan kemasan.',
  },
  {
    id: 'lemak',
    title: 'Rendah lemak dan kolesterol',
    desc: 'Memberi tanda pada minuman tinggi lemak total seperti susu penuh dan krimer.',
  },
];

export default function OnboardingScreen({ isDarkMode = false, onComplete }) {
  const { colors: t } = useTheme(isDarkMode);
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Laki-laki');
  const [selectedFocus, setSelectedFocus] = useState('umum');
  const [dailySugarLimit, setDailySugarLimit] = useState('50');
  const [dailySodiumLimit, setDailySodiumLimit] = useState('2000');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const validateFields = () => {
    const next = {};
    const trimmedName = name.trim();
    if (!trimmedName) {
      next.name = 'Masukkan nama Anda untuk melanjutkan.';
    } else if (trimmedName.length > 100) {
      next.name = 'Nama maksimal 100 karakter.';
    }

    if (age.trim().length > 0) {
      if (!/^\d+$/.test(age.trim())) {
        next.age = 'Usia harus berupa angka bulat (1–120).';
      } else {
        const parsedAge = parseInt(age.trim(), 10);
        if (parsedAge < 1 || parsedAge > 120) {
          next.age = 'Usia harus antara 1 sampai 120 tahun.';
        }
      }
    }

    const sugarRaw = dailySugarLimit.trim();
    if (!sugarRaw || !/^\d+$/.test(sugarRaw)) {
      next.dailySugarLimit = 'Batas gula harian harus berupa angka (5–200 g).';
    } else {
      const parsedLimit = parseInt(sugarRaw, 10);
      if (parsedLimit < 5 || parsedLimit > 200) {
        next.dailySugarLimit = 'Batas gula harian harus antara 5 sampai 200 g.';
      }
    }

    const sodiumRaw = dailySodiumLimit.trim();
    if (!sodiumRaw || !/^\d+$/.test(sodiumRaw)) {
      next.dailySodiumLimit = 'Batas natrium harian harus berupa angka (200–5000 mg).';
    } else {
      const parsedSodium = parseInt(sodiumRaw, 10);
      if (parsedSodium < 200 || parsedSodium > 5000) {
        next.dailySodiumLimit = 'Batas natrium harian harus antara 200 sampai 5000 mg.';
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (loading) return;
    if (!validateFields()) return;

    setLoading(true);
    const profile = {
      name: name.trim(),
      age: age.trim() ? parseInt(age.trim(), 10) : 21,
      gender,
      healthFocus: selectedFocus,
      dailySugarLimit: parseInt(dailySugarLimit.trim(), 10),
      dailySodiumLimit: parseInt(dailySodiumLimit.trim(), 10),
      createdAt: new Date().toISOString(),
      isConfigured: true,
    };

    const success = await storageService.saveUserProfile(profile);
    setLoading(false);

    if (success) {
      onComplete(profile);
    } else {
      setErrors({ form: 'Gagal menyimpan profil ke penyimpanan perangkat. Coba lagi.' });
    }
  };

  const handleSkipOptional = async () => {
    if (loading) return;
    setLoading(true);
    const profile = {
      name: name.trim() || 'Pengguna',
      age: 21,
      gender,
      healthFocus: selectedFocus,
      dailySugarLimit: 50,
      createdAt: new Date().toISOString(),
      isConfigured: true,
    };
    const success = await storageService.saveUserProfile(profile);
    setLoading(false);
    if (success) onComplete(profile);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: t.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={[TYPE.h1, { color: t.text, marginBottom: SPACE.xs }]}>
            Atur profil kesehatan
          </Text>
          <Text style={[TYPE.sub, { color: t.muted, marginBottom: SPACE.xl }]}>
            Data ini hanya disimpan di perangkat Anda untuk menyesuaikan peringatan kadar gula, natrium, dan lemak minuman.
          </Text>

          {/* Nama */}
          <View style={styles.fieldGroup}>
            <Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.xs }]}>
              Nama panggilan
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: t.text,
                  backgroundColor: t.surface,
                  borderColor: errors.name ? t.danger : t.border,
                },
              ]}
              placeholder="Contoh: Budi"
              placeholderTextColor={t.muted}
              value={name}
              onChangeText={val => {
                setName(val);
                if (errors.name) setErrors(prev => ({ ...prev, name: null }));
              }}
              onBlur={validateFields}
              returnKeyType="next"
              accessibilityLabel="Nama panggilan"
            />
            {errors.name ? (
              <Text style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}>
                {errors.name}
              </Text>
            ) : null}
          </View>

          {/* Usia (Opsional) */}
          <View style={styles.fieldGroup}>
            <Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.xs }]}>
              Usia (opsional)
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: t.text,
                  backgroundColor: t.surface,
                  borderColor: errors.age ? t.danger : t.border,
                },
              ]}
              placeholder="21"
              placeholderTextColor={t.muted}
              keyboardType="numeric"
              value={age}
              onChangeText={val => {
                setAge(val);
                if (errors.age) setErrors(prev => ({ ...prev, age: null }));
              }}
              onBlur={validateFields}
              maxLength={3}
              returnKeyType="next"
              accessibilityLabel="Usia dalam tahun"
            />
            {errors.age ? (
              <Text style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}>
                {errors.age}
              </Text>
            ) : null}
          </View>

          {/* Jenis Kelamin */}
          <View style={styles.fieldGroup}>
            <Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.xs }]}>
              Jenis kelamin (opsional)
            </Text>
            <View style={styles.rowGap}>
              {['Laki-laki', 'Perempuan'].map(g => {
                const active = gender === g;
                return (
                  <TouchableOpacity
                    key={g}
                    style={[
                      styles.segmentBtn,
                      {
                        borderColor: active ? t.brand : t.border,
                        backgroundColor: active ? t.brand : t.surface,
                      },
                    ]}
                    onPress={() => setGender(g)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[
                        TYPE.subMedium,
                        { color: active ? t.onBrand : t.text },
                      ]}
                    >
                      {g}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Fokus Kesehatan */}
          <View style={styles.fieldGroup}>
            <Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.xs }]}>
              Kondisi pantauan
            </Text>
            <View style={[styles.radioList, { borderTopColor: t.border }]}>
              {HEALTH_OPTIONS.map(opt => {
                const selected = selectedFocus === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.radioRow, { borderBottomColor: t.border }]}
                    onPress={() => setSelectedFocus(opt.id)}
                    activeOpacity={0.7}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${opt.title}. ${opt.desc}`}
                  >
                    <View
                      style={[
                        styles.radioOuter,
                        { borderColor: selected ? t.brand : t.muted },
                      ]}
                    >
                      {selected ? (
                        <View style={[styles.radioInner, { backgroundColor: t.brand }]} />
                      ) : null}
                    </View>
                    <View style={styles.flex}>
                      <Text style={[TYPE.subMedium, { color: t.text }]}>{opt.title}</Text>
                      <Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
                        {opt.desc}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Batas Gula Harian */}
          <View style={styles.fieldGroup}>
            <Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.xs }]}>
              Target batas gula harian (g)
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: t.text,
                  backgroundColor: t.surface,
                  borderColor: errors.dailySugarLimit ? t.danger : t.border,
                },
              ]}
              placeholder="50"
              placeholderTextColor={t.muted}
              keyboardType="numeric"
              value={dailySugarLimit}
              onChangeText={val => {
                setDailySugarLimit(val);
                if (errors.dailySugarLimit) setErrors(prev => ({ ...prev, dailySugarLimit: null }));
              }}
              onBlur={validateFields}
              returnKeyType="done"
              accessibilityLabel="Target batas gula harian dalam gram"
            />
            <Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.xs }]}>
              Kemenkes RI menganjurkan batas maksimal 50 g gula per hari.
            </Text>
            {errors.dailySugarLimit ? (
              <Text style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}>
                {errors.dailySugarLimit}
              </Text>
            ) : null}
          </View>

          {/* Batas Natrium Harian */}
          <View style={styles.fieldGroup}>
            <Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.xs }]}>
              Target batas natrium harian (mg)
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: t.text,
                  backgroundColor: t.surface,
                  borderColor: errors.dailySodiumLimit ? t.danger : t.border,
                },
              ]}
              placeholder="2000"
              placeholderTextColor={t.muted}
              keyboardType="numeric"
              value={dailySodiumLimit}
              onChangeText={val => {
                setDailySodiumLimit(val);
                if (errors.dailySodiumLimit) setErrors(prev => ({ ...prev, dailySodiumLimit: null }));
              }}
              onBlur={validateFields}
              returnKeyType="done"
              accessibilityLabel="Target batas natrium harian dalam miligram"
            />
            <Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.xs }]}>
              Kemenkes RI menganjurkan batas maksimal 2000 mg natrium per hari.
            </Text>
            {errors.dailySodiumLimit ? (
              <Text style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}>
                {errors.dailySodiumLimit}
              </Text>
            ) : null}
          </View>

          {errors.form ? (
            <Text style={[TYPE.sub, { color: t.danger, marginBottom: SPACE.md }]}>
              {errors.form}
            </Text>
          ) : null}

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: t.brand, opacity: loading ? 0.6 : 1 }]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Simpan profil"
          >
            <Text style={[TYPE.bodyMedium, { color: t.onBrand, fontWeight: '600' }]}>
              {loading ? 'Menyimpan...' : 'Simpan profil'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.skipBtn}
            onPress={handleSkipOptional}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Lewati pengaturan awal"
          >
            <Text style={[TYPE.subMedium, { color: t.muted }]}>
              Lewati dengan setelan bawaan
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACE.screen,
    paddingTop: SPACE.xl,
    paddingBottom: 40,
  },
  fieldGroup: {
    marginBottom: SPACE.lg,
  },
  input: {
    height: 46,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.md,
    fontSize: 16,
  },
  rowGap: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  segmentBtn: {
    flex: 1,
    height: 44,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioList: {
    borderTopWidth: HAIRLINE,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.md,
    paddingVertical: SPACE.md,
    borderBottomWidth: HAIRLINE,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  primaryBtn: {
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.sm,
  },
  skipBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.sm,
  },
});
