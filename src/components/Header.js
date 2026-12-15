import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { getTheme, TYPE, SPACE, HAIRLINE } from '../theme';

export default function Header({
  userProfile,
  onOpenProfile,
  onOpenHistory,
  isHistoryActive = false,
  isDarkMode,
  onToggleDarkMode,
}) {
  const t = getTheme(isDarkMode);
  const rawName = (userProfile?.name || 'Tamu').trim();
  const shortName = rawName.split(/\s+/)[0] || rawName;

  return (
    <View style={[styles.container, { backgroundColor: t.surface, borderBottomColor: t.border }]}>
      <View style={styles.brandRow}>
        <MaterialCommunityIcons name="cup-water" size={20} color={t.brand} />
        <Text style={[TYPE.h2, { color: t.text }]} numberOfLines={1}>
          NutriSip
        </Text>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.userBtn}
          onPress={onOpenProfile}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={`Profil ${rawName}`}
        >
          <Text
            style={[TYPE.captionMedium, { color: t.muted }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {shortName}
          </Text>
        </TouchableOpacity>

        {onOpenHistory ? (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onOpenHistory}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Riwayat"
          >
            <Ionicons
              name={isHistoryActive ? 'time' : 'time-outline'}
              size={20}
              color={isHistoryActive ? t.brand : t.text}
            />
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onOpenProfile}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Pengaturan profil"
        >
          <Ionicons name="settings-outline" size={20} color={t.text} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={onToggleDarkMode}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={isDarkMode ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
        >
          <Ionicons
            name={isDarkMode ? 'sunny-outline' : 'moon-outline'}
            size={20}
            color={t.text}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.screen,
    borderBottomWidth: HAIRLINE,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.sm,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 1,
  },
  userBtn: {
    minHeight: 44,
    maxWidth: 100,
    justifyContent: 'center',
    paddingHorizontal: SPACE.sm,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
