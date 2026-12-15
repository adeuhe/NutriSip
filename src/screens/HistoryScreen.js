import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { storageService } from '../services/storage';
import { ConfirmDialog } from '../components/FeedbackUI';
import { GradeBadge, NutrientColumns } from '../components/GradeDisplay';
import {
  getTheme,
  getGradeBadgeStyle,
  TYPE,
  SPACE,
  RADIUS,
  HAIRLINE,
  formatDateId,
} from '../theme';

export default function HistoryScreen({
  history,
  isDarkMode = false,
  onHistoryUpdated,
  onDeleteItemWithUndo,
  onNavigateToScan,
  onShowToast,
}) {
  const t = getTheme(isDarkMode);
  const [selectedFilter, setSelectedFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const safeHistory = useMemo(() => (Array.isArray(history) ? history : []), [history]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = safeHistory.filter(item => {
      if (selectedFilter !== 'ALL' && item.overallGrade !== selectedFilter) return false;
      if (q && !(item.productName || '').toLowerCase().includes(q)) return false;
      return true;
    });

    if (sortBy === 'lowestScore') {
      return [...list].sort((a, b) => (Number(a.score) || 0) - (Number(b.score) || 0));
    }
    return list;
  }, [safeHistory, selectedFilter, searchQuery, sortBy]);

  const handleConfirmClearAll = async () => {
    setConfirmClearAll(false);
    const updated = await storageService.clearScanHistory();
    onHistoryUpdated(updated);
    if (onShowToast) onShowToast('Semua riwayat dihapus');
  };

  const renderItem = ({ item }) => {
    const badge = getGradeBadgeStyle(item.overallGrade);
    const pillBg = isDarkMode ? badge.tintDark : badge.tintLight;
    const pillText = t.gradeText[item.overallGrade] || t.text;

    return (
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <View style={styles.cardTop}>
          <GradeBadge grade={item.overallGrade} size={36} fontSize={18} />

          <View style={styles.centerInfo}>
            <Text style={[TYPE.bodyMedium, { color: t.text }]} numberOfLines={2}>
              {item.productName}
            </Text>
            <Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
              {formatDateId(item.timestamp)}
              {item.configVersion ? ` · Konfig v${item.configVersion}` : ''}
            </Text>
          </View>

          <View style={styles.rightCol}>
            <View style={[styles.scorePill, { backgroundColor: pillBg }]}>
              <Text style={[TYPE.captionMedium, { color: pillText, fontWeight: '600' }]}>
                {item.score}
              </Text>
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
              <Ionicons name="trash-outline" size={18} color={t.muted} />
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
          isDarkMode={isDarkMode}
        />
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: t.bg }]}>
      <View style={styles.headerBlock}>
        <Text style={[TYPE.h1, { color: t.text }]}>Riwayat</Text>
        <View style={styles.subRow}>
          <Text style={[TYPE.caption, { color: t.muted }]}>
            {filteredHistory.length} produk · Nilai per 100 ml
          </Text>
          {safeHistory.length > 0 ? (
            <TouchableOpacity
              onPress={() => setConfirmClearAll(true)}
              style={styles.clearBtn}
              accessibilityRole="button"
              accessibilityLabel="Hapus semua riwayat"
            >
              <Text style={[TYPE.captionMedium, { color: t.danger }]}>Hapus semua</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {safeHistory.length > 3 ? (
        <View style={styles.searchRow}>
          <TextInput
            style={[
              styles.searchInput,
              { color: t.text, backgroundColor: t.surface, borderColor: t.border },
            ]}
            placeholder="Cari nama minuman..."
            placeholderTextColor={t.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            accessibilityLabel="Cari nama minuman"
          />
          <TouchableOpacity
            style={[styles.sortBtn, { backgroundColor: t.surface, borderColor: t.border }]}
            onPress={() => setSortBy(prev => (prev === 'newest' ? 'lowestScore' : 'newest'))}
            accessibilityRole="button"
            accessibilityLabel="Ubah urutan riwayat"
          >
            <Text style={[TYPE.captionMedium, { color: t.text }]}>
              {sortBy === 'newest' ? 'Terbaru' : 'Skor terendah'}
            </Text>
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
              style={[
                styles.filterPill,
                {
                  backgroundColor: active ? t.brand : t.surface,
                  borderColor: active ? t.brand : t.border,
                },
              ]}
              onPress={() => setSelectedFilter(grade)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  TYPE.captionMedium,
                  { color: active ? t.onBrand : t.muted },
                ]}
              >
                {grade === 'ALL' ? 'Semua' : `Grade ${grade}`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={filteredHistory}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={[styles.emptyBox, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Text style={[TYPE.bodyMedium, { color: t.text }]}>Belum ada riwayat</Text>
            <Text style={[TYPE.sub, { color: t.muted, textAlign: 'center', marginTop: SPACE.xs }]}>
              Pindai label minuman kemasan untuk menyimpan dan memantau gizinya di sini.
            </Text>
            {onNavigateToScan ? (
              <TouchableOpacity
                style={[styles.emptyBtn, { backgroundColor: t.brand }]}
                onPress={onNavigateToScan}
                accessibilityRole="button"
                accessibilityLabel="Mulai pindai minuman"
              >
                <Text style={[TYPE.subMedium, { color: t.onBrand }]}>Pindai minuman</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        }
      />

      <ConfirmDialog
        visible={confirmClearAll}
        title="Hapus semua riwayat?"
        message="Seluruh catatan minuman di perangkat ini akan dihapus permanen."
        confirmLabel="Hapus semua"
        destructive
        isDarkMode={isDarkMode}
        onCancel={() => setConfirmClearAll(false)}
        onConfirm={handleConfirmClearAll}
      />
    </View>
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
