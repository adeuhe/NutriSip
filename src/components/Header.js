import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

export default function Header({ userProfile, onOpenProfile, isDarkMode, onToggleDarkMode }) {
  const userName = userProfile?.name || 'Tamu';

  return (
    <View style={[styles.container, isDarkMode && styles.containerDark]}>
      <View style={styles.brandContainer}>
        <View style={[styles.logoIcon, isDarkMode && styles.logoIconDark]}>
          <MaterialCommunityIcons name="cup-water" size={24} color={isDarkMode ? '#4ade80' : '#16a34a'} />
        </View>
        <View>
          <Text style={[styles.brandTitle, isDarkMode && styles.brandTitleDark]}>NutriSip</Text>
          <Text style={[styles.brandSubtitle, isDarkMode && styles.brandSubtitleDark]}>
            Pindai Nutrisi Minuman Kemasan
          </Text>
        </View>
      </View>

      <View style={styles.actionsContainer}>
        {/* User Pill Badge */}
        <TouchableOpacity
          style={[styles.userBadge, isDarkMode && styles.userBadgeDark]}
          onPress={onOpenProfile}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Buka profil pengguna"
        >
          <View style={styles.onlineDot} />
          <Text style={[styles.userName, isDarkMode && styles.userNameDark]} numberOfLines={1}>
            {userName}
          </Text>
        </TouchableOpacity>

        {/* Settings button */}
        <TouchableOpacity
          style={[styles.iconButton, isDarkMode && styles.iconButtonDark]}
          onPress={onOpenProfile}
          accessibilityRole="button"
          accessibilityLabel="Pengaturan profil"
        >
          <Ionicons name="settings-outline" size={20} color={isDarkMode ? '#cbd5e1' : '#4b5563'} />
        </TouchableOpacity>

        {/* Dark Mode button */}
        <TouchableOpacity
          style={[styles.iconButton, isDarkMode && styles.iconButtonDark]}
          onPress={onToggleDarkMode}
          accessibilityRole="button"
          accessibilityLabel={isDarkMode ? 'Nonaktifkan mode gelap' : 'Aktifkan mode gelap'}
        >
          <Ionicons
            name={isDarkMode ? 'sunny-outline' : 'moon-outline'}
            size={20}
            color={isDarkMode ? '#fbbf24' : '#4b5563'}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#166534',
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    maxWidth: 110,
    gap: 6,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22c55e',
  },
  userName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  containerDark: {
    backgroundColor: '#1e293b',
    borderBottomColor: '#334155',
  },
  logoIconDark: {
    backgroundColor: '#14532d',
  },
  brandTitleDark: {
    color: '#4ade80',
  },
  brandSubtitleDark: {
    color: '#94a3b8',
  },
  userBadgeDark: {
    backgroundColor: '#334155',
  },
  userNameDark: {
    color: '#f1f5f9',
  },
  iconButtonDark: {
    backgroundColor: '#334155',
  },
});
