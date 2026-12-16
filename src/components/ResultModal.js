import React from 'react';
import {
  Modal,
  View,
  TouchableOpacity,
  ScrollView,
  Pressable,
  StyleSheet,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GradeBadge, NutrientColumns } from './GradeDisplay';
import { buildGradeSummary } from '../services/nutritionCalculator';
import { useTheme } from '../theme/ThemeContext';
import {
  getGradeBadgeStyle,
  TYPE,
  SPACE,
  RADIUS,
  HAIRLINE,
  formatDecimalId,
} from '../theme';

export default function ResultModal({
  visible,
  result,
  productName,
  isDarkMode = false,
  onSaveAndClose,
  onCloseOnly,
  onEditNumbers = null,
}) {
  const { colors: t, staticColors, isDarkMode: ctxDark } = useTheme(isDarkMode);
  const effectiveDark = isDarkMode !== undefined ? isDarkMode : ctxDark;
  if (!result) return null;

  const {
    sugar,
    sodium,
    fat,
    servingSize,
    packageSize,
    packageSizeAssumed = false,
    totalPackageSugar,
    dailySugarPercent,
    effectiveDailyLimit,
    sugarLevel,
    sodiumLevel,
    fatLevel,
    overallGrade,
    score,
    verification = 'manual',
    fieldDetails = null,
    personalizedAlerts = [],
  } = result;

  const hasServingSize = Number.isFinite(Number(servingSize)) && Number(servingSize) > 0;
  const hasPackageSize = Number.isFinite(Number(packageSize)) && Number(packageSize) > 0;
  const dynamicSummary = buildGradeSummary({
    overallGrade,
    sugarLevel,
    sodiumLevel,
    fatLevel,
  });

  const badge = getGradeBadgeStyle(overallGrade);
  const pillBg = effectiveDark ? badge.tintDark : badge.tintLight;
  const pillText = t.gradeText[overallGrade] || t.text;

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onCloseOnly}>
      <Pressable style={styles.overlay} onPress={onCloseOnly}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.overlay }]} />
        <Pressable style={styles.sheetWrap} onPress={e => e.stopPropagation()}>
          <Animated.View style={[styles.sheet, { backgroundColor: t.surface, borderColor: t.border }]}>
            <View style={styles.topRow}>
              <Animated.Text style={[TYPE.captionMedium, { color: t.muted }]}>
                Langkah 3 dari 3 · Hasil Nutri-Grade
              </Animated.Text>
              <TouchableOpacity
                onPress={onCloseOnly}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Tutup hasil"
              >
                <Animated.Text style={[TYPE.subMedium, { color: t.muted }]}>Tutup</Animated.Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
              <Animated.Text style={[TYPE.h2, { color: t.text }]} numberOfLines={2}>
                {productName || 'Minuman kemasan'}
              </Animated.Text>
              <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: 2, marginBottom: SPACE.lg }]}>
                Nilai gizi per 100 ml
              </Animated.Text>

              {/* Hero Card */}
              <Animated.View style={[styles.heroCard, { backgroundColor: t.bg, borderColor: t.border }]}>
                <GradeBadge grade={overallGrade} size={64} fontSize={32} />
                <View style={styles.flex}>
                  <View style={styles.scoreLine}>
                    <Animated.Text style={[TYPE.h2, { color: t.text }]}>Skor {score} / 100</Animated.Text>
                    <View style={[styles.gradePill, { backgroundColor: pillBg }]}>
                      <Animated.Text style={[TYPE.small, { color: pillText, fontWeight: '600' }]}>
                        Grade {overallGrade}
                      </Animated.Text>
                    </View>
                  </View>
                  <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.xs }]}>
                    {dynamicSummary || result.summary}
                  </Animated.Text>
                </View>
              </Animated.View>

              {/* Auto-calculate verification banner */}
              {verification === 'auto' ? (
                <Animated.View
                  style={[
                    styles.alertCard,
                    {
                      backgroundColor: t.bg,
                      borderColor: t.border,
                      borderLeftColor: staticColors.brand,
                    },
                  ]}
                >
                  <View style={styles.alertHeader}>
                    <Ionicons name="checkmark-circle-outline" size={18} color={staticColors.brand} />
                    <Animated.Text style={[TYPE.subSemi, { color: staticColors.brand, flex: 1 }]}>
                      Dibaca dan diperiksa otomatis (2× baca sama + konfirmasi)
                    </Animated.Text>
                  </View>
                  {fieldDetails ? (
                    <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.xs }]}>
                      {[
                        fieldDetails.servingSize?.rawLine && `Takaran: ${fieldDetails.servingSize.rawLine}`,
                        fieldDetails.sugar?.rawLine && `Gula: ${fieldDetails.sugar.rawLine}`,
                        fieldDetails.sodium?.rawLine && `Natrium: ${fieldDetails.sodium.rawLine}`,
                        fieldDetails.fat?.rawLine && `Lemak: ${fieldDetails.fat.rawLine}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Animated.Text>
                  ) : null}
                  {onEditNumbers ? (
                    <TouchableOpacity
                      onPress={onEditNumbers}
                      style={{ marginTop: SPACE.xs, alignSelf: 'flex-start' }}
                      accessibilityRole="button"
                      accessibilityLabel="Koreksi angka"
                    >
                      <Animated.Text style={[TYPE.captionMedium, { color: t.brand }]}>
                        Koreksi angka
                      </Animated.Text>
                    </TouchableOpacity>
                  ) : null}
                </Animated.View>
              ) : null}

              {/* Personalized Alerts */}
              {personalizedAlerts.map((alert, idx) => {
                const barColor = alert.type === 'danger' ? badge.bg : staticColors.gradeText.C;
                return (
                  <Animated.View
                    key={idx}
                    style={[
                      styles.alertCard,
                      {
                        backgroundColor: t.bg,
                        borderColor: t.border,
                        borderLeftColor: barColor,
                      },
                    ]}
                    accessibilityRole="alert"
                  >
                    <View style={styles.alertHeader}>
                      <Ionicons name="warning-outline" size={18} color={barColor} />
                      <Animated.Text style={[TYPE.subSemi, { color: barColor, flex: 1 }]}>
                        {alert.title}
                      </Animated.Text>
                    </View>
                    <Animated.Text style={[TYPE.caption, { color: t.text, marginTop: SPACE.xs }]}>
                      {alert.message}
                    </Animated.Text>
                  </Animated.View>
                );
              })}

              {/* 3 Nutrients with Level Bars */}
              <Animated.View style={[styles.nutrientsCard, { backgroundColor: t.bg, borderColor: t.border }]}>
                <View style={styles.nutrientsHeaderRow}>
                  <Animated.Text style={[TYPE.captionMedium, { color: t.muted }]}>
                    Per 100 ml
                  </Animated.Text>
                </View>
                <NutrientColumns
                  sugar={sugar}
                  sodium={sodium}
                  fat={fat}
                  sugarLevel={sugarLevel}
                  sodiumLevel={sodiumLevel}
                  fatLevel={fatLevel}
                  isDarkMode={effectiveDark}
                />
                {hasServingSize ? (
                  <Animated.View style={[styles.servingRowWrap, { borderTopColor: t.border }]}>
                    <Animated.Text style={[TYPE.captionMedium, { color: t.muted, marginBottom: SPACE.xs }]}>
                      Per sajian ({servingSize} ml)
                    </Animated.Text>
                    <View style={styles.servingValuesRow}>
                      <Animated.Text style={[TYPE.caption, { color: t.text, flex: 1 }]}>
                        Gula {formatDecimalId((sugar * Number(servingSize)) / 100, 1)} g
                      </Animated.Text>
                      <Animated.Text style={[TYPE.caption, { color: t.text, flex: 1 }]}>
                        Natrium {formatDecimalId((sodium * Number(servingSize)) / 100, 0)} mg
                      </Animated.Text>
                      <Animated.Text style={[TYPE.caption, { color: t.text, flex: 1 }]}>
                        Lemak {formatDecimalId((fat * Number(servingSize)) / 100, 1)} g
                      </Animated.Text>
                    </View>
                  </Animated.View>
                ) : null}
              </Animated.View>

              {/* Whole Package Sugar vs Daily Limit */}
              {typeof totalPackageSugar === 'number' ? (
                <Animated.View style={[styles.packageCard, { backgroundColor: t.bg, borderColor: t.border }]}>
                  <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>
                    Total gula satu kemasan{hasPackageSize ? ` (${packageSize} ml)` : ''}: {formatDecimalId(totalPackageSugar, 1)} g
                  </Animated.Text>
                  {packageSizeAssumed ? (
                    <>
                      <Animated.Text style={[TYPE.caption, { color: t.gradeText.C, marginTop: 2 }]}>
                        (asumsi 1 sajian per kemasan)
                      </Animated.Text>
                      <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
                        Perkiraan (volume kemasan diasumsikan)
                      </Animated.Text>
                    </>
                  ) : null}
                  <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
                    Setara {formatDecimalId(dailySugarPercent ?? 0, 1)}% dari batas harian {effectiveDailyLimit || 50} g.
                  </Animated.Text>
                  {hasPackageSize ? (
                    <Animated.View style={[styles.servingRowWrap, { borderTopColor: t.border }]}>
                      <Animated.Text style={[TYPE.captionMedium, { color: t.muted, marginBottom: SPACE.xs }]}>
                        Total per kemasan ({packageSize} ml)
                      </Animated.Text>
                      <View style={styles.servingValuesRow}>
                        <Animated.Text style={[TYPE.caption, { color: t.text, flex: 1 }]}>
                          Gula {formatDecimalId(totalPackageSugar, 1)} g
                        </Animated.Text>
                        <Animated.Text style={[TYPE.caption, { color: t.text, flex: 1 }]}>
                          Natrium {formatDecimalId((sodium * Number(packageSize)) / 100, 0)} mg
                        </Animated.Text>
                        <Animated.Text style={[TYPE.caption, { color: t.text, flex: 1 }]}>
                          Lemak {formatDecimalId((fat * Number(packageSize)) / 100, 1)} g
                        </Animated.Text>
                      </View>
                    </Animated.View>
                  ) : null}
                </Animated.View>
              ) : null}

              <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.sm }]}>
                Catatan: kriteria pemanis tidak diperiksa (penilaian hanya berdasarkan tabel nilai gizi).
              </Animated.Text>

              <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.md }]}>
                Disclaimer: Informasi ini bersifat edukatif, bukan saran atau diagnosis medis. Pembacaan OCR dapat keliru; selalu periksa label fisik kemasan dan konsultasikan ke tenaga kesehatan bila memiliki diabetes atau hipertensi.
              </Animated.Text>
            </ScrollView>

            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={onCloseOnly}
                accessibilityRole="button"
                accessibilityLabel="Pindai lagi"
              >
                <Animated.Text style={[TYPE.subMedium, { color: t.brand }]}>Pindai lagi</Animated.Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.primaryBtnWrap}
                onPress={onSaveAndClose}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Simpan ke riwayat"
              >
                <Animated.View style={[styles.primaryBtn, { backgroundColor: t.brand }]}>
                  <Animated.Text style={[TYPE.subSemi, { color: t.onBrand }]}>
                    Simpan ke riwayat
                  </Animated.Text>
                </Animated.View>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </Pressable>
      </Pressable>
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
    maxHeight: '90%',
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
  closeBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingLeft: SPACE.md,
  },
  scrollContent: {
    paddingBottom: SPACE.lg,
  },
  heroCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.lg,
    padding: SPACE.lg,
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    marginBottom: SPACE.md,
  },
  scoreLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
    flexWrap: 'wrap',
  },
  gradePill: {
    paddingHorizontal: SPACE.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.control,
  },
  alertCard: {
    borderWidth: HAIRLINE,
    borderLeftWidth: 4,
    padding: SPACE.md,
    borderRadius: RADIUS.card,
    marginBottom: SPACE.md,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  nutrientsCard: {
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    padding: SPACE.md,
    marginBottom: SPACE.md,
  },
  nutrientsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  servingRowWrap: {
    marginTop: SPACE.md,
    paddingTop: SPACE.sm,
    borderTopWidth: HAIRLINE,
  },
  servingValuesRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
  },
  packageCard: {
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    padding: SPACE.md,
  },
  footer: {
    flexDirection: 'row',
    gap: SPACE.sm,
    paddingTop: SPACE.sm,
  },
  secondaryBtn: {
    flex: 1,
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnWrap: {
    flex: 1.6,
  },
  primaryBtn: {
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
