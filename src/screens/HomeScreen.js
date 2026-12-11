import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { getTheme, TYPE, SPACE, RADIUS, HAIRLINE, formatDecimalId } from '../theme';

const FOCUS_LABELS = {
  umum: 'Pola sehat seimbang',
  diabetes: 'Waspada gula (Diabetes)',
  hipertensi: 'Waspada natrium (Hipertensi)',
  lemak: 'Batasi lemak total',
};

export default function HomeScreen({
  userProfile,
  scanHistory,
  isDarkMode = false,
  onNavigateToScan,
}) {
  const t = getTheme(isDarkMode);
  const userName = userProfile?.name || 'Pengguna';
  const healthFocus = userProfile?.healthFocus || 'umum';
  const dailyLimit = Number(userProfile?.dailySugarLimit) > 0 ? Number(userProfile.dailySugarLimit) : 50;
  const safeHistory = Array.isArray(scanHistory) ? scanHistory : [];

  const totalScans = safeHistory.length;
  const safeCount = safeHistory.filter(i => i.overallGrade === 'A' || i.overallGrade === 'B').length;
  const alertCount = safeHistory.filter(i => i.overallGrade === 'C' || i.overallGrade === 'D').length;

  const avgSugar =
    totalScans > 0
      ? safeHistory.reduce((acc, item) => acc + (Number(item.sugar) || 0), 0) / totalScans
      : 0;

  const todayKey = new Date().toISOString().slice(0, 10);
  const todaySugar = safeHistory
    .filter(item => typeof item.timestamp === 'string' && item.timestamp.slice(0, 10) === todayKey)
    .reduce((acc, item) => {
      const pkgSugar = Number(item.totalPackageSugar);
      if (Number.isFinite(pkgSugar)) return acc + pkgSugar;
      const size = Number(item.servingSize) > 0 ? Number(item.servingSize) : 100;
      return acc + ((Number(item.sugar) || 0) * size) / 100;
    }, 0);

  const rawPct = dailyLimit > 0 ? (todaySugar / dailyLimit) * 100 : 0;
  const clampedPct = Math.min(100, Math.max(0, rawPct));
  const barColor =
    rawPct >= 100 ? t.grade.D : rawPct >= 75 ? t.grade.C : t.grade.A;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: t.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Greeting & Focus */}
      <View style={styles.section}>
        <Text style={[TYPE.h1, { color: t.text }]}>Halo, {userName}</Text>
        <Text style={[TYPE.sub, { color: t.muted, marginTop: SPACE.xs }]}>
          Pantauan aktif: {FOCUS_LABELS[healthFocus] || FOCUS_LABELS.umum}
        </Text>
      </View>

      {/* Primary CTA */}
      <TouchableOpacity
        style={[styles.primaryBtn, { backgroundColor: t.text }]}
        onPress={onNavigateToScan}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Pindai minuman kemasan"
      >
        <Text style={[TYPE.bodyMedium, { color: t.bg }]}>Pindai minuman</Text>
      </TouchableOpacity>

      {/* Daily Sugar Progress Bar */}
      <View style={[styles.block, { borderTopColor: t.border }]}>
        <View style={styles.rowBetween}>
          <Text style={[TYPE.subMedium, { color: t.text }]}>Asupan gula hari ini</Text>
          <Text style={[TYPE.subMedium, { color: t.text }]}>
            {formatDecimalId(todaySugar, 1)} / {dailyLimit} g
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: t.surface, borderColor: t.border }]}>
          <View style={[styles.fill, { width: `${clampedPct}%`, backgroundColor: barColor }]} />
        </View>
        <Text style={[TYPE.caption, { color: t.muted }]}>
          {Math.round(rawPct)}% dari target harian Anda (anjuran Kemenkes maksimal 50 g/hari).
        </Text>
      </View>

      {/* Statistics List */}
      <View style={[styles.block, { borderTopColor: t.border }]}>
        <Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.md }]}>
          Ringkasan pindaian
        </Text>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[TYPE.h1, { color: t.text }]}>{totalScans}</Text>
            <Text style={[TYPE.caption, { color: t.muted }]}>Total dicek</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[TYPE.h1, { color: t.grade.A }]}>{safeCount}</Text>
            <Text style={[TYPE.caption, { color: t.muted }]}>Grade A–B</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[TYPE.h1, { color: t.grade.C }]}>{alertCount}</Text>
            <Text style={[TYPE.caption, { color: t.muted }]}>Grade C–D</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[TYPE.h1, { color: t.text }]}>{formatDecimalId(avgSugar, 1)}</Text>
            <Text style={[TYPE.caption, { color: t.muted }]}>Rata gula (g)</Text>
          </View>
        </View>
      </View>

      {/* Short Nutrition Guide */}
      <View style={[styles.block, { borderTopColor: t.border }]}>
        <Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.md }]}>
          Panduan singkat
        </Text>

        <View style={[styles.guideRow, { borderBottomColor: t.border }]}>
          <Text style={[TYPE.subMedium, { color: t.text }]}>Nutri-Grade A–D</Text>
          <Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
            Penilaian per 100 ml minuman siap konsumsi. Grade akhir mengikuti komponen terburuk antara gula, natrium, dan lemak total.
          </Text>
        </View>

        <View style={[styles.guideRow, { borderBottomColor: t.border }]}>
          <Text style={[TYPE.subMedium, { color: t.text }]}>MBDK (Minuman Berpemanis Dalam Kemasan)</Text>
          <Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
            Gula dalam minuman cepat diserap tubuh. Satu botol 350 ml sering menyumbang lebih dari separuh batas gula harian 50 g.
          </Text>
        </View>

        <View style={[styles.guideRow, { borderBottomColor: 'transparent' }]}>
          <Text style={[TYPE.subMedium, { color: t.text }]}>Natrium dan takaran saji</Text>
          <Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
            Natrium adalah kadar garam pada label. Periksa berapa sajian dalam satu kemasan agar tidak terkecoh angka per saji.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SPACE.screen,
    paddingTop: SPACE.xl,
    paddingBottom: 32,
  },
  section: {
    marginBottom: SPACE.lg,
  },
  primaryBtn: {
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.xl,
  },
  block: {
    borderTopWidth: HAIRLINE,
    paddingTop: SPACE.lg,
    marginBottom: SPACE.xl,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: SPACE.sm,
  },
  track: {
    height: 8,
    borderRadius: 4,
    borderWidth: HAIRLINE,
    overflow: 'hidden',
    marginBottom: SPACE.sm,
  },
  fill: {
    height: '100%',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    flex: 1,
  },
  guideRow: {
    paddingVertical: SPACE.md,
    borderBottomWidth: HAIRLINE,
  },
});
