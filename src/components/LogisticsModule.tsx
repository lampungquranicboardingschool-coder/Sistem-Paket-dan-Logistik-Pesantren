import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { ArrowLeftRight, Download, Plus, Upload } from 'lucide-react';
import { apiRequest, type BootstrapData } from '../lib/api.ts';
import { exportToExcel, formatDate, formatDateTime, formatRupiah } from '../lib/format.ts';

interface LogisticsModuleProps {
  mode:
    | 'items'
    | 'warehouses'
    | 'stock-in'
    | 'stock-out'
    | 'requests'
    | 'procurement'
    | 'opname'
    | 'assets';
  data: BootstrapData;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export const LogisticsModule: React.FC<LogisticsModuleProps> = ({ mode, data, onRefresh, onToast }) => {
  const { user, items, warehouses, inventoryBalances, inventoryTransactions, itemCategories, supplyRequests, units, suppliers, purchaseOrders, stockOpnames, assets } = data;
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [whFilter, setWhFilter] = useState('ALL');
  const [busy, setBusy] = useState(false);

  // Forms
  const [itemForm, setItemForm] = useState({ code: '', name: '', categoryName: itemCategories[0] || 'Alat tulis kantor', unit: 'Pcs', brand: '', minimumStock: '10', unitPrice: '0', warehouseId: warehouses[0]?.id || '', initialQty: '0', expiryDate: '' });
  const [whForm, setWhForm] = useState({ code: '', name: '', location: '', managerName: '' });
  const [trfForm, setTrfForm] = useState({ sourceWarehouseId: warehouses[0]?.id || '', targetWarehouseId: warehouses[1]?.id || '', itemId: items[0]?.id || '', quantity: '1', notes: '' });
  const [inForm, setInForm] = useState({ warehouseId: warehouses[0]?.id || '', itemId: items[0]?.id || '', quantity: '1', unitPrice: '', supplierName: suppliers[0]?.name || '', referenceNumber: '', condition: 'BAIK', notes: '' });
  const [outForm, setOutForm] = useState({ warehouseId: warehouses[0]?.id || '', itemId: items[0]?.id || '', quantity: '1', unitName: units[0]?.name || 'Asrama', requesterName: '', referenceNumber: '', notes: '' });
  const [reqForm, setReqForm] = useState({ unitId: user.unitId || units[0]?.id || '', priority: 'NORMAL', purpose: '', neededDate: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10), itemId: items[0]?.id || '', requestedQty: '5', notes: '' });
  const [supForm, setSupForm] = useState({ name: '', address: '', contactName: '', phone: '', email: '' });
  const [poForm, setPoForm] = useState({ supplierId: suppliers[0]?.id || '', itemId: items[0]?.id || '', quantity: '10', unitPrice: String(items[0]?.unitPrice || 0), notes: '' });
  const [opnForm, setOpnForm] = useState({ warehouseId: warehouses[0]?.id || '', itemId: items[0]?.id || '', physicalQty: '0', reason: '' });
  const [assetForm, setAssetForm] = useState({ code: '', name: '', category: 'Peralatan elektronik', brand: '', serialNumber: '', acquisitionYear: String(new Date().getFullYear()), acquisitionCost: '0', location: '', unitName: units[0]?.name || 'Pendidikan', condition: 'BAIK' });

