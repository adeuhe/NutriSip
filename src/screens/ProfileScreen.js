import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Switch,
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
import { useTheme } from '../theme/ThemeContext';
import { TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

const FOCUS_MAP = {
  umum: 'Pola sehat seimbang',
  diabetes: 'Diabetes atau batasi gula',
  hipertensi: 'Hipertensi atau batasi natrium',
  lemak: 'Rendah lemak dan kolesterol',
};

export default function ProfileScreen({
  userProfile,
  isDarkMode = false,
  onProfileUpdated,
  onResetProfile,
  onShowToast,
}) {
  const { colors: t } = useTheme(isDarkMode);
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(userProfile?.name || '');
  const [age, setAge] = useState(String(userProfile?.age || 21));
  const [healthFocus, setHealthFocus] = useState(userProfile?.healthFocus || 'umum');
  const [dailySugarLimit, setDailySugarLimit] = useState(String(userProfile?.dailySugarLimit || 50));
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

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const updated = {
      ...userProfile,
      name: trimmedName,
      age: parseInt(ageTrim, 10),
      healthFocus,
      dailySugarLimit: parseInt(limitTrim, 10),
    };

    const ok = await storageService.saveUserProfile(updated);
    if (ok) {
      onProfileUpdated(updated);
      setIsEditing(false);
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
    <ScrollView
      style={[styles.container, { backgroundColor: t.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.topRow}>
        <View style={styles.flex}>
          <Text style={[TYPE.h1, { color: t.text }]}>Profil</Text>
          <Text style={[TYPE.sub, { color: t.muted, marginTop: 2 }]}>
            {userProfile?.name || 'Pengguna'}, {userProfile?.age || 21} tahun
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.outlineBtn, { backgroundColor: t.surface, borderColor: t.border }]}
          onPress={() => {
            setErrors({});
            setIsEditing(!isEditing);
          }}
          accessibilityRole="button"
          accessibilityLabel={isEditing ? 'Tutup ubah profil' : 'Ubah profil'}
        >
          <Text style={[TYPE.subMedium, { color: t.brand }]}>
            {isEditing ? 'Batal' : 'Ubah'}
          </Text>
        </TouchableOpacity>
      </View>

      {isEditing ? (
        <View style={[styles.section, { borderTopColor: t.border }]}>
          <Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.md }]}>
            Ubah data profil
          </Text>

          <Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
            Nama panggilan
          </Text>
          <TextInput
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
            placeholderTextColor={t.muted}
          />
          {errors.name ? (
            <Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>{errors.name}</Text>
          ) : null}

          <Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
            Usia (tahun)
          </Text>
          <TextInput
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
            placeholderTextColor={t.muted}
          />
          {errors.age ? (
            <Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>{errors.age}</Text>
          ) : null}

          <Text style={[TYPE.captionMedium, { color: t.text, marginBottom: SPACE.xs }]}>
            Kondisi pantauan
          </Text>
          <View style={[styles.radioList, { borderTopColor: t.border }]}>
            {Object.entries(FOCUS_MAP).map(([key, label]) => {
              const selected = healthFocus === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.radioRow, { borderBottomColor: t.border }]}
                  onPress={() => setHealthFocus(key)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <View style={[styles.radioOuter, { borderColor: selected ? t.brand : t.muted }]}>
                    {selected ? <View style={[styles.radioInner, { backgroundColor: t.brand }]} /> : null}
                  </View>
                  <Text style={[TYPE.sub, { color: t.text }]}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[TYPE.captionMedium, { color: t.text, marginTop: SPACE.md, marginBottom: SPACE.xs }]}>
            Batas gula harian (g)
          </Text>
          <TextInput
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
            placeholderTextColor={t.muted}
          />
          {errors.dailySugarLimit ? (
            <Text style={[TYPE.caption, { color: t.danger, marginBottom: SPACE.sm }]}>
              {errors.dailySugarLimit}
            </Text>
          ) : null}

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: t.brand }]}
            onPress={handleSaveEdit}
            accessibilityRole="button"
            accessibilityLabel="Simpan profil"
          >
            <Text style={[TYPE.subSemi, { color: t.onBrand }]}>Simpan profil</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <View style={[styles.infoRow, { borderBottomColor: t.border }]}>
            <Text style={[TYPE.sub, { color: t.muted }]}>Kondisi pantauan</Text>
            <Text style={[TYPE.subMedium, { color: t.brand }]}>
              {FOCUS_MAP[userProfile?.healthFocus] || FOCUS_MAP.umum}
            </Text>
          </View>
          <View style={[styles.infoRow, { borderBottomColor: t.border }]}>
            <Text style={[TYPE.sub, { color: t.muted }]}>Target gula harian</Text>
            <Text style={[TYPE.subMedium, { color: t.text }]}>
              {userProfile?.dailySugarLimit || 50} g / hari
            </Text>
          </View>
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Text style={[TYPE.sub, { color: t.muted }]}>Batas natrium harian</Text>
            <Text style={[TYPE.subMedium, { color: t.text }]}>2000 mg / hari</Text>
          </View>
        </View>
      )}

      {/* Gemini API Key */}
      <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
        <Text style={[TYPE.subSemi, { color: t.text, marginBottom: SPACE.xs }]}>
          Kunci OCR otomatis (Gemini API Key)
        </Text>
        <Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
          Opsional untuk membaca tabel nilai gizi dari foto. Disimpan aman di perangkat Anda.
        </Text>
        <TextInput
          style={[styles.input, { color: t.text, backgroundColor: t.bg, borderColor: t.border }]}
          value={geminiKey}
          onChangeText={setGeminiKey}
          placeholder="Tempel Gemini API Key (AIza...)"
          placeholderTextColor={t.muted}
          secureTextEntry
          autoCapitalize="none"
          accessibilityLabel="Gemini API Key"
        />
        <TouchableOpacity
          style={[styles.outlineBtnFull, { borderColor: t.brand }]}
          onPress={handleSaveGeminiKey}
          accessibilityRole="button"
          accessibilityLabel="Simpan API Key"
        >
          <Text style={[TYPE.subMedium, { color: t.brand }]}>Simpan API Key</Text>
        </TouchableOpacity>

        <View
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
            <Text style={[TYPE.subSemi, { color: t.text }]}>Hitung otomatis bila AI yakin</Text>
            <Text style={[TYPE.caption, { color: t.muted, marginTop: 2 }]}>
              Lewati form verifikasi saat 2× baca sama dan terkonfirmasi.
            </Text>
          </View>
          <Switch
            value={autoCalculateEnabled}
            onValueChange={handleToggleAutoCalculate}
            accessibilityLabel="Hitung otomatis bila AI yakin"
            trackColor={{ false: t.border, true: t.brand }}
          />
        </View>
      </View>

      {/* Danger Zone */}
      <View style={[styles.section, { borderTopColor: t.border }]}>
        <TouchableOpacity
          style={[styles.outlineBtnFull, { borderColor: t.border, marginBottom: SPACE.sm }]}
          onPress={() => setConfirmReset(true)}
          accessibilityRole="button"
          accessibilityLabel="Reset profil"
        >
          <Text style={[TYPE.subMedium, { color: t.text }]}>Ulangi pengaturan profil</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.outlineBtnFull, { borderColor: t.border, marginBottom: SPACE.sm }]}
          onPress={() => setConfirmClearCustom(true)}
          accessibilityRole="button"
          accessibilityLabel="Hapus data produk tersimpan"
        >
          <Text style={[TYPE.subMedium, { color: t.text }]}>Hapus data produk tersimpan</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.dangerBtn, { borderColor: t.danger }]}
          onPress={() => setConfirmDeleteAll(true)}
          accessibilityRole="button"
          accessibilityLabel="Hapus semua data"
        >
          <Text style={[TYPE.subMedium, { color: t.danger }]}>Hapus semua data saya</Text>
        </TouchableOpacity>
      </View>

      {showDiagnostics ? (
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[TYPE.subSemi, { color: t.text, marginBottom: SPACE.xs }]}>
            Diagnostik OCR
          </Text>
          <Text style={[TYPE.caption, { color: t.muted, marginBottom: SPACE.sm }]}>
            {getLastOcrDiagnostics()
              ? `Terakhir: ${getLastOcrDiagnostics().analysisStatus} · ${getLastOcrDiagnostics().modelUsed} · ${getLastOcrDiagnostics().humanReason}`
              : 'Belum ada percobaan OCR pada sesi ini.'}
          </Text>
          <TouchableOpacity
            style={[styles.outlineBtnFull, { borderColor: t.brand }]}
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
            <Text style={[TYPE.subMedium, { color: t.brand }]}>Salin laporan</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <TouchableOpacity
        onPress={() => {
          const next = devTapCount + 1;
          setDevTapCount(next);
          if (next >= 3) setShowDiagnostics(true);
        }}
        activeOpacity={0.9}
      >
        <Text style={[TYPE.caption, { color: t.muted, textAlign: 'center', marginTop: SPACE.sm }]}>
          NutriSip v1.0.0 · Penyimpanan lokal di perangkat
        </Text>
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
