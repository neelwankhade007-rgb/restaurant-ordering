export interface PublicShopSettings {
  shop_name: string;
  currency_code: string;
  timezone: string;
  upi_id: string | null;
  upi_payee_name: string | null;
  parcel_charge_minor: number;
}

export interface MenuPortion {
  id: number;
  name: string;
  price_minor: number;
}

export interface MenuItem {
  id: number;
  name: string;
  description: string | null;
  is_quick_add: boolean;
  portions: MenuPortion[];
}

export interface MenuCategory {
  id: number;
  name: string;
  items: MenuItem[];
}

export interface MenuResponse {
  shop: PublicShopSettings | null;
  categories: MenuCategory[];
}

export function cartKey(itemId: number, portionId: number): string {
  return `${itemId}:${portionId}`;
}

export function formatRupees(amountMinor: number): string {
  const rupees = amountMinor / 100;
  return Number.isInteger(rupees) ? `₹${rupees}` : `₹${rupees.toFixed(2)}`;
}

export async function fetchMenu(signal?: AbortSignal): Promise<MenuResponse> {
  const response = await fetch("/api/menu", { signal });
  if (!response.ok) {
    throw new Error(`Failed to load menu (HTTP ${response.status})`);
  }
  return (await response.json()) as MenuResponse;
}
