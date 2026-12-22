import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Package, Shield, Truck, Warehouse } from 'lucide-react';
import type { BootstrapData } from '../lib/api.ts';
import { daysSince, formatDateTime, formatRupiah, LQBS_LOGO_URL, PACKAGE_STATUS_LABEL } from '../lib/format.ts';

interface DashboardViewProps {
  data: BootstrapData;
  onNavigate: (page: string) => void;
  onSelectPackage: (pkgId: string) => void;
}

const CHART_COLORS = ['#1D4ED8', '#0F766E', '#D97706', '#475569', '#DC2626', '#2563EB'];

export const DashboardView: React.FC<DashboardViewProps> = ({ data, onNavigate, onSelectPackage }) => {
  const { user, packages, items, inventoryBalances, inventoryTransactions, supplyRequests, settings } = data;
  const isStudentOrParent = user.roleCode === 'SANTRI' || user.roleCode === 'WALI';

  const stats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const monthStr = todayStr.slice(0, 7);

    const pkgToday = packages.filter((p) => p.receivedAt.slice(0, 10) === todayStr).length;
    const pkgMonth = packages.filter((p) => p.receivedAt.slice(0, 7) === monthStr).length;
    const waitingPickup = packages.filter((p) =>
      ['MENUNGGU_PENGAMBILAN', 'DISIMPAN', 'SIAP_DISERAHKAN', 'DITERIMA'].includes(p.status)
    ).length;
    const pickedUp = packages.filter((p) => p.status === 'SUDAH_DIAMBIL').length;
    const verifying = packages.filter((p) => ['MENUNGGU_VERIFIKASI', 'TERVERIFIKASI'].includes(p.status)).length;
    const damaged = packages.filter((p) => p.status === 'BERMASALAH').length;
    const returned = packages.filter((p) => p.status === 'DIKEMBALIKAN').length;
    const overdue = packages.filter(
      (p) => p.status !== 'SUDAH_DIAMBIL' && p.status !== 'DIKEMBALIKAN' && daysSince(p.receivedAt) >= settings.maxStorageDays
    ).length;

    const satpamWaiting = packages.filter((p) => p.workflowStage === 'SATPAM_RECEIVED' && p.status !== 'SUDAH_DIAMBIL').length;
    const logPicked = packages.filter((p) => p.workflowStage === 'LOGISTICS_PICKED_UP' && p.status !== 'SUDAH_DIAMBIL').length;
    const waitingStudentSign = packages.filter((p) => p.workflowStage === 'LOGISTICS_CONFIRMED' && p.status !== 'SUDAH_DIAMBIL').length;

    const totalStock = inventoryBalances.reduce((s, b) => s + b.quantity, 0);
    const totalValue = inventoryBalances.reduce((s, b) => {
      const it = items.find((x) => x.id === b.itemId);
      return s + b.quantity * (it?.unitPrice || 0);
    }, 0);
    const inToday = inventoryTransactions.filter((t) => t.type === 'IN' && t.transactionDate.slice(0, 10) === todayStr).length;
    const outToday = inventoryTransactions.filter((t) => t.type === 'OUT' && t.transactionDate.slice(0, 10) === todayStr).length;
    const reqWaiting = supplyRequests.filter((r) => r.status === 'MENUNGGU_PERSETUJUAN' || r.status === 'DIAJUKAN').length;
    const reqProcess = supplyRequests.filter((r) => r.status === 'DISETUJUI' || r.status === 'SEDANG_DISIAPKAN').length;

    const lowStockItems = items.filter((it) => {
      const qty = inventoryBalances.filter((b) => b.itemId === it.id).reduce((s, b) => s + b.quantity, 0);
      return qty <= it.minimumStock;
    });

    const expiringSoonItems = items.filter((it) => {
      if (!it.expiryDate) return false;
      const diffDays = (new Date(it.expiryDate).getTime() - Date.now()) / 86_400_000;
      return diffDays <= 30;
    });

    return {
      pkgToday,
      pkgMonth,
      waitingPickup,
      pickedUp,
      verifying,
      damaged,
      returned,
      overdue,
      satpamWaiting,
      logPicked,
      waitingStudentSign,
      totalItems: items.length,
      totalStock,
      totalValue,
      inToday,
      outToday,
      reqTotal: supplyRequests.length,
      reqWaiting,
      reqProcess,
      lowStockItems,
      expiringSoonItems,
    };
  }, [packages, items, inventoryBalances, inventoryTransactions, supplyRequests, settings.maxStorageDays]);

  const dailyPkgChart = useMemo(() => {
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(d);
      arr.push({
        tanggal: label,
        masuk: packages.filter((p) => p.receivedAt.slice(0, 10) === iso).length,
        diambil: packages.filter((p) => p.studentConfirmedAt?.slice(0, 10) === iso).length,
      });
    }
    return arr;
  }, [packages]);

  const classChart = useMemo(() => {
    const map = new Map<string, number>();
    packages.forEach((p) => {
      map.set(p.recipientClass, (map.get(p.recipientClass) || 0) + 1);
    });
    return Array.from(map.entries()).map(([kelas, jumlah]) => ({ kelas: kelas.replace(/ SMP IT| SMK IT/, ''), jumlah }));
  }, [packages]);

  const stockChart = useMemo(() => {
    return items.slice(0, 6).map((it) => ({
      barang: it.name.split(' ').slice(0, 2).join(' '),
      stok: inventoryBalances.filter((b) => b.itemId === it.id).reduce((s, b) => s + b.quantity, 0),
      minimum: it.minimumStock,
    }));
  }, [items, inventoryBalances]);

  const unitRequestChart = useMemo(() => {
    const map = new Map<string, number>();
    supplyRequests.forEach((r) => {
      map.set(r.unitName, (map.get(r.unitName) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [supplyRequests]);

  const monthlyExpenseChart = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 4 }, (_, idx) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (3 - idx), 1);
      const key = d.toISOString().slice(0, 7);
      const label = new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' }).format(d);
      const nilai = inventoryTransactions
        .filter((t) => t.type === 'OUT' && t.transactionDate.slice(0, 7) === key)
        .reduce((s, t) => s + t.quantity * t.unitPrice, 0);
      return { bulan: label, nilai };
    });
  }, [inventoryTransactions]);

  // Dedicated clean dashboard for Santri & Wali
  if (isStudentOrParent) {
    const pendingConfirm = packages.filter((p) => p.workflowStage === 'LOGISTICS_CONFIRMED' && p.status !== 'SUDAH_DIAMBIL');
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img src={LQBS_LOGO_URL} alt="Logo LQBS" referrerPolicy="no-referrer" className="w-12 h-12 object-contain" />
            <div>
              <h1 className="text-xl font-semibold text-slate-900">Assalamu&apos;alaikum, {user.fullName}</h1>
              <p className="text-sm text-slate-600">
                Pantau status paket kiriman, lokasi penyimpanan, dan konfirmasi penerimaan di sini.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('my-packages')}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lihat Paket Saya
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">Total Paket</div>
            <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">{packages.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">Di Gerbang / Proses</div>
            <div className="text-2xl font-semibold text-amber-700 tabular-nums mt-1">{stats.waitingPickup}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">Menunggu Konfirmasi</div>
            <div className="text-2xl font-semibold text-blue-700 tabular-nums mt-1">{pendingConfirm.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">Selesai Diterima</div>
            <div className="text-2xl font-semibold text-emerald-700 tabular-nums mt-1">{stats.pickedUp}</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Paket Terbaru</h2>
          </div>
          <div className="divide-y divide-slate-200">
            {packages.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">Belum ada paket yang terdaftar.</div>
            ) : (
              packages.map((pkg) => (
                <div key={pkg.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-mono font-semibold text-slate-900">{pkg.packageNumber}</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {pkg.courierName} · Pengirim: {pkg.senderName} · {formatDateTime(pkg.receivedAt)}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Lokasi: {pkg.storageLocationName || 'Pos Gerbang'} · Status: {PACKAGE_STATUS_LABEL[pkg.status]}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectPackage(pkg.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 border border-blue-200 bg-blue-50 rounded-lg hover:bg-blue-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {pkg.workflowStage === 'LOGISTICS_CONFIRMED' && user.roleCode === 'SANTRI'
                      ? 'Konfirmasi & TTD'
                      : 'Detail & Timeline'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Ringkasan Operasional LQBS
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {settings.schoolName} · Tahun Ajaran {settings.academicYear}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('receive-package')}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap cursor-pointer"
          >
            Catat Paket Masuk
          </button>
          <button
            type="button"
            onClick={() => onNavigate('packages')}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            Kelola Paket
          </button>
        </div>
      </div>

      {/* Alur 7 Tahap Satpam -> Logistik -> Santri */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-900">Alur Serah Terima Paket (Satpam → Logistik → Santri)</h2>
          <button
            type="button"
            onClick={() => onNavigate('pickup')}
            className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
          >
            Buka Proses Serah Terima
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: '1. Diterima Satpam', count: stats.satpamWaiting, sub: 'Menunggu dijemput logistik', icon: Shield, color: 'text-blue-700' },
            { label: '2. Diambil Logistik', count: stats.logPicked, sub: 'Disimpan di rak paket', icon: Truck, color: 'text-amber-700' },
            { label: '3. Konfirmasi Petugas', count: stats.waitingStudentSign, sub: 'Menunggu TTD akhir santri', icon: Clock, color: 'text-blue-700' },
            { label: '4. Selesai Diterima', count: stats.pickedUp, sub: 'Terkonfirmasi ulasan / TTD', icon: CheckCircle2, color: 'text-emerald-700' },
          ].map((stage) => {
            const Icon = stage.icon;
            return (
              <div key={stage.label} className="border border-slate-200 rounded-lg p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-slate-600">{stage.label}</div>
                  <div className={`text-2xl font-semibold tabular-nums mt-1 ${stage.color}`}>{stage.count}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{stage.sub}</div>
                </div>
                <Icon className={`w-5 h-5 shrink-0 ${stage.color}`} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Statistik Paket */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Package className="w-4 h-4 text-blue-700" />
          <span>Statistik Paket Santri</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Diterima Hari Ini', value: stats.pkgToday, accent: 'text-blue-700' },
            { label: 'Diterima Bulan Ini', value: stats.pkgMonth, accent: 'text-slate-900' },
            { label: 'Menunggu Pengambilan', value: stats.waitingPickup, accent: 'text-amber-700' },
            { label: 'Sudah Diambil', value: stats.pickedUp, accent: 'text-emerald-700' },
            { label: 'Proses Verifikasi', value: stats.verifying, accent: 'text-slate-900' },
            { label: 'Paket Bermasalah', value: stats.damaged, accent: 'text-red-700' },
            { label: 'Dikembalikan Kurir', value: stats.returned, accent: 'text-slate-900' },
            { label: `Lewat Batas (≥ ${settings.maxStorageDays} Hari)`, value: stats.overdue, accent: 'text-red-700' },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">{k.label}</div>
              <div className={`text-2xl font-semibold tabular-nums mt-1 ${k.accent}`}>{k.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Statistik Logistik */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Warehouse className="w-4 h-4 text-blue-700" />
          <span>Statistik Logistik &amp; Gudang</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: 'Total Jenis Barang', value: stats.totalItems },
            { label: 'Total Unit Stok', value: stats.totalStock },
            { label: 'Barang Masuk Hari Ini', value: stats.inToday },
            { label: 'Barang Keluar Hari Ini', value: stats.outToday },
            { label: 'Total Permintaan Unit', value: stats.reqTotal },
            { label: 'Menunggu Persetujuan', value: stats.reqWaiting, accent: 'text-amber-700' },
            { label: 'Permintaan Diproses', value: stats.reqProcess, accent: 'text-blue-700' },
            { label: 'Stok Minimum', value: stats.lowStockItems.length, accent: 'text-red-700' },
            { label: 'Mendekati Kedaluwarsa', value: stats.expiringSoonItems.length, accent: 'text-amber-700' },
            { label: 'Total Nilai Persediaan', value: formatRupiah(stats.totalValue), small: true },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">{k.label}</div>
              <div className={`${k.small ? 'text-base' : 'text-2xl'} font-semibold tabular-nums mt-1 ${k.accent || 'text-slate-900'}`}>
                {k.value}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Actionable Alerts */}
      {(stats.overdue > 0 || stats.lowStockItems.length > 0 || stats.damaged > 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 space-y-1">
              <div className="font-semibold">Perlu Tindak Lanjut Segera</div>
              <div>
                {stats.damaged > 0 && <span>{stats.damaged} paket bermasalah · </span>}
                {stats.overdue > 0 && <span>{stats.overdue} paket melewati batas simpan · </span>}
                {stats.lowStockItems.length > 0 && <span>{stats.lowStockItems.length} barang di bawah stok minimum</span>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('complaints')}
              className="px-3 py-1.5 text-xs font-medium text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer"
            >
              Tinjau Paket
            </button>
            <button
              type="button"
              onClick={() => onNavigate('items')}
              className="px-3 py-1.5 text-xs font-medium text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer"
            >
              Cek Stok
            </button>
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Paket Masuk &amp; Diambil (7 Hari Terakhir)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyPkgChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="tanggal" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="masuk" name="Paket Masuk" stroke="#1D4ED8" strokeWidth={2.2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="diambil" name="Sudah Diambil" stroke="#16A34A" strokeWidth={2.2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Distribusi Paket Berdasarkan Kelas</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="kelas" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="jumlah" name="Jumlah Paket" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Stok Barang vs Batas Minimum</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stockChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="barang" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="stok" name="Stok Tersedia" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="minimum" name="Stok Minimum" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Permintaan Barang per Unit &amp; Pengeluaran</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={unitRequestChart} dataKey="value" nameKey="name" innerRadius={42} outerRadius={70} paddingAngle={3}>
                  {unitRequestChart.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyExpenseChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="bulan" tick={{ fontSize: 10, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 9, fill: '#64748B' }} width={42} />
                <Tooltip formatter={(val) => formatRupiah(Number(val) || 0)} />
                <Bar dataKey="nilai" name="Pengeluaran" fill="#475569" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Packages */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Aktivitas Paket Terkini</h3>
          <button
            type="button"
            onClick={() => onNavigate('packages')}
            className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
          >
            Lihat Semua
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">No. Paket</th>
                <th className="px-4 py-3 font-medium">Santri Penerima</th>
                <th className="px-4 py-3 font-medium">Ekspedisi</th>
                <th className="px-4 py-3 font-medium">Lokasi</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {packages.slice(0, 6).map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-medium text-slate-900 whitespace-nowrap">{p.packageNumber}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{p.recipientName}</div>
                    <div className="text-slate-500">{p.recipientClass} · {p.recipientDormitory}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{p.courierName}</td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{p.storageLocationName || '-'}</td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{PACKAGE_STATUS_LABEL[p.status]}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onSelectPackage(p.id)}
                      className="text-blue-700 font-medium hover:underline cursor-pointer"
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
