import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  MessageSquare,
  Printer,
  QrCode,
  Search,
  Send,
  Star,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest, type BootstrapData } from '../lib/api.ts';
import {
  buildWhatsAppLink,
  CONDITION_LABEL,
  daysSince,
  formatDateTime,
  LQBS_LOGO_URL,
  PACKAGE_STATUS_LABEL,
  packageStatusTextClass,
  stageIndex,
  WORKFLOW_STAGE_ORDER,
} from '../lib/format.ts';
import type { PackageRecord, PackagingCondition } from '../types.ts';
import { QrLabelModal, QrScannerModal } from './QrCodeModal.tsx';
import { SignaturePad } from './SignaturePad.tsx';

interface PackagesModuleProps {
  mode: 'packages' | 'receive' | 'pickup' | 'complaints' | 'outbound' | 'my-packages';
  data: BootstrapData;
  selectedPackageId: string | null;
  onSelectPackage: (id: string | null) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const PACKAGE_TYPES = [
  'Paket makanan kering',
  'Paket pakaian',
  'Paket perlengkapan sekolah',
  'Paket perlengkapan pribadi',
  'Paket buku',
  'Paket dokumen',
  'Paket lainnya',
];

export const PackagesModule: React.FC<PackagesModuleProps> = ({
  mode,
  data,
  selectedPackageId,
  onSelectPackage,
  onRefresh,
  onToast,
}) => {
  const { user, packages, students, couriers, storageLocations, packageHistory, packagePickups, packageComplaints, outboundShipments, settings } = data;
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dormFilter, setDormFilter] = useState('ALL');
  const [qrModalPkg, setQrModalPkg] = useState<PackageRecord | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Receive form state
  const [receiveForm, setReceiveForm] = useState({
    trackingNumber: '',
    courierName: couriers[0]?.name || 'J&T Express',
    deliveryPersonName: '',
    senderName: '',
    studentId: students[0]?.id || '',
    packageType: PACKAGE_TYPES[0],
    size: 'Sedang' as PackageRecord['size'],
    weightKg: '',
    itemCount: '1',
    packagingCondition: 'BAIK' as PackagingCondition,
    storageLocationId: storageLocations.find((l) => l.code === 'POS-GERBANG')?.id || storageLocations[0]?.id || '',
    notes: '',
    photoUrl: '',
  });
  const [submitting, setSubmitting] = useState(false);

  // Outbound form state
  const [outboundForm, setOutboundForm] = useState({
    senderName: user.fullName,
    recipientName: '',
    address: '',
    recipientPhone: '',
    courierName: couriers[0]?.name || 'JNE Express',
    trackingNumber: '',
    shipmentType: 'Dokumen Resmi',
    shippingCost: '0',
    notes: '',
  });

  const selectedPkg = useMemo(
    () => packages.find((p) => p.id === selectedPackageId) || null,
    [packages, selectedPackageId]
  );

