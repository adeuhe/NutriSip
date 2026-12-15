import { createClient } from '@supabase/supabase-js';
import { DEFAULT_NUTRI_CONFIG } from '@shared/services/nutritionCalculator';
import { SEED_BEVERAGE_DATASET } from '@shared/data/beverageDataset';

const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes('your-project-ref') &&
    !SUPABASE_ANON_KEY.includes('your-supabase-anon-key')
);

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const DEMO_STORAGE_KEY = 'nutrisip_admin_demo_db_v1';
const DEMO_SESSION_KEY = 'nutrisip_admin_demo_session_v1';

function buildInitialDemoDb() {
  const initialBeverages = SEED_BEVERAGE_DATASET.map(item => ({
    id: item.id,
    name: item.name,
    aliases: item.aliases || [],
    category: item.category || 'Minuman Kemasan',
    sugar_per100: item.sugar,
    sodium_per100: item.sodium,
    fat_per100: item.fat,
    serving_size_ml: item.servingSize || 100,
    servings_per_container: item.servingsPerContainer ?? null,
    package_size_ml: item.packageSize ?? null,
    sweetener: 'unknown',
    source: 'seed',
    status: 'published',
    updated_at: new Date().toISOString(),
  }));

  return {
    config_versions: [
      {
        id: 'cfg-v1',
        version: 1,
        status: 'published',
        thresholds: structuredClone(DEFAULT_NUTRI_CONFIG.thresholds),
        score_bands: structuredClone(DEFAULT_NUTRI_CONFIG.score_bands),
        score_weights: structuredClone(DEFAULT_NUTRI_CONFIG.score_weights),
        colors: structuredClone(DEFAULT_NUTRI_CONFIG.colors),
        regulation_source: 'Peraturan BPOM No. 10 Tahun 2026',
        note: 'Konfigurasi awal NutriSip sesuai ambang batas BPOM 10/2026.',
        created_by: 'system',
        created_at: new Date().toISOString(),
        published_at: new Date().toISOString(),
      },
    ],
    beverages: initialBeverages,
    audit_log: [
      {
        id: 'aud-1',
        actor: 'system',
        actor_email: 'system@nutrisip.id',
        action: 'publish_config',
        entity: 'config_versions',
        entity_id: 'v1',
        before: null,
        after: { version: 1, status: 'published' },
        created_at: new Date().toISOString(),
      },
    ],
    submission_queue: [
      {
        id: 'sub-demo-1',
        product_name: 'Teh Melati Botol 360',
        serving_size_ml: 240,
        servings_per_container: 1.5,
        sugar_per_serving: 22,
        sodium_per_serving: 60,
        fat_per_serving: 0,
        status: 'pending',
        review_note: null,
        created_at: new Date().toISOString(),
      },
    ],
  };
}

function readDemoDb() {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const init = buildInitialDemoDb();
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(init));
      return init;
    }
    return JSON.parse(raw);
  } catch {
    return buildInitialDemoDb();
  }
}

function writeDemoDb(db) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
}

