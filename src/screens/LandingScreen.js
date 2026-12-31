import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Image,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Expo from 'expo';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { TYPE, SPACE, HAIRLINE, RADIUS } from '../theme';

const CAROUSEL_SLIDES = 3;
const CAROUSEL_INTERVAL_MS = 4500;
const CAROUSEL_HEIGHT = 228;
const WEB_PULL_TO_REFRESH_THRESHOLD = 80;
const CAROUSEL_IMAGES = [
  require('../../assets/landing-scan.jpeg'),
  require('../../assets/landing-read.jpeg'),
  require('../../assets/landing-grade.jpeg'),
];
const CAROUSEL_IMAGE_LABELS = [
  'Ilustrasi botol minuman dalam bingkai pemindaian',
  'Ilustrasi tabel gizi yang sedang dipindai',
  'Ilustrasi informasi gizi minuman dengan grade A',
];

export default function LandingScreen({ onTryAsGuest, onLogin, onRegister }) {
  const { isDarkMode, colors: t, staticColors } = useTheme();
  const heroBackground = isDarkMode ? staticColors.surfaceMuted : '#DDFBE8';
  const carouselRef = useRef(null);
  const slideIndexRef = useRef(0);
  const [carouselWidth, setCarouselWidth] = useState(0);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [webPullReady, setWebPullReady] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [screenReaderEnabled, setScreenReaderEnabled] = useState(Platform.OS !== 'web');
  const webPullStartYRef = useRef(null);
  const canAutoPlay = !reduceMotion && !screenReaderEnabled;
  const isAutoPlaying = canAutoPlay && !isPaused;

  useEffect(() => {
    let isMounted = true;
    const motionSubscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion
    );
    const screenReaderSubscription =
      Platform.OS === 'web'
        ? null
        : AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReaderEnabled);

    Promise.all([
      AccessibilityInfo.isReduceMotionEnabled(),
      Platform.OS === 'web'
        ? Promise.resolve(false)
        : AccessibilityInfo.isScreenReaderEnabled(),
    ]).then(([motionEnabled, readerEnabled]) => {
      if (!isMounted) return;
      setReduceMotion(motionEnabled);
      setScreenReaderEnabled(readerEnabled);
    });

    return () => {
      isMounted = false;
      motionSubscription.remove();
      screenReaderSubscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (!isAutoPlaying || carouselWidth === 0) return undefined;

    const timer = setInterval(() => {
      const nextSlide = (slideIndexRef.current + 1) % CAROUSEL_SLIDES;
      slideIndexRef.current = nextSlide;
      setActiveSlide(nextSlide);
      carouselRef.current?.scrollTo?.({
        x: nextSlide * carouselWidth,
        y: 0,
        animated: true,
      });
    }, CAROUSEL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [carouselWidth, isAutoPlaying]);

  useEffect(() => {
    if (carouselWidth === 0) return;
    carouselRef.current?.scrollTo?.({
      x: slideIndexRef.current * carouselWidth,
      y: 0,
      animated: false,
    });
  }, [carouselWidth]);

  const selectSlide = index => {
    slideIndexRef.current = index;
    setActiveSlide(index);
    setIsPaused(true);
    if (carouselWidth === 0) return;
    carouselRef.current?.scrollTo?.({
      x: index * carouselWidth,
      y: 0,
      animated: true,
    });
  };

  const refreshApp = async () => {
    setRefreshing(true);
    try {
      await Expo.reloadAppAsync('Landing page pull-to-refresh');
    } catch (error) {
      console.error('Gagal memuat ulang aplikasi dari landing page.', error);
      setRefreshing(false);
    }
  };

  const handleWebTouchStart = event => {
    const touch = event.nativeEvent.touches?.[0];
    const isAtTop = event.currentTarget.scrollTop <= 0;
    if (!touch || !isAtTop || refreshing) {
      webPullStartYRef.current = null;
      return;
    }
    webPullStartYRef.current = touch.pageY;
  };

  const handleWebTouchMove = event => {
    if (webPullStartYRef.current === null) return;
    const touch = event.nativeEvent.touches?.[0];
    if (!touch) return;
    setWebPullReady(touch.pageY - webPullStartYRef.current >= WEB_PULL_TO_REFRESH_THRESHOLD);
  };

  const finishWebTouch = event => {
    const startY = webPullStartYRef.current;
    const touch = event.nativeEvent.changedTouches?.[0];
    webPullStartYRef.current = null;
    setWebPullReady(false);

    if (
      startY !== null &&
      touch &&
      touch.pageY - startY >= WEB_PULL_TO_REFRESH_THRESHOLD &&
      !refreshing
    ) {
      void refreshApp();
    }
  };

  const cancelWebTouch = () => {
    webPullStartYRef.current = null;
    setWebPullReady(false);
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: staticColors.bg }]}>
      <ScrollView
        testID="landing-page-scroll-view"
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        onTouchStart={Platform.OS === 'web' ? handleWebTouchStart : undefined}
        onTouchMove={Platform.OS === 'web' ? handleWebTouchMove : undefined}
        onTouchEnd={Platform.OS === 'web' ? finishWebTouch : undefined}
        onTouchCancel={Platform.OS === 'web' ? cancelWebTouch : undefined}
        refreshControl={Platform.OS === 'web' ? undefined : (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refreshApp}
            colors={[staticColors.brand]}
            progressBackgroundColor={staticColors.surface}
            tintColor={staticColors.brand}
          />
        )}
      >
        <View style={[styles.hero, { backgroundColor: heroBackground }]}>
          <View style={styles.brand}>
            <View style={[styles.brandIcon, { backgroundColor: staticColors.surface }]}>
              <MaterialCommunityIcons name="cup-water" size={34} color={staticColors.brand} />
            </View>
            <Animated.Text style={[styles.brandName, { color: staticColors.brand }]}>
              NutriSip
            </Animated.Text>
          </View>

          <Animated.Text style={[styles.headline, { color: t.text }]}>
            Kenali isi minuman{'\n'}sebelum memilih
          </Animated.Text>
          <Animated.Text style={[styles.description, { color: t.muted }]}>
            Pindai tabel gizi, pastikan angka terbaca, lalu lihat grade minuman.
          </Animated.Text>

          <TouchableOpacity
            onPress={onTryAsGuest}
            style={[styles.primaryButton, { backgroundColor: staticColors.brand }]}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Mulai sekarang tanpa akun"
          >
            <Animated.Text style={[TYPE.bodyMedium, { color: staticColors.onBrand }]}>
              COBA TANPA AKUN
            </Animated.Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onLogin}
            style={styles.loginLink}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Sudah punya akun? Masuk"
          >
            <Animated.Text style={[TYPE.subSemi, { color: staticColors.brand }]}>
              Sudah punya akun? Masuk
            </Animated.Text>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <View style={styles.preview}>
            <View style={styles.previewHeading}>
              <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>
                Lihat alur NutriSip
              </Animated.Text>
              <TouchableOpacity
                style={styles.playButton}
                onPress={() => setIsPaused(current => !current)}
                disabled={!canAutoPlay}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={
                  canAutoPlay
                    ? isAutoPlaying
                      ? 'Jeda animasi alur'
                      : 'Putar animasi alur'
                    : 'Animasi otomatis dimatikan sesuai preferensi aksesibilitas'
                }
                accessibilityState={{ disabled: !canAutoPlay }}
              >
                <Ionicons
                  name={isAutoPlaying ? 'pause' : 'play'}
                  size={17}
                  color={canAutoPlay ? staticColors.brand : staticColors.muted}
                />
              </TouchableOpacity>
            </View>
            <View
              style={[styles.carouselFrame, { backgroundColor: t.surface, borderColor: t.border }]}
              onLayout={event => setCarouselWidth(event.nativeEvent.layout.width)}
            >
              <ScrollView
                ref={carouselRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                onScrollBeginDrag={() => setIsPaused(true)}
                onMomentumScrollEnd={event => {
                  if (!carouselWidth) return;
                  const index = Math.round(
                    event.nativeEvent.contentOffset.x / carouselWidth
                  );
                  slideIndexRef.current = index;
                  setActiveSlide(index);
                }}
              >
                <View
                  style={[
                    styles.slide,
                    styles.imageSlide,
                    { width: carouselWidth },
                  ]}
                  accessibilityElementsHidden={activeSlide !== 0}
                  importantForAccessibility={activeSlide === 0 ? 'auto' : 'no-hide-descendants'}
                >
                  <Image
                    source={CAROUSEL_IMAGES[0]}
                    style={styles.slideImage}
                    resizeMode="cover"
                    accessible
                    accessibilityLabel={CAROUSEL_IMAGE_LABELS[0]}
                    testID="landing-carousel-image-scan"
                  />
                </View>

                <View
                  style={[
                    styles.slide,
                    styles.imageSlide,
                    { width: carouselWidth },
                  ]}
                  accessibilityElementsHidden={activeSlide !== 1}
                  importantForAccessibility={activeSlide === 1 ? 'auto' : 'no-hide-descendants'}
                >
                  <Image
                    source={CAROUSEL_IMAGES[1]}
                    style={styles.slideImage}
                    resizeMode="cover"
                    accessible
                    accessibilityLabel={CAROUSEL_IMAGE_LABELS[1]}
                    testID="landing-carousel-image-read"
                  />
                </View>

                <View
                  style={[
                    styles.slide,
                    styles.imageSlide,
                    { width: carouselWidth },
                  ]}
                  accessibilityElementsHidden={activeSlide !== 2}
                  importantForAccessibility={activeSlide === 2 ? 'auto' : 'no-hide-descendants'}
                >
                  <Image
                    source={CAROUSEL_IMAGES[2]}
                    style={styles.slideImage}
                    resizeMode="cover"
                    accessible
                    accessibilityLabel={CAROUSEL_IMAGE_LABELS[2]}
                    testID="landing-carousel-image-grade"
                  />
                </View>
              </ScrollView>
            </View>
            <View style={styles.carouselControls}>
              <View style={styles.pagination}>
                {Array.from({ length: CAROUSEL_SLIDES }, (_, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.paginationButton}
                    onPress={() => selectSlide(index)}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={`Tampilkan panel ${index + 1} dari ${CAROUSEL_SLIDES}`}
                    accessibilityState={{ selected: activeSlide === index }}
                  >
                    <View
                      style={[
                        styles.paginationDot,
                        { backgroundColor: activeSlide === index ? staticColors.brand : t.border },
                      ]}
                    />
                  </TouchableOpacity>
                ))}
              </View>
              <Animated.Text style={[TYPE.small, { color: t.muted }]}>
                {`${activeSlide + 1} / ${CAROUSEL_SLIDES}`}
              </Animated.Text>
            </View>
            <View style={styles.previewNote}>
              <Ionicons name="information-circle-outline" size={17} color={staticColors.muted} />
              <Animated.Text style={[TYPE.caption, styles.previewNoteText, { color: t.muted }]}>
                Ilustrasi proses. Pembacaan OCR bisa keliru, cocokkan angka dengan label kemasan.
              </Animated.Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={onRegister}
            style={[styles.registerButton, { borderColor: staticColors.brand }]}
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel="Daftar akun NutriSip"
          >
            <Animated.Text style={[TYPE.bodyMedium, { color: staticColors.brand }]}>
              Daftar Sekarang
            </Animated.Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      {Platform.OS === 'web' && (webPullReady || refreshing) && (
        <View
          pointerEvents="none"
          style={styles.webRefreshIndicator}
          accessible
          accessibilityRole="text"
          accessibilityLabel={
            refreshing ? 'Memuat ulang NutriSip' : 'Lepaskan untuk memuat ulang'
          }
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={staticColors.brand} />
          ) : (
            <Ionicons
              name={webPullReady ? 'refresh' : 'arrow-down'}
              size={18}
              color={staticColors.brand}
            />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: SPACE.xl,
  },
  hero: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    paddingHorizontal: SPACE.screen,
    paddingTop: 28,
    paddingBottom: SPACE.lg,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  brandIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 30,
  },
  headline: {
    fontSize: 32,
    fontWeight: '700',
    lineHeight: 39,
    marginTop: SPACE.xl,
  },
  description: {
    maxWidth: 470,
    fontSize: 15,
    lineHeight: 23,
    marginTop: SPACE.sm,
  },
  primaryButton: {
    width: '100%',
    maxWidth: 520,
    minHeight: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.lg,
  },
  loginLink: {
    minHeight: 48,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    paddingRight: SPACE.md,
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: SPACE.screen,
  },
  preview: {
    marginTop: SPACE.xl,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  previewHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACE.sm,
  },
  playButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  carouselFrame: {
    height: CAROUSEL_HEIGHT,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.card,
    overflow: 'hidden',
  },
  slide: {
    height: CAROUSEL_HEIGHT,
  },
  imageSlide: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F8F2',
  },
  slideImage: {
    width: '100%',
    height: '100%',
  },
  webRefreshIndicator: {
    position: 'absolute',
    top: SPACE.sm,
    alignSelf: 'center',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  carouselControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACE.xs,
  },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  paginationButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  previewNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACE.sm,
    marginTop: SPACE.sm,
  },
  previewNoteText: {
    flex: 1,
  },
  registerButton: {
    minHeight: 56,
    borderWidth: HAIRLINE,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.lg,
  },
});
