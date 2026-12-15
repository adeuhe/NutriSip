import React, { useState } from 'react';
import { isSupabaseConfigured, signInWithEmail } from '../lib/adminStore';

export default function AuthGate({ onSignedIn }) {
  const [email, setEmail] = useState(isSupabaseConfigured ? '' : 'admin@nutrisip.id');
  const [password, setPassword] = useState(isSupabaseConfigured ? '' : 'demo1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Masukkan alamat email.');
      return;
    }
    if (isSupabaseConfigured && !password) {
      setError('Masukkan kata sandi.');
      return;
    }
    setLoading(true);
    try {
      const user = await signInWithEmail(email.trim(), password);
      onSignedIn(user);
    } catch (err) {
      setError(err.message || 'Gagal masuk. Periksa kembali kredensial Anda.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={handleSubmit}>
        <h1>NutriSip Admin</h1>
        <p className="auth-sub">
          {isSupabaseConfigured
            ? 'Masuk dengan akun Supabase Auth (role editor atau admin).'
            : 'Mode demo lokal aktif (env Supabase belum diisi). Gunakan email apa saja untuk mencoba.'}
        </p>

        {error ? (
          <div className="banner banner-danger" role="alert">
            {error}
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            type="email"
            className="input"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="admin@nutrisip.id"
            autoComplete="email"
          />
        </div>

        <div className="field">
          <label htmlFor="auth-password">Kata sandi</label>
          <input
            id="auth-password"
            type="password"
            className="input"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
          />
        </div>

        <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'Memeriksa...' : 'Masuk'}
        </button>
      </form>
    </div>
  );
}
