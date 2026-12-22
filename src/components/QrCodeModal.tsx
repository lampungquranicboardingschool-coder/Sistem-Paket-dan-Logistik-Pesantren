import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Camera, Printer, Search, X } from 'lucide-react';
import type { PackageRecord } from '../types.ts';
import { formatDateTime, LQBS_LOGO_URL, PACKAGE_STATUS_LABEL } from '../lib/format.ts';

interface QrLabelModalProps {
  pkg: PackageRecord;
  onClose: () => void;
}

export const QrLabelModal: React.FC<QrLabelModalProps> = ({ pkg, onClose }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    QRCode.toDataURL(`LQBS:${pkg.qrToken}`, {
      width: 240,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [pkg.qrToken]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden shadow-lg print-card">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 no-print">
          <h3 className="text-sm font-semibold text-slate-900">Label QR Code Paket</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 text-center space-y-4">
          <div className="flex items-center justify-center gap-3 border-b border-slate-200 pb-4">
            <img
              src={LQBS_LOGO_URL}
              alt="Logo LQBS"
              referrerPolicy="no-referrer"
              className="w-10 h-10 object-contain rounded"
            />
            <div className="text-left">
              <div className="text-xs font-semibold tracking-wide text-blue-800">
                LAMPUNG QUR&apos;ANIC BOARDING SCHOOL
              </div>
              <div className="text-xs text-slate-500">Label Identifikasi Paket Santri</div>
            </div>
          </div>

          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR Code ${pkg.packageNumber}`}
              className="w-44 h-44 mx-auto border border-slate-200 rounded-lg p-2 bg-white"
            />
          ) : (
            <div className="w-44 h-44 mx-auto bg-slate-100 rounded-lg flex items-center justify-center text-xs text-slate-500">
              Menyiapkan QR Code...
            </div>
          )}

          <div className="space-y-1">
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
              {pkg.packageNumber}
            </div>
            <div className="text-sm font-medium text-slate-800">{pkg.recipientName}</div>
            <div className="text-xs text-slate-500">
              {pkg.recipientClass} · {pkg.recipientDormitory} Kamar {pkg.recipientRoom}
            </div>
            <div className="text-xs text-slate-500 pt-1">
              {pkg.courierName} · Resi <span className="font-mono">{pkg.trackingNumber}</span>
            </div>
            <div className="text-xs text-slate-500">
              Diterima: {formatDateTime(pkg.receivedAt)} · {PACKAGE_STATUS_LABEL[pkg.status]}
            </div>
            <div className="text-[11px] text-slate-400 pt-2">
              Token QR aman (tanpa data pribadi santri) · Scan untuk verifikasi &amp; serah terima
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Label
          </button>
        </div>
      </div>
    </div>
  );
};

interface QrScannerModalProps {
  packages: PackageRecord[];
  onSelect: (pkg: PackageRecord) => void;
  onClose: () => void;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({ packages, onSelect, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [query, setQuery] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  useEffect(() => {
    return () => {
      const stream = videoRef.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startCamera = async () => {
    setCameraError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Perangkat ini tidak mendukung akses kamera langsung. Gunakan pencarian nomor paket di bawah.');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setCameraActive(true);
      }

      const detectorCtor = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (el: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
      if (detectorCtor) {
        const detector = new detectorCtor({ formats: ['qr_code'] });
        const interval = window.setInterval(async () => {
          if (!videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0) {
              const raw = codes[0].rawValue.replace(/^LQBS:/i, '').trim();
              const found = packages.find(
                (p) => p.qrToken === raw || p.packageNumber.toLowerCase() === raw.toLowerCase()
              );
              if (found) {
                window.clearInterval(interval);
                stream.getTracks().forEach((t) => t.stop());
                onSelect(found);
              }
            }
          } catch {
            // Keep scanning silently
          }
        }, 700);
      }
    } catch {
      setCameraError('Izin kamera belum tersedia. Anda tetap dapat memasukkan kode QR atau nomor paket secara manual.');
    }
  };

  const trimmed = query.trim().toLowerCase().replace(/^lqbs:/, '');
  const matched = trimmed
    ? packages.filter(
        (p) =>
          p.qrToken.toLowerCase().includes(trimmed) ||
          p.packageNumber.toLowerCase().includes(trimmed) ||
          p.trackingNumber.toLowerCase().includes(trimmed) ||
          p.recipientNis.toLowerCase().includes(trimmed) ||
          p.recipientName.toLowerCase().includes(trimmed)
      )
    : packages.slice(0, 5);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Pindai QR Code &amp; Cari Paket</h3>
          <button type="button" onClick={onClose} className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-center space-y-3">
            {cameraActive ? (
              <video ref={videoRef} className="w-full h-52 object-cover rounded-lg bg-slate-900" muted playsInline />
            ) : (
              <div className="py-5 space-y-2">
                <Camera className="w-8 h-8 mx-auto text-blue-700" />
                <p className="text-xs text-slate-600">
                  Arahkan kamera ke label QR Code pada paket untuk verifikasi cepat.
                </p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
                >
                  Aktifkan Kamera Scanner
                </button>
              </div>
            )}
            {cameraError && <p className="text-xs text-amber-700">{cameraError}</p>}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Atau masukkan Nomor Paket / Token QR / No. Resi / NIS Santri
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Contoh: LQBS-PKG-2026... atau 2026001"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg max-h-56 overflow-y-auto">
            {matched.length === 0 ? (
              <div className="p-4 text-xs text-slate-500 text-center">Tidak ada paket yang cocok dengan kata kunci.</div>
            ) : (
              matched.map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => onSelect(pkg)}
                  className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-semibold text-slate-900">{pkg.packageNumber}</div>
                    <div className="text-xs text-slate-600 truncate">
                      {pkg.recipientName} · {pkg.recipientClass}
                    </div>
                  </div>
                  <div className="text-xs text-blue-700 font-medium whitespace-nowrap shrink-0">
                    Buka Detail
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
