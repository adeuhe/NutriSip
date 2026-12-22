import React, { useState } from 'react';
import {
  Modal,
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Image,
  Animated,
} from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { isGenericProductName } from '../services/datasetMatcher';
import { AnimatedTextInput } from './ThemedViews';
import { TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

const parseStrictInput = val => {
  const raw = String(val ?? '').trim().replace(',', '.');
  if (!raw || /[eE]/.test(raw) || !/^-?\d+(\.\d+)?$/.test(raw)) return NaN;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : NaN;
};

const formatCalcInput = num => String(Number(num.toFixed(2)));

export default function VerificationModal({
  visible,
  initialData,
  previewImageUri = null,
  isDarkMode = false,
  onClose,
  onRetakePhoto,
  onConfirmCalculation,
}) {
  const { colors: t, staticColors } = useTheme(isDarkMode);
  const [productName, setProductName] = useState(initialData?.productName || '');
  const [servingSize, setServingSize] = useState(
    initialData?.servingSize ? String(initialData.servingSize) : ''
  );
  const [servingsPerContainer, setServingsPerContainer] = useState(
    initialData?.servingsPerContainer ? String(initialData.servingsPerContainer) : ''
  );
  const [packageSize, setPackageSize] = useState(
    initialData?.packageSize ? String(initialData.packageSize) : ''
  );
  const [packageSizeAssumed, setPackageSizeAssumed] = useState(
    Boolean(initialData?.packageSizeAssumed ?? !initialData?.servingsPerContainer)
  );
  const [sugar, setSugar] = useState(
    initialData?.sugar !== null && initialData?.sugar !== undefined ? String(initialData.sugar) : ''
  );
  const [sodium, setSodium] = useState(
    initialData?.sodium !== null && initialData?.sodium !== undefined ? String(initialData.sodium) : ''
  );
  const [fat, setFat] = useState(
    initialData?.fat !== null && initialData?.fat !== undefined ? String(initialData.fat) : ''
  );
  const [prevSyncKey, setPrevSyncKey] = useState(null);
  const [errors, setErrors] = useState({});
  const [focusedField, setFocusedField] = useState(null);
  const [confirmedUnverified, setConfirmedUnverified] = useState({});

  const syncKey = visible ? JSON.stringify(initialData || {}) : null;
  if (visible && syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    setErrors({});
    setConfirmedUnverified({});
    if (initialData) {
      const initServing = parseStrictInput(initialData.servingSize);
      const initCount = parseStrictInput(initialData.servingsPerContainer);
      const initPkg = parseStrictInput(initialData.packageSize);
      const hasServing = Number.isFinite(initServing) && initServing > 0;
      const hasCount = Number.isFinite(initCount) && initCount > 0;
      const hasPkg = Number.isFinite(initPkg) && initPkg > 0;

      setProductName(initialData.productName || '');
      setServingSize(hasServing ? String(initServing) : '');
      if (hasCount) {
        setServingsPerContainer(String(initCount));
        const derivedPkg = hasPkg ? initPkg : hasServing ? Number((initServing * initCount).toFixed(1)) : NaN;
        setPackageSize(Number.isFinite(derivedPkg) && derivedPkg > 0 ? String(derivedPkg) : '');
        setPackageSizeAssumed(Boolean(initialData.packageSizeAssumed));
      } else if (hasPkg && !initialData.packageSizeAssumed) {
        setPackageSize(String(initPkg));
        setServingsPerContainer(hasServing ? formatCalcInput(initPkg / initServing) : '');
        setPackageSizeAssumed(false);
      } else {
        setServingsPerContainer('');
        setPackageSize('');
        setPackageSizeAssumed(true);
      }
      setSugar(
        initialData.sugar !== null && initialData.sugar !== undefined ? String(initialData.sugar) : ''
      );
      setSodium(
        initialData.sodium !== null && initialData.sodium !== undefined ? String(initialData.sodium) : ''
      );
      setFat(
        initialData.fat !== null && initialData.fat !== undefined ? String(initialData.fat) : ''
      );
    }
  }

  const handleServingSizeChange = text => {
    setServingSize(text);
    const s = parseStrictInput(text);
    const c = parseStrictInput(servingsPerContainer);
    const p = parseStrictInput(packageSize);
    if (Number.isFinite(s) && s > 0) {
      if (Number.isFinite(c) && c > 0) {
        setPackageSize(formatCalcInput(s * c));
      } else if (Number.isFinite(p) && p > 0 && !packageSizeAssumed) {
        setServingsPerContainer(formatCalcInput(p / s));
      }
    }
  };

  const handleServingsPerContainerChange = text => {
    setServingsPerContainer(text);
    if (!text.trim()) {
      setPackageSize('');
      setPackageSizeAssumed(true);
      return;
    }
    const c = parseStrictInput(text);
    const s = parseStrictInput(servingSize);
    if (Number.isFinite(c) && c > 0) {
      setPackageSizeAssumed(false);
      if (Number.isFinite(s) && s > 0) {
        setPackageSize(formatCalcInput(s * c));
      }
    }
  };

  const handlePackageSizeChange = text => {
    setPackageSize(text);
    if (!text.trim()) {
      setServingsPerContainer('');
      setPackageSizeAssumed(true);
      return;
    }
    const p = parseStrictInput(text);
    const s = parseStrictInput(servingSize);
    if (Number.isFinite(p) && p > 0) {
      setPackageSizeAssumed(false);
      if (Number.isFinite(s) && s > 0) {
        setServingsPerContainer(formatCalcInput(p / s));
      }
    }
  };

  const validateAll = () => {
    const next = {};
    const trimmedName = productName.trim();
    const sSize = parseStrictInput(servingSize);
    const hasCountInput = servingsPerContainer.trim().length > 0;
    const sCount = hasCountInput ? parseStrictInput(servingsPerContainer) : NaN;
    const hasPkgInput = packageSize.trim().length > 0;
    const pSize = hasPkgInput ? parseStrictInput(packageSize) : sSize;
    const gSugar = parseStrictInput(sugar);
    const mgSodium = parseStrictInput(sodium);
    const gFat = parseStrictInput(fat);

    if (!trimmedName || isGenericProductName(trimmedName)) {
      next.productName = 'Nama produk wajib diisi dan bukan nama generik.';
    }
    if (!Number.isFinite(sSize) || sSize <= 0 || sSize > 5000) {
      next.servingSize = 'Takaran saji harus lebih dari 0 ml (maksimal 5000 ml).';
    }
    if (hasCountInput && (!Number.isFinite(sCount) || sCount <= 0 || sCount > 1000)) {
      next.servingsPerContainer = 'Sajian per kemasan harus lebih dari 0.';
    }
    if (!Number.isFinite(pSize) || pSize <= 0 || pSize > 10000) {
      next.packageSize = 'Volume kemasan harus antara 1 sampai 10000 ml.';
    }
    if (!Number.isFinite(gSugar) || gSugar < 0) {
      next.sugar = 'Gula harus berupa angka 0 atau lebih.';
    }
    if (!Number.isFinite(mgSodium) || mgSodium < 0) {
      next.sodium = 'Natrium harus berupa angka 0 atau lebih.';
    }
    if (!Number.isFinite(gFat) || gFat < 0) {
      next.fat = 'Lemak total harus berupa angka 0 atau lebih.';
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return null;

    const isAssumed = !hasCountInput && !hasPkgInput;
    return {
      productName: trimmedName,
      servingSize: sSize,
      servingsPerContainer: hasCountInput && Number.isFinite(sCount) ? sCount : isAssumed ? null : Number((pSize / sSize).toFixed(2)),
      packageSize: pSize,
      packageSizeAssumed: isAssumed || packageSizeAssumed,
      sugar: gSugar,
      sodium: mgSodium,
      fat: gFat,
      source: initialData?.source || 'manual',
    };
  };

  const handleCalculate = () => {
    const valid = validateAll();
    if (!valid) return;
    onConfirmCalculation(valid);
  };

  const parsedServing = parseStrictInput(servingSize);
  const parsedSugar = parseStrictInput(sugar);
  const fieldDetails = initialData?.fieldDetails || {};
  const isUnverifiedField = key =>
    fieldDetails[key]?.tier === 'UNVERIFIED' && !confirmedUnverified[key];

  const unverifiedPending = ['servingSize', 'sugar', 'sodium', 'fat'].some(isUnverifiedField);

  const canSubmit =
    !unverifiedPending &&
    Boolean(productName.trim()) &&
    Boolean(servingSize.trim()) &&
    Boolean(sugar.trim()) &&
    Boolean(sodium.trim()) &&
    Boolean(fat.trim());

  const FIELD_LABELS = {
    servingSize: 'takaran saji',
    sugar: 'gula',
    sodium: 'natrium',
    fat: 'lemak total',
  };
  const readableNames = ['servingSize', 'sugar', 'sodium', 'fat']
    .filter(k => initialData?.[k] !== null && initialData?.[k] !== undefined)
    .map(k => FIELD_LABELS[k]);
  const missingNames = ['servingSize', 'sugar', 'sodium', 'fat']
    .filter(k => initialData?.[k] === null || initialData?.[k] === undefined)
    .map(k => FIELD_LABELS[k]);
  const suspiciousServing = Number.isFinite(parsedServing) && parsedServing > 0 && parsedServing < 50;
  const suspiciousSugar = Number.isFinite(parsedSugar) && parsedSugar > 60;

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <Pressable style={styles.overlay} onPress={onClose}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay }]} />
          <Pressable style={styles.sheetWrap} onPress={e => e.stopPropagation()}>
            <Animated.View style={[styles.sheet, { backgroundColor: t.surface, borderColor: t.border }]}>
              <View style={styles.topRow}>
                <Animated.Text style={[TYPE.captionMedium, { color: t.muted }]}>
                  Langkah 2 dari 3 · Verifikasi angka
                </Animated.Text>
                <TouchableOpacity
                  onPress={onClose}
                  style={styles.closeTextBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Batal verifikasi"
                >
                  <Animated.Text style={[TYPE.subMedium, { color: t.muted }]}>Batal</Animated.Text>
                </TouchableOpacity>
              </View>

              <Animated.Text style={[TYPE.h2, { color: t.text, marginBottom: SPACE.xs }]}>
                Periksa nilai gizi
              </Animated.Text>
              <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.md }]}>
                {initialData?.source === 'dataset'
                  ? 'Nilai referensi, bukan dari foto Anda. Ubah jika berbeda dengan kemasan Anda.'
                  : initialData?.source === 'ocr_incomplete'
                    ? `Terbaca: ${readableNames.join(', ') || '-'}. Tidak terlihat: ${missingNames.join(', ') || '-'}. Foto bagian yang terpotong atau isi manual.`
                    : initialData?.source === 'ocr'
                      ? 'Hasil baca otomatis. Periksa sebelum menghitung grade.'
                      : 'Masukkan nilai gizi per takaran saji dari label kemasan.'}
              </Animated.Text>

              {initialData?.source === 'ocr_incomplete' && onRetakePhoto ? (
                <TouchableOpacity
                  onPress={onRetakePhoto}
                  style={{ marginBottom: SPACE.sm }}
                  accessibilityRole="button"
                  accessibilityLabel="Foto ulang"
                >
                  <Animated.Text style={[TYPE.captionMedium, { color: t.brand }]}>
                    Foto ulang
                  </Animated.Text>
                </TouchableOpacity>
              ) : null}

              {initialData?.crossCheckWarning ? (
                <Animated.Text style={[TYPE.caption, { color: t.gradeText.C, marginBottom: SPACE.sm }]}>
                  {initialData.crossCheckWarning}
                </Animated.Text>
              ) : null}

              <ScrollView
                style={styles.scroll}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {previewImageUri ? (
                  <Image
                    source={{ uri: previewImageUri }}
                    style={[styles.thumb, { borderColor: staticColors.border }]}
                    resizeMode="cover"
                  />
                ) : null}

                <View style={styles.fieldGroup}>
                  <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                    Nama minuman
                  </Animated.Text>
                  <AnimatedTextInput
                    style={[
                      styles.input,
                      {
                        color: t.text,
                        backgroundColor: t.bg,
                        borderColor: focusedField === 'name' ? t.brand : t.border,
                      },
                    ]}
                    value={productName}
                    onChangeText={setProductName}
                    onFocus={() => setFocusedField('name')}
                    onBlur={() => setFocusedField(null)}
                    placeholder="Contoh: Teh melati botol"
                    placeholderTextColor={staticColors.muted}
                    returnKeyType="next"
                    accessibilityLabel="Nama minuman"
                  />
                </View>

                <View style={styles.rowTwo}>
                  <View style={styles.colHalf}>
                    <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                      Takaran saji (ml)
                    </Animated.Text>
                    <AnimatedTextInput
                      style={[
                        styles.input,
                        {
                          color: t.text,
                          backgroundColor: t.bg,
                          borderColor: errors.servingSize
                            ? t.danger
                            : focusedField === 'serving'
                              ? t.brand
                              : suspiciousServing
                                ? t.gradeText.C
                                : t.border,
                        },
                      ]}
                      value={servingSize}
                      onChangeText={handleServingSizeChange}
                      onFocus={() => setFocusedField('serving')}
                      onBlur={() => {
                        setFocusedField(null);
                        validateAll();
                      }}
                      keyboardType="numeric"
                      placeholder="240"
                      placeholderTextColor={staticColors.muted}
                      returnKeyType="next"
                      accessibilityLabel="Takaran saji dalam mililiter"
                    />
                    <Animated.Text style={[TYPE.small, { color: t.muted, marginTop: 4 }]}>
                      Porsi 1× minum di label
                    </Animated.Text>
                  </View>

                  <View style={styles.colHalf}>
                    <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                      Sajian per kemasan
                    </Animated.Text>
                    <AnimatedTextInput
                      style={[
                        styles.input,
                        {
                          color: t.text,
                          backgroundColor: t.bg,
                          borderColor: errors.servingsPerContainer
                            ? t.danger
                            : focusedField === 'servingsCount'
                              ? t.brand
                              : packageSizeAssumed
                                ? t.gradeText.C
                                : t.border,
                        },
                      ]}
                      value={servingsPerContainer}
                      onChangeText={handleServingsPerContainerChange}
                      onFocus={() => setFocusedField('servingsCount')}
                      onBlur={() => {
                        setFocusedField(null);
                        validateAll();
                      }}
                      keyboardType="numeric"
                      placeholder="Contoh: 1.5"
                      placeholderTextColor={staticColors.muted}
                      returnKeyType="next"
                      accessibilityLabel="Sajian per kemasan"
                    />
                    <Animated.Text style={[TYPE.small, { color: t.muted, marginTop: 4 }]}>
                      Jumlah porsi dalam 1 botol
                    </Animated.Text>
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                    Volume kemasan (ml)
                  </Animated.Text>
                  <AnimatedTextInput
                    style={[
                      styles.input,
                      {
                        color: t.text,
                        backgroundColor: t.bg,
                        borderColor: errors.packageSize
                          ? t.danger
                          : focusedField === 'package'
                            ? t.brand
                            : t.border,
                      },
                    ]}
                    value={packageSize}
                    onChangeText={handlePackageSizeChange}
                    onFocus={() => setFocusedField('package')}
                    onBlur={() => {
                      setFocusedField(null);
                      validateAll();
                    }}
                    keyboardType="numeric"
                    placeholder={servingSize ? `${servingSize} (1 sajian)` : '250'}
                    placeholderTextColor={staticColors.muted}
                    returnKeyType="next"
                    accessibilityLabel="Volume kemasan dalam mililiter"
                  />
                  <Animated.Text style={[TYPE.small, { color: t.muted, marginTop: 4 }]}>
                    Isi bersih 1 botol (otomatis menghitung Sajian = Volume ÷ Takaran saji)
                  </Animated.Text>
                </View>

                {packageSizeAssumed ? (
                  <Animated.Text style={[TYPE.caption, { color: t.gradeText.C, marginBottom: SPACE.sm }]}>
                    Sajian per kemasan tidak terbaca, mohon isi sesuai label
                  </Animated.Text>
                ) : null}

                {errors.servingSize ? (
                  <Animated.Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>
                    {errors.servingSize}
                  </Animated.Text>
                ) : suspiciousServing ? (
                  <Animated.Text style={[TYPE.caption, { color: t.gradeText.C, marginBottom: SPACE.sm }]}>
                    Nilai di bawah 50 ml tampak kecil. Untuk minuman serbuk, isi volume air seduhan (mis. 150 ml), bukan berat bubuk.
                  </Animated.Text>
                ) : null}

                {errors.servingsPerContainer ? (
                  <Animated.Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>
                    {errors.servingsPerContainer}
                  </Animated.Text>
                ) : null}

                {errors.packageSize ? (
                  <Animated.Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>
                    {errors.packageSize}
                  </Animated.Text>
                ) : null}

                {/* 3 Nutrients */}
                <Animated.View style={[styles.nutrientTable, { borderTopColor: t.border }]}>
                  <Animated.View style={[styles.nutrientRow, { borderBottomColor: t.border }]}>
                    <View style={styles.flex}>
                      <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Gula (g)</Animated.Text>
                      <Animated.Text style={[TYPE.caption, { color: t.muted }]}>Per takaran saji</Animated.Text>
                      {fieldDetails.sugar?.rawLine ? (
                        <Animated.Text style={[TYPE.small, { color: t.muted, marginTop: 2 }]}>
                          Dibaca dari: {fieldDetails.sugar.rawLine}
                        </Animated.Text>
                      ) : null}
                      {isUnverifiedField('sugar') ? (
                        <TouchableOpacity
                          onPress={() => setConfirmedUnverified(prev => ({ ...prev, sugar: true }))}
                          accessibilityRole="button"
                        >
                          <Animated.Text style={[TYPE.small, { color: t.gradeText.C, marginTop: 2 }]}>
                            Periksa angka ini · Ketuk untuk konfirmasi
                          </Animated.Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    <AnimatedTextInput
                      style={[
                        styles.numInput,
                        {
                          color: t.text,
                          backgroundColor: t.bg,
                          borderColor: errors.sugar
                            ? t.danger
                            : focusedField === 'sugar'
                              ? t.brand
                              : suspiciousSugar || isUnverifiedField('sugar')
                                ? t.gradeText.C
                                : t.border,
                        },
                      ]}
                      value={sugar}
                      onChangeText={val => {
                        setSugar(val);
                        setConfirmedUnverified(prev => ({ ...prev, sugar: true }));
                      }}
                      onFocus={() => setFocusedField('sugar')}
                      onBlur={() => {
                        setFocusedField(null);
                        validateAll();
                      }}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={staticColors.muted}
                      accessibilityLabel="Kadar gula dalam gram"
                    />
                  </Animated.View>
                  {errors.sugar ? (
                    <Animated.Text style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}>
                      {errors.sugar}
                    </Animated.Text>
                  ) : suspiciousSugar ? (
                    <Animated.Text style={[TYPE.caption, { color: t.gradeText.C, marginTop: SPACE.xs }]}>
                      Angka gula tampak sangat tinggi, pastikan sesuai tabel kemasan.
                    </Animated.Text>
                  ) : null}

                  <Animated.View style={[styles.nutrientRow, { borderBottomColor: t.border }]}>
                    <View style={styles.flex}>
                      <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Natrium (mg)</Animated.Text>
                      <Animated.Text style={[TYPE.caption, { color: t.muted }]}>Kadar garam per saji</Animated.Text>
                      {fieldDetails.sodium?.rawLine ? (
                        <Animated.Text style={[TYPE.small, { color: t.muted, marginTop: 2 }]}>
                          Dibaca dari: {fieldDetails.sodium.rawLine}
                        </Animated.Text>
                      ) : null}
                      {isUnverifiedField('sodium') ? (
                        <TouchableOpacity
                          onPress={() => setConfirmedUnverified(prev => ({ ...prev, sodium: true }))}
                          accessibilityRole="button"
                        >
                          <Animated.Text style={[TYPE.small, { color: t.gradeText.C, marginTop: 2 }]}>
                            Periksa angka ini · Ketuk untuk konfirmasi
                          </Animated.Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    <AnimatedTextInput
                      style={[
                        styles.numInput,
                        {
                          color: t.text,
                          backgroundColor: t.bg,
                          borderColor: errors.sodium
                            ? t.danger
                            : focusedField === 'sodium'
                              ? t.brand
                              : isUnverifiedField('sodium')
                                ? t.gradeText.C
                                : t.border,
                        },
                      ]}
                      value={sodium}
                      onChangeText={val => {
                        setSodium(val);
                        setConfirmedUnverified(prev => ({ ...prev, sodium: true }));
                      }}
                      onFocus={() => setFocusedField('sodium')}
                      onBlur={() => {
                        setFocusedField(null);
                        validateAll();
                      }}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={staticColors.muted}
                      accessibilityLabel="Kadar natrium dalam miligram"
                    />
                  </Animated.View>
                  {errors.sodium ? (
                    <Animated.Text style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}>
                      {errors.sodium}
                    </Animated.Text>
                  ) : null}

                  <Animated.View style={[styles.nutrientRow, { borderBottomColor: t.border }]}>
                    <View style={styles.flex}>
                      <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Lemak total (g)</Animated.Text>
                      <Animated.Text style={[TYPE.caption, { color: t.muted }]}>Per takaran saji</Animated.Text>
                      {fieldDetails.fat?.rawLine ? (
                        <Animated.Text style={[TYPE.small, { color: t.muted, marginTop: 2 }]}>
                          Dibaca dari: {fieldDetails.fat.rawLine}
                        </Animated.Text>
                      ) : null}
                      {isUnverifiedField('fat') ? (
                        <TouchableOpacity
                          onPress={() => setConfirmedUnverified(prev => ({ ...prev, fat: true }))}
                          accessibilityRole="button"
                        >
                          <Animated.Text style={[TYPE.small, { color: t.gradeText.C, marginTop: 2 }]}>
                            Periksa angka ini · Ketuk untuk konfirmasi
                          </Animated.Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    <AnimatedTextInput
                      style={[
                        styles.numInput,
                        {
                          color: t.text,
                          backgroundColor: t.bg,
                          borderColor: errors.fat
                            ? t.danger
                            : focusedField === 'fat'
                              ? t.brand
                              : isUnverifiedField('fat')
                                ? t.gradeText.C
                                : t.border,
                        },
                      ]}
                      value={fat}
                      onChangeText={val => {
                        setFat(val);
                        setConfirmedUnverified(prev => ({ ...prev, fat: true }));
                      }}
                      onFocus={() => setFocusedField('fat')}
                      onBlur={() => {
                        setFocusedField(null);
                        validateAll();
                      }}
                      keyboardType="numeric"
                      placeholder="0"
                      placeholderTextColor={staticColors.muted}
                      accessibilityLabel="Kadar lemak total dalam gram"
                    />
                  </Animated.View>
                  {errors.fat ? (
                    <Animated.Text style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}>
                      {errors.fat}
                    </Animated.Text>
                  ) : null}
                </Animated.View>
              </ScrollView>

              <View style={styles.footer}>
                <TouchableOpacity
                  style={styles.secondaryBtnWrap}
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Batal"
                >
                  <Animated.View style={[styles.secondaryBtn, { borderColor: t.border }]}>
                    <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Batal</Animated.Text>
                  </Animated.View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.primaryBtnWrap}
                  onPress={handleCalculate}
                  disabled={!canSubmit}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !canSubmit }}
                  accessibilityLabel="Hitung grade"
                >
                  <Animated.View
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: t.brand, opacity: canSubmit ? 1 : 0.45 },
                    ]}
                  >
                    <Animated.Text style={[TYPE.subSemi, { color: t.onBrand }]}>Hitung grade</Animated.Text>
                  </Animated.View>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheetWrap: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '88%',
  },
  sheet: {
    width: '100%',
    maxHeight: '100%',
    borderTopLeftRadius: RADIUS.modalTop,
    borderTopRightRadius: RADIUS.modalTop,
    borderTopWidth: HAIRLINE,
    paddingHorizontal: SPACE.screen,
    paddingTop: SPACE.lg,
    paddingBottom: SPACE.xl,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACE.sm,
  },
  closeTextBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: SPACE.md,
  },
  scroll: {
    marginBottom: SPACE.lg,
  },
  thumb: {
    width: '100%',
    height: 110,
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    marginBottom: SPACE.md,
  },
  fieldGroup: {
    marginBottom: SPACE.md,
  },
  rowTwo: {
    flexDirection: 'row',
    gap: SPACE.md,
    marginBottom: SPACE.sm,
  },
  colHalf: {
    flex: 1,
  },
  input: {
    height: 44,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.md,
    fontSize: 15,
  },
  nutrientTable: {
    borderTopWidth: HAIRLINE,
    marginTop: SPACE.sm,
  },
  nutrientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACE.md,
    borderBottomWidth: HAIRLINE,
    gap: SPACE.md,
  },
  numInput: {
    width: 96,
    height: 42,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.md,
    textAlign: 'right',
    fontSize: 16,
  },
  footer: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  secondaryBtnWrap: {
    flex: 1,
  },
  secondaryBtn: {
    height: 46,
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnWrap: {
    flex: 2,
  },
  primaryBtn: {
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
