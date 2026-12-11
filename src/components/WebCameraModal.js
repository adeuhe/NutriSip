import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Modal kamera berbasis WebRTC (getUserMedia) khusus untuk platform Web (Desktop & Mobile Browser).
 * Otomatis membersihkan stream kamera saat ditutup atau foto diambil.
 */
export default function WebCameraModal({ visible, onClose, onCapture, onFallbackFile }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [starting, setStarting] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) {
      stopStream();
      return undefined;
    }

    let cancelled = false;

    const startCamera = async () => {
      setStarting(true);
      setErrorMsg('');
      try {
        if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
          throw new Error('Browser tidak mendukung akses kamera langsung (getUserMedia).');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStarting(false);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err?.name === 'NotAllowedError'
              ? 'Izin kamera ditolak oleh browser. Izinkan kamera di ikon gembok/alamat browser, atau unggah foto dari galeri.'
              : err?.message || 'Kamera tidak tersedia di perangkat/browser ini.'
          );
          setStarting(false);
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [visible]);

  const handleCapture = () => {
    if (!videoRef.current || Platform.OS !== 'web') return;
    const video = videoRef.current;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const base64 = dataUrl.split(',')[1] || '';
    stopStream();
    onCapture({ uri: dataUrl, base64, mimeType: 'image/jpeg' });
  };

  if (Platform.OS !== 'web') return null;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>Kamera Pemindai Nutrisi</Text>
            <TouchableOpacity
              onPress={() => {
                stopStream();
                onClose();
              }}
              accessibilityRole="button"
              accessibilityLabel="Tutup kamera"
            >
              <Ionicons name="close" size={24} color="#64748b" />
            </TouchableOpacity>
          </View>

          <View style={styles.previewBox}>
            {starting && !errorMsg ? (
              <View style={styles.centerMsg}>
                <ActivityIndicator size="large" color="#22c55e" />
                <Text style={styles.infoText}>Menyalakan kamera...</Text>
              </View>
            ) : null}

            {errorMsg ? (
              <View style={styles.centerMsg}>
                <Ionicons name="videocam-off-outline" size={40} color="#ef4444" />
                <Text style={styles.errorText}>{errorMsg}</Text>
                {onFallbackFile ? (
                  <TouchableOpacity
                    style={styles.fallbackBtn}
                    onPress={() => {
                      stopStream();
                      onClose();
                      onFallbackFile();
                    }}
                  >
                    <Text style={styles.fallbackBtnText}>Pilih Foto dari File/Galeri</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : (
              <video
                ref={videoRef}
                playsInline
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 14 }}
              />
            )}
          </View>

          {!errorMsg && (
            <TouchableOpacity
              style={[styles.captureBtn, starting && styles.captureBtnDisabled]}
              disabled={starting}
              onPress={handleCapture}
              accessibilityRole="button"
              accessibilityLabel="Ambil foto dari kamera"
            >
              <Ionicons name="camera" size={20} color="#ffffff" />
              <Text style={styles.captureBtnText}>Ambil Foto</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  previewBox: {
    width: '100%',
    height: 300,
    backgroundColor: '#0f172a',
    borderRadius: 14,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerMsg: {
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  infoText: {
    color: '#cbd5e1',
    fontSize: 13,
  },
  errorText: {
    color: '#fca5a5',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  fallbackBtn: {
    marginTop: 6,
    backgroundColor: '#16a34a',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  fallbackBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  captureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#16a34a',
    height: 48,
    borderRadius: 14,
  },
  captureBtnDisabled: {
    backgroundColor: '#86efac',
  },
  captureBtnText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 15,
  },
});
