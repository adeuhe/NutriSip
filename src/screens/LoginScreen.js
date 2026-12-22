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
import { authService } from '../services/authService';
import SectionCard from '../components/SectionCard';
import { AnimatedTextInput } from '../components/ThemedViews';
import { useTheme } from '../theme/ThemeContext';
import { TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

export default function LoginScreen({ onAuthSuccess }) {
  const { colors: t, staticColors } = useTheme();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const switchMode = nextMode => {
    setMode(nextMode);
    setErrorMsg('');
    setInfoMsg('');
  };

  const handleSubmit = async () => {
    if (loading) return;
    setErrorMsg('');
    setInfoMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Email dan kata sandi wajib diisi.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await authService.signIn({ email: cleanEmail, password });
        if (!res.ok) {
          setErrorMsg(res.error || 'Gagal masuk.');
          return;
        }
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
    <SafeAreaView style={[styles.safeArea, { backgroundColor: t.bg }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Brand Header */}
          <View style={styles.brandBlock}>
            <View style={[styles.logoBox, { backgroundColor: t.brandSoft }]}>
              <MaterialCommunityIcons name="cup-water" size={34} color={t.brand} />
            </View>
            <Text style={[TYPE.h1, { color: t.ink, marginTop: SPACE.md }]}>NutriSip</Text>
            <Text style={[TYPE.sub, { color: t.muted, textAlign: 'center', marginTop: SPACE.xs }]}>
              Pindai nutrisi minuman kemasan & pantau batas gula harian Anda
            </Text>
          </View>

          {/* Mode Tabs */}
          <View style={[styles.tabRow, { backgroundColor: t.surfaceMuted, borderColor: t.border }]}>
            <TouchableOpacity
              style={[
                styles.tabBtn,
                mode === 'login' && { backgroundColor: t.surface, borderColor: t.border },
              ]}
              onPress={() => switchMode('login')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  TYPE.label,
                  { color: mode === 'login' ? t.brand : t.muted },
                ]}
              >
                Masuk
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.tabBtn,
                mode === 'register' && { backgroundColor: t.surface, borderColor: t.border },
              ]}
              onPress={() => switchMode('register')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  TYPE.label,
                  { color: mode === 'register' ? t.brand : t.muted },
                ]}
              >
                Daftar Akun
              </Text>
            </TouchableOpacity>
          </View>

          {/* Form Card */}
          <SectionCard style={{ marginTop: SPACE.md }}>
            {mode === 'register' ? (
              <View style={styles.fieldGroup}>
                <Text style={[TYPE.label, { color: t.ink, marginBottom: SPACE.xs }]}>
                  Nama Lengkap
                </Text>
                <AnimatedTextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Contoh: Ahmad Zaenasy"
                  placeholderTextColor={t.muted}
                  style={[
                    styles.input,
                    { color: t.ink, backgroundColor: t.surfaceMuted, borderColor: t.border },
                  ]}
                  autoCapitalize="words"
                />
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={[TYPE.label, { color: t.ink, marginBottom: SPACE.xs }]}>Email</Text>
              <AnimatedTextInput
                value={email}
                onChangeText={setEmail}
                placeholder="nama@email.com"
                placeholderTextColor={t.muted}
                style={[
                  styles.input,
                  { color: t.ink, backgroundColor: t.surfaceMuted, borderColor: t.border },
                ]}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={[TYPE.label, { color: t.ink, marginBottom: SPACE.xs }]}>
                Kata Sandi
              </Text>
              <View style={styles.passwordWrap}>
                <AnimatedTextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Minimal 6 karakter"
                  placeholderTextColor={t.muted}
                  style={[
                    styles.input,
                    styles.passwordInput,
                    { color: t.ink, backgroundColor: t.surfaceMuted, borderColor: t.border },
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
                    color={t.muted}
                  />
                </TouchableOpacity>
              </View>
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
                { backgroundColor: t.brand, opacity: loading ? 0.7 : 1 },
              ]}
              onPress={handleSubmit}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={staticColors.onBrand} size="small" />
              ) : (
                <Text style={[TYPE.button, { color: staticColors.onBrand }]}>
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
    borderRadius: RADIUS.lg,
    borderWidth: HAIRLINE,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    borderWidth: HAIRLINE,
    borderColor: 'transparent',
  },
  fieldGroup: {
    marginBottom: SPACE.md,
  },
  input: {
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.md,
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
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.md,
    padding: 10,
    marginBottom: SPACE.md,
  },
  submitBtn: {
    height: 48,
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.xs,
  },
});

