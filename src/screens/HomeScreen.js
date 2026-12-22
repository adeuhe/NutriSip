import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  AppState,
  Animated,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getDailyTotals, getLocalDateKey } from '../services/dailyIntake';
import { useTheme } from '../theme/ThemeContext';
import {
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
  const { colors: t, staticColors } = useTheme(isDarkMode);
  const [, setForegroundTick] = useState(0);

  useEffect(() => {
    if (!AppState?.addEventListener) return undefined;
    const sub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        setForegroundTick(tick => tick + 1);
      }
    });
    return () => sub?.remove?.();
  }, []);

  const nowDate = new Date();
  const todayKey = getLocalDateKey(nowDate);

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

  const dailyTotals = getDailyTotals(safeHistory, 7, nowDate);
  const todayEntry = dailyTotals.find(d => d.dateKey === todayKey) || dailyTotals[dailyTotals.length - 1];
  const todaySugar = todayEntry ? todayEntry.totalSugar : 0;

  const rawPct = dailyLimit > 0 ? (todaySugar / dailyLimit) * 100 : 0;
  const clampedPct = Math.min(100, Math.max(0, rawPct));
  const barColor =
    rawPct >= 100 ? GRADE_PALETTE.D.bg : rawPct >= 75 ? GRADE_PALETTE.C.bg : t.brand;

  return (
    <Animated.View style={[styles.container, { backgroundColor: t.bg }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Greeting */}
        <View style={styles.greeting}>
          <Animated.Text style={[TYPE.h1, { color: t.text }]}>Halo, {userName}</Animated.Text>
          <Animated.Text style={[TYPE.sub, { color: t.muted, marginTop: SPACE.xs }]}>
            Pantauan aktif: {FOCUS_LABELS[healthFocus] || FOCUS_LABELS.umum}
          </Animated.Text>
        </View>

        {/* Primary CTA */}
        <TouchableOpacity
          onPress={onNavigateToScan}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Pindai minuman kemasan"
        >
          <Animated.View style={[styles.primaryBtn, { backgroundColor: t.brand }]}>
            <Animated.Text style={[TYPE.bodyMedium, { color: t.onBrand, fontWeight: '600' }]}>
              Pindai minuman
            </Animated.Text>
          </Animated.View>
        </TouchableOpacity>

        {/* Daily Sugar Progress Card */}
        <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <View style={styles.rowBetween}>
            <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>Asupan gula hari ini</Animated.Text>
            <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>
              {formatDecimalId(todaySugar, 1)} / {dailyLimit} g
            </Animated.Text>
          </View>
          <Animated.View style={[styles.track, { backgroundColor: t.surfaceMuted }]}>
            <View style={[styles.fill, { width: `${clampedPct}%`, backgroundColor: barColor }]} />
          </Animated.View>
          <Animated.Text style={[TYPE.caption, { color: t.muted }]}>
            {todaySugar <= 0
              ? 'Belum ada minuman yang disimpan hari ini. Pindai minuman untuk mulai mencatat.'
              : `${Math.round(rawPct)}% dari target harian Anda (anjuran Kemenkes maksimal ${dailyLimit} g/hari).`}
          </Animated.Text>

          {rawPct >= 80 ? (
            <View
              style={[
                styles.sugarAlertBox,
                {
                  backgroundColor: rawPct >= 100 ? '#fef2f2' : '#fefce8',
                  borderColor: rawPct >= 100 ? '#fecaca' : '#fde047',
                },
              ]}
            >
              <Animated.Text
                style={[
                  TYPE.captionMedium,
                  { color: rawPct >= 100 ? '#b91c1c' : '#854d0e' },
                ]}
              >
                {rawPct >= 100
                  ? `Batas gula harian terlampaui! (${formatDecimalId(todaySugar, 1)} g / ${dailyLimit} g)`
                  : `Hampir mencapai batas gula harian (${Math.round(rawPct)}% dari ${dailyLimit} g)`}
              </Animated.Text>
            </View>
          ) : null}

          {/* Mini-tren 7 hari terakhir */}
          <Animated.View style={[styles.trendWrap, { borderTopColor: t.border }]}>
            <Animated.Text style={[TYPE.small, { color: t.muted, marginBottom: SPACE.sm }]}>
              Tren 7 hari terakhir
            </Animated.Text>
            <View style={styles.trendBarsRow}>
              {dailyTotals.map(day => {
                const dayPct = dailyLimit > 0 ? (day.totalSugar / dailyLimit) * 100 : 0;
                const barPct = Math.min(100, Math.max(0, dayPct));
                const dayColor =
                  dayPct >= 100
                    ? GRADE_PALETTE.D.bg
                    : dayPct >= 75
                      ? GRADE_PALETTE.C.bg
                      : day.isToday
                        ? staticColors.brand
                        : staticColors.muted;
                return (
                  <View key={day.dateKey} style={styles.trendCol}>
                    <Animated.View style={[styles.trendTrack, { backgroundColor: t.surfaceMuted }]}>
                      <View
                        style={[
                          styles.trendFill,
                          {
                            height: day.totalSugar > 0 ? `${Math.max(8, barPct)}%` : '0%',
                            backgroundColor: dayColor,
                          },
                        ]}
                      />
                    </Animated.View>
                    <Animated.Text
                      style={[
                        TYPE.small,
                        {
                          color: day.isToday ? t.brand : t.muted,
                          fontWeight: day.isToday ? '600' : '400',
                          marginTop: 4,
                        },
                      ]}
                    >
                      {day.shortDayLabel}
                    </Animated.Text>
                  </View>
                );
              })}
            </View>
          </Animated.View>
        </Animated.View>

        {/* Summary Card with A-D Distribution Bar */}
        <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Animated.Text style={[TYPE.subSemi, { color: t.text, marginBottom: SPACE.md }]}>
            Ringkasan pindaian
          </Animated.Text>

          <View style={styles.statsRow}>
            <View style={styles.statCol}>
              <Animated.Text style={[TYPE.h1, { color: t.text }]}>{totalScans}</Animated.Text>
              <Animated.Text style={[TYPE.caption, { color: t.muted }]}>Total dicek</Animated.Text>
            </View>
            <View style={styles.statCol}>
              <Animated.Text style={[TYPE.h1, { color: t.brand }]}>
                {formatDecimalId(avgSugar, 1)} g
              </Animated.Text>
              <Animated.Text style={[TYPE.caption, { color: t.muted }]}>Rata gula / 100 ml</Animated.Text>
            </View>
          </View>

          {/* Horizontal Grade Distribution Bar */}
          <Animated.View style={[styles.distTrack, { backgroundColor: t.surfaceMuted }]}>
            {totalScans > 0 ? (
              <>
                {countA > 0 ? <View style={{ flex: countA, backgroundColor: GRADE_PALETTE.A.bg }} /> : null}
                {countB > 0 ? <View style={{ flex: countB, backgroundColor: GRADE_PALETTE.B.bg }} /> : null}
                {countC > 0 ? <View style={{ flex: countC, backgroundColor: GRADE_PALETTE.C.bg }} /> : null}
                {countD > 0 ? <View style={{ flex: countD, backgroundColor: GRADE_PALETTE.D.bg }} /> : null}
              </>
            ) : null}
          </Animated.View>

          <View style={styles.legendRow}>
            {[
              { g: 'A', c: countA },
              { g: 'B', c: countB },
              { g: 'C', c: countC },
              { g: 'D', c: countD },
            ].map(item => (
              <View key={item.g} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: GRADE_PALETTE[item.g].bg }]} />
                <Animated.Text style={[TYPE.caption, { color: t.muted }]}>
                  {item.g}: {item.c}
                </Animated.Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* MBDK Education Card */}
        <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <View style={styles.eduHeader}>
            <MaterialCommunityIcons name="cup-water" size={18} color={staticColors.brand} />
            <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>
              Tentang Nutri-Grade & MBDK
            </Animated.Text>
          </View>
          <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: SPACE.sm }]}>
            Minuman Berpemanis Dalam Kemasan (MBDK) mengandung gula cair yang cepat diserap tubuh. Nutri-Grade menilai gula, natrium (garam), dan lemak total per 100 ml dari A (terbaik) hingga D (perlu dibatasi).
          </Animated.Text>
        </Animated.View>
      </ScrollView>
    </Animated.View>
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
  trendWrap: {
    marginTop: SPACE.md,
    paddingTop: SPACE.md,
    borderTopWidth: HAIRLINE,
  },
  trendBarsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: SPACE.xs,
  },
  trendCol: {
    flex: 1,
    alignItems: 'center',
  },
  trendTrack: {
    width: 14,
    height: 36,
    borderRadius: 3,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  trendFill: {
    width: '100%',
    borderRadius: 3,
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
  sugarAlertBox: {
    marginTop: SPACE.sm,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
  },
});
