import crypto from 'node:crypto';
import { hashPassword } from './auth.ts';
import type { DatabaseState } from '../src/types.ts';

function uid(): string {
  return crypto.randomUUID();
}

function daysAgoIso(days: number, hour = 9, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function daysAheadDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function createSeedState(): DatabaseState {
  const demoPassword = process.env.DEMO_SEED_PASSWORD || 'lqbs2026';

  // Units
  const unitAsramaId = uid();
  const unitDapurId = uid();
  const unitPendidikanId = uid();
  const unitAdminId = uid();
  const unitSarprasId = uid();
  const unitKebersihanId = uid();
  const unitKegiatanId = uid();

  const units = [
    { id: unitAsramaId, code: 'UNIT-ASR', name: 'Asrama', description: 'Pengelolaan asrama putra & putri LQBS', headName: 'Ustadz Ahmad Fauzan', isActive: true },
    { id: unitDapurId, code: 'UNIT-DPR', name: 'Dapur', description: 'Pengolahan konsumsi harian santri', headName: 'Ustadzah Siti Maryam', isActive: true },
    { id: unitPendidikanId, code: 'UNIT-PND', name: 'Pendidikan', description: 'Kurikulum SMP IT & SMK IT', headName: 'Ustadz Hendra Kurniawan', isActive: true },
    { id: unitAdminId, code: 'UNIT-ADM', name: 'Administrasi', description: 'Tata usaha dan kesekretariatan', headName: 'Bu Rina Marlina', isActive: true },
    { id: unitSarprasId, code: 'UNIT-SPR', name: 'Sarana dan Prasarana', description: 'Pemeliharaan gedung, listrik, dan fasilitas', headName: 'Pak Bambang Wijaya', isActive: true },
    { id: unitKebersihanId, code: 'UNIT-KBR', name: 'Kebersihan', description: 'Kebersihan dan sanitasi lingkungan pesantren', headName: 'Pak Yusuf Hidayat', isActive: true },
    { id: unitKegiatanId, code: 'UNIT-KGT', name: 'Kegiatan Santri', description: 'Ekstrakurikuler, dakwah, dan event', headName: 'Ustadz Rizky Pratama', isActive: true },
  ];

  // Classes
  const classes = [
    { id: uid(), name: 'VII-A SMP IT', educationUnit: 'SMP IT' as const, level: 7, homeroom: 'Ustadz Ali Mansur' },
    { id: uid(), name: 'VIII-A SMP IT', educationUnit: 'SMP IT' as const, level: 8, homeroom: 'Ustadzah Nurul Aini' },
    { id: uid(), name: 'IX-B SMP IT', educationUnit: 'SMP IT' as const, level: 9, homeroom: 'Ustadz Fajar Siddiq' },
    { id: uid(), name: 'X-RPL SMK IT', educationUnit: 'SMK IT' as const, level: 10, homeroom: 'Ustadz Arif Budiman' },
    { id: uid(), name: 'XI-TKJ SMK IT', educationUnit: 'SMK IT' as const, level: 11, homeroom: 'Ustadzah Dewi Safitri' },
    { id: uid(), name: 'XII-Bilingual SMK IT', educationUnit: 'SMK IT' as const, level: 12, homeroom: 'Ustadz Salman Al-Farisi' },
  ];

  // Students
  const s1Id = uid();
  const s2Id = uid();
  const s3Id = uid();
  const s4Id = uid();
  const s5Id = uid();
  const s6Id = uid();
  const s7Id = uid();
  const s8Id = uid();

  const students = [
    { id: s1Id, nis: '2026001', nisn: '0098123401', fullName: 'Muhammad Fatih Al-Ayyubi', gender: 'L' as const, educationUnit: 'SMK IT' as const, className: 'X-RPL SMK IT', dormitory: 'Asrama Putra Al-Fatih', roomNumber: '101', parentName: 'Bapak Hasan Basri', parentPhone: '6281272001001', isActive: true, createdAt: daysAgoIso(180) },
    { id: s2Id, nis: '2026002', nisn: '0098123402', fullName: 'Aisyah Humaira Zahra', gender: 'P' as const, educationUnit: 'SMP IT' as const, className: 'VIII-A SMP IT', dormitory: 'Asrama Putri Khadijah', roomNumber: '204', parentName: 'Ibu Rahmawati', parentPhone: '6281272001002', isActive: true, createdAt: daysAgoIso(180) },
    { id: s3Id, nis: '2026003', nisn: '0098123403', fullName: 'Zaidan Akbar Ramadhan', gender: 'L' as const, educationUnit: 'SMP IT' as const, className: 'VII-A SMP IT', dormitory: 'Asrama Putra Al-Fatih', roomNumber: '103', parentName: 'Bapak Joko Susilo', parentPhone: '6281272001003', isActive: true, createdAt: daysAgoIso(180) },
    { id: s4Id, nis: '2026004', nisn: '0098123404', fullName: 'Nabila Syifa Azzahra', gender: 'P' as const, educationUnit: 'SMK IT' as const, className: 'XI-TKJ SMK IT', dormitory: 'Asrama Putri Aisyah', roomNumber: '302', parentName: 'Bapak Darmawan', parentPhone: '6281272001004', isActive: true, createdAt: daysAgoIso(180) },
    { id: s5Id, nis: '2026005', nisn: '0098123405', fullName: 'Rayyan Malik Ibrahim', gender: 'L' as const, educationUnit: 'SMK IT' as const, className: 'XII-Bilingual SMK IT', dormitory: 'Asrama Putra Shalahuddin', roomNumber: '108', parentName: 'Bapak Eko Prasetyo', parentPhone: '6281272001005', isActive: true, createdAt: daysAgoIso(180) },
    { id: s6Id, nis: '2026006', nisn: '0098123406', fullName: 'Hafizah Qonita Salsabila', gender: 'P' as const, educationUnit: 'SMP IT' as const, className: 'IX-B SMP IT', dormitory: 'Asrama Putri Khadijah', roomNumber: '201', parentName: 'Ibu Linda Kartika', parentPhone: '6281272001006', isActive: true, createdAt: daysAgoIso(180) },
    { id: s7Id, nis: '2026007', nisn: '0098123407', fullName: 'Umar Abdul Aziz', gender: 'L' as const, educationUnit: 'SMP IT' as const, className: 'IX-B SMP IT', dormitory: 'Asrama Putra Al-Fatih', roomNumber: '105', parentName: 'Bapak Wahyudi', parentPhone: '6281272001007', isActive: true, createdAt: daysAgoIso(180) },
    { id: s8Id, nis: '2026008', nisn: '0098123408', fullName: 'Maryam Khairunnisa', gender: 'P' as const, educationUnit: 'SMK IT' as const, className: 'XII-Bilingual SMK IT', dormitory: 'Asrama Putri Aisyah', roomNumber: '305', parentName: 'Ibu Fatimah', parentPhone: '6281272001008', isActive: true, createdAt: daysAgoIso(180) },
  ];

  // Users covering all 8 roles
  const users = [
    { id: uid(), email: 'superadmin@lqbs.sch.id', username: 'superadmin', fullName: 'Ustadz H. Ridwan Kamiluddin', phone: '628117200001', roleCode: 'SUPER_ADMIN' as const, unitId: unitAdminId, unitName: 'Administrasi', isActive: true, passwordHash: hashPassword(demoPassword), createdAt: daysAgoIso(200) },
    { id: uid(), email: 'adminpaket@lqbs.sch.id', username: 'adminpaket', fullName: 'Ustadzah Laila Rahma', phone: '628117200002', roleCode: 'ADMIN_PAKET' as const, unitId: unitAdminId, unitName: 'Administrasi', isActive: true, passwordHash: hashPassword(demoPassword), createdAt: daysAgoIso(200) },
    { id: uid(), email: 'satpam@lqbs.sch.id', username: 'satpam', fullName: 'Bpk. Hermawan (Pos Gerbang)', phone: '628117200003', roleCode: 'SATPAM' as const, unitId: unitSarprasId, unitName: 'Sarana dan Prasarana', isActive: true, passwordHash: hashPassword(demoPassword), createdAt: daysAgoIso(200) },
    { id: uid(), email: 'logistik@lqbs.sch.id', username: 'logistik', fullName: 'Ustadz Dwi Saputra', phone: '628117200004', roleCode: 'PETUGAS_LOGISTIK' as const, unitId: unitSarprasId, unitName: 'Sarana dan Prasarana', isActive: true, passwordHash: hashPassword(demoPassword), createdAt: daysAgoIso(200) },
    { id: uid(), email: 'pimpinan@lqbs.sch.id', username: 'pimpinan', fullName: 'KH. Dr. Abdul Malik, M.Pd.I', phone: '628117200005', roleCode: 'PIMPINAN' as const, unitId: unitPendidikanId, unitName: 'Pendidikan', isActive: true, passwordHash: hashPassword(demoPassword), createdAt: daysAgoIso(200) },
    { id: uid(), email: 'asrama@lqbs.sch.id', username: 'asrama', fullName: 'Ustadz Ahmad Fauzan', phone: '628117200006', roleCode: 'KEPALA_UNIT' as const, unitId: unitAsramaId, unitName: 'Asrama', isActive: true, passwordHash: hashPassword(demoPassword), createdAt: daysAgoIso(200) },
    { id: uid(), email: 'santri@lqbs.sch.id', username: '2026001', fullName: 'Muhammad Fatih Al-Ayyubi', phone: '6281272001001', roleCode: 'SANTRI' as const, studentId: s1Id, isActive: true, passwordHash: hashPassword(demoPassword), createdAt: daysAgoIso(180) },
    { id: uid(), email: 'wali@lqbs.sch.id', username: 'wali2026001', fullName: 'Bapak Hasan Basri (Wali Fatih)', phone: '6281272001001', roleCode: 'WALI' as const, studentId: s1Id, isActive: true, passwordHash: hashPassword(demoPassword), createdAt: daysAgoIso(180) },
  ];

  // Employees
  const employees = [
    { id: uid(), nip: 'LQBS-EMP-001', fullName: 'Bpk. Hermawan', position: 'Komandan Satpam Gerbang', unitName: 'Sarana dan Prasarana', phone: '08117200003', email: 'satpam@lqbs.sch.id', isActive: true },
    { id: uid(), nip: 'LQBS-EMP-002', fullName: 'Ustadz Dwi Saputra', position: 'Koordinator Logistik & Gudang', unitName: 'Sarana dan Prasarana', phone: '08117200004', email: 'logistik@lqbs.sch.id', isActive: true },
    { id: uid(), nip: 'LQBS-EMP-003', fullName: 'Ustadzah Laila Rahma', position: 'Admin Penerimaan Paket', unitName: 'Administrasi', phone: '08117200002', email: 'adminpaket@lqbs.sch.id', isActive: true },
    { id: uid(), nip: 'LQBS-EMP-004', fullName: 'Ustadz Ahmad Fauzan', position: 'Kepala Asrama Putra', unitName: 'Asrama', phone: '08117200006', email: 'asrama@lqbs.sch.id', isActive: true },
    { id: uid(), nip: 'LQBS-EMP-005', fullName: 'Ustadzah Siti Maryam', position: 'Penanggung Jawab Dapur', unitName: 'Dapur', phone: '08117200007', email: 'dapur@lqbs.sch.id', isActive: true },
  ];

  // Couriers
  const couriers = [
    { id: uid(), code: 'JNE', name: 'JNE Express', phone: '021-29278888', isActive: true },
    { id: uid(), code: 'JNT', name: 'J&T Express', phone: '021-80661888', isActive: true },
    { id: uid(), code: 'SICEPAT', name: 'SiCepat Ekspres', phone: '021-50200050', isActive: true },
    { id: uid(), code: 'POS', name: 'Pos Indonesia', phone: '1500161', isActive: true },
    { id: uid(), code: 'SPX', name: 'Shopee Xpress', phone: '021-39500300', isActive: true },
    { id: uid(), code: 'ANTERAJA', name: 'AnterAja', phone: '021-50603333', isActive: true },
    { id: uid(), code: 'TITIP', name: 'Titipan Wali / Kurir Pribadi', phone: '-', isActive: true },
  ];

  // Storage Locations
  const locPosId = uid();
  const locA1Id = uid();
  const locA2Id = uid();
  const locB1Id = uid();
  const locB2Id = uid();
  const storageLocations = [
    { id: locPosId, code: 'POS-GERBANG', name: 'Rak Transit Pos Satpam', zone: 'Gerbang Utama', capacity: 40, description: 'Transit sementara sebelum diambil petugas logistik', isActive: true },
    { id: locA1Id, code: 'RAK-A1', name: 'Rak A1 - Asrama Putra', zone: 'Ruang Paket Logistik', capacity: 80, description: 'Paket santri putra kelas VII-IX & X-XII', isActive: true },
    { id: locA2Id, code: 'RAK-A2', name: 'Rak A2 - Makanan Kering', zone: 'Ruang Paket Logistik', capacity: 60, description: 'Khusus paket makanan kering & higienis', isActive: true },
    { id: locB1Id, code: 'RAK-B1', name: 'Rak B1 - Asrama Putri', zone: 'Ruang Paket Logistik', capacity: 80, description: 'Paket santri putri Khadijah & Aisyah', isActive: true },
    { id: locB2Id, code: 'RAK-B2', name: 'Rak B2 - Paket Besar & Buku', zone: 'Ruang Paket Logistik', capacity: 40, description: 'Kardus berat, perlengkapan tidur, dan buku', isActive: true },
  ];

  // Packages demonstrating ALL 7 workflow stages + overdue + complaint
  const p1Id = uid();
  const p2Id = uid();
  const p3Id = uid();
  const p4Id = uid();
  const p5Id = uid();
  const p6Id = uid();
  const p7Id = uid();

  const today = new Date();
  const ymd = (d: Date) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const d0 = ymd(today);
  const d1 = ymd(new Date(Date.now() - 86400_000));
  const d3 = ymd(new Date(Date.now() - 3 * 86400_000));
  const d8 = ymd(new Date(Date.now() - 8 * 86400_000));

  const packages = [
    {
      id: p1Id,
      packageNumber: `LQBS-PKG-${d0}-0001`,
      qrToken: crypto.randomBytes(12).toString('hex'),
      trackingNumber: 'JP9981234561',
      courierName: 'J&T Express',
      deliveryPersonName: 'Rudianto',
      senderName: 'Bapak Hasan Basri (Metro)',
      studentId: s1Id,
      recipientName: 'Muhammad Fatih Al-Ayyubi',
      recipientNis: '2026001',
      recipientClass: 'X-RPL SMK IT',
      recipientDormitory: 'Asrama Putra Al-Fatih',
      recipientRoom: '101',
      packageType: 'Paket makanan kering',
      size: 'Sedang' as const,
      weightKg: 2.5,
      itemCount: 3,
      packagingCondition: 'BAIK' as const,
      storageLocationId: locPosId,
      storageLocationName: 'Rak Transit Pos Satpam',
      status: 'DITERIMA' as const,
      workflowStage: 'SATPAM_RECEIVED' as const,
      securityOfficerName: 'Bpk. Hermawan (Pos Gerbang)',
      receivedAt: daysAgoIso(0, 8, 25),
      notes: 'Kardus rapi, diterima di pos gerbang utama, siap dijemput logistik.',
      isEscalated: false,
      createdAt: daysAgoIso(0, 8, 25),
      updatedAt: daysAgoIso(0, 8, 25),
    },
    {
      id: p2Id,
      packageNumber: `LQBS-PKG-${d0}-0002`,
      qrToken: crypto.randomBytes(12).toString('hex'),
      trackingNumber: 'CGK887123990',
      courierName: 'JNE Express',
      deliveryPersonName: 'Agus Salim',
      senderName: 'Toko Kitab Al-Hikmah',
      studentId: s1Id,
      recipientName: 'Muhammad Fatih Al-Ayyubi',
      recipientNis: '2026001',
      recipientClass: 'X-RPL SMK IT',
      recipientDormitory: 'Asrama Putra Al-Fatih',
      recipientRoom: '101',
      packageType: 'Paket buku',
      size: 'Sedang' as const,
      weightKg: 1.8,
      itemCount: 2,
      packagingCondition: 'BAIK' as const,
      storageLocationId: locA1Id,
      storageLocationName: 'Rak A1 - Asrama Putra',
      status: 'SIAP_DISERAHKAN' as const,
      workflowStage: 'LOGISTICS_CONFIRMED' as const,
      securityOfficerName: 'Bpk. Hermawan (Pos Gerbang)',
      logisticsOfficerName: 'Ustadz Dwi Saputra',
      receivedAt: daysAgoIso(0, 7, 10),
      pickedByLogisticsAt: daysAgoIso(0, 8, 0),
      handedToStudentAt: daysAgoIso(0, 9, 15),
      notes: 'Telah diserahkan petugas logistik, menunggu konfirmasi & tanda tangan santri.',
      isEscalated: false,
      createdAt: daysAgoIso(0, 7, 10),
      updatedAt: daysAgoIso(0, 9, 15),
    },
    {
      id: p3Id,
      packageNumber: `LQBS-PKG-${d1}-0001`,
      qrToken: crypto.randomBytes(12).toString('hex'),
      trackingNumber: 'SC004412398',
      courierName: 'SiCepat Ekspres',
      senderName: 'Ibu Rahmawati',
      studentId: s2Id,
      recipientName: 'Aisyah Humaira Zahra',
      recipientNis: '2026002',
      recipientClass: 'VIII-A SMP IT',
      recipientDormitory: 'Asrama Putri Khadijah',
      recipientRoom: '204',
      packageType: 'Paket pakaian',
      size: 'Besar' as const,
      weightKg: 4.2,
      itemCount: 1,
      packagingCondition: 'BAIK' as const,
      storageLocationId: locB1Id,
      storageLocationName: 'Rak B1 - Asrama Putri',
      status: 'MENUNGGU_PENGAMBILAN' as const,
      workflowStage: 'LOGISTICS_PICKED_UP' as const,
      securityOfficerName: 'Bpk. Hermawan (Pos Gerbang)',
      logisticsOfficerName: 'Ustadz Dwi Saputra',
      receivedAt: daysAgoIso(1, 10, 40),
      pickedByLogisticsAt: daysAgoIso(1, 13, 15),
      notes: 'Sudah berada di Rak B1, pemberitahuan telah dikirim ke asrama.',
      isEscalated: false,
      createdAt: daysAgoIso(1, 10, 40),
      updatedAt: daysAgoIso(1, 13, 15),
    },
    {
      id: p4Id,
      packageNumber: `LQBS-PKG-${d3}-0001`,
      qrToken: crypto.randomBytes(12).toString('hex'),
      trackingNumber: 'SPXID04481234',
      courierName: 'Shopee Xpress',
      senderName: 'Bapak Joko Susilo',
      studentId: s3Id,
      recipientName: 'Zaidan Akbar Ramadhan',
      recipientNis: '2026003',
      recipientClass: 'VII-A SMP IT',
      recipientDormitory: 'Asrama Putra Al-Fatih',
      recipientRoom: '103',
      packageType: 'Paket perlengkapan sekolah',
      size: 'Sedang' as const,
      weightKg: 1.2,
      itemCount: 4,
      packagingCondition: 'BAIK' as const,
      storageLocationId: locA1Id,
      storageLocationName: 'Rak A1 - Asrama Putra',
      status: 'MENUNGGU_PENGAMBILAN' as const,
      workflowStage: 'LOGISTICS_PICKED_UP' as const,
      securityOfficerName: 'Bpk. Hermawan (Pos Gerbang)',
      logisticsOfficerName: 'Ustadz Dwi Saputra',
      receivedAt: daysAgoIso(3, 14, 0),
      pickedByLogisticsAt: daysAgoIso(3, 15, 30),
      notes: 'Belum diambil 3 hari, pengingat dikirim.',
      isEscalated: false,
      createdAt: daysAgoIso(3, 14, 0),
      updatedAt: daysAgoIso(3, 15, 30),
    },
    {
      id: p5Id,
      packageNumber: `LQBS-PKG-${d8}-0001`,
      qrToken: crypto.randomBytes(12).toString('hex'),
      trackingNumber: 'POS20267781',
      courierName: 'Pos Indonesia',
      senderName: 'Bapak Eko Prasetyo',
      studentId: s5Id,
      recipientName: 'Rayyan Malik Ibrahim',
      recipientNis: '2026005',
      recipientClass: 'XII-Bilingual SMK IT',
      recipientDormitory: 'Asrama Putra Shalahuddin',
      recipientRoom: '108',
      packageType: 'Paket perlengkapan pribadi',
      size: 'Kecil' as const,
      weightKg: 0.7,
      itemCount: 1,
      packagingCondition: 'BAIK' as const,
      storageLocationId: locA1Id,
      storageLocationName: 'Rak A1 - Asrama Putra',
      status: 'MENUNGGU_PENGAMBILAN' as const,
      workflowStage: 'LOGISTICS_PICKED_UP' as const,
      securityOfficerName: 'Bpk. Hermawan (Pos Gerbang)',
      logisticsOfficerName: 'Ustadz Dwi Saputra',
      receivedAt: daysAgoIso(8, 11, 15),
      pickedByLogisticsAt: daysAgoIso(8, 14, 0),
      notes: 'Melewati batas penyimpanan 7 hari, perlu tindak lanjut musyrif.',
      isEscalated: true,
      createdAt: daysAgoIso(8, 11, 15),
      updatedAt: daysAgoIso(1, 9, 0),
    },
    {
      id: p6Id,
      packageNumber: `LQBS-PKG-${d1}-0002`,
      qrToken: crypto.randomBytes(12).toString('hex'),
      trackingNumber: 'ATJ77123490',
      courierName: 'AnterAja',
      senderName: 'Bapak Darmawan',
      studentId: s4Id,
      recipientName: 'Nabila Syifa Azzahra',
      recipientNis: '2026004',
      recipientClass: 'XI-TKJ SMK IT',
      recipientDormitory: 'Asrama Putri Aisyah',
      recipientRoom: '302',
      packageType: 'Paket makanan kering',
      size: 'Sedang' as const,
      weightKg: 3.1,
      itemCount: 2,
      packagingCondition: 'SEGEL_TERBUKA' as const,
      storageLocationId: locA2Id,
      storageLocationName: 'Rak A2 - Makanan Kering',
      status: 'BERMASALAH' as const,
      workflowStage: 'LOGISTICS_PICKED_UP' as const,
      securityOfficerName: 'Bpk. Hermawan (Pos Gerbang)',
      logisticsOfficerName: 'Ustadz Dwi Saputra',
      receivedAt: daysAgoIso(1, 15, 20),
      pickedByLogisticsAt: daysAgoIso(1, 16, 0),
      notes: 'Sudut kardus penyok dan lakban sedikit terbuka saat diserahkan kurir.',
      isEscalated: true,
      createdAt: daysAgoIso(1, 15, 20),
      updatedAt: daysAgoIso(1, 16, 0),
    },
    {
      id: p7Id,
      packageNumber: `LQBS-PKG-${d3}-0002`,
      qrToken: crypto.randomBytes(12).toString('hex'),
      trackingNumber: 'JP9911002233',
      courierName: 'J&T Express',
      senderName: 'Ibu Fatimah',
      studentId: s8Id,
      recipientName: 'Maryam Khairunnisa',
      recipientNis: '2026008',
      recipientClass: 'XII-Bilingual SMK IT',
      recipientDormitory: 'Asrama Putri Aisyah',
      recipientRoom: '305',
      packageType: 'Paket pakaian',
      size: 'Sedang' as const,
      weightKg: 2.0,
      itemCount: 1,
      packagingCondition: 'BAIK' as const,
      storageLocationId: locB1Id,
      storageLocationName: 'Rak B1 - Asrama Putri',
      status: 'SUDAH_DIAMBIL' as const,
      workflowStage: 'COMPLETED' as const,
      securityOfficerName: 'Bpk. Hermawan (Pos Gerbang)',
      logisticsOfficerName: 'Ustadz Dwi Saputra',
      receivedAt: daysAgoIso(3, 9, 0),
      pickedByLogisticsAt: daysAgoIso(3, 10, 0),
      handedToStudentAt: daysAgoIso(2, 16, 10),
      studentConfirmedAt: daysAgoIso(2, 16, 20),
      studentRating: 5,
      studentReview: 'Alhamdulillah paket diterima lengkap dan sangat rapi. Jazakumullah khairan.',
      notes: 'Selesai dikonfirmasi santri.',
      isEscalated: false,
      createdAt: daysAgoIso(3, 9, 0),
      updatedAt: daysAgoIso(2, 16, 20),
    },
  ];

  const packageHistory = [
    { id: uid(), packageId: p1Id, previousStatus: null, newStatus: 'DITERIMA' as const, actorName: 'Bpk. Hermawan (Pos Gerbang)', actorRole: 'SATPAM', notes: 'Paket diterima dari kurir J&T di gerbang utama.', changedAt: daysAgoIso(0, 8, 25) },
    { id: uid(), packageId: p2Id, previousStatus: null, newStatus: 'DITERIMA' as const, actorName: 'Bpk. Hermawan (Pos Gerbang)', actorRole: 'SATPAM', notes: 'Paket dicatat di pos gerbang.', changedAt: daysAgoIso(0, 7, 10) },
    { id: uid(), packageId: p2Id, previousStatus: 'DITERIMA', newStatus: 'DISIMPAN' as const, actorName: 'Ustadz Dwi Saputra', actorRole: 'PETUGAS_LOGISTIK', notes: 'Diambil logistik & ditempatkan di Rak A1.', changedAt: daysAgoIso(0, 8, 0) },
    { id: uid(), packageId: p2Id, previousStatus: 'DISIMPAN', newStatus: 'SIAP_DISERAHKAN' as const, actorName: 'Ustadz Dwi Saputra', actorRole: 'PETUGAS_LOGISTIK', notes: 'Dikonfirmasi petugas logistik untuk diserahkan kepada santri.', changedAt: daysAgoIso(0, 9, 15) },
    { id: uid(), packageId: p3Id, previousStatus: null, newStatus: 'DITERIMA' as const, actorName: 'Bpk. Hermawan (Pos Gerbang)', actorRole: 'SATPAM', notes: 'Paket diterima di gerbang.', changedAt: daysAgoIso(1, 10, 40) },
    { id: uid(), packageId: p3Id, previousStatus: 'DITERIMA', newStatus: 'MENUNGGU_PENGAMBILAN' as const, actorName: 'Ustadz Dwi Saputra', actorRole: 'PETUGAS_LOGISTIK', notes: 'Disimpan di Rak B1, menunggu pengambilan santri.', changedAt: daysAgoIso(1, 13, 15) },
    { id: uid(), packageId: p6Id, previousStatus: null, newStatus: 'BERMASALAH' as const, actorName: 'Bpk. Hermawan (Pos Gerbang)', actorRole: 'SATPAM', notes: 'Segel lakban terbuka saat diserahkan kurir.', changedAt: daysAgoIso(1, 15, 20) },
    { id: uid(), packageId: p7Id, previousStatus: null, newStatus: 'DITERIMA' as const, actorName: 'Bpk. Hermawan (Pos Gerbang)', actorRole: 'SATPAM', notes: 'Paket diterima di gerbang.', changedAt: daysAgoIso(3, 9, 0) },
    { id: uid(), packageId: p7Id, previousStatus: 'DITERIMA', newStatus: 'DISIMPAN' as const, actorName: 'Ustadz Dwi Saputra', actorRole: 'PETUGAS_LOGISTIK', notes: 'Disimpan di Rak B1.', changedAt: daysAgoIso(3, 10, 0) },
    { id: uid(), packageId: p7Id, previousStatus: 'DISIMPAN', newStatus: 'SUDAH_DIAMBIL' as const, actorName: 'Maryam Khairunnisa', actorRole: 'SANTRI', notes: 'Konfirmasi akhir selesai dengan ulasan bintang 5.', changedAt: daysAgoIso(2, 16, 20) },
  ];

  const packagePickups = [
    {
      id: uid(),
      packageId: p7Id,
      recipientName: 'Maryam Khairunnisa',
      recipientNis: '2026008',
      handoverOfficer: 'Ustadz Dwi Saputra',
      pickedUpBy: 'Maryam Khairunnisa',
      isRepresentative: false,
      notes: 'Diterima dalam kondisi baik dan lengkap.',
      pickedUpAt: daysAgoIso(2, 16, 20),
    },
  ];

  const packageComplaints = [
    {
      id: uid(),
      packageId: p6Id,
      packageNumber: p6Id ? `LQBS-PKG-${d1}-0002` : '',
      reporterName: 'Bpk. Hermawan (Pos Gerbang)',
      reporterRole: 'SATPAM',
      issueType: 'SEGEL_TERBUKA' as const,
      description: 'Lakban bagian atas sedikit terkelupas ketika paket turun dari armada kurir AnterAja.',
      status: 'DIPROSES' as const,
      createdAt: daysAgoIso(1, 15, 25),
    },
  ];

  const outboundShipments = [
    {
      id: uid(),
      shipmentNumber: `LQBS-OUT-${d1}-0001`,
      senderName: 'Tata Usaha LQBS',
      recipientName: 'Dinas Pendidikan Prov. Lampung',
      address: 'Jl. Drs. Warsito No. 72, Teluk Betung, Bandar Lampung',
      recipientPhone: '0721-482359',
      courierName: 'JNE Express',
      trackingNumber: 'JNEOUT009123',
      shipmentType: 'Dokumen Resmi',
      shippingCost: 18000,
      processedBy: 'Ustadzah Laila Rahma',
      status: 'DALAM_PENGIRIMAN' as const,
      shippedAt: daysAgoIso(1, 14, 30),
      notes: 'Berkas akreditasi semester ganjil.',
    },
  ];

  // Warehouses
  const whUtamaId = uid();
  const whDapurId = uid();
  const whAsramaId = uid();
  const whSekolahId = uid();
  const whKebersihanId = uid();
  const whSarprasId = uid();

  const warehouses = [
    { id: whUtamaId, code: 'GDG-UTM', name: 'Gudang Utama', location: 'Gedung Logistik Lt. 1', managerName: 'Ustadz Dwi Saputra', isActive: true },
    { id: whDapurId, code: 'GDG-DPR', name: 'Gudang Dapur', location: 'Area Dapur Umum', managerName: 'Ustadzah Siti Maryam', isActive: true },
    { id: whAsramaId, code: 'GDG-ASR', name: 'Gudang Asrama', location: 'Komplek Asrama Putra', managerName: 'Ustadz Ahmad Fauzan', isActive: true },
    { id: whSekolahId, code: 'GDG-SKL', name: 'Gudang Perlengkapan Sekolah', location: 'Gedung Kelas SMP/SMK', managerName: 'Ustadz Hendra Kurniawan', isActive: true },
    { id: whKebersihanId, code: 'GDG-KBR', name: 'Gudang Kebersihan', location: 'Belakang Masjid', managerName: 'Pak Yusuf Hidayat', isActive: true },
    { id: whSarprasId, code: 'GDG-SPR', name: 'Gudang Sarana Prasarana', location: 'Bengkel Sarpras', managerName: 'Pak Bambang Wijaya', isActive: true },
  ];

  const itemCategories = [
    'Alat tulis kantor',
    'Perlengkapan belajar',
    'Perlengkapan asrama',
    'Peralatan kebersihan',
    'Peralatan dapur',
    'Peralatan makan',
    'Perlengkapan ibadah',
    'Peralatan elektronik',
    'Peralatan olahraga',
    'Perlengkapan kegiatan',
    'Barang habis pakai',
    'Barang inventaris/aset',
  ];

  const i1 = uid();
  const i2 = uid();
  const i3 = uid();
  const i4 = uid();
  const i5 = uid();
  const i6 = uid();
  const i7 = uid();
  const i8 = uid();

  const items = [
    { id: i1, code: 'BRG-ATK-001', name: 'Kertas HVS A4 80gsm', categoryName: 'Alat tulis kantor', unit: 'Rim', brand: 'PaperOne', description: 'Kertas cetak modul dan surat resmi', minimumStock: 20, unitPrice: 54000, condition: 'BAIK' as const, procurementDate: daysAgoIso(30).slice(0, 10), isActive: true },
    { id: i2, code: 'BRG-ATK-002', name: 'Spidol Whiteboard Hitam', categoryName: 'Perlengkapan belajar', unit: 'Pcs', brand: 'Snowman', description: 'Spidol papan tulis kelas SMP & SMK', minimumStock: 30, unitPrice: 8500, condition: 'BAIK' as const, procurementDate: daysAgoIso(25).slice(0, 10), isActive: true },
    { id: i3, code: 'BRG-DPR-001', name: 'Beras Premium 25kg', categoryName: 'Barang habis pakai', unit: 'Karung', brand: 'Pandan Wangi Lampung', description: 'Kebutuhan konsumsi pokok harian santri', minimumStock: 10, unitPrice: 345000, condition: 'BAIK' as const, procurementDate: daysAgoIso(10).slice(0, 10), expiryDate: daysAheadDate(25), isActive: true },
    { id: i4, code: 'BRG-DPR-002', name: 'Minyak Goreng 2L', categoryName: 'Barang habis pakai', unit: 'Pouch', brand: 'SunCo', description: 'Bahan masak dapur pesantren', minimumStock: 15, unitPrice: 36000, condition: 'BAIK' as const, procurementDate: daysAgoIso(15).slice(0, 10), expiryDate: daysAheadDate(180), isActive: true },
    { id: i5, code: 'BRG-KBR-001', name: 'Cairan Pembersih Lantai 1L', categoryName: 'Peralatan kebersihan', unit: 'Botol', brand: 'Super Pell', description: 'Kebersihan kamar asrama & kelas', minimumStock: 25, unitPrice: 18000, condition: 'BAIK' as const, procurementDate: daysAgoIso(20).slice(0, 10), isActive: true },
    { id: i6, code: 'BRG-ASR-001', name: 'Kasur Busa Single 90x200', categoryName: 'Perlengkapan asrama', unit: 'Unit', brand: 'Inoac', description: 'Kasur santri baru', minimumStock: 5, unitPrice: 650000, condition: 'BAIK' as const, procurementDate: daysAgoIso(90).slice(0, 10), isActive: true },
    { id: i7, code: 'BRG-IBD-001', name: 'Sajadah Imam Tebal', categoryName: 'Perlengkapan ibadah', unit: 'Pcs', brand: 'Al-Haramain', description: 'Perlengkapan masjid utama', minimumStock: 3, unitPrice: 280000, condition: 'BAIK' as const, procurementDate: daysAgoIso(60).slice(0, 10), isActive: true },
    { id: i8, code: 'BRG-SPR-001', name: 'Lampu LED 18W Putih', categoryName: 'Peralatan elektronik', unit: 'Pcs', brand: 'Philips', description: 'Pengganti lampu kelas dan koridor', minimumStock: 20, unitPrice: 32000, condition: 'BAIK' as const, procurementDate: daysAgoIso(40).slice(0, 10), isActive: true },
  ];

  const inventoryBalances = [
    { id: uid(), warehouseId: whUtamaId, itemId: i1, quantity: 38, updatedAt: daysAgoIso(1) },
    { id: uid(), warehouseId: whSekolahId, itemId: i1, quantity: 12, updatedAt: daysAgoIso(2) },
    { id: uid(), warehouseId: whSekolahId, itemId: i2, quantity: 18, updatedAt: daysAgoIso(1) }, // below min
    { id: uid(), warehouseId: whDapurId, itemId: i3, quantity: 14, updatedAt: daysAgoIso(1) },
    { id: uid(), warehouseId: whDapurId, itemId: i4, quantity: 11, updatedAt: daysAgoIso(1) }, // below min
    { id: uid(), warehouseId: whKebersihanId, itemId: i5, quantity: 16, updatedAt: daysAgoIso(2) }, // below min
    { id: uid(), warehouseId: whAsramaId, itemId: i6, quantity: 12, updatedAt: daysAgoIso(5) },
    { id: uid(), warehouseId: whUtamaId, itemId: i7, quantity: 8, updatedAt: daysAgoIso(10) },
    { id: uid(), warehouseId: whSarprasId, itemId: i8, quantity: 42, updatedAt: daysAgoIso(3) },
  ];

  const inventoryTransactions = [
    { id: uid(), transactionNumber: `TRX-IN-${d3}-001`, type: 'IN' as const, targetWarehouseId: whDapurId, itemId: i3, itemName: 'Beras Premium 25kg', quantity: 20, unitPrice: 345000, supplierName: 'CV Sumber Pangan Lampung', referenceNumber: 'PO-LQBS-2026-001', officerName: 'Ustadz Dwi Saputra', condition: 'BAIK', notes: 'Pengadaan rutin bulanan dapur', transactionDate: daysAgoIso(3, 10, 0) },
    { id: uid(), transactionNumber: `TRX-OUT-${d1}-001`, type: 'OUT' as const, sourceWarehouseId: whDapurId, itemId: i3, itemName: 'Beras Premium 25kg', quantity: 6, unitPrice: 345000, unitName: 'Dapur', requesterName: 'Ustadzah Siti Maryam', officerName: 'Ustadz Dwi Saputra', notes: 'Distribusi masak pekan ke-3', transactionDate: daysAgoIso(1, 6, 30) },
    { id: uid(), transactionNumber: `TRX-IN-${d1}-002`, type: 'IN' as const, targetWarehouseId: whUtamaId, itemId: i1, itemName: 'Kertas HVS A4 80gsm', quantity: 25, unitPrice: 54000, supplierName: 'Toko Sinar ATK Bandar Lampung', officerName: 'Ustadz Dwi Saputra', condition: 'BAIK', notes: 'Persediaan cetak ujian', transactionDate: daysAgoIso(1, 9, 0) },
    { id: uid(), transactionNumber: `TRX-OUT-${d0}-001`, type: 'OUT' as const, sourceWarehouseId: whSekolahId, itemId: i2, itemName: 'Spidol Whiteboard Hitam', quantity: 12, unitPrice: 8500, unitName: 'Pendidikan', requesterName: 'Ustadz Hendra Kurniawan', officerName: 'Ustadz Dwi Saputra', notes: 'Distribusi ruang kelas SMP & SMK', transactionDate: daysAgoIso(0, 7, 45) },
  ];

  // Supply requests
  const supplyRequests = [
    {
      id: uid(),
      requestNumber: `REQ-LQBS-${d0}-001`,
      unitId: unitAsramaId,
      unitName: 'Asrama',
      requesterName: 'Ustadz Ahmad Fauzan',
      priority: 'TINGGI' as const,
      purpose: 'Pembersihan menyeluruh kamar asrama putra & putri menjelang kunjungan wali santri.',
      neededDate: daysAheadDate(2),
      status: 'MENUNGGU_PERSETUJUAN' as const,
      items: [
        { itemId: i5, itemName: 'Cairan Pembersih Lantai 1L', unit: 'Botol', requestedQty: 15, approvedQty: 0, fulfilledQty: 0 },
        { itemId: i8, itemName: 'Lampu LED 18W Putih', unit: 'Pcs', requestedQty: 8, approvedQty: 0, fulfilledQty: 0 },
      ],
      notes: 'Mohon diprioritaskan sebelum akhir pekan.',
      requestDate: daysAgoIso(0, 8, 10),
    },
    {
      id: uid(),
      requestNumber: `REQ-LQBS-${d1}-002`,
      unitId: unitPendidikanId,
      unitName: 'Pendidikan',
      requesterName: 'Ustadz Hendra Kurniawan',
      priority: 'NORMAL' as const,
      purpose: 'Pengadaan kertas modul tahfidz dan ujian bilingual SMK IT.',
      neededDate: daysAheadDate(4),
      status: 'DISETUJUI' as const,
      approverName: 'KH. Dr. Abdul Malik, M.Pd.I',
      approvedAt: daysAgoIso(0, 7, 30),
      items: [
        { itemId: i1, itemName: 'Kertas HVS A4 80gsm', unit: 'Rim', requestedQty: 10, approvedQty: 10, fulfilledQty: 0 },
      ],
      requestDate: daysAgoIso(1, 13, 0),
    },
    {
      id: uid(),
      requestNumber: `REQ-LQBS-${d3}-003`,
      unitId: unitDapurId,
      unitName: 'Dapur',
      requesterName: 'Ustadzah Siti Maryam',
      priority: 'MENDESAK' as const,
      purpose: 'Stok minyak goreng dan beras untuk makan siang & malam santri.',
      neededDate: daysAgoIso(2).slice(0, 10),
      status: 'SELESAI' as const,
      approverName: 'KH. Dr. Abdul Malik, M.Pd.I',
      approvedAt: daysAgoIso(3, 11, 0),
      distributedAt: daysAgoIso(2, 8, 0),
      confirmedByUnitAt: daysAgoIso(2, 9, 0),
      items: [
        { itemId: i3, itemName: 'Beras Premium 25kg', unit: 'Karung', requestedQty: 6, approvedQty: 6, fulfilledQty: 6 },
      ],
      requestDate: daysAgoIso(3, 9, 30),
    },
  ];

  // Suppliers
  const sup1 = uid();
  const sup2 = uid();
  const suppliers = [
    { id: sup1, code: 'SUP-001', name: 'CV Sumber Pangan Lampung', address: 'Jl. Soekarno-Hatta No. 45, Bandar Lampung', contactName: 'Pak Hendri', phone: '081272112233', email: 'sales@sumberpanganlampung.id', isActive: true },
    { id: sup2, code: 'SUP-002', name: 'Toko Sinar ATK Bandar Lampung', address: 'Jl. Raden Intan No. 112, Tanjung Karang', contactName: 'Bu Yanti', phone: '081369004455', email: 'sinaratk.bdl@gmail.com', isActive: true },
  ];

  // Purchase orders
  const purchaseOrders = [
    {
      id: uid(),
      poNumber: 'PO-LQBS-2026-001',
      supplierId: sup1,
      supplierName: 'CV Sumber Pangan Lampung',
      orderDate: daysAgoIso(5).slice(0, 10),
      totalAmount: 7440000,
      status: 'DIPESAN' as const,
      paymentStatus: 'DP' as const,
      createdBy: 'Ustadz Dwi Saputra',
      items: [
        { itemId: i3, itemName: 'Beras Premium 25kg', unit: 'Karung', quantity: 20, receivedQty: 0, unitPrice: 345000, subtotal: 6900000 },
        { itemId: i4, itemName: 'Minyak Goreng 2L', unit: 'Pouch', quantity: 15, receivedQty: 0, unitPrice: 36000, subtotal: 540000 },
      ],
      notes: 'Pengiriman dijadwalkan ke Gudang Dapur.',
    },
  ];

  // Stock opnames
  const stockOpnames = [
    {
      id: uid(),
      opnameNumber: `OPN-LQBS-${d1}-001`,
      warehouseId: whSekolahId,
      warehouseName: 'Gudang Perlengkapan Sekolah',
      opnameDate: daysAgoIso(1).slice(0, 10),
      officerName: 'Ustadz Dwi Saputra',
      status: 'MENUNGGU_PERSETUJUAN' as const,
      items: [
        { itemId: i2, itemName: 'Spidol Whiteboard Hitam', unit: 'Pcs', systemQty: 18, physicalQty: 16, difference: -2, reason: '2 spidol habis terpakai saat ujian praktek belum tercatat.' },
      ],
      notes: 'Hasil hitung fisik rutin bulanan.',
    },
  ];

  // Assets
  const assets = [
    {
      id: uid(),
      code: 'AST-LQBS-001',
      name: 'Proyektor Epson EB-X500',
      category: 'Peralatan elektronik',
      brand: 'Epson',
      serialNumber: 'EPS-2025-8812',
      acquisitionYear: 2025,
      acquisitionCost: 6850000,
      location: 'Lab RPL SMK IT',
      unitName: 'Pendidikan',
      condition: 'BAIK' as const,
      status: 'BAIK' as const,
      maintenances: [
        { id: uid(), assetId: '1', maintenanceDate: daysAgoIso(45).slice(0, 10), description: 'Pembersihan filter udara & kalibrasi fokus', cost: 150000, performedBy: 'Tim Sarpras', status: 'SELESAI' as const },
      ],
      transfers: [],
    },
    {
      id: uid(),
      code: 'AST-LQBS-002',
      name: 'Mesin Cuci Commercial 14kg',
      category: 'Perlengkapan asrama',
      brand: 'LG',
      serialNumber: 'LG-WM-44019',
      acquisitionYear: 2024,
      acquisitionCost: 8900000,
      location: 'Laundry Asrama Putra',
      unitName: 'Asrama',
      condition: 'PERLU_PERAWATAN' as const,
      status: 'DALAM_PERBAIKAN' as const,
      maintenances: [
        { id: uid(), assetId: '2', maintenanceDate: daysAgoIso(3).slice(0, 10), description: 'Penggantian selang pembuangan air', cost: 220000, performedBy: 'Teknisi Mitra', status: 'PROSES' as const },
      ],
      transfers: [],
    },
    {
      id: uid(),
      code: 'AST-LQBS-003',
      name: 'Printer Epson EcoTank L3250',
      category: 'Peralatan elektronik',
      brand: 'Epson',
      serialNumber: 'EPS-L3250-902',
      acquisitionYear: 2025,
      acquisitionCost: 3450000,
      location: 'Ruang Tata Usaha',
      unitName: 'Administrasi',
      condition: 'BAIK' as const,
      status: 'BAIK' as const,
      maintenances: [],
      transfers: [],
    },
  ];

  // Notifications
  const notifications = [
    { id: uid(), roleCode: 'PETUGAS_LOGISTIK' as const, category: 'PAKET' as const, title: 'Paket Baru di Gerbang Satpam', message: `Paket LQBS-PKG-${d0}-0001 untuk Muhammad Fatih Al-Ayyubi menunggu dijemput di Pos Gerbang.`, isRead: false, createdAt: daysAgoIso(0, 8, 26) },
    { id: uid(), roleCode: 'SANTRI' as const, studentId: s1Id, category: 'PAKET' as const, title: 'Konfirmasi Penerimaan Paket', message: `Paket LQBS-PKG-${d0}-0002 (Buku) telah diserahkan petugas logistik. Mohon konfirmasi & bubuhkan tanda tangan digital.`, isRead: false, createdAt: daysAgoIso(0, 9, 16) },
    { id: uid(), roleCode: 'PIMPINAN' as const, category: 'LOGISTIK' as const, title: 'Permintaan Barang Menunggu Persetujuan', message: `REQ-LQBS-${d0}-001 dari Unit Asrama menunggu persetujuan pimpinan.`, isRead: false, createdAt: daysAgoIso(0, 8, 12) },
    { id: uid(), roleCode: 'PETUGAS_LOGISTIK' as const, category: 'LOGISTIK' as const, title: 'Stok Di Bawah Batas Minimum', message: '3 barang (Spidol Whiteboard, Minyak Goreng, Pembersih Lantai) berada di bawah stok minimum.', isRead: false, createdAt: daysAgoIso(0, 7, 0) },
    { id: uid(), roleCode: 'ADMIN_PAKET' as const, category: 'PAKET' as const, title: 'Paket Belum Diambil > 7 Hari', message: `LQBS-PKG-${d8}-0001 milik Rayyan Malik Ibrahim telah melewati batas penyimpanan.`, isRead: false, createdAt: daysAgoIso(1, 9, 0) },
  ];

  const settings = {
    schoolName: "Lampung Qur'anic Boarding School",
    academicYear: '2026/2027',
    maxStorageDays: 7,
    outboundModuleEnabled: true,
    inspectionSopText:
      '1. Satpam memeriksa kondisi luar kemasan di gerbang utama.\n2. Paket yang mencurigakan atau segel terbuka wajib dicatat dan difoto tanpa membuka isi paket secara sepihak.\n3. Pembukaan paket hanya dilakukan di hadapan santri atau wali sesuai kebijakan resmi pesantren.\n4. Seluruh serah terima dari Satpam ke Logistik hingga ke Santri wajib tercatat dengan QR Code dan konfirmasi digital.',
    whatsappTemplateReceive:
      'Assalamu’alaikum Wr. Wb. Paket dengan nomor {{nomor_paket}} untuk ananda {{nama_santri}} telah diterima di Pos Satpam LQBS pada {{tanggal}}. Status terbaru dapat dipantau melalui aplikasi LQBS.',
    whatsappTemplateDone:
      'Assalamu’alaikum Wr. Wb. Paket dengan nomor {{nomor_paket}} milik ananda {{nama_santri}} telah diterima dengan baik dan dikonfirmasi selesai pada {{tanggal}}. Jazakumullah khairan.',
    updatedAt: daysAgoIso(0),
  };

  const auditLogs = [
    { id: uid(), actorName: 'Bpk. Hermawan (Pos Gerbang)', actorRole: 'SATPAM', action: 'TERIMA_PAKET', entity: 'packages', entityId: p1Id, description: `Mencatat paket masuk LQBS-PKG-${d0}-0001 dari J&T Express di gerbang utama.`, createdAt: daysAgoIso(0, 8, 25) },
    { id: uid(), actorName: 'Ustadz Dwi Saputra', actorRole: 'PETUGAS_LOGISTIK', action: 'SERAH_TERIMA_LOGISTIK', entity: 'packages', entityId: p2Id, description: `Mengambil paket LQBS-PKG-${d0}-0002 dari pos satpam dan menyimpan di Rak A1.`, createdAt: daysAgoIso(0, 8, 0) },
    { id: uid(), actorName: 'Ustadz Dwi Saputra', actorRole: 'PETUGAS_LOGISTIK', action: 'BARANG_MASUK', entity: 'inventory_transactions', description: 'Mencatat barang masuk Kertas HVS A4 80gsm sejumlah 25 Rim ke Gudang Utama.', createdAt: daysAgoIso(1, 9, 0) },
  ];

  return {
    users,
    units,
    classes,
    students,
    employees,
    couriers,
    storageLocations,
    packages,
    packageHistory,
    packagePickups,
    packageComplaints,
    outboundShipments,
    warehouses,
    itemCategories,
    items,
    inventoryBalances,
    inventoryTransactions,
    supplyRequests,
    suppliers,
    purchaseOrders,
    stockOpnames,
    assets,
    notifications,
    settings,
    auditLogs,
  };
}
