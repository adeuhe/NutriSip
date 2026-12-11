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
import { getTheme, TYPE, SPACE, RADIUS, HAIRLINE, formatDecimalId } from '../theme';

const GRADE_DESC = {
  A: 'Sangat rendah gula, natrium, dan lemak.',
  B: 'Komposisi gizi masih dalam batas moderat.',
  C: 'Kadar gula atau natrium cukup tinggi, batasi porsi.',
  D: 'Kadar gula, natrium, atau lemak sangat tinggi.',
};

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
    packageSize,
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

  const gradeColor = t.grade[overallGrade] || t.text;

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={onCloseOnly}>
      <Pressable style={[styles.overlay, { backgroundColor: t.overlay }]} onPress={onCloseOnly}>
        <Pressable
          style={[styles.sheet, { backgroundColor: t.bg, borderColor: t.border }]}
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
              Penilaian berdasarkan takaran standar per 100 ml
            </Text>

            {/* Grade & Score Hero */}
            <View style={[styles.heroRow, { borderColor: t.border }]}>
              <View style={[styles.gradeBox, { borderColor: gradeColor }]}>
                <Text style={[styles.gradeLetter, { color: gradeColor }]}>{overallGrade}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={[TYPE.h2, { color: t.text }]}>Skor {score} / 100</Text>
                <Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
                  {GRADE_DESC[overallGrade] || result.summary}
                </Text>
              </View>
            </View>

            {/* Personalized Alerts (most prominent for Diabetes/Hipertensi) */}
            {personalizedAlerts.map((alert, idx) => {
              const barColor = alert.type === 'danger' ? t.danger : t.grade.C;
              return (
                <View
                  key={idx}
                  style={[
                    styles.alertRow,
                    { borderLeftColor: barColor, backgroundColor: t.surface },
                  ]}
                  accessibilityRole="alert"
                >
                  <Text style={[TYPE.subMedium, { color: barColor }]}>{alert.title}</Text>
                  <Text style={[TYPE.caption, { color: t.text, marginTop: 2 }]}>
                    {alert.message}
                  </Text>
                </View>
              );
            })}

            {/* Whole Package Sugar vs Daily Limit */}
            {typeof totalPackageSugar === 'number' ? (
              <View style={[styles.packageRow, { borderColor: t.border }]}>
                <Text style={[TYPE.subMedium, { color: t.text }]}>
                  Total gula satu kemasan ({packageSize || 100} ml): {formatDecimalId(totalPackageSugar, 1)} g
                </Text>
                <Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
                  Setara {formatDecimalId(dailySugarPercent ?? 0, 1)}% dari batas harian {effectiveDailyLimit || 50} g.
                </Text>
              </View>
            ) : null}

            {/* 3 Nutrients per 100 ml */}
            <View style={[styles.table, { borderTopColor: t.border }]}>
              <View style={[styles.tableRow, { borderBottomColor: t.border }]}>
                <Text style={[TYPE.subMedium, { color: t.text }]}>Gula total</Text>
                <Text style={[TYPE.sub, { color: t.grade[sugarLevel] || t.text }]}>
                  {formatDecimalId(sugar, 1)} g / 100 ml (Level {sugarLevel})
                </Text>
              </View>
              <View style={[styles.tableRow, { borderBottomColor: t.border }]}>
                <Text style={[TYPE.subMedium, { color: t.text }]}>Natrium</Text>
                <Text style={[TYPE.sub, { color: t.grade[sodiumLevel] || t.text }]}>
                  {formatDecimalId(sodium, 0)} mg / 100 ml (Level {sodiumLevel})
                </Text>
              </View>
              <View style={[styles.tableRow, { borderBottomColor: t.border }]}>
                <Text style={[TYPE.subMedium, { color: t.text }]}>Lemak total</Text>
                <Text style={[TYPE.sub, { color: t.grade[fatLevel] || t.text }]}>
                  {formatDecimalId(fat, 1)} g / 100 ml (Level {fatLevel})
                </Text>
              </View>
            </View>

            <Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.md }]}>
              Disclaimer: Informasi ini bersifat edukatif, bukan saran atau diagnosis medis. Pembacaan OCR dapat keliru; selalu periksa label fisik kemasan dan konsultasikan ke tenaga kesehatan bila Anda memiliki diabetes atau hipertensi.
            </Text>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.secondaryBtn, { borderColor: t.border }]}
              onPress={onCloseOnly}
              accessibilityRole="button"
              accessibilityLabel="Pindai lagi"
            >
              <Text style={[TYPE.subMedium, { color: t.text }]}>Pindai lagi</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: t.text }]}
              onPress={onSaveAndClose}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Simpan ke riwayat"
            >
              <Text style={[TYPE.subMedium, { color: t.bg }]}>Simpan ke riwayat</Text>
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
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.lg,
    paddingVertical: SPACE.md,
    borderTopWidth: HAIRLINE,
    borderBottomWidth: HAIRLINE,
    marginBottom: SPACE.md,
  },
  gradeBox: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.control,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradeLetter: {
    fontSize: 28,
    fontWeight: '600',
  },
  alertRow: {
    borderLeftWidth: 3,
    paddingVertical: SPACE.md,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.control,
    marginBottom: SPACE.md,
  },
  packageRow: {
    paddingVertical: SPACE.md,
    borderBottomWidth: HAIRLINE,
    marginBottom: SPACE.sm,
  },
  table: {
    borderTopWidth: HAIRLINE,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACE.md,
    borderBottomWidth: HAIRLINE,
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
    borderWidth: HAIRLINE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtn: {
    flex: 1.5,
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
