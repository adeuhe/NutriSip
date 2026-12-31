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
import { userSyncService } from './src/services/userSyncService';
import { getLocalDateKey, getItemSugarGrams } from './src/services/dailyIntake';
import { migrateCustomDataset } from './src/services/datasetMatcher';
import { DEFAULT_NUTRI_CONFIG } from './src/services/nutritionCalculator';
import { getCachedConfig, syncRemoteConfig } from './src/services/configService';
import { getTheme, TYPE, SPACE, RADIUS, HAIRLINE } from './src/theme';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { ThemedView, ThemedText } from './src/components/ThemedViews';
import { ToastBar, ConfirmDialog } from './src/components/FeedbackUI';

// Screens & Components
import LoginScreen from './src/screens/LoginScreen';
import LandingScreen from './src/screens/LandingScreen';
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
  const [guestMode, setGuestMode] = useState(false);
  const [initialDarkMode, setInitialDarkMode] = useState(false);
  const [initialThemePref, setInitialThemePref] = useState('light');
  const [activeConfig, setActiveConfig] = useState(DEFAULT_NUTRI_CONFIG);

  const loadAppData = async (sessionOverride = authSession) => {
    const uid = sessionOverride?.user?.id || null;
    const [accountProfile, anonymousProfile, history] = await Promise.all([
      storageService.getUserProfile(uid),
      uid ? storageService.getUserProfile(null) : Promise.resolve(null),
      storageService.getScanHistory(uid),
    ]);
    const profile = accountProfile || anonymousProfile;
    if (uid && anonymousProfile && !accountProfile) {
      await storageService.saveUserProfile(anonymousProfile, uid);
    }
    const mergedProfile =
      profile && sessionOverride?.user?.email && !profile.email
        ? { ...profile, email: sessionOverride.user.email }
        : profile;
    setUserProfile(mergedProfile);
    setScanHistory(history);
    setLoading(false);
    return { profile: mergedProfile, history };
  };

  const syncAccountFromSupabase = async (session, { preserveLocalHistory = false } = {}) => {
    if (!session?.user?.id) return;
    const uid = session.user.id;
    const [remoteProfile, remoteHistory] = await Promise.all([
      userSyncService.fetchUserProfile(session),
      userSyncService.fetchUserScanHistory(session),
    ]);
    if (remoteProfile) {
      const withEmail = {
        ...remoteProfile,
        email: remoteProfile.email || session.user.email || '',
      };
      await storageService.saveUserProfile(withEmail, uid);
      setUserProfile(withEmail);
    }
    if (Array.isArray(remoteHistory)) {
      let historyToSave = remoteHistory;
      if (preserveLocalHistory) {
        const localHistory = await storageService.getScanHistory(uid);
        const byId = new Map();
        [...remoteHistory, ...localHistory].forEach(item => {
          if (item?.id) byId.set(item.id, item);
        });
        historyToSave = [...byId.values()].sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
      }
      const savedHistory = await storageService.setScanHistory(historyToSave, uid);
      setScanHistory(savedHistory);
    }
  };

  useEffect(() => {
    let active = true;
    authService.getSession().then(async session => {
      const uid = session?.user?.id || null;
      const [accountProfile, anonymousProfile, history, darkPref, themePref, cachedCfg] = await Promise.all([
        storageService.getUserProfile(uid),
        uid ? storageService.getUserProfile(null) : Promise.resolve(null),
        storageService.getScanHistory(uid),
        storageService.getDarkMode(),
        storageService.getThemePreference(),
        getCachedConfig(),
        migrateCustomDataset(),
      ]);
      if (!active) return;
      const profile = accountProfile || anonymousProfile;
      if (uid && anonymousProfile && !accountProfile) {
        await storageService.saveUserProfile(anonymousProfile, uid);
      }
      const mergedProfile =
        profile && session?.user?.email && !profile.email
          ? { ...profile, email: session.user.email }
          : profile;
      setAuthSession(session);
      setUserProfile(mergedProfile);
      setScanHistory(history);
      setInitialDarkMode(Boolean(darkPref));
      setInitialThemePref(themePref || (darkPref ? 'dark' : 'light'));
      setActiveConfig(cachedCfg || DEFAULT_NUTRI_CONFIG);
      setLoading(false);

      if (session) {
        syncAccountFromSupabase(session).catch(() => {});
      }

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
        guestMode={guestMode}
        setGuestMode={setGuestMode}
        activeConfig={activeConfig}
        loadAppData={loadAppData}
        syncAccountFromSupabase={syncAccountFromSupabase}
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
  guestMode,
  setGuestMode,
  activeConfig,
  loadAppData,
  syncAccountFromSupabase,
}) {
  const authConfigured = authService.isAuthConfigured();
  const userId = authSession?.user?.id || null;
  const { isDarkMode, colors, staticColors, statusBarStyle, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState('scan');
  const [showLoginScreen, setShowLoginScreen] = useState(false);
  const [loginMode, setLoginMode] = useState('login');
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
    const profileWithEmail = {
      ...newProfile,
      email: newProfile.email || authSession?.user?.email || '',
    };
    setUserProfile(profileWithEmail);
    if (authSession) {
      userSyncService.upsertUserProfile(authSession, profileWithEmail).catch(() => {});
    }
    setActiveTab('scan');
    showToast('Profil tersimpan');
  };

  const handleHistoryUpdated = newHistory => {
    setScanHistory(newHistory);
  };

  const handleDeleteHistoryItem = async item => {
    const updated = await storageService.deleteScanItem(item.id, userId);
    setScanHistory(updated);
    if (authSession) {
      userSyncService.deleteUserScan(authSession, item.id).catch(() => {});
    }
    showToast('Dihapus', 'Urungkan', async () => {
      const restored = await storageService.addScanItem(item, userId);
      setScanHistory(restored);
      if (authSession) {
        userSyncService.insertUserScan(authSession, item).catch(() => {});
      }
      setToast({ visible: false, message: '', actionLabel: null, onAction: null });
    });
  };

  const handleProfileReset = () => {
    setUserProfile(null);
  };

  const openLogin = (mode = 'login') => {
    setLoginMode(mode);
    setShowLoginScreen(true);
  };

  const handleBrandPress = () => {
    if (guestMode && !authSession) {
      if (activeTab === 'profile' && profileDirty) {
        setPendingTab('landing');
        return;
      }
      setProfileDirty(false);
      setGuestMode(false);
      return;
    }
    navigateToTab('home');
  };

  const handleLoginSuccess = async session => {
    const wasGuest = guestMode;
    setAuthSession(session);
    const { history: accountHistory } = await loadAppData(session);
    if (wasGuest) {
      const guestHistory = (await storageService.getScanHistory(null)).filter(
        item => !String(item.id).startsWith('sample-')
      );
      const byId = new Map();
      [...guestHistory, ...(accountHistory || [])].forEach(item => {
        if (item?.id) byId.set(item.id, item);
      });
      const mergedHistory = [...byId.values()].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      await storageService.setScanHistory(mergedHistory, session?.user?.id);
      setScanHistory(mergedHistory);
      await Promise.all(
        guestHistory.map(item => userSyncService.insertUserScan(session, item))
      );
    }
    setGuestMode(false);
    setShowLoginScreen(false);
    await syncAccountFromSupabase(session, { preserveLocalHistory: wasGuest });
    showToast('Berhasil masuk');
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

  if (showLoginScreen) {
    return wrapShell(
      <>
        <StatusBar barStyle={statusBarStyle} backgroundColor={staticColors.bg} />
        <LoginScreen
          initialMode={loginMode}
          onBack={() => setShowLoginScreen(false)}
          onAuthSuccess={handleLoginSuccess}
        />
      </>
    );
  }

  if (!authSession && !guestMode) {
    return wrapShell(
      <>
        <StatusBar barStyle={statusBarStyle} backgroundColor={staticColors.bg} />
        <LandingScreen
          onTryAsGuest={() => {
            setUserProfile(current =>
              current?.isConfigured
                ? current
                : {
                    name: 'Tamu',
                    age: 21,
                    gender: 'Laki-laki',
                    healthFocus: 'umum',
                    dailySugarLimit: 50,
                    dailySodiumLimit: 2000,
                    isConfigured: true,
                  }
            );
            setGuestMode(true);
            setActiveTab('scan');
          }}
          onLogin={() => openLogin('login')}
          onRegister={() => openLogin('register')}
        />
      </>
    );
  }

  if (!userProfile || !userProfile.isConfigured) {
    return wrapShell(
      <>
        <StatusBar barStyle={statusBarStyle} backgroundColor={staticColors.bg} />
        <OnboardingScreen
          isDarkMode={isDarkMode}
          userId={userId}
          initialEmail={authSession?.user?.email || ''}
          initialName={authSession?.user?.fullName || ''}
          onComplete={handleOnboardingComplete}
        />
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
            userId={userId}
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
            userId={userId}
            authSession={authSession}
            onNavigateToHome={() => setActiveTab('home')}
            onScanSaved={async () => {
              const { history } = await loadAppData(authSession);
              const todayKey = getLocalDateKey(new Date());
              const todaySugar = (history || [])
                .filter(i => getLocalDateKey(i.timestamp) === todayKey)
                .reduce((acc, i) => acc + getItemSugarGrams(i), 0);
              const limit = Number(userProfile?.dailySugarLimit) || 50;
              const ratio = limit > 0 ? todaySugar / limit : 0;
              if (ratio >= 1) {
                showToast(`Peringatan: Asupan gula hari ini (${todaySugar.toFixed(1)} g) melebihi batas ${limit} g!`);
              } else if (ratio >= 0.8) {
                showToast(`Perhatian: Asupan gula hari ini (${todaySugar.toFixed(1)} g) hampir mencapai batas ${limit} g!`);
              } else {
                showToast('Tersimpan ke riwayat');
              }
            }}
          />
        );
      case 'profile':
        return (
          <ProfileScreen
            userProfile={userProfile}
            scanHistory={scanHistory}
            isDarkMode={isDarkMode}
            userId={userId}
            authSession={authSession}
            authUserEmail={authSession?.user?.email || null}
            guestMode={guestMode}
            onLogin={() => openLogin('login')}
            onRegister={() => openLogin('register')}
            onSignOut={
              authConfigured
                ? async () => {
                    await authService.signOut();
                    setAuthSession(null);
                    setUserProfile(null);
                    setScanHistory([]);
                    setGuestMode(false);
                    setProfileDirty(false);
                    showToast('Berhasil keluar akun');
                  }
                : null
            }
            onProfileUpdated={updated => {
              setUserProfile(updated);
              if (authSession) {
                userSyncService.upsertUserProfile(authSession, updated).catch(() => {});
              }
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
            userId={userId}
            authSession={authSession}
            onNavigateToHome={() => setActiveTab('home')}
            onScanSaved={async () => {
              await loadAppData(authSession);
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
          onBrandPress={handleBrandPress}
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleTheme}
          guestMode={guestMode}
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
            if (target === 'landing') {
              setGuestMode(false);
            } else if (target) {
              setActiveTab(target);
            }
          }}
        />

        <ToastBar
          visible={toast.visible}
          message={toast.message}
          actionLabel={toast.actionLabel}
          onAction={toast.onAction}
          isDarkMode={isDarkMode}
        />

        {/* Bottom tab navigation */}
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
            onPress={() => navigateToTab('history')}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'history' }}
            accessibilityLabel="Riwayat"
          >
            <Ionicons
              name={activeTab === 'history' ? 'time' : 'time-outline'}
              size={22}
              color={activeTab === 'history' ? staticColors.brand : staticColors.muted}
            />
            <ThemedText
              color={activeTab === 'history' ? 'brand' : 'muted'}
              style={[
                TYPE.small,
                {
                  fontWeight: activeTab === 'history' ? '600' : '400',
                  marginTop: 2,
                },
              ]}
            >
              Riwayat
            </ThemedText>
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
