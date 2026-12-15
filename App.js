import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  Platform,
  BackHandler,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { storageService } from './src/services/storage';
import { DEFAULT_NUTRI_CONFIG } from './src/services/nutritionCalculator';
import { getCachedConfig, syncRemoteConfig } from './src/services/configService';
import { getTheme, TYPE, SPACE, RADIUS, HAIRLINE } from './src/theme';
import { ToastBar } from './src/components/FeedbackUI';

// Screens & Components
import OnboardingScreen from './src/screens/OnboardingScreen';
import Header from './src/components/Header';
import HomeScreen from './src/screens/HomeScreen';
import ScannerScreen from './src/screens/ScannerScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import ProfileScreen from './src/screens/ProfileScreen';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [userProfile, setUserProfile] = useState(null);
  const [scanHistory, setScanHistory] = useState([]);
  const [activeTab, setActiveTab] = useState('scan');
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [activeConfig, setActiveConfig] = useState(DEFAULT_NUTRI_CONFIG);

  const [toast, setToast] = useState({ visible: false, message: '', actionLabel: null, onAction: null });
  const toastTimerRef = useRef(null);

  const showToast = (message, actionLabel = null, onAction = null) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ visible: true, message, actionLabel, onAction });
    toastTimerRef.current = setTimeout(() => {
      setToast({ visible: false, message: '', actionLabel: null, onAction: null });
    }, 4000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadAppData = async () => {
    const [profile, history, darkPref] = await Promise.all([
      storageService.getUserProfile(),
      storageService.getScanHistory(),
      storageService.getDarkMode(),
    ]);
    setUserProfile(profile);
    setScanHistory(history);
    setIsDarkMode(Boolean(darkPref));
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      storageService.getUserProfile(),
      storageService.getScanHistory(),
      storageService.getDarkMode(),
      getCachedConfig(),
    ]).then(([profile, history, darkPref, cachedCfg]) => {
      if (!active) return;
      setUserProfile(profile);
      setScanHistory(history);
      setIsDarkMode(Boolean(darkPref));
      setActiveConfig(cachedCfg || DEFAULT_NUTRI_CONFIG);
      setLoading(false);

      // Sinkronisasi remote di latar belakang tanpa menunda UI
      syncRemoteConfig()
        .then(res => {
          if (active && res?.config) {
            setActiveConfig(res.config);
          }
        })
        .catch(() => {});
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeTab !== 'scan') {
        setActiveTab('scan');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeTab]);

  const handleToggleDarkMode = async () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    await storageService.saveDarkMode(next);
  };

  const handleOnboardingComplete = newProfile => {
    setUserProfile(newProfile);
    setActiveTab('scan');
    showToast('Profil tersimpan');
  };

  const handleHistoryUpdated = newHistory => {
    setScanHistory(newHistory);
  };

  const handleDeleteHistoryItem = async item => {
    const updated = await storageService.deleteScanItem(item.id);
    setScanHistory(updated);
    showToast('Dihapus', 'Urungkan', async () => {
      const restored = await storageService.addScanItem(item);
      setScanHistory(restored);
      setToast({ visible: false, message: '', actionLabel: null, onAction: null });
    });
  };

  const handleProfileReset = () => {
    setUserProfile(null);
  };

  const t = getTheme(isDarkMode);

  const wrapShell = content => {
    if (Platform.OS !== 'web') return content;
    return (
      <View style={[styles.webBackdrop, { backgroundColor: t.surfaceMuted }]}>
        <View style={[styles.webShell, { backgroundColor: t.bg, borderColor: t.border }]}>
          {content}
        </View>
      </View>
    );
  };

  if (loading) {
    return wrapShell(
      <View style={[styles.loadingContainer, { backgroundColor: t.bg }]}>
        <ActivityIndicator size="large" color={t.brand} />
        <Text style={[TYPE.sub, { color: t.muted }]}>Memuat data...</Text>
      </View>
    );
  }

  if (!userProfile || !userProfile.isConfigured) {
    return wrapShell(
      <>
        <StatusBar
          barStyle={isDarkMode ? 'light-content' : 'dark-content'}
          backgroundColor={t.bg}
        />
        <OnboardingScreen isDarkMode={isDarkMode} onComplete={handleOnboardingComplete} />
      </>
    );
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <HomeScreen
            userProfile={userProfile}
            scanHistory={scanHistory}
            isDarkMode={isDarkMode}
            onNavigateToScan={() => setActiveTab('scan')}
          />
        );
      case 'history':
        return (
          <HistoryScreen
            history={scanHistory}
            isDarkMode={isDarkMode}
            onHistoryUpdated={handleHistoryUpdated}
            onDeleteItemWithUndo={handleDeleteHistoryItem}
            onNavigateToScan={() => setActiveTab('scan')}
            onShowToast={showToast}
          />
        );
      case 'scan':
        return (
          <ScannerScreen
            userProfile={userProfile}
            activeConfig={activeConfig}
            isDarkMode={isDarkMode}
            onScanSaved={() => {
              loadAppData();
              showToast('Tersimpan ke riwayat');
            }}
          />
        );
      case 'profile':
        return (
          <ProfileScreen
            userProfile={userProfile}
            isDarkMode={isDarkMode}
            onProfileUpdated={updated => {
              setUserProfile(updated);
              showToast('Tersimpan');
            }}
            onResetProfile={handleProfileReset}
            onShowToast={showToast}
          />
        );
      default:
        return (
          <ScannerScreen
            userProfile={userProfile}
            activeConfig={activeConfig}
            isDarkMode={isDarkMode}
            onScanSaved={() => {
              loadAppData();
              showToast('Tersimpan ke riwayat');
            }}
          />
        );
    }
  };

  return wrapShell(
    <SafeAreaView style={[styles.safeArea, { backgroundColor: t.bg }]}>
      <StatusBar
        barStyle={isDarkMode ? 'light-content' : 'dark-content'}
        backgroundColor={t.surface}
      />

      <Header
        userProfile={userProfile}
        onOpenProfile={() => setActiveTab('profile')}
        isDarkMode={isDarkMode}
        onToggleDarkMode={handleToggleDarkMode}
      />

      <View style={styles.body}>{renderTabContent()}</View>

      <ToastBar
        visible={toast.visible}
        message={toast.message}
        actionLabel={toast.actionLabel}
        onAction={toast.onAction}
        isDarkMode={isDarkMode}
      />

      {/* 4-column Bottom Tab Bar */}
      <View style={[styles.bottomNav, { backgroundColor: t.surface, borderTopColor: t.border }]}>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('home')}
          activeOpacity={0.7}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'home' }}
          accessibilityLabel="Beranda"
        >
          <Ionicons
            name={activeTab === 'home' ? 'home' : 'home-outline'}
            size={22}
            color={activeTab === 'home' ? t.brand : t.muted}
          />
          <Text
            style={[
              TYPE.small,
              {
                color: activeTab === 'home' ? t.brand : t.muted,
                fontWeight: activeTab === 'home' ? '600' : '400',
                marginTop: 2,
              },
            ]}
          >
            Beranda
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('history')}
          activeOpacity={0.7}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'history' }}
          accessibilityLabel="Riwayat"
        >
          <Ionicons
            name={activeTab === 'history' ? 'time' : 'time-outline'}
            size={22}
            color={activeTab === 'history' ? t.brand : t.muted}
          />
          <Text
            style={[
              TYPE.small,
              {
                color: activeTab === 'history' ? t.brand : t.muted,
                fontWeight: activeTab === 'history' ? '600' : '400',
                marginTop: 2,
              },
            ]}
          >
            Riwayat
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('scan')}
          activeOpacity={0.8}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'scan' }}
          accessibilityLabel="Pindai minuman"
        >
          <View
            style={[
              styles.scanPill,
              {
                backgroundColor: t.brand,
              },
            ]}
          >
            <Ionicons name="camera-outline" size={22} color={t.onBrand} />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setActiveTab('profile')}
          activeOpacity={0.7}
          accessibilityRole="tab"
          accessibilityState={{ selected: activeTab === 'profile' }}
          accessibilityLabel="Profil"
        >
          <Ionicons
            name={activeTab === 'profile' ? 'person' : 'person-outline'}
            size={22}
            color={activeTab === 'profile' ? t.brand : t.muted}
          />
          <Text
            style={[
              TYPE.small,
              {
                color: activeTab === 'profile' ? t.brand : t.muted,
                fontWeight: activeTab === 'profile' ? '600' : '400',
                marginTop: 2,
              },
            ]}
          >
            Profil
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  webBackdrop: {
    flex: 1,
    alignItems: 'center',
  },
  webShell: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    borderLeftWidth: HAIRLINE,
    borderRightWidth: HAIRLINE,
  },
  safeArea: {
    flex: 1,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.md,
  },
  body: {
    flex: 1,
  },
  bottomNav: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: HAIRLINE,
    paddingHorizontal: SPACE.xs,
  },
  navItem: {
    flex: 1,
    minHeight: 44,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanPill: {
    width: 44,
    height: 36,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
