const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const DEV_USER = "DEV-FACULTY";

async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Dev-User": DEV_USER,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();

    throw new Error(
      `API Error (${response.status}): ${errorText || response.statusText}`
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export interface BackendEquipment {
  id: string;
  name: string;
  category: string;
  tracking_type: "INDIVIDUAL" | "QUANTITY";
  manufacturer?: string | null;
  model_number?: string | null;
  description?: string | null;
  default_location: string;
  purchase_price?: number | null;
  created_at: string;
}

export interface BackendAsset {
  id: string;
  equipment_id: string;
  asset_code: string;
  nfc_tag_id?: string | null;
  serial_number?: string | null;
  location: string;
  availability_status: string;
  condition_status: string;
  maintenance_hold: boolean;
}

export interface BackendStock {
  equipment_id: string;
  quantity: number;
}

export const equipmentAPI = {
  getAll: () =>
    apiRequest<BackendEquipment[]>("/equipment"),

  getById: (id: string) =>
    apiRequest<BackendEquipment>(`/equipment/${id}`),

  create: (data: Partial<BackendEquipment>) =>
    apiRequest<BackendEquipment>("/equipment", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  update: (id: string, data: Partial<BackendEquipment>) =>
    apiRequest<BackendEquipment>(`/equipment/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  getStock: (id: string) =>
    apiRequest<BackendStock>(`/equipment/${id}/stock`),

  adjustStock: (id: string, data: {
    expected_quantity: number;
    change: number;
    reason: string;
  }) =>
    apiRequest<BackendStock>(`/equipment/${id}/stock/adjustments`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
};

export const assetAPI = {
  getAll: () =>
    apiRequest<BackendAsset[]>("/assets"),

  getByEquipment: (equipmentId: string) =>
    apiRequest<BackendAsset[]>(
      `/assets?equipment_id=${encodeURIComponent(equipmentId)}`
    ),

  create: (data: {
    asset_code: string;
    location: string;
    equipment_id: string;
    nfc_tag_id?: string;
    serial_number?: string;
  }) =>
    apiRequest<BackendAsset>("/assets", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  update: (id: string, data: Partial<BackendAsset>) =>
    apiRequest<BackendAsset>(`/assets/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  lookup: (nfcTagId: string) =>
    apiRequest<BackendAsset>(
      `/assets/lookup?nfc_tag_id=${encodeURIComponent(nfcTagId)}`
    ),
};