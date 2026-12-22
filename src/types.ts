export type RoleCode =
  | 'SUPER_ADMIN'
  | 'ADMIN_PAKET'
  | 'SATPAM'
  | 'PETUGAS_LOGISTIK'
  | 'PIMPINAN'
  | 'KEPALA_UNIT'
  | 'SANTRI'
  | 'WALI';

export const ROLE_LABELS: Record<RoleCode, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN_PAKET: 'Admin Paket',
  SATPAM: 'Satpam Gerbang',
  PETUGAS_LOGISTIK: 'Petugas Logistik & Gudang',
  PIMPINAN: 'Pimpinan Pesantren',
  KEPALA_UNIT: 'Kepala Unit',
  SANTRI: 'Santri / Siswa',
  WALI: 'Orang Tua / Wali',
};

export type PackageStatus =
  | 'DITERIMA'
  | 'MENUNGGU_VERIFIKASI'
  | 'TERVERIFIKASI'
  | 'DISIMPAN'
  | 'MENUNGGU_PENGAMBILAN'
  | 'SIAP_DISERAHKAN'
  | 'SUDAH_DIAMBIL'
  | 'BERMASALAH'
  | 'DIKEMBALIKAN'
  | 'DIBATALKAN';

export type WorkflowStage =
  | 'SATPAM_RECEIVED'
  | 'LOGISTICS_PICKED_UP'
  | 'LOGISTICS_CONFIRMED'
  | 'STUDENT_CONFIRMED'
  | 'COMPLETED';

export type PackagingCondition =
  | 'BAIK'
  | 'SEDIKIT_RUSAK'
  | 'RUSAK'
  | 'SEGEL_TERBUKA'
  | 'PERLU_PEMERIKSAAN';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  phone?: string;
  roleCode: RoleCode;
  unitId?: string | null;
  unitName?: string | null;
  studentId?: string | null;
  isActive: boolean;
}

export interface StoredUser extends AuthUser {
  passwordHash: string;
  createdAt: string;
}

export interface OrganizationalUnit {
  id: string;
  code: string;
  name: string;
  description: string;
  headName: string;
  isActive: boolean;
}

export interface SchoolClass {
  id: string;
  name: string;
  educationUnit: 'SMP IT' | 'SMK IT';
  level: number;
  homeroom: string;
}

export interface Student {
  id: string;
  nis: string;
  nisn?: string;
  fullName: string;
  gender: 'L' | 'P';
  educationUnit: 'SMP IT' | 'SMK IT';
  className: string;
  dormitory: string;
  roomNumber: string;
  parentName: string;
  parentPhone: string;
  isActive: boolean;
  createdAt: string;
}

export interface Employee {
  id: string;
  nip: string;
  fullName: string;
  position: string;
  unitName: string;
  phone: string;
  email: string;
  isActive: boolean;
}

export interface Courier {
  id: string;
  code: string;
  name: string;
  phone: string;
  isActive: boolean;
}

export interface StorageLocation {
  id: string;
  code: string;
  name: string;
  zone: string;
  capacity: number;
  description: string;
  isActive: boolean;
}

export interface PackageStatusHistory {
  id: string;
  packageId: string;
  previousStatus: string | null;
  newStatus: PackageStatus;
  actorName: string;
  actorRole: string;
  notes: string;
  changedAt: string;
}

export interface PackagePickup {
  id: string;
  packageId: string;
  recipientName: string;
  recipientNis: string;
  handoverOfficer: string;
  pickedUpBy: string;
  isRepresentative: boolean;
  authorizationNote?: string;
  signatureDataUrl?: string;
  notes?: string;
  pickedUpAt: string;
}

