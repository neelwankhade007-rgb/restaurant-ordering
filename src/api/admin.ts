export class AdminApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface AdminUser {
  id: number;
  username: string;
  full_name: string | null;
}

export interface DashboardMetrics {
  sales_today_minor: number;
  food_sales_today_minor: number;
  parcel_sales_today_minor: number;
  orders_today: number;
  open_orders: number;
  closed_orders_today: number;
  pending_lines_count: number;
  outstanding_balance_minor: number;
  income_today_minor: number;
  cash_today_minor: number;
  upi_today_minor: number;
}

export interface OrderSummaryItem {
  id: number;
  bill_token: string;
  channel: "SELF" | "COUNTER";
  customer_name: string;
  customer_phone: string | null;
  is_parcel: boolean;
  status: "OPEN" | "CLOSED" | "CANCELLED";
  bill_status: "EMPTY" | "UNPAID" | "PARTIAL" | "PAID" | "CANCELLED";
  business_date: string;
  created_at: string;
  notes?: string | null;
  closed_at?: string | null;
  closed_by_name?: string | null;
  total_minor: number;
  paid_minor: number;
  balance_minor: number;
  pending_count?: number;
  served_count?: number;
}

export interface AdminOrderItem {
  id: number;
  order_id: number;
  line_kind: "ITEM" | "CHARGE";
  menu_item_id: number | null;
  portion_id: number | null;
  item_name: string;
  portion_name: string | null;
  unit_price_minor: number;
  quantity: number;
  line_total_minor: number;
  line_status: "PENDING" | "SERVED";
  added_at: string;
  served_at: string | null;
}

export interface AdminPayment {
  id: number;
  order_id: number;
  method: "CASH" | "UPI";
  amount_minor: number;
  reference: string | null;
  recorded_by_name: string | null;
  business_date: string;
  created_at: string;
}

export interface AdminOrderEvent {
  id: number;
  order_id: number;
  event_type: string;
  reason: string | null;
  changed_by_name: string | null;
  changed_at: string;
}

export interface AdminOrderDetail extends OrderSummaryItem {
  items: AdminOrderItem[];
  payments: AdminPayment[];
  events: AdminOrderEvent[];
}

export interface KitchenOrder {
  id: number;
  channel: "SELF" | "COUNTER";
  customer_name: string;
  customer_phone: string | null;
  is_parcel: boolean;
  created_at: string;
  notes: string | null;
  items: AdminOrderItem[];
}

export interface AdminMenuPortion {
  id: number;
  menu_item_id: number;
  name: string;
  price_minor: number;
  is_available: boolean;
  sort_order: number;
}

export interface AdminMenuItem {
  id: number;
  category_id: number;
  name: string;
  description: string | null;
  is_available: boolean;
  is_quick_add: boolean;
  sort_order: number;
  portions: AdminMenuPortion[];
}

export interface AdminMenuCategory {
  id: number;
  name: string;
  sort_order: number;
  is_active: boolean;
  items: AdminMenuItem[];
}

export interface ShopSettings {
  id: number;
  shop_name: string;
  currency_code: string;
  timezone: string;
  upi_id: string | null;
  upi_payee_name: string | null;
  parcel_charge_minor: number;
  updated_at: string;
}

export interface ReportsResponse {
  range: { from: string | null; to: string | null };
  timezone: string;
  totals: {
    orders_count: number;
    food_sales_minor: number;
    parcel_sales_minor: number;
    total_sales_minor: number;
    cash_income_minor: number;
    upi_income_minor: number;
    total_income_minor: number;
  };
  daily_sales: Array<{
    business_date: string;
    orders_count: number;
    food_sales_minor: number;
    parcel_sales_minor: number;
    total_sales_minor: number;
  }>;
  daily_income: Array<{
    business_date: string;
    cash_minor: number;
    upi_minor: number;
    total_income_minor: number;
  }>;
  best_sellers: Array<{
    item_name: string;
    portion_name: string | null;
    units_sold: number;
    revenue_minor: number;
  }>;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: "same-origin",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response
  }

  if (!response.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `Request failed (HTTP ${response.status})`;
    throw new AdminApiError(response.status, message);
  }

  return data as T;
}

