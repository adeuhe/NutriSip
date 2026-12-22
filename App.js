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
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { storageService } from './src/services/storage';
import { authService } from './src/services/authService';
import { migrateCustomDataset } from './src/services/datasetMatcher';
import { DEFAULT_NUTRI_CONFIG } from './src/services/nutritionCalculator';
import { getCachedConfig, syncRemoteConfig } from './src/services/configService';
import { getTheme, TYPE, SPACE, RADIUS, HAIRLINE } from './src/theme';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { ThemedView, ThemedText } from './src/components/ThemedViews';
import { ToastBar, ConfirmDialog } from './src/components/FeedbackUI';

// Screens & Components
import LoginScreen from './src/screens/LoginScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import Header from './src/components/Header';
import HomeScreen from './src/screens/HomeScreen';
import ScannerScreen from './src/screens/ScannerScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import ProfileScreen from './src/screens/ProfileScreen';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [authSession, setAuthSession] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [scanHistory, setScanHistory] = useState([]);
  const [initialDarkMode, setInitialDarkMode] = useState(false);
  const [initialThemePref, setInitialThemePref] = useState('light');
  const [activeConfig, setActiveConfig] = useState(DEFAULT_NUTRI_CONFIG);

  const loadAppData = async () => {
    const [profile, history] = await Promise.all([
      storageService.getUserProfile(),
      storageService.getScanHistory(),
    ]);
    setUserProfile(profile);
    setScanHistory(history);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      authService.getSession(),
      storageService.getUserProfile(),
      storageService.getScanHistory(),
      storageService.getDarkMode(),
      storageService.getThemePreference(),
      getCachedConfig(),
      migrateCustomDataset(),
    ]).then(([session, profile, history, darkPref, themePref, cachedCfg]) => {
      if (!active) return;
      setAuthSession(session);
      setUserProfile(profile);
      setScanHistory(history);
      setInitialDarkMode(Boolean(darkPref));
      setInitialThemePref(themePref || (darkPref ? 'dark' : 'light'));
      setActiveConfig(cachedCfg || DEFAULT_NUTRI_CONFIG);
      setLoading(false);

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

  if (loading) {
    const t = getTheme(initialDarkMode);
    const loadingContent = (
      <View style={[styles.loadingContainer, { backgroundColor: t.bg }]}>
        <ActivityIndicator size="large" color={t.brand} />
        <Text style={[TYPE.sub, { color: t.muted }]}>Memuat data...</Text>
      </View>
    );
    if (Platform.OS !== 'web') return loadingContent;
    return (
      <View style={[styles.webBackdrop, { backgroundColor: t.surfaceMuted }]}>
        <View style={[styles.webShell, { backgroundColor: t.bg, borderColor: t.border }]}>
          {loadingContent}
        </View>
      </View>
    );
  }

  return (
    <ThemeProvider
      initialDarkMode={initialDarkMode}
      initialThemePreference={initialThemePref}
      onThemeChange={next => {
        storageService.saveDarkMode(next);
      }}
      onThemePreferenceChange={pref => {
        storageService.saveThemePreference(pref);
      }}
    >
      <AppShell
        authSession={authSession}
        setAuthSession={setAuthSession}
        userProfile={userProfile}
        setUserProfile={setUserProfile}
        scanHistory={scanHistory}
        setScanHistory={setScanHistory}
        activeConfig={activeConfig}
        loadAppData={loadAppData}
      />
    </ThemeProvider>
  );
}

function AppShell({
  authSession,
  setAuthSession,
  userProfile,
  setUserProfile,
  scanHistory,
  setScanHistory,
  activeConfig,
  loadAppData,
}) {
  const authConfigured = authService.isAuthConfigured();
  const { isDarkMode, colors, staticColors, statusBarStyle, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('scan');
  const [profileDirty, setProfileDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState(null);
  const [toast, setToast] = useState({ visible: false, message: '', actionLabel: null, onAction: null });
  const toastTimerRef = useRef(null);

  const navigateToTab = nextTab => {
    if (nextTab === activeTab) return;
    if (activeTab === 'profile' && profileDirty) {
      setPendingTab(nextTab);
      return;
    }
    setActiveTab(nextTab);
  };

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

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeTab !== 'scan') {
        navigateToTab('scan');
        return true;
      }
      return false;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, profileDirty]);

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

  const wrapShell = content => {
    if (Platform.OS !== 'web') return content;
    return (
      <ThemedView bg="surfaceMuted" style={styles.webBackdrop}>
        <ThemedView bg="bg" borderColor="border" style={styles.webShell}>
          {content}
        </ThemedView>
      </ThemedView>
    );
  };

  if (authConfigured && !authSession) {
    return wrapShell(
      <>
        <StatusBar barStyle={statusBarStyle} backgroundColor={staticColors.bg} />
        <LoginScreen
          onAuthSuccess={session => {
            setAuthSession(session);
            showToast('Berhasil masuk');
          }}
        />
      </>
    );
  }

  if (!userProfile || !userProfile.isConfigured) {
    return wrapShell(
      <>
        <StatusBar barStyle={statusBarStyle} backgroundColor={staticColors.bg} />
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
            dailyLimit={userProfile?.dailySugarLimit}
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
            onNavigateToHome={() => setActiveTab('home')}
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
            scanHistory={scanHistory}
            isDarkMode={isDarkMode}
            authUserEmail={authSession?.user?.email || null}
            onSignOut={
              authConfigured
                ? async () => {
                    await authService.signOut();
                    setAuthSession(null);
                    setProfileDirty(false);
                    showToast('Berhasil keluar akun');
                  }
                : null
            }
            onProfileUpdated={updated => {
              setUserProfile(updated);
            }}
            onResetProfile={() => {
              setProfileDirty(false);
              handleProfileReset();
            }}
            onNavigateToScan={() => navigateToTab('scan')}
            onDirtyChange={setProfileDirty}
            onShowToast={showToast}
          />
        );
      default:
        return (
          <ScannerScreen
            userProfile={userProfile}
            activeConfig={activeConfig}
            isDarkMode={isDarkMode}
            onNavigateToHome={() => setActiveTab('home')}
            onScanSaved={() => {
              loadAppData();
              showToast('Tersimpan ke riwayat');
            }}
          />
        );
    }
  };

  return wrapShell(
    <Animated.View style={[styles.safeArea, { backgroundColor: colors.bg }]}>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle={statusBarStyle} backgroundColor={staticColors.surface} />

        <Header
          userProfile={userProfile}
          onOpenProfile={() => navigateToTab('profile')}
          onOpenHistory={() => navigateToTab('history')}
          isHistoryActive={activeTab === 'history'}
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleTheme}
        />

        <View style={styles.body}>{renderTabContent()}</View>

        <ConfirmDialog
          visible={Boolean(pendingTab)}
          title="Buang perubahan?"
          message="Perubahan profil yang belum disimpan akan hilang jika Anda pindah halaman."
          confirmLabel="Buang"
          cancelLabel="Lanjutkan edit"
          destructive
          dismissible={false}
          isDarkMode={isDarkMode}
          onCancel={() => setPendingTab(null)}
          onConfirm={() => {
            const target = pendingTab;
            setPendingTab(null);
            setProfileDirty(false);
            if (target) setActiveTab(target);
          }}
        />

        <ToastBar
          visible={toast.visible}
          message={toast.message}
          actionLabel={toast.actionLabel}
          onAction={toast.onAction}
          isDarkMode={isDarkMode}
        />

        {/* 3-column Bottom Tab Bar */}
        <ThemedView bg="surface" borderColor="border" style={styles.bottomNav}>
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => navigateToTab('home')}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'home' }}
            accessibilityLabel="Beranda"
          >
            <Ionicons
              name={activeTab === 'home' ? 'home' : 'home-outline'}
              size={22}
              color={activeTab === 'home' ? staticColors.brand : staticColors.muted}
            />
            <ThemedText
              color={activeTab === 'home' ? 'brand' : 'muted'}
              style={[
                TYPE.small,
                {
                  fontWeight: activeTab === 'home' ? '600' : '400',
                  marginTop: 2,
                },
              ]}
            >
              Beranda
            </ThemedText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => navigateToTab('scan')}
            activeOpacity={0.8}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'scan' }}
            accessibilityLabel="Pindai minuman"
          >
            <ThemedView bg="brand" style={styles.scanPill}>
              <Ionicons name="camera-outline" size={22} color={staticColors.onBrand} />
            </ThemedView>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => navigateToTab('profile')}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'profile' }}
            accessibilityLabel="Profil"
          >
            <Ionicons
              name={activeTab === 'profile' ? 'person' : 'person-outline'}
              size={22}
              color={activeTab === 'profile' ? staticColors.brand : staticColors.muted}
            />
            <ThemedText
              color={activeTab === 'profile' ? 'brand' : 'muted'}
              style={[
                TYPE.small,
                {
                  fontWeight: activeTab === 'profile' ? '600' : '400',
                  marginTop: 2,
                },
              ]}
            >
              Profil
            </ThemedText>
          </TouchableOpacity>
        </ThemedView>
      </SafeAreaView>
    </Animated.View>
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