  const dormitories = useMemo(
    () => Array.from(new Set(packages.map((p) => p.recipientDormitory))),
    [packages]
  );

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (dormFilter !== 'ALL' && p.recipientDormitory !== dormFilter) return false;
      if (!q) return true;
      return (
        p.packageNumber.toLowerCase().includes(q) ||
        p.trackingNumber.toLowerCase().includes(q) ||
        p.recipientName.toLowerCase().includes(q) ||
        p.recipientNis.toLowerCase().includes(q) ||
        p.recipientClass.toLowerCase().includes(q) ||
        p.senderName.toLowerCase().includes(q) ||
        p.courierName.toLowerCase().includes(q)
      );
    });
  }, [packages, search, statusFilter, dormFilter]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_500_000) {
      onToast('Ukuran foto maksimal 2,5 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiveForm((f) => ({ ...f, photoUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<{ package: PackageRecord }>('/api/packages', {
        method: 'POST',
        body: JSON.stringify({
          ...receiveForm,
          weightKg: receiveForm.weightKg ? Number(receiveForm.weightKg) : undefined,
          itemCount: Number(receiveForm.itemCount) || 1,
        }),
      });
      await onRefresh();
      onToast(`Paket ${res.package.packageNumber} berhasil dicatat.`, 'success');
      setQrModalPkg(res.package);
      setReceiveForm((f) => ({
        ...f,
        trackingNumber: '',
        deliveryPersonName: '',
        senderName: '',
        weightKg: '',
        itemCount: '1',
        packagingCondition: 'BAIK',
        notes: '',
        photoUrl: '',
      }));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan paket.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOutboundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/outbound', {
        method: 'POST',
        body: JSON.stringify({
          ...outboundForm,
          shippingCost: Number(outboundForm.shippingCost) || 0,
        }),
      });
      await onRefresh();
      onToast('Pengiriman keluar berhasil dicatat.', 'success');
      setOutboundForm((f) => ({ ...f, recipientName: '', address: '', recipientPhone: '', trackingNumber: '', notes: '' }));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan pengiriman keluar.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // RENDER: Receive Package Form (Gerbang Satpam / Admin Paket)
  if (mode === 'receive') {
    const canReceive = ['SUPER_ADMIN', 'ADMIN_PAKET', 'SATPAM'].includes(user.roleCode);
    const chosenStudent = students.find((s) => s.id === receiveForm.studentId);

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Penerimaan Paket Masuk (Pos Gerbang)</h1>
          <p className="text-sm text-slate-600 mt-1">
            Tahap 1 &amp; 2: Pencatatan paket dari kurir oleh Satpam/Admin beserta nomor otomatis &amp; QR Code unik.
          </p>
        </div>

        {!canReceive ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            Fitur pencatatan paket masuk hanya dapat diakses oleh Satpam Gerbang, Admin Paket, atau Super Admin.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleReceiveSubmit} className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">Nomor Resi Ekspedisi *</label>
                  <input
                    required
                    value={receiveForm.trackingNumber}
                    onChange={(e) => setReceiveForm({ ...receiveForm, trackingNumber: e.target.value })}
                    placeholder="Contoh: JP9981234567"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">Ekspedisi *</label>
                  <select
                    value={receiveForm.courierName}
                    onChange={(e) => setReceiveForm({ ...receiveForm, courierName: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {couriers.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">Nama Kurir (Opsional)</label>
                  <input
                    value={receiveForm.deliveryPersonName}
                    onChange={(e) => setReceiveForm({ ...receiveForm, deliveryPersonName: e.target.value })}
                    placeholder="Nama kurir pengantar"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">Nama Pengirim *</label>
                  <input
                    required
                    value={receiveForm.senderName}
                    onChange={(e) => setReceiveForm({ ...receiveForm, senderName: e.target.value })}
                    placeholder="Nama orang tua / toko pengirim"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">Santri / Siswa Penerima *</label>
                  <select
                    value={receiveForm.studentId}
                    onChange={(e) => setReceiveForm({ ...receiveForm, studentId: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {students.filter((s) => s.isActive).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nis} — {s.fullName} ({s.className} · {s.dormitory})
                      </option>
                    ))}
                  </select>
                </div>
                {chosenStudent && (
                  <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
                    Unit: <span className="font-medium text-slate-900">{chosenStudent.educationUnit}</span> · Kelas:{' '}
                    <span className="font-medium text-slate-900">{chosenStudent.className}</span> · Kamar:{' '}
                    <span className="font-medium text-slate-900">{chosenStudent.dormitory} ({chosenStudent.roomNumber})</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-slate-700">Jenis Paket</label>
                  <select
                    value={receiveForm.packageType}
                    onChange={(e) => setReceiveForm({ ...receiveForm, packageType: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {PACKAGE_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">Ukuran</label>
                  <select
                    value={receiveForm.size}
                    onChange={(e) => setReceiveForm({ ...receiveForm, size: e.target.value as PackageRecord['size'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option>Kecil</option>
                    <option>Sedang</option>
                    <option>Besar</option>
                    <option>Sangat Besar</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">Berat (kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={receiveForm.weightKg}
                    onChange={(e) => setReceiveForm({ ...receiveForm, weightKg: e.target.value })}
                    placeholder="1.5"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">Kondisi Luar Kemasan *</label>
                  <select
                    value={receiveForm.packagingCondition}
                    onChange={(e) => setReceiveForm({ ...receiveForm, packagingCondition: e.target.value as PackagingCondition })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(Object.keys(CONDITION_LABEL) as PackagingCondition[]).map((k) => (
                      <option key={k} value={k}>{CONDITION_LABEL[k]}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700">Lokasi Transit Awal</label>
                  <select
                    value={receiveForm.storageLocationId}
                    onChange={(e) => setReceiveForm({ ...receiveForm, storageLocationId: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {storageLocations.map((l) => (
                      <option key={l.id} value={l.id}>{l.name} ({l.zone})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700">
                  Catatan Pemeriksaan {receiveForm.packagingCondition !== 'BAIK' && <span className="text-red-600">(Wajib untuk kemasan bermasalah)</span>}
                </label>
                <textarea
                  rows={2}
                  required={receiveForm.packagingCondition !== 'BAIK'}
                  value={receiveForm.notes}
                  onChange={(e) => setReceiveForm({ ...receiveForm, notes: e.target.value })}
                  placeholder="Catat kondisi kemasan, segel, atau arahan khusus..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700">Foto Paket (Opsional, maks. 2,5 MB)</label>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Unggah Foto
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                  {receiveForm.photoUrl && (
                    <img src={receiveForm.photoUrl} alt="Pratinjau paket" className="w-16 h-16 object-cover rounded-lg border border-slate-200" />
                  )}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan & Buat Label QR'}
                </button>
              </div>
            </form>

            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">SOP Pemeriksaan Paket LQBS</h3>
              <div className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                {settings.inspectionSopText}
              </div>
              <div className="pt-3 border-t border-slate-200 text-xs text-slate-500">
                Petugas pencatat: <span className="font-medium text-slate-800">{user.fullName}</span>
              </div>
            </div>
          </div>
        )}

        {qrModalPkg && <QrLabelModal pkg={qrModalPkg} onClose={() => setQrModalPkg(null)} />}
      </div>
    );
  }

  // RENDER: Complaints & Overdue Packages
  if (mode === 'complaints') {
    const overdue1 = packages.filter((p) => p.status !== 'SUDAH_DIAMBIL' && daysSince(p.receivedAt) >= 1);
    const overdue3 = packages.filter((p) => p.status !== 'SUDAH_DIAMBIL' && daysSince(p.receivedAt) >= 3);
    const overdue7 = packages.filter((p) => p.status !== 'SUDAH_DIAMBIL' && daysSince(p.receivedAt) >= settings.maxStorageDays);

    const resolveComplaint = async (id: string, status: 'DIPROSES' | 'ESKALASI' | 'SELESAI') => {
      try {
        await apiRequest(`/api/complaints/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status, resolutionNotes: status === 'SELESAI' ? 'Kendala telah ditindaklanjuti dan diselesaikan.' : undefined }),
        });
        await onRefresh();
        onToast('Status laporan kendala diperbarui.', 'success');
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Gagal memperbarui kendala.', 'error');
      }
    };

    const sendRemind = async (pkgId: string) => {
      try {
        await apiRequest(`/api/packages/${pkgId}/remind`, { method: 'POST' });
        await onRefresh();
        onToast('Pengingat internal berhasil dikirim kepada santri.', 'success');
      } catch {
        onToast('Gagal mengirim pengingat.', 'error');
      }
    };

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Paket Belum Diambil &amp; Bermasalah</h1>
          <p className="text-sm text-slate-600 mt-1">
            Pemantauan keterlambatan pengambilan (data tidak dihapus otomatis) serta tindak lanjut laporan kendala.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">Belum Diambil ≥ 1 Hari</div>
            <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">{overdue1.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">Belum Diambil ≥ 3 Hari</div>
            <div className="text-2xl font-semibold text-amber-700 tabular-nums mt-1">{overdue3.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">Melewati Batas (≥ {settings.maxStorageDays} Hari)</div>
            <div className="text-2xl font-semibold text-red-700 tabular-nums mt-1">{overdue7.length}</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Daftar Paket Belum Diambil</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">No. Paket</th>
                  <th className="px-4 py-3 font-medium">Santri</th>
                  <th className="px-4 py-3 font-medium">Lama Simpan</th>
                  <th className="px-4 py-3 font-medium">Lokasi</th>
                  <th className="px-4 py-3 font-medium text-right">Tindak Lanjut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {overdue1.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">Seluruh paket telah diambil tepat waktu.</td>
                  </tr>
                ) : (
                  overdue1.map((p) => {
                    const age = daysSince(p.receivedAt);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-medium text-slate-900">{p.packageNumber}</td>
                        <td className="px-4 py-3">{p.recipientName} · {p.recipientDormitory}</td>
                        <td className={`px-4 py-3 tabular-nums font-semibold ${age >= settings.maxStorageDays ? 'text-red-700' : 'text-amber-700'}`}>
                          {age} hari
                        </td>
                        <td className="px-4 py-3">{p.storageLocationName || '-'}</td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <button type="button" onClick={() => sendRemind(p.id)} className="text-blue-700 font-medium hover:underline cursor-pointer">
                            Kirim Pengingat
                          </button>
                          <button type="button" onClick={() => onSelectPackage(p.id)} className="text-slate-700 font-medium hover:underline cursor-pointer">
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Laporan Paket Bermasalah</h2>
          </div>
          <div className="divide-y divide-slate-200">
            {packageComplaints.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">Tidak ada laporan kendala paket.</div>
            ) : (
              packageComplaints.map((c) => (
                <div key={c.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-mono font-semibold text-slate-900">
                      {c.packageNumber} · {c.issueType} · Status: {c.status}
                    </div>
                    <p className="text-xs text-slate-700">{c.description}</p>
                    <div className="text-[11px] text-slate-500">
                      Dilaporkan oleh {c.reporterName} · {formatDateTime(c.createdAt)}
                    </div>
                  </div>
                  {c.status !== 'SELESAI' && ['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK', 'PIMPINAN'].includes(user.roleCode) && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => resolveComplaint(c.id, 'ESKALASI')}
                        className="px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg cursor-pointer"
                      >
                        Eskalasi
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveComplaint(c.id, 'SELESAI')}
                        className="px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg cursor-pointer"
                      >
                        Tandai Selesai
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {selectedPkg && (
          <PackageDetailModal
            pkg={selectedPkg}
            data={data}
            onClose={() => onSelectPackage(null)}
            onRefresh={onRefresh}
            onToast={onToast}
            onPrintQr={(p) => setQrModalPkg(p)}
          />
        )}
        {qrModalPkg && <QrLabelModal pkg={qrModalPkg} onClose={() => setQrModalPkg(null)} />}
      </div>
    );
  }

  // RENDER: Outbound Shipments
  if (mode === 'outbound') {
    const updateStatus = async (id: string, status: string) => {
      await apiRequest(`/api/outbound/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      await onRefresh();
      onToast('Status pengiriman keluar diperbarui.', 'success');
    };

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Pengiriman Paket Keluar</h1>
          <p className="text-sm text-slate-600 mt-1">Pencatatan surat, dokumen, atau barang yang dikirim keluar dari LQBS melalui ekspedisi.</p>
        </div>

        {!settings.outboundModuleEnabled ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            Modul pengiriman keluar sedang dinonaktifkan di halaman Pengaturan.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={handleOutboundSubmit} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 mb-2">Catat Pengiriman Baru</h2>
              <input required placeholder="Nama Pengirim / Unit" value={outboundForm.senderName} onChange={(e) => setOutboundForm({ ...outboundForm, senderName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input required placeholder="Nama Penerima Tujuan" value={outboundForm.recipientName} onChange={(e) => setOutboundForm({ ...outboundForm, recipientName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <textarea required rows={2} placeholder="Alamat Lengkap Tujuan" value={outboundForm.address} onChange={(e) => setOutboundForm({ ...outboundForm, address: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <div className="grid grid-cols-2 gap-3">
                <input required placeholder="No. HP Penerima" value={outboundForm.recipientPhone} onChange={(e) => setOutboundForm({ ...outboundForm, recipientPhone: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                <select value={outboundForm.courierName} onChange={(e) => setOutboundForm({ ...outboundForm, courierName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                  {couriers.map((c) => <option key={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input placeholder="Nomor Resi" value={outboundForm.trackingNumber} onChange={(e) => setOutboundForm({ ...outboundForm, trackingNumber: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                <input type="number" min="0" placeholder="Biaya Kirim (Rp)" value={outboundForm.shippingCost} onChange={(e) => setOutboundForm({ ...outboundForm, shippingCost: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              </div>
              <input placeholder="Jenis Kiriman (Dokumen / Barang)" value={outboundForm.shipmentType} onChange={(e) => setOutboundForm({ ...outboundForm, shipmentType: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <button type="submit" disabled={submitting} className="w-full py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
                Simpan Pengiriman Keluar
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-900">Riwayat Pengiriman Keluar</div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-medium">No. Kirim</th>
                      <th className="px-4 py-3 font-medium">Tujuan</th>
                      <th className="px-4 py-3 font-medium">Ekspedisi</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {outboundShipments.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3 font-mono font-medium">{o.shipmentNumber}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{o.recipientName}</div>
                          <div className="text-slate-500 truncate max-w-[180px]">{o.address}</div>
                        </td>
                        <td className="px-4 py-3">{o.courierName} · {o.trackingNumber}</td>
                        <td className="px-4 py-3">
                          <select
                            value={o.status}
                            onChange={(e) => updateStatus(o.id, e.target.value)}
                            className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                          >
                            <option value="DRAFT">Draft</option>
                            <option value="SIAP_DIKIRIM">Siap dikirim</option>
                            <option value="DISERAHKAN_EKSPEDISI">Diserahkan ekspedisi</option>
                            <option value="DALAM_PENGIRIMAN">Dalam pengiriman</option>
                            <option value="TERKIRIM">Terkirim</option>
                            <option value="GAGAL">Gagal</option>
                            <option value="DIBATALKAN">Dibatalkan</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // RENDER: Packages List / Pickup Queue / My Packages
  const titleMap = {
    packages: 'Daftar & Pelacakan Paket Santri',
    pickup: 'Pengambilan & Serah Terima Paket',
    'my-packages': user.roleCode === 'WALI' ? 'Status Paket Ananda' : 'Paket Saya & Konfirmasi Penerimaan',
  };

  const pickupQueue = mode === 'pickup'
    ? filteredPackages.filter((p) => p.status !== 'SUDAH_DIAMBIL' && p.status !== 'DIKEMBALIKAN')
    : filteredPackages;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {titleMap[mode as keyof typeof titleMap] || 'Manajemen Paket'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {mode === 'pickup'
              ? 'Cari paket berdasarkan NIS, nomor paket, atau scan QR Code untuk memproses serah terima.'
              : 'Seluruh alur paket tercatat dari penerimaan satpam hingga tanda tangan digital santri.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <QrCode className="w-4 h-4" />
          Pindai QR / Cari Cepat
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor paket, resi, nama santri, NIS, kelas, atau pengirim..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="ALL">Semua Status</option>
          {(Object.keys(PACKAGE_STATUS_LABEL) as PackageRecord['status'][]).map((s) => (
            <option key={s} value={s}>{PACKAGE_STATUS_LABEL[s]}</option>
          ))}
        </select>
        {mode !== 'my-packages' && (
          <select
            value={dormFilter}
            onChange={(e) => setDormFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Semua Asrama</option>
            {dormitories.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        )}
      </div>

      {/* Packages Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Nomor Paket</th>
                <th className="px-4 py-3 font-medium">Santri Penerima</th>
                <th className="px-4 py-3 font-medium">Kurir &amp; Pengirim</th>
                <th className="px-4 py-3 font-medium">Kondisi &amp; Lokasi</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {pickupQueue.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada data paket sesuai filter.
                  </td>
                </tr>
              ) : (
                pickupQueue.map((pkg) => (
                  <tr key={pkg.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-mono font-semibold text-slate-900">{pkg.packageNumber}</div>
                      <div className="text-[11px] text-slate-500 tabular-nums">{formatDateTime(pkg.receivedAt)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{pkg.recipientName}</div>
                      <div className="text-[11px] text-slate-500">
                        NIS {pkg.recipientNis} · {pkg.recipientClass} · {pkg.recipientDormitory} ({pkg.recipientRoom})
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-800">{pkg.courierName} · {pkg.trackingNumber}</div>
                      <div className="text-[11px] text-slate-500">Dari: {pkg.senderName}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="text-slate-800">{CONDITION_LABEL[pkg.packagingCondition]}</div>
                      <div className="text-[11px] text-slate-500">{pkg.storageLocationName || 'Pos Gerbang'}</div>
                    </td>
                    <td className={`px-4 py-3 whitespace-nowrap ${packageStatusTextClass(pkg.status)}`}>
                      {PACKAGE_STATUS_LABEL[pkg.status]}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setQrModalPkg(pkg)}
                        className="text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
                      >
                        Label QR
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectPackage(pkg.id)}
                        className="text-blue-700 hover:underline font-semibold cursor-pointer"
                      >
                        {pkg.workflowStage === 'LOGISTICS_CONFIRMED' && user.roleCode === 'SANTRI'
                          ? 'Konfirmasi'
                          : 'Proses / Detail'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {scannerOpen && (
        <QrScannerModal
          packages={packages}
          onSelect={(pkg) => {
            setScannerOpen(false);
            onSelectPackage(pkg.id);
          }}
          onClose={() => setScannerOpen(false)}
        />
      )}

      {selectedPkg && (
        <PackageDetailModal
          pkg={selectedPkg}
          data={data}
          onClose={() => onSelectPackage(null)}
          onRefresh={onRefresh}
          onToast={onToast}
          onPrintQr={(p) => setQrModalPkg(p)}
        />
      )}

      {qrModalPkg && <QrLabelModal pkg={qrModalPkg} onClose={() => setQrModalPkg(null)} />}
    </div>
  );
};

interface PackageDetailModalProps {
  pkg: PackageRecord;
  data: BootstrapData;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error') => void;
  onPrintQr: (pkg: PackageRecord) => void;
}

const PackageDetailModal: React.FC<PackageDetailModalProps> = ({
  pkg,
  data,
  onClose,
  onRefresh,
  onToast,
  onPrintQr,
}) => {
  const { user, storageLocations, packageHistory, packagePickups, students, settings } = data;
  const [rakId, setRakId] = useState(
    storageLocations.find((l) => l.code === 'RAK-A1')?.id || storageLocations[0]?.id || ''
  );
  const [actionNotes, setActionNotes] = useState('');
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState('');
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [isRep, setIsRep] = useState(false);
  const [repName, setRepName] = useState('');
  const [authNote, setAuthNote] = useState('');
  const [issueDesc, setIssueDesc] = useState('');
  const [showComplaintForm, setShowComplaintForm] = useState(false);
  const [busy, setBusy] = useState(false);

  const history = packageHistory.filter((h) => h.packageId === pkg.id);
  const pickup = packagePickups.find((p) => p.packageId === pkg.id);
  const student = students.find((s) => s.id === pkg.studentId);
  const currentStage = stageIndex(pkg.workflowStage);

  const canLogisticsStep = ['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK'].includes(user.roleCode);
  const canStudentConfirm =
    pkg.status !== 'SUDAH_DIAMBIL' &&
    (user.roleCode === 'SANTRI' || ['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK'].includes(user.roleCode));

  const runAction = async (fn: () => Promise<void>, successMsg: string) => {
    setBusy(true);
    try {
      await fn();
      await onRefresh();
      onToast(successMsg, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Tindakan gagal diproses.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const waMessage = (pkg.status === 'SUDAH_DIAMBIL' ? settings.whatsappTemplateDone : settings.whatsappTemplateReceive)
    .replace('{{nomor_paket}}', pkg.packageNumber)
    .replace('{{nama_santri}}', pkg.recipientName)
    .replace('{{tanggal}}', formatDateTime(pkg.receivedAt));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col shadow-xl print-card">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <img src={LQBS_LOGO_URL} alt="Logo LQBS" referrerPolicy="no-referrer" className="w-8 h-8 object-contain" />
            <div>
              <h3 className="text-sm font-mono font-semibold text-slate-900">{pkg.packageNumber}</h3>
              <div className="text-xs text-slate-500">
                {pkg.recipientName} · {PACKAGE_STATUS_LABEL[pkg.status]}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => onPrintQr(pkg)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              QR
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Tanda Terima
            </button>
            <button type="button" onClick={onClose} className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* 4-Stage Visual Tracker covering 7 steps */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {WORKFLOW_STAGE_ORDER.map((s, idx) => {
              const done = pkg.status === 'SUDAH_DIAMBIL' || idx < currentStage;
              const active = pkg.status !== 'SUDAH_DIAMBIL' && idx === currentStage;
              return (
                <div
                  key={s.key}
                  className={`p-3 rounded-lg border ${
                    done
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : active
                      ? 'bg-blue-50 border-blue-300 text-blue-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold">
                    {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                    <span>{s.step}. {s.label}</span>
                  </div>
                  <div className="text-[11px] mt-1 opacity-80">{s.desc}</div>
                </div>
              );
            })}
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-xs border-t border-b border-slate-200 py-4">
            <div className="flex justify-between gap-4"><span className="text-slate-500">Nomor Resi</span><span className="font-mono font-medium text-slate-900">{pkg.trackingNumber}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Ekspedisi</span><span className="font-medium text-slate-900">{pkg.courierName}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Pengirim</span><span className="font-medium text-slate-900">{pkg.senderName}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Jenis &amp; Ukuran</span><span className="font-medium text-slate-900">{pkg.packageType} · {pkg.size}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Santri</span><span className="font-medium text-slate-900">{pkg.recipientName} ({pkg.recipientNis})</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Kelas / Asrama</span><span className="font-medium text-slate-900">{pkg.recipientClass} · {pkg.recipientDormitory} {pkg.recipientRoom}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Kondisi Kemasan</span><span className="font-medium text-slate-900">{CONDITION_LABEL[pkg.packagingCondition]}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Lokasi Simpan</span><span className="font-medium text-slate-900">{pkg.storageLocationName || '-'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Petugas Gerbang</span><span className="font-medium text-slate-900">{pkg.securityOfficerName}</span></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Petugas Logistik</span><span className="font-medium text-slate-900">{pkg.logisticsOfficerName || 'Belum diambil'}</span></div>
          </div>

          {pkg.photoUrl && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-slate-700">Foto Paket</div>
              <img src={pkg.photoUrl} alt="Foto paket" className="max-h-56 rounded-lg border border-slate-200 object-contain" />
            </div>
          )}

          {/* Action Step 3: Logistik Ambil dari Pos Satpam */}
          {canLogisticsStep && pkg.status !== 'SUDAH_DIAMBIL' && pkg.workflowStage === 'SATPAM_RECEIVED' && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-3 no-print">
              <div className="text-xs font-semibold text-blue-900">
                Tahap 3: Pengambilan Paket oleh Petugas Logistik dari Gerbang Satpam
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={rakId}
                  onChange={(e) => setRakId(e.target.value)}
                  className="px-3 py-2 text-xs border border-blue-200 rounded-lg bg-white"
                >
                  {storageLocations.map((l) => (
                    <option key={l.id} value={l.id}>{l.name} ({l.zone})</option>
                  ))}
                </select>
                <input
                  value={actionNotes}
                  onChange={(e) => setActionNotes(e.target.value)}
                  placeholder="Catatan penyimpanan (opsional)"
                  className="px-3 py-2 text-xs border border-blue-200 rounded-lg bg-white"
                />
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => apiRequest(`/api/packages/${pkg.id}/logistics-pickup`, { method: 'POST', body: JSON.stringify({ storageLocationId: rakId, notes: actionNotes }) }),
                    'Paket berhasil diambil dari satpam & disimpan di rak logistik.'
                  )
                }
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
              >
                Konfirmasi Ambil dari Satpam &amp; Simpan
              </button>
            </div>
          )}

          {/* Action Step 4: Petugas Logistik Konfirmasi Penyerahan kepada Santri */}
          {canLogisticsStep && pkg.status !== 'SUDAH_DIAMBIL' && pkg.workflowStage === 'LOGISTICS_PICKED_UP' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3 no-print">
              <div className="text-xs font-semibold text-amber-900">
                Tahap 4: Petugas Logistik Mengonfirmasi Penyerahan Paket kepada Santri
              </div>
              <input
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                placeholder="Catatan penyerahan kepada santri (opsional)"
                className="w-full px-3 py-2 text-xs border border-amber-200 rounded-lg bg-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () => apiRequest(`/api/packages/${pkg.id}/logistics-confirm`, { method: 'POST', body: JSON.stringify({ notes: actionNotes }) }),
                    'Penyerahan telah dikonfirmasi petugas. Menunggu tanda tangan akhir santri.'
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-amber-600 rounded-lg hover:bg-amber-700 cursor-pointer"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Serahkan &amp; Minta Konfirmasi Santri
              </button>
            </div>
          )}

          {/* Action Steps 5, 6, 7: Santri Konfirmasi Akhir + Ulasan + Tanda Tangan Digital */}
          {canStudentConfirm && pkg.status !== 'SUDAH_DIAMBIL' && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-4 no-print">
              <div className="text-xs font-semibold text-emerald-900">
                Tahap 5–7: Konfirmasi Akhir, Ulasan &amp; Tanda Tangan Digital (Menyelesaikan Paket)
              </div>

              {user.roleCode !== 'SANTRI' && (
                <div className="space-y-2 text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-700">
                    <input type="checkbox" checked={isRep} onChange={(e) => setIsRep(e.target.checked)} />
                    Diambil oleh perwakilan yang diizinkan sesuai SOP pesantren
                  </label>
                  {isRep && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input value={repName} onChange={(e) => setRepName(e.target.value)} placeholder="Nama lengkap pengambil *" className="px-3 py-2 text-xs border border-emerald-200 rounded-lg bg-white" />
                      <input value={authNote} onChange={(e) => setAuthNote(e.target.value)} placeholder="Dasar otorisasi / musyrif *" className="px-3 py-2 text-xs border border-emerald-200 rounded-lg bg-white" />
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-xs text-slate-700">Penilaian layanan penerimaan paket:</div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button key={star} type="button" onClick={() => setRating(star)} className="cursor-pointer">
                      <Star className={`w-5 h-5 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                    </button>
                  ))}
                </div>
              </div>

              <input
                value={review}
                onChange={(e) => setReview(e.target.value)}
                placeholder="Ulasan singkat (opsional), misal: Alhamdulillah diterima lengkap & rapi."
                className="w-full px-3 py-2 text-xs border border-emerald-200 rounded-lg bg-white"
              />

              <SignaturePad onChange={setSignatureDataUrl} />

              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () =>
                      apiRequest(`/api/packages/${pkg.id}/student-confirm`, {
                        method: 'POST',
                        body: JSON.stringify({
                          rating,
                          review,
                          signatureDataUrl,
                          isRepresentative: isRep,
                          pickedUpBy: repName,
                          authorizationNote: authNote,
                        }),
                      }),
                    'Konfirmasi selesai! Status paket diperbarui menjadi Sudah Diambil (Selesai).'
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Konfirmasi Paket Diterima &amp; Selesaikan
              </button>
            </div>
          )}

          {/* Completed Proof */}
          {pkg.status === 'SUDAH_DIAMBIL' && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-2 text-xs text-emerald-950">
              <div className="font-semibold">Bukti Penyelesaian Penerimaan Paket</div>
              <div>Dikonfirmasi pada: {formatDateTime(pkg.studentConfirmedAt || pickup?.pickedUpAt)}</div>
              {pickup && (
                <div>
                  Penerima: {pickup.pickedUpBy} {pickup.isRepresentative ? `(Perwakilan — ${pickup.authorizationNote})` : ''} · Petugas penyerah: {pickup.handoverOfficer}
                </div>
              )}
              {pkg.studentRating && (
                <div className="flex items-center gap-1 pt-1">
                  <span>Ulasan: {pkg.studentRating}/5</span>
                  {pkg.studentReview && <span>— &ldquo;{pkg.studentReview}&rdquo;</span>}
                </div>
              )}
              {pkg.signatureDataUrl && (
                <img
                  src={pkg.signatureDataUrl}
                  alt="Tanda tangan digital santri"
                  className="mt-2 h-24 bg-white border border-emerald-200 rounded-lg p-2"
                />
              )}
            </div>
          )}

          {/* Secondary actions: WhatsApp notification & Complaint */}
          <div className="flex flex-wrap items-center gap-3 no-print">
            {student?.parentPhone && (
              <a
                href={buildWhatsAppLink(student.parentPhone, waMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-50"
              >
                <Send className="w-3.5 h-3.5" />
                Kirim Notifikasi WhatsApp Wali
              </a>
            )}
            {pkg.status !== 'SUDAH_DIAMBIL' && (
              <button
                type="button"
                onClick={() => setShowComplaintForm(!showComplaintForm)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Laporkan Paket Bermasalah
              </button>
            )}
          </div>

          {showComplaintForm && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-2 no-print">
              <textarea
                rows={2}
                value={issueDesc}
                onChange={(e) => setIssueDesc(e.target.value)}
                placeholder="Jelaskan kendala yang ditemukan pada paket..."
                className="w-full px-3 py-2 text-xs border border-red-200 rounded-lg bg-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(async () => {
                    await apiRequest('/api/complaints', {
                      method: 'POST',
                      body: JSON.stringify({ packageId: pkg.id, issueType: 'RUSAK', description: issueDesc }),
                    });
                    setIssueDesc('');
                    setShowComplaintForm(false);
                  }, 'Laporan kendala berhasil dikirim.')
                }
                className="px-3.5 py-2 text-xs font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 cursor-pointer"
              >
                Kirim Laporan Kendala
              </button>
            </div>
          )}

          {/* Status History Timeline */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <MessageSquare className="w-3.5 h-3.5 text-blue-700" />
              <span>Riwayat Perjalanan Paket</span>
            </div>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {history.map((h) => (
                <div key={h.id} className="px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <span className="font-semibold text-slate-900">{PACKAGE_STATUS_LABEL[h.newStatus]}</span>
                    <span className="text-slate-500"> · {h.actorName}</span>
                    {h.notes && <div className="text-slate-600 mt-0.5">{h.notes}</div>}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap">{formatDateTime(h.changedAt)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