export function formatRupeesToPaise(input: string): number | null {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

// Auth
export const adminApi = {
  me: () => request<{ admin: AdminUser }>("/api/admin/me"),
  login: (username: string, password: string, remember_me: boolean) =>
    request<{ admin: AdminUser }>("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ username, password, remember_me }),
    }),
  logout: () => request<{ status: string }>("/api/admin/logout", { method: "POST" }),

  // Dashboard & Reports
  dashboard: () =>
    request<{
      business_date: string;
      metrics: DashboardMetrics;
      recent_orders: OrderSummaryItem[];
    }>("/api/admin/dashboard"),
  reports: (from?: string, to?: string) => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const qs = params.toString();
    return request<ReportsResponse>(`/api/admin/reports${qs ? `?${qs}` : ""}`);
  },

  // Orders & Kitchen
  listOrders: (filters?: {
    status?: string;
    channel?: string;
    date?: string;
    search?: string;
  }) => {
    const params = new URLSearchParams();
    if (filters?.status) params.set("status", filters.status);
    if (filters?.channel) params.set("channel", filters.channel);
    if (filters?.date) params.set("date", filters.date);
    if (filters?.search) params.set("search", filters.search);
    const qs = params.toString();
    return request<{ orders: OrderSummaryItem[] }>(
      `/api/admin/orders${qs ? `?${qs}` : ""}`
    );
  },
  getOrder: (id: number) =>
    request<{ order: AdminOrderDetail }>(`/api/admin/orders/${id}`),
  pendingLines: () =>
    request<{ pending_lines_count: number; orders: KitchenOrder[] }>(
      "/api/admin/orders/pending-lines"
    ),
  createCounterOrder: (payload: {
    customer_name: string;
    customer_phone?: string;
    is_parcel?: boolean;
    notes?: string;
    items?: Array<{ portion_id: number; quantity: number }>;
  }) =>
    request<{ order: AdminOrderDetail }>("/api/admin/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  addOrderItems: (
    orderId: number,
    items: Array<{ portion_id: number; quantity: number }>
  ) =>
    request<{ order: AdminOrderDetail }>(`/api/admin/orders/${orderId}/items`, {
      method: "POST",
      body: JSON.stringify({ items }),
    }),
  updateOrderItemQty: (orderId: number, itemId: number, quantity: number) =>
    request<{ order: AdminOrderDetail }>(
      `/api/admin/orders/${orderId}/items/${itemId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ quantity }),
      }
    ),
  removeOrderItem: (orderId: number, itemId: number) =>
    request<{ order: AdminOrderDetail }>(
      `/api/admin/orders/${orderId}/items/${itemId}`,
      { method: "DELETE" }
    ),
  serveOrderItem: (orderId: number, itemId: number) =>
    request<{ order: AdminOrderDetail }>(
      `/api/admin/orders/${orderId}/items/${itemId}/serve`,
      { method: "POST" }
    ),
  toggleParcel: (orderId: number, is_parcel: boolean) =>
    request<{ order: AdminOrderDetail }>(`/api/admin/orders/${orderId}/parcel`, {
      method: "PATCH",
      body: JSON.stringify({ is_parcel }),
    }),
  addNote: (orderId: number, note: string) =>
    request<{ order: AdminOrderDetail }>(`/api/admin/orders/${orderId}/notes`, {
      method: "POST",
      body: JSON.stringify({ note }),
    }),
  recordPayment: (
    orderId: number,
    payload: { method: "CASH" | "UPI"; amount_minor: number; reference?: string }
  ) =>
    request<{ order: AdminOrderDetail }>(`/api/admin/orders/${orderId}/payments`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  closeOrder: (orderId: number) =>
    request<{ order: AdminOrderDetail }>(`/api/admin/orders/${orderId}/close`, {
      method: "POST",
    }),
  reopenOrder: (orderId: number, reason: string) =>
    request<{ order: AdminOrderDetail }>(`/api/admin/orders/${orderId}/reopen`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  cancelOrder: (orderId: number, reason?: string) =>
    request<{ order: AdminOrderDetail }>(`/api/admin/orders/${orderId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),

  // Menu
  getMenu: () => request<{ categories: AdminMenuCategory[] }>("/api/admin/menu"),
  createCategory: (payload: { name: string; sort_order?: number; is_active?: boolean }) =>
    request<{ categories: AdminMenuCategory[] }>("/api/admin/menu/categories", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateCategory: (
    id: number,
    payload: { name?: string; sort_order?: number; is_active?: boolean }
  ) =>
    request<{ categories: AdminMenuCategory[] }>(
      `/api/admin/menu/categories/${id}`,
      { method: "PATCH", body: JSON.stringify(payload) }
    ),
  deleteCategory: (id: number) =>
    request<{ categories: AdminMenuCategory[] }>(
      `/api/admin/menu/categories/${id}`,
      { method: "DELETE" }
    ),
  createItem: (payload: {
    category_id: number;
    name: string;
    description?: string | null;
    is_available?: boolean;
    is_quick_add?: boolean;
    sort_order?: number;
    portions?: Array<{ name: string; price_minor: number; is_available?: boolean }>;
  }) =>
    request<{ categories: AdminMenuCategory[] }>("/api/admin/menu/items", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateItem: (
    id: number,
    payload: {
      category_id?: number;
      name?: string;
      description?: string | null;
      is_available?: boolean;
      is_quick_add?: boolean;
      sort_order?: number;
    }
  ) =>
    request<{ categories: AdminMenuCategory[] }>(`/api/admin/menu/items/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteItem: (id: number) =>
    request<{ categories: AdminMenuCategory[] }>(`/api/admin/menu/items/${id}`, {
      method: "DELETE",
    }),
  createPortion: (
    itemId: number,
    payload: { name: string; price_minor: number; is_available?: boolean; sort_order?: number }
  ) =>
    request<{ categories: AdminMenuCategory[] }>(
      `/api/admin/menu/items/${itemId}/portions`,
      { method: "POST", body: JSON.stringify(payload) }
    ),
  updatePortion: (
    id: number,
    payload: { name?: string; price_minor?: number; is_available?: boolean; sort_order?: number }
  ) =>
    request<{ categories: AdminMenuCategory[] }>(`/api/admin/menu/portions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deletePortion: (id: number) =>
    request<{ categories: AdminMenuCategory[] }>(
      `/api/admin/menu/portions/${id}`,
      { method: "DELETE" }
    ),

  // Settings
  getSettings: () => request<{ settings: ShopSettings }>("/api/admin/settings"),
  updateSettings: (payload: {
    shop_name?: string;
    currency_code?: string;
    timezone?: string;
    upi_id?: string | null;
    upi_payee_name?: string | null;
    parcel_charge_minor?: number;
  }) =>
    request<{ settings: ShopSettings }>("/api/admin/settings", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};
