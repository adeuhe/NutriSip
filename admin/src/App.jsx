import React, { useCallback, useEffect, useState } from 'react';
import { DEFAULT_NUTRI_CONFIG } from '@shared/services/nutritionCalculator';
import {
  isSupabaseConfigured,
  getSessionUser,
  signOutUser,
  fetchDashboardData,
  saveDraftConfig,
  publishConfigVersion,
  upsertBeverage,
  deleteBeverage,
  reviewSubmission,
} from './lib/adminStore';
import AuthGate from './components/AuthGate';
import OverviewPage from './components/OverviewPage';
import ThresholdsPage from './components/ThresholdsPage';
import ScoreColorsPage from './components/ScoreColorsPage';
import BeveragesPage from './components/BeveragesPage';
import VersionsPage from './components/VersionsPage';
import AuditLogPage from './components/AuditLogPage';
import SubmissionQueuePage from './components/SubmissionQueuePage';
import PublishModal from './components/PublishModal';

const NAV_ITEMS = [
  { id: 'overview', label: 'Ringkasan' },
  { id: 'thresholds', label: 'Ambang batas' },
  { id: 'scores', label: 'Skor & warna' },
  { id: 'beverages', label: 'Dataset minuman' },
  { id: 'versions', label: 'Riwayat versi' },
  { id: 'audit', label: 'Log audit' },
  { id: 'submissions', label: 'Antrean kiriman' },
];

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState('thresholds');
  const [darkMode, setDarkMode] = useState(false);

  const [configs, setConfigs] = useState([]);
  const [draftConfig, setDraftConfig] = useState(() => structuredClone(DEFAULT_NUTRI_CONFIG));
  const [beverages, setBeverages] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [submissions, setSubmissions] = useState([]);

  const [saving, setSaving] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [toast, setToast] = useState('');

  const notify = msg => {
    setToast(msg);
    setTimeout(() => setToast(prev => (prev === msg ? '' : prev)), 3500);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const loadAll = useCallback(async () => {
    const data = await fetchDashboardData();
    setConfigs(data.configs);
    setBeverages(data.beverages);
    setAuditLogs(data.auditLogs);
    setSubmissions(data.submissions);

    const draft = data.configs.find(c => c.status === 'draft');
    const published = data.configs.find(c => c.status === 'published');
    const base = draft || published || DEFAULT_NUTRI_CONFIG;
    setDraftConfig(structuredClone(base));
  }, []);

  useEffect(() => {
    getSessionUser()
      .then(u => {
        setUser(u);
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (user) {
      loadAll().catch(err => notify(err.message));
    }
  }, [user, loadAll]);

  const publishedConfig = configs.find(c => c.status === 'published') || DEFAULT_NUTRI_CONFIG;
  const existingDraft = configs.find(c => c.status === 'draft') || null;
  const pendingCount = submissions.filter(s => s.status === 'pending').length;

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      await saveDraftConfig(draftConfig, user);
      await loadAll();
      notify('Draft tersimpan');
    } catch (err) {
      notify(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmPublish = async ({ note, regulationSource }) => {
    setSaving(true);
    try {
      await publishConfigVersion({
        config: draftConfig,
        note,
        regulationSource,
        user,
      });
      setShowPublishModal(false);
      await loadAll();
      notify('Dipublikasikan');
    } catch (err) {
      notify(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRepublishVersion = async cfg => {
    setSaving(true);
    try {
      await publishConfigVersion({
        config: { ...cfg, status: 'archived' },
        note: `Publikasikan ulang dari versi v${cfg.version}`,
        regulationSource: cfg.regulation_source || 'Peraturan BPOM No. 10 Tahun 2026',
        user,
      });
      await loadAll();
      notify('Dipublikasikan');
    } catch (err) {
      notify(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBeverage = async bev => {
    try {
      await upsertBeverage(bev, user);
      await loadAll();
      notify('Produk tersimpan');
    } catch (err) {
      notify(err.message);
    }
  };

  const handleDeleteBeverage = async id => {
    try {
      await deleteBeverage(id, user);
      await loadAll();
      notify('Produk dihapus');
    } catch (err) {
      notify(err.message);
    }
  };

  const handleReviewSubmission = async payload => {
    try {
      await reviewSubmission({ ...payload, user });
      await loadAll();
      notify(payload.decision === 'approved' ? 'Kiriman disetujui' : 'Kiriman ditolak');
    } catch (err) {
      notify(err.message);
    }
  };

  if (!authChecked) {
    return (
      <div className="auth-wrap">
        <div className="muted">Memuat sesi...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate onSignedIn={setUser} />;
  }

  const currentTitle = NAV_ITEMS.find(n => n.id === activeTab)?.label || 'Ambang batas';

  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Navigasi admin">
        <div className="brand-box">
          <p className="brand-title">NutriSip Admin</p>
          <div className="brand-env">
            {isSupabaseConfigured ? 'Supabase terhubung' : 'Mode demo lokal'}
          </div>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV_ITEMS.map(item => (
            <button
              key={item.id}
              type="button"
              className={`nav-btn ${activeTab === item.id ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <span>{item.label}</span>
              {item.id === 'submissions' && pendingCount > 0 ? (
                <span className="badge badge-warn tabular">{pendingCount}</span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div>
            <div style={{ fontWeight: 500, color: 'var(--text)' }}>{user.email}</div>
            <div>Role: {user.role}</div>
          </div>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              await signOutUser();
              setUser(null);
            }}
          >
            Keluar
          </button>
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <div className="topbar-left">
            <h1 className="topbar-title">{currentTitle}</h1>
            <span className="badge tabular">Aktif: v{publishedConfig.version}</span>
            {existingDraft ? (
              <span className="badge badge-warn tabular">Draft: v{existingDraft.version}</span>
            ) : null}
          </div>

          <div className="topbar-actions">
            <button type="button" className="btn" onClick={() => setDarkMode(d => !d)}>
              {darkMode ? 'Mode terang' : 'Mode gelap'}
            </button>
          </div>
        </header>

        <main className="workspace">
          <div className="banner banner-warn mobile-readonly-banner">
            Tampilan ponsel hanya disarankan untuk membaca. Gunakan layar desktop (&ge; 1024 px) untuk penyuntingan penuh.
          </div>

          {activeTab === 'overview' ? (
            <OverviewPage
              publishedConfig={publishedConfig}
              draftConfig={existingDraft}
              beverages={beverages}
              auditLogs={auditLogs}
              onNavigate={setActiveTab}
            />
          ) : null}

          {activeTab === 'thresholds' ? (
            <ThresholdsPage
              draftConfig={draftConfig}
              onChangeDraft={setDraftConfig}
              onSaveDraft={handleSaveDraft}
              onOpenPublish={() => setShowPublishModal(true)}
              saving={saving}
              userRole={user.role}
            />
          ) : null}

          {activeTab === 'scores' ? (
            <ScoreColorsPage
              draftConfig={draftConfig}
              onChangeDraft={setDraftConfig}
              onSaveDraft={handleSaveDraft}
              onOpenPublish={() => setShowPublishModal(true)}
              saving={saving}
              userRole={user.role}
            />
          ) : null}

          {activeTab === 'beverages' ? (
            <BeveragesPage
              beverages={beverages}
              draftConfig={draftConfig}
              onSaveBeverage={handleSaveBeverage}
              onDeleteBeverage={handleDeleteBeverage}
              userRole={user.role}
            />
          ) : null}

          {activeTab === 'versions' ? (
            <VersionsPage
              configs={configs}
              onRepublishVersion={handleRepublishVersion}
              userRole={user.role}
            />
          ) : null}

          {activeTab === 'audit' ? <AuditLogPage auditLogs={auditLogs} /> : null}

          {activeTab === 'submissions' ? (
            <SubmissionQueuePage
              submissions={submissions}
              beverages={beverages}
              onReview={handleReviewSubmission}
            />
          ) : null}
        </main>
      </div>

      <PublishModal
        visible={showPublishModal}
        publishedConfig={publishedConfig}
        draftConfig={draftConfig}
        onClose={() => setShowPublishModal(false)}
        onConfirmPublish={handleConfirmPublish}
        publishing={saving}
      />

      {toast ? (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
