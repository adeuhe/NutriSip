import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { authService, validateStrongPassword } from '../services/authService';
import SectionCard from '../components/SectionCard';
import { AnimatedTextInput } from '../components/ThemedViews';
import { useTheme } from '../theme/ThemeContext';
import { TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

export default function LoginScreen({ onAuthSuccess, onBack, initialMode = 'login' }) {
  const { isDarkMode, staticColors } = useTheme();
  const c = staticColors;
  const [mode, setMode] = useState(initialMode === 'register' ? 'register' : 'login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [passwordError, setPasswordError] = useState(false);

  const pwRules = validateStrongPassword(password);

  const switchMode = nextMode => {
    setMode(nextMode);
    setErrorMsg('');
    setInfoMsg('');
    setPasswordError(false);
  };

  const handleSubmit = async () => {
    if (loading) return;
    setErrorMsg('');
    setInfoMsg('');
    setPasswordError(false);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      if (!password) setPasswordError(true);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Format email tidak valid. Contoh: nama@gmail.com');
      return;
    }

    if (mode === 'register' && fullName.trim().length < 2) {
      setErrorMsg('Nama lengkap wajib diisi minimal 2 karakter.');
      return;
    }

    if (mode === 'register' && !pwRules.valid) {
      setPasswordError(true);
      setErrorMsg('Kata sandi belum memenuhi syarat: minimal 6 karakter, 1 huruf besar, dan 1 karakter khusus.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await authService.signIn({ email: cleanEmail, password });
        if (!res.ok) {
          setPasswordError(true);
          setErrorMsg(res.error || 'Email atau kata sandi salah.');
          return;
        }
        setInfoMsg('Kata sandi benar! Berhasil masuk...');
        if (onAuthSuccess) onAuthSuccess(res.session);
      } else {
        const res = await authService.signUp({
          email: cleanEmail,
          password,
          fullName: fullName.trim(),
        });
        if (!res.ok) {
          setErrorMsg(res.error || 'Gagal mendaftar.');
          return;
        }
        if (res.needsEmailConfirmation) {
          setInfoMsg('Akun berhasil dibuat! Cek email Anda untuk verifikasi, lalu silakan Masuk.');
          setMode('login');
          setPassword('');
          return;
        }
        if (onAuthSuccess) onAuthSuccess(res.session);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: c.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {onBack ? (
            <TouchableOpacity
              onPress={onBack}
              style={styles.backButton}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Kembali ke halaman sebelumnya"
            >
              <Ionicons name="arrow-back" size={18} color={c.brand} />
              <Text style={[TYPE.subSemi, { color: c.brand }]}>Kembali</Text>
            </TouchableOpacity>
          ) : null}

          {/* Brand Header */}
          <View style={styles.brandBlock}>
            <View
              style={[
                styles.logoBox,
                { backgroundColor: isDarkMode ? 'rgba(76, 175, 122, 0.18)' : '#DCFCE7' },
              ]}
            >
              <MaterialCommunityIcons name="cup-water" size={34} color={c.brand} />
            </View>
            <Text style={[TYPE.h1, { color: c.text, marginTop: SPACE.md }]}>NutriSip</Text>
            <Text style={[TYPE.sub, { color: c.muted, textAlign: 'center', marginTop: SPACE.xs }]}>
              Pindai nutrisi minuman kemasan & pantau batas gula harian Anda
            </Text>
          </View>

          {/* Mode Tabs */}
          <View style={[styles.tabRow, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
            <TouchableOpacity
              style={[
                styles.tabBtn,
                mode === 'login' && { backgroundColor: c.surface, borderColor: c.border },
              ]}
              onPress={() => switchMode('login')}
              activeOpacity={0.8}
            >
              <Text style={[TYPE.subSemi, { color: mode === 'login' ? c.brand : c.muted }]}>
                Masuk
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tabBtn,
                mode === 'register' && { backgroundColor: c.surface, borderColor: c.border },
              ]}
              onPress={() => switchMode('register')}
              activeOpacity={0.8}
            >
              <Text style={[TYPE.subSemi, { color: mode === 'register' ? c.brand : c.muted }]}>
                Daftar Akun
              </Text>
            </TouchableOpacity>
          </View>

          {/* Form Card */}
          <SectionCard style={{ marginTop: SPACE.md }}>
            {mode === 'register' ? (
              <View style={styles.fieldGroup}>
                <Text style={[TYPE.subMedium, { color: c.text, marginBottom: SPACE.xs }]}>
                  Nama Lengkap
                </Text>
                <AnimatedTextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Contoh: Ahmad Zaenasy"
                  placeholderTextColor={c.muted}
                  style={[
                    styles.input,
                    { color: c.text, backgroundColor: c.surfaceMuted, borderColor: c.border },
                  ]}
                  autoCapitalize="words"
                />
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={[TYPE.subMedium, { color: c.text, marginBottom: SPACE.xs }]}>
                Email
              </Text>
              <AnimatedTextInput
                value={email}
                onChangeText={text => {
                  setEmail(text);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="nama@email.com"
                placeholderTextColor={c.muted}
                style={[
                  styles.input,
                  { color: c.text, backgroundColor: c.surfaceMuted, borderColor: c.border },
                ]}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[TYPE.subMedium, { color: c.text, marginBottom: SPACE.xs }]}>
                Kata Sandi
              </Text>
              <View style={styles.passwordWrap}>
                <AnimatedTextInput
                  value={password}
                  onChangeText={text => {
                    setPassword(text);
                    if (passwordError) setPasswordError(false);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder={
                    mode === 'register'
                      ? 'Min. 6 karakter, huruf besar & simbol'
                      : 'Masukkan kata sandi Anda'
                  }
                  placeholderTextColor={c.muted}
                  style={[
                    styles.input,
                    styles.passwordInput,
                    {
                      color: c.text,
                      backgroundColor: c.surfaceMuted,
                      borderColor: passwordError ? c.danger : c.border,
                    },
                  ]}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  style={styles.eyeBtn}
                  onPress={() => setShowPassword(prev => !prev)}
                  accessibilityLabel="Tampilkan kata sandi"
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={c.muted}
                  />
                </TouchableOpacity>
              </View>

              {mode === 'register' ? (
                <View style={styles.rulesBox}>
                  <RuleItem ok={pwRules.hasMinLength} label="Minimal 6 karakter" c={c} />
                  <RuleItem ok={pwRules.hasUppercase} label="Mengandung huruf besar (A–Z)" c={c} />
                  <RuleItem
                    ok={pwRules.hasSpecialChar}
                    label="Mengandung karakter khusus (misal ! @ # $)"
                    c={c}
                  />
                </View>
              ) : null}
            </View>

            {errorMsg ? (
              <View style={[styles.banner, { backgroundColor: '#fef2f2', borderColor: '#fecaca' }]}>
                <Ionicons name="alert-circle" size={18} color="#dc2626" />
                <Text style={[TYPE.caption, { color: '#b91c1c', flex: 1 }]}>{errorMsg}</Text>
              </View>
            ) : null}

            {infoMsg ? (
              <View style={[styles.banner, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}>
                <Ionicons name="checkmark-circle" size={18} color="#16a34a" />
                <Text style={[TYPE.caption, { color: '#166534', flex: 1 }]}>{infoMsg}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[
                styles.submitBtn,
                { backgroundColor: c.brand, opacity: loading ? 0.7 : 1 },
              ]}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color={c.onBrand} size="small" />
              ) : (
                <Text style={[TYPE.subSemi, { color: c.onBrand, fontSize: 15 }]}>
                  {mode === 'login' ? 'Masuk ke NutriSip' : 'Daftar & Masuk'}
                </Text>
              )}
            </TouchableOpacity>
          </SectionCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function RuleItem({ ok, label, c }) {
  return (
    <View style={styles.ruleRow}>
      <Ionicons
        name={ok ? 'checkmark-circle' : 'ellipse-outline'}
        size={15}
        color={ok ? c.brand : c.muted}
      />
      <Text style={[TYPE.small, { color: ok ? c.brand : c.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACE.lg,
  },
  backButton: {
    minHeight: 44,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.xs,
    paddingHorizontal: SPACE.sm,
    marginBottom: SPACE.md,
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: SPACE.lg,
  },
  logoBox: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    borderWidth: HAIRLINE,
    borderColor: 'transparent',
  },
  fieldGroup: {
    marginBottom: SPACE.md,
  },
  input: {
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  passwordWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  passwordInput: {
    paddingRight: 44,
  },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    padding: 4,
  },
  rulesBox: {
    marginTop: SPACE.sm,
    gap: 4,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    padding: 10,
    marginBottom: SPACE.md,
  },
  submitBtn: {
    height: 48,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.xs,
  },
});
