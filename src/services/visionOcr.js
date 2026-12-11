import AsyncStorage from '@react-native-async-storage/async-storage';

const GEMINI_API_KEY_STORAGE = '@nutrisip_gemini_api_key';
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

/**
 * Ambil API Key Gemini dari env EXPO_PUBLIC_GEMINI_API_KEY atau AsyncStorage
 */
export async function getGeminiApiKey() {
  const envKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (envKey && envKey.trim().length > 0) {
    return envKey.trim();
  }
  try {
    const saved = await AsyncStorage.getItem(GEMINI_API_KEY_STORAGE);
    return saved ? saved.trim() : '';
  } catch (e) {
    console.error('Error reading Gemini API key:', e);
    return '';
  }
}

/**
 * Simpan API Key Gemini ke AsyncStorage
 */
export async function saveGeminiApiKey(apiKey) {
  try {
    const trimmed = (apiKey || '').trim();
    if (!trimmed) {
      await AsyncStorage.removeItem(GEMINI_API_KEY_STORAGE);
    } else {
      await AsyncStorage.setItem(GEMINI_API_KEY_STORAGE, trimmed);
    }
    return true;
  } catch (e) {
    console.error('Error saving Gemini API key:', e);
    return false;
  }
}

/**
 * Ekstraksi Informasi Nilai Gizi minuman dari gambar menggunakan Gemini Vision
 * dengan temperature = 0 agar output deterministik dan konsisten.
 */
export async function extractNutritionFromImage({ base64, mimeType = 'image/jpeg' }) {
  const apiKey = await getGeminiApiKey();
  if (!apiKey) {
    const err = new Error('API_KEY_MISSING');
    err.code = 'API_KEY_MISSING';
    throw err;
  }

  if (!base64) {
    throw new Error('Data gambar base64 tidak tersedia. Silakan pilih ulang foto.');
  }

  const prompt = `Kamu adalah sistem OCR nutrisi kemasan minuman.
Periksa apakah foto ini menampilkan tabel "Informasi Nilai Gizi" (Nutrition Facts) atau hanya tampak depan kemasan.
Ekstrak data berikut secara akurat dan deterministik ke dalam format JSON:
{
  "productName": string (nama merek & varian produk minuman jika terlihat, misal "Torabika Cappuccino" atau "Ichitan Thai Milk Tea"),
  "isTableVisible": boolean (true jika angka tabel Informasi Nilai Gizi / Nutrition Facts terlihat jelas di foto, false jika hanya foto tampak depan kemasan atau tabel tidak terbaca),
  "servingSize": number (PENTING: harus volume cairan SIAP KONSUMSI dalam mililiter (ml), BUKAN berat serbuk dalam gram! Untuk minuman cair botol/kaleng/kotak, ambil angka ml pada Takaran Saji misal 250 atau 300. Untuk minuman serbuk/sachet yang takaran sajinya dalam gram misal "25 g", cari volume air seduhan di cara penyajian misal 150 atau 180 ml; jika tidak tertulis, gunakan 150 ml — JANGAN isi berat gram bubuk seperti 25!),
  "sugar": number (kandungan Gula / Sugar per takaran saji dalam gram (g). Baca persis dari tabel. Jika tidak terlihat di foto, isi 0),
  "sodium": number (kandungan Natrium / Garam / Sodium per takaran saji dalam miligram (mg). Jika tertulis dalam gram (g), kalikan 1000. Jika tidak terlihat di foto, isi 0),
  "fat": number (kandungan Lemak Total / Total Fat per takaran saji dalam gram (g). Baca persis dari tabel. Jika tidak terlihat di foto, isi 0)
}
Hanya kembalikan JSON valid tanpa teks tambahan.`;

  const response = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: base64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gagal memanggil Gemini Vision (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Respons OCR kosong. Pastikan foto tabel nilai gizi terlihat jelas.');
  }

  const parsed = JSON.parse(rawText);
  return {
    productName: String(parsed.productName || 'Minuman Kemasan').trim(),
    isTableVisible: Boolean(parsed.isTableVisible),
    servingSize: parseFloat(parsed.servingSize) || 100,
    sugar: parseFloat(parsed.sugar) || 0,
    sodium: parseFloat(parsed.sodium) || 0,
    fat: parseFloat(parsed.fat) || 0,
  };
}

