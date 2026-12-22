import type {
  Asset,
  AuditLog,
  AuthUser,
  Courier,
  Employee,
  InventoryBalance,
  InventoryTransaction,
  Item,
  NotificationItem,
  OrganizationalUnit,
  OutboundShipment,
  PackageComplaint,
  PackagePickup,
  PackageRecord,
  PackageStatusHistory,
  PurchaseOrder,
  SchoolClass,
  SchoolSettings,
  StockOpname,
  StorageLocation,
  Student,
  Supplier,
  SupplyRequest,
  Warehouse,
} from '../types.ts';

let authTokenInMemory: string | null = null;

export function setAuthToken(token: string | null) {
  authTokenInMemory = token;
}

export function getAuthToken(): string | null {
  return authTokenInMemory;
}

export async function apiRequest<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authTokenInMemory) {
    headers.Authorization = `Bearer ${authTokenInMemory}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Permintaan gagal (${res.status}).`);
  }
  return data as T;
}

export interface BootstrapData {
  user: AuthUser;
  settings: SchoolSettings;
  students: Student[];
  units: OrganizationalUnit[];
  classes: SchoolClass[];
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
  users: AuthUser[];
  auditLogs: AuditLog[];
}
