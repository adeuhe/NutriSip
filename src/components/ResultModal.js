import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GradeBadge, NutrientColumns } from './GradeDisplay';
import { buildGradeSummary } from '../services/nutritionCalculator';
import {
  getTheme,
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
}) {
  const t = getTheme(isDarkMode);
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
  const pillBg = isDarkMode ? badge.tintDark : badge.tintLight;
  const pillText = t.gradeText[overallGrade] || t.text;

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onCloseOnly}>
      <Pressable style={[styles.overlay, { backgroundColor: t.overlay }]} onPress={onCloseOnly}>
        <Pressable
          style={[styles.sheet, { backgroundColor: t.surface, borderColor: t.border }]}
          onPress={e => e.stopPropagation()}
        >
          <View style={styles.topRow}>
            <Text style={[TYPE.captionMedium, { color: t.muted }]}>
              Langkah 3 dari 3 · Hasil Nutri-Grade
            </Text>
            <TouchableOpacity
              onPress={onCloseOnly}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Tutup hasil"
            >
              <Text style={[TYPE.subMedium, { color: t.muted }]}>Tutup</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            <Text style={[TYPE.h2, { color: t.text }]} numberOfLines={2}>
              {productName || 'Minuman kemasan'}
            </Text>
            <Text style={[TYPE.caption, { color: t.muted, marginTop: 2, marginBottom: SPACE.lg }]}>
              Nilai gizi per 100 ml
            </Text>

            {/* Hero Card */}
            <View style={[styles.heroCard, { backgroundColor: t.bg, borderColor: t.border }]}>
              <GradeBadge grade={overallGrade} size={64} fontSize={32} />
              <View style={styles.flex}>
                <View style={styles.scoreLine}>
                  <Text style={[TYPE.h2, { color: t.text }]}>Skor {score} / 100</Text>
                  <View style={[styles.gradePill, { backgroundColor: pillBg }]}>
                    <Text style={[TYPE.small, { color: pillText, fontWeight: '600' }]}>
                      Grade {overallGrade}
                    </Text>
                  </View>
                </View>
                <Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.xs }]}>
                  {dynamicSummary || result.summary}
                </Text>
              </View>
            </View>

            {/* Personalized Alerts */}
            {personalizedAlerts.map((alert, idx) => {
              const barColor = alert.type === 'danger' ? badge.bg : t.gradeText.C;
              return (
                <View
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
                    <Text style={[TYPE.subSemi, { color: barColor, flex: 1 }]}>
                      {alert.title}
                    </Text>
                  </View>
                  <Text style={[TYPE.caption, { color: t.text, marginTop: SPACE.xs }]}>
                    {alert.message}
                  </Text>
                </View>
              );
            })}

            {/* 3 Nutrients with Level Bars */}
            <View style={[styles.nutrientsCard, { backgroundColor: t.bg, borderColor: t.border }]}>
              <View style={styles.nutrientsHeaderRow}>
                <Text style={[TYPE.captionMedium, { color: t.muted }]}>
                  Per 100 ml
                </Text>
              </View>
              <NutrientColumns
                sugar={sugar}
                sodium={sodium}
                fat={fat}
                sugarLevel={sugarLevel}
                sodiumLevel={sodiumLevel}
                fatLevel={fatLevel}
                isDarkMode={isDarkMode}
              />
              {hasServingSize ? (
                <View style={[styles.servingRowWrap, { borderTopColor: t.border }]}>
                  <Text style={[TYPE.captionMedium, { color: t.muted, marginBottom: SPACE.xs }]}>
                    Per sajian ({servingSize} ml)
                  </Text>
                  <View style={styles.servingValuesRow}>
                    <Text style={[TYPE.caption, { color: t.text, flex: 1 }]}>
                      Gula {formatDecimalId((sugar * Number(servingSize)) / 100, 1)} g
                    </Text>
                    <Text style={[TYPE.caption, { color: t.text, flex: 1 }]}>
                      Natrium {formatDecimalId((sodium * Number(servingSize)) / 100, 0)} mg
                    </Text>
                    <Text style={[TYPE.caption, { color: t.text, flex: 1 }]}>
                      Lemak {formatDecimalId((fat * Number(servingSize)) / 100, 1)} g
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>

            {/* Whole Package Sugar vs Daily Limit */}
            {typeof totalPackageSugar === 'number' ? (
              <View style={[styles.packageCard, { backgroundColor: t.bg, borderColor: t.border }]}>
                <Text style={[TYPE.subSemi, { color: t.text }]}>
                  Total gula satu kemasan{hasPackageSize ? ` (${packageSize} ml)` : ''}: {formatDecimalId(totalPackageSugar, 1)} g
                </Text>
                {packageSizeAssumed ? (
                  <Text style={[TYPE.caption, { color: t.gradeText.C, marginTop: 2 }]}>
                    (asumsi 1 sajian per kemasan)
                  </Text>
                ) : null}
                <Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
                  Setara {formatDecimalId(dailySugarPercent ?? 0, 1)}% dari batas harian {effectiveDailyLimit || 50} g.
                </Text>
              </View>
            ) : null}

            <Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.sm }]}>
              Catatan: kriteria pemanis tidak diperiksa (penilaian hanya berdasarkan tabel nilai gizi).
            </Text>

            <Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.md }]}>
              Disclaimer: Informasi ini bersifat edukatif, bukan saran atau diagnosis medis. Pembacaan OCR dapat keliru; selalu periksa label fisik kemasan dan konsultasikan ke tenaga kesehatan bila memiliki diabetes atau hipertensi.
            </Text>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.secondaryBtn]}
              onPress={onCloseOnly}
              accessibilityRole="button"
              accessibilityLabel="Pindai lagi"
            >
              <Text style={[TYPE.subMedium, { color: t.brand }]}>Pindai lagi</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: t.brand }]}
              onPress={onSaveAndClose}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Simpan ke riwayat"
            >
              <Text style={[TYPE.subSemi, { color: t.onBrand }]}>Simpan ke riwayat</Text>
            </TouchableOpacity>
          </View>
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
  sheet: {
    width: '100%',
    maxWidth: 430,
    maxHeight: '90%',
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
  primaryBtn: {
    flex: 1.6,
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
