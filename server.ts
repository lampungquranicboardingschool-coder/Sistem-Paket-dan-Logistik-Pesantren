import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';
import {
  checkLoginRateLimit,
  createSession,
  hashPassword,
  requireAuth,
  revokeSession,
  sanitizeUser,
  verifyPassword,
} from './server/auth.ts';
import { getStateSync, initDatabase, mutateState } from './server/db.ts';
import type { AuthUser, DatabaseState, PackageStatus, RoleCode } from './src/types.ts';

type AuthedRequest = Request & { currentUser?: AuthUser; authToken?: string };

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

function uid(): string {
  return crypto.randomUUID();
}

function nowIso(): string {
  return new Date().toISOString();
}

function generatePackageNumber(state: DatabaseState): string {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const prefix = `LQBS-PKG-${ymd}-`;
  const existing = state.packages
    .filter((p) => p.packageNumber.startsWith(prefix))
    .map((p) => Number(p.packageNumber.slice(prefix.length)) || 0);
  const next = (existing.length > 0 ? Math.max(...existing) : 0) + 1;
  return `${prefix}${String(next).padStart(4, '0')}`;
}

function generateDocNumber(prefix: string, existingNumbers: string[]): string {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const fullPrefix = `${prefix}-${ymd}-`;
  const maxSeq = existingNumbers
    .filter((n) => n.startsWith(fullPrefix))
    .reduce((max, n) => Math.max(max, Number(n.slice(fullPrefix.length)) || 0), 0);
  return `${fullPrefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

function addAudit(
  draft: DatabaseState,
  user: AuthUser,
  action: string,
  entity: string,
  description: string,
  entityId?: string
) {
  const entry = {
    id: uid(),
    actorName: user.fullName,
    actorRole: user.roleCode,
    action,
    entity,
    entityId,
    description,
    createdAt: nowIso(),
  };
  draft.auditLogs.unshift(entry);
  if (draft.auditLogs.length > 500) draft.auditLogs.length = 500;
  return entry;
}

function addNotification(
  draft: DatabaseState,
  payload: {
    roleCode?: RoleCode | 'ALL';
    studentId?: string;
    category: 'PAKET' | 'LOGISTIK' | 'SISTEM';
    title: string;
    message: string;
  }
) {
  draft.notifications.unshift({
    id: uid(),
    ...payload,
    isRead: false,
    createdAt: nowIso(),
  });
  if (draft.notifications.length > 200) draft.notifications.length = 200;
}

function sanitizeImageDataUrl(value?: string | null): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (trimmed.length > 3_500_000) return undefined;
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function isSafeRole(user: AuthUser, roles: RoleCode[]): boolean {
  return roles.includes(user.roleCode);
}

function filterBootstrapForUser(state: DatabaseState, user: AuthUser) {
  const isStudentOrParent = user.roleCode === 'SANTRI' || user.roleCode === 'WALI';
  const isUnitHead = user.roleCode === 'KEPALA_UNIT';

  if (isStudentOrParent) {
    const myStudent = state.students.find((s) => s.id === user.studentId) || null;
    const myPackages = state.packages.filter((p) => p.studentId === user.studentId);
    const myPkgIds = new Set(myPackages.map((p) => p.id));
    return {
      user,
      settings: state.settings,
      students: myStudent ? [myStudent] : [],
      units: [],
      classes: [],
      employees: [],
      couriers: state.couriers.filter((c) => c.isActive),
      storageLocations: [],
      packages: myPackages,
      packageHistory: state.packageHistory.filter((h) => myPkgIds.has(h.packageId)),
      packagePickups: state.packagePickups.filter((pk) => myPkgIds.has(pk.packageId)),
      packageComplaints: state.packageComplaints.filter((c) => myPkgIds.has(c.packageId)),
      outboundShipments: [],
      warehouses: [],
      itemCategories: [],
      items: [],
      inventoryBalances: [],
      inventoryTransactions: [],
      supplyRequests: [],
      suppliers: [],
      purchaseOrders: [],
      stockOpnames: [],
      assets: [],
      notifications: state.notifications.filter(
        (n) =>
          n.studentId === user.studentId ||
          n.roleCode === user.roleCode ||
          n.roleCode === 'ALL'
      ),
      users: [],
      auditLogs: [],
    };
  }

  return {
    user,
    settings: state.settings,
    students: state.students,
    units: state.units,
    classes: state.classes,
    employees: state.employees,
    couriers: state.couriers,
    storageLocations: state.storageLocations,
    packages: state.packages,
    packageHistory: state.packageHistory,
    packagePickups: state.packagePickups,
    packageComplaints: state.packageComplaints,
    outboundShipments: state.outboundShipments,
    warehouses: state.warehouses,
    itemCategories: state.itemCategories,
    items: state.items,
    inventoryBalances: state.inventoryBalances,
    inventoryTransactions: state.inventoryTransactions,
    supplyRequests: isUnitHead
      ? state.supplyRequests.filter((r) => r.unitId === user.unitId || r.unitName === user.unitName)
      : state.supplyRequests,
    suppliers: state.suppliers,
    purchaseOrders: state.purchaseOrders,
    stockOpnames: state.stockOpnames,
    assets: state.assets,
    notifications: state.notifications.filter(
      (n) => !n.roleCode || n.roleCode === 'ALL' || n.roleCode === user.roleCode || user.roleCode === 'SUPER_ADMIN'
    ),
    users: user.roleCode === 'SUPER_ADMIN' ? state.users.map(sanitizeUser) : [],
    auditLogs: isSafeRole(user, ['SUPER_ADMIN', 'PIMPINAN']) ? state.auditLogs : [],
  };
}

async function startServer() {
  await initDatabase();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '6mb' }));

  const getUserById = (id: string) => getStateSync().users.find((u) => u.id === id);
  const auth = (roles?: RoleCode[]) => requireAuth(getUserById, roles);

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // ==========================================
  // AUTH ROUTES
  // ==========================================
  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkLoginRateLimit(ip)) {
        res.status(429).json({ error: 'Terlalu banyak percobaan masuk. Coba lagi sebentar.' });
        return;
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const rawIdentifier =
        typeof body.identifier === 'string'
          ? body.identifier
          : typeof body.email === 'string'
          ? body.email
          : typeof body.username === 'string'
          ? body.username
          : '';
      const rawPassword = typeof body.password === 'string' ? body.password : '';

      const parsed = z
        .object({
          identifier: z.string().trim().min(2).max(120),
          password: z.string().min(1).max(120),
        })
        .safeParse({ identifier: rawIdentifier, password: rawPassword });

      if (!parsed.success) {
        res.status(400).json({ error: 'Email/username dan kata sandi wajib diisi.' });
        return;
      }

      const state = await initDatabase();
      const idLower = parsed.data.identifier.toLowerCase();
      const user = state.users.find(
        (u) =>
          (u.email || '').trim().toLowerCase() === idLower ||
          (u.username || '').trim().toLowerCase() === idLower
      );

      if (!user) {
        res.status(401).json({ error: 'Email/username atau kata sandi tidak sesuai.' });
        return;
      }

      if (!user.isActive) {
        res.status(403).json({ error: 'Akun ini sedang dinonaktifkan. Silakan hubungi Super Admin.' });
        return;
      }

      if (!verifyPassword(parsed.data.password, user.passwordHash)) {
        res.status(401).json({ error: 'Email/username atau kata sandi tidak sesuai.' });
        return;
      }

      const token = createSession(user);
      res.json({ token, user: sanitizeUser(user) });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Terjadi gangguan pada server saat memverifikasi akun. Coba lagi sebentar.' });
    }
  });

  app.post('/api/auth/change-password', auth(), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        currentPassword: z.string().min(1).max(120),
        newPassword: z.string().min(6).max(120),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }
    try {
      const userId = req.currentUser!.id;
      await mutateState((draft) => {
        const target = draft.users.find((u) => u.id === userId);
        if (!target) throw new Error('Akun tidak ditemukan.');
        if (!verifyPassword(parsed.data.currentPassword, target.passwordHash)) {
          throw new Error('Kata sandi saat ini tidak sesuai.');
        }
        target.passwordHash = hashPassword(parsed.data.newPassword);
        addAudit(draft, req.currentUser!, 'UBAH_SANDI', 'users', 'Pengguna memperbarui kata sandi akun.', target.id);
      });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengubah kata sandi.' });
    }
  });

  app.post('/api/auth/logout', auth(), (req: AuthedRequest, res: Response) => {
    if (req.authToken) revokeSession(req.authToken);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', auth(), (req: AuthedRequest, res: Response) => {
    res.json({ user: req.currentUser });
  });

  // ==========================================
  // BOOTSTRAP DATA (ROLE-SCOPED)
  // ==========================================
  app.get('/api/bootstrap', auth(), (req: AuthedRequest, res: Response) => {
    const state = getStateSync();
    res.json(filterBootstrapForUser(state, req.currentUser!));
  });

  // ==========================================
  // PACKAGES & 7-STEP WORKFLOW
  // ==========================================
  app.post(
    '/api/packages',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET', 'SATPAM']),
    async (req: AuthedRequest, res: Response) => {
      const schema = z.object({
        trackingNumber: z.string().min(2).max(80),
        courierName: z.string().min(2).max(80),
        deliveryPersonName: z.string().max(80).optional(),
        senderName: z.string().min(2).max(120),
        studentId: z.string().min(1),
        packageType: z.string().min(2).max(80),
        size: z.enum(['Kecil', 'Sedang', 'Besar', 'Sangat Besar']),
        weightKg: z.number().nonnegative().max(200).optional(),
        itemCount: z.number().int().min(1).max(100).default(1),
        packagingCondition: z.enum(['BAIK', 'SEDIKIT_RUSAK', 'RUSAK', 'SEGEL_TERBUKA', 'PERLU_PEMERIKSAAN']),
        photoUrl: z.string().optional(),
        storageLocationId: z.string().optional(),
        notes: z.string().max(500).optional(),
      });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data penerimaan paket belum lengkap atau tidak valid.' });
        return;
      }

      const d = parsed.data;
      if (d.packagingCondition !== 'BAIK' && (!d.notes || d.notes.trim().length < 5)) {
        res.status(400).json({ error: 'Paket dengan kondisi tidak baik wajib menyertakan catatan pemeriksaan.' });
        return;
      }

      const user = req.currentUser!;
      let createdPackage;
      let auditEntry;

      try {
        await mutateState((draft) => {
          const student = draft.students.find((s) => s.id === d.studentId);
          if (!student) throw new Error('Data santri penerima tidak ditemukan.');

          const defaultLoc =
            draft.storageLocations.find((l) => l.id === d.storageLocationId) ||
            draft.storageLocations.find((l) => l.code === 'POS-GERBANG') ||
            draft.storageLocations[0];

          const now = nowIso();
          const pkgId = uid();
          const pkgNum = generatePackageNumber(draft);
          const isDamaged = d.packagingCondition !== 'BAIK';
          const initialStatus: PackageStatus = isDamaged ? 'BERMASALAH' : 'DITERIMA';

          createdPackage = {
            id: pkgId,
            packageNumber: pkgNum,
            qrToken: crypto.randomBytes(12).toString('hex'),
            trackingNumber: d.trackingNumber.trim(),
            courierName: d.courierName.trim(),
            deliveryPersonName: d.deliveryPersonName?.trim(),
            senderName: d.senderName.trim(),
            studentId: student.id,
            recipientName: student.fullName,
            recipientNis: student.nis,
            recipientClass: student.className,
            recipientDormitory: student.dormitory,
            recipientRoom: student.roomNumber,
            packageType: d.packageType,
            size: d.size,
            weightKg: d.weightKg,
            itemCount: d.itemCount,
            packagingCondition: d.packagingCondition,
            photoUrl: sanitizeImageDataUrl(d.photoUrl),
            storageLocationId: defaultLoc?.id,
            storageLocationName: defaultLoc?.name || 'Pos Gerbang',
            status: initialStatus,
            workflowStage: 'SATPAM_RECEIVED' as const,
            securityOfficerName: user.fullName,
            receivedAt: now,
            notes: d.notes?.trim(),
            isEscalated: isDamaged,
            createdAt: now,
            updatedAt: now,
          };

          draft.packages.unshift(createdPackage);
          draft.packageHistory.unshift({
            id: uid(),
            packageId: pkgId,
            previousStatus: null,
            newStatus: initialStatus,
            actorName: user.fullName,
            actorRole: user.roleCode,
            notes: `Paket diterima di gerbang dari ${d.courierName}. ${d.notes?.trim() || ''}`.trim(),
            changedAt: now,
          });

          if (isDamaged) {
            draft.packageComplaints.unshift({
              id: uid(),
              packageId: pkgId,
              packageNumber: pkgNum,
              reporterName: user.fullName,
              reporterRole: user.roleCode,
              issueType: d.packagingCondition === 'SEGEL_TERBUKA' ? 'SEGEL_TERBUKA' : 'RUSAK',
              description: d.notes?.trim() || 'Kondisi kemasan perlu pemeriksaan lanjut.',
              status: 'TERBUKA',
              createdAt: now,
            });
          }

          addNotification(draft, {
            roleCode: 'PETUGAS_LOGISTIK',
            category: 'PAKET',
            title: isDamaged ? 'Paket Bermasalah di Pos Satpam' : 'Paket Baru di Gerbang Satpam',
            message: `Paket ${pkgNum} untuk ${student.fullName} (${student.className}) siap dijemput di Pos Gerbang.`,
          });
          addNotification(draft, {
            roleCode: 'SANTRI',
            studentId: student.id,
            category: 'PAKET',
            title: 'Paket Tiba di Gerbang Pesantren',
            message: `Paket ${pkgNum} dari ${d.senderName} telah dicatat oleh satpam dan sedang menunggu pengambilan logistik.`,
          });

          auditEntry = addAudit(
            draft,
            user,
            'TERIMA_PAKET',
            'packages',
            `Mencatat paket masuk ${pkgNum} untuk ${student.fullName} (${d.courierName}).`,
            pkgId
          );
        }, auditEntry);

        res.status(201).json({ package: createdPackage });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyimpan paket.' });
      }
    }
  );

  // Step 3: Petugas Logistik mengambil dari pos satpam & menyimpan ke rak
  app.post(
    '/api/packages/:id/logistics-pickup',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          storageLocationId: z.string().min(1),
          notes: z.string().max(400).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Pilih lokasi penyimpanan rak paket.' });
        return;
      }

      const user = req.currentUser!;
      let updated;
      try {
        await mutateState((draft) => {
          const pkg = draft.packages.find((p) => p.id === req.params.id);
          if (!pkg) throw new Error('Paket tidak ditemukan.');
          if (pkg.status === 'SUDAH_DIAMBIL') throw new Error('Paket sudah selesai diambil.');

          const loc = draft.storageLocations.find((l) => l.id === parsed.data.storageLocationId);
          if (!loc) throw new Error('Lokasi rak penyimpanan tidak ditemukan.');

          const now = nowIso();
          const prev = pkg.status;
          pkg.storageLocationId = loc.id;
          pkg.storageLocationName = loc.name;
          pkg.logisticsOfficerName = user.fullName;
          pkg.pickedByLogisticsAt = now;
          pkg.status = 'MENUNGGU_PENGAMBILAN';
          pkg.workflowStage = 'LOGISTICS_PICKED_UP';
          pkg.updatedAt = now;
          updated = { ...pkg };

          draft.packageHistory.unshift({
            id: uid(),
            packageId: pkg.id,
            previousStatus: prev,
            newStatus: 'MENUNGGU_PENGAMBILAN',
            actorName: user.fullName,
            actorRole: user.roleCode,
            notes: `Diambil dari pos satpam & ditempatkan di ${loc.name}. ${parsed.data.notes?.trim() || ''}`.trim(),
            changedAt: now,
          });

          addNotification(draft, {
            roleCode: 'SANTRI',
            studentId: pkg.studentId,
            category: 'PAKET',
            title: 'Paket Siap Diambil',
            message: `Paket ${pkg.packageNumber} sudah berada di ${loc.name}. Silakan menuju ruang logistik untuk pengambilan.`,
          });

          addAudit(draft, user, 'AMBIL_LOGISTIK', 'packages', `Mengambil paket ${pkg.packageNumber} dari satpam ke ${loc.name}.`, pkg.id);
        });
        res.json({ package: updated });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memperbarui status paket.' });
      }
    }
  );

  // Step 4: Petugas Logistik mengonfirmasi serah terima kepada santri
  app.post(
    '/api/packages/:id/logistics-confirm',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          notes: z.string().max(400).optional(),
        })
        .safeParse(req.body);

      const user = req.currentUser!;
      let updated;
      try {
        await mutateState((draft) => {
          const pkg = draft.packages.find((p) => p.id === req.params.id);
          if (!pkg) throw new Error('Paket tidak ditemukan.');
          if (pkg.status === 'SUDAH_DIAMBIL') throw new Error('Paket ini sudah pernah dikonfirmasi selesai.');

          const now = nowIso();
          const prev = pkg.status;
          pkg.logisticsOfficerName = user.fullName;
          pkg.handedToStudentAt = now;
          pkg.status = 'SIAP_DISERAHKAN';
          pkg.workflowStage = 'LOGISTICS_CONFIRMED';
          pkg.updatedAt = now;
          updated = { ...pkg };

          draft.packageHistory.unshift({
            id: uid(),
            packageId: pkg.id,
            previousStatus: prev,
            newStatus: 'SIAP_DISERAHKAN',
            actorName: user.fullName,
            actorRole: user.roleCode,
            notes: `Petugas logistik mengonfirmasi penyerahan kepada ${pkg.recipientName}. ${parsed.success && parsed.data.notes ? parsed.data.notes.trim() : ''}`.trim(),
            changedAt: now,
          });

          addNotification(draft, {
            roleCode: 'SANTRI',
            studentId: pkg.studentId,
            category: 'PAKET',
            title: 'Mohon Konfirmasi Penerimaan Paket',
            message: `Petugas telah menyerahkan paket ${pkg.packageNumber}. Silakan lakukan konfirmasi akhir dan tanda tangan digital di aplikasi.`,
          });

          addAudit(draft, user, 'KONFIRMASI_LOGISTIK', 'packages', `Konfirmasi penyerahan paket ${pkg.packageNumber} ke ${pkg.recipientName}.`, pkg.id);
        });
        res.json({ package: updated });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengonfirmasi penyerahan.' });
      }
    }
  );

  // Steps 5, 6, 7: Santri konfirmasi akhir + ulasan + tanda tangan digital -> SELESAI
  app.post(
    '/api/packages/:id/student-confirm',
    auth(['SANTRI', 'ADMIN_PAKET', 'SUPER_ADMIN', 'PETUGAS_LOGISTIK']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          rating: z.number().int().min(1).max(5).default(5),
          review: z.string().max(400).optional(),
          signatureDataUrl: z.string().optional(),
          isRepresentative: z.boolean().optional(),
          pickedUpBy: z.string().max(120).optional(),
          authorizationNote: z.string().max(300).optional(),
        })
        .safeParse(req.body);

      if (!parsed.success) {
        res.status(400).json({ error: 'Data konfirmasi tidak valid.' });
        return;
      }

      const d = parsed.data;
      const user = req.currentUser!;
      let updated;
      try {
        await mutateState((draft) => {
          const pkg = draft.packages.find((p) => p.id === req.params.id);
          if (!pkg) throw new Error('Paket tidak ditemukan.');
          if (user.roleCode === 'SANTRI' && pkg.studentId !== user.studentId) {
            throw new Error('Anda hanya dapat mengonfirmasi paket milik sendiri.');
          }
          if (pkg.status === 'SUDAH_DIAMBIL') {
            throw new Error('Paket ini sudah pernah diambil dan dikonfirmasi selesai.');
          }
          if (d.isRepresentative && (!d.pickedUpBy || !d.authorizationNote)) {
            throw new Error('Pengambilan oleh perwakilan wajib mencantumkan nama pengambil dan otorisasi.');
          }

          const now = nowIso();
          const prev = pkg.status;
          const sig = sanitizeImageDataUrl(d.signatureDataUrl);

          pkg.status = 'SUDAH_DIAMBIL';
          pkg.workflowStage = 'COMPLETED';
          pkg.studentConfirmedAt = now;
          pkg.handedToStudentAt = pkg.handedToStudentAt || now;
          pkg.studentRating = d.rating;
          pkg.studentReview = d.review?.trim();
          pkg.signatureDataUrl = sig;
          pkg.isEscalated = false;
          pkg.updatedAt = now;
          updated = { ...pkg };

          draft.packagePickups = draft.packagePickups.filter((pk) => pk.packageId !== pkg.id);
          draft.packagePickups.unshift({
            id: uid(),
            packageId: pkg.id,
            recipientName: pkg.recipientName,
            recipientNis: pkg.recipientNis,
            handoverOfficer: pkg.logisticsOfficerName || user.fullName,
            pickedUpBy: d.isRepresentative && d.pickedUpBy ? d.pickedUpBy.trim() : pkg.recipientName,
            isRepresentative: Boolean(d.isRepresentative),
            authorizationNote: d.authorizationNote?.trim(),
            signatureDataUrl: sig,
            notes: d.review?.trim() || 'Konfirmasi akhir selesai.',
            pickedUpAt: now,
          });

          draft.packageHistory.unshift({
            id: uid(),
            packageId: pkg.id,
            previousStatus: prev,
            newStatus: 'SUDAH_DIAMBIL',
            actorName: user.fullName,
            actorRole: user.roleCode,
            notes: `Paket dikonfirmasi diterima dengan baik (ulasan ${d.rating}/5${sig ? ', bertanda tangan digital' : ''}).`,
            changedAt: now,
          });

          addNotification(draft, {
            roleCode: 'WALI',
            studentId: pkg.studentId,
            category: 'PAKET',
            title: 'Paket Sudah Diterima Ananda',
            message: `Paket ${pkg.packageNumber} telah dikonfirmasi diterima dengan baik oleh ${pkg.recipientName}.`,
          });
          addNotification(draft, {
            roleCode: 'ADMIN_PAKET',
            category: 'PAKET',
            title: 'Paket Selesai Diambil',
            message: `${pkg.packageNumber} (${pkg.recipientName}) telah selesai dikonfirmasi.`,
          });

          addAudit(draft, user, 'SELESAI_PAKET', 'packages', `Konfirmasi akhir selesai untuk paket ${pkg.packageNumber}.`, pkg.id);
        });
        res.json({ package: updated });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menyelesaikan konfirmasi paket.' });
      }
    }
  );

  app.post(
    '/api/packages/:id/status',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK', 'SATPAM']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          status: z.enum([
            'DITERIMA',
            'MENUNGGU_VERIFIKASI',
            'TERVERIFIKASI',
            'DISIMPAN',
            'MENUNGGU_PENGAMBILAN',
            'SIAP_DISERAHKAN',
            'BERMASALAH',
            'DIKEMBALIKAN',
            'DIBATALKAN',
          ]),
          notes: z.string().max(400).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Status paket tidak valid.' });
        return;
      }

      const user = req.currentUser!;
      try {
        await mutateState((draft) => {
          const pkg = draft.packages.find((p) => p.id === req.params.id);
          if (!pkg) throw new Error('Paket tidak ditemukan.');
          if (pkg.status === 'SUDAH_DIAMBIL') throw new Error('Paket yang sudah diambil tidak dapat diubah statusnya.');

          const prev = pkg.status;
          pkg.status = parsed.data.status;
          pkg.isEscalated = parsed.data.status === 'BERMASALAH';
          pkg.updatedAt = nowIso();

          draft.packageHistory.unshift({
            id: uid(),
            packageId: pkg.id,
            previousStatus: prev,
            newStatus: parsed.data.status,
            actorName: user.fullName,
            actorRole: user.roleCode,
            notes: parsed.data.notes?.trim() || `Status diubah ke ${parsed.data.status}.`,
            changedAt: pkg.updatedAt,
          });
          addAudit(draft, user, 'UBAH_STATUS_PAKET', 'packages', `Status ${pkg.packageNumber}: ${prev} → ${parsed.data.status}.`, pkg.id);
        });
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengubah status.' });
      }
    }
  );

  app.post(
    '/api/packages/:id/remind',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK']),
    async (req: AuthedRequest, res: Response) => {
      const user = req.currentUser!;
      await mutateState((draft) => {
        const pkg = draft.packages.find((p) => p.id === req.params.id);
        if (!pkg) return;
        addNotification(draft, {
          roleCode: 'SANTRI',
          studentId: pkg.studentId,
          category: 'PAKET',
          title: 'Pengingat Pengambilan Paket',
          message: `Paket ${pkg.packageNumber} menunggu diambil di ${pkg.storageLocationName || 'Ruang Logistik'}.`,
        });
        addAudit(draft, user, 'KIRIM_PENGINGAT', 'packages', `Mengirim pengingat untuk paket ${pkg.packageNumber}.`, pkg.id);
      });
      res.json({ ok: true });
    }
  );

  // Complaints
  app.post('/api/complaints', auth(), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        packageId: z.string().min(1),
        issueType: z.enum(['RUSAK', 'SALAH_PENERIMA', 'TIDAK_DITEMUKAN', 'SEGEL_TERBUKA', 'LAINNYA']),
        description: z.string().min(5).max(500),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Lengkapi jenis kendala dan deskripsi minimal 5 karakter.' });
      return;
    }

    const user = req.currentUser!;
    try {
      await mutateState((draft) => {
        const pkg = draft.packages.find((p) => p.id === parsed.data.packageId);
        if (!pkg) throw new Error('Paket tidak ditemukan.');
        if ((user.roleCode === 'SANTRI' || user.roleCode === 'WALI') && pkg.studentId !== user.studentId) {
          throw new Error('Tidak diizinkan melaporkan paket santri lain.');
        }
        const now = nowIso();
        draft.packageComplaints.unshift({
          id: uid(),
          packageId: pkg.id,
          packageNumber: pkg.packageNumber,
          reporterName: user.fullName,
          reporterRole: user.roleCode,
          issueType: parsed.data.issueType,
          description: parsed.data.description.trim(),
          status: 'TERBUKA',
          createdAt: now,
        });
        pkg.status = 'BERMASALAH';
        pkg.isEscalated = true;
        pkg.updatedAt = now;
        draft.packageHistory.unshift({
          id: uid(),
          packageId: pkg.id,
          previousStatus: pkg.status,
          newStatus: 'BERMASALAH',
          actorName: user.fullName,
          actorRole: user.roleCode,
          notes: `Laporan kendala: ${parsed.data.description.trim()}`,
          changedAt: now,
        });
        addNotification(draft, {
          roleCode: 'ADMIN_PAKET',
          category: 'PAKET',
          title: 'Laporan Paket Bermasalah',
          message: `${user.fullName} melaporkan kendala pada paket ${pkg.packageNumber}.`,
        });
        addAudit(draft, user, 'LAPOR_KENDALA', 'package_complaints', `Laporan kendala untuk ${pkg.packageNumber}.`, pkg.id);
      });
      res.status(201).json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mengirim laporan.' });
    }
  });

  app.patch(
    '/api/complaints/:id',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK', 'PIMPINAN']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          status: z.enum(['TERBUKA', 'DIPROSES', 'ESKALASI', 'SELESAI']),
          resolutionNotes: z.string().max(400).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data pembaruan tidak valid.' });
        return;
      }
      const user = req.currentUser!;
      await mutateState((draft) => {
        const comp = draft.packageComplaints.find((c) => c.id === req.params.id);
        if (!comp) return;
        comp.status = parsed.data.status;
        if (parsed.data.resolutionNotes) comp.resolutionNotes = parsed.data.resolutionNotes.trim();
        if (parsed.data.status === 'SELESAI') {
          comp.resolvedBy = user.fullName;
          comp.resolvedAt = nowIso();
          const pkg = draft.packages.find((p) => p.id === comp.packageId);
          if (pkg && pkg.status === 'BERMASALAH') {
            pkg.status = 'MENUNGGU_PENGAMBILAN';
            pkg.isEscalated = false;
            pkg.updatedAt = nowIso();
          }
        }
        addAudit(draft, user, 'UPDATE_KENDALA', 'package_complaints', `Status kendala ${comp.packageNumber} → ${comp.status}.`, comp.id);
      });
      res.json({ ok: true });
    }
  );

  // Outbound Shipments
  app.post(
    '/api/outbound',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          senderName: z.string().min(2).max(120),
          recipientName: z.string().min(2).max(120),
          address: z.string().min(5).max(300),
          recipientPhone: z.string().min(6).max(30),
          courierName: z.string().min(2).max(80),
          trackingNumber: z.string().max(80).default('-'),
          shipmentType: z.string().min(2).max(80),
          shippingCost: z.number().nonnegative().default(0),
          notes: z.string().max(400).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data pengiriman keluar belum lengkap.' });
        return;
      }
      const user = req.currentUser!;
      await mutateState((draft) => {
        const shipmentNumber = generateDocNumber(
          'LQBS-OUT',
          draft.outboundShipments.map((o) => o.shipmentNumber)
        );
        draft.outboundShipments.unshift({
          id: uid(),
          shipmentNumber,
          ...parsed.data,
          processedBy: user.fullName,
          status: 'SIAP_DIKIRIM',
          shippedAt: nowIso(),
        });
        addAudit(draft, user, 'KIRIM_KELUAR', 'outbound_shipments', `Membuat pengiriman keluar ${shipmentNumber}.`);
      });
      res.status(201).json({ ok: true });
    }
  );

  app.patch(
    '/api/outbound/:id',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          status: z.enum(['DRAFT', 'SIAP_DIKIRIM', 'DISERAHKAN_EKSPEDISI', 'DALAM_PENGIRIMAN', 'TERKIRIM', 'GAGAL', 'DIBATALKAN']),
          trackingNumber: z.string().max(80).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data status pengiriman tidak valid.' });
        return;
      }
      await mutateState((draft) => {
        const row = draft.outboundShipments.find((o) => o.id === req.params.id);
        if (!row) return;
        row.status = parsed.data.status;
        if (parsed.data.trackingNumber) row.trackingNumber = parsed.data.trackingNumber.trim();
      });
      res.json({ ok: true });
    }
  );

  // ==========================================
  // MASTER DATA (STUDENTS, EMPLOYEES, COURIERS, LOCATIONS, WAREHOUSES)
  // ==========================================
  app.post(
    '/api/students',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          nis: z.string().min(3).max(40),
          nisn: z.string().max(40).optional(),
          fullName: z.string().min(2).max(120),
          gender: z.enum(['L', 'P']),
          educationUnit: z.enum(['SMP IT', 'SMK IT']),
          className: z.string().min(2).max(80),
          dormitory: z.string().min(2).max(80),
          roomNumber: z.string().min(1).max(20),
          parentName: z.string().min(2).max(120),
          parentPhone: z.string().min(6).max(30),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data santri belum lengkap.' });
        return;
      }
      try {
        await mutateState((draft) => {
          if (draft.students.some((s) => s.nis === parsed.data.nis.trim())) {
            throw new Error(`NIS ${parsed.data.nis} sudah terdaftar.`);
          }
          draft.students.unshift({
            id: uid(),
            ...parsed.data,
            nis: parsed.data.nis.trim(),
            fullName: parsed.data.fullName.trim(),
            isActive: true,
            createdAt: nowIso(),
          });
          addAudit(draft, req.currentUser!, 'TAMBAH_SANTRI', 'students', `Menambahkan santri ${parsed.data.fullName} (NIS ${parsed.data.nis}).`);
        });
        res.status(201).json({ ok: true });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menambah santri.' });
      }
    }
  );

  app.patch(
    '/api/students/:id',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          fullName: z.string().min(2).max(120).optional(),
          className: z.string().min(2).max(80).optional(),
          dormitory: z.string().min(2).max(80).optional(),
          roomNumber: z.string().min(1).max(20).optional(),
          parentName: z.string().min(2).max(120).optional(),
          parentPhone: z.string().min(6).max(30).optional(),
          isActive: z.boolean().optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Data perubahan tidak valid.' });
        return;
      }
      await mutateState((draft) => {
        const st = draft.students.find((s) => s.id === req.params.id);
        if (!st) return;
        Object.assign(st, parsed.data);
      });
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/students/import',
    auth(['SUPER_ADMIN', 'ADMIN_PAKET']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          rows: z.array(
            z.object({
              nis: z.string().min(1),
              fullName: z.string().min(1),
              gender: z.enum(['L', 'P']).default('L'),
              educationUnit: z.enum(['SMP IT', 'SMK IT']).default('SMP IT'),
              className: z.string().default('VII-A SMP IT'),
              dormitory: z.string().default('Asrama Putra Al-Fatih'),
              roomNumber: z.string().default('101'),
              parentName: z.string().default('-'),
              parentPhone: z.string().default('-'),
            })
          ).max(500),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Format file impor santri tidak sesuai.' });
        return;
      }
      let imported = 0;
      await mutateState((draft) => {
        for (const r of parsed.data.rows) {
          const nis = r.nis.trim();
          if (!nis || draft.students.some((s) => s.nis === nis)) continue;
          draft.students.unshift({
            id: uid(),
            nis,
            fullName: r.fullName.trim(),
            gender: r.gender,
            educationUnit: r.educationUnit,
            className: r.className,
            dormitory: r.dormitory,
            roomNumber: r.roomNumber,
            parentName: r.parentName,
            parentPhone: r.parentPhone,
            isActive: true,
            createdAt: nowIso(),
          });
          imported += 1;
        }
        addAudit(draft, req.currentUser!, 'IMPOR_SANTRI', 'students', `Impor ${imported} data santri baru.`);
      });
      res.json({ imported });
    }
  );

  app.post('/api/employees', auth(['SUPER_ADMIN']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        nip: z.string().min(2).max(40),
        fullName: z.string().min(2).max(120),
        position: z.string().min(2).max(100),
        unitName: z.string().min(2).max(80),
        phone: z.string().min(5).max(30),
        email: z.string().email(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data pegawai belum lengkap.' });
      return;
    }
    await mutateState((draft) => {
      draft.employees.unshift({ id: uid(), ...parsed.data, isActive: true });
    });
    res.status(201).json({ ok: true });
  });

  app.post('/api/couriers', auth(['SUPER_ADMIN', 'ADMIN_PAKET']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        code: z.string().min(2).max(20),
        name: z.string().min(2).max(80),
        phone: z.string().max(30).default('-'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data ekspedisi tidak valid.' });
      return;
    }
    await mutateState((draft) => {
      draft.couriers.push({ id: uid(), code: parsed.data.code.toUpperCase(), name: parsed.data.name.trim(), phone: parsed.data.phone, isActive: true });
    });
    res.status(201).json({ ok: true });
  });

  app.post('/api/storage-locations', auth(['SUPER_ADMIN', 'ADMIN_PAKET', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        code: z.string().min(2).max(30),
        name: z.string().min(2).max(80),
        zone: z.string().min(2).max(80),
        capacity: z.number().int().min(1).default(50),
        description: z.string().max(200).default(''),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data lokasi rak tidak valid.' });
      return;
    }
    await mutateState((draft) => {
      draft.storageLocations.push({ id: uid(), ...parsed.data, isActive: true });
    });
    res.status(201).json({ ok: true });
  });

  app.post('/api/warehouses', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        code: z.string().min(2).max(30),
        name: z.string().min(2).max(100),
        location: z.string().min(2).max(120),
        managerName: z.string().min(2).max(100),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data gudang belum lengkap.' });
      return;
    }
    await mutateState((draft) => {
      draft.warehouses.push({ id: uid(), ...parsed.data, isActive: true });
      addAudit(draft, req.currentUser!, 'TAMBAH_GUDANG', 'warehouses', `Menambahkan gudang ${parsed.data.name}.`);
    });
    res.status(201).json({ ok: true });
  });

  // ==========================================
  // INVENTORY, TRANSACTIONS & TRANSFERS
  // ==========================================
  app.post('/api/items', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        code: z.string().min(2).max(40),
        name: z.string().min(2).max(120),
        categoryName: z.string().min(2).max(80),
        unit: z.string().min(1).max(30),
        brand: z.string().max(80).optional(),
        description: z.string().max(300).optional(),
        minimumStock: z.number().nonnegative().default(0),
        unitPrice: z.number().nonnegative().default(0),
        expiryDate: z.string().optional(),
        warehouseId: z.string().optional(),
        initialQty: z.number().nonnegative().default(0),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data barang belum lengkap.' });
      return;
    }
    const d = parsed.data;
    try {
      await mutateState((draft) => {
        if (draft.items.some((i) => i.code.toLowerCase() === d.code.trim().toLowerCase())) {
          throw new Error(`Kode barang ${d.code} sudah ada.`);
        }
        const itemId = uid();
        draft.items.unshift({
          id: itemId,
          code: d.code.trim().toUpperCase(),
          name: d.name.trim(),
          categoryName: d.categoryName,
          unit: d.unit.trim(),
          brand: d.brand?.trim(),
          description: d.description?.trim(),
          minimumStock: d.minimumStock,
          unitPrice: d.unitPrice,
          condition: 'BAIK',
          procurementDate: nowIso().slice(0, 10),
          expiryDate: d.expiryDate || undefined,
          isActive: true,
        });
        if (d.warehouseId && d.initialQty > 0) {
          draft.inventoryBalances.push({
            id: uid(),
            warehouseId: d.warehouseId,
            itemId,
            quantity: d.initialQty,
            updatedAt: nowIso(),
          });
          draft.inventoryTransactions.unshift({
            id: uid(),
            transactionNumber: generateDocNumber('TRX-IN', draft.inventoryTransactions.map((t) => t.transactionNumber)),
            type: 'IN',
            targetWarehouseId: d.warehouseId,
            itemId,
            itemName: d.name.trim(),
            quantity: d.initialQty,
            unitPrice: d.unitPrice,
            officerName: req.currentUser!.fullName,
            condition: 'BAIK',
            notes: 'Saldo awal barang baru',
            transactionDate: nowIso(),
          });
        }
        addAudit(draft, req.currentUser!, 'TAMBAH_BARANG', 'items', `Menambahkan barang ${d.name} (${d.code}).`, itemId);
      });
      res.status(201).json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal menambah barang.' });
    }
  });

  app.post('/api/items/import', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        rows: z.array(
          z.object({
            code: z.string().min(1),
            name: z.string().min(1),
            categoryName: z.string().default('Barang habis pakai'),
            unit: z.string().default('Pcs'),
            minimumStock: z.number().nonnegative().default(5),
            unitPrice: z.number().nonnegative().default(0),
          })
        ).max(500),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Format data impor barang tidak sesuai.' });
      return;
    }
    let imported = 0;
    await mutateState((draft) => {
      for (const r of parsed.data.rows) {
        const code = r.code.trim().toUpperCase();
        if (!code || draft.items.some((i) => i.code === code)) continue;
        draft.items.unshift({
          id: uid(),
          code,
          name: r.name.trim(),
          categoryName: r.categoryName,
          unit: r.unit,
          minimumStock: r.minimumStock,
          unitPrice: r.unitPrice,
          condition: 'BAIK',
          isActive: true,
        });
        imported += 1;
      }
    });
    res.json({ imported });
  });

  app.post('/api/inventory/in', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        warehouseId: z.string().min(1),
        itemId: z.string().min(1),
        quantity: z.number().positive(),
        unitPrice: z.number().nonnegative().optional(),
        supplierName: z.string().max(120).optional(),
        referenceNumber: z.string().max(80).optional(),
        condition: z.string().max(40).default('BAIK'),
        notes: z.string().max(300).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data barang masuk tidak valid.' });
      return;
    }
    const d = parsed.data;
    try {
      await mutateState((draft) => {
        const item = draft.items.find((i) => i.id === d.itemId);
        if (!item) throw new Error('Barang tidak ditemukan.');
        const wh = draft.warehouses.find((w) => w.id === d.warehouseId);
        if (!wh) throw new Error('Gudang tujuan tidak ditemukan.');

        let bal = draft.inventoryBalances.find((b) => b.warehouseId === d.warehouseId && b.itemId === d.itemId);
        if (!bal) {
          bal = { id: uid(), warehouseId: d.warehouseId, itemId: d.itemId, quantity: 0, updatedAt: nowIso() };
          draft.inventoryBalances.push(bal);
        }
        bal.quantity += d.quantity;
        bal.updatedAt = nowIso();

        const trxNum = generateDocNumber('TRX-IN', draft.inventoryTransactions.map((t) => t.transactionNumber));
        draft.inventoryTransactions.unshift({
          id: uid(),
          transactionNumber: trxNum,
          type: 'IN',
          targetWarehouseId: d.warehouseId,
          itemId: item.id,
          itemName: item.name,
          quantity: d.quantity,
          unitPrice: d.unitPrice ?? item.unitPrice,
          supplierName: d.supplierName?.trim(),
          referenceNumber: d.referenceNumber?.trim(),
          officerName: req.currentUser!.fullName,
          condition: d.condition,
          notes: d.notes?.trim(),
          transactionDate: nowIso(),
        });

        addAudit(draft, req.currentUser!, 'BARANG_MASUK', 'inventory_transactions', `${trxNum}: +${d.quantity} ${item.unit} ${item.name} ke ${wh.name}.`);
      });
      res.status(201).json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mencatat barang masuk.' });
    }
  });

  app.post('/api/inventory/out', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        warehouseId: z.string().min(1),
        itemId: z.string().min(1),
        quantity: z.number().positive(),
        unitName: z.string().min(2).max(80),
        requesterName: z.string().min(2).max(120),
        referenceNumber: z.string().max(80).optional(),
        notes: z.string().max(300).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data barang keluar tidak valid.' });
      return;
    }
    const d = parsed.data;
    try {
      await mutateState((draft) => {
        const item = draft.items.find((i) => i.id === d.itemId);
        if (!item) throw new Error('Barang tidak ditemukan.');
        const wh = draft.warehouses.find((w) => w.id === d.warehouseId);
        if (!wh) throw new Error('Gudang asal tidak ditemukan.');

        const bal = draft.inventoryBalances.find((b) => b.warehouseId === d.warehouseId && b.itemId === d.itemId);
        const currentQty = bal ? bal.quantity : 0;
        if (currentQty < d.quantity) {
          throw new Error(`Stok tidak mencukupi di ${wh.name}. Tersedia ${currentQty} ${item.unit}.`);
        }
        bal!.quantity -= d.quantity;
        bal!.updatedAt = nowIso();

        const trxNum = generateDocNumber('TRX-OUT', draft.inventoryTransactions.map((t) => t.transactionNumber));
        draft.inventoryTransactions.unshift({
          id: uid(),
          transactionNumber: trxNum,
          type: 'OUT',
          sourceWarehouseId: d.warehouseId,
          itemId: item.id,
          itemName: item.name,
          quantity: d.quantity,
          unitPrice: item.unitPrice,
          unitName: d.unitName,
          requesterName: d.requesterName,
          referenceNumber: d.referenceNumber?.trim(),
          officerName: req.currentUser!.fullName,
          notes: d.notes?.trim(),
          transactionDate: nowIso(),
        });

        const totalAfter = draft.inventoryBalances
          .filter((b) => b.itemId === item.id)
          .reduce((sum, b) => sum + b.quantity, 0);
        if (totalAfter <= item.minimumStock) {
          addNotification(draft, {
            roleCode: 'PETUGAS_LOGISTIK',
            category: 'LOGISTIK',
            title: 'Peringatan Stok Minimum',
            message: `${item.name} tersisa ${totalAfter} ${item.unit} (batas minimum ${item.minimumStock}).`,
          });
        }

        addAudit(draft, req.currentUser!, 'BARANG_KELUAR', 'inventory_transactions', `${trxNum}: -${d.quantity} ${item.unit} ${item.name} untuk Unit ${d.unitName}.`);
      });
      res.status(201).json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mencatat barang keluar.' });
    }
  });

  app.post('/api/inventory/transfer', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        sourceWarehouseId: z.string().min(1),
        targetWarehouseId: z.string().min(1),
        itemId: z.string().min(1),
        quantity: z.number().positive(),
        notes: z.string().max(300).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data transfer antargudang tidak valid.' });
      return;
    }
    const d = parsed.data;
    if (d.sourceWarehouseId === d.targetWarehouseId) {
      res.status(400).json({ error: 'Gudang asal dan tujuan harus berbeda.' });
      return;
    }
    try {
      await mutateState((draft) => {
        const item = draft.items.find((i) => i.id === d.itemId);
        if (!item) throw new Error('Barang tidak ditemukan.');
        const src = draft.warehouses.find((w) => w.id === d.sourceWarehouseId);
        const dst = draft.warehouses.find((w) => w.id === d.targetWarehouseId);
        if (!src || !dst) throw new Error('Gudang tidak valid.');

        const srcBal = draft.inventoryBalances.find((b) => b.warehouseId === d.sourceWarehouseId && b.itemId === d.itemId);
        if (!srcBal || srcBal.quantity < d.quantity) {
          throw new Error(`Stok di ${src.name} tidak mencukupi (tersedia ${srcBal?.quantity ?? 0} ${item.unit}).`);
        }
        srcBal.quantity -= d.quantity;
        srcBal.updatedAt = nowIso();

        let dstBal = draft.inventoryBalances.find((b) => b.warehouseId === d.targetWarehouseId && b.itemId === d.itemId);
        if (!dstBal) {
          dstBal = { id: uid(), warehouseId: d.targetWarehouseId, itemId: d.itemId, quantity: 0, updatedAt: nowIso() };
          draft.inventoryBalances.push(dstBal);
        }
        dstBal.quantity += d.quantity;
        dstBal.updatedAt = nowIso();

        const trxNum = generateDocNumber('TRX-TRF', draft.inventoryTransactions.map((t) => t.transactionNumber));
        draft.inventoryTransactions.unshift({
          id: uid(),
          transactionNumber: trxNum,
          type: 'TRANSFER',
          sourceWarehouseId: d.sourceWarehouseId,
          targetWarehouseId: d.targetWarehouseId,
          itemId: item.id,
          itemName: item.name,
          quantity: d.quantity,
          unitPrice: item.unitPrice,
          officerName: req.currentUser!.fullName,
          notes: d.notes?.trim() || `Transfer ${src.name} → ${dst.name}`,
          transactionDate: nowIso(),
        });
        addAudit(draft, req.currentUser!, 'TRANSFER_GUDANG', 'inventory_transactions', `${trxNum}: Transfer ${d.quantity} ${item.unit} ${item.name} (${src.name} → ${dst.name}).`);
      });
      res.status(201).json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal transfer stok.' });
    }
  });

  // ==========================================
  // SUPPLY REQUESTS, APPROVAL & DISTRIBUTION
  // ==========================================
  app.post(
    '/api/supply-requests',
    auth(['SUPER_ADMIN', 'KEPALA_UNIT', 'PETUGAS_LOGISTIK', 'PIMPINAN']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          unitId: z.string().min(1),
          priority: z.enum(['RENDAH', 'NORMAL', 'TINGGI', 'MENDESAK']).default('NORMAL'),
          purpose: z.string().min(5).max(300),
          neededDate: z.string().min(8),
          notes: z.string().max(300).optional(),
          items: z
            .array(
              z.object({
                itemId: z.string().optional(),
                itemName: z.string().min(2),
                unit: z.string().min(1),
                requestedQty: z.number().positive(),
              })
            )
            .min(1),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Lengkapi formulir permintaan barang dan minimal 1 item.' });
        return;
      }
      const user = req.currentUser!;
      await mutateState((draft) => {
        const unit = draft.units.find((u) => u.id === parsed.data.unitId) || draft.units[0];
        const reqNum = generateDocNumber('REQ-LQBS', draft.supplyRequests.map((r) => r.requestNumber));
        draft.supplyRequests.unshift({
          id: uid(),
          requestNumber: reqNum,
          unitId: unit.id,
          unitName: unit.name,
          requesterName: user.fullName,
          priority: parsed.data.priority,
          purpose: parsed.data.purpose.trim(),
          neededDate: parsed.data.neededDate,
          status: 'MENUNGGU_PERSETUJUAN',
          items: parsed.data.items.map((it) => ({
            ...it,
            approvedQty: 0,
            fulfilledQty: 0,
          })),
          notes: parsed.data.notes?.trim(),
          requestDate: nowIso(),
        });
        addNotification(draft, {
          roleCode: 'PIMPINAN',
          category: 'LOGISTIK',
          title: 'Permintaan Barang Baru',
          message: `${reqNum} dari Unit ${unit.name} menunggu persetujuan pimpinan.`,
        });
        addAudit(draft, user, 'AJUKAN_PERMINTAAN', 'supply_requests', `Mengajukan ${reqNum} untuk Unit ${unit.name}.`);
      });
      res.status(201).json({ ok: true });
    }
  );

  app.post(
    '/api/supply-requests/:id/decision',
    auth(['SUPER_ADMIN', 'PIMPINAN']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          decision: z.enum(['DISETUJUI', 'DITOLAK']),
          rejectionNote: z.string().max(300).optional(),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Keputusan persetujuan tidak valid.' });
        return;
      }
      const user = req.currentUser!;
      try {
        await mutateState((draft) => {
          const row = draft.supplyRequests.find((r) => r.id === req.params.id);
          if (!row) throw new Error('Permintaan tidak ditemukan.');
          row.status = parsed.data.decision;
          row.approverName = user.fullName;
          row.approvedAt = nowIso();
          if (parsed.data.decision === 'DISETUJUI') {
            row.items.forEach((it) => (it.approvedQty = it.requestedQty));
            addNotification(draft, {
              roleCode: 'PETUGAS_LOGISTIK',
              category: 'LOGISTIK',
              title: 'Permintaan Disetujui - Siap Distribusi',
              message: `${row.requestNumber} (${row.unitName}) telah disetujui pimpinan.`,
            });
          } else {
            row.rejectionNote = parsed.data.rejectionNote?.trim() || 'Ditolak oleh pimpinan.';
          }
          addAudit(draft, user, 'KEPUTUSAN_PERMINTAAN', 'supply_requests', `${row.requestNumber} → ${parsed.data.decision}.`, row.id);
        });
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal memproses persetujuan.' });
      }
    }
  );

  app.post(
    '/api/supply-requests/:id/distribute',
    auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']),
    async (req: AuthedRequest, res: Response) => {
      const parsed = z
        .object({
          warehouseId: z.string().min(1),
        })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Pilih gudang sumber distribusi.' });
        return;
      }
      const user = req.currentUser!;
      try {
        await mutateState((draft) => {
          const row = draft.supplyRequests.find((r) => r.id === req.params.id);
          if (!row) throw new Error('Permintaan tidak ditemukan.');
          if (row.status !== 'DISETUJUI') throw new Error('Hanya permintaan yang sudah disetujui yang dapat didistribusikan.');

          // Deduct stock atomically for linked items
          for (const reqItem of row.items) {
            if (!reqItem.itemId) continue;
            const qty = reqItem.approvedQty || reqItem.requestedQty;
            const bal = draft.inventoryBalances.find(
              (b) => b.warehouseId === parsed.data.warehouseId && b.itemId === reqItem.itemId
            );
            const fallbackBal =
              bal && bal.quantity >= qty
                ? bal
                : draft.inventoryBalances.find((b) => b.itemId === reqItem.itemId && b.quantity >= qty);
            if (!fallbackBal) {
              throw new Error(`Stok tidak cukup untuk mendistribusikan ${reqItem.itemName}.`);
            }
            fallbackBal.quantity -= qty;
            fallbackBal.updatedAt = nowIso();
            reqItem.fulfilledQty = qty;

            const itemObj = draft.items.find((i) => i.id === reqItem.itemId);
            draft.inventoryTransactions.unshift({
              id: uid(),
              transactionNumber: generateDocNumber('TRX-OUT', draft.inventoryTransactions.map((t) => t.transactionNumber)),
              type: 'OUT',
              sourceWarehouseId: fallbackBal.warehouseId,
              itemId: reqItem.itemId,
              itemName: reqItem.itemName,
              quantity: qty,
              unitPrice: itemObj?.unitPrice ?? 0,
              unitName: row.unitName,
              requesterName: row.requesterName,
              referenceNumber: row.requestNumber,
              officerName: user.fullName,
              notes: `Distribusi permintaan ${row.requestNumber}`,
              transactionDate: nowIso(),
            });
          }

          row.status = 'SUDAH_DIDISTRIBUSIKAN';
          row.distributedAt = nowIso();
          addAudit(draft, user, 'DISTRIBUSI_PERMINTAAN', 'supply_requests', `Mendistribusikan barang untuk ${row.requestNumber}.`, row.id);
        });
        res.json({ ok: true });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal mendistribusikan barang.' });
      }
    }
  );

  app.post(
    '/api/supply-requests/:id/confirm-unit',
    auth(['SUPER_ADMIN', 'KEPALA_UNIT', 'PIMPINAN']),
    async (req: AuthedRequest, res: Response) => {
      const user = req.currentUser!;
      await mutateState((draft) => {
        const row = draft.supplyRequests.find((r) => r.id === req.params.id);
        if (!row) return;
        row.status = 'SELESAI';
        row.confirmedByUnitAt = nowIso();
        addAudit(draft, user, 'KONFIRMASI_UNIT', 'supply_requests', `Unit ${row.unitName} mengonfirmasi penerimaan ${row.requestNumber}.`, row.id);
      });
      res.json({ ok: true });
    }
  );

  // ==========================================
  // SUPPLIERS & PROCUREMENT (PURCHASE ORDERS)
  // ==========================================
  app.post('/api/suppliers', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        name: z.string().min(2).max(120),
        address: z.string().min(5).max(240),
        contactName: z.string().min(2).max(100),
        phone: z.string().min(5).max(30),
        email: z.string().email().optional().or(z.literal('')),
        notes: z.string().max(300).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data pemasok belum lengkap.' });
      return;
    }
    await mutateState((draft) => {
      const code = `SUP-${String(draft.suppliers.length + 1).padStart(3, '0')}`;
      draft.suppliers.unshift({
        id: uid(),
        code,
        ...parsed.data,
        email: parsed.data.email || '-',
        isActive: true,
      });
    });
    res.status(201).json({ ok: true });
  });

  app.post('/api/purchase-orders', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        supplierId: z.string().min(1),
        notes: z.string().max(300).optional(),
        items: z
          .array(
            z.object({
              itemId: z.string().optional(),
              itemName: z.string().min(2),
              unit: z.string().min(1),
              quantity: z.number().positive(),
              unitPrice: z.number().nonnegative(),
            })
          )
          .min(1),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data Purchase Order tidak valid.' });
      return;
    }
    const user = req.currentUser!;
    await mutateState((draft) => {
      const sup = draft.suppliers.find((s) => s.id === parsed.data.supplierId) || draft.suppliers[0];
      const poItems = parsed.data.items.map((i) => ({
        ...i,
        receivedQty: 0,
        subtotal: i.quantity * i.unitPrice,
      }));
      const totalAmount = poItems.reduce((s, i) => s + i.subtotal, 0);
      const poNumber = generateDocNumber('PO-LQBS', draft.purchaseOrders.map((p) => p.poNumber));
      draft.purchaseOrders.unshift({
        id: uid(),
        poNumber,
        supplierId: sup.id,
        supplierName: sup.name,
        orderDate: nowIso().slice(0, 10),
        totalAmount,
        status: 'MENUNGGU_PERSETUJUAN',
        paymentStatus: 'BELUM_DIBAYAR',
        createdBy: user.fullName,
        items: poItems,
        notes: parsed.data.notes?.trim(),
      });
      addAudit(draft, user, 'BUAT_PO', 'purchase_orders', `Membuat ${poNumber} ke ${sup.name}.`);
    });
    res.status(201).json({ ok: true });
  });

  app.post('/api/purchase-orders/:id/receive', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK', 'PIMPINAN']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        warehouseId: z.string().min(1),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Pilih gudang penerima barang PO.' });
      return;
    }
    const user = req.currentUser!;
    await mutateState((draft) => {
      const po = draft.purchaseOrders.find((p) => p.id === req.params.id);
      if (!po || po.status === 'SELESAI_DITERIMA') return;
      for (const poItem of po.items) {
        const remaining = poItem.quantity - poItem.receivedQty;
        if (remaining <= 0) continue;
        poItem.receivedQty = poItem.quantity;
        if (poItem.itemId) {
          let bal = draft.inventoryBalances.find(
            (b) => b.warehouseId === parsed.data.warehouseId && b.itemId === poItem.itemId
          );
          if (!bal) {
            bal = { id: uid(), warehouseId: parsed.data.warehouseId, itemId: poItem.itemId, quantity: 0, updatedAt: nowIso() };
            draft.inventoryBalances.push(bal);
          }
          bal.quantity += remaining;
          bal.updatedAt = nowIso();
          draft.inventoryTransactions.unshift({
            id: uid(),
            transactionNumber: generateDocNumber('TRX-IN', draft.inventoryTransactions.map((t) => t.transactionNumber)),
            type: 'IN',
            targetWarehouseId: parsed.data.warehouseId,
            itemId: poItem.itemId,
            itemName: poItem.itemName,
            quantity: remaining,
            unitPrice: poItem.unitPrice,
            supplierName: po.supplierName,
            referenceNumber: po.poNumber,
            officerName: user.fullName,
            condition: 'BAIK',
            notes: `Penerimaan barang dari ${po.poNumber}`,
            transactionDate: nowIso(),
          });
        }
      }
      po.status = 'SELESAI_DITERIMA';
      po.paymentStatus = 'LUNAS';
      addAudit(draft, user, 'TERIMA_PO', 'purchase_orders', `Menerima seluruh barang untuk ${po.poNumber}.`, po.id);
    });
    res.json({ ok: true });
  });

  // ==========================================
  // STOCK OPNAME
  // ==========================================
  app.post('/api/stock-opnames', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        warehouseId: z.string().min(1),
        notes: z.string().max(300).optional(),
        items: z
          .array(
            z.object({
              itemId: z.string().min(1),
              physicalQty: z.number().nonnegative(),
              reason: z.string().max(240).optional(),
            })
          )
          .min(1),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data stok opname belum lengkap.' });
      return;
    }
    const user = req.currentUser!;
    await mutateState((draft) => {
      const wh = draft.warehouses.find((w) => w.id === parsed.data.warehouseId);
      if (!wh) throw new Error('Gudang tidak ditemukan.');
      const opnameItems = parsed.data.items.map((it) => {
        const item = draft.items.find((x) => x.id === it.itemId)!;
        const bal = draft.inventoryBalances.find((b) => b.warehouseId === wh.id && b.itemId === it.itemId);
        const systemQty = bal ? bal.quantity : 0;
        return {
          itemId: it.itemId,
          itemName: item?.name || 'Barang',
          unit: item?.unit || 'Unit',
          systemQty,
          physicalQty: it.physicalQty,
          difference: it.physicalQty - systemQty,
          reason: it.reason?.trim(),
        };
      });
      const opnameNumber = generateDocNumber('OPN-LQBS', draft.stockOpnames.map((o) => o.opnameNumber));
      draft.stockOpnames.unshift({
        id: uid(),
        opnameNumber,
        warehouseId: wh.id,
        warehouseName: wh.name,
        opnameDate: nowIso().slice(0, 10),
        officerName: user.fullName,
        status: 'MENUNGGU_PERSETUJUAN',
        items: opnameItems,
        notes: parsed.data.notes?.trim(),
      });
      if (opnameItems.some((x) => x.difference !== 0)) {
        addNotification(draft, {
          roleCode: 'PIMPINAN',
          category: 'LOGISTIK',
          title: 'Selisih Stok Opname',
          message: `${opnameNumber} pada ${wh.name} menemukan selisih stok fisik dan menunggu persetujuan.`,
        });
      }
      addAudit(draft, user, 'STOK_OPNAME', 'stock_opnames', `Mencatat stok opname ${opnameNumber} di ${wh.name}.`);
    });
    res.status(201).json({ ok: true });
  });

  app.post('/api/stock-opnames/:id/approve', auth(['SUPER_ADMIN', 'PIMPINAN']), async (req: AuthedRequest, res: Response) => {
    const user = req.currentUser!;
    await mutateState((draft) => {
      const opn = draft.stockOpnames.find((o) => o.id === req.params.id);
      if (!opn || opn.status === 'DISETUJUI') return;
      for (const line of opn.items) {
        let bal = draft.inventoryBalances.find((b) => b.warehouseId === opn.warehouseId && b.itemId === line.itemId);
        if (!bal) {
          bal = { id: uid(), warehouseId: opn.warehouseId, itemId: line.itemId, quantity: 0, updatedAt: nowIso() };
          draft.inventoryBalances.push(bal);
        }
        bal.quantity = line.physicalQty;
        bal.updatedAt = nowIso();
        if (line.difference !== 0) {
          draft.inventoryTransactions.unshift({
            id: uid(),
            transactionNumber: generateDocNumber('TRX-ADJ', draft.inventoryTransactions.map((t) => t.transactionNumber)),
            type: 'ADJUSTMENT',
            targetWarehouseId: opn.warehouseId,
            itemId: line.itemId,
            itemName: line.itemName,
            quantity: line.difference,
            unitPrice: draft.items.find((i) => i.id === line.itemId)?.unitPrice ?? 0,
            referenceNumber: opn.opnameNumber,
            officerName: user.fullName,
            notes: line.reason || 'Penyesuaian stok opname disetujui pimpinan',
            transactionDate: nowIso(),
          });
        }
      }
      opn.status = 'DISETUJUI';
      opn.verifiedBy = user.fullName;
      opn.approvedAt = nowIso();
      addAudit(draft, user, 'SETUJUI_OPNAME', 'stock_opnames', `Menyetujui penyesuaian ${opn.opnameNumber}.`, opn.id);
    });
    res.json({ ok: true });
  });

  // ==========================================
  // ASSETS
  // ==========================================
  app.post('/api/assets', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        code: z.string().min(2).max(40),
        name: z.string().min(2).max(120),
        category: z.string().min(2).max(80),
        brand: z.string().max(80).optional(),
        serialNumber: z.string().max(80).optional(),
        acquisitionYear: z.number().int().min(1990).max(2040),
        acquisitionCost: z.number().nonnegative().default(0),
        location: z.string().min(2).max(120),
        unitName: z.string().min(2).max(80),
        condition: z.enum(['BAIK', 'PERLU_PERAWATAN', 'RUSAK']).default('BAIK'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data aset belum lengkap.' });
      return;
    }
    await mutateState((draft) => {
      draft.assets.unshift({
        id: uid(),
        ...parsed.data,
        status: parsed.data.condition,
        maintenances: [],
        transfers: [],
      });
      addAudit(draft, req.currentUser!, 'TAMBAH_ASET', 'assets', `Menambahkan aset ${parsed.data.name} (${parsed.data.code}).`);
    });
    res.status(201).json({ ok: true });
  });

  app.post('/api/assets/:id/maintenance', auth(['SUPER_ADMIN', 'PETUGAS_LOGISTIK']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        description: z.string().min(4).max(300),
        cost: z.number().nonnegative().default(0),
        performedBy: z.string().min(2).max(100),
        status: z.enum(['PROSES', 'SELESAI']).default('SELESAI'),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data perawatan aset belum lengkap.' });
      return;
    }
    await mutateState((draft) => {
      const asset = draft.assets.find((a) => a.id === req.params.id);
      if (!asset) return;
      asset.maintenances.unshift({
        id: uid(),
        assetId: asset.id,
        maintenanceDate: nowIso().slice(0, 10),
        ...parsed.data,
      });
      asset.status = parsed.data.status === 'SELESAI' ? 'BAIK' : 'DALAM_PERBAIKAN';
    });
    res.status(201).json({ ok: true });
  });

  // ==========================================
  // NOTIFICATIONS, USERS, SETTINGS
  // ==========================================
  app.post('/api/notifications/read-all', auth(), async (req: AuthedRequest, res: Response) => {
    const user = req.currentUser!;
    await mutateState((draft) => {
      for (const n of draft.notifications) {
        if (
          user.roleCode === 'SUPER_ADMIN' ||
          n.roleCode === 'ALL' ||
          n.roleCode === user.roleCode ||
          (user.studentId && n.studentId === user.studentId)
        ) {
          n.isRead = true;
        }
      }
    });
    res.json({ ok: true });
  });

  app.post('/api/users', auth(['SUPER_ADMIN']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        email: z.string().email(),
        username: z.string().min(3).max(40),
        fullName: z.string().min(2).max(120),
        password: z.string().min(6).max(100),
        phone: z.string().max(30).optional(),
        roleCode: z.enum([
          'SUPER_ADMIN',
          'ADMIN_PAKET',
          'SATPAM',
          'PETUGAS_LOGISTIK',
          'PIMPINAN',
          'KEPALA_UNIT',
          'SANTRI',
          'WALI',
        ]),
        unitId: z.string().optional(),
        studentId: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data pengguna tidak valid (kata sandi min. 6 karakter).' });
      return;
    }
    try {
      await mutateState((draft) => {
        if (draft.users.some((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase())) {
          throw new Error('Email sudah digunakan.');
        }
        const unit = draft.units.find((u) => u.id === parsed.data.unitId);
        draft.users.unshift({
          id: uid(),
          email: parsed.data.email.toLowerCase(),
          username: parsed.data.username.trim(),
          fullName: parsed.data.fullName.trim(),
          phone: parsed.data.phone,
          roleCode: parsed.data.roleCode,
          unitId: unit?.id || null,
          unitName: unit?.name || null,
          studentId: parsed.data.studentId || null,
          isActive: true,
          passwordHash: hashPassword(parsed.data.password),
          createdAt: nowIso(),
        });
        addAudit(draft, req.currentUser!, 'TAMBAH_USER', 'users', `Membuat akun ${parsed.data.email} (${parsed.data.roleCode}).`);
      });
      res.status(201).json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Gagal membuat akun.' });
    }
  });

  app.patch('/api/users/:id', auth(['SUPER_ADMIN']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        isActive: z.boolean().optional(),
        password: z.string().min(6).max(120).optional(),
        roleCode: z
          .enum(['SUPER_ADMIN', 'ADMIN_PAKET', 'SATPAM', 'PETUGAS_LOGISTIK', 'PIMPINAN', 'KEPALA_UNIT', 'SANTRI', 'WALI'])
          .optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Data tidak valid (kata sandi baru minimal 6 karakter).' });
      return;
    }
    await mutateState((draft) => {
      const target = draft.users.find((u) => u.id === req.params.id);
      if (!target) return;
      if (parsed.data.isActive !== undefined) target.isActive = parsed.data.isActive;
      if (parsed.data.roleCode) target.roleCode = parsed.data.roleCode;
      if (parsed.data.password) {
        target.passwordHash = hashPassword(parsed.data.password);
        addAudit(draft, req.currentUser!, 'RESET_SANDI', 'users', `Mereset kata sandi akun ${target.email}.`, target.id);
      }
    });
    res.json({ ok: true });
  });

  app.patch('/api/settings', auth(['SUPER_ADMIN']), async (req: AuthedRequest, res: Response) => {
    const parsed = z
      .object({
        schoolName: z.string().min(2).max(120).optional(),
        academicYear: z.string().min(4).max(30).optional(),
        maxStorageDays: z.number().int().min(1).max(60).optional(),
        outboundModuleEnabled: z.boolean().optional(),
        inspectionSopText: z.string().max(2000).optional(),
        whatsappTemplateReceive: z.string().max(800).optional(),
        whatsappTemplateDone: z.string().max(800).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Pengaturan tidak valid.' });
      return;
    }
    await mutateState((draft) => {
      Object.assign(draft.settings, parsed.data, { updatedAt: nowIso() });
      addAudit(draft, req.currentUser!, 'UPDATE_PENGATURAN', 'school_settings', 'Memperbarui pengaturan SOP & sistem LQBS.');
    });
    res.json({ ok: true });
  });

  // Always return JSON for unknown API routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  // Global JSON error handler for malformed payloads / body errors
  app.use((err: unknown, req: Request, res: Response, next: express.NextFunction) => {
    if (req.path.startsWith('/api')) {
      console.error('API error:', err);
      res.status(400).json({ error: 'Format permintaan tidak valid. Silakan muat ulang halaman dan coba lagi.' });
      return;
    }
    next(err);
  });

  // Frontend middleware / static serving
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LQBS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
