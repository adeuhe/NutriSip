import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { ThemedView, ThemedText, ThemedIcon, ThemeToggleButton } from './ThemedViews';
import { TYPE, SPACE, HAIRLINE } from '../theme';

export default function Header({
  userProfile,
  onOpenProfile,
  onOpenHistory,
  isHistoryActive = false,
  isDarkMode: isDarkModeProp,
  onToggleDarkMode,
  onLogin,
}) {
  const { isDarkMode: ctxDark, staticColors, toggleTheme } = useTheme(isDarkModeProp);
  const effectiveDark = isDarkModeProp !== undefined ? isDarkModeProp : ctxDark;
  const rawName = (userProfile?.name || 'Tamu').trim();
  const shortName = rawName.split(/\s+/)[0] || rawName;

  return (
    <ThemedView bg="surface" borderColor="border" style={styles.container}>
      <View style={styles.brandRow}>
        <MaterialCommunityIcons name="cup-water" size={20} color={staticColors.brand} />
        <ThemedText color="text" style={TYPE.h2} numberOfLines={1}>
          NutriSip
        </ThemedText>
      </View>

      <View style={styles.actions}>
        {onLogin ? (
          <TouchableOpacity
            style={styles.loginBtn}
            onPress={onLogin}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Masuk atau daftar akun"
          >
            <ThemedText color="brand" style={TYPE.captionMedium}>
              Masuk
            </ThemedText>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.userBtn}
            onPress={onOpenProfile}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`Profil ${rawName}`}
          >
            <ThemedText
              color="muted"
              style={TYPE.captionMedium}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {shortName}
            </ThemedText>
          </TouchableOpacity>
        )}

        {onOpenHistory ? (
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onOpenHistory}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Riwayat"
          >
            <ThemedIcon
              name={isHistoryActive ? 'time' : 'time-outline'}
              size={20}
              colorKey={isHistoryActive ? 'brand' : 'text'}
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
          <ThemedIcon name="settings-outline" size={20} colorKey="text" />
        </TouchableOpacity>

        <ThemeToggleButton
          isDarkMode={effectiveDark}
          onPress={onToggleDarkMode || toggleTheme}
        />
      </View>
    </ThemedView>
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
  loginBtn: {
    minHeight: 44,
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
