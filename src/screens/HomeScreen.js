import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  getTheme,
  GRADE_PALETTE,
  TYPE,
  SPACE,
  RADIUS,
  HAIRLINE,
  formatDecimalId,
} from '../theme';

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
  const countA = safeHistory.filter(i => i.overallGrade === 'A').length;
  const countB = safeHistory.filter(i => i.overallGrade === 'B').length;
  const countC = safeHistory.filter(i => i.overallGrade === 'C').length;
  const countD = safeHistory.filter(i => i.overallGrade === 'D').length;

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
    rawPct >= 100 ? GRADE_PALETTE.D.bg : rawPct >= 75 ? GRADE_PALETTE.C.bg : t.brand;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: t.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Greeting */}
      <View style={styles.greeting}>
        <Text style={[TYPE.h1, { color: t.text }]}>Halo, {userName}</Text>
        <Text style={[TYPE.sub, { color: t.muted, marginTop: SPACE.xs }]}>
          Pantauan aktif: {FOCUS_LABELS[healthFocus] || FOCUS_LABELS.umum}
        </Text>
      </View>

      {/* Primary CTA */}
      <TouchableOpacity
        style={[styles.primaryBtn, { backgroundColor: t.brand }]}
        onPress={onNavigateToScan}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Pindai minuman kemasan"
      >
        <Text style={[TYPE.bodyMedium, { color: t.onBrand, fontWeight: '600' }]}>
          Pindai minuman
        </Text>
      </TouchableOpacity>

      {/* Daily Sugar Progress Card */}
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <View style={styles.rowBetween}>
          <Text style={[TYPE.subSemi, { color: t.text }]}>Asupan gula hari ini</Text>
          <Text style={[TYPE.subSemi, { color: t.text }]}>
            {formatDecimalId(todaySugar, 1)} / {dailyLimit} g
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: t.surfaceMuted }]}>
          <View style={[styles.fill, { width: `${clampedPct}%`, backgroundColor: barColor }]} />
        </View>
        <Text style={[TYPE.caption, { color: t.muted }]}>
          {Math.round(rawPct)}% dari target harian Anda (anjuran Kemenkes maksimal 50 g/hari).
        </Text>
      </View>

      {/* Summary Card with A-D Distribution Bar */}
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <Text style={[TYPE.subSemi, { color: t.text, marginBottom: SPACE.md }]}>
          Ringkasan pindaian
        </Text>

        <View style={styles.statsRow}>
          <View style={styles.statCol}>
            <Text style={[TYPE.h1, { color: t.text }]}>{totalScans}</Text>
            <Text style={[TYPE.caption, { color: t.muted }]}>Total dicek</Text>
          </View>
          <View style={styles.statCol}>
            <Text style={[TYPE.h1, { color: t.brand }]}>{formatDecimalId(avgSugar, 1)} g</Text>
            <Text style={[TYPE.caption, { color: t.muted }]}>Rata gula / 100 ml</Text>
          </View>
        </View>

        {/* Horizontal Grade Distribution Bar */}
        <View style={[styles.distTrack, { backgroundColor: t.surfaceMuted }]}>
          {totalScans > 0 ? (
            <>
              {countA > 0 ? <View style={{ flex: countA, backgroundColor: GRADE_PALETTE.A.bg }} /> : null}
              {countB > 0 ? <View style={{ flex: countB, backgroundColor: GRADE_PALETTE.B.bg }} /> : null}
              {countC > 0 ? <View style={{ flex: countC, backgroundColor: GRADE_PALETTE.C.bg }} /> : null}
              {countD > 0 ? <View style={{ flex: countD, backgroundColor: GRADE_PALETTE.D.bg }} /> : null}
            </>
          ) : null}
        </View>

        <View style={styles.legendRow}>
          {[
            { g: 'A', c: countA },
            { g: 'B', c: countB },
            { g: 'C', c: countC },
            { g: 'D', c: countD },
          ].map(item => (
            <View key={item.g} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: GRADE_PALETTE[item.g].bg }]} />
              <Text style={[TYPE.caption, { color: t.muted }]}>
                {item.g}: {item.c}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* MBDK Education Card */}
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <View style={styles.eduHeader}>
          <MaterialCommunityIcons name="cup-water" size={18} color={t.brand} />
          <Text style={[TYPE.subSemi, { color: t.text }]}>Tentang Nutri-Grade & MBDK</Text>
        </View>
        <Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.sm }]}>
          Minuman Berpemanis Dalam Kemasan (MBDK) mengandung gula cair yang cepat diserap tubuh. Nutri-Grade menilai gula, natrium (garam), dan lemak total per 100 ml dari A (terbaik) hingga D (perlu dibatasi).
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    paddingHorizontal: SPACE.screen,
    paddingTop: SPACE.xl,
    paddingBottom: 32,
  },
  greeting: {
    marginBottom: SPACE.lg,
  },
  primaryBtn: {
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.lg,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    padding: SPACE.lg,
    marginBottom: SPACE.md,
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
    overflow: 'hidden',
    marginBottom: SPACE.sm,
  },
  fill: {
    height: '100%',
  },
  statsRow: {
    flexDirection: 'row',
    gap: SPACE.lg,
    marginBottom: SPACE.md,
  },
  statCol: {
    flex: 1,
  },
  distTrack: {
    height: 8,
    borderRadius: 4,
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: SPACE.sm,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  eduHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
});
