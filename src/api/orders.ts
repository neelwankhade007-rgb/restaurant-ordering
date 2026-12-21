export interface CreateOrderItemPayload {
  portion_id: number;
  quantity: number;
}

export interface CreateOrderPayload {
  customer_name: string;
  customer_phone: string;
  items: CreateOrderItemPayload[];
  include_parcel_charge: boolean;
}

export interface PublicOrderItem {
  line_kind: "ITEM" | "CHARGE";
  item_name: string;
  portion_name: string | null;
  unit_price_minor: number;
  quantity: number;
  line_total_minor: number;
  line_status: string;
}

export interface PublicOrderResponse {
  bill_token: string;
  channel: string;
  customer_name: string;
  is_parcel: boolean;
  status: string;
  bill_status: string;
  business_date: string;
  created_at: string;
  items: PublicOrderItem[];
  total_minor: number;
  paid_minor: number;
  balance_minor: number;
}

async function readErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = (await response.json()) as { error?: unknown };
    if (typeof data.error === "string" && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Ignore non-JSON error body
  }
  return fallback;
}

export async function createOrder(
  payload: CreateOrderPayload
): Promise<PublicOrderResponse> {
  const response = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, `Could not place order (HTTP ${response.status}).`)
    );
  }

  return (await response.json()) as PublicOrderResponse;
}

export async function fetchOrderByToken(
  billToken: string,
  signal?: AbortSignal
): Promise<PublicOrderResponse> {
  const response = await fetch(
    `/api/orders/${encodeURIComponent(billToken)}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error(
      await readErrorMessage(response, `Could not load bill (HTTP ${response.status}).`)
    );
  }

  return (await response.json()) as PublicOrderResponse;
}
