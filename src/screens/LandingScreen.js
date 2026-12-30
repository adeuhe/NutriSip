import React from 'react';
import {
  Animated,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { TYPE, SPACE, HAIRLINE } from '../theme';

const BENEFITS = [
  {
    icon: 'scan-outline',
    title: 'Pindai minuman',
    description: 'Lihat kandungan nutrisinya.',
  },
  {
    icon: 'bar-chart-outline',
    title: 'Pantau asupan',
    description: 'Tahu apa saja yang masuk hari ini.',
  },
  {
    icon: 'checkmark',
    title: 'Pilih lebih bijak',
    description: 'Pertimbangkan isinya sebelum minum lagi.',
  },
];

const STEPS = [
  {
    title: 'Ambil foto tabel gizi',
    description: 'Foto label atau pilih gambar dari galeri.',
  },
  {
    title: 'Periksa hasil OCR',
    description: 'Cocokkan angka gula, natrium, dan lemak dengan kemasan.',
  },
  {
    title: 'Lihat dan simpan grade',
    description: 'Simpan hasil pemindaian ke riwayat untuk dipantau.',
  },
];

export default function LandingScreen({ onTryAsGuest, onLogin, onRegister }) {
  const { isDarkMode, colors: t, staticColors } = useTheme();
  const heroBackground = isDarkMode ? staticColors.surfaceMuted : '#DDFBE8';

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: staticColors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.hero, { backgroundColor: heroBackground }]}>
          <View style={styles.brand}>
            <MaterialCommunityIcons name="cup-water" size={82} color={staticColors.brand} />
            <Animated.Text style={[styles.brandName, { color: staticColors.brand }]}>
              NutriSip
            </Animated.Text>
          </View>

          <Animated.Text style={[styles.headline, { color: t.text }]}>
            Kenali Minuman{'\n'}Anda Lebih Baik
          </Animated.Text>
          <Animated.Text style={[styles.description, { color: t.muted }]}>
            NutriSip membantu Anda mengenali kandungan minuman dan memantau asupan harian dengan lebih mudah.
          </Animated.Text>

          <TouchableOpacity
            onPress={onTryAsGuest}
            style={[styles.primaryButton, { backgroundColor: staticColors.brand }]}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Mulai sekarang tanpa akun"
          >
            <Animated.Text style={[TYPE.bodyMedium, { color: staticColors.onBrand }]}>
              Mulai Sekarang
            </Animated.Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onLogin}
            style={styles.loginLink}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Sudah punya akun? Masuk"
          >
            <Animated.Text style={[TYPE.subSemi, styles.underlined, { color: staticColors.brand }]}>
              Sudah punya akun? Masuk
            </Animated.Text>
          </TouchableOpacity>
        </View>

        <View style={styles.content}>
          <View style={styles.benefits}>
            {BENEFITS.map((benefit, index) => (
              <View
                key={benefit.title}
                style={[
                  styles.benefit,
                  index < BENEFITS.length - 1 && {
                    borderBottomWidth: HAIRLINE,
                    borderBottomColor: staticColors.border,
                  },
                ]}
              >
                <View style={styles.benefitIcon}>
                  <Ionicons name={benefit.icon} size={26} color={staticColors.brand} />
                </View>
                <View style={styles.benefitText}>
                  <Animated.Text style={[styles.benefitTitle, { color: t.text }]}>
                    {benefit.title}
                  </Animated.Text>
                  <Animated.Text style={[styles.benefitDescription, { color: t.muted }]}>
                    {benefit.description}
                  </Animated.Text>
                </View>
              </View>
            ))}
          </View>

          <Animated.Text style={[styles.sectionTitle, { color: t.text }]}>
            Panduan penggunaan
          </Animated.Text>
          <View style={styles.steps}>
            {STEPS.map((step, index) => (
              <View key={step.title} style={styles.step}>
                <View style={[styles.stepNumber, { borderColor: staticColors.brand }]}>
                  <Animated.Text style={[styles.stepNumberText, { color: staticColors.brand }]}>
                    {index + 1}
                  </Animated.Text>
                </View>
                <View style={styles.stepText}>
                  <Animated.Text style={[styles.stepTitle, { color: t.text }]}>
                    {step.title}
                  </Animated.Text>
                  <Animated.Text style={[styles.stepDescription, { color: t.muted }]}>
                    {step.description}
                  </Animated.Text>
                </View>
              </View>
            ))}
          </View>

          <TouchableOpacity
            onPress={onTryAsGuest}
            style={[styles.guestButton, { backgroundColor: staticColors.brand }]}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Coba tanpa akun (guest login)"
          >
            <Animated.Text style={[TYPE.bodyMedium, { color: staticColors.onBrand }]}>
              COBA TANPA AKUN
            </Animated.Text>
          </TouchableOpacity>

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
    alignItems: 'center',
    paddingHorizontal: SPACE.screen,
    paddingTop: SPACE.xl,
    paddingBottom: 38,
    borderBottomLeftRadius: 48,
    borderBottomRightRadius: 48,
  },
  brand: {
    alignItems: 'center',
  },
  brandName: {
    fontSize: 30,
    fontWeight: '700',
    marginTop: SPACE.sm,
  },
  headline: {
    fontSize: 34,
    fontWeight: '700',
    lineHeight: 42,
    textAlign: 'center',
    marginTop: 48,
  },
  description: {
    maxWidth: 470,
    fontSize: 16,
    lineHeight: 26,
    textAlign: 'center',
    marginTop: SPACE.lg,
  },
  primaryButton: {
    width: '100%',
    maxWidth: 520,
    minHeight: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.xl,
  },
  loginLink: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACE.md,
    marginTop: SPACE.md,
  },
  underlined: {
    textDecorationLine: 'underline',
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: SPACE.screen,
  },
  benefits: {
    marginTop: SPACE.lg,
  },
  benefit: {
    minHeight: 96,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingVertical: SPACE.lg,
  },
  benefitIcon: {
    width: 52,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  benefitText: {
    flex: 1,
  },
  benefitTitle: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  },
  benefitDescription: {
    fontSize: 15,
    lineHeight: 22,
    marginTop: SPACE.xs,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 30,
    marginTop: 34,
    marginBottom: SPACE.md,
  },
  steps: {
    gap: SPACE.md,
  },
  step: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
  },
  stepNumber: {
    width: 48,
    height: 48,
    borderWidth: 2,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontSize: 22,
    fontWeight: '700',
  },
  stepText: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  stepDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: SPACE.xs,
  },
  guestButton: {
    minHeight: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 32,
  },
  registerButton: {
    minHeight: 56,
    borderWidth: 2,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.sm,
  },
});
