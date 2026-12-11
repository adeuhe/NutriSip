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
import {
  getTheme,
  TYPE,
  SPACE,
  RADIUS,
  HAIRLINE,
  formatDecimalId,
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
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'lowestScore'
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
    const gradeColor = t.grade[item.overallGrade] || t.muted;
    const sugarWarn = item.sugarLevel === 'C' || item.sugarLevel === 'D';
    const sodiumWarn = item.sodiumLevel === 'C' || item.sodiumLevel === 'D';
    const fatWarn = item.fatLevel === 'C' || item.fatLevel === 'D';

    return (
      <View style={[styles.row, { borderBottomColor: t.border }]}>
        <View style={[styles.gradeBadge, { borderColor: gradeColor }]}>
          <Text style={[TYPE.subMedium, { color: gradeColor, fontWeight: '600' }]}>
            {item.overallGrade}
          </Text>
        </View>

        <View style={styles.rowCenter}>
          <Text style={[TYPE.bodyMedium, { color: t.text }]} numberOfLines={2}>
            {item.productName}
          </Text>
          <Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
            {formatDateId(item.timestamp)} ({item.servingSize || 100} ml)
          </Text>

          <View style={styles.nutrientLine}>
            <Text style={[TYPE.caption, { color: sugarWarn ? t.grade[item.sugarLevel] : t.muted }]}>
              Gula {formatDecimalId(item.sugar, 1)} g ({item.sugarLevel})
            </Text>
            <Text style={[TYPE.caption, { color: sodiumWarn ? t.grade[item.sodiumLevel] : t.muted }]}>
              Natrium {formatDecimalId(item.sodium, 0)} mg ({item.sodiumLevel})
            </Text>
            <Text style={[TYPE.caption, { color: fatWarn ? t.grade[item.fatLevel] : t.muted }]}>
              Lemak {formatDecimalId(item.fat, 1)} g ({item.fatLevel})
            </Text>
          </View>
        </View>

        <View style={styles.rowRight}>
          <Text style={[TYPE.subMedium, { color: t.text }]}>{item.score}</Text>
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
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: t.bg }]}>
      <View style={styles.headerBlock}>
        <Text style={[TYPE.h1, { color: t.text }]}>Riwayat</Text>
        <View style={styles.subRow}>
          <Text style={[TYPE.caption, { color: t.muted }]}>
            {filteredHistory.length} produk (per 100 ml)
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

      {/* Search & Sort */}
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
            style={[styles.sortBtn, { borderColor: t.border }]}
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

      {/* Text Filter Tabs */}
      <View style={[styles.filterRow, { borderBottomColor: t.border }]}>
        {['ALL', 'A', 'B', 'C', 'D'].map(grade => {
          const active = selectedFilter === grade;
          return (
            <TouchableOpacity
              key={grade}
              style={[
                styles.filterTab,
                active && { borderBottomWidth: 2, borderBottomColor: t.text },
              ]}
              onPress={() => setSelectedFilter(grade)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  TYPE.subMedium,
                  { color: active ? t.text : t.muted },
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
          <View style={styles.emptyBox}>
            <Text style={[TYPE.bodyMedium, { color: t.text }]}>Belum ada riwayat</Text>
            <Text style={[TYPE.sub, { color: t.muted, textAlign: 'center', marginTop: SPACE.xs }]}>
              Pindai label minuman kemasan untuk menyimpan dan memantau gizinya di sini.
            </Text>
            {onNavigateToScan ? (
              <TouchableOpacity
                style={[styles.emptyBtn, { borderColor: t.border }]}
                onPress={onNavigateToScan}
                accessibilityRole="button"
                accessibilityLabel="Mulai pindai minuman"
              >
                <Text style={[TYPE.subMedium, { color: t.text }]}>Pindai minuman</Text>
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
    borderBottomWidth: HAIRLINE,
    gap: SPACE.lg,
  },
  filterTab: {
    minHeight: 40,
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: SPACE.screen,
    paddingBottom: 32,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: SPACE.md,
    borderBottomWidth: HAIRLINE,
    gap: SPACE.md,
  },
  gradeBadge: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.control,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  rowCenter: {
    flex: 1,
  },
  nutrientLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACE.md,
    marginTop: SPACE.xs,
  },
  rowRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: SPACE.xs,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  emptyBox: {
    paddingVertical: 48,
    paddingHorizontal: SPACE.screen,
    alignItems: 'center',
  },
  emptyBtn: {
    marginTop: SPACE.lg,
    height: 44,
    paddingHorizontal: SPACE.lg,
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