  const itemTotalStock = (itemId: string) =>
    inventoryBalances
      .filter((b) => b.itemId === itemId && (whFilter === 'ALL' || b.warehouseId === whFilter))
      .reduce((s, b) => s + b.quantity, 0);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (catFilter !== 'ALL' && it.categoryName !== catFilter) return false;
      if (!q) return true;
      return it.name.toLowerCase().includes(q) || it.code.toLowerCase().includes(q) || (it.brand || '').toLowerCase().includes(q);
    });
  }, [items, search, catFilter]);

  const handleAction = async (fn: () => Promise<void>, successMsg: string) => {
    setBusy(true);
    try {
      await fn();
      await onRefresh();
      onToast(successMsg, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Operasi gagal.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleImportItems = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      const rows = raw.map((r) => ({
        code: String(r.kode || r.code || ''),
        name: String(r.nama || r.name || ''),
        categoryName: String(r.kategori || r.categoryName || 'Barang habis pakai'),
        unit: String(r.satuan || r.unit || 'Pcs'),
        minimumStock: Number(r.stok_min || r.minimumStock || 5),
        unitPrice: Number(r.harga || r.unitPrice || 0),
      })).filter((r) => r.code && r.name);
      const res = await apiRequest<{ imported: number }>('/api/items/import', { method: 'POST', body: JSON.stringify({ rows }) });
      await onRefresh();
      onToast(`Berhasil mengimpor ${res.imported} barang baru.`, 'success');
    } catch {
      onToast('Gagal membaca file Excel barang.', 'error');
    }
  };

  // ITEMS VIEW
  if (mode === 'items') {
    const canEdit = ['SUPER_ADMIN', 'PETUGAS_LOGISTIK'].includes(user.roleCode);
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Data Barang &amp; Inventaris</h1>
            <p className="text-sm text-slate-600 mt-1">Kelola persediaan barang habis pakai dan perlengkapan seluruh unit LQBS.</p>
          </div>
          <div className="flex items-center gap-2">
            {canEdit && (
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Impor Excel
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportItems} className="hidden" />
              </label>
            )}
            <button
              type="button"
              onClick={() =>
                exportToExcel(
                  'LQBS-Data-Barang',
                  'Inventaris',
                  filteredItems.map((it) => ({
                    Kode: it.code,
                    Nama: it.name,
                    Kategori: it.categoryName,
                    Satuan: it.unit,
                    Stok: itemTotalStock(it.id),
                    Minimum: it.minimumStock,
                    Harga: it.unitPrice,
                    Kedaluwarsa: it.expiryDate || '-',
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor Excel
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {canEdit && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAction(async () => {
                  await apiRequest('/api/items', {
                    method: 'POST',
                    body: JSON.stringify({
                      ...itemForm,
                      minimumStock: Number(itemForm.minimumStock) || 0,
                      unitPrice: Number(itemForm.unitPrice) || 0,
                      initialQty: Number(itemForm.initialQty) || 0,
                    }),
                  });
                  setItemForm((f) => ({ ...f, code: '', name: '', brand: '', initialQty: '0', expiryDate: '' }));
                }, 'Barang baru berhasil ditambahkan.');
              }}
              className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Plus className="w-4 h-4 text-blue-700" />
                Tambah Barang
              </div>
              <input required placeholder="Kode Barang (BRG-ATK-010)" value={itemForm.code} onChange={(e) => setItemForm({ ...itemForm, code: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input required placeholder="Nama Barang" value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <select value={itemForm.categoryName} onChange={(e) => setItemForm({ ...itemForm, categoryName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                {itemCategories.map((c) => <option key={c}>{c}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="Satuan (Rim/Pcs)" value={itemForm.unit} onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                <input placeholder="Merek" value={itemForm.brand} onChange={(e) => setItemForm({ ...itemForm, brand: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min="0" placeholder="Stok Minimum" value={itemForm.minimumStock} onChange={(e) => setItemForm({ ...itemForm, minimumStock: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                <input type="number" min="0" placeholder="Harga Satuan" value={itemForm.unitPrice} onChange={(e) => setItemForm({ ...itemForm, unitPrice: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={itemForm.warehouseId} onChange={(e) => setItemForm({ ...itemForm, warehouseId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                  {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
                <input type="number" min="0" placeholder="Stok Awal" value={itemForm.initialQty} onChange={(e) => setItemForm({ ...itemForm, initialQty: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-slate-500">Tanggal Kedaluwarsa (opsional)</label>
                <input type="date" value={itemForm.expiryDate} onChange={(e) => setItemForm({ ...itemForm, expiryDate: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              </div>
              <button type="submit" disabled={busy} className="w-full py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
                Simpan Barang
              </button>
            </form>
          )}

          <div className={`${canEdit ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
            <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row gap-2">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari kode atau nama barang..." className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="ALL">Semua Kategori</option>
                {itemCategories.map((c) => <option key={c}>{c}</option>)}
              </select>
              <select value={whFilter} onChange={(e) => setWhFilter(e.target.value)} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="ALL">Semua Gudang</option>
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-medium">Barang</th>
                      <th className="px-4 py-3 font-medium">Kategori</th>
                      <th className="px-4 py-3 font-medium text-right">Stok</th>
                      <th className="px-4 py-3 font-medium text-right">Min</th>
                      <th className="px-4 py-3 font-medium text-right">Harga</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredItems.map((it) => {
                      const qty = itemTotalStock(it.id);
                      const isLow = qty <= it.minimumStock;
                      return (
                        <tr key={it.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{it.name}</div>
                            <div className="text-[11px] font-mono text-slate-500">{it.code}{it.expiryDate ? ` · Exp ${formatDate(it.expiryDate)}` : ''}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-600">{it.categoryName}</td>
                          <td className={`px-4 py-3 text-right tabular-nums font-semibold ${isLow ? 'text-red-700' : 'text-emerald-700'}`}>
                            {qty} {it.unit}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-500">{it.minimumStock}</td>
                          <td className="px-4 py-3 text-right tabular-nums text-slate-800">{formatRupiah(it.unitPrice)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // WAREHOUSES & INTER-WAREHOUSE TRANSFER
  if (mode === 'warehouses') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Manajemen Gudang &amp; Transfer Stok</h1>
          <p className="text-sm text-slate-600 mt-1">Stok setiap gudang tercatat terpisah dan perpindahan antargudang diproses secara atomik.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {warehouses.map((w) => {
            const totalUnits = inventoryBalances.filter((b) => b.warehouseId === w.id).reduce((s, b) => s + b.quantity, 0);
            const skuCount = inventoryBalances.filter((b) => b.warehouseId === w.id && b.quantity > 0).length;
            return (
              <div key={w.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
                <div className="text-xs font-mono text-slate-500">{w.code}</div>
                <div className="text-base font-semibold text-slate-900">{w.name}</div>
                <div className="text-xs text-slate-600">{w.location} · PJ: {w.managerName}</div>
                <div className="text-xs font-semibold text-blue-700 pt-2 tabular-nums">
                  {skuCount} jenis barang · {totalUnits} unit stok
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await apiRequest('/api/inventory/transfer', {
                  method: 'POST',
                  body: JSON.stringify({ ...trfForm, quantity: Number(trfForm.quantity) }),
                });
                setTrfForm((f) => ({ ...f, quantity: '1', notes: '' }));
              }, 'Transfer stok antargudang berhasil.');
            }}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <ArrowLeftRight className="w-4 h-4 text-blue-700" />
              Transfer Barang Antargudang
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select value={trfForm.sourceWarehouseId} onChange={(e) => setTrfForm({ ...trfForm, sourceWarehouseId: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                {warehouses.map((w) => <option key={w.id} value={w.id}>Dari: {w.name}</option>)}
              </select>
              <select value={trfForm.targetWarehouseId} onChange={(e) => setTrfForm({ ...trfForm, targetWarehouseId: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                {warehouses.map((w) => <option key={w.id} value={w.id}>Ke: {w.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <select value={trfForm.itemId} onChange={(e) => setTrfForm({ ...trfForm, itemId: e.target.value })} className="col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
              </select>
              <input type="number" min="1" value={trfForm.quantity} onChange={(e) => setTrfForm({ ...trfForm, quantity: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            </div>
            <input placeholder="Catatan perpindahan..." value={trfForm.notes} onChange={(e) => setTrfForm({ ...trfForm, notes: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <button type="submit" disabled={busy} className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
              Proses Transfer Stok
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await apiRequest('/api/warehouses', { method: 'POST', body: JSON.stringify(whForm) });
                setWhForm({ code: '', name: '', location: '', managerName: '' });
              }, 'Gudang baru berhasil ditambahkan.');
            }}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="text-sm font-semibold text-slate-900">Tambah Gudang Baru</div>
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Kode (GDG-BARU)" value={whForm.code} onChange={(e) => setWhForm({ ...whForm, code: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input required placeholder="Nama Gudang" value={whForm.name} onChange={(e) => setWhForm({ ...whForm, name: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            </div>
            <input required placeholder="Lokasi Bangunan" value={whForm.location} onChange={(e) => setWhForm({ ...whForm, location: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <input required placeholder="Penanggung Jawab" value={whForm.managerName} onChange={(e) => setWhForm({ ...whForm, managerName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <button type="submit" disabled={busy} className="px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 cursor-pointer">
              Simpan Gudang
            </button>
          </form>
        </div>
      </div>
    );
  }

  // STOCK IN / OUT
  if (mode === 'stock-in' || mode === 'stock-out') {
    const isIn = mode === 'stock-in';
    const trxList = inventoryTransactions.filter((t) => t.type === (isIn ? 'IN' : 'OUT'));
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {isIn ? 'Transaksi Barang Masuk' : 'Transaksi Barang Keluar'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isIn
              ? 'Setiap penerimaan barang menambah saldo gudang dan tercatat pada riwayat transaksi.'
              : 'Pengeluaran otomatis memverifikasi saldo gudang untuk mencegah stok negatif.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {isIn ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAction(async () => {
                  await apiRequest('/api/inventory/in', {
                    method: 'POST',
                    body: JSON.stringify({
                      ...inForm,
                      quantity: Number(inForm.quantity),
                      unitPrice: inForm.unitPrice ? Number(inForm.unitPrice) : undefined,
                    }),
                  });
                  setInForm((f) => ({ ...f, quantity: '1', notes: '', referenceNumber: '' }));
                }, 'Barang masuk berhasil dicatat.');
              }}
              className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="text-sm font-semibold text-slate-900">Catat Barang Masuk</div>
              <select value={inForm.warehouseId} onChange={(e) => setInForm({ ...inForm, warehouseId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
              <select value={inForm.itemId} onChange={(e) => setInForm({ ...inForm, itemId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min="1" required placeholder="Jumlah" value={inForm.quantity} onChange={(e) => setInForm({ ...inForm, quantity: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                <input type="number" min="0" placeholder="Harga (opsional)" value={inForm.unitPrice} onChange={(e) => setInForm({ ...inForm, unitPrice: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              </div>
              <input placeholder="Pemasok / Vendor" value={inForm.supplierName} onChange={(e) => setInForm({ ...inForm, supplierName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input placeholder="No. Dokumen / PO" value={inForm.referenceNumber} onChange={(e) => setInForm({ ...inForm, referenceNumber: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input placeholder="Catatan" value={inForm.notes} onChange={(e) => setInForm({ ...inForm, notes: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <button type="submit" disabled={busy} className="w-full py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
                Simpan Barang Masuk
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAction(async () => {
                  await apiRequest('/api/inventory/out', {
                    method: 'POST',
                    body: JSON.stringify({ ...outForm, quantity: Number(outForm.quantity) }),
                  });
                  setOutForm((f) => ({ ...f, quantity: '1', notes: '', referenceNumber: '' }));
                }, 'Barang keluar berhasil dicatat.');
              }}
              className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="text-sm font-semibold text-slate-900">Catat Barang Keluar</div>
              <select value={outForm.warehouseId} onChange={(e) => setOutForm({ ...outForm, warehouseId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
              <select value={outForm.itemId} onChange={(e) => setOutForm({ ...outForm, itemId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
              </select>
              <input type="number" min="1" required placeholder="Jumlah Keluar" value={outForm.quantity} onChange={(e) => setOutForm({ ...outForm, quantity: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <select value={outForm.unitName} onChange={(e) => setOutForm({ ...outForm, unitName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                {units.map((u) => <option key={u.id} value={u.name}>Unit: {u.name}</option>)}
              </select>
              <input required placeholder="Nama Pemohon / Penerima" value={outForm.requesterName} onChange={(e) => setOutForm({ ...outForm, requesterName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input placeholder="No. Referensi Permintaan" value={outForm.referenceNumber} onChange={(e) => setOutForm({ ...outForm, referenceNumber: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <button type="submit" disabled={busy} className="w-full py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
                Simpan Barang Keluar
              </button>
            </form>
          )}

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-900">
              Riwayat Transaksi {isIn ? 'Barang Masuk' : 'Barang Keluar'}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-medium">No. Transaksi</th>
                    <th className="px-4 py-3 font-medium">Barang</th>
                    <th className="px-4 py-3 font-medium text-right">Jumlah</th>
                    <th className="px-4 py-3 font-medium">{isIn ? 'Pemasok' : 'Unit Penerima'}</th>
                    <th className="px-4 py-3 font-medium">Tanggal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {trxList.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3 font-mono font-medium">{t.transactionNumber}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{t.itemName}</td>
                      <td className={`px-4 py-3 text-right tabular-nums font-semibold ${isIn ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {isIn ? '+' : '-'}{t.quantity}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{isIn ? (t.supplierName || '-') : (t.unitName || '-')}</td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDateTime(t.transactionDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SUPPLY REQUESTS, APPROVAL & DISTRIBUTION
  if (mode === 'requests') {
    const canApprove = ['SUPER_ADMIN', 'PIMPINAN'].includes(user.roleCode);
    const canDistribute = ['SUPER_ADMIN', 'PETUGAS_LOGISTIK'].includes(user.roleCode);
    const canConfirmUnit = ['SUPER_ADMIN', 'KEPALA_UNIT', 'PIMPINAN'].includes(user.roleCode);

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Permintaan Kebutuhan Unit &amp; Distribusi</h1>
          <p className="text-sm text-slate-600 mt-1">Alur: Pengajuan Unit → Persetujuan Pimpinan → Distribusi Logistik → Konfirmasi Unit.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const chosen = items.find((i) => i.id === reqForm.itemId);
              if (!chosen) return;
              handleAction(async () => {
                await apiRequest('/api/supply-requests', {
                  method: 'POST',
                  body: JSON.stringify({
                    unitId: reqForm.unitId,
                    priority: reqForm.priority,
                    purpose: reqForm.purpose,
                    neededDate: reqForm.neededDate,
                    notes: reqForm.notes,
                    items: [{ itemId: chosen.id, itemName: chosen.name, unit: chosen.unit, requestedQty: Number(reqForm.requestedQty) }],
                  }),
                });
                setReqForm((f) => ({ ...f, purpose: '', notes: '' }));
              }, 'Permintaan barang berhasil diajukan.');
            }}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="text-sm font-semibold text-slate-900">Ajukan Permintaan Barang</div>
            <select value={reqForm.unitId} onChange={(e) => setReqForm({ ...reqForm, unitId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
            <select value={reqForm.itemId} onChange={(e) => setReqForm({ ...reqForm, itemId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="1" required value={reqForm.requestedQty} onChange={(e) => setReqForm({ ...reqForm, requestedQty: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <select value={reqForm.priority} onChange={(e) => setReqForm({ ...reqForm, priority: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="RENDAH">Rendah</option>
                <option value="NORMAL">Normal</option>
                <option value="TINGGI">Tinggi</option>
                <option value="MENDESAK">Mendesak</option>
              </select>
            </div>
            <input type="date" required value={reqForm.neededDate} onChange={(e) => setReqForm({ ...reqForm, neededDate: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <textarea required rows={2} placeholder="Alasan kebutuhan barang..." value={reqForm.purpose} onChange={(e) => setReqForm({ ...reqForm, purpose: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <button type="submit" disabled={busy} className="w-full py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
              Kirim Permintaan Unit
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {supplyRequests.map((r) => (
              <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono font-semibold text-slate-900">
                      {r.requestNumber} · Unit {r.unitName} · Prioritas {r.priority}
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Pemohon: {r.requesterName} · Dibutuhkan: {formatDate(r.neededDate)}
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-blue-700">{r.status.replaceAll('_', ' ')}</div>
                </div>
                <p className="text-xs text-slate-700">{r.purpose}</p>
                <div className="text-xs text-slate-600 border-t border-slate-100 pt-2">
                  {r.items.map((it, idx) => (
                    <span key={idx} className="mr-4">
                      {it.itemName}: <strong className="tabular-nums">{it.requestedQty} {it.unit}</strong>
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {canApprove && r.status === 'MENUNGGU_PERSETUJUAN' && (
                    <>
                      <button type="button" onClick={() => handleAction(() => apiRequest(`/api/supply-requests/${r.id}/decision`, { method: 'POST', body: JSON.stringify({ decision: 'DISETUJUI' }) }), 'Permintaan disetujui.')} className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-lg cursor-pointer">
                        Setujui
                      </button>
                      <button type="button" onClick={() => handleAction(() => apiRequest(`/api/supply-requests/${r.id}/decision`, { method: 'POST', body: JSON.stringify({ decision: 'DITOLAK', rejectionNote: 'Anggaran periode ini belum mencukupi.' }) }), 'Permintaan ditolak.')} className="px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg cursor-pointer">
                        Tolak
                      </button>
                    </>
                  )}
                  {canDistribute && r.status === 'DISETUJUI' && (
                    <button type="button" onClick={() => handleAction(() => apiRequest(`/api/supply-requests/${r.id}/distribute`, { method: 'POST', body: JSON.stringify({ warehouseId: warehouses[0]?.id }) }), 'Barang berhasil didistribusikan & stok diperbarui.')} className="px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-lg cursor-pointer">
                      Distribusi &amp; Potong Stok
                    </button>
                  )}
                  {canConfirmUnit && r.status === 'SUDAH_DIDISTRIBUSIKAN' && (
                    <button type="button" onClick={() => handleAction(() => apiRequest(`/api/supply-requests/${r.id}/confirm-unit`, { method: 'POST' }), 'Penerimaan barang dikonfirmasi unit.')} className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-lg cursor-pointer">
                      Konfirmasi Diterima Unit
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // PROCUREMENT & SUPPLIERS
  if (mode === 'procurement') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Pengadaan, Purchase Order &amp; Pemasok</h1>
          <p className="text-sm text-slate-600 mt-1">Penerimaan barang PO otomatis menambah stok gudang secara transaksional.</p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const it = items.find((x) => x.id === poForm.itemId);
              if (!it) return;
              handleAction(async () => {
                await apiRequest('/api/purchase-orders', {
                  method: 'POST',
                  body: JSON.stringify({
                    supplierId: poForm.supplierId,
                    notes: poForm.notes,
                    items: [{ itemId: it.id, itemName: it.name, unit: it.unit, quantity: Number(poForm.quantity), unitPrice: Number(poForm.unitPrice) }],
                  }),
                });
                setPoForm((f) => ({ ...f, notes: '' }));
              }, 'Purchase Order berhasil dibuat.');
            }}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="text-sm font-semibold text-slate-900">Buat Purchase Order (PO)</div>
            <select value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <select value={poForm.itemId} onChange={(e) => { const found = items.find((x) => x.id === e.target.value); setPoForm({ ...poForm, itemId: e.target.value, unitPrice: String(found?.unitPrice || 0) }); }} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              {items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="1" placeholder="Jumlah" value={poForm.quantity} onChange={(e) => setPoForm({ ...poForm, quantity: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input type="number" min="0" placeholder="Harga Satuan" value={poForm.unitPrice} onChange={(e) => setPoForm({ ...poForm, unitPrice: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            </div>
            <input placeholder="Catatan PO" value={poForm.notes} onChange={(e) => setPoForm({ ...poForm, notes: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <button type="submit" disabled={busy} className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
              Simpan PO
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAction(async () => {
                await apiRequest('/api/suppliers', { method: 'POST', body: JSON.stringify(supForm) });
                setSupForm({ name: '', address: '', contactName: '', phone: '', email: '' });
              }, 'Pemasok berhasil ditambahkan.');
            }}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div className="text-sm font-semibold text-slate-900">Tambah Pemasok / Vendor</div>
            <input required placeholder="Nama Perusahaan / Toko" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <input required placeholder="Alamat" value={supForm.address} onChange={(e) => setSupForm({ ...supForm, address: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Penanggung Jawab" value={supForm.contactName} onChange={(e) => setSupForm({ ...supForm, contactName: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
              <input required placeholder="No. Telepon" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            </div>
            <input placeholder="Email (opsional)" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <button type="submit" disabled={busy} className="px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 cursor-pointer">
              Simpan Pemasok
            </button>
          </form>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-900">Daftar Purchase Order</div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">No. PO</th>
                  <th className="px-4 py-3 font-medium">Pemasok</th>
                  <th className="px-4 py-3 font-medium text-right">Total Nilai</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {purchaseOrders.map((po) => (
                  <tr key={po.id}>
                    <td className="px-4 py-3 font-mono font-medium">{po.poNumber}</td>
                    <td className="px-4 py-3">{po.supplierName}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(po.totalAmount)}</td>
                    <td className="px-4 py-3">{po.status.replaceAll('_', ' ')}</td>
                    <td className="px-4 py-3 text-right">
                      {po.status !== 'SELESAI_DITERIMA' && (
                        <button
                          type="button"
                          onClick={() => handleAction(() => apiRequest(`/api/purchase-orders/${po.id}/receive`, { method: 'POST', body: JSON.stringify({ warehouseId: warehouses[0]?.id }) }), 'Barang PO diterima & masuk stok gudang.')}
                          className="text-emerald-700 font-semibold hover:underline cursor-pointer"
                        >
                          Terima ke Gudang
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // STOCK OPNAME
  if (mode === 'opname') {
    const canApprove = ['SUPER_ADMIN', 'PIMPINAN'].includes(user.roleCode);
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Stok Opname &amp; Penyesuaian Persediaan</h1>
          <p className="text-sm text-slate-600 mt-1">Bandingkan stok sistem dan fisik. Penyesuaian wajib disetujui pimpinan &amp; masuk audit log.</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAction(async () => {
              await apiRequest('/api/stock-opnames', {
                method: 'POST',
                body: JSON.stringify({
                  warehouseId: opnForm.warehouseId,
                  items: [{ itemId: opnForm.itemId, physicalQty: Number(opnForm.physicalQty), reason: opnForm.reason }],
                }),
              });
              setOpnForm((f) => ({ ...f, reason: '' }));
            }, 'Hasil stok opname berhasil disimpan.');
          }}
          className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
        >
          <div className="space-y-1">
            <label className="text-xs text-slate-600">Gudang</label>
            <select value={opnForm.warehouseId} onChange={(e) => setOpnForm({ ...opnForm, warehouseId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-600">Barang</label>
            <select value={opnForm.itemId} onChange={(e) => setOpnForm({ ...opnForm, itemId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-600">Jumlah Fisik</label>
            <input type="number" min="0" value={opnForm.physicalQty} onChange={(e) => setOpnForm({ ...opnForm, physicalQty: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-600">Alasan Selisih</label>
            <input placeholder="Catatan verifikasi" value={opnForm.reason} onChange={(e) => setOpnForm({ ...opnForm, reason: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          </div>
          <button type="submit" disabled={busy} className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
            Catat Opname
          </button>
        </form>

        <div className="space-y-3">
          {stockOpnames.map((op) => (
            <div key={op.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-xs font-mono font-semibold text-slate-900">
                  {op.opnameNumber} · {op.warehouseName} · {formatDate(op.opnameDate)}
                </div>
                <div className="text-xs font-semibold text-amber-700">{op.status.replaceAll('_', ' ')}</div>
              </div>
              {op.items.map((ln, idx) => (
                <div key={idx} className="text-xs text-slate-700">
                  {ln.itemName}: Sistem <strong className="tabular-nums">{ln.systemQty}</strong> / Fisik <strong className="tabular-nums">{ln.physicalQty}</strong> · Selisih:{' '}
                  <strong className={ln.difference !== 0 ? 'text-red-700 tabular-nums' : 'text-emerald-700 tabular-nums'}>
                    {ln.difference > 0 ? `+${ln.difference}` : ln.difference} {ln.unit}
                  </strong>
                  {ln.reason ? ` (${ln.reason})` : ''}
                </div>
              ))}
              {canApprove && op.status !== 'DISETUJUI' && (
                <button
                  type="button"
                  onClick={() => handleAction(() => apiRequest(`/api/stock-opnames/${op.id}/approve`, { method: 'POST' }), 'Penyesuaian stok opname disetujui.')}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 cursor-pointer"
                >
                  Setujui &amp; Sesuaikan Stok Sistem
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ASSETS
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Manajemen Aset &amp; Peralatan</h1>
        <p className="text-sm text-slate-600 mt-1">Pencatatan inventaris tetap pesantren beserta riwayat pemeliharaan.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAction(async () => {
              await apiRequest('/api/assets', {
                method: 'POST',
                body: JSON.stringify({
                  ...assetForm,
                  acquisitionYear: Number(assetForm.acquisitionYear),
                  acquisitionCost: Number(assetForm.acquisitionCost),
                }),
              });
              setAssetForm((f) => ({ ...f, code: '', name: '', serialNumber: '', location: '' }));
            }, 'Aset baru berhasil dicatat.');
          }}
          className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3"
        >
          <div className="text-sm font-semibold text-slate-900">Tambah Aset</div>
          <input required placeholder="Kode Aset (AST-LQBS-004)" value={assetForm.code} onChange={(e) => setAssetForm({ ...assetForm, code: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <input required placeholder="Nama Aset" value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <div className="grid grid-cols-2 gap-2">
            <input placeholder="Merek" value={assetForm.brand} onChange={(e) => setAssetForm({ ...assetForm, brand: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <input placeholder="No. Seri" value={assetForm.serialNumber} onChange={(e) => setAssetForm({ ...assetForm, serialNumber: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" placeholder="Tahun Perolehan" value={assetForm.acquisitionYear} onChange={(e) => setAssetForm({ ...assetForm, acquisitionYear: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
            <input type="number" min="0" placeholder="Harga Perolehan" value={assetForm.acquisitionCost} onChange={(e) => setAssetForm({ ...assetForm, acquisitionCost: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          </div>
          <input required placeholder="Lokasi Ruangan" value={assetForm.location} onChange={(e) => setAssetForm({ ...assetForm, location: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
          <select value={assetForm.unitName} onChange={(e) => setAssetForm({ ...assetForm, unitName: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
            {units.map((u) => <option key={u.id} value={u.name}>{u.name}</option>)}
          </select>
          <button type="submit" disabled={busy} className="w-full py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer">
            Simpan Aset
          </button>
        </form>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-medium">Aset</th>
                  <th className="px-4 py-3 font-medium">Lokasi &amp; Unit</th>
                  <th className="px-4 py-3 font-medium text-right">Nilai</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {assets.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{a.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{a.code} · {a.brand || '-'} · {a.acquisitionYear}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{a.location} · {a.unitName}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(a.acquisitionCost)}</td>
                    <td className="px-4 py-3">{a.status.replaceAll('_', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
