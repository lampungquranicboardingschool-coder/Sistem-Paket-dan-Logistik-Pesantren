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

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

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

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba kembali.',
      0
    );
  }

  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await res.json().catch(() => ({})) : {};

  if (!res.ok) {
    if (data && typeof data === 'object' && typeof (data as { error?: unknown }).error === 'string') {
      throw new ApiError((data as { error: string }).error, res.status);
    }
    if (res.status === 404 || res.status === 405) {
      throw new ApiError(
        'Layanan login belum siap merespons. Silakan muat ulang halaman dan coba lagi.',
        res.status
      );
    }
    if (res.status >= 500) {
      throw new ApiError(
        'Server sedang mengalami gangguan sementara. Silakan coba lagi sebentar.',
        res.status
      );
    }
    throw new ApiError(`Permintaan gagal diproses (kode ${res.status}).`, res.status);
  }

  if (!isJson) {
    throw new ApiError(
      'Respon server tidak sesuai format. Silakan muat ulang halaman lalu coba kembali.',
      res.status
    );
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
