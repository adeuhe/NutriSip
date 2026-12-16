import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  ScrollView,
  Platform,
  Linking,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import VerificationModal from '../components/VerificationModal';
import ResultModal from '../components/ResultModal';
import WebCameraModal from '../components/WebCameraModal';
import { ConfirmDialog } from '../components/FeedbackUI';
import { calculateNutriGrade } from '../services/nutritionCalculator';
import { storageService } from '../services/storage';
import { extractNutritionFromImage } from '../services/visionOcr';
import { saveToCustomDataset } from '../services/datasetMatcher';
import { SEED_BEVERAGE_DATASET } from '../data/beverageDataset';
import { useTheme } from '../theme/ThemeContext';
import { TYPE, SPACE, RADIUS, HAIRLINE } from '../theme';

const PRESET_BEVERAGE_SAMPLES = SEED_BEVERAGE_DATASET.slice(0, 4);

function resolvePackageFields({ servingSize, servingsPerContainer = null, packageSize = null }) {
  const sSize = Number(servingSize);
  const sCount = Number(servingsPerContainer);
  const hasServing = Number.isFinite(sSize) && sSize > 0;
  const hasCount = servingsPerContainer !== null && servingsPerContainer !== undefined && Number.isFinite(sCount) && sCount > 0;

  if (hasServing && hasCount) {
    return {
      servingsPerContainer: sCount,
      packageSize: Number((sSize * sCount).toFixed(1)),
      packageSizeAssumed: false,
    };
  }
  const explicitPkg = Number(packageSize);
  if (packageSize !== null && packageSize !== undefined && Number.isFinite(explicitPkg) && explicitPkg > 0) {
    return {
      servingsPerContainer: hasServing ? Number((explicitPkg / sSize).toFixed(2)) : null,
      packageSize: explicitPkg,
      packageSizeAssumed: false,
    };
  }
  return {
    servingsPerContainer: null,
    packageSize: null,
    packageSizeAssumed: true,
  };
}

