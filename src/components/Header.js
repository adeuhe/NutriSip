import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { ThemedView, ThemedText, ThemeToggleButton } from './ThemedViews';
import { TYPE, SPACE, HAIRLINE } from '../theme';

export default function Header({
  userProfile,
  onOpenProfile,
  onBrandPress,
  isDarkMode: isDarkModeProp,
  onToggleDarkMode,
  guestMode = false,
}) {
  const { isDarkMode: ctxDark, staticColors, toggleTheme } = useTheme(isDarkModeProp);
  const effectiveDark = isDarkModeProp !== undefined ? isDarkModeProp : ctxDark;
  const rawName = (userProfile?.name || 'Tamu').trim();
  const shortName = rawName.split(/\s+/)[0] || rawName;

  return (
    <ThemedView bg="surface" borderColor="border" style={styles.container}>
      <TouchableOpacity
        style={styles.brandRow}
        onPress={onBrandPress}
        activeOpacity={0.72}
        accessibilityRole="button"
        accessibilityLabel="NutriSip"
        accessibilityHint={guestMode ? 'Kembali ke landing page' : 'Buka Beranda'}
      >
        <MaterialCommunityIcons name="cup-water" size={20} color={staticColors.brand} />
        <ThemedText color="text" style={TYPE.h2} numberOfLines={1}>
          NutriSip
        </ThemedText>
      </TouchableOpacity>

      <View style={styles.actions}>
        {!guestMode ? (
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
        ) : null}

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
    minHeight: 44,
    paddingHorizontal: SPACE.xs,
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
});
