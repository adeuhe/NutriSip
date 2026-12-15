import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_NUTRI_CONFIG } from './nutritionCalculator';
import { validateNutriConfig } from './configValidation';

const CONFIG_CACHE_KEY = '@nutrisip_active_config_v1';
const REMOTE_BEVERAGES_CACHE_KEY = '@nutrisip_remote_beverages_v1';
const FETCH_TIMEOUT_MS = 4000;

function getSupabaseEnv() {
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  const configured =
    Boolean(url && anonKey) &&
    !url.includes('your-project-ref') &&
    !anonKey.includes('your-supabase-anon-key');
  return { url, anonKey, configured };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ambil konfigurasi aktif dari cache lokal (AsyncStorage), atau fallback ke DEFAULT_NUTRI_CONFIG.
 * Tidak pernah melempar error atau menunda UI.
 */
export async function getCachedConfig() {
  try {
    const raw = await AsyncStorage.getItem(CONFIG_CACHE_KEY);
    if (!raw) return DEFAULT_NUTRI_CONFIG;
    const parsed = JSON.parse(raw);
    const check = validateNutriConfig(parsed);
    if (!check.valid) return DEFAULT_NUTRI_CONFIG;
    return parsed;
  } catch {
    return DEFAULT_NUTRI_CONFIG;
  }
}

/**
 * Ambil daftar minuman published yang sudah di-cache dari backend (jika ada).
 */
export async function getCachedRemoteBeverages() {
  try {
    const raw = await AsyncStorage.getItem(REMOTE_BEVERAGES_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapRemoteBeverage(row) {
  return {
    id: row.id,
    name: row.name,
    aliases: Array.isArray(row.aliases) ? row.aliases : [],
    sugar: Number(row.sugar_per100) || 0,
    sodium: Number(row.sodium_per100) || 0,
    fat: Number(row.fat_per100) || 0,
    servingSize: Number(row.serving_size_ml) || 100,
    servingsPerContainer: row.servings_per_container != null ? Number(row.servings_per_container) : null,
    packageSize: row.package_size_ml != null ? Number(row.package_size_ml) : null,
    sweetener: row.sweetener || 'unknown',
    category: row.category || 'Minuman Kemasan',
    source: row.source || 'remote',
  };
}

/**
 * Sinkronisasi konfigurasi published terbaru dan dataset minuman dari Supabase.
 * Cek versi terlebih dahulu; bila gagal/offline, kembalikan cache atau default.
 */
export async function syncRemoteConfig() {
  const cached = await getCachedConfig();
  const { url, anonKey, configured } = getSupabaseEnv();
  if (!configured) {
    return { config: cached, source: 'default_or_cache', updated: false };
  }

  const headers = {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    Accept: 'application/json',
  };

  let activeConfig = cached;
  let updated = false;

  try {
    // 1. Cek versi terbaru terlebih dahulu
    const verRes = await fetchWithTimeout(
      `${url}/rest/v1/config_versions?select=version&status=eq.published&order=version.desc&limit=1`,
      { headers }
    );
    if (verRes.ok) {
      const verRows = await verRes.json();
      const latestVer = verRows?.[0]?.version;
      if (Number.isFinite(latestVer) && latestVer !== cached.version) {
        const fullRes = await fetchWithTimeout(
          `${url}/rest/v1/config_versions?select=version,status,thresholds,score_bands,score_weights,colors,regulation_source,note,published_at&status=eq.published&order=version.desc&limit=1`,
          { headers }
        );
        if (fullRes.ok) {
          const rows = await fullRes.json();
          const candidate = rows?.[0];
          if (candidate && validateNutriConfig(candidate).valid) {
            await AsyncStorage.setItem(CONFIG_CACHE_KEY, JSON.stringify(candidate));
            activeConfig = candidate;
            updated = true;
          }
        }
      }
    }
  } catch {
    // Offline atau timeout: fallback aman ke cache/default
  }

  try {
    // 2. Sinkronisasi dataset minuman published
    const bevRes = await fetchWithTimeout(
      `${url}/rest/v1/beverages?select=id,name,aliases,category,sugar_per100,sodium_per100,fat_per100,serving_size_ml,servings_per_container,package_size_ml,sweetener,source&status=eq.published&order=name.asc`,
      { headers }
    );
    if (bevRes.ok) {
      const rows = await bevRes.json();
      if (Array.isArray(rows)) {
        const mapped = rows.filter(r => r && r.name).map(mapRemoteBeverage);
        await AsyncStorage.setItem(REMOTE_BEVERAGES_CACHE_KEY, JSON.stringify(mapped));
      }
    }
  } catch {
    // Offline atau timeout: biarkan cache dataset tetap utuh
  }

  return {
    config: activeConfig,
    source: updated ? 'remote' : 'cache',
    updated,
  };
}

/**
 * Fase 3 (opt-in): Kirim kontribusi data label anonim tanpa ID pengguna dan tanpa foto
 * melalui Supabase Edge Function `submit-beverage`.
 */
export async function submitAnonymousContribution({
  productName,
  servingSize,
  servingsPerContainer = null,
  sugar,
  sodium,
  fat,
}) {
  const { url, anonKey, configured } = getSupabaseEnv();
  if (!configured) {
    return { ok: false, reason: 'not_configured' };
  }
  try {
    const res = await fetchWithTimeout(`${url}/functions/v1/submit-beverage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify({
        product_name: String(productName || '').trim(),
        serving_size_ml: Number(servingSize),
        servings_per_container: servingsPerContainer != null ? Number(servingsPerContainer) : null,
        sugar_per_serving: Number(sugar),
        sodium_per_serving: Number(sodium),
        fat_per_serving: Number(fat),
      }),
    });
    if (!res.ok) return { ok: false, reason: `http_${res.status}` };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'network_error' };
  }
}
