import React, { useRef, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { storageService } from '../services/storage';
import {
  HEALTH_FOCUS_OPTIONS,
  GENDER_OPTIONS,
  RECOMMENDED_SUGAR_LIMIT_G,
  RECOMMENDED_SODIUM_LIMIT_MG,
  validateName,
  validateAge,
  validateHealthTargets,
} from '../services/profileValidation';
import SectionCard from '../components/SectionCard';
import { AnimatedTextInput } from '../components/ThemedViews';
import { useTheme } from '../theme/ThemeContext';
import { TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

const HEALTH_OPTIONS = HEALTH_FOCUS_OPTIONS;

export default function OnboardingScreen({
  isDarkMode = false,
  userId = null,
  initialEmail = '',
  initialName = '',
  onComplete,
}) {
  const { colors: t, staticColors } = useTheme(isDarkMode);
  const [name, setName] = useState(initialName || '');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState(GENDER_OPTIONS[0]);
  const [selectedFocus, setSelectedFocus] = useState('umum');
  const [dailySugarLimit, setDailySugarLimit] = useState(String(RECOMMENDED_SUGAR_LIMIT_G));
  const [dailySodiumLimit, setDailySodiumLimit] = useState(String(RECOMMENDED_SODIUM_LIMIT_MG));
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const ageInputRef = useRef(null);
  const sugarInputRef = useRef(null);
  const sodiumInputRef = useRef(null);

  const validateFields = () => {
    const next = {};
    const nameCheck = validateName(name);
    if (!nameCheck.valid) {
      next.name = name.trim() ? nameCheck.error : 'Masukkan nama Anda untuk melanjutkan.';
    }

    if (age.trim().length > 0) {
      const ageCheck = validateAge(age);
      if (!ageCheck.valid) next.age = ageCheck.error;
    }

    const targets = validateHealthTargets({
      healthFocus: selectedFocus,
      dailySugarLimit,
      dailySodiumLimit,
    });
    if (!targets.valid) {
      Object.assign(next, targets.errors);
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
      email: initialEmail || '',
      age: age.trim() ? parseInt(age.trim(), 10) : 21,
      gender,
      healthFocus: selectedFocus,
      dailySugarLimit: parseInt(dailySugarLimit.trim(), 10),
      dailySodiumLimit: parseInt(dailySodiumLimit.trim(), 10),
      createdAt: new Date().toISOString(),
      isConfigured: true,
    };

    const success = await storageService.saveUserProfile(profile, userId);
    setLoading(false);

    if (success) {
      onComplete(profile);
    } else {
      setErrors(prev => ({ ...prev, form: 'Gagal menyimpan profil di perangkat.' }));
    }
  };

  const handleSkipOptional = async () => {
    if (loading) return;
    setLoading(true);
    const profile = {
      name: name.trim() || 'Pengguna',
      email: initialEmail || '',
      age: 21,
      gender: 'Laki-laki',
      healthFocus: 'umum',
      dailySugarLimit: 50,
      dailySodiumLimit: 2000,
      createdAt: new Date().toISOString(),
      isConfigured: true,
    };
    const success = await storageService.saveUserProfile(profile, userId);
    setLoading(false);
    if (success) onComplete(profile);
  };

  return (
    <Animated.View style={[styles.safeArea, { backgroundColor: t.bg }]}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Kepala layar */}
            <View style={styles.greeting}>
              <View style={styles.brandRow}>
                <MaterialCommunityIcons name="cup-water" size={20} color={staticColors.brand} />
                <Animated.Text style={[TYPE.h2, { color: t.text }]} numberOfLines={1}>
                  NutriSip
                </Animated.Text>
              </View>
              <Animated.Text style={[TYPE.h1, { color: t.text, marginBottom: SPACE.xs }]}>
                Atur profil kesehatan
              </Animated.Text>
              <Animated.Text style={[TYPE.sub, { color: t.muted }]}>
                Data ini hanya disimpan di perangkat Anda untuk menyesuaikan peringatan kadar gula, natrium, dan lemak minuman.
              </Animated.Text>
            </View>

            {/* 1. Kartu Data diri */}
            <SectionCard title="Data diri" isDarkMode={isDarkMode} testID="onboarding-card-personal">
              <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                Nama panggilan
              </Animated.Text>
              <AnimatedTextInput
                style={[
                  styles.input,
                  {
                    color: t.text,
                    backgroundColor: t.bg,
                    borderColor: errors.name ? t.danger : t.border,
                  },
                ]}
                placeholder="Contoh: Budi"
                placeholderTextColor={staticColors.muted}
                value={name}
                onChangeText={val => {
                  setName(val);
                  if (errors.name) setErrors(prev => ({ ...prev, name: null }));
                }}
                onBlur={validateFields}
                returnKeyType="next"
                onSubmitEditing={() => ageInputRef.current?.focus?.()}
                accessibilityLabel="Nama panggilan"
              />
              {errors.name ? (
                <Animated.Text
                  accessibilityLiveRegion="polite"
                  style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}
                >
                  {errors.name}
                </Animated.Text>
              ) : null}

              <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                Usia (opsional)
              </Animated.Text>
              <AnimatedTextInput
                ref={ageInputRef}
                style={[
                  styles.input,
                  {
                    color: t.text,
                    backgroundColor: t.bg,
                    borderColor: errors.age ? t.danger : t.border,
                  },
                ]}
                placeholder="21"
                placeholderTextColor={staticColors.muted}
                keyboardType="numeric"
                value={age}
                onChangeText={val => {
                  setAge(val);
                  if (errors.age) setErrors(prev => ({ ...prev, age: null }));
                }}
                onBlur={validateFields}
                maxLength={3}
                returnKeyType="next"
                onSubmitEditing={() => sugarInputRef.current?.focus?.()}
                accessibilityLabel="Usia dalam tahun"
              />
              {errors.age ? (
                <Animated.Text
                  accessibilityLiveRegion="polite"
                  style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}
                >
                  {errors.age}
                </Animated.Text>
              ) : null}

              <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                Jenis kelamin (opsional)
              </Animated.Text>
              <View style={styles.rowGap}>
                {GENDER_OPTIONS.map(g => {
                  const active = gender === g;
                  return (
                    <TouchableOpacity
                      key={g}
                      style={styles.flex}
                      onPress={() => setGender(g)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                    >
                      <Animated.View
                        style={[
                          styles.segmentBtn,
                          {
                            borderColor: active ? t.brand : t.border,
                            backgroundColor: active ? t.brand : t.bg,
                          },
                        ]}
                      >
                        <Animated.Text
                          style={[TYPE.subMedium, { color: active ? t.onBrand : t.text }]}
                        >
                          {g}
                        </Animated.Text>
                      </Animated.View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </SectionCard>

            {/* 2. Kartu Kondisi pantauan */}
            <SectionCard title="Kondisi pantauan" isDarkMode={isDarkMode} testID="onboarding-card-focus">
              <Animated.View style={[styles.radioList, { borderTopColor: t.border }]}>
                {HEALTH_OPTIONS.map((opt, idx) => {
                  const selected = selectedFocus === opt.id;
                  const isLast = idx === HEALTH_OPTIONS.length - 1;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => setSelectedFocus(opt.id)}
                      activeOpacity={0.7}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${opt.title}. ${opt.desc}`}
                    >
                      <Animated.View
                        style={[
                          styles.radioRow,
                          {
                            borderBottomColor: t.border,
                            borderBottomWidth: isLast ? 0 : HAIRLINE,
                          },
                        ]}
                      >
                        <Animated.View
                          style={[
                            styles.radioOuter,
                            { borderColor: selected ? t.brand : t.muted },
                          ]}
                        >
                          {selected ? (
                            <Animated.View style={[styles.radioInner, { backgroundColor: t.brand }]} />
                          ) : null}
                        </Animated.View>
                        <View style={styles.flex}>
                          <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>
                            {opt.title}
                          </Animated.Text>
                          <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
                            {opt.desc}
                          </Animated.Text>
                        </View>
                      </Animated.View>
                    </TouchableOpacity>
                  );
                })}
              </Animated.View>
            </SectionCard>

            {/* 3. Kartu Target harian */}
            <SectionCard title="Target harian" isDarkMode={isDarkMode} testID="onboarding-card-targets">
              <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                Target batas gula harian (g)
              </Animated.Text>
              <AnimatedTextInput
                ref={sugarInputRef}
                style={[
                  styles.input,
                  {
                    color: t.text,
                    backgroundColor: t.bg,
                    borderColor: errors.dailySugarLimit ? t.danger : t.border,
                  },
                ]}
                placeholder="50"
                placeholderTextColor={staticColors.muted}
                keyboardType="numeric"
                value={dailySugarLimit}
                onChangeText={val => {
                  setDailySugarLimit(val);
                  if (errors.dailySugarLimit) setErrors(prev => ({ ...prev, dailySugarLimit: null }));
                }}
                onBlur={validateFields}
                returnKeyType="next"
                onSubmitEditing={() => sodiumInputRef.current?.focus?.()}
                accessibilityLabel="Target batas gula harian dalam gram"
              />
              <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
                Kemenkes RI menganjurkan batas maksimal 50 g gula per hari.
              </Animated.Text>
              {errors.dailySugarLimit ? (
                <Animated.Text
                  accessibilityLiveRegion="polite"
                  style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}
                >
                  {errors.dailySugarLimit}
                </Animated.Text>
              ) : null}

              <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginTop: SPACE.xs, marginBottom: SPACE.xs }]}>
                Target batas natrium harian (mg)
              </Animated.Text>
              <AnimatedTextInput
                ref={sodiumInputRef}
                style={[
                  styles.input,
                  {
                    color: t.text,
                    backgroundColor: t.bg,
                    borderColor: errors.dailySodiumLimit ? t.danger : t.border,
                  },
                ]}
                placeholder="2000"
                placeholderTextColor={staticColors.muted}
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
              <Animated.Text style={[TYPE.caption, { color: t.muted }]}>
                Kemenkes RI menganjurkan batas maksimal 2000 mg natrium per hari.
              </Animated.Text>
              {errors.dailySodiumLimit ? (
                <Animated.Text
                  accessibilityLiveRegion="polite"
                  style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}
                >
                  {errors.dailySodiumLimit}
                </Animated.Text>
              ) : null}
            </SectionCard>

            {errors.form ? (
              <Animated.Text
                accessibilityLiveRegion="polite"
                style={[TYPE.sub, { color: t.danger, marginBottom: SPACE.md }]}
              >
                {errors.form}
              </Animated.Text>
            ) : null}

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Simpan profil"
            >
              <Animated.View
                style={[styles.primaryBtn, { backgroundColor: t.brand, opacity: loading ? 0.6 : 1 }]}
              >
                <Animated.Text style={[TYPE.bodyMedium, { color: t.onBrand, fontWeight: '600' }]}>
                  {loading ? 'Menyimpan...' : 'Simpan profil'}
                </Animated.Text>
              </Animated.View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.skipBtn}
              onPress={handleSkipOptional}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Lewati pengaturan awal"
            >
              <Animated.Text style={[TYPE.subMedium, { color: t.muted }]}>
                Lewati dengan setelan bawaan
              </Animated.Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Animated.View>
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
  greeting: {
    marginBottom: SPACE.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    marginBottom: SPACE.sm,
  },
  input: {
    height: 44,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.md,
    fontSize: 15,
    marginBottom: SPACE.sm,
  },
  rowGap: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  segmentBtn: {
    minHeight: 44,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACE.xs,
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
    borderWidth: 2,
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
    marginTop: SPACE.xs,
  },
  skipBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.sm,
  },
});
