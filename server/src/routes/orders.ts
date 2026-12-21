import { randomBytes } from "node:crypto";
import { Hono } from "hono";
import db from "../database";

interface CreateOrderItemInput {
  portion_id: number;
  quantity: number;
}

interface PortionLookupRow {
  portion_id: number;
  portion_name: string;
  price_minor: number;
  menu_item_id: number;
  item_name: string;
}

interface OrderSummaryRow {
  id: number;
  bill_token: string;
  channel: string;
  customer_name: string;
  customer_phone: string | null;
  is_parcel: number;
  status: string;
  business_date: string;
  created_at: string;
  total_minor: number;
  paid_minor: number;
  balance_minor: number;
  bill_status: string;
}

interface OrderItemRow {
  id: number;
  line_kind: "ITEM" | "CHARGE";
  menu_item_id: number | null;
  portion_id: number | null;
  item_name: string;
  portion_name: string | null;
  unit_price_minor: number;
  quantity: number;
  line_total_minor: number;
  line_status: string;
}

class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const PHONE_REGEX = /^[0-9+]+$/;

const ordersRoutes = new Hono();

const selectPortionStmt = db.prepare<[number], PortionLookupRow>(
  `SELECT
     mp.id AS portion_id,
     mp.name AS portion_name,
     mp.price_minor,
     mi.id AS menu_item_id,
     mi.name AS item_name
   FROM menu_portions mp
   JOIN menu_items mi ON mi.id = mp.menu_item_id
   JOIN categories c ON c.id = mi.category_id
   WHERE mp.id = ?
     AND mp.is_available = 1
     AND mi.is_available = 1
     AND c.is_active = 1`
);

const selectShopParcelStmt = db.prepare<[], { parcel_charge_minor: number }>(
  `SELECT parcel_charge_minor FROM shop_settings WHERE id = 1`
);

const insertOrderStmt = db.prepare(
  `INSERT INTO orders (
     bill_token,
     channel,
     customer_name,
     customer_phone,
     is_parcel,
     status,
     created_by
   ) VALUES (?, 'SELF', ?, ?, ?, 'OPEN', NULL)`
);

const insertOrderItemStmt = db.prepare(
  `INSERT INTO order_items (
     order_id,
     line_kind,
     menu_item_id,
     portion_id,
     item_name,
     portion_name,
     unit_price_minor,
     quantity,
     line_status,
     added_by
   ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', NULL)`
);

const insertOrderEventStmt = db.prepare(
  `INSERT INTO order_events (order_id, event_type, reason, changed_by)
   VALUES (?, 'OPENED', NULL, NULL)`
);

const selectOrderSummaryStmt = db.prepare<[number], OrderSummaryRow>(
  `SELECT id, bill_token, channel, customer_name, customer_phone, is_parcel,
          status, business_date, created_at, total_minor, paid_minor,
          balance_minor, bill_status
   FROM order_summary
   WHERE id = ?`
);

const selectOrderSummaryByTokenStmt = db.prepare<[string], OrderSummaryRow>(
  `SELECT id, bill_token, channel, customer_name, customer_phone, is_parcel,
          status, business_date, created_at, total_minor, paid_minor,
          balance_minor, bill_status
   FROM order_summary
   WHERE bill_token = ?`
);

const selectPublicOrderItemsStmt = db.prepare<
  [number],
  Omit<OrderItemRow, "id" | "menu_item_id" | "portion_id">
>(
  `SELECT line_kind, item_name, portion_name, unit_price_minor,
          quantity, line_total_minor, line_status
   FROM order_items
   WHERE order_id = ?
   ORDER BY id ASC`
);

const selectOrderItemsStmt = db.prepare<[number], OrderItemRow>(
  `SELECT id, line_kind, menu_item_id, portion_id, item_name, portion_name,
          unit_price_minor, quantity, line_total_minor, line_status
   FROM order_items
   WHERE order_id = ?
   ORDER BY id ASC`
);

const createSelfOrderTx = db.transaction(
  (
    customerName: string,
    customerPhone: string,
    items: CreateOrderItemInput[],
    includeParcelCharge: boolean
  ) => {
    const resolvedItems: Array<{ row: PortionLookupRow; quantity: number }> = [];

    for (const entry of items) {
      const row = selectPortionStmt.get(entry.portion_id);
      if (!row) {
        throw new ValidationError(
          `Portion ID ${entry.portion_id} does not exist or is currently unavailable.`
        );
      }
      resolvedItems.push({ row, quantity: entry.quantity });
    }

    let parcelChargeMinor = 0;
    if (includeParcelCharge) {
      const shop = selectShopParcelStmt.get();
      if (!shop) {
        throw new Error("Shop settings not found");
      }
      parcelChargeMinor = shop.parcel_charge_minor;
    }

    const billToken = randomBytes(24).toString("base64url");
    const orderResult = insertOrderStmt.run(
      billToken,
      customerName,
      customerPhone,
      includeParcelCharge ? 1 : 0
    );
    const orderId = Number(orderResult.lastInsertRowid);

    for (const { row, quantity } of resolvedItems) {
      insertOrderItemStmt.run(
        orderId,
        "ITEM",
        row.menu_item_id,
        row.portion_id,
        row.item_name,
        row.portion_name,
        row.price_minor,
        quantity
      );
    }

    if (includeParcelCharge && parcelChargeMinor > 0) {
      insertOrderItemStmt.run(
        orderId,
        "CHARGE",
        null,
        null,
        "Parcel Charge",
        null,
        parcelChargeMinor,
        1
      );
    }

    insertOrderEventStmt.run(orderId);

    const summary = selectOrderSummaryStmt.get(orderId);
    const orderItems = selectOrderItemsStmt.all(orderId);

    return { summary, orderItems };
  }
);

