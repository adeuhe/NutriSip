/**
 * Sinkronisasi Profil & Riwayat Pindaian per Akun ke Supabase (RLS: auth.uid() = user_id)
 */

const SYNC_TIMEOUT_MS = 6000;

function getSupabaseEnv() {
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();
  const configured =
    Boolean(url && anonKey) &&
    !url.includes('your-project-ref') &&
    !anonKey.includes('your-supabase-anon-key');
  return { url, anonKey, configured };
}

async function fetchWithTimeout(url, options = {}, timeoutMs = SYNC_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function buildAuthHeaders(anonKey, accessToken, extra = {}) {
  return {
    apikey: anonKey,
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

function mapRemoteProfileToLocal(row) {
  if (!row) return null;
  return {
    name: row.name || '',
    email: row.email || '',
    age: row.age ?? null,
    gender: row.gender || 'Laki-laki',
    heightCm: row.height_cm ?? null,
    weightKg: row.weight_kg ?? null,
    healthFocus: row.health_focus || 'umum',
    dailySugarLimit: Number(row.daily_sugar_limit) || 50,
    dailySodiumLimit: Number(row.daily_sodium_limit) || 2000,
    isConfigured: row.is_configured !== false,
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

function mapRemoteScanToLocal(row) {
  return {
    id: row.id,
    productName: row.product_name,
    timestamp: row.scanned_at,
    imageUri: null,
    servingSize: Number(row.serving_size_ml) || 100,
    servingsPerContainer: row.servings_per_container != null ? Number(row.servings_per_container) : null,
    packageSize: row.package_size_ml != null ? Number(row.package_size_ml) : Number(row.serving_size_ml) || 100,
    totalPackageSugar: Number(row.total_package_sugar) || 0,
    sugar: Number(row.sugar_per100) || 0,
    sodium: Number(row.sodium_per100) || 0,
    fat: Number(row.fat_per100) || 0,
    sugarLevel: row.sugar_level || 'B',
    sodiumLevel: row.sodium_level || 'A',
    fatLevel: row.fat_level || 'A',
    overallGrade: row.overall_grade || 'B',
    overallColor: row.overall_color || '#8BC34A',
    score: Number(row.score) || 0,
    configVersion: Number(row.config_version) || 1,
    statusText: row.status_text || '',
    verification: row.verification || 'manual',
  };
}

export const userSyncService = {
  async fetchUserProfile(session) {
    const { url, anonKey, configured } = getSupabaseEnv();
    if (!configured || !session?.access_token || !session?.user?.id) return null;

    try {
      const res = await fetchWithTimeout(
        `${url}/rest/v1/user_profiles?user_id=eq.${encodeURIComponent(session.user.id)}&select=*&limit=1`,
        { headers: buildAuthHeaders(anonKey, session.access_token) }
      );
      if (!res.ok) return null;
      const rows = await res.json();
      return Array.isArray(rows) && rows.length > 0 ? mapRemoteProfileToLocal(rows[0]) : null;
    } catch {
      return null;
    }
  },

  async upsertUserProfile(session, profile) {
    const { url, anonKey, configured } = getSupabaseEnv();
    if (!configured || !session?.access_token || !session?.user?.id || !profile) return false;

    try {
      const payload = {
        user_id: session.user.id,
        email: profile.email || session.user.email || '',
        name: profile.name || session.user.fullName || 'Pengguna',
        age: profile.age ?? null,
        gender: profile.gender || 'Laki-laki',
        height_cm: profile.heightCm ?? null,
        weight_kg: profile.weightKg ?? null,
        health_focus: profile.healthFocus || 'umum',
        daily_sugar_limit: Number(profile.dailySugarLimit) || 50,
        daily_sodium_limit: Number(profile.dailySodiumLimit) || 2000,
        is_configured: profile.isConfigured !== false,
        updated_at: new Date().toISOString(),
      };

      const res = await fetchWithTimeout(`${url}/rest/v1/user_profiles?on_conflict=user_id`, {
        method: 'POST',
        headers: buildAuthHeaders(anonKey, session.access_token, {
          Prefer: 'resolution=merge-duplicates,return=minimal',
        }),
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async fetchUserScanHistory(session) {
    const { url, anonKey, configured } = getSupabaseEnv();
    if (!configured || !session?.access_token || !session?.user?.id) return null;

    try {
      const res = await fetchWithTimeout(
        `${url}/rest/v1/user_scan_history?user_id=eq.${encodeURIComponent(session.user.id)}&select=*&order=scanned_at.desc&limit=200`,
        { headers: buildAuthHeaders(anonKey, session.access_token) }
      );
      if (!res.ok) return null;
      const rows = await res.json();
      return Array.isArray(rows) ? rows.map(mapRemoteScanToLocal) : null;
    } catch {
      return null;
    }
  },

  async insertUserScan(session, item) {
    const { url, anonKey, configured } = getSupabaseEnv();
    if (!configured || !session?.access_token || !session?.user?.id || !item?.id) return false;

    try {
      const payload = {
        id: item.id,
        user_id: session.user.id,
        product_name: item.productName || 'Minuman Kemasan',
        scanned_at: item.timestamp || new Date().toISOString(),
        serving_size_ml: Number(item.servingSize) || 100,
        servings_per_container: item.servingsPerContainer != null ? Number(item.servingsPerContainer) : null,
        package_size_ml: item.packageSize != null ? Number(item.packageSize) : Number(item.servingSize) || 100,
        total_package_sugar: Number(item.totalPackageSugar) || 0,
        sugar_per100: Number(item.sugar) || 0,
        sodium_per100: Number(item.sodium) || 0,
        fat_per100: Number(item.fat) || 0,
        sugar_level: item.sugarLevel || 'B',
        sodium_level: item.sodiumLevel || 'A',
        fat_level: item.fatLevel || 'A',
        overall_grade: item.overallGrade || 'B',
        overall_color: item.overallColor || '#8BC34A',
        score: Number(item.score) || 0,
        config_version: Number(item.configVersion) || 1,
        status_text: item.statusText || '',
        verification: item.verification || 'manual',
      };

      const res = await fetchWithTimeout(`${url}/rest/v1/user_scan_history?on_conflict=id`, {
        method: 'POST',
        headers: buildAuthHeaders(anonKey, session.access_token, {
          Prefer: 'resolution=merge-duplicates,return=minimal',
        }),
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async deleteUserScan(session, scanId) {
    const { url, anonKey, configured } = getSupabaseEnv();
    if (!configured || !session?.access_token || !session?.user?.id || !scanId) return false;

    try {
      const res = await fetchWithTimeout(
        `${url}/rest/v1/user_scan_history?id=eq.${encodeURIComponent(scanId)}&user_id=eq.${encodeURIComponent(session.user.id)}`,
        {
          method: 'DELETE',
          headers: buildAuthHeaders(anonKey, session.access_token),
        }
      );
      return res.ok;
    } catch {
      return false;
    }
  },
};

