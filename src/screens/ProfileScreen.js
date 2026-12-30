import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  Animated,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { storageService } from '../services/storage';
import { clearCustomDataset } from '../services/datasetMatcher';
import {
  getGeminiApiKey,
  saveGeminiApiKey,
  getLastOcrDiagnostics,
  exportOcrDiagnosticsReport,
} from '../services/visionOcr';
import {
  AVATAR_COLORS,
  GENDER_OPTIONS,
  HEALTH_FOCUS_OPTIONS,
  RECOMMENDED_SUGAR_LIMIT_G,
  RECOMMENDED_SODIUM_LIMIT_MG,
  getAvatarPalette,
  getProfileInitials,
  validateName,
  validateAge,
  validateGender,
  validateEmail,
  validateHeightCm,
  validateWeightKg,
  calculateBmi,
  validateHealthTargets,
  normalizeProfileObject,
} from '../services/profileValidation';
import { computeProfileActivityStats } from '../services/profileStats';
import { exportHistoryCsv } from '../services/csvExport';
import { ConfirmDialog } from '../components/FeedbackUI';
import { AnimatedTextInput, ThemedIcon } from '../components/ThemedViews';
import { useTheme } from '../theme/ThemeContext';
import { GRADE_PALETTE, TYPE, SPACE, RADIUS, HAIRLINE, formatDecimalId } from '../theme';
import appConfig from '../../app.json';

const APP_NAME = appConfig?.expo?.name || 'NutriSip';
const APP_VERSION = appConfig?.expo?.version || '1.0.0';
const CONTACT_EMAIL = appConfig?.expo?.extra?.contactEmail || null;
const SUPPORT_URL = appConfig?.expo?.extra?.supportUrl || null;

const THEME_OPTIONS = [
  { id: 'light', label: 'Terang' },
  { id: 'dark', label: 'Gelap' },
  { id: 'system', label: 'Ikut sistem' },
];

