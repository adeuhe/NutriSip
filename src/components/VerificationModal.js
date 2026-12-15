import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Image,
} from 'react-native';
import { getTheme, TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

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
  onConfirmCalculation,
}) {
  const t = getTheme(isDarkMode);
  const [productName, setProductName] = useState(initialData?.productName || 'Minuman kemasan');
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
  const [sugar, setSugar] = useState(String(initialData?.sugar ?? 0));
  const [sodium, setSodium] = useState(String(initialData?.sodium ?? 0));
  const [fat, setFat] = useState(String(initialData?.fat ?? 0));
  const [prevSyncKey, setPrevSyncKey] = useState(null);
  const [errors, setErrors] = useState({});
  const [focusedField, setFocusedField] = useState(null);

  const syncKey = visible ? JSON.stringify(initialData || {}) : null;
  if (visible && syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    setErrors({});
    if (initialData) {
      const initServing = parseStrictInput(initialData.servingSize);
      const initCount = parseStrictInput(initialData.servingsPerContainer);
      const initPkg = parseStrictInput(initialData.packageSize);
      const hasServing = Number.isFinite(initServing) && initServing > 0;
      const hasCount = Number.isFinite(initCount) && initCount > 0;
      const hasPkg = Number.isFinite(initPkg) && initPkg > 0;

      setProductName(initialData.productName || 'Minuman kemasan');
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
      setSugar(String(initialData.sugar ?? 0));
      setSodium(String(initialData.sodium ?? 0));
      setFat(String(initialData.fat ?? 0));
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
    const sSize = parseStrictInput(servingSize);
    const hasCountInput = servingsPerContainer.trim().length > 0;
    const sCount = hasCountInput ? parseStrictInput(servingsPerContainer) : NaN;
    const hasPkgInput = packageSize.trim().length > 0;
    const pSize = hasPkgInput ? parseStrictInput(packageSize) : sSize;
    const gSugar = parseStrictInput(sugar);
    const mgSodium = parseStrictInput(sodium);
    const gFat = parseStrictInput(fat);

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
      productName: productName.trim() || 'Minuman kemasan',
      servingSize: sSize,
      servingsPerContainer: hasCountInput && Number.isFinite(sCount) ? sCount : isAssumed ? null : Number((pSize / sSize).toFixed(2)),
      packageSize: pSize,
      packageSizeAssumed: isAssumed || packageSizeAssumed,
      sugar: gSugar,
      sodium: mgSodium,
      fat: gFat,
    };
  };

  const handleCalculate = () => {
    const valid = validateAll();
    if (!valid) return;
    onConfirmCalculation(valid);
  };

  const parsedServing = parseStrictInput(servingSize);
  const parsedSugar = parseStrictInput(sugar);
  const suspiciousServing = Number.isFinite(parsedServing) && parsedServing > 0 && parsedServing < 50;
  const suspiciousSugar = Number.isFinite(parsedSugar) && parsedSugar > 60;

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <Pressable style={[styles.overlay, { backgroundColor: t.overlay }]} onPress={onClose}>
          <Pressable
            style={[styles.sheet, { backgroundColor: t.surface, borderColor: t.border }]}
            onPress={e => e.stopPropagation()}
          >
            <View style={styles.topRow}>
              <Text style={[TYPE.captionMedium, { color: t.muted }]}>
                Langkah 2 dari 3 · Verifikasi angka
              </Text>
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeTextBtn}
                accessibilityRole="button"
                accessibilityLabel="Batal verifikasi"
              >
                <Text style={[TYPE.subMedium, { color: t.muted }]}>Batal</Text>
              </TouchableOpacity>
            </View>

            <Text style={[TYPE.h2, { color: t.text, marginBottom: SPACE.xs }]}>
              Periksa nilai gizi
            </Text>
            <Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.md }]}>
              {initialData?.source === 'dataset'
                ? 'Nilai diambil dari daftar referensi minuman. Ubah jika berbeda dengan kemasan Anda.'
                : initialData?.source === 'ocr' && initialData?.isTableVisible === false
                  ? 'Tabel nilai gizi tidak terbaca di foto. Isi atau periksa angka di bawah.'
                  : initialData?.source === 'ocr'
                    ? 'Hasil baca otomatis. Periksa sebelum menghitung grade.'
                    : 'Masukkan nilai gizi per takaran saji dari label kemasan.'}
            </Text>

            <ScrollView
              style={styles.scroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {previewImageUri ? (
                <Image
                  source={{ uri: previewImageUri }}
                  style={[styles.thumb, { borderColor: t.border }]}
                  resizeMode="cover"
                />
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                  Nama minuman
                </Text>
                <TextInput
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
                  placeholderTextColor={t.muted}
                  returnKeyType="next"
                  accessibilityLabel="Nama minuman"
                />
              </View>

              <View style={styles.rowTwo}>
                <View style={styles.colHalf}>
                  <Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                    Takaran saji (ml)
                  </Text>
                  <TextInput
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
                    placeholderTextColor={t.muted}
                    returnKeyType="next"
                    accessibilityLabel="Takaran saji dalam mililiter"
                  />
                </View>

                <View style={styles.colHalf}>
                  <Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                    Sajian per kemasan
                  </Text>
                  <TextInput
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
                    placeholderTextColor={t.muted}
                    returnKeyType="next"
                    accessibilityLabel="Sajian per kemasan"
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
                  Volume kemasan (ml)
                </Text>
                <TextInput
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
                  placeholderTextColor={t.muted}
                  returnKeyType="next"
                  accessibilityLabel="Volume kemasan dalam mililiter"
                />
              </View>

              {packageSizeAssumed ? (
                <Text style={[TYPE.caption, { color: t.gradeText.C, marginBottom: SPACE.sm }]}>
                  Sajian per kemasan tidak terbaca, mohon isi sesuai label
                </Text>
              ) : null}

              {errors.servingSize ? (
                <Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>
                  {errors.servingSize}
                </Text>
              ) : suspiciousServing ? (
                <Text style={[TYPE.caption, { color: t.gradeText.C, marginBottom: SPACE.sm }]}>
                  Nilai di bawah 50 ml tampak kecil. Untuk minuman serbuk, isi volume air seduhan (mis. 150 ml), bukan berat bubuk.
                </Text>
              ) : null}

              {errors.servingsPerContainer ? (
                <Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>
                  {errors.servingsPerContainer}
                </Text>
              ) : null}

              {errors.packageSize ? (
                <Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>
                  {errors.packageSize}
                </Text>
              ) : null}

              {/* 3 Nutrients */}
              <View style={[styles.nutrientTable, { borderTopColor: t.border }]}>
                <View style={[styles.nutrientRow, { borderBottomColor: t.border }]}>
                  <View style={styles.flex}>
                    <Text style={[TYPE.subMedium, { color: t.text }]}>Gula (g)</Text>
                    <Text style={[TYPE.caption, { color: t.muted }]}>Per takaran saji</Text>
                  </View>
                  <TextInput
                    style={[
                      styles.numInput,
                      {
                        color: t.text,
                        backgroundColor: t.bg,
                        borderColor: errors.sugar
                          ? t.danger
                          : focusedField === 'sugar'
                            ? t.brand
                            : suspiciousSugar
                              ? t.gradeText.C
                              : t.border,
                      },
                    ]}
                    value={sugar}
                    onChangeText={setSugar}
                    onFocus={() => setFocusedField('sugar')}
                    onBlur={() => {
                      setFocusedField(null);
                      validateAll();
                    }}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={t.muted}
                    accessibilityLabel="Kadar gula dalam gram"
                  />
                </View>
                {errors.sugar ? (
                  <Text style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}>
                    {errors.sugar}
                  </Text>
                ) : suspiciousSugar ? (
                  <Text style={[TYPE.caption, { color: t.gradeText.C, marginTop: SPACE.xs }]}>
                    Angka gula tampak sangat tinggi, pastikan sesuai tabel kemasan.
                  </Text>
                ) : null}

                <View style={[styles.nutrientRow, { borderBottomColor: t.border }]}>
                  <View style={styles.flex}>
                    <Text style={[TYPE.subMedium, { color: t.text }]}>Natrium (mg)</Text>
                    <Text style={[TYPE.caption, { color: t.muted }]}>Kadar garam per saji</Text>
                  </View>
                  <TextInput
                    style={[
                      styles.numInput,
                      {
                        color: t.text,
                        backgroundColor: t.bg,
                        borderColor: errors.sodium
                          ? t.danger
                          : focusedField === 'sodium'
                            ? t.brand
                            : t.border,
                      },
                    ]}
                    value={sodium}
                    onChangeText={setSodium}
                    onFocus={() => setFocusedField('sodium')}
                    onBlur={() => {
                      setFocusedField(null);
                      validateAll();
                    }}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={t.muted}
                    accessibilityLabel="Kadar natrium dalam miligram"
                  />
                </View>
                {errors.sodium ? (
                  <Text style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}>
                    {errors.sodium}
                  </Text>
                ) : null}

                <View style={[styles.nutrientRow, { borderBottomColor: t.border }]}>
                  <View style={styles.flex}>
                    <Text style={[TYPE.subMedium, { color: t.text }]}>Lemak total (g)</Text>
                    <Text style={[TYPE.caption, { color: t.muted }]}>Per takaran saji</Text>
                  </View>
                  <TextInput
                    style={[
                      styles.numInput,
                      {
                        color: t.text,
                        backgroundColor: t.bg,
                        borderColor: errors.fat
                          ? t.danger
                          : focusedField === 'fat'
                            ? t.brand
                            : t.border,
                      },
                    ]}
                    value={fat}
                    onChangeText={setFat}
                    onFocus={() => setFocusedField('fat')}
                    onBlur={() => {
                      setFocusedField(null);
                      validateAll();
                    }}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={t.muted}
                    accessibilityLabel="Kadar lemak total dalam gram"
                  />
                </View>
                {errors.fat ? (
                  <Text style={[TYPE.caption, { color: t.danger, marginTop: SPACE.xs }]}>
                    {errors.fat}
                  </Text>
                ) : null}
              </View>
            </ScrollView>

            <View style={styles.footer}>
              <TouchableOpacity
                style={[styles.secondaryBtn, { borderColor: t.border }]}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Batal"
              >
                <Text style={[TYPE.subMedium, { color: t.text }]}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: t.brand }]}
                onPress={handleCalculate}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Hitung grade"
              >
                <Text style={[TYPE.subSemi, { color: t.onBrand }]}>Hitung grade</Text>
              </TouchableOpacity>
            </View>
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
  sheet: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '88%',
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
  secondaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flex: 2,
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
