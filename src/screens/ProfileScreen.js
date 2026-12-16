import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
  Animated,
} from 'react-native';
import { storageService } from '../services/storage';
import { clearCustomDataset } from '../services/datasetMatcher';
import {
  getGeminiApiKey,
  saveGeminiApiKey,
  getLastOcrDiagnostics,
  exportOcrDiagnosticsReport,
} from '../services/visionOcr';
import { ConfirmDialog } from '../components/FeedbackUI';
import { AnimatedTextInput } from '../components/ThemedViews';
import { useTheme } from '../theme/ThemeContext';
import { TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

const FOCUS_MAP = {
  umum: 'Pola sehat seimbang',
  diabetes: 'Diabetes atau batasi gula',
  hipertensi: 'Hipertensi atau batasi natrium',
  lemak: 'Rendah lemak dan kolesterol',
};

const HEALTH_OPTIONS = [
  {
    id: 'umum',
    title: 'Pola sehat seimbang',
    desc: 'Panduan umum untuk memantau asupan gula, natrium, dan lemak harian.',
  },
  {
    id: 'diabetes',
    title: 'Diabetes atau batasi gula',
    desc: 'Menampilkan peringatan tegas saat kadar gula minuman berada di level C atau D.',
  },
  {
    id: 'hipertensi',
    title: 'Hipertensi atau batasi natrium',
    desc: 'Memantau natrium (garam) tinggi pada minuman isotonik dan kemasan.',
  },
  {
    id: 'lemak',
    title: 'Rendah lemak dan kolesterol',
    desc: 'Memberi tanda pada minuman tinggi lemak total seperti susu penuh dan krimer.',
  },
];

export default function ProfileScreen({
  userProfile,
  isDarkMode = false,
  onProfileUpdated,
  onResetProfile,
  onShowToast,
}) {
  const { colors: t, staticColors } = useTheme(isDarkMode);
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(userProfile?.name || '');
  const [age, setAge] = useState(String(userProfile?.age || 21));
  const [healthFocus, setHealthFocus] = useState(userProfile?.healthFocus || 'umum');
  const [dailySugarLimit, setDailySugarLimit] = useState(String(userProfile?.dailySugarLimit || 50));
  const [dailySodiumLimit, setDailySodiumLimit] = useState(String(userProfile?.dailySodiumLimit || 2000));
  const [geminiKey, setGeminiKey] = useState('');
  const [autoCalculateEnabled, setAutoCalculateEnabled] = useState(true);
  const [errors, setErrors] = useState({});
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClearCustom, setConfirmClearCustom] = useState(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(typeof __DEV__ !== 'undefined' && __DEV__);
  const [devTapCount, setDevTapCount] = useState(0);

  useEffect(() => {
    getGeminiApiKey().then(key => {
      if (key) setGeminiKey(key);
    });
    storageService.getAutoCalculateEnabled?.().then(enabled => {
      if (typeof enabled === 'boolean') setAutoCalculateEnabled(enabled);
    });
  }, []);

  const handleToggleAutoCalculate = async (next) => {
    setAutoCalculateEnabled(next);
    await storageService.saveAutoCalculateEnabled?.(next);
    if (onShowToast) {
      onShowToast(next ? 'Hitung otomatis diaktifkan' : 'Hitung otomatis dinonaktifkan');
    }
  };

  const handleSaveGeminiKey = async () => {
    const ok = await saveGeminiApiKey(geminiKey);
    if (ok && onShowToast) {
      onShowToast(geminiKey.trim() ? 'API Key tersimpan' : 'API Key dihapus');
    }
  };

  const handleSaveEdit = async () => {
    const next = {};
    const trimmedName = name.trim();
    if (!trimmedName) next.name = 'Nama tidak boleh kosong.';
    else if (trimmedName.length > 100) next.name = 'Nama maksimal 100 karakter.';

    const ageTrim = age.trim();
    if (!/^\d+$/.test(ageTrim)) next.age = 'Usia harus berupa angka bulat (1–120).';
    else {
      const parsedAge = parseInt(ageTrim, 10);
      if (parsedAge < 1 || parsedAge > 120) next.age = 'Usia harus antara 1 sampai 120 tahun.';
    }

    const limitTrim = dailySugarLimit.trim();
    if (!/^\d+$/.test(limitTrim)) next.dailySugarLimit = 'Batas gula harus berupa angka (5–200 g).';
    else {
      const parsedLimit = parseInt(limitTrim, 10);
      if (parsedLimit < 5 || parsedLimit > 200) next.dailySugarLimit = 'Batas gula harus 5–200 g.';
    }

    const sodiumTrim = dailySodiumLimit.trim();
    if (!/^\d+$/.test(sodiumTrim)) next.dailySodiumLimit = 'Batas natrium harus berupa angka (200–5000 mg).';
    else {
      const parsedSodium = parseInt(sodiumTrim, 10);
      if (parsedSodium < 200 || parsedSodium > 5000) next.dailySodiumLimit = 'Batas natrium harus 200–5000 mg.';
    }

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const updated = {
      ...userProfile,
      name: trimmedName,
      age: parseInt(ageTrim, 10),
      healthFocus,
      dailySugarLimit: parseInt(limitTrim, 10),
      dailySodiumLimit: parseInt(sodiumTrim, 10),
    };

    const ok = await storageService.saveUserProfile(updated);
    if (ok) {
      onProfileUpdated(updated);
      setIsEditing(false);
      if (onShowToast) onShowToast('Profil diperbarui');
    }
  };

  const handleConfirmReset = async () => {
    setConfirmReset(false);
    await storageService.clearUserProfile();
    onResetProfile();
  };

  const handleConfirmDeleteAll = async () => {
    setConfirmDeleteAll(false);
    await storageService.clearAllData();
    setGeminiKey('');
    onResetProfile();
  };

  return (
    <Animated.View style={[styles.container, { backgroundColor: t.bg }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
      <View style={styles.topRow}>
        <View style={styles.flex}>
          <Animated.Text style={[TYPE.h1, { color: t.text }]}>Profil</Animated.Text>
          <Animated.Text style={[TYPE.sub, { color: t.muted, marginTop: 2 }]}>
            {userProfile?.name || 'Pengguna'}, {userProfile?.age || 21} tahun
          </Animated.Text>
        </View>
        <TouchableOpacity
          onPress={() => {
            setErrors({});
            setIsEditing(!isEditing);
          }}
          accessibilityRole="button"
          accessibilityLabel={isEditing ? 'Tutup ubah profil' : 'Ubah profil'}
        >
          <Animated.View style={[styles.outlineBtn, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Animated.Text style={[TYPE.subMedium, { color: t.brand }]}>
              {isEditing ? 'Batal' : 'Ubah'}
            </Animated.Text>
          </Animated.View>
        </TouchableOpacity>
      </View>

      {isEditing ? (
        <Animated.View style={[styles.section, { borderTopColor: t.border }]}>
          <Animated.Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.md }]}>
            Ubah data profil
          </Animated.Text>

          <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
            Nama panggilan
          </Animated.Text>
          <AnimatedTextInput
            style={[
              styles.input,
              {
                color: t.text,
                backgroundColor: t.surface,
                borderColor: errors.name ? t.danger : t.border,
              },
            ]}
            value={name}
            onChangeText={setName}
            placeholder="Nama Anda"
            placeholderTextColor={staticColors.muted}
          />
          {errors.name ? (
            <Animated.Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>{errors.name}</Animated.Text>
          ) : null}

          <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
            Usia (tahun)
          </Animated.Text>
          <AnimatedTextInput
            style={[
              styles.input,
              {
                color: t.text,
                backgroundColor: t.surface,
                borderColor: errors.age ? t.danger : t.border,
              },
            ]}
            value={age}
            onChangeText={setAge}
            keyboardType="numeric"
            placeholder="21"
            placeholderTextColor={staticColors.muted}
          />
          {errors.age ? (
            <Animated.Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>{errors.age}</Animated.Text>
          ) : null}

          <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
            Kondisi pantauan
          </Animated.Text>
          <Animated.View style={[styles.radioList, { borderTopColor: t.border }]}>
            {HEALTH_OPTIONS.map(opt => {
              const selected = healthFocus === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => setHealthFocus(opt.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${opt.title}. ${opt.desc}`}
                >
                  <Animated.View style={[styles.radioRow, { borderBottomColor: t.border }]}>
                    <Animated.View style={[styles.radioOuter, { borderColor: selected ? t.brand : t.muted }]}>
                      {selected ? <Animated.View style={[styles.radioInner, { backgroundColor: t.brand }]} /> : null}
                    </Animated.View>
                    <View style={styles.flex}>
                      <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>{opt.title}</Animated.Text>
                      <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>{opt.desc}</Animated.Text>
                    </View>
                  </Animated.View>
                </TouchableOpacity>
              );
            })}
          </Animated.View>

          <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginTop: SPACE.md, marginBottom: SPACE.xs }]}>
            Target batas gula harian (g)
          </Animated.Text>
          <AnimatedTextInput
            style={[
              styles.input,
              {
                color: t.text,
                backgroundColor: t.surface,
                borderColor: errors.dailySugarLimit ? t.danger : t.border,
              },
            ]}
            value={dailySugarLimit}
            onChangeText={setDailySugarLimit}
            keyboardType="numeric"
            placeholder="50"
            placeholderTextColor={staticColors.muted}
            accessibilityLabel="Target batas gula harian dalam gram"
          />
          <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
            Kemenkes RI menganjurkan batas maksimal 50 g gula per hari.
          </Animated.Text>
          {errors.dailySugarLimit ? (
            <Animated.Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>
              {errors.dailySugarLimit}
            </Animated.Text>
          ) : null}

          <Animated.Text style={[TYPE.captionMedium, { color: t.text, marginTop: SPACE.xs, marginBottom: SPACE.xs }]}>
            Target batas natrium harian (mg)
          </Animated.Text>
          <AnimatedTextInput
            style={[
              styles.input,
              {
                color: t.text,
                backgroundColor: t.surface,
                borderColor: errors.dailySodiumLimit ? t.danger : t.border,
              },
            ]}
            value={dailySodiumLimit}
            onChangeText={setDailySodiumLimit}
            keyboardType="numeric"
            placeholder="2000"
            placeholderTextColor={staticColors.muted}
            accessibilityLabel="Target batas natrium harian dalam miligram"
          />
          <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
            Kemenkes RI menganjurkan batas maksimal 2000 mg natrium per hari.
          </Animated.Text>
          {errors.dailySodiumLimit ? (
            <Animated.Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>
              {errors.dailySodiumLimit}
            </Animated.Text>
          ) : null}

          <TouchableOpacity
            onPress={handleSaveEdit}
            accessibilityRole="button"
            accessibilityLabel="Simpan profil"
          >
            <Animated.View style={[styles.primaryBtn, { backgroundColor: t.brand }]}>
              <Animated.Text style={[TYPE.subSemi, { color: t.onBrand }]}>Simpan profil</Animated.Text>
            </Animated.View>
          </TouchableOpacity>
        </Animated.View>
      ) : (
        <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Animated.View style={[styles.infoRow, { borderBottomColor: t.border }]}>
            <Animated.Text style={[TYPE.sub, { color: t.muted }]}>Kondisi pantauan</Animated.Text>
            <Animated.Text style={[TYPE.subMedium, { color: t.brand }]}>
              {FOCUS_MAP[userProfile?.healthFocus] || FOCUS_MAP.umum}
            </Animated.Text>
          </Animated.View>
          <Animated.View style={[styles.infoRow, { borderBottomColor: t.border }]}>
            <Animated.Text style={[TYPE.sub, { color: t.muted }]}>Target gula harian</Animated.Text>
            <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>
              {userProfile?.dailySugarLimit || 50} g / hari
            </Animated.Text>
          </Animated.View>
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Animated.Text style={[TYPE.sub, { color: t.muted }]}>Batas natrium harian</Animated.Text>
            <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>
              {userProfile?.dailySodiumLimit || 2000} mg / hari
            </Animated.Text>
          </View>
          <TouchableOpacity
            onPress={() => {
              setErrors({});
              setIsEditing(true);
            }}
            accessibilityRole="button"
            accessibilityLabel="Sesuaikan target dan kondisi pantauan"
            style={{ paddingTop: SPACE.xs, alignItems: 'flex-end' }}
          >
            <Animated.Text style={[TYPE.captionMedium, { color: t.brand }]}>
              Sesuaikan target & kondisi ›
            </Animated.Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* Gemini API Key */}
      <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <Animated.Text style={[TYPE.subSemi, { color: t.text, marginBottom: SPACE.xs }]}>
          Kunci OCR otomatis (Gemini API Key)
        </Animated.Text>
        <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
          Opsional untuk membaca tabel nilai gizi dari foto. Disimpan aman di perangkat Anda.
        </Animated.Text>
        <AnimatedTextInput
          style={[styles.input, { color: t.text, backgroundColor: t.bg, borderColor: t.border }]}
          value={geminiKey}
          onChangeText={setGeminiKey}
          placeholder="Tempel Gemini API Key (AIza...)"
          placeholderTextColor={staticColors.muted}
          secureTextEntry
          autoCapitalize="none"
          accessibilityLabel="Gemini API Key"
        />
        <TouchableOpacity
          onPress={handleSaveGeminiKey}
          accessibilityRole="button"
          accessibilityLabel="Simpan API Key"
        >
          <Animated.View style={[styles.outlineBtnFull, { borderColor: t.brand }]}>
            <Animated.Text style={[TYPE.subMedium, { color: t.brand }]}>Simpan API Key</Animated.Text>
          </Animated.View>
        </TouchableOpacity>

        <Animated.View
          style={[
            styles.infoRow,
            {
              borderBottomWidth: 0,
              borderTopWidth: HAIRLINE,
              borderTopColor: t.border,
              marginTop: SPACE.md,
              paddingTop: SPACE.md,
            },
          ]}
        >
          <View style={{ flex: 1, paddingRight: SPACE.sm }}>
            <Animated.Text style={[TYPE.subSemi, { color: t.text }]}>Hitung otomatis bila AI yakin</Animated.Text>
            <Animated.Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
              Lewati form verifikasi saat 2× baca sama dan terkonfirmasi.
            </Animated.Text>
          </View>
          <Switch
            value={autoCalculateEnabled}
            onValueChange={handleToggleAutoCalculate}
            accessibilityLabel="Hitung otomatis bila AI yakin"
            trackColor={{ false: staticColors.border, true: staticColors.brand }}
          />
        </Animated.View>
      </Animated.View>

      {/* Danger Zone */}
      <Animated.View style={[styles.section, { borderTopColor: t.border }]}>
        <TouchableOpacity
          onPress={() => setConfirmReset(true)}
          accessibilityRole="button"
          accessibilityLabel="Reset profil"
        >
          <Animated.View style={[styles.outlineBtnFull, { borderColor: t.border, marginBottom: SPACE.sm }]}>
            <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Ulangi pengaturan profil</Animated.Text>
          </Animated.View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setConfirmClearCustom(true)}
          accessibilityRole="button"
          accessibilityLabel="Hapus data produk tersimpan"
        >
          <Animated.View style={[styles.outlineBtnFull, { borderColor: t.border, marginBottom: SPACE.sm }]}>
            <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Hapus data produk tersimpan</Animated.Text>
          </Animated.View>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setConfirmDeleteAll(true)}
          accessibilityRole="button"
          accessibilityLabel="Hapus semua data"
        >
          <Animated.View style={[styles.dangerBtn, { borderColor: t.danger }]}>
            <Animated.Text style={[TYPE.subMedium, { color: t.danger }]}>Hapus semua data saya</Animated.Text>
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>

      {showDiagnostics ? (
        <Animated.View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Animated.Text style={[TYPE.subSemi, { color: t.text, marginBottom: SPACE.xs }]}>
            Diagnostik OCR
          </Animated.Text>
          <Animated.Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
            {getLastOcrDiagnostics()
              ? `Terakhir: ${getLastOcrDiagnostics().analysisStatus} · ${getLastOcrDiagnostics().modelUsed} · ${getLastOcrDiagnostics().humanReason}`
              : 'Belum ada percobaan OCR pada sesi ini.'}
          </Animated.Text>
          <TouchableOpacity
            onPress={async () => {
              const report = await exportOcrDiagnosticsReport();
              if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(report).catch(() => {});
              }
              if (onShowToast) onShowToast('Laporan diagnostik siap disalin');
            }}
            accessibilityRole="button"
            accessibilityLabel="Salin laporan diagnostik OCR"
          >
            <Animated.View style={[styles.outlineBtnFull, { borderColor: t.brand }]}>
              <Animated.Text style={[TYPE.subMedium, { color: t.brand }]}>Salin laporan</Animated.Text>
            </Animated.View>
          </TouchableOpacity>
        </Animated.View>
      ) : null}

      <TouchableOpacity
        onPress={() => {
          const next = devTapCount + 1;
          setDevTapCount(next);
          if (next >= 3) setShowDiagnostics(true);
        }}
        activeOpacity={0.9}
      >
        <Animated.Text style={[TYPE.caption, { color: t.muted, textAlign: 'center', marginTop: SPACE.sm }]}>
          NutriSip v1.0.0 · Penyimpanan lokal di perangkat
        </Animated.Text>
      </TouchableOpacity>

      <ConfirmDialog
        visible={confirmReset}
        title="Ulangi pengaturan profil?"
        message="Anda akan mengisi ulang profil kesehatan. Riwayat pindaian tetap tersimpan."
        confirmLabel="Reset profil"
        isDarkMode={isDarkMode}
        onCancel={() => setConfirmReset(false)}
        onConfirm={handleConfirmReset}
      />

      <ConfirmDialog
        visible={confirmClearCustom}
        title="Hapus data produk tersimpan?"
        message="Daftar produk kustom yang pernah Anda simpan akan dihapus. Riwayat pindaian tetap ada."
        confirmLabel="Hapus"
        destructive
        isDarkMode={isDarkMode}
        onCancel={() => setConfirmClearCustom(false)}
        onConfirm={async () => {
          setConfirmClearCustom(false);
          await clearCustomDataset();
          if (onShowToast) onShowToast('Data produk tersimpan dihapus');
        }}
      />

      <ConfirmDialog
        visible={confirmDeleteAll}
        title="Hapus semua data?"
        message="Profil, seluruh riwayat pindaian, dataset kustom, dan API Key akan dihapus permanen."
        confirmLabel="Hapus semua"
        destructive
        isDarkMode={isDarkMode}
        onCancel={() => setConfirmDeleteAll(false)}
        onConfirm={handleConfirmDeleteAll}
      />
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1 },
  content: {
    paddingHorizontal: SPACE.screen,
    paddingTop: SPACE.lg,
    paddingBottom: 40,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACE.lg,
  },
  outlineBtn: {
    minHeight: 44,
    paddingHorizontal: SPACE.lg,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  section: {
    borderTopWidth: HAIRLINE,
    paddingTop: SPACE.lg,
    marginBottom: SPACE.lg,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    padding: SPACE.lg,
    marginBottom: SPACE.md,
  },
  input: {
    height: 44,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    paddingHorizontal: SPACE.md,
    fontSize: 15,
    marginBottom: SPACE.md,
  },
  radioList: {
    borderTopWidth: HAIRLINE,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.md,
    paddingVertical: SPACE.md,
    borderBottomWidth: HAIRLINE,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  primaryBtn: {
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACE.sm,
  },
  outlineBtnFull: {
    height: 44,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtn: {
    height: 44,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACE.md,
    borderBottomWidth: HAIRLINE,
    gap: SPACE.md,
  },
});
