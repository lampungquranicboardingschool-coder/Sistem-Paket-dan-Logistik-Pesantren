import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import { LQBS_CAMPUS_URL, LQBS_LOGO_URL } from '../lib/format.ts';
import type { AuthUser, RoleCode } from '../types.ts';
import { ROLE_LABELS } from '../types.ts';

interface LoginViewProps {
  onSuccess: (user: AuthUser) => void;
}

const DEMO_ACCOUNTS: { role: RoleCode; email: string; desc: string }[] = [
  { role: 'SUPER_ADMIN', email: 'superadmin@lqbs.sch.id', desc: 'Akses penuh seluruh modul' },
  { role: 'SATPAM', email: 'satpam@lqbs.sch.id', desc: 'Catat paket gerbang pesantren' },
  { role: 'PETUGAS_LOGISTIK', email: 'logistik@lqbs.sch.id', desc: 'Distribusi paket & gudang' },
  { role: 'ADMIN_PAKET', email: 'adminpaket@lqbs.sch.id', desc: 'Kelola paket & tanda terima' },
  { role: 'PIMPINAN', email: 'pimpinan@lqbs.sch.id', desc: 'Dashboard & persetujuan' },
  { role: 'KEPALA_UNIT', email: 'asrama@lqbs.sch.id', desc: 'Permintaan unit asrama' },
  { role: 'SANTRI', email: 'santri@lqbs.sch.id', desc: 'Konfirmasi & TTD digital' },
  { role: 'WALI', email: 'wali@lqbs.sch.id', desc: 'Pantau paket ananda' },
];

export const LoginView: React.FC<LoginViewProps> = ({ onSuccess }) => {
  const [identifier, setIdentifier] = useState('superadmin@lqbs.sch.id');
  const [password, setPassword] = useState('lqbs2026');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedId = identifier.trim();
    if (!trimmedId || !password) {
      setError('Email/username dan kata sandi wajib diisi.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: trimmedId, password }),
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Brand / Campus Photography Panel */}
      <div className="hidden lg:flex lg:col-span-6 relative overflow-hidden bg-slate-900">
        <img
          src={LQBS_CAMPUS_URL}
          alt="Kampus Lampung Qur'anic Boarding School"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-blue-950/55 to-slate-900/30" />
        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div className="flex items-center gap-3.5">
            <img
              src={LQBS_LOGO_URL}
              alt="Logo Resmi LQBS"
              referrerPolicy="no-referrer"
              className="w-12 h-12 object-contain bg-white rounded-lg p-1"
            />
            <div>
              <div className="text-sm font-semibold tracking-tight">Lampung Qur&apos;anic Boarding School</div>
              <div className="text-xs text-blue-100">SMP IT LQBS · SMK IT Bilingual LQBS</div>
            </div>
          </div>

          <div className="space-y-4 max-w-lg">
            <h1 className="text-3xl font-semibold leading-tight tracking-tight" style={{ textWrap: 'balance' }}>
              Sistem Terpadu Paket Santri &amp; Logistik Pesantren
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              Pencatatan berjenjang dari gerbang satpam, pengambilan dan distribusi petugas logistik, hingga konfirmasi akhir dan tanda tangan digital santri dalam satu platform terintegrasi.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-blue-100">
              <span>Alur 7 Tahap Transparan</span>
              <span aria-hidden="true">·</span>
              <span>Label &amp; Scan QR Code</span>
              <span aria-hidden="true">·</span>
              <span>Inventaris Multi-Gudang</span>
            </div>
          </div>

          <div className="text-xs text-slate-300">
            © {new Date().getFullYear()} Lampung Qur&apos;anic Boarding School
          </div>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14 bg-slate-50">
        <div className="w-full max-w-md space-y-6">
          <div className="flex items-center gap-3 lg:hidden pb-2">
            <img
              src={LQBS_LOGO_URL}
              alt="Logo Resmi LQBS"
              referrerPolicy="no-referrer"
              className="w-11 h-11 object-contain bg-white border border-slate-200 rounded-lg p-1"
            />
            <div>
              <div className="text-sm font-semibold text-slate-900">LQBS Package &amp; Logistics</div>
              <div className="text-xs text-slate-500">Lampung Qur&apos;anic Boarding School</div>
            </div>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Masuk ke Sistem</h2>
            <p className="text-sm text-slate-600">
              Gunakan akun email atau NIS yang terdaftar di pesantren.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            {error && (
              <div role="alert" className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Email atau Username / NIS</label>
              <input
                type="text"
                name="identifier"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (error) setError('');
                }}
                placeholder="nama@lqbs.sch.id"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Kata Sandi</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Tampilkan kata sandi"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {loading ? 'Memverifikasi...' : 'Masuk'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Role quick-fill helper for testing all 8 RBAC roles */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
              <span>Akun demo pengembangan (klik untuk mengisi form, sandi: <span className="font-mono">lqbs2026</span>)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const selected = identifier === acc.email;
                return (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => {
                      setIdentifier(acc.email);
                      setPassword('lqbs2026');
                      setError('');
                    }}
                    className={`text-left px-3 py-2 rounded-lg border cursor-pointer ${
                      selected
                        ? 'bg-blue-50 border-blue-600 text-blue-900'
                        : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{ROLE_LABELS[acc.role]}</div>
                    <div className="text-[11px] text-slate-500 truncate">{acc.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
