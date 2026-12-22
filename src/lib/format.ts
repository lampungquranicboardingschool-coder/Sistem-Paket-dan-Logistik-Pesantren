import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { PackageStatus, PackagingCondition, WorkflowStage } from '../types.ts';

export const LQBS_LOGO_URL = '/assets/aistudio/WhatsApp_Image_2026-12-21_at_09.19.10_53e92aa4.jpeg';
export const LQBS_CAMPUS_URL = '/src/assets/images/lqbs_campus_hero_1797934147331.jpg';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatDate(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function daysSince(iso: string): number {
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(diff / 86_400_000));
}

export const PACKAGE_STATUS_LABEL: Record<PackageStatus, string> = {
  DITERIMA: 'Diterima Satpam',
  MENUNGGU_VERIFIKASI: 'Menunggu Verifikasi',
  TERVERIFIKASI: 'Terverifikasi',
  DISIMPAN: 'Disimpan',
  MENUNGGU_PENGAMBILAN: 'Menunggu Pengambilan',
  SIAP_DISERAHKAN: 'Siap Dikonfirmasi Santri',
  SUDAH_DIAMBIL: 'Sudah Diambil (Selesai)',
  BERMASALAH: 'Bermasalah',
  DIKEMBALIKAN: 'Dikembalikan Kurir',
  DIBATALKAN: 'Dibatalkan',
};

export function packageStatusTextClass(status: PackageStatus): string {
  if (status === 'SUDAH_DIAMBIL' || status === 'TERVERIFIKASI') return 'text-emerald-700 font-semibold';
  if (status === 'BERMASALAH' || status === 'DIKEMBALIKAN' || status === 'DIBATALKAN') return 'text-red-700 font-semibold';
  if (status === 'SIAP_DISERAHKAN' || status === 'DITERIMA') return 'text-blue-700 font-semibold';
  return 'text-amber-700 font-semibold';
}

export const CONDITION_LABEL: Record<PackagingCondition, string> = {
  BAIK: 'Baik',
  SEDIKIT_RUSAK: 'Sedikit rusak',
  RUSAK: 'Rusak',
  SEGEL_TERBUKA: 'Segel terbuka',
  PERLU_PEMERIKSAAN: 'Perlu pemeriksaan lebih lanjut',
};

export const WORKFLOW_STAGE_ORDER: { key: WorkflowStage; step: number; label: string; desc: string }[] = [
  { key: 'SATPAM_RECEIVED', step: 1, label: 'Gerbang Satpam', desc: 'Paket diterima & dicatat satpam di gerbang' },
  { key: 'LOGISTICS_PICKED_UP', step: 2, label: 'Diambil Logistik', desc: 'Disimpan & siap didistribusikan ke santri' },
  { key: 'LOGISTICS_CONFIRMED', step: 3, label: 'Konfirmasi Petugas', desc: 'Diserahkan kepada santri oleh logistik' },
  { key: 'COMPLETED', step: 4, label: 'Konfirmasi & TTD Santri', desc: 'Selesai dengan ulasan / tanda tangan digital' },
];

export function stageIndex(stage: WorkflowStage): number {
  if (stage === 'SATPAM_RECEIVED') return 0;
  if (stage === 'LOGISTICS_PICKED_UP') return 1;
  if (stage === 'LOGISTICS_CONFIRMED') return 2;
  return 3;
}

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, unknown>[]) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function exportToPdf(
  filename: string,
  title: string,
  subtitle: string,
  columns: string[],
  rows: (string | number)[][]
) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(14);
  doc.setTextColor(30, 58, 138);
  doc.text("LAMPUNG QUR'ANIC BOARDING SCHOOL (LQBS)", 14, 16);
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 14, 23);
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`${subtitle} · Dicetak: ${formatDateTime(new Date().toISOString())}`, 14, 29);

  autoTable(doc, {
    head: [columns],
    body: rows,
    startY: 34,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255 },
  });

  doc.save(`${filename}.pdf`);
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const cleaned = phone.replace(/[^\d]/g, '');
  const normalized = cleaned.startsWith('0') ? `62${cleaned.slice(1)}` : cleaned;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