export default function ScannerScreen({
  userProfile,
  activeConfig = null,
  isDarkMode = false,
  onScanSaved,
  onNavigateToHome,
}) {
  const { colors: t, staticColors } = useTheme(isDarkMode);
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedImageBase64, setSelectedImageBase64] = useState(null);
  const [selectedImageMimeType, setSelectedImageMimeType] = useState('image/jpeg');
  const [analyzing, setAnalyzing] = useState(false);
  const [showWebCamera, setShowWebCamera] = useState(false);
  const cancelAnalysisRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Dialog state (cross-platform)
  const [dialog, setDialog] = useState({
    visible: false,
    title: '',
    message: '',
    confirmLabel: 'Tutup',
    cancelLabel: null,
    dismissible: true,
    onConfirm: null,
    onCancel: null,
  });

  // Modals state
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [ocrData, setOcrData] = useState(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [calculationResult, setCalculationResult] = useState(null);

  useEffect(() => {
    if (Platform.OS !== 'android' || !ImagePicker.getPendingResultAsync) return;
    ImagePicker.getPendingResultAsync()
      .then(pending => {
        if (pending && !pending.canceled && pending.assets?.length) {
          const asset = pending.assets[0];
          setSelectedImage(asset.uri);
          setSelectedImageBase64(asset.base64 || null);
          setSelectedImageMimeType(asset.mimeType || 'image/jpeg');
        }
      })
      .catch(() => {});
  }, []);

  const closeDialog = () => {
    setDialog(prev => ({ ...prev, visible: false }));
  };

  const resetScannerState = () => {
    setSelectedImage(null);
    setSelectedImageBase64(null);
    setOcrData(null);
    setCalculationResult(null);
    setShowVerificationModal(false);
    setShowResultModal(false);
    setAnalyzing(false);
    cancelAnalysisRef.current = false;
  };

  const openInfoDialog = (
    title,
    message,
    confirmLabel = 'Tutup',
    cancelLabel = null,
    onConfirm = null,
    onCancel = null,
    dismissible = true
  ) => {
    setDialog({
      visible: true,
      title,
      message,
      confirmLabel,
      cancelLabel,
      dismissible,
      onConfirm: onConfirm || closeDialog,
      onCancel: onCancel || closeDialog,
    });
  };

  const askManualEntry = ({ detail = '', apiKeyMissing = false } = {}) => {
    if (!isMountedRef.current || cancelAnalysisRef.current || dialog.visible) return;
    const message = apiKeyMissing
      ? 'Kunci OCR belum diatur sehingga foto tidak dapat dibaca otomatis. Apakah kamu mau menulis manual?\n\nKunci OCR dapat diatur di tab Profil.'
      : `Tabel nilai gizi pada foto ini tidak terbaca. Apakah kamu mau menulis manual?${detail ? `\n\nDetail: ${detail}` : ''}`;

    openInfoDialog(
      'Aplikasi tidak dapat membaca',
      message,
      'Ya, tulis manual',
      'Tidak',
      () => {
        closeDialog();
        openManualVerification();
      },
      () => {
        closeDialog();
        resetScannerState();
        onNavigateToHome?.();
      },
      false
    );
  };

  const openManualVerification = () => {
    setOcrData({
      productName: '',
      servingSize: null,
      servingsPerContainer: null,
      packageSize: null,
      packageSizeAssumed: true,
      sugar: null,
      sodium: null,
      fat: null,
      source: 'manual',
    });
    setShowVerificationModal(true);
  };

  const handleTakePhoto = async () => {
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        setShowWebCamera(true);
        return;
      }
      try {
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          base64: true,
        });
        if (!result.canceled && result.assets?.length) {
          const asset = result.assets[0];
          setSelectedImage(asset.uri);
          setSelectedImageBase64(asset.base64 || null);
          setSelectedImageMimeType(asset.mimeType || 'image/jpeg');
        }
      } catch {
        openInfoDialog(
          'Kamera tidak tersedia',
          'Browser ini tidak mengizinkan akses kamera langsung. Pilih foto dari galeri atau gunakan sampel di bawah.',
          'Pilih dari galeri',
          'Tutup',
          () => {
            setDialog(prev => ({ ...prev, visible: false }));
            handlePickFromGallery();
          }
        );
      }
      return;
    }

    try {
      const currentPerm = await ImagePicker.getCameraPermissionsAsync();
      let granted = currentPerm.granted;
      if (!granted) {
        const req = await ImagePicker.requestCameraPermissionsAsync();
        granted = req.granted;
        if (!granted && req.canAskAgain === false) {
          openInfoDialog(
            'Izin kamera diperlukan',
            'NutriSip memerlukan kamera untuk memotret label gizi. Aktifkan izin di Pengaturan atau gunakan galeri.',
            'Buka Pengaturan',
            'Pakai galeri',
            () => {
              setDialog(prev => ({ ...prev, visible: false }));
              Linking.openSettings();
            }
          );
          return;
        }
      }
      if (!granted) {
        openInfoDialog(
          'Izin kamera ditolak',
          'Anda tetap bisa memilih foto dari galeri atau mencoba daftar sampel minuman.',
          'Pilih dari galeri',
          'Tutup',
          () => {
            setDialog(prev => ({ ...prev, visible: false }));
            handlePickFromGallery();
          }
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets?.length) {
        const asset = result.assets[0];
        setSelectedImage(asset.uri);
        setSelectedImageBase64(asset.base64 || null);
        setSelectedImageMimeType(asset.mimeType || 'image/jpeg');
      }
    } catch {
      openInfoDialog(
        'Gagal membuka kamera',
        'Periksa izin kamera perangkat atau pilih foto dari galeri.'
      );
    }
  };

  const handlePickFromGallery = async () => {
    try {
      if (Platform.OS !== 'web') {
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permissionResult.granted) {
          openInfoDialog(
            'Izin galeri ditolak',
            'Aktifkan izin galeri untuk memilih foto kemasan, atau isi angka secara manual.'
          );
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets?.length) {
        const asset = result.assets[0];
        setSelectedImage(asset.uri);
        setSelectedImageBase64(asset.base64 || null);
        setSelectedImageMimeType(asset.mimeType || 'image/jpeg');
      }
    } catch {
      openInfoDialog('Gagal membuka galeri', 'Coba pilih ulang gambar atau isi angka manual.');
    }
  };

  const handleSelectPreset = preset => {
    const pkgFields = resolvePackageFields({
      servingSize: preset.servingSize,
      servingsPerContainer: preset.servingsPerContainer ?? null,
      packageSize: preset.packageSize ?? null,
    });
    setOcrData({
      productName: preset.name,
      servingSize: preset.servingSize,
      ...pkgFields,
      sugar: preset.sugar,
      sodium: preset.sodium,
      fat: preset.fat,
      source: 'dataset',
    });
    setSelectedImage(null);
    setSelectedImageBase64(null);
    setShowVerificationModal(true);
  };

  const handleStartAnalysis = async () => {
    if (!selectedImage || !selectedImageBase64) {
      openManualVerification();
      return;
    }

    if (analyzing || showVerificationModal) return;
    cancelAnalysisRef.current = false;
    setAnalyzing(true);
    try {
      const ocrResult = await extractNutritionFromImage({
        base64: selectedImageBase64,
        mimeType: selectedImageMimeType,
      });
      if (cancelAnalysisRef.current) return;

      if (ocrResult.analysisStatus === 'NO_TABLE') {
        askManualEntry();
        return;
      }

      const fields = ocrResult.fields || {};
      const pkgFields = resolvePackageFields({
        servingSize: fields.servingSize,
        servingsPerContainer: fields.servingsPerContainer ?? null,
      });

      setOcrData({
        productName: ocrResult.productName || '',
        servingSize: fields.servingSize,
        ...pkgFields,
        sugar: fields.sugar,
        sodium: fields.sodium,
        fat: fields.fat,
        rejectedFields: ocrResult.rejectedFields || [],
        source: ocrResult.analysisStatus === 'INCOMPLETE' ? 'ocr_incomplete' : 'ocr',
      });
      setShowVerificationModal(true);
    } catch (error) {
      if (cancelAnalysisRef.current || !isMountedRef.current) return;
      if (error.code === 'API_KEY_MISSING') {
        askManualEntry({ apiKeyMissing: true });
      } else {
        askManualEntry({ detail: error?.message || 'Gagal membaca gambar.' });
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const handleConfirmCalculation = async verifiedData => {
    setShowVerificationModal(false);
    await saveToCustomDataset({
      ...verifiedData,
      source: verifiedData.source || ocrData?.source || 'manual',
    });

    const calculated = calculateNutriGrade({
      sugar: verifiedData.sugar,
      sodium: verifiedData.sodium,
      fat: verifiedData.fat,
      servingSize: verifiedData.servingSize,
      packageSize: verifiedData.packageSize,
      userProfile,
      config: activeConfig,
    });

    if (!calculated.isValid) {
      openInfoDialog('Input tidak valid', calculated.validationError || 'Periksa kembali angka gizi.');
      return;
    }

    setCalculationResult({
      ...calculated,
      productName: verifiedData.productName,
      servingSize: verifiedData.servingSize,
      servingsPerContainer: verifiedData.servingsPerContainer ?? null,
      packageSize: calculated.packageSize,
      packageSizeAssumed: Boolean(verifiedData.packageSizeAssumed),
    });
    setShowResultModal(true);
  };

  const handleSaveToHistory = async () => {
    if (!calculationResult) return;

    const historyItem = {
      id: 'drink-scan-' + Date.now(),
      productName: calculationResult.productName,
      timestamp: new Date().toISOString(),
      imageUri: null,
      servingSize: calculationResult.servingSize,
      packageSize: calculationResult.packageSize,
      totalPackageSugar: calculationResult.totalPackageSugar,
      sugar: calculationResult.sugar,
      sodium: calculationResult.sodium,
      fat: calculationResult.fat,
      sugarLevel: calculationResult.sugarLevel,
      sodiumLevel: calculationResult.sodiumLevel,
      fatLevel: calculationResult.fatLevel,
      overallGrade: calculationResult.overallGrade,
      overallColor: calculationResult.colorInfo.hex,
      score: calculationResult.score,
      configVersion: calculationResult.configVersion ?? activeConfig?.version ?? 1,
      statusText: calculationResult.summary,
    };

    await storageService.addScanItem(historyItem);
    setShowResultModal(false);
    if (onScanSaved) onScanSaved();
  };

  return (
    <Animated.View style={[styles.container, { backgroundColor: t.bg }]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Animated.Text style={[TYPE.captionMedium, { color: t.muted, marginBottom: SPACE.xs }]}>
          Langkah 1 dari 3 · Ambil atau pilih foto
        </Animated.Text>
        <Animated.Text style={[TYPE.h1, { color: t.text, marginBottom: SPACE.md }]}>
          Pindai label gizi
        </Animated.Text>

        {/* Minimal Viewfinder Frame */}
        <Animated.View style={[styles.viewfinder, { borderColor: t.border, backgroundColor: t.surfaceMuted }]}>
          {selectedImage ? (
            <Image source={{ uri: selectedImage }} style={styles.previewImg} resizeMode="cover" />
          ) : (
            <View style={[styles.placeholder, { backgroundColor: '#17201B' }]}>
              <View style={[styles.thinFrame, { borderColor: 'rgba(255,255,255,0.6)' }]} />
              <Animated.Text style={[TYPE.sub, { color: '#FFFFFF', textAlign: 'center', paddingHorizontal: SPACE.xl }]}>
                Luruskan tabel Informasi Nilai Gizi di dalam bingkai
              </Animated.Text>
            </View>
          )}
        </Animated.View>

        {selectedImage ? (
          <View style={styles.photoStatus}>
            <Animated.Text style={[TYPE.caption, { color: t.muted }]}>Foto siap dianalisis</Animated.Text>
            <TouchableOpacity
              onPress={() => {
                setSelectedImage(null);
                setSelectedImageBase64(null);
              }}
              accessibilityRole="button"
              accessibilityLabel="Hapus foto terpilih"
            >
              <Animated.Text style={[TYPE.captionMedium, { color: t.danger }]}>Hapus foto</Animated.Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Uniform Action Buttons */}
        <View style={styles.btnRow}>
          <TouchableOpacity
            style={styles.flex}
            onPress={handleTakePhoto}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Ambil foto"
          >
            <Animated.View style={[styles.secondaryBtn, { backgroundColor: t.surface, borderColor: t.border }]}>
              <Ionicons name="camera-outline" size={18} color={staticColors.brand} />
              <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Ambil foto</Animated.Text>
            </Animated.View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.flex}
            onPress={handlePickFromGallery}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Pilih dari galeri"
          >
            <Animated.View style={[styles.secondaryBtn, { backgroundColor: t.surface, borderColor: t.border }]}>
              <Ionicons name="images-outline" size={18} color={staticColors.brand} />
              <Animated.Text style={[TYPE.subMedium, { color: t.text }]}>Pilih dari galeri</Animated.Text>
            </Animated.View>
          </TouchableOpacity>
        </View>

        {/* Primary Action */}
        {analyzing ? (
          <Animated.View style={[styles.loadingRow, { borderColor: t.border, backgroundColor: t.surface }]}>
            <ActivityIndicator size="small" color={staticColors.brand} />
            <Animated.Text style={[TYPE.sub, { color: t.text, flex: 1 }]}>Membaca tabel gizi...</Animated.Text>
            <TouchableOpacity
              onPress={() => {
                cancelAnalysisRef.current = true;
                setAnalyzing(false);
              }}
              accessibilityRole="button"
              accessibilityLabel="Batalkan analisis"
            >
              <Animated.Text style={[TYPE.subMedium, { color: t.danger }]}>Batal</Animated.Text>
            </TouchableOpacity>
          </Animated.View>
        ) : (
          <TouchableOpacity
            onPress={handleStartAnalysis}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={selectedImage ? 'Analisis label foto' : 'Isi angka manual'}
          >
            <Animated.View style={[styles.primaryBtn, { backgroundColor: t.brand }]}>
              <Animated.Text style={[TYPE.bodyMedium, { color: t.onBrand, fontWeight: '600' }]}>
                {selectedImage ? 'Analisis label' : 'Isi angka manual'}
              </Animated.Text>
            </Animated.View>
          </TouchableOpacity>
        )}

        {/* Samples Card */}
        <Animated.View style={[styles.samplesCard, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Animated.Text style={[TYPE.subMedium, { color: t.text, marginBottom: SPACE.xs }]}>
            Sampel cepat
          </Animated.Text>
          {PRESET_BEVERAGE_SAMPLES.map((sample, idx) => (
            <TouchableOpacity
              key={sample.id || idx}
              onPress={() => handleSelectPreset(sample)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`Coba sampel ${sample.name}`}
            >
              <Animated.View
                style={[
                  styles.sampleRow,
                  {
                    borderBottomColor: t.border,
                    borderBottomWidth: idx === PRESET_BEVERAGE_SAMPLES.length - 1 ? 0 : HAIRLINE,
                  },
                ]}
              >
                <Animated.Text style={[TYPE.sub, { color: t.text, flex: 1 }]} numberOfLines={1}>
                  {sample.name}
                </Animated.Text>
                <Animated.Text style={[TYPE.caption, { color: t.brand }]}>{sample.category}</Animated.Text>
              </Animated.View>
            </TouchableOpacity>
          ))}
        </Animated.View>

      <VerificationModal
        visible={showVerificationModal}
        initialData={ocrData}
        previewImageUri={selectedImage}
        isDarkMode={isDarkMode}
        onClose={() => setShowVerificationModal(false)}
        onConfirmCalculation={handleConfirmCalculation}
      />

      <ResultModal
        visible={showResultModal}
        result={calculationResult}
        productName={calculationResult?.productName}
        isDarkMode={isDarkMode}
        onSaveAndClose={handleSaveToHistory}
        onCloseOnly={() => setShowResultModal(false)}
      />

      <WebCameraModal
        visible={showWebCamera}
        onClose={() => setShowWebCamera(false)}
        onCapture={({ uri, base64, mimeType }) => {
          setShowWebCamera(false);
          setSelectedImage(uri);
          setSelectedImageBase64(base64);
          setSelectedImageMimeType(mimeType);
        }}
        onFallbackFile={handlePickFromGallery}
      />

      <ConfirmDialog
        visible={dialog.visible}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        cancelLabel={dialog.cancelLabel}
        dismissible={dialog.dismissible}
        isDarkMode={isDarkMode}
        onCancel={dialog.onCancel || closeDialog}
        onConfirm={dialog.onConfirm}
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
  viewfinder: {
    height: 196,
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    overflow: 'hidden',
    marginBottom: SPACE.md,
  },
  previewImg: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thinFrame: {
    position: 'absolute',
    top: 18,
    bottom: 18,
    left: 18,
    right: 18,
    borderWidth: 1,
    borderRadius: RADIUS.control,
  },
  photoStatus: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACE.md,
  },
  btnRow: {
    flexDirection: 'row',
    gap: SPACE.sm,
    marginBottom: SPACE.md,
  },
  secondaryBtn: {
    flex: 1,
    height: 44,
    borderWidth: HAIRLINE,
    borderRadius: RADIUS.control,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.sm,
  },
  primaryBtn: {
    height: 46,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACE.xl,
  },
  loadingRow: {
    height: 46,
    borderRadius: RADIUS.control,
    borderWidth: HAIRLINE,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACE.md,
    gap: SPACE.md,
    marginBottom: SPACE.xl,
  },
  samplesCard: {
    borderRadius: RADIUS.card,
    borderWidth: HAIRLINE,
    paddingHorizontal: SPACE.lg,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.xs,
  },
  sampleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    gap: SPACE.md,
  },
});
