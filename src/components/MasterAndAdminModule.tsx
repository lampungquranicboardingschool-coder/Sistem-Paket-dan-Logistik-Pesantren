import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Bell, Download, FileSpreadsheet, FileText, Printer, Upload } from 'lucide-react';
import { apiRequest, type BootstrapData } from '../lib/api.ts';
import {
  exportToExcel,
  exportToPdf,
  formatDateTime,
  formatRupiah,
  PACKAGE_STATUS_LABEL,
} from '../lib/format.ts';
import { ROLE_LABELS, type RoleCode } from '../types.ts';

interface MasterAndAdminProps {
  mode: 'students' | 'master' | 'reports' | 'notifications' | 'users' | 'settings';
  data: BootstrapData;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const MasterAndAdminModule: React.FC<MasterAndAdminProps> = ({ mode, data, onRefresh, onToast }) => {
  const { user, students, employees, couriers, storageLocations, packages, items, inventoryBalances, inventoryTransactions, supplyRequests, assets, notifications, users, auditLogs, settings, units } = data;
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const [studentForm, setStudentForm] = useState({
    nis: '', fullName: '', gender: 'L' as 'L' | 'P', educationUnit: 'SMP IT' as 'SMP IT' | 'SMK IT',
    className: 'VII-A SMP IT', dormitory: 'Asrama Putra Al-Fatih', roomNumber: '101', parentName: '', parentPhone: '',
  });
  const [userForm, setUserForm] = useState({ email: '', username: '', fullName: '', password: '', roleCode: 'PETUGAS_LOGISTIK' as RoleCode, unitId: units[0]?.id || '', studentId: '' });
  const [settingForm, setSettingForm] = useState({ ...settings });
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [newPasswordValue, setNewPasswordValue] = useState('');
  const [courierForm, setCourierForm] = useState({ code: '', name: '', phone: '' });
  const [locForm, setLocForm] = useState({ code: '', name: '', zone: 'Ruang Paket Logistik', capacity: '50' });
  const [reportDateFrom, setReportDateFrom] = useState('');
  const [reportDateTo, setReportDateTo] = useState('');

  const handleAction = async (fn: () => Promise<void>, msg: string) => {
    setBusy(true);
    try {
      await fn();
      await onRefresh();
      onToast(msg, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Operasi gagal.', 'error');
    } finally {
      setBusy(false);
    }
  };

  // STUDENTS
  if (mode === 'students') {
    const filtered = students.filter((s) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return s.fullName.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q) || s.className.toLowerCase().includes(q) || s.dormitory.toLowerCase().includes(q);
    });

    const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf);
        const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]]);
        const rows = raw.map((r) => ({
          nis: String(r.nis || r.NIS || ''),
          fullName: String(r.nama || r.fullName || ''),
          gender: String(r.gender || 'L').toUpperCase() === 'P' ? 'P' : 'L',
          educationUnit: String(r.unit || 'SMP IT').includes('SMK') ? 'SMK IT' : 'SMP IT',
          className: String(r.kelas || r.className || 'VII-A SMP IT'),
          dormitory: String(r.asrama || r.dormitory || 'Asrama Putra Al-Fatih'),
          roomNumber: String(r.kamar || r.roomNumber || '101'),
          parentName: String(r.wali || r.parentName || '-'),
          parentPhone: String(r.hp_wali || r.parentPhone || '-'),
        })).filter((r) => r.nis && r.fullName);
        const res = await apiRequest<{ imported: number }>('/api/students/import', { method: 'POST', body: JSON.stringify({ rows }) });
        await onRefresh();
        onToast(`Berhasil mengimpor ${res.imported} data santri.`, 'success');
      } catch {
        onToast('Gagal membaca file Excel santri.', 'error');
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Master Data Santri &amp; Siswa</h1>
            <p className="text-sm text-slate-600 mt-1">Data penerima paket unit SMP IT dan SMK IT Bilingual LQBS (NIS unik).</p>
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Impor Excel
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImport} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => exportToExcel('LQBS-Data-Santri', 'Santri', filtered.map((s) => ({ NIS: s.nis, Nama: s.fullName, Unit: s.educationUnit, Kelas: s.className, Asrama: s.dormitory, Kamar: s.roomNumber, Wali: s.parentName, HP_Wali: s.parentPhone })))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor Excel
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await apiRequest('/api/students', { method: 'POST', body: JSON.stringify(studentForm) });
                setStudentForm((f) => ({ ...f, nis: '', fullName: '', parentName: '', parentPhone: '' }));
              }, 'Data santri berhasil ditambahkan.');
            }}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="text-sm font-semibold text-slate-900">Tambah Santri</div>
            <input required placeholder="NIS Unik (misal: 2026010)" value={studentForm.nis} onChange={(e) => setStudentForm({ ...studentForm, nis: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <input required placeholder="Nama Lengkap Santri" value={studentForm.fullName} onChange={(e) => setStudentForm({ ...studentForm, fullName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <div className="grid grid-cols-2 gap-2">
              <select value={studentForm.gender} onChange={(e) => setStudentForm({ ...studentForm, gender: e.target.value as 'L' | 'P' })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
              <select value={studentForm.educationUnit} onChange={(e) => setStudentForm({ ...studentForm, educationUnit: e.target.value as 'SMP IT' | 'SMK IT' })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="SMP IT">SMP IT LQBS</option>
                <option value="SMK IT">SMK IT LQBS</option>
              </select>
            </div>
            <input required placeholder="Kelas" value={studentForm.className} onChange={(e) => setStudentForm({ ...studentForm, className: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <div className="grid grid-cols-3 gap-2">
              <input required placeholder="Asrama" value={studentForm.dormitory} onChange={(e) => setStudentForm({ ...studentForm, dormitory: e.target.value })} className="col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input required placeholder="Kamar" value={studentForm.roomNumber} onChange={(e) => setStudentForm({ ...studentForm, roomNumber: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            </div>
            <input required placeholder="Nama Orang Tua / Wali" value={studentForm.parentName} onChange={(e) => setStudentForm({ ...studentForm, parentName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <input required placeholder="No. HP Wali (628...)" value={studentForm.parentPhone} onChange={(e) => setStudentForm({ ...studentForm, parentPhone: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <button type="submit" disabled={busy} className="w-full py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
              Simpan Santri
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, NIS, kelas, atau asrama..." className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-medium">NIS &amp; Nama</th>
                      <th className="px-4 py-3 font-medium">Unit &amp; Kelas</th>
                      <th className="px-4 py-3 font-medium">Asrama</th>
                      <th className="px-4 py-3 font-medium">Wali</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filtered.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{s.fullName}</div>
                          <div className="text-[11px] font-mono text-slate-500">NIS {s.nis}</div>
                        </td>
                        <td className="px-4 py-3">{s.educationUnit} · {s.className}</td>
                        <td className="px-4 py-3">{s.dormitory} ({s.roomNumber})</td>
                        <td className="px-4 py-3">{s.parentName} · {s.parentPhone}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // MASTER (EMPLOYEES, COURIERS, STORAGE LOCATIONS)
  if (mode === 'master') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Data Pegawai, Ekspedisi &amp; Rak Penyimpanan</h1>
          <p className="text-sm text-slate-600 mt-1">Referensi operasional penerimaan paket dan unit organisasi LQBS.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Daftar Ekspedisi / Kurir</h2>
            <form onSubmit={(e) => { e.preventDefault(); handleAction(async () => { await apiRequest('/api/couriers', { method: 'POST', body: JSON.stringify(courierForm) }); setCourierForm({ code: '', name: '', phone: '' }); }, 'Ekspedisi ditambahkan.'); }} className="flex gap-2">
              <input required placeholder="Kode" value={courierForm.code} onChange={(e) => setCourierForm({ ...courierForm, code: e.target.value })} className="w-24 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
              <input required placeholder="Nama Ekspedisi" value={courierForm.name} onChange={(e) => setCourierForm({ ...courierForm, name: e.target.value })} className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
              <button type="submit" disabled={busy} className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg cursor-pointer">Tambah</button>
            </form>
            <div className="divide-y divide-slate-200 text-xs">
              {couriers.map((c) => (
                <div key={c.id} className="py-2 flex justify-between">
                  <span className="font-medium text-slate-900">{c.name}</span>
                  <span className="font-mono text-slate-500">{c.code} · {c.phone}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Lokasi Rak Penyimpanan Paket</h2>
            <form onSubmit={(e) => { e.preventDefault(); handleAction(async () => { await apiRequest('/api/storage-locations', { method: 'POST', body: JSON.stringify({ ...locForm, capacity: Number(locForm.capacity) || 50 }) }); setLocForm({ code: '', name: '', zone: 'Ruang Paket Logistik', capacity: '50' }); }, 'Lokasi rak ditambahkan.'); }} className="flex gap-2">
              <input required placeholder="Kode" value={locForm.code} onChange={(e) => setLocForm({ ...locForm, code: e.target.value })} className="w-24 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
              <input required placeholder="Nama Rak" value={locForm.name} onChange={(e) => setLocForm({ ...locForm, name: e.target.value })} className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
              <button type="submit" disabled={busy} className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg cursor-pointer">Tambah</button>
            </form>
            <div className="divide-y divide-slate-200 text-xs">
              {storageLocations.map((l) => (
                <div key={l.id} className="py-2 flex justify-between">
                  <span className="font-medium text-slate-900">{l.name}</span>
                  <span className="text-slate-500">{l.zone} · Kap. {l.capacity}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-900">Data Pegawai &amp; Pengelola</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">NIP</th>
                  <th className="px-4 py-3 font-medium">Nama Lengkap</th>
                  <th className="px-4 py-3 font-medium">Jabatan</th>
                  <th className="px-4 py-3 font-medium">Unit</th>
                  <th className="px-4 py-3 font-medium">Kontak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {employees.map((em) => (
                  <tr key={em.id}>
                    <td className="px-4 py-3 font-mono">{em.nip}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{em.fullName}</td>
                    <td className="px-4 py-3">{em.position}</td>
                    <td className="px-4 py-3">{em.unitName}</td>
                    <td className="px-4 py-3">{em.phone} · {em.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // REPORTS (PDF + EXCEL + PRINT)
  if (mode === 'reports') {
    const filteredPkg = packages.filter((p) => {
      const d = p.receivedAt.slice(0, 10);
      if (reportDateFrom && d < reportDateFrom) return false;
      if (reportDateTo && d > reportDateTo) return false;
      return true;
    });

    const filteredTrx = inventoryTransactions.filter((t) => {
      const d = t.transactionDate.slice(0, 10);
      if (reportDateFrom && d < reportDateFrom) return false;
      if (reportDateTo && d > reportDateTo) return false;
      return true;
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Laporan Paket &amp; Logistik LQBS</h1>
            <p className="text-sm text-slate-600 mt-1">Ekspor rekapitulasi resmi ke PDF, Excel (.xlsx), atau cetak langsung.</p>
          </div>
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
            <Printer className="w-3.5 h-3.5" />
            Cetak Halaman Laporan
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3 no-print">
          <div className="text-xs font-medium text-slate-700">Filter Tanggal:</div>
          <input type="date" value={reportDateFrom} onChange={(e) => setReportDateFrom(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <span className="text-xs text-slate-400">s/d</span>
          <input type="date" value={reportDateTo} onChange={(e) => setReportDateTo(e.target.value)} className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Laporan Paket Santri</h2>
              <p className="text-xs text-slate-500 mt-1">Total {filteredPkg.length} paket tercatat dalam rentang terpilih.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  exportToPdf(
                    'LQBS-Laporan-Paket',
                    'Laporan Rekapitulasi Paket Santri',
                    `Periode: ${reportDateFrom || 'Semua'} s/d ${reportDateTo || 'Sekarang'}`,
                    ['No. Paket', 'Santri', 'Kelas', 'Ekspedisi', 'Lokasi', 'Status', 'Diterima'],
                    filteredPkg.map((p) => [p.packageNumber, p.recipientName, p.recipientClass, p.courierName, p.storageLocationName || '-', PACKAGE_STATUS_LABEL[p.status], formatDateTime(p.receivedAt)])
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Unduh PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  exportToExcel(
                    'LQBS-Laporan-Paket',
                    'Laporan Paket',
                    filteredPkg.map((p) => ({
                      No_Paket: p.packageNumber,
                      Resi: p.trackingNumber,
                      Santri: p.recipientName,
                      NIS: p.recipientNis,
                      Kelas: p.recipientClass,
                      Asrama: p.recipientDormitory,
                      Ekspedisi: p.courierName,
                      Status: PACKAGE_STATUS_LABEL[p.status],
                      Petugas_Satpam: p.securityOfficerName,
                      Petugas_Logistik: p.logisticsOfficerName || '-',
                      Ulasan: p.studentRating ? `${p.studentRating}/5` : '-',
                    }))
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Unduh Excel
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Laporan Logistik, Stok &amp; Aset</h2>
              <p className="text-xs text-slate-500 mt-1">
                {items.length} jenis barang · {filteredTrx.length} transaksi · {supplyRequests.length} permintaan · {assets.length} aset.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  exportToPdf(
                    'LQBS-Laporan-Logistik',
                    'Laporan Stok Barang & Nilai Persediaan',
                    `Tahun Ajaran ${settings.academicYear}`,
                    ['Kode', 'Nama Barang', 'Kategori', 'Stok', 'Min', 'Harga Satuan', 'Nilai'],
                    items.map((it) => {
                      const qty = inventoryBalances.filter((b) => b.itemId === it.id).reduce((s, b) => s + b.quantity, 0);
                      return [it.code, it.name, it.categoryName, `${qty} ${it.unit}`, it.minimumStock, formatRupiah(it.unitPrice), formatRupiah(qty * it.unitPrice)];
                    })
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Unduh PDF Stok
              </button>
              <button
                type="button"
                onClick={() =>
                  exportToExcel(
                    'LQBS-Laporan-Transaksi-Logistik',
                    'Transaksi',
                    filteredTrx.map((t) => ({
                      No_Transaksi: t.transactionNumber,
                      Tipe: t.type,
                      Barang: t.itemName,
                      Jumlah: t.quantity,
                      Harga: t.unitPrice,
                      Unit_Pemasok: t.unitName || t.supplierName || '-',
                      Petugas: t.officerName,
                      Tanggal: formatDateTime(t.transactionDate),
                    }))
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Unduh Excel Transaksi
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // NOTIFICATIONS
  if (mode === 'notifications') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Notifikasi Internal</h1>
            <p className="text-sm text-slate-600 mt-1">Pemberitahuan otomatis aktivitas paket, stok minimum, dan persetujuan.</p>
          </div>
          <button
            type="button"
            onClick={() => handleAction(() => apiRequest('/api/notifications/read-all', { method: 'POST' }), 'Semua notifikasi ditandai terbaca.')}
            className="px-4 py-2 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer"
          >
            Tandai Semua Terbaca
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Belum ada notifikasi.</div>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className={`p-4 flex items-start gap-3 ${n.isRead ? 'bg-white' : 'bg-blue-50/40'}`}>
                <Bell className={`w-4 h-4 mt-0.5 shrink-0 ${n.isRead ? 'text-slate-400' : 'text-blue-700'}`} />
                <div className="flex-1">
                  <div className="text-xs font-semibold text-slate-900">
                    {n.title} <span className="font-normal text-slate-500">· {n.category}</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">{n.message}</div>
                  <div className="text-[11px] text-slate-400 mt-1">{formatDateTime(n.createdAt)}</div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // USERS & AUDIT LOG (SUPER ADMIN)
  if (mode === 'users') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Manajemen Pengguna, RBAC &amp; Audit Log</h1>
          <p className="text-sm text-slate-600 mt-1">Kelola akun petugas, santri, wali, serta tinjau riwayat keamanan sistem.</p>
        </div>
        {user.roleCode !== 'SUPER_ADMIN' ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            Hanya Super Admin yang dapat mengelola akun pengguna dan hak akses.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAction(async () => {
                  await apiRequest('/api/users', { method: 'POST', body: JSON.stringify(userForm) });
                  setUserForm((f) => ({ ...f, email: '', username: '', fullName: '', password: '' }));
                }, 'Akun pengguna baru berhasil dibuat.');
              }}
              className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="text-sm font-semibold text-slate-900">Buat Akun Baru</div>
              <input required type="email" placeholder="Email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input required placeholder="Username / NIS" value={userForm.username} onChange={(e) => setUserForm({ ...userForm, username: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input required placeholder="Nama Lengkap" value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input required type="password" minLength={6} placeholder="Kata sandi (min. 6 karakter)" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <select value={userForm.roleCode} onChange={(e) => setUserForm({ ...userForm, roleCode: e.target.value as RoleCode })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                {(Object.keys(ROLE_LABELS) as RoleCode[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
              <button type="submit" disabled={busy} className="w-full py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
                Simpan Akun
              </button>
            </form>

            <div className="lg:col-span-8 space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-900">Daftar Akun Pengguna</div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-4 py-3 font-medium">Nama &amp; Email</th>
                        <th className="px-4 py-3 font-medium">Peran</th>
                        <th className="px-4 py-3 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{u.fullName}</div>
                            <div className="text-[11px] text-slate-500">{u.email}</div>
                          </td>
                          <td className="px-4 py-3">{ROLE_LABELS[u.roleCode]}</td>
                          <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                            {resetUserId === u.id ? (
                              <span className="inline-flex items-center gap-1.5">
                                <input
                                  type="password"
                                  minLength={6}
                                  placeholder="Sandi baru"
                                  value={newPasswordValue}
                                  onChange={(e) => setNewPasswordValue(e.target.value)}
                                  className="w-28 px-2 py-1 text-[11px] border border-slate-300 rounded"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAction(async () => {
                                      await apiRequest(`/api/users/${u.id}`, {
                                        method: 'PATCH',
                                        body: JSON.stringify({ password: newPasswordValue }),
                                      });
                                      setResetUserId(null);
                                      setNewPasswordValue('');
                                    }, `Kata sandi ${u.email} berhasil diperbarui.`)
                                  }
                                  className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                                >
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetUserId(null);
                                    setNewPasswordValue('');
                                  }}
                                  className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                                >
                                  Batal
                                </button>
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetUserId(u.id);
                                    setNewPasswordValue('');
                                  }}
                                  className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                                >
                                  Reset Sandi
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleAction(() => apiRequest(`/api/users/${u.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !u.isActive }) }), 'Status akun diperbarui.')}
                                  className={`text-xs font-medium cursor-pointer ${u.isActive ? 'text-emerald-700' : 'text-red-700'}`}
                                >
                                  {u.isActive ? 'Aktif' : 'Nonaktif'}
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-900">Audit Log Aktivitas Penting</div>
                <div className="divide-y divide-slate-200 max-h-72 overflow-y-auto text-xs">
                  {auditLogs.slice(0, 25).map((log) => (
                    <div key={log.id} className="px-4 py-3 flex justify-between gap-4">
                      <div>
                        <span className="font-semibold text-slate-900">{log.actorName}</span> · <span className="text-slate-600">{log.description}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 whitespace-nowrap">{formatDateTime(log.createdAt)}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // SETTINGS
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Pengaturan Sistem &amp; SOP LQBS</h1>
        <p className="text-sm text-slate-600 mt-1">Konfigurasi batas waktu penyimpanan paket, SOP pemeriksaan, dan template notifikasi WhatsApp.</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAction(
            () => apiRequest('/api/settings', { method: 'PATCH', body: JSON.stringify({ ...settingForm, maxStorageDays: Number(settingForm.maxStorageDays) }) }),
            'Pengaturan sistem berhasil disimpan.'
          );
        }}
        className="bg-white border border-slate-200 rounded-xl p-6 max-w-2xl space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Nama Instansi</label>
            <input value={settingForm.schoolName} onChange={(e) => setSettingForm({ ...settingForm, schoolName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Tahun Ajaran Aktif</label>
            <input value={settingForm.academicYear} onChange={(e) => setSettingForm({ ...settingForm, academicYear: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">Batas Waktu Penyimpanan Paket (Hari)</label>
            <input type="number" min="1" max="60" value={settingForm.maxStorageDays} onChange={(e) => setSettingForm({ ...settingForm, maxStorageDays: Number(e.target.value) })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 pt-4">
            <input type="checkbox" checked={settingForm.outboundModuleEnabled} onChange={(e) => setSettingForm({ ...settingForm, outboundModuleEnabled: e.target.checked })} />
            Aktifkan modul Pengiriman Paket Keluar
          </label>
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">SOP Pemeriksaan Paket Pesantren</label>
          <textarea rows={4} value={settingForm.inspectionSopText} onChange={(e) => setSettingForm({ ...settingForm, inspectionSopText: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Template WhatsApp Paket Diterima</label>
          <textarea rows={2} value={settingForm.whatsappTemplateReceive} onChange={(e) => setSettingForm({ ...settingForm, whatsappTemplateReceive: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-slate-700">Template WhatsApp Paket Selesai Diambil</label>
          <textarea rows={2} value={settingForm.whatsappTemplateDone} onChange={(e) => setSettingForm({ ...settingForm, whatsappTemplateDone: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
        </div>
        {user.roleCode === 'SUPER_ADMIN' && (
          <button type="submit" disabled={busy} className="px-5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
            Simpan Pengaturan
          </button>
        )}
      </form>
    </div>
  );
};