export interface PackageComplaint {
  id: string;
  packageId: string;
  packageNumber: string;
  reporterName: string;
  reporterRole: string;
  issueType: 'RUSAK' | 'SALAH_PENERIMA' | 'TIDAK_DITEMUKAN' | 'SEGEL_TERBUKA' | 'LAINNYA';
  description: string;
  status: 'TERBUKA' | 'DIPROSES' | 'ESKALASI' | 'SELESAI';
  resolutionNotes?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface PackageRecord {
  id: string;
  packageNumber: string;
  qrToken: string;
  trackingNumber: string;
  courierName: string;
  deliveryPersonName?: string;
  senderName: string;
  studentId: string;
  recipientName: string;
  recipientNis: string;
  recipientClass: string;
  recipientDormitory: string;
  recipientRoom: string;
  packageType: string;
  size: 'Kecil' | 'Sedang' | 'Besar' | 'Sangat Besar';
  weightKg?: number;
  itemCount: number;
  packagingCondition: PackagingCondition;
  photoUrl?: string;
  storageLocationId?: string;
  storageLocationName?: string;
  status: PackageStatus;
  workflowStage: WorkflowStage;
  securityOfficerName: string;
  logisticsOfficerName?: string;
  receivedAt: string;
  pickedByLogisticsAt?: string;
  handedToStudentAt?: string;
  studentConfirmedAt?: string;
  studentRating?: number;
  studentReview?: string;
  signatureDataUrl?: string;
  notes?: string;
  isEscalated: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OutboundShipment {
  id: string;
  shipmentNumber: string;
  senderName: string;
  recipientName: string;
  address: string;
  recipientPhone: string;
  courierName: string;
  trackingNumber: string;
  shipmentType: string;
  shippingCost: number;
  processedBy: string;
  status: 'DRAFT' | 'SIAP_DIKIRIM' | 'DISERAHKAN_EKSPEDISI' | 'DALAM_PENGIRIMAN' | 'TERKIRIM' | 'GAGAL' | 'DIBATALKAN';
  shippedAt: string;
  notes?: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  location: string;
  managerName: string;
  isActive: boolean;
}

export interface Item {
  id: string;
  code: string;
  name: string;
  categoryName: string;
  unit: string;
  brand?: string;
  description?: string;
  minimumStock: number;
  unitPrice: number;
  condition: 'BAIK' | 'CUKUP' | 'PERLU_GANTI';
  procurementDate?: string;
  expiryDate?: string;
  isActive: boolean;
}

export interface InventoryBalance {
  id: string;
  warehouseId: string;
  itemId: string;
  quantity: number;
  updatedAt: string;
}

export interface InventoryTransaction {
  id: string;
  transactionNumber: string;
  type: 'IN' | 'OUT' | 'TRANSFER' | 'ADJUSTMENT';
  sourceWarehouseId?: string;
  targetWarehouseId?: string;
  itemId: string;
  itemName: string;
  quantity: number;
  unitPrice: number;
  unitName?: string;
  supplierName?: string;
  referenceNumber?: string;
  requesterName?: string;
  officerName: string;
  condition?: string;
  notes?: string;
  transactionDate: string;
}

export interface SupplyRequestItem {
  itemId?: string;
  itemName: string;
  unit: string;
  requestedQty: number;
  approvedQty: number;
  fulfilledQty: number;
}

export interface SupplyRequest {
  id: string;
  requestNumber: string;
  unitId: string;
  unitName: string;
  requesterName: string;
  priority: 'RENDAH' | 'NORMAL' | 'TINGGI' | 'MENDESAK';
  purpose: string;
  neededDate: string;
  status:
    | 'DRAFT'
    | 'DIAJUKAN'
    | 'MENUNGGU_PERSETUJUAN'
    | 'DISETUJUI'
    | 'DITOLAK'
    | 'SEDANG_DISIAPKAN'
    | 'SEBAGIAN_TERPENUHI'
    | 'SUDAH_DIDISTRIBUSIKAN'
    | 'SELESAI';
  items: SupplyRequestItem[];
  rejectionNote?: string;
  approverName?: string;
  approvedAt?: string;
  distributedAt?: string;
  confirmedByUnitAt?: string;
  notes?: string;
  requestDate: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  address: string;
  contactName: string;
  phone: string;
  email: string;
  notes?: string;
  isActive: boolean;
}

export interface PurchaseOrderItem {
  itemId?: string;
  itemName: string;
  unit: string;
  quantity: number;
  receivedQty: number;
  unitPrice: number;
  subtotal: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  orderDate: string;
  totalAmount: number;
  status: 'DRAFT' | 'DIAJUKAN' | 'MENUNGGU_PERSETUJUAN' | 'DISETUJUI' | 'DIPESAN' | 'SEBAGIAN_DITERIMA' | 'SELESAI_DITERIMA' | 'DIBATALKAN';
  paymentStatus: 'BELUM_DIBAYAR' | 'DP' | 'LUNAS';
  createdBy: string;
  items: PurchaseOrderItem[];
  notes?: string;
}

export interface StockOpnameItem {
  itemId: string;
  itemName: string;
  unit: string;
  systemQty: number;
  physicalQty: number;
  difference: number;
  reason?: string;
}

export interface StockOpname {
  id: string;
  opnameNumber: string;
  warehouseId: string;
  warehouseName: string;
  opnameDate: string;
  officerName: string;
  verifiedBy?: string;
  status: 'DRAFT' | 'MENUNGGU_PERSETUJUAN' | 'DISETUJUI';
  items: StockOpnameItem[];
  notes?: string;
  approvedAt?: string;
}

export interface AssetMaintenance {
  id: string;
  assetId: string;
  maintenanceDate: string;
  description: string;
  cost: number;
  performedBy: string;
  status: 'PROSES' | 'SELESAI';
}

export interface AssetTransfer {
  id: string;
  assetId: string;
  fromLocation: string;
  toLocation: string;
  fromUnit: string;
  toUnit: string;
  movedBy: string;
  reason?: string;
  movedAt: string;
}

export interface Asset {
  id: string;
  code: string;
  name: string;
  category: string;
  brand?: string;
  serialNumber?: string;
  acquisitionYear: number;
  acquisitionCost: number;
  location: string;
  unitName: string;
  condition: 'BAIK' | 'PERLU_PERAWATAN' | 'RUSAK';
  status: 'BAIK' | 'PERLU_PERAWATAN' | 'RUSAK' | 'DALAM_PERBAIKAN' | 'TIDAK_DIGUNAKAN';
  maintenances: AssetMaintenance[];
  transfers: AssetTransfer[];
}

export interface NotificationItem {
  id: string;
  userId?: string;
  roleCode?: RoleCode | 'ALL';
  studentId?: string;
  category: 'PAKET' | 'LOGISTIK' | 'SISTEM';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface SchoolSettings {
  schoolName: string;
  academicYear: string;
  maxStorageDays: number;
  outboundModuleEnabled: boolean;
  inspectionSopText: string;
  whatsappTemplateReceive: string;
  whatsappTemplateDone: string;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entity: string;
  entityId?: string;
  description: string;
  createdAt: string;
}

export interface DatabaseState {
  users: StoredUser[];
  units: OrganizationalUnit[];
  classes: SchoolClass[];
  students: Student[];
  employees: Employee[];
  couriers: Courier[];
  storageLocations: StorageLocation[];
  packages: PackageRecord[];
  packageHistory: PackageStatusHistory[];
  packagePickups: PackagePickup[];
  packageComplaints: PackageComplaint[];
  outboundShipments: OutboundShipment[];
  warehouses: Warehouse[];
  itemCategories: string[];
  items: Item[];
  inventoryBalances: InventoryBalance[];
  inventoryTransactions: InventoryTransaction[];
  supplyRequests: SupplyRequest[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  stockOpnames: StockOpname[];
  assets: Asset[];
  notifications: NotificationItem[];
  settings: SchoolSettings;
  auditLogs: AuditLog[];
}
