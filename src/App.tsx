/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  Boxes,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Database,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackagePlus,
  Send,
  Settings,
  ShoppingCart,
  Users,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react';
import { ApiError, apiRequest, type BootstrapData, setAuthToken } from './lib/api.ts';
import { LQBS_LOGO_URL } from './lib/format.ts';
import { ROLE_LABELS, type AuthUser, type RoleCode } from './types.ts';
import { LoginView } from './components/LoginView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { PackagesModule } from './components/PackagesModule.tsx';
import { LogisticsModule } from './components/LogisticsModule.tsx';
import { MasterAndAdminModule } from './components/MasterAndAdminModule.tsx';

interface NavItem {
  id: string;
  label: string;
  group: string;
  icon: React.FC<{ className?: string }>;
  roles: RoleCode[];
}

const ALL_STAFF: RoleCode[] = ['SUPER_ADMIN', 'ADMIN_PAKET', 'SATPAM', 'PETUGAS_LOGISTIK', 'PIMPINAN', 'KEPALA_UNIT'];

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard Utama', group: 'Ringkasan', icon: LayoutDashboard, roles: [...ALL_STAFF, 'SANTRI', 'WALI'] },
  { id: 'my-packages', label: 'Paket Saya', group: 'Paket Santri', icon: Package, roles: ['SANTRI', 'WALI'] },
  { id: 'receive-package', label: 'Terima Paket Masuk', group: 'Manajemen Paket', icon: PackagePlus, roles: ['SUPER_ADMIN', 'ADMIN_PAKET', 'SATPAM'] },
  { id: 'packages', label: 'Daftar Paket', group: 'Manajemen Paket', icon: Package, roles: ['SUPER_ADMIN', 'ADMIN_PAKET', 'SATPAM', 'PETUGAS_LOGISTIK', 'PIMPINAN'] },
  { id: 'pickup', label: 'Pengambilan & Serah Terima', group: 'Manajemen Paket', icon: ClipboardCheck, roles: ['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK', 'SATPAM'] },
  { id: 'complaints', label: 'Belum Diambil & Kendala', group: 'Manajemen Paket', icon: AlertTriangle, roles: ['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK', 'PIMPINAN'] },
  { id: 'outbound', label: 'Paket Keluar', group: 'Manajemen Paket', icon: Send, roles: ['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK'] },

  { id: 'items', label: 'Data Barang & Stok', group: 'Logistik & Gudang', icon: Boxes, roles: ['SUPER_ADMIN', 'PETUGAS_LOGISTIK', 'PIMPINAN', 'KEPALA_UNIT'] },
  { id: 'warehouses', label: 'Gudang & Transfer', group: 'Logistik & Gudang', icon: Warehouse, roles: ['SUPER_ADMIN', 'PETUGAS_LOGISTIK', 'PIMPINAN'] },
  { id: 'stock-in', label: 'Barang Masuk', group: 'Logistik & Gudang', icon: ArrowDownToLine, roles: ['SUPER_ADMIN', 'PETUGAS_LOGISTIK'] },
  { id: 'stock-out', label: 'Barang Keluar', group: 'Logistik & Gudang', icon: ArrowUpFromLine, roles: ['SUPER_ADMIN', 'PETUGAS_LOGISTIK'] },
  { id: 'requests', label: 'Permintaan Unit', group: 'Logistik & Gudang', icon: ClipboardList, roles: ['SUPER_ADMIN', 'KEPALA_UNIT', 'PETUGAS_LOGISTIK', 'PIMPINAN'] },
  { id: 'procurement', label: 'Pengadaan & Pemasok', group: 'Logistik & Gudang', icon: ShoppingCart, roles: ['SUPER_ADMIN', 'PETUGAS_LOGISTIK', 'PIMPINAN'] },
  { id: 'opname', label: 'Stok Opname', group: 'Logistik & Gudang', icon: Database, roles: ['SUPER_ADMIN', 'PETUGAS_LOGISTIK', 'PIMPINAN'] },
  { id: 'assets', label: 'Aset & Peralatan', group: 'Logistik & Gudang', icon: Wrench, roles: ['SUPER_ADMIN', 'PETUGAS_LOGISTIK', 'PIMPINAN'] },

  { id: 'students', label: 'Data Santri', group: 'Master & Laporan', icon: Users, roles: ['SUPER_ADMIN', 'ADMIN_PAKET', 'PIMPINAN'] },
  { id: 'master', label: 'Pegawai, Kurir & Rak', group: 'Master & Laporan', icon: Building2, roles: ['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK'] },
  { id: 'reports', label: 'Laporan PDF & Excel', group: 'Master & Laporan', icon: FileBarChart2, roles: ['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK', 'PIMPINAN'] },

  { id: 'notifications', label: 'Notifikasi', group: 'Sistem', icon: Bell, roles: [...ALL_STAFF, 'SANTRI', 'WALI'] },
  { id: 'users', label: 'Pengguna & Audit Log', group: 'Sistem', icon: Users, roles: ['SUPER_ADMIN'] },
  { id: 'settings', label: 'Pengaturan SOP', group: 'Sistem', icon: Settings, roles: ['SUPER_ADMIN'] },
];

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [data, setData] = useState<BootstrapData | null>(null);
  const [loading, setLoading] = useState(false);
  const [activePage, setActivePage] = useState('dashboard');
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const showToast = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3600);
  }, []);

  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<BootstrapData>('/api/bootstrap');
      setData(res);
      setUser(res.user);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthToken(null);
        setUser(null);
        setData(null);
      }
      showToast(err instanceof Error ? err.message : 'Gagal memuat data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user && !data) {
      refreshData();
    }
  }, [user, data, refreshData]);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore logout error
    }
    setAuthToken(null);
    setUser(null);
    setData(null);
    setActivePage('dashboard');
    setSelectedPackageId(null);
  };

  const allowedNav = useMemo(() => {
    if (!user) return [];
    return NAV_ITEMS.filter((item) => item.roles.includes(user.roleCode));
  }, [user]);

  const groupedNav = useMemo(() => {
    const groups: { name: string; items: NavItem[] }[] = [];
    for (const item of allowedNav) {
      let g = groups.find((x) => x.name === item.group);
      if (!g) {
        g = { name: item.group, items: [] };
        groups.push(g);
      }
      g.items.push(item);
    }
    return groups;
  }, [allowedNav]);

  const unreadCount = useMemo(
    () => (data?.notifications || []).filter((n) => !n.isRead).length,
    [data]
  );

  const navigate = (pageId: string) => {
    setActivePage(pageId);
    setMobileMenuOpen(false);
  };

  const openPackageDetail = (pkgId: string) => {
    setSelectedPackageId(pkgId);
    if (user?.roleCode === 'SANTRI' || user?.roleCode === 'WALI') {
      setActivePage('my-packages');
    } else if (activePage !== 'complaints' && activePage !== 'pickup') {
      setActivePage('packages');
    }
  };

  if (!user) {
    return (
      <LoginView
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          setActivePage('dashboard');
        }}
      />
    );
  }

  const activeNavObj = NAV_ITEMS.find((i) => i.id === activePage);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30 no-print">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200">
          <img src={LQBS_LOGO_URL} alt="Logo LQBS" referrerPolicy="no-referrer" className="w-9 h-9 object-contain rounded" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">LQBS Logistik</div>
            <div className="text-[11px] text-slate-500 truncate">Paket &amp; Inventaris</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {groupedNav.map((group) => (
            <div key={group.name} className="space-y-1">
              <div className="px-3 text-[11px] font-semibold text-slate-400 tracking-wide">
                {group.name}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer ${
                      active
                        ? 'bg-blue-50 text-blue-800'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                    {item.id === 'notifications' && unreadCount > 0 && (
                      <span className="ml-auto text-[11px] font-semibold text-blue-700 tabular-nums">{unreadCount}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">{user.fullName}</div>
            <div className="text-[11px] text-slate-500 truncate">{ROLE_LABELS[user.roleCode]}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="fixed inset-y-0 left-0 w-72 bg-white flex flex-col shadow-xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <img src={LQBS_LOGO_URL} alt="Logo LQBS" referrerPolicy="no-referrer" className="w-8 h-8 object-contain" />
                <span className="text-sm font-semibold text-slate-900">LQBS Logistik</span>
              </div>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
              {groupedNav.map((group) => (
                <div key={group.name} className="space-y-1">
                  <div className="px-3 text-[11px] font-semibold text-slate-400">{group.name}</div>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activePage === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium rounded-lg ${
                          active ? 'bg-blue-50 text-blue-800' : 'text-slate-600'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                Keluar ({ROLE_LABELS[user.roleCode]})
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 truncate">
              LQBS <span className="mx-1.5 text-slate-300">/</span>{' '}
              <span className="font-semibold text-slate-900">{activeNavObj?.label || 'Dashboard'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('notifications')}
              className="relative p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              aria-label="Notifikasi"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-700 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
            <div className="hidden sm:block text-right">
              <div className="text-xs font-semibold text-slate-900 whitespace-nowrap">{ROLE_LABELS[user.roleCode]}</div>
              <div className="text-[11px] text-slate-500 whitespace-nowrap">{user.fullName}</div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {!data || loading ? (
            <div className="space-y-4">
              <div className="h-8 w-64 bg-slate-200 rounded animate-pulse" />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activePage === 'dashboard' && (
                <DashboardView data={data} onNavigate={navigate} onSelectPackage={openPackageDetail} />
              )}
              {(activePage === 'packages' ||
                activePage === 'receive-package' ||
                activePage === 'pickup' ||
                activePage === 'complaints' ||
                activePage === 'outbound' ||
                activePage === 'my-packages') && (
                <PackagesModule
                  mode={
                    activePage === 'receive-package'
                      ? 'receive'
                      : (activePage as 'packages' | 'pickup' | 'complaints' | 'outbound' | 'my-packages')
                  }
                  data={data}
                  selectedPackageId={selectedPackageId}
                  onSelectPackage={setSelectedPackageId}
                  onRefresh={refreshData}
                  onToast={showToast}
                />
              )}
              {(activePage === 'items' ||
                activePage === 'warehouses' ||
                activePage === 'stock-in' ||
                activePage === 'stock-out' ||
                activePage === 'requests' ||
                activePage === 'procurement' ||
                activePage === 'opname' ||
                activePage === 'assets') && (
                <LogisticsModule
                  mode={activePage}
                  data={data}
                  onRefresh={refreshData}
                  onToast={showToast}
                />
              )}
              {(activePage === 'students' ||
                activePage === 'master' ||
                activePage === 'reports' ||
                activePage === 'notifications' ||
                activePage === 'users' ||
                activePage === 'settings') && (
                <MasterAndAdminModule
                  mode={activePage}
                  data={data}
                  onRefresh={refreshData}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg border text-xs font-medium no-print ${
            toast.type === 'error'
              ? 'bg-red-700 text-white border-red-800'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