export default function ProfileScreen({
  userProfile,
  scanHistory = [],
  isDarkMode = false,
  userId = null,
  authSession = null,
  authUserEmail = null,
  guestMode = false,
  onLogin = null,
  onRegister = null,
  onSignOut = null,
  onProfileUpdated,
  onResetProfile,
  onNavigateToScan,
  onDirtyChange,
  onShowToast,
}) {
  const {
    colors: t,
    staticColors,
    themePreference,
    setThemePreference,
  } = useTheme(isDarkMode);

  const safeProfile = useMemo(
    () => normalizeProfileObject(userProfile) || {
      name: 'Pengguna',
      age: 21,
      gender: GENDER_OPTIONS[0],
      healthFocus: 'umum',
      dailySugarLimit: RECOMMENDED_SUGAR_LIMIT_G,
      dailySodiumLimit: RECOMMENDED_SODIUM_LIMIT_MG,
      avatarColor: AVATAR_COLORS[0].bg,
      themePreference: 'light',
    },
    [userProfile]
  );

  // Edit modes per bagian (C2 & C4 terpisah)
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [editingTargets, setEditingTargets] = useState(false);

  // Form state Data Diri
  const [name, setName] = useState(safeProfile.name || '');
  const [age, setAge] = useState(String(safeProfile.age || 21));
  const [gender, setGender] = useState(safeProfile.gender || GENDER_OPTIONS[0]);
  const [avatarColor, setAvatarColor] = useState(safeProfile.avatarColor || AVATAR_COLORS[0].bg);
  const [email, setEmail] = useState(safeProfile.email || '');
  const [heightCm, setHeightCm] = useState(
    safeProfile.heightCm !== undefined ? String(safeProfile.heightCm) : ''
  );
  const [weightKg, setWeightKg] = useState(
    safeProfile.weightKg !== undefined ? String(safeProfile.weightKg) : ''
  );
  const [personalErrors, setPersonalErrors] = useState({});

  // Form state Target Kesehatan
  const [healthFocus, setHealthFocus] = useState(safeProfile.healthFocus || 'umum');
  const [dailySugarLimit, setDailySugarLimit] = useState(
    String(safeProfile.dailySugarLimit || RECOMMENDED_SUGAR_LIMIT_G)
  );
  const [dailySodiumLimit, setDailySodiumLimit] = useState(
    String(safeProfile.dailySodiumLimit || RECOMMENDED_SODIUM_LIMIT_MG)
  );
  const [targetErrors, setTargetErrors] = useState({});

  // Pengaturan lanjutan & preferensi
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [editingGeminiKey, setEditingGeminiKey] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [autoCalculateEnabled, setAutoCalculateEnabled] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveErrorMsg, setSaveErrorMsg] = useState(null);

  // Dialog konfirmasi
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClearCustom, setConfirmClearCustom] = useState(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [discardDialog, setDiscardDialog] = useState({ visible: false, section: null });

  const isMountedRef = useRef(true);
  const savingRef = useRef(false);
  const ageInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const heightInputRef = useRef(null);
  const weightInputRef = useRef(null);
  const sodiumInputRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;
    getGeminiApiKey()
      .then(key => {
        if (isMountedRef.current) setHasGeminiKey(Boolean(key && key.trim()));
      })
      .catch(() => {});
    storageService
      .getAutoCalculateEnabled?.()
      .then(enabled => {
        if (isMountedRef.current && typeof enabled === 'boolean') {
          setAutoCalculateEnabled(enabled);
        }
      })
      .catch(() => {});
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const isDirtyPersonal = useMemo(() => {
    if (!editingPersonal) return false;
    return (
      name !== (safeProfile.name || '') ||
      age !== String(safeProfile.age || 21) ||
      gender !== (safeProfile.gender || GENDER_OPTIONS[0]) ||
      avatarColor !== (safeProfile.avatarColor || AVATAR_COLORS[0].bg) ||
      email !== (safeProfile.email || '') ||
      heightCm !== (safeProfile.heightCm !== undefined ? String(safeProfile.heightCm) : '') ||
      weightKg !== (safeProfile.weightKg !== undefined ? String(safeProfile.weightKg) : '')
    );
  }, [editingPersonal, name, age, gender, avatarColor, email, heightCm, weightKg, safeProfile]);

  const isDirtyTargets = useMemo(() => {
    if (!editingTargets) return false;
    return (
      healthFocus !== (safeProfile.healthFocus || 'umum') ||
      dailySugarLimit !== String(safeProfile.dailySugarLimit || RECOMMENDED_SUGAR_LIMIT_G) ||
      dailySodiumLimit !== String(safeProfile.dailySodiumLimit || RECOMMENDED_SODIUM_LIMIT_MG)
    );
  }, [editingTargets, healthFocus, dailySugarLimit, dailySodiumLimit, safeProfile]);

  useEffect(() => {
    onDirtyChange?.(isDirtyPersonal || isDirtyTargets);
  }, [isDirtyPersonal, isDirtyTargets, onDirtyChange]);

  const syncPersonalFromProfile = () => {
    setName(safeProfile.name || '');
    setAge(String(safeProfile.age || 21));
    setGender(safeProfile.gender || GENDER_OPTIONS[0]);
    setAvatarColor(safeProfile.avatarColor || AVATAR_COLORS[0].bg);
    setEmail(safeProfile.email || '');
    setHeightCm(safeProfile.heightCm !== undefined ? String(safeProfile.heightCm) : '');
    setWeightKg(safeProfile.weightKg !== undefined ? String(safeProfile.weightKg) : '');
    setPersonalErrors({});
    setSaveErrorMsg(null);
  };

  const syncTargetsFromProfile = () => {
    setHealthFocus(safeProfile.healthFocus || 'umum');
    setDailySugarLimit(String(safeProfile.dailySugarLimit || RECOMMENDED_SUGAR_LIMIT_G));
    setDailySodiumLimit(String(safeProfile.dailySodiumLimit || RECOMMENDED_SODIUM_LIMIT_MG));
    setTargetErrors({});
    setSaveErrorMsg(null);
  };

  const handleCancelPersonal = () => {
    if (isDirtyPersonal) {
      setDiscardDialog({ visible: true, section: 'personal' });
      return;
    }
    syncPersonalFromProfile();
    setEditingPersonal(false);
  };

  const handleCancelTargets = () => {
    if (isDirtyTargets) {
      setDiscardDialog({ visible: true, section: 'targets' });
      return;
    }
    syncTargetsFromProfile();
    setEditingTargets(false);
  };

  const handleConfirmDiscard = () => {
    const sec = discardDialog.section;
    setDiscardDialog({ visible: false, section: null });
    if (sec === 'personal') {
      syncPersonalFromProfile();
      setEditingPersonal(false);
    } else if (sec === 'targets') {
      syncTargetsFromProfile();
      setEditingTargets(false);
    }
  };

  const handleSavePersonal = async () => {
    if (savingRef.current) return;

    const nextErrors = {};
    const nameRes = validateName(name);
    if (!nameRes.valid) nextErrors.name = nameRes.error;

    const ageRes = validateAge(age);
    if (!ageRes.valid) nextErrors.age = ageRes.error;

    const genderRes = validateGender(gender);
    if (!genderRes.valid) nextErrors.gender = genderRes.error;

    const emailRes = validateEmail(email);
    if (!emailRes.valid) nextErrors.email = emailRes.error;

    const heightRes = validateHeightCm(heightCm);
    if (!heightRes.valid) nextErrors.heightCm = heightRes.error;

    const weightRes = validateWeightKg(weightKg);
    if (!weightRes.valid) nextErrors.weightKg = weightRes.error;

    setPersonalErrors(nextErrors);
    setSaveErrorMsg(null);
    if (Object.keys(nextErrors).length > 0) return;

    const candidate = {
      ...safeProfile,
      name: nameRes.value,
      age: ageRes.value,
      gender: genderRes.value,
      avatarColor: getAvatarPalette(avatarColor).bg,
      email: emailRes.value ?? '',
      heightCm: heightRes.value ?? '',
      weightKg: weightRes.value ?? '',
    };

    savingRef.current = true;
    setIsSaving(true);
    try {
      const ok = await storageService.saveUserProfile(candidate, userId);
      if (!isMountedRef.current) return;
      if (!ok) {
        setSaveErrorMsg('Gagal menyimpan ke perangkat. Perubahan Anda tetap ada di form.');
        onShowToast?.('Gagal menyimpan profil');
        return;
      }
      const savedNormalized = normalizeProfileObject(candidate);
      onProfileUpdated?.(savedNormalized);
      setEditingPersonal(false);
      onShowToast?.('Profil diperbarui');
    } finally {
      savingRef.current = false;
      if (isMountedRef.current) setIsSaving(false);
    }
  };

  const handleSaveTargets = async () => {
    if (savingRef.current) return;

    const targetsRes = validateHealthTargets({
      healthFocus,
      dailySugarLimit,
      dailySodiumLimit,
    });
    setTargetErrors(targetsRes.errors);
    setSaveErrorMsg(null);
    if (!targetsRes.valid) return;

    const candidate = {
      ...safeProfile,
      healthFocus: targetsRes.values.healthFocus,
      dailySugarLimit: targetsRes.values.dailySugarLimit,
      dailySodiumLimit: targetsRes.values.dailySodiumLimit,
    };

    savingRef.current = true;
    setIsSaving(true);
    try {
      const ok = await storageService.saveUserProfile(candidate, userId);
      if (!isMountedRef.current) return;
      if (!ok) {
        setSaveErrorMsg('Gagal menyimpan target. Perubahan Anda tetap ada di form.');
        onShowToast?.('Gagal menyimpan target');
        return;
      }
      const savedNormalized = normalizeProfileObject(candidate);
      onProfileUpdated?.(savedNormalized);
      setEditingTargets(false);
      onShowToast?.('Profil diperbarui');
    } finally {
      savingRef.current = false;
      if (isMountedRef.current) setIsSaving(false);
    }
  };

  const handleRestoreRecommendedTargets = () => {
    setDailySugarLimit(String(RECOMMENDED_SUGAR_LIMIT_G));
    setDailySodiumLimit(String(RECOMMENDED_SODIUM_LIMIT_MG));
    setTargetErrors({});
  };

  const handleSelectThemePref = async prefId => {
    setThemePreference(prefId, { animate: true });
    await storageService.saveThemePreference?.(prefId);
  };

  const handleToggleAutoCalculate = async next => {
    setAutoCalculateEnabled(next);
    await storageService.saveAutoCalculateEnabled?.(next);
    onShowToast?.(next ? 'Pemeriksaan ulang OCR diaktifkan' : 'Pemeriksaan ulang OCR dinonaktifkan');
  };

  const handleSaveGeminiKey = async () => {
    const trimmed = geminiKeyInput.trim();
    const ok = await saveGeminiApiKey(trimmed);
    if (!isMountedRef.current) return;
    if (ok) {
      setHasGeminiKey(Boolean(trimmed));
      setGeminiKeyInput('');
      setEditingGeminiKey(false);
      onShowToast?.(trimmed ? 'API Key tersimpan' : 'API Key dihapus');
    } else {
      onShowToast?.('Gagal menyimpan API Key');
    }
  };

  const handleRemoveGeminiKey = async () => {
    const ok = await saveGeminiApiKey('');
    if (!isMountedRef.current) return;
    if (ok) {
      setHasGeminiKey(false);
      setGeminiKeyInput('');
      setEditingGeminiKey(false);
      onShowToast?.('API Key dihapus');
    }
  };

  const handleExportCsv = async () => {
    const res = await exportHistoryCsv(scanHistory);
    if (res.ok) {
      onShowToast?.('Riwayat CSV siap dibagikan/diunduh');
    } else {
      onShowToast?.(res.error || 'Gagal mengekspor riwayat CSV');
    }
  };

  const handleConfirmReset = async () => {
    setConfirmReset(false);
    await storageService.clearUserProfile(userId);
    onResetProfile?.();
  };

  const handleConfirmDeleteAll = async () => {
    setConfirmDeleteAll(false);
    await storageService.clearAllData();
    if (!isMountedRef.current) return;
    setHasGeminiKey(false);
    setGeminiKeyInput('');
    setEditingGeminiKey(false);
    setAutoCalculateEnabled(true);
    setThemePreference('light', { animate: false });
    onResetProfile?.();
  };

  const activeAvatar = getAvatarPalette(editingPersonal ? avatarColor : safeProfile.avatarColor);
  const activeFocusObj =
    HEALTH_FOCUS_OPTIONS.find(o => o.id === safeProfile.healthFocus) || HEALTH_FOCUS_OPTIONS[0];

  const activityStats = useMemo(
    () => computeProfileActivityStats(scanHistory, safeProfile.dailySugarLimit),
    [scanHistory, safeProfile.dailySugarLimit]
  );

  const bmiPreview = useMemo(() => {
    if (editingPersonal) {
      const h = validateHeightCm(heightCm);
      const w = validateWeightKg(weightKg);
      if (h.valid && w.valid && h.value && w.value) {
        return calculateBmi(h.value, w.value);
      }
      return null;
    }
    return calculateBmi(safeProfile.heightCm, safeProfile.weightKg);
  }, [editingPersonal, heightCm, weightKg, safeProfile.heightCm, safeProfile.weightKg]);

  const maxGradeCount = Math.max(
    1,
    activityStats.gradeDistribution.A,
    activityStats.gradeDistribution.B,
    activityStats.gradeDistribution.C,
    activityStats.gradeDistribution.D
  );

  if (guestMode) {
    return (
      <Animated.View style={[styles.container, { backgroundColor: t.bg }]}>
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.card, styles.guestCard, { backgroundColor: t.surface, borderColor: t.border }]}>
            <ThemedIcon name="person-circle-outline" size={52} colorKey="brand" />
            <Animated.Text style={[TYPE.h2, styles.guestTitle, { color: t.text }]}>
              Profil tamu
            </Animated.Text>
            <Animated.Text style={[TYPE.sub, styles.guestDescription, { color: t.muted }]}>
              Masuk atau daftar untuk mengisi profil dan menyimpan aktivitas NutriSip ke akunmu.
            </Animated.Text>
            {onLogin ? (
              <TouchableOpacity
                onPress={onLogin}
                style={styles.guestAction}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Masuk ke akun NutriSip"
              >
                <Animated.View style={[styles.primaryBtn, { backgroundColor: t.brand }]}>
                  <Animated.Text style={[TYPE.subSemi, { color: t.onBrand }]}>Masuk</Animated.Text>
                </Animated.View>
              </TouchableOpacity>
            ) : null}
            {onRegister ? (
              <TouchableOpacity
                onPress={onRegister}
                style={[styles.guestAction, styles.guestRegisterAction]}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Daftar akun NutriSip"
              >
                <Animated.View style={[styles.outlineBtnFull, { borderColor: t.brand }]}>
                  <Animated.Text style={[TYPE.subSemi, { color: t.brand }]}>Daftar</Animated.Text>
                </Animated.View>
              </TouchableOpacity>
            ) : null}
          </Animated.View>
        </ScrollView>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.container, { backgroundColor: t.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* C1: KARTU PROFIL */}
          <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
            <View style={styles.profileHeaderRow}>
              <View
                style={[styles.avatarCircle, { backgroundColor: activeAvatar.bg }]}
                accessibilityLabel={`Avatar ${safeProfile.name}`}
              >
                <Animated.Text style={[styles.avatarText, { color: activeAvatar.text }]}>
                  {getProfileInitials(editingPersonal ? name : safeProfile.name)}
                </Animated.Text>
              </View>

              <View style={styles.flex}>
                <Animated.Text style={[TYPE.h2, { color: t.text }]} numberOfLines={2}>
                  {safeProfile.name}
                </Animated.Text>
                <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
                  {safeProfile.age} tahun · {safeProfile.gender}
                </Animated.Text>
                <Animated.View
                  style={[styles.focusChip, { backgroundColor: t.surfaceMuted, borderColor: t.border }]}
                >
                  <Animated.Text style={[TYPE.small, { color: t.brand }]} numberOfLines={1}>
                    {activeFocusObj.shortLabel}
                  </Animated.Text>
                </Animated.View>
              </View>

              <TouchableOpacity
                onPress={() => {
                  if (editingPersonal) {
                    handleCancelPersonal();
                  } else {
                    syncPersonalFromProfile();
                    setEditingPersonal(true);
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel={editingPersonal ? 'Tutup edit data diri' : 'Ubah data diri'}
              >
                <Animated.View style={[styles.outlineBtn, { backgroundColor: t.bg, borderColor: t.border }]}>
                  <Animated.Text style={[TYPE.subMedium, { color: t.brand }]}>
                    {editingPersonal ? 'Batal' : 'Ubah'}
                  </Animated.Text>
                </Animated.View>
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* C2: DATA DIRI */}
          <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
            <View style={styles.cardTitleRow}>
              <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>Data diri</Animated.Text>
              {!editingPersonal ? (
                <TouchableOpacity
                  onPress={() => {
                    syncPersonalFromProfile();
                    setEditingPersonal(true);
                  }}
                  style={styles.inlineActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Edit data diri"
                >
                  <Animated.Text style={[TYPE.captionMedium, { color: t.brand }]}>Edit</Animated.Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {editingPersonal ? (
              <View>
                <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                  Warna avatar
                </Animated.Text>
                <View style={styles.swatchRow}>
                  {AVATAR_COLORS.map(opt => {
                    const selected = avatarColor.toLowerCase() === opt.bg.toLowerCase();
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => setAvatarColor(opt.bg)}
                        style={[
                          styles.swatchTouch,
                          selected && { borderColor: staticColors.text, borderWidth: 2 },
                        ]}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Warna avatar ${opt.label}`}
                      >
                        <View style={[styles.swatchCircle, { backgroundColor: opt.bg }]}>
                          {selected ? (
                            <ThemedIcon name="checkmark" size={16} colorKey="onBrand" />
                          ) : null}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginTop: SPACE.sm, marginBottom: SPACE.xs }]}>
                  Nama panggilan
                </Animated.Text>
                <AnimatedTextInput
                  style={[
                    styles.input,
                    {
                      color: t.text,
                      backgroundColor: t.bg,
                      borderColor: personalErrors.name ? t.danger : t.border,
                    },
                  ]}
                  value={name}
                  onChangeText={v => {
                    setName(v);
                    if (personalErrors.name) setPersonalErrors(p => ({ ...p, name: null }));
                  }}
                  placeholder="Nama Anda"
                  placeholderTextColor={staticColors.muted}
                  returnKeyType="next"
                  onSubmitEditing={() => ageInputRef.current?.focus?.()}
                  accessibilityLabel="Nama panggilan"
                />
                {personalErrors.name ? (
                  <Animated.Text
                    accessibilityLiveRegion="polite"
                    style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}
                  >
                    {personalErrors.name}
                  </Animated.Text>
                ) : null}

                <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                  Usia (tahun)
                </Animated.Text>
                <AnimatedTextInput
                  ref={ageInputRef}
                  style={[
                    styles.input,
                    {
                      color: t.text,
                      backgroundColor: t.bg,
                      borderColor: personalErrors.age ? t.danger : t.border,
                    },
                  ]}
                  value={age}
                  onChangeText={v => {
                    setAge(v);
                    if (personalErrors.age) setPersonalErrors(p => ({ ...p, age: null }));
                  }}
                  keyboardType="numeric"
                  placeholder="21"
                  placeholderTextColor={staticColors.muted}
                  returnKeyType="next"
                  onSubmitEditing={() => emailInputRef.current?.focus?.()}
                  accessibilityLabel="Usia dalam tahun"
                />
                {personalErrors.age ? (
                  <Animated.Text
                    accessibilityLiveRegion="polite"
                    style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}
                  >
                    {personalErrors.age}
                  </Animated.Text>
                ) : null}

                <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                  Jenis kelamin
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
                        accessibilityLabel={`Jenis kelamin ${g}`}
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
                {personalErrors.gender ? (
                  <Animated.Text
                    accessibilityLiveRegion="polite"
                    style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}
                  >
                    {personalErrors.gender}
                  </Animated.Text>
                ) : null}

                <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginTop: SPACE.md, marginBottom: SPACE.xs }]}>
                  Email (opsional)
                </Animated.Text>
                <AnimatedTextInput
                  ref={emailInputRef}
                  style={[
                    styles.input,
                    {
                      color: t.text,
                      backgroundColor: t.bg,
                      borderColor: personalErrors.email ? t.danger : t.border,
                    },
                  ]}
                  value={email}
                  onChangeText={v => {
                    setEmail(v);
                    if (personalErrors.email) setPersonalErrors(p => ({ ...p, email: null }));
                  }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholder="nama@domain.com"
                  placeholderTextColor={staticColors.muted}
                  returnKeyType="next"
                  onSubmitEditing={() => heightInputRef.current?.focus?.()}
                  accessibilityLabel="Email opsional"
                />
                <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
                  Opsional. Hanya disimpan di perangkat ini dan tidak dikirim ke mana pun.
                </Animated.Text>
                {personalErrors.email ? (
                  <Animated.Text
                    accessibilityLiveRegion="polite"
                    style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}
                  >
                    {personalErrors.email}
                  </Animated.Text>
                ) : null}

                <View style={styles.rowGap}>
                  <View style={styles.flex}>
                    <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                      Tinggi (cm)
                    </Animated.Text>
                    <AnimatedTextInput
                      ref={heightInputRef}
                      style={[
                        styles.input,
                        {
                          color: t.text,
                          backgroundColor: t.bg,
                          borderColor: personalErrors.heightCm ? t.danger : t.border,
                        },
                      ]}
                      value={heightCm}
                      onChangeText={v => {
                        setHeightCm(v);
                        if (personalErrors.heightCm) setPersonalErrors(p => ({ ...p, heightCm: null }));
                      }}
                      keyboardType="decimal-pad"
                      placeholder="170"
                      placeholderTextColor={staticColors.muted}
                      returnKeyType="next"
                      onSubmitEditing={() => weightInputRef.current?.focus?.()}
                      accessibilityLabel="Tinggi badan dalam sentimeter"
                    />
                  </View>
                  <View style={styles.flex}>
                    <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                      Berat (kg)
                    </Animated.Text>
                    <AnimatedTextInput
                      ref={weightInputRef}
                      style={[
                        styles.input,
                        {
                          color: t.text,
                          backgroundColor: t.bg,
                          borderColor: personalErrors.weightKg ? t.danger : t.border,
                        },
                      ]}
                      value={weightKg}
                      onChangeText={v => {
                        setWeightKg(v);
                        if (personalErrors.weightKg) setPersonalErrors(p => ({ ...p, weightKg: null }));
                      }}
                      keyboardType="decimal-pad"
                      placeholder="65,5"
                      placeholderTextColor={staticColors.muted}
                      returnKeyType="done"
                      accessibilityLabel="Berat badan dalam kilogram"
                    />
                  </View>
                </View>
                {personalErrors.heightCm || personalErrors.weightKg ? (
                  <Animated.Text
                    accessibilityLiveRegion="polite"
                    style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}
                  >
                    {personalErrors.heightCm || personalErrors.weightKg}
                  </Animated.Text>
                ) : null}

                {bmiPreview ? (
                  <Animated.View style={[styles.bmiBox, { backgroundColor: t.bg, borderColor: t.border }]}>
                    <Animated.Text style={[TYPE.captionMedium, { color: t.text }]}>
                      IMT: {formatDecimalId(bmiPreview.bmi, 1)} · {bmiPreview.category}
                    </Animated.Text>
                    <Animated.Text style={[TYPE.small, { color: t.muted, marginTop: 2 }]}>
                      {bmiPreview.note}
                    </Animated.Text>
                  </Animated.View>
                ) : null}

                {saveErrorMsg ? (
                  <Animated.Text
                    accessibilityLiveRegion="polite"
                    style={[TYPE.caption, { color: t.danger, marginTop: SPACE.sm }]}
                  >
                    {saveErrorMsg}
                  </Animated.Text>
                ) : null}

                <View style={[styles.rowGap, { marginTop: SPACE.md }]}>
                  <TouchableOpacity
                    style={styles.flex}
                    onPress={handleCancelPersonal}
                    disabled={isSaving}
                    accessibilityRole="button"
                    accessibilityLabel="Batal ubah data diri"
                  >
                    <Animated.View style={[styles.outlineBtnFull, { borderColor: t.border }]}>
                      <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Batal</Animated.Text>
                    </Animated.View>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.flex}
                    onPress={handleSavePersonal}
                    disabled={isSaving}
                    accessibilityRole="button"
                    accessibilityLabel="Simpan data diri"
                    accessibilityState={{ disabled: isSaving, busy: isSaving }}
                  >
                    <Animated.View
                      style={[styles.primaryBtn, { backgroundColor: t.brand, opacity: isSaving ? 0.65 : 1 }]}
                    >
                      {isSaving ? (
                        <ActivityIndicator size="small" color={staticColors.onBrand} />
                      ) : (
                        <Animated.Text style={[TYPE.subSemi, { color: t.onBrand }]}>Simpan</Animated.Text>
                      )}
                    </Animated.View>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View>
                <Animated.View style={[styles.infoRow, { borderBottomColor: t.border }]}>
                  <Animated.Text style={[TYPE.sub, { color: t.muted }]}>Jenis kelamin</Animated.Text>
                  <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>{safeProfile.gender}</Animated.Text>
                </Animated.View>
                <Animated.View style={[styles.infoRow, { borderBottomColor: t.border }]}>
                  <Animated.Text style={[TYPE.sub, { color: t.muted }]}>Email</Animated.Text>
                  <Animated.Text style={[TYPE.subMedium, { color: t.text }]} numberOfLines={1}>
                    {safeProfile.email || authUserEmail || 'Belum diisi'}
                  </Animated.Text>
                </Animated.View>
                <Animated.View style={[styles.infoRow, { borderBottomWidth: bmiPreview ? HAIRLINE : 0, borderBottomColor: t.border }]}>
                  <Animated.Text style={[TYPE.sub, { color: t.muted }]}>Tinggi / Berat</Animated.Text>
                  <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>
                    {safeProfile.heightCm ? `${formatDecimalId(safeProfile.heightCm, 1)} cm` : '—'} /{' '}
                    {safeProfile.weightKg ? `${formatDecimalId(safeProfile.weightKg, 1)} kg` : '—'}
                  </Animated.Text>
                </Animated.View>
                {bmiPreview ? (
                  <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                    <Animated.Text style={[TYPE.sub, { color: t.muted }]}>IMT ({bmiPreview.note})</Animated.Text>
                    <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>
                      {formatDecimalId(bmiPreview.bmi, 1)} · {bmiPreview.category}
                    </Animated.Text>
                  </View>
                ) : null}
              </View>
            )}
          </Animated.View>

          {/* C3: RINGKASAN AKTIVITAS */}
          <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Animated.Text style={[TYPE.subSemi, { color: t.text, marginBottom: SPACE.sm }]}>
              Ringkasan aktivitas
            </Animated.Text>

            {activityStats.totalScans === 0 ? (
              <View>
                <Animated.Text style={[TYPE.sub, { color: t.muted, marginBottom: SPACE.md }]}>
                  Belum ada minuman yang dipindai. Mulai pindai label minuman pertama Anda untuk melihat statistik.
                </Animated.Text>
                {onNavigateToScan ? (
                  <TouchableOpacity
                    onPress={onNavigateToScan}
                    accessibilityRole="button"
                    accessibilityLabel="Pindai minuman pertama"
                  >
                    <Animated.View style={[styles.primaryBtn, { backgroundColor: t.brand }]}>
                      <Animated.Text style={[TYPE.subSemi, { color: t.onBrand }]}>
                        Pindai minuman pertama
                      </Animated.Text>
                    </Animated.View>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : (
              <View>
                <View style={styles.statsGrid}>
                  <Animated.View style={[styles.statBox, { backgroundColor: t.bg, borderColor: t.border }]}>
                    <Animated.Text style={[TYPE.small, { color: t.muted }]}>Total dipindai</Animated.Text>
                    <Animated.Text style={[TYPE.h2, { color: t.text, marginTop: 2 }]}>
                      {activityStats.totalScans}
                    </Animated.Text>
                  </Animated.View>
                  <Animated.View style={[styles.statBox, { backgroundColor: t.bg, borderColor: t.border }]}>
                    <Animated.Text style={[TYPE.small, { color: t.muted }]}>Rata-rata 7 hari</Animated.Text>
                    <Animated.Text style={[TYPE.h2, { color: t.text, marginTop: 2 }]}>
                      {activityStats.avgSugar7Days !== null
                        ? `${formatDecimalId(activityStats.avgSugar7Days, 1)} g`
                        : '—'}
                    </Animated.Text>
                  </Animated.View>
                  <Animated.View style={[styles.statBox, { backgroundColor: t.bg, borderColor: t.border }]}>
                    <Animated.Text style={[TYPE.small, { color: t.muted }]}>Streak patuh</Animated.Text>
                    <Animated.Text style={[TYPE.h2, { color: t.brand, marginTop: 2 }]}>
                      {activityStats.streakDays} hari
                    </Animated.Text>
                  </Animated.View>
                </View>

                <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.md, marginBottom: SPACE.xs }]}>
                  Distribusi Grade A–D
                </Animated.Text>
                <View style={styles.gradeBarsRow}>
                  {['A', 'B', 'C', 'D'].map(g => {
                    const count = activityStats.gradeDistribution[g] || 0;
                    const pct = Math.round((count / maxGradeCount) * 100);
                    return (
                      <View key={g} style={styles.gradeBarItem}>
                        <Animated.Text style={[TYPE.small, { color: t.muted }]}>{count}</Animated.Text>
                        <Animated.View style={[styles.gradeBarTrack, { backgroundColor: t.surfaceMuted }]}>
                          <View
                            style={[
                              styles.gradeBarFill,
                              { height: `${Math.max(count > 0 ? 15 : 0, pct)}%`, backgroundColor: GRADE_PALETTE[g].bg },
                            ]}
                          />
                        </Animated.View>
                        <Animated.Text style={[TYPE.captionMedium, { color: t.text }]}>{g}</Animated.Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </Animated.View>

          {/* C4: TARGET KESEHATAN */}
          <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
            <View style={styles.cardTitleRow}>
              <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>Target kesehatan</Animated.Text>
              {!editingTargets ? (
                <TouchableOpacity
                  onPress={() => {
                    syncTargetsFromProfile();
                    setEditingTargets(true);
                  }}
                  style={styles.inlineActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Sesuaikan target dan kondisi pantauan"
                >
                  <Animated.Text style={[TYPE.captionMedium, { color: t.brand }]}>Ubah</Animated.Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {editingTargets ? (
              <View>
                <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                  Kondisi pantauan
                </Animated.Text>
                <Animated.View style={[styles.radioList, { borderTopColor: t.border }]}>
                  {HEALTH_FOCUS_OPTIONS.map(opt => {
                    const selected = healthFocus === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => setHealthFocus(opt.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${opt.title}. ${opt.desc}`}
                      >
                        <Animated.View style={[styles.radioRow, { borderBottomColor: t.border }]}>
                          <Animated.View style={[styles.radioOuter, { borderColor: selected ? t.brand : t.muted }]}>
                            {selected ? <Animated.View style={[styles.radioInner, { backgroundColor: t.brand }]} /> : null}
                          </Animated.View>
                          <View style={styles.flex}>
                            <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>{opt.title}</Animated.Text>
                            <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>{opt.desc}</Animated.Text>
                          </View>
                        </Animated.View>
                      </TouchableOpacity>
                    );
                  })}
                </Animated.View>

                <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginTop: SPACE.md, marginBottom: SPACE.xs }]}>
                  Target batas gula harian (g)
                </Animated.Text>
                <AnimatedTextInput
                  style={[
                    styles.input,
                    {
                      color: t.text,
                      backgroundColor: t.bg,
                      borderColor: targetErrors.dailySugarLimit ? t.danger : t.border,
                    },
                  ]}
                  value={dailySugarLimit}
                  onChangeText={v => {
                    setDailySugarLimit(v);
                    if (targetErrors.dailySugarLimit) setTargetErrors(p => ({ ...p, dailySugarLimit: null }));
                  }}
                  keyboardType="numeric"
                  placeholder={String(RECOMMENDED_SUGAR_LIMIT_G)}
                  placeholderTextColor={staticColors.muted}
                  returnKeyType="next"
                  onSubmitEditing={() => sodiumInputRef.current?.focus?.()}
                  accessibilityLabel="Target batas gula harian dalam gram"
                />
                {targetErrors.dailySugarLimit ? (
                  <Animated.Text
                    accessibilityLiveRegion="polite"
                    style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}
                  >
                    {targetErrors.dailySugarLimit}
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
                      borderColor: targetErrors.dailySodiumLimit ? t.danger : t.border,
                    },
                  ]}
                  value={dailySodiumLimit}
                  onChangeText={v => {
                    setDailySodiumLimit(v);
                    if (targetErrors.dailySodiumLimit) setTargetErrors(p => ({ ...p, dailySodiumLimit: null }));
                  }}
                  keyboardType="numeric"
                  placeholder={String(RECOMMENDED_SODIUM_LIMIT_MG)}
                  placeholderTextColor={staticColors.muted}
                  returnKeyType="done"
                  accessibilityLabel="Target batas natrium harian dalam miligram"
                />
                {targetErrors.dailySodiumLimit ? (
                  <Animated.Text
                    accessibilityLiveRegion="polite"
                    style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}
                  >
                    {targetErrors.dailySodiumLimit}
                  </Animated.Text>
                ) : null}

                <TouchableOpacity
                  onPress={handleRestoreRecommendedTargets}
                  style={{ alignSelf: 'flex-start', paddingVertical: SPACE.xs }}
                  accessibilityRole="button"
                  accessibilityLabel="Kembalikan ke rekomendasi"
                >
                  <Animated.Text style={[TYPE.captionMedium, { color: t.brand }]}>
                    Kembalikan ke rekomendasi ({RECOMMENDED_SUGAR_LIMIT_G} g / {RECOMMENDED_SODIUM_LIMIT_MG} mg)
                  </Animated.Text>
                </TouchableOpacity>
                <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.md }]}>
                  Anjuran Kemenkes RI untuk gula ({RECOMMENDED_SUGAR_LIMIT_G} g/hari); rekomendasi umum untuk natrium ({RECOMMENDED_SODIUM_LIMIT_MG} mg/hari). Bukan pengganti saran dokter/ahli gizi.
                </Animated.Text>

                {saveErrorMsg ? (
                  <Animated.Text
                    accessibilityLiveRegion="polite"
                    style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}
                  >
                    {saveErrorMsg}
                  </Animated.Text>
                ) : null}

                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={styles.flex}
                    onPress={handleCancelTargets}
                    disabled={isSaving}
                    accessibilityRole="button"
                    accessibilityLabel="Batal ubah target kesehatan"
                  >
                    <Animated.View style={[styles.outlineBtnFull, { borderColor: t.border }]}>
                      <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Batal</Animated.Text>
                    </Animated.View>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.flex}
                    onPress={handleSaveTargets}
                    disabled={isSaving}
                    accessibilityRole="button"
                    accessibilityLabel="Simpan target kesehatan"
                    accessibilityState={{ disabled: isSaving, busy: isSaving }}
                  >
                    <Animated.View
                      style={[styles.primaryBtn, { backgroundColor: t.brand, opacity: isSaving ? 0.65 : 1 }]}
                    >
                      {isSaving ? (
                        <ActivityIndicator size="small" color={staticColors.onBrand} />
                      ) : (
                        <Animated.Text style={[TYPE.subSemi, { color: t.onBrand }]}>Simpan</Animated.Text>
                      )}
                    </Animated.View>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <View>
                <Animated.View style={[styles.infoRow, { borderBottomColor: t.border }]}>
                  <Animated.Text style={[TYPE.sub, { color: t.muted }]}>Kondisi pantauan</Animated.Text>
                  <Animated.Text style={[TYPE.subMedium, { color: t.brand }]} numberOfLines={1}>
                    {activeFocusObj.title}
                  </Animated.Text>
                </Animated.View>
                <Animated.View style={[styles.infoRow, { borderBottomColor: t.border }]}>
                  <Animated.Text style={[TYPE.sub, { color: t.muted }]}>Target gula harian</Animated.Text>
                  <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>
                    {safeProfile.dailySugarLimit} g / hari
                  </Animated.Text>
                </Animated.View>
                <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                  <Animated.Text style={[TYPE.sub, { color: t.muted }]}>Batas natrium harian</Animated.Text>
                  <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>
                    {safeProfile.dailySodiumLimit} mg / hari
                  </Animated.Text>
                </View>
              </View>
            )}
          </Animated.View>

          {/* C5: PREFERENSI */}
          <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Animated.Text style={[TYPE.subSemi, { color: t.text, marginBottom: SPACE.sm }]}>
              Preferensi
            </Animated.Text>

            <Animated.Text style={[TYPE.captionMedium, { color: t.muted, marginBottom: SPACE.xs }]}>
              Tampilan tema
            </Animated.Text>
            <View style={styles.rowGap}>
              {THEME_OPTIONS.map(opt => {
                const active = themePreference === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={styles.flex}
                    onPress={() => handleSelectThemePref(opt.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`Tema ${opt.label}`}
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
                        style={[TYPE.captionMedium, { color: active ? t.onBrand : t.text }]}
                        numberOfLines={1}
                      >
                        {opt.label}
                      </Animated.Text>
                    </Animated.View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Animated.View
              style={[
                styles.infoRow,
                {
                  borderBottomWidth: 0,
                  borderTopWidth: HAIRLINE,
                  borderTopColor: t.border,
                  marginTop: SPACE.md,
                  paddingTop: SPACE.md,
                },
              ]}
            >
              <View style={{ flex: 1, paddingRight: SPACE.sm }}>
                <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>
                Periksa ulang hasil OCR
                </Animated.Text>
                <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
                Jalankan pembacaan dan pengecekan AI tambahan sebelum konfirmasi nilai.
                </Animated.Text>
              </View>
              <Switch
                value={autoCalculateEnabled}
                onValueChange={handleToggleAutoCalculate}
                accessibilityLabel="Periksa ulang hasil OCR"
                trackColor={{ false: staticColors.border, true: staticColors.brand }}
              />
            </Animated.View>
          </Animated.View>

          {/* C6: DATA & PRIVASI */}
          <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Animated.Text style={[TYPE.subSemi, { color: t.text, marginBottom: SPACE.xs }]}>
              Data & privasi
            </Animated.Text>
            <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.md }]}>
              Seluruh data profil dan riwayat disimpan lokal di perangkat ini. Foto label hanya dikirim ke layanan OCR (Gemini) saat pemindaian berlangsung.
            </Animated.Text>

            <TouchableOpacity
              onPress={handleExportCsv}
              accessibilityRole="button"
              accessibilityLabel="Ekspor riwayat CSV"
            >
              <Animated.View style={[styles.outlineBtnFull, { borderColor: t.brand, marginBottom: SPACE.sm }]}>
                <Animated.Text style={[TYPE.subMedium, { color: t.brand }]}>
                  Ekspor riwayat (CSV)
                </Animated.Text>
              </Animated.View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setConfirmReset(true)}
              accessibilityRole="button"
              accessibilityLabel="Ulangi pengaturan profil"
            >
              <Animated.View style={[styles.outlineBtnFull, { borderColor: t.border, marginBottom: SPACE.sm }]}>
                <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>
                  Ulangi pengaturan profil
                </Animated.Text>
              </Animated.View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setConfirmClearCustom(true)}
              accessibilityRole="button"
              accessibilityLabel="Hapus data produk tersimpan"
            >
              <Animated.View style={[styles.outlineBtnFull, { borderColor: t.border, marginBottom: SPACE.sm }]}>
                <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>
                  Hapus data produk tersimpan
                </Animated.Text>
              </Animated.View>
            </TouchableOpacity>

            {onSignOut ? (
              <TouchableOpacity
                onPress={onSignOut}
                accessibilityRole="button"
                accessibilityLabel="Keluar akun"
              >
                <Animated.View style={[styles.outlineBtnFull, { borderColor: '#fecaca', backgroundColor: '#fef2f2', marginBottom: SPACE.sm }]}>
                  <Animated.Text style={[TYPE.subMedium, { color: '#dc2626' }]}>
                    {authUserEmail ? `Keluar Akun (${authUserEmail})` : 'Keluar Akun'}
                  </Animated.Text>
                </Animated.View>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              onPress={() => setConfirmDeleteAll(true)}
              accessibilityRole="button"
              accessibilityLabel="Hapus semua data saya"
            >
              <Animated.View style={[styles.dangerBtn, { borderColor: t.danger }]}>
                <Animated.Text style={[TYPE.subMedium, { color: t.danger }]}>
                  Hapus semua data saya
                </Animated.Text>
              </Animated.View>
            </TouchableOpacity>
          </Animated.View>

          {/* C7: PENGATURAN LANJUTAN (dilipat, default tertutup) */}
          <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
            <TouchableOpacity
              style={styles.collapseHeader}
              onPress={() => setShowAdvanced(prev => !prev)}
              accessibilityRole="button"
              accessibilityState={{ expanded: showAdvanced }}
              accessibilityLabel="Pengaturan lanjutan"
            >
              <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>
                Pengaturan lanjutan
              </Animated.Text>
              <ThemedIcon
                name={showAdvanced ? 'chevron-up' : 'chevron-down'}
                size={20}
                colorKey="muted"
              />
            </TouchableOpacity>

            {showAdvanced ? (
              <Animated.View style={[styles.advancedBody, { borderTopColor: t.border }]}>
                <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                  Kunci OCR otomatis (Gemini API Key)
                </Animated.Text>
                <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
                  Status: {hasGeminiKey ? 'Tersimpan ••••' : 'Belum diatur'}
                </Animated.Text>

                {editingGeminiKey ? (
                  <View>
                    <AnimatedTextInput
                      style={[styles.input, { color: t.text, backgroundColor: t.bg, borderColor: t.border }]}
                      value={geminiKeyInput}
                      onChangeText={setGeminiKeyInput}
                      placeholder="Tempel Gemini API Key baru"
                      placeholderTextColor={staticColors.muted}
                      secureTextEntry
                      autoCapitalize="none"
                      accessibilityLabel="Input Gemini API Key baru"
                    />
                    <View style={styles.rowGap}>
                      <TouchableOpacity
                        style={styles.flex}
                        onPress={() => {
                          setEditingGeminiKey(false);
                          setGeminiKeyInput('');
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Batal ganti API Key"
                      >
                        <Animated.View style={[styles.outlineBtnFull, { borderColor: t.border }]}>
                          <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Batal</Animated.Text>
                        </Animated.View>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.flex}
                        onPress={handleSaveGeminiKey}
                        accessibilityRole="button"
                        accessibilityLabel="Simpan API Key"
                      >
                        <Animated.View style={[styles.primaryBtn, { backgroundColor: t.brand }]}>
                          <Animated.Text style={[TYPE.subSemi, { color: t.onBrand }]}>Simpan</Animated.Text>
                        </Animated.View>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={styles.rowGap}>
                    <TouchableOpacity
                      style={styles.flex}
                      onPress={() => setEditingGeminiKey(true)}
                      accessibilityRole="button"
                      accessibilityLabel={hasGeminiKey ? 'Ganti API Key' : 'Atur API Key'}
                    >
                      <Animated.View style={[styles.outlineBtnFull, { borderColor: t.brand }]}>
                        <Animated.Text style={[TYPE.subMedium, { color: t.brand }]}>
                          {hasGeminiKey ? 'Ganti kunci' : 'Atur kunci'}
                        </Animated.Text>
                      </Animated.View>
                    </TouchableOpacity>
                    {hasGeminiKey ? (
                      <TouchableOpacity
                        style={styles.flex}
                        onPress={handleRemoveGeminiKey}
                        accessibilityRole="button"
                        accessibilityLabel="Hapus API Key"
                      >
                        <Animated.View style={[styles.outlineBtnFull, { borderColor: t.danger }]}>
                          <Animated.Text style={[TYPE.subMedium, { color: t.danger }]}>Hapus kunci</Animated.Text>
                        </Animated.View>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}

                <Animated.View style={{ marginTop: SPACE.md, paddingTop: SPACE.md, borderTopWidth: HAIRLINE, borderTopColor: t.border }}>
                  <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                    Diagnostik OCR
                  </Animated.Text>
                  <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
                    {getLastOcrDiagnostics()
                      ? `Terakhir: ${getLastOcrDiagnostics().analysisStatus} · ${getLastOcrDiagnostics().modelUsed}`
                      : 'Belum ada percobaan OCR pada sesi ini.'}
                  </Animated.Text>
                  <TouchableOpacity
                    onPress={async () => {
                      const report = await exportOcrDiagnosticsReport();
                      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                        await navigator.clipboard.writeText(report).catch(() => {});
                      }
                      onShowToast?.('Laporan diagnostik siap disalin');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Salin laporan diagnostik OCR"
                  >
                    <Animated.View style={[styles.outlineBtnFull, { borderColor: t.border }]}>
                      <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>
                        Salin laporan
                      </Animated.Text>
                    </Animated.View>
                  </TouchableOpacity>
                </Animated.View>
              </Animated.View>
            ) : null}
          </Animated.View>

          {/* C8: TENTANG */}
          <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Animated.Text style={[TYPE.subSemi, { color: t.text, marginBottom: SPACE.xs }]}>
              Tentang {APP_NAME}
            </Animated.Text>
            <Animated.Text style={[TYPE.caption, { color: t.muted }]}>
              {APP_NAME} v{APP_VERSION} · Standar Nutri-Grade per 100 ml & anjuran Kemenkes RI.
            </Animated.Text>
            <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.xs }]}>
              Alat bantu informasi gizi, bukan pengganti saran dokter/ahli gizi.
            </Animated.Text>
            {CONTACT_EMAIL || SUPPORT_URL ? (
              <TouchableOpacity
                onPress={() => {
                  const target = SUPPORT_URL || `mailto:${CONTACT_EMAIL}`;
                  Linking.openURL(target).catch(() => {});
                }}
                style={{ marginTop: SPACE.sm, alignSelf: 'flex-start' }}
                accessibilityRole="link"
                accessibilityLabel="Kirim masukan"
              >
                <Animated.Text style={[TYPE.captionMedium, { color: t.brand }]}>
                  Kirim masukan
                </Animated.Text>
              </TouchableOpacity>
            ) : null}
          </Animated.View>

          <ConfirmDialog
            visible={confirmReset}
            title="Ulangi pengaturan profil?"
            message="Anda akan mengisi ulang profil kesehatan. Riwayat pindaian tetap tersimpan."
            confirmLabel="Reset profil"
            isDarkMode={isDarkMode}
            onCancel={() => setConfirmReset(false)}
            onConfirm={handleConfirmReset}
          />

          <ConfirmDialog
            visible={confirmClearCustom}
            title="Hapus data produk tersimpan?"
            message="Daftar produk kustom yang pernah Anda simpan akan dihapus. Riwayat pindaian tetap ada."
            confirmLabel="Hapus"
            destructive
            isDarkMode={isDarkMode}
            onCancel={() => setConfirmClearCustom(false)}
            onConfirm={async () => {
              setConfirmClearCustom(false);
              await clearCustomDataset();
              onShowToast?.('Data produk tersimpan dihapus');
            }}
          />

          <ConfirmDialog
            visible={confirmDeleteAll}
            title="Hapus semua data?"
            message="Profil, seluruh riwayat pindaian, dataset kustom, preferensi tema, dan API Key akan dihapus permanen."
            confirmLabel="Hapus semua"
            destructive
            isDarkMode={isDarkMode}
            onCancel={() => setConfirmDeleteAll(false)}
            onConfirm={handleConfirmDeleteAll}
          />

          <ConfirmDialog
            visible={discardDialog.visible}
            title="Buang perubahan?"
            message="Perubahan yang belum disimpan akan hilang jika Anda membatalkan edit."
            confirmLabel="Buang"
            cancelLabel="Lanjutkan edit"
            destructive
            dismissible={false}
            isDarkMode={isDarkMode}
            onCancel={() => setDiscardDialog({ visible: false, section: null })}
            onConfirm={handleConfirmDiscard}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1 },
  content: {
    paddingHorizontal: SPACE.screen,
    paddingTop: SPACE.lg,
    paddingBottom: 40,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    padding: SPACE.lg,
  },
  guestCard: {
    alignItems: 'center',
    marginTop: SPACE.lg,
  },
  guestTitle: {
    textAlign: 'center',
    marginTop: SPACE.md,
  },
  guestDescription: {
    textAlign: 'center',
    marginTop: SPACE.sm,
    marginBottom: SPACE.lg,
  },
  guestAction: {
    width: '100%',
    minHeight: 44,
  },
  guestRegisterAction: {
    marginTop: SPACE.sm,
    marginBottom: SPACE.md,
  },
  profileHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
  },
  focusChip: {
    alignSelf: 'flex-start',
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    paddingHorizontal: SPACE.sm,
    paddingVertical: 2,
    marginTop: SPACE.xs,
  },
  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACE.sm,
  },
  inlineActionBtn: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  outlineBtn: {
    minHeight: 44,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
    marginBottom: SPACE.sm,
  },
  swatchTouch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swatchCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACE.xs,
  },
  bmiBox: {
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    padding: SPACE.sm,
    marginTop: SPACE.xs,
  },
  infoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACE.md,
    borderBottomWidth: HAIRLINE,
    gap: SPACE.sm,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.sm,
  },
  statBox: {
    flex: 1,
    minWidth: 84,
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    padding: SPACE.sm,
  },
  gradeBarsRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
    alignItems: 'flex-end',
  },
  gradeBarItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  gradeBarTrack: {
    width: '100%',
    height: 48,
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  gradeBarFill: {
    width: '100%',
    borderRadius: 6,
  },
  radioList: {
    borderTopWidth: HAIRLINE,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: SPACE.md,
    borderBottomWidth: HAIRLINE,
    gap: SPACE.md,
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
    height: 44,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineBtnFull: {
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtn: {
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collapseHeader: {
    minHeight: 44,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  advancedBody: {
    marginTop: SPACE.sm,
    paddingTop: SPACE.md,
    borderTopWidth: HAIRLINE,
  },
});