ordersRoutes.get("/:bill_token", (c) => {
  c.header("Cache-Control", "no-store");

  const billToken = c.req.param("bill_token").trim();
  if (!billToken || billToken.length > 128) {
    return c.json({ error: "Bill not found." }, 404);
  }

  try {
    const summary = selectOrderSummaryByTokenStmt.get(billToken);
    if (!summary) {
      return c.json({ error: "Bill not found." }, 404);
    }

    const items = selectPublicOrderItemsStmt.all(summary.id);

    return c.json({
      bill_token: summary.bill_token,
      channel: summary.channel,
      customer_name: summary.customer_name,
      is_parcel: summary.is_parcel === 1,
      status: summary.status,
      bill_status: summary.bill_status,
      business_date: summary.business_date,
      created_at: summary.created_at,
      items,
      total_minor: summary.total_minor,
      paid_minor: summary.paid_minor,
      balance_minor: summary.balance_minor,
    });
  } catch {
    return c.json({ error: "Could not load bill." }, 500);
  }
});

ordersRoutes.post("/", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return c.json({ error: "Request body must be a JSON object." }, 400);
  }

  const raw = body as Record<string, unknown>;

  if (typeof raw.customer_name !== "string") {
    return c.json({ error: "customer_name is required and must be a string." }, 400);
  }
  const customerName = raw.customer_name.trim();
  if (customerName.length < 1 || customerName.length > 60) {
    return c.json(
      { error: "customer_name must be between 1 and 60 characters." },
      400
    );
  }

  if (typeof raw.customer_phone !== "string") {
    return c.json({ error: "customer_phone is required and must be a string." }, 400);
  }
  const customerPhone = raw.customer_phone.trim();
  if (
    customerPhone.length < 10 ||
    customerPhone.length > 15 ||
    !PHONE_REGEX.test(customerPhone)
  ) {
    return c.json(
      {
        error:
          "customer_phone must be 10 to 15 characters containing only digits and '+'.",
      },
      400
    );
  }

  let includeParcelCharge = false;
  if (raw.include_parcel_charge !== undefined) {
    if (typeof raw.include_parcel_charge !== "boolean") {
      return c.json(
        { error: "include_parcel_charge must be a boolean if provided." },
        400
      );
    }
    includeParcelCharge = raw.include_parcel_charge;
  }

  if (!Array.isArray(raw.items) || raw.items.length === 0) {
    return c.json(
      { error: "items must be a non-empty array of { portion_id, quantity }." },
      400
    );
  }

  const mergedQuantities = new Map<number, number>();
  for (let i = 0; i < raw.items.length; i++) {
    const entry = raw.items[i];
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      return c.json({ error: `items[${i}] must be an object.` }, 400);
    }

    const itemObj = entry as Record<string, unknown>;
    const portionId = itemObj.portion_id;
    const quantity = itemObj.quantity;

    if (
      typeof portionId !== "number" ||
      !Number.isInteger(portionId) ||
      portionId <= 0
    ) {
      return c.json(
        { error: `items[${i}].portion_id must be a positive integer.` },
        400
      );
    }

    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 50
    ) {
      return c.json(
        { error: `items[${i}].quantity must be an integer between 1 and 50.` },
        400
      );
    }

    const combined = (mergedQuantities.get(portionId) ?? 0) + quantity;
    if (combined > 50) {
      return c.json(
        { error: `Total quantity for portion_id ${portionId} cannot exceed 50.` },
        400
      );
    }
    mergedQuantities.set(portionId, combined);
  }

  const normalizedItems: CreateOrderItemInput[] = Array.from(
    mergedQuantities.entries()
  ).map(([portion_id, quantity]) => ({ portion_id, quantity }));

  try {
    const { summary, orderItems } = createSelfOrderTx(
      customerName,
      customerPhone,
      normalizedItems,
      includeParcelCharge
    );

    if (!summary) {
      return c.json({ error: "Failed to load created order." }, 500);
    }

    return c.json(
      {
        id: summary.id,
        bill_token: summary.bill_token,
        channel: summary.channel,
        customer_name: summary.customer_name,
        customer_phone: summary.customer_phone,
        is_parcel: summary.is_parcel === 1,
        status: summary.status,
        bill_status: summary.bill_status,
        business_date: summary.business_date,
        created_at: summary.created_at,
        items: orderItems,
        total_minor: summary.total_minor,
        paid_minor: summary.paid_minor,
        balance_minor: summary.balance_minor,
      },
      201
    );
  } catch (err) {
    if (err instanceof ValidationError) {
      return c.json({ error: err.message }, 400);
    }
    return c.json({ error: "Could not create order." }, 500);
  }
});

export default ordersRoutes;