export async function getSessionUser() {
  if (!isSupabaseConfigured) {
    try {
      const raw = localStorage.getItem(DEMO_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  const { data } = await supabase.auth.getUser();
  if (!data?.user) return null;
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('user_id', data.user.id)
    .maybeSingle();
  return {
    id: data.user.id,
    email: data.user.email,
    role: profile?.role || 'editor',
  };
}

export async function signInWithEmail(email, password) {
  if (!isSupabaseConfigured) {
    const role = email.toLowerCase().includes('editor') ? 'editor' : 'admin';
    const user = { id: 'demo-user-1', email: email || 'admin@nutrisip.id', role };
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(user));
    return user;
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message || 'Gagal masuk. Periksa email dan kata sandi.');
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (!profile) {
    await supabase.auth.signOut();
    throw new Error('Akun ini belum memiliki role staff (editor/admin) di tabel profiles.');
  }
  return { id: data.user.id, email: data.user.email, role: profile.role };
}

export async function signOutUser() {
  if (!isSupabaseConfigured) {
    localStorage.removeItem(DEMO_SESSION_KEY);
    return;
  }
  await supabase.auth.signOut();
}

export async function fetchDashboardData() {
  if (!isSupabaseConfigured) {
    const db = readDemoDb();
    return {
      configs: [...db.config_versions].sort((a, b) => b.version - a.version),
      beverages: [...db.beverages],
      auditLogs: [...db.audit_log].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
      submissions: [...db.submission_queue].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
    };
  }
  const [cfgRes, bevRes, audRes, subRes] = await Promise.all([
    supabase.from('config_versions').select('*').order('version', { ascending: false }),
    supabase.from('beverages').select('*').order('name', { ascending: true }),
    supabase.from('audit_log').select('*').order('created_at', { ascending: false }).limit(200),
    supabase.from('submission_queue').select('*').order('created_at', { ascending: false }).limit(100),
  ]);
  if (cfgRes.error) throw new Error(cfgRes.error.message);
  if (bevRes.error) throw new Error(bevRes.error.message);
  return {
    configs: cfgRes.data || [],
    beverages: bevRes.data || [],
    auditLogs: audRes.data || [],
    submissions: subRes.data || [],
  };
}

export async function saveDraftConfig(draftConfig, user) {
  if (!isSupabaseConfigured) {
    const db = readDemoDb();
    const existingDraft = db.config_versions.find(c => c.status === 'draft');
    const maxVer = db.config_versions.reduce((m, c) => Math.max(m, c.version), 0);
    const now = new Date().toISOString();

    if (existingDraft) {
      const before = structuredClone(existingDraft);
      Object.assign(existingDraft, {
        thresholds: draftConfig.thresholds,
        score_bands: draftConfig.score_bands,
        score_weights: draftConfig.score_weights,
        colors: draftConfig.colors,
        regulation_source: draftConfig.regulation_source,
        note: draftConfig.note || existingDraft.note,
      });
      db.audit_log.unshift({
        id: `aud-${Date.now()}`,
        actor: user.id,
        actor_email: user.email,
        action: 'update_draft_config',
        entity: 'config_versions',
        entity_id: `v${existingDraft.version}`,
        before,
        after: structuredClone(existingDraft),
        created_at: now,
      });
      writeDemoDb(db);
      return existingDraft;
    }

    const created = {
      id: `cfg-v${maxVer + 1}`,
      version: maxVer + 1,
      status: 'draft',
      thresholds: draftConfig.thresholds,
      score_bands: draftConfig.score_bands,
      score_weights: draftConfig.score_weights,
      colors: draftConfig.colors,
      regulation_source: draftConfig.regulation_source || 'Peraturan BPOM No. 10 Tahun 2026',
      note: draftConfig.note || '',
      created_by: user.id,
      created_at: now,
      published_at: null,
    };
    db.config_versions.push(created);
    db.audit_log.unshift({
      id: `aud-${Date.now()}`,
      actor: user.id,
      actor_email: user.email,
      action: 'create_draft_config',
      entity: 'config_versions',
      entity_id: `v${created.version}`,
      before: null,
      after: structuredClone(created),
      created_at: now,
    });
    writeDemoDb(db);
    return created;
  }

  const { data: existingDraft } = await supabase
    .from('config_versions')
    .select('*')
    .eq('status', 'draft')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existingDraft) {
    const { data, error } = await supabase
      .from('config_versions')
      .update({
        thresholds: draftConfig.thresholds,
        score_bands: draftConfig.score_bands,
        score_weights: draftConfig.score_weights,
        colors: draftConfig.colors,
        regulation_source: draftConfig.regulation_source,
        note: draftConfig.note || existingDraft.note,
      })
      .eq('id', existingDraft.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    await supabase.from('audit_log').insert({
      actor: user.id,
      actor_email: user.email,
      action: 'update_draft_config',
      entity: 'config_versions',
      entity_id: `v${data.version}`,
      before: existingDraft,
      after: data,
    });
    return data;
  }

  const { data: latest } = await supabase
    .from('config_versions')
    .select('version')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextVer = (latest?.version || 0) + 1;

  const { data, error } = await supabase
    .from('config_versions')
    .insert({
      version: nextVer,
      status: 'draft',
      thresholds: draftConfig.thresholds,
      score_bands: draftConfig.score_bands,
      score_weights: draftConfig.score_weights,
      colors: draftConfig.colors,
      regulation_source: draftConfig.regulation_source || 'Peraturan BPOM No. 10 Tahun 2026',
      note: draftConfig.note || '',
      created_by: user.id,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  await supabase.from('audit_log').insert({
    actor: user.id,
    actor_email: user.email,
    action: 'create_draft_config',
    entity: 'config_versions',
    entity_id: `v${data.version}`,
    before: null,
    after: data,
  });
  return data;
}

export async function publishConfigVersion({ config, note, regulationSource, user }) {
  if (user.role !== 'admin') {
    throw new Error('Hanya role admin yang diperbolehkan mempublikasikan konfigurasi.');
  }
  const now = new Date().toISOString();

  if (!isSupabaseConfigured) {
    const db = readDemoDb();
    const prevPublished = db.config_versions.find(c => c.status === 'published');
    if (prevPublished) prevPublished.status = 'archived';

    const existingDraft = db.config_versions.find(c => c.status === 'draft');
    let published;
    if (existingDraft && config.id === existingDraft.id) {
      existingDraft.status = 'published';
      existingDraft.thresholds = config.thresholds;
      existingDraft.score_bands = config.score_bands;
      existingDraft.score_weights = config.score_weights;
      existingDraft.colors = config.colors;
      existingDraft.regulation_source = regulationSource;
      existingDraft.note = note;
      existingDraft.published_at = now;
      published = existingDraft;
    } else {
      const maxVer = db.config_versions.reduce((m, c) => Math.max(m, c.version), 0);
      published = {
        id: `cfg-v${maxVer + 1}`,
        version: maxVer + 1,
        status: 'published',
        thresholds: structuredClone(config.thresholds),
        score_bands: structuredClone(config.score_bands),
        score_weights: structuredClone(config.score_weights),
        colors: structuredClone(config.colors),
        regulation_source: regulationSource,
        note,
        created_by: user.id,
        created_at: now,
        published_at: now,
      };
      db.config_versions.push(published);
    }

    db.audit_log.unshift({
      id: `aud-${Date.now()}`,
      actor: user.id,
      actor_email: user.email,
      action: 'publish_config',
      entity: 'config_versions',
      entity_id: `v${published.version}`,
      before: prevPublished ? { version: prevPublished.version, thresholds: prevPublished.thresholds } : null,
      after: { version: published.version, note, regulation_source: regulationSource },
      created_at: now,
    });
    writeDemoDb(db);
    return published;
  }

  const { data: prevPublished } = await supabase
    .from('config_versions')
    .select('*')
    .eq('status', 'published')
    .maybeSingle();

  if (prevPublished) {
    await supabase
      .from('config_versions')
      .update({ status: 'archived' })
      .eq('id', prevPublished.id);
  }

  const { data: latest } = await supabase
    .from('config_versions')
    .select('version')
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextVer = (latest?.version || 0) + 1;

  let published;
  if (config.id && config.status === 'draft') {
    const { data, error } = await supabase
      .from('config_versions')
      .update({
        status: 'published',
        thresholds: config.thresholds,
        score_bands: config.score_bands,
        score_weights: config.score_weights,
        colors: config.colors,
        regulation_source: regulationSource,
        note,
        published_at: now,
      })
      .eq('id', config.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    published = data;
  } else {
    const { data, error } = await supabase
      .from('config_versions')
      .insert({
        version: nextVer,
        status: 'published',
        thresholds: config.thresholds,
        score_bands: config.score_bands,
        score_weights: config.score_weights,
        colors: config.colors,
        regulation_source: regulationSource,
        note,
        created_by: user.id,
        published_at: now,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    published = data;
  }

  await supabase.from('audit_log').insert({
    actor: user.id,
    actor_email: user.email,
    action: 'publish_config',
    entity: 'config_versions',
    entity_id: `v${published.version}`,
    before: prevPublished ? { version: prevPublished.version, thresholds: prevPublished.thresholds } : null,
    after: { version: published.version, note, regulation_source: regulationSource },
  });
  return published;
}

export async function upsertBeverage(beverage, user) {
  const now = new Date().toISOString();
  const payload = {
    ...beverage,
    updated_by: user.id,
    updated_at: now,
  };

  if (!isSupabaseConfigured) {
    const db = readDemoDb();
    const idx = db.beverages.findIndex(b => b.id === payload.id);
    const before = idx >= 0 ? structuredClone(db.beverages[idx]) : null;
    if (idx >= 0) db.beverages[idx] = payload;
    else db.beverages.unshift(payload);

    db.audit_log.unshift({
      id: `aud-${Date.now()}`,
      actor: user.id,
      actor_email: user.email,
      action: before ? 'update_beverage' : 'create_beverage',
      entity: 'beverages',
      entity_id: payload.id,
      before,
      after: payload,
      created_at: now,
    });
    writeDemoDb(db);
    return payload;
  }

  const { data: existing } = await supabase
    .from('beverages')
    .select('*')
    .eq('id', payload.id)
    .maybeSingle();

  const { data, error } = await supabase
    .from('beverages')
    .upsert(payload)
    .select()
    .single();
  if (error) throw new Error(error.message);

  await supabase.from('audit_log').insert({
    actor: user.id,
    actor_email: user.email,
    action: existing ? 'update_beverage' : 'create_beverage',
    entity: 'beverages',
    entity_id: data.id,
    before: existing || null,
    after: data,
  });
  return data;
}

export async function deleteBeverage(id, user) {
  if (user.role !== 'admin') {
    throw new Error('Hanya admin yang boleh menghapus item dataset.');
  }
  const now = new Date().toISOString();
  if (!isSupabaseConfigured) {
    const db = readDemoDb();
    const existing = db.beverages.find(b => b.id === id);
    db.beverages = db.beverages.filter(b => b.id !== id);
    db.audit_log.unshift({
      id: `aud-${Date.now()}`,
      actor: user.id,
      actor_email: user.email,
      action: 'delete_beverage',
      entity: 'beverages',
      entity_id: id,
      before: existing || null,
      after: null,
      created_at: now,
    });
    writeDemoDb(db);
    return;
  }
  const { data: existing } = await supabase.from('beverages').select('*').eq('id', id).maybeSingle();
  const { error } = await supabase.from('beverages').delete().eq('id', id);
  if (error) throw new Error(error.message);
  await supabase.from('audit_log').insert({
    actor: user.id,
    actor_email: user.email,
    action: 'delete_beverage',
    entity: 'beverages',
    entity_id: id,
    before: existing || null,
    after: null,
  });
}

export async function reviewSubmission({ submission, decision, reason, user, editedBeverage = null }) {
  const now = new Date().toISOString();
  if (decision === 'rejected' && (!reason || !reason.trim())) {
    throw new Error('Alasan penolakan wajib diisi.');
  }

  if (!isSupabaseConfigured) {
    const db = readDemoDb();
    const target = db.submission_queue.find(s => s.id === submission.id);
    if (target) {
      target.status = decision;
      target.review_note = reason || null;
      target.reviewed_by = user.id;
      target.reviewed_at = now;
    }
    if (decision === 'approved' && editedBeverage) {
      const idx = db.beverages.findIndex(b => b.id === editedBeverage.id);
      if (idx >= 0) db.beverages[idx] = { ...editedBeverage, updated_at: now };
      else db.beverages.unshift({ ...editedBeverage, updated_at: now });
    }
    db.audit_log.unshift({
      id: `aud-${Date.now()}`,
      actor: user.id,
      actor_email: user.email,
      action: `submission_${decision}`,
      entity: 'submission_queue',
      entity_id: submission.id,
      before: { status: 'pending' },
      after: { status: decision, reason: reason || null },
      created_at: now,
    });
    writeDemoDb(db);
    return;
  }

  if (decision === 'approved' && editedBeverage) {
    await upsertBeverage(editedBeverage, user);
  }
  const { error } = await supabase
    .from('submission_queue')
    .update({
      status: decision,
      review_note: reason || null,
      reviewed_by: user.id,
      reviewed_at: now,
    })
    .eq('id', submission.id);
  if (error) throw new Error(error.message);
  await supabase.from('audit_log').insert({
    actor: user.id,
    actor_email: user.email,
    action: `submission_${decision}`,
    entity: 'submission_queue',
    entity_id: submission.id,
    before: { status: 'pending' },
    after: { status: decision, reason: reason || null },
  });
}
