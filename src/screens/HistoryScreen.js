import React, { useMemo, useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  SectionList,
  Animated,
} from 'react-native';
import { storageService } from '../services/storage';
import { groupHistoryByDay, formatDayHeaderLabel } from '../services/dailyIntake';
import { ConfirmDialog } from '../components/FeedbackUI';
import { GradeBadge, NutrientColumns } from '../components/GradeDisplay';
import { AnimatedTextInput, ThemedIcon } from '../components/ThemedViews';
import { useTheme } from '../theme/ThemeContext';
import {
  getGradeBadgeStyle,
  GRADE_PALETTE,
  TYPE,
  SPACE,
  RADIUS,
  HAIRLINE,
  formatDateId,
  formatDecimalId,
} from '../theme';

export default function HistoryScreen({
  history,
  dailyLimit = 50,
  isDarkMode = false,
  onHistoryUpdated,
  onDeleteItemWithUndo,
  onNavigateToScan,
  onShowToast,
}) {
  const { colors: t, staticColors, isDarkMode: ctxDark } = useTheme(isDarkMode);
  const effectiveDark = isDarkMode !== undefined ? isDarkMode : ctxDark;
  const [selectedFilter, setSelectedFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const safeHistory = useMemo(() => (Array.isArray(history) ? history : []), [history]);
  const effectiveLimit = Number(dailyLimit) > 0 ? Number(dailyLimit) : 50;

  const { sections, filteredCount } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const dayGroups = groupHistoryByDay(safeHistory, effectiveLimit);

    const builtSections = dayGroups
      .map(group => {
        const filteredItems = group.items.filter(item => {
          if (selectedFilter !== 'ALL' && item.overallGrade !== selectedFilter) return false;
          if (q && !(item.productName || '').toLowerCase().includes(q)) return false;
          return true;
        });

        const sortedItems =
          sortBy === 'lowestScore'
            ? [...filteredItems].sort((a, b) => (Number(a.score) || 0) - (Number(b.score) || 0))
            : filteredItems;

        return {
          dateKey: group.dateKey,
          title: formatDayHeaderLabel(group.dateKey),
          totalCount: group.items.length,
          totalSugar: group.totalSugar,
          percentOfLimit: group.percentOfLimit,
          data: sortedItems,
        };
      })
      .filter(sec => sec.data.length > 0);

    const totalVisible = builtSections.reduce((acc, sec) => acc + sec.data.length, 0);
    return { sections: builtSections, filteredCount: totalVisible };
  }, [safeHistory, effectiveLimit, selectedFilter, searchQuery, sortBy]);

  const handleConfirmClearAll = async () => {
    setConfirmClearAll(false);
    const updated = await storageService.clearScanHistory();
    onHistoryUpdated(updated);
    if (onShowToast) onShowToast('Semua riwayat dihapus');
  };

  const renderItem = ({ item }) => {
    const badge = getGradeBadgeStyle(item.overallGrade);
    const pillBg = effectiveDark ? badge.tintDark : badge.tintLight;
    const pillText = t.gradeText[item.overallGrade] || t.text;

    return (
      <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <View style={styles.cardTop}>
          <GradeBadge grade={item.overallGrade} size={36} fontSize={18} />

          <View style={styles.centerInfo}>
            <Animated.Text style={[TYPE.bodyMedium, { color: t.text }]} numberOfLines={2}>
              {item.productName}
            </Animated.Text>
            <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
              {formatDateId(item.timestamp)}
              {item.configVersion ? ` · Konfig v${item.configVersion}` : ''}
            </Animated.Text>
          </View>

          <View style={styles.rightCol}>
            <View style={[styles.scorePill, { backgroundColor: pillBg }]}>
              <Animated.Text style={[TYPE.captionMedium, { color: pillText, fontWeight: '600' }]}>
                {item.score}
              </Animated.Text>
            </View>
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => {
                if (onDeleteItemWithUndo) {
                  onDeleteItemWithUndo(item);
                } else {
                  storageService.deleteScanItem(item.id).then(onHistoryUpdated);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={`Hapus ${item.productName}`}
            >
              <ThemedIcon name="trash-outline" size={18} colorKey="muted" />
            </TouchableOpacity>
          </View>
        </View>

        <NutrientColumns
          sugar={item.sugar}
          sodium={item.sodium}
          fat={item.fat}
          sugarLevel={item.sugarLevel}
          sodiumLevel={item.sodiumLevel}
          fatLevel={item.fatLevel}
          isDarkMode={effectiveDark}
        />
      </Animated.View>
    );
  };

  return (
    <Animated.View style={[styles.container, { backgroundColor: t.bg }]}>
      <View style={styles.headerBlock}>
        <Animated.Text style={[TYPE.h1, { color: t.text }]}>Riwayat</Animated.Text>
        <View style={styles.subRow}>
          <Animated.Text style={[TYPE.caption, { color: t.muted }]}>
            {filteredCount} produk · Nilai per 100 ml
          </Animated.Text>
          {safeHistory.length > 0 ? (
            <TouchableOpacity
              onPress={() => setConfirmClearAll(true)}
              style={styles.clearBtn}
              accessibilityRole="button"
              accessibilityLabel="Hapus semua riwayat"
            >
              <Animated.Text style={[TYPE.captionMedium, { color: t.danger }]}>Hapus semua</Animated.Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {safeHistory.length > 3 ? (
        <View style={styles.searchRow}>
          <AnimatedTextInput
            style={[
              styles.searchInput,
              { color: t.text, backgroundColor: t.surface, borderColor: t.border },
            ]}
            placeholder="Cari nama minuman..."
            placeholderTextColor={staticColors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            accessibilityLabel="Cari nama minuman"
          />
          <TouchableOpacity
            onPress={() => setSortBy(prev => (prev === 'newest' ? 'lowestScore' : 'newest'))}
            accessibilityRole="button"
            accessibilityLabel="Ubah urutan riwayat"
          >
            <Animated.View style={[styles.sortBtn, { backgroundColor: t.surface, borderColor: t.border }]}>
              <Animated.Text style={[TYPE.captionMedium, { color: t.text }]}>
                {sortBy === 'newest' ? 'Terbaru' : 'Skor terendah'}
              </Animated.Text>
            </Animated.View>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Filter Pills */}
      <View style={styles.filterRow}>
        {['ALL', 'A', 'B', 'C', 'D'].map(grade => {
          const active = selectedFilter === grade;
          return (
            <TouchableOpacity
              key={grade}
              onPress={() => setSelectedFilter(grade)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Animated.View
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? t.brand : t.surface,
                    borderColor: active ? t.brand : t.border,
                  },
                ]}
              >
                <Animated.Text
                  style={[
                    TYPE.captionMedium,
                    { color: active ? t.onBrand : t.muted },
                  ]}
                >
                  {grade === 'ALL' ? 'Semua' : `Grade ${grade}`}
                </Animated.Text>
              </Animated.View>
            </TouchableOpacity>
          );
        })}
      </View>

      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => {
          const pct = Math.min(100, Math.max(0, section.percentOfLimit));
          const barColor =
            section.percentOfLimit >= 100
              ? GRADE_PALETTE.D.bg
              : section.percentOfLimit >= 75
                ? GRADE_PALETTE.C.bg
                : staticColors.brand;
          return (
            <Animated.View style={[styles.sectionHeader, { backgroundColor: t.bg }]}>
              <View style={styles.sectionTopRow}>
                <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>
                  {section.title} · {section.totalCount} produk
                </Animated.Text>
                <Animated.Text style={[TYPE.captionMedium, { color: t.text }]}>
                  {formatDecimalId(section.totalSugar, 1)} / {effectiveLimit} g · {Math.round(section.percentOfLimit)}%
                </Animated.Text>
              </View>
              <Animated.View style={[styles.sectionTrack, { backgroundColor: t.surfaceMuted }]}>
                <View style={[styles.sectionFill, { width: `${pct}%`, backgroundColor: barColor }]} />
              </Animated.View>
            </Animated.View>
          );
        }}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <Animated.View style={[styles.emptyBox, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Animated.Text style={[TYPE.bodyMedium, { color: t.text }]}>Belum ada riwayat</Animated.Text>
            <Animated.Text style={[TYPE.sub, { color: t.muted, textAlign: 'center', marginTop: SPACE.xs }]}>
              Pindai label minuman kemasan untuk menyimpan dan memantau gizinya di sini.
            </Animated.Text>
            {onNavigateToScan ? (
              <TouchableOpacity
                onPress={onNavigateToScan}
                accessibilityRole="button"
                accessibilityLabel="Mulai pindai minuman"
              >
                <Animated.View style={[styles.emptyBtn, { backgroundColor: t.brand }]}>
                  <Animated.Text style={[TYPE.subMedium, { color: t.onBrand }]}>
                    Pindai minuman
                  </Animated.Text>
                </Animated.View>
              </TouchableOpacity>
            ) : null}
          </Animated.View>
        }
      />

      <ConfirmDialog
        visible={confirmClearAll}
        title="Hapus semua riwayat?"
        message="Seluruh catatan minuman di perangkat ini akan dihapus permanen."
        confirmLabel="Hapus semua"
        destructive
        isDarkMode={effectiveDark}
        onCancel={() => setConfirmClearAll(false)}
        onConfirm={handleConfirmClearAll}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBlock: {
    paddingHorizontal: SPACE.screen,
    paddingTop: SPACE.lg,
    paddingBottom: SPACE.sm,
  },
  subRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  clearBtn: {
    minHeight: 36,
    justifyContent: 'center',
    paddingLeft: SPACE.md,
  },
  searchRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACE.screen,
    gap: SPACE.sm,
    marginBottom: SPACE.sm,
  },
  searchInput: {
    flex: 1,
    height: 40,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.md,
    fontSize: 14,
  },
  sortBtn: {
    height: 40,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACE.screen,
    gap: SPACE.sm,
    marginBottom: SPACE.md,
  },
  filterPill: {
    minHeight: 34,
    paddingHorizontal: SPACE.md,
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: SPACE.screen,
    paddingBottom: 32,
  },
  sectionHeader: {
    paddingTop: SPACE.sm,
    paddingBottom: SPACE.sm,
  },
  sectionTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: SPACE.sm,
    marginBottom: SPACE.xs,
  },
  sectionTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  sectionFill: {
    height: '100%',
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    padding: SPACE.md,
    marginBottom: SPACE.md,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.md,
  },
  centerInfo: {
    flex: 1,
    minWidth: 0,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: SPACE.xs,
  },
  scorePill: {
    paddingHorizontal: SPACE.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.control,
    minWidth: 34,
    alignItems: 'center',
  },
  deleteBtn: {
    width: 44,
    height: 36,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  emptyBox: {
    marginTop: SPACE.md,
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    paddingVertical: 36,
    paddingHorizontal: SPACE.screen,
    alignItems: 'center',
  },
  emptyBtn: {
    marginTop: SPACE.lg,
    height: 44,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
