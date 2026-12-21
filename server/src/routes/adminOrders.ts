import { randomBytes } from "node:crypto";
import { Hono } from "hono";
import { requireAdmin, type AdminEnv } from "../auth";
import db from "../database";
import {
  handleRouteError,
  HttpError,
  isPositiveInt,
  isValidDate,
  isValidPhone,
  parseIdParam,
} from "../helpers";

interface OrderListRow {
  id: number;
  bill_token: string;
  channel: string;
  customer_name: string;
  customer_phone: string | null;
  is_parcel: number;
  status: string;
  business_date: string;
  created_at: string;
  notes: string | null;
  closed_at: string | null;
  closed_by_name: string | null;
  total_minor: number;
  paid_minor: number;
  balance_minor: number;
  bill_status: string;
  pending_count: number;
  served_count: number;
}

interface OrderItemRow {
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

interface PaymentRow {
  id: number;
  order_id: number;
  method: "CASH" | "UPI";
  amount_minor: number;
  reference: string | null;
  recorded_by_name: string | null;
  business_date: string;
  created_at: string;
}

interface OrderEventRow {
  id: number;
  order_id: number;
  event_type: string;
  reason: string | null;
  changed_by_name: string | null;
  changed_at: string;
}

interface PortionLookupRow {
  portion_id: number;
  portion_name: string;
  price_minor: number;
  menu_item_id: number;
  item_name: string;
}

const adminOrdersRoutes = new Hono<AdminEnv>();
adminOrdersRoutes.use("*", requireAdmin);

const selectPortionForAdminStmt = db.prepare<[number], PortionLookupRow>(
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
  "SELECT parcel_charge_minor FROM shop_settings WHERE id = 1"
);

function getOrderDetail(orderId: number) {
  const order = db
    .prepare<[number], OrderListRow>(
      `SELECT
         s.id, s.bill_token, s.channel, s.customer_name, s.customer_phone,
         s.is_parcel, s.status, s.business_date, s.created_at,
         o.notes, o.closed_at,
         cu.username AS closed_by_name,
         s.total_minor, s.paid_minor, s.balance_minor, s.bill_status,
         (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = s.id AND oi.line_kind = 'ITEM' AND oi.line_status = 'PENDING') AS pending_count,
         (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = s.id AND oi.line_kind = 'ITEM' AND oi.line_status = 'SERVED') AS served_count
       FROM order_summary s
       JOIN orders o ON o.id = s.id
       LEFT JOIN admin_users cu ON cu.id = o.closed_by
       WHERE s.id = ?`
    )
    .get(orderId);

  if (!order) return null;

  const items = db
    .prepare<[number], OrderItemRow>(
      `SELECT id, order_id, line_kind, menu_item_id, portion_id, item_name,
              portion_name, unit_price_minor, quantity, line_total_minor,
              line_status, added_at, served_at
       FROM order_items
       WHERE order_id = ?
       ORDER BY id ASC`
    )
    .all(orderId);

  const payments = db
    .prepare<[number], PaymentRow>(
      `SELECT p.id, p.order_id, p.method, p.amount_minor, p.reference,
              u.username AS recorded_by_name, p.business_date, p.created_at
       FROM payments p
       LEFT JOIN admin_users u ON u.id = p.recorded_by
       WHERE p.order_id = ?
       ORDER BY p.id ASC`
    )
    .all(orderId);

  const events = db
    .prepare<[number], OrderEventRow>(
      `SELECT e.id, e.order_id, e.event_type, e.reason,
              u.username AS changed_by_name, e.changed_at
       FROM order_events e
       LEFT JOIN admin_users u ON u.id = e.changed_by
       WHERE e.order_id = ?
       ORDER BY e.id DESC`
    )
    .all(orderId);

  return {
    ...order,
    is_parcel: order.is_parcel === 1,
    items,
    payments,
    events,
  };
}

function validateItemInputs(rawItems: unknown): Array<{ portion_id: number; quantity: number }> {
  if (!Array.isArray(rawItems)) {
    throw new HttpError(400, "items must be an array of { portion_id, quantity }.");
  }

  const merged = new Map<number, number>();
  for (let i = 0; i < rawItems.length; i++) {
    const entry = rawItems[i];
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new HttpError(400, `items[${i}] must be an object.`);
    }
    const obj = entry as Record<string, unknown>;
    if (!isPositiveInt(obj.portion_id)) {
      throw new HttpError(400, `items[${i}].portion_id must be a positive integer.`);
    }
    if (!isPositiveInt(obj.quantity) || obj.quantity > 50) {
      throw new HttpError(400, `items[${i}].quantity must be an integer between 1 and 50.`);
    }
    const combined = (merged.get(obj.portion_id) ?? 0) + obj.quantity;
    if (combined > 50) {
      throw new HttpError(400, `Total quantity for portion_id ${obj.portion_id} cannot exceed 50.`);
    }
    merged.set(obj.portion_id, combined);
  }

  return Array.from(merged.entries()).map(([portion_id, quantity]) => ({
    portion_id,
    quantity,
  }));
}

// GET /api/admin/orders — List with optional filters
adminOrdersRoutes.get("/", (c) => {
  const status = c.req.query("status");
  const channel = c.req.query("channel");
  const date = c.req.query("date");
  const search = c.req.query("search")?.trim();

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (status && ["OPEN", "CLOSED", "CANCELLED"].includes(status)) {
    where.push("s.status = ?");
    params.push(status);
  }
  if (channel && ["SELF", "COUNTER"].includes(channel)) {
    where.push("s.channel = ?");
    params.push(channel);
  }
  if (date) {
    if (!isValidDate(date)) {
      return c.json({ error: "date must be YYYY-MM-DD." }, 400);
    }
    where.push("s.business_date = ?");
    params.push(date);
  }
  if (search) {
    const pattern = `%${search}%`;
    where.push("(s.customer_name LIKE ? OR COALESCE(s.customer_phone, '') LIKE ? OR s.bill_token LIKE ? OR CAST(s.id AS TEXT) = ?)");
    params.push(pattern, pattern, pattern, search);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const rows = db
    .prepare<Array<string | number>, OrderListRow>(
      `SELECT
         s.id, s.bill_token, s.channel, s.customer_name, s.customer_phone,
         s.is_parcel, s.status, s.business_date, s.created_at,
         o.notes, o.closed_at,
         cu.username AS closed_by_name,
         s.total_minor, s.paid_minor, s.balance_minor, s.bill_status,
         (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = s.id AND oi.line_kind = 'ITEM' AND oi.line_status = 'PENDING') AS pending_count,
         (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = s.id AND oi.line_kind = 'ITEM' AND oi.line_status = 'SERVED') AS served_count
       FROM order_summary s
       JOIN orders o ON o.id = s.id
       LEFT JOIN admin_users cu ON cu.id = o.closed_by
       ${whereSql}
       ORDER BY s.id DESC
       LIMIT 200`
    )
    .all(...params);

  return c.json({
    orders: rows.map((row) => ({ ...row, is_parcel: row.is_parcel === 1 })),
  });
});

// GET /api/admin/orders/pending-lines — Open orders for Kitchen view
adminOrdersRoutes.get("/pending-lines", (c) => {
  const openOrders = db
    .prepare<[], { id: number; channel: string; customer_name: string; customer_phone: string | null; is_parcel: number; created_at: string; notes: string | null }>(
      `SELECT id, channel, customer_name, customer_phone, is_parcel, created_at, notes
       FROM orders
       WHERE status = 'OPEN'
       ORDER BY id ASC`
    )
    .all();

  const itemsStmt = db.prepare<[number], OrderItemRow>(
    `SELECT id, order_id, line_kind, menu_item_id, portion_id, item_name,
            portion_name, unit_price_minor, quantity, line_total_minor,
            line_status, added_at, served_at
     FROM order_items
     WHERE order_id = ? AND line_kind = 'ITEM'
     ORDER BY id ASC`
  );

  const orders = openOrders
    .map((order) => ({
      ...order,
      is_parcel: order.is_parcel === 1,
      items: itemsStmt.all(order.id),
    }))
    .filter((order) => order.items.length > 0);

  const pendingLinesCount = orders.reduce(
    (sum, order) =>
      sum + order.items.filter((item) => item.line_status === "PENDING").length,
    0
  );

  return c.json({
    pending_lines_count: pendingLinesCount,
    orders,
  });
});

// GET /api/admin/orders/:id — Full order detail
adminOrdersRoutes.get("/:id", (c) => {
  const orderId = parseIdParam(c.req.param("id"));
  if (!orderId) return c.json({ error: "Invalid order ID." }, 400);

  const detail = getOrderDetail(orderId);
  if (!detail) return c.json({ error: "Order not found." }, 404);

  return c.json({ order: detail });
});

// POST /api/admin/orders — Open new COUNTER order
adminOrdersRoutes.post("/", async (c) => {
  const admin = c.get("admin");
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

  const customerName =
    typeof raw.customer_name === "string" ? raw.customer_name.trim() : "";
  if (customerName.length < 1 || customerName.length > 60) {
    return c.json({ error: "customer_name must be between 1 and 60 characters." }, 400);
  }

  let customerPhone: string | null = null;
  if (raw.customer_phone !== undefined && raw.customer_phone !== null && raw.customer_phone !== "") {
    if (typeof raw.customer_phone !== "string") {
      return c.json({ error: "customer_phone must be a string." }, 400);
    }
    const trimmed = raw.customer_phone.trim();
    if (!isValidPhone(trimmed)) {
      return c.json(
        { error: "customer_phone must be 10 to 15 characters containing only digits and '+'." },
        400
      );
    }
    customerPhone = trimmed;
  }

  let isParcel = false;
  if (raw.is_parcel !== undefined) {
    if (typeof raw.is_parcel !== "boolean") {
      return c.json({ error: "is_parcel must be a boolean." }, 400);
    }
    isParcel = raw.is_parcel;
  }

  let notes: string | null = null;
  if (raw.notes !== undefined && raw.notes !== null && raw.notes !== "") {
    if (typeof raw.notes !== "string" || raw.notes.trim().length > 300) {
      return c.json({ error: "notes must be a string up to 300 characters." }, 400);
    }
    notes = raw.notes.trim();
  }

  try {
    const items = raw.items !== undefined ? validateItemInputs(raw.items) : [];

    const orderId = db.transaction(() => {
      const resolved = items.map((entry) => {
        const portion = selectPortionForAdminStmt.get(entry.portion_id);
        if (!portion) {
          throw new HttpError(
            400,
            `Portion ID ${entry.portion_id} does not exist or is currently unavailable.`
          );
        }
        return { portion, quantity: entry.quantity };
      });

      const billToken = randomBytes(24).toString("base64url");
      const orderRes = db
        .prepare(
          `INSERT INTO orders (bill_token, channel, customer_name, customer_phone, is_parcel, status, notes, created_by)
           VALUES (?, 'COUNTER', ?, ?, ?, 'OPEN', ?, ?)`
        )
        .run(billToken, customerName, customerPhone, isParcel ? 1 : 0, notes, admin.id);

      const newOrderId = Number(orderRes.lastInsertRowid);

      const insertItem = db.prepare(
        `INSERT INTO order_items (order_id, line_kind, menu_item_id, portion_id, item_name, portion_name, unit_price_minor, quantity, line_status, added_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`
      );

      for (const { portion, quantity } of resolved) {
        insertItem.run(
          newOrderId,
          "ITEM",
          portion.menu_item_id,
          portion.portion_id,
          portion.item_name,
          portion.portion_name,
          portion.price_minor,
          quantity,
          admin.id
        );
      }

      if (isParcel) {
        const shop = selectShopParcelStmt.get();
        if (shop && shop.parcel_charge_minor > 0) {
          insertItem.run(
            newOrderId,
            "CHARGE",
            null,
            null,
            "Parcel Charge",
            null,
            shop.parcel_charge_minor,
            1,
            admin.id
          );
        }
      }

      db.prepare(
        `INSERT INTO order_events (order_id, event_type, reason, changed_by)
         VALUES (?, 'OPENED', NULL, ?)`
      ).run(newOrderId, admin.id);

      if (isParcel) {
        db.prepare(
          `INSERT INTO order_events (order_id, event_type, reason, changed_by)
           VALUES (?, 'PARCEL_ON', 'Added on counter order open', ?)`
        ).run(newOrderId, admin.id);
      }

      return newOrderId;
    })();

    return c.json({ order: getOrderDetail(orderId) }, 201);
  } catch (err) {
    return handleRouteError(c, err, "Could not create counter order.");
  }
});

// POST /api/admin/orders/:id/items — Add items / quick-adds to an open order
adminOrdersRoutes.post("/:id/items", async (c) => {
  const admin = c.get("admin");
  const orderId = parseIdParam(c.req.param("id"));
  if (!orderId) return c.json({ error: "Invalid order ID." }, 400);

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

  try {
    const rawItems = Array.isArray(raw.items)
      ? raw.items
      : raw.portion_id !== undefined
        ? [{ portion_id: raw.portion_id, quantity: raw.quantity ?? 1 }]
        : null;

    if (!rawItems || rawItems.length === 0) {
      throw new HttpError(400, "Provide items array or portion_id and quantity.");
    }

    const items = validateItemInputs(rawItems);

    db.transaction(() => {
      const order = db
        .prepare<[number], { id: number; status: string }>(
          "SELECT id, status FROM orders WHERE id = ?"
        )
        .get(orderId);
      if (!order) throw new HttpError(404, "Order not found.");

      const insertItem = db.prepare(
        `INSERT INTO order_items (order_id, line_kind, menu_item_id, portion_id, item_name, portion_name, unit_price_minor, quantity, line_status, added_by)
         VALUES (?, 'ITEM', ?, ?, ?, ?, ?, ?, 'PENDING', ?)`
      );

      for (const entry of items) {
        const portion = selectPortionForAdminStmt.get(entry.portion_id);
        if (!portion) {
          throw new HttpError(
            400,
            `Portion ID ${entry.portion_id} does not exist or is currently unavailable.`
          );
        }
        insertItem.run(
          orderId,
          portion.menu_item_id,
          portion.portion_id,
          portion.item_name,
          portion.portion_name,
          portion.price_minor,
          entry.quantity,
          admin.id
        );
      }

      db.prepare("UPDATE orders SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(orderId);
    })();

    return c.json({ order: getOrderDetail(orderId) }, 201);
  } catch (err) {
    return handleRouteError(c, err, "Could not add items to order.");
  }
});

// PATCH /api/admin/orders/:id/items/:itemId — Update quantity of pending line
adminOrdersRoutes.patch("/:id/items/:itemId", async (c) => {
  const orderId = parseIdParam(c.req.param("id"));
  const itemId = parseIdParam(c.req.param("itemId"));
  if (!orderId || !itemId) return c.json({ error: "Invalid order or item ID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (!isPositiveInt(raw.quantity) || raw.quantity > 50) {
    return c.json({ error: "quantity must be an integer between 1 and 50." }, 400);
  }
  const quantity = raw.quantity;

  try {
    db.transaction(() => {
      const existing = db
        .prepare<[number, number], { id: number }>(
          "SELECT id FROM order_items WHERE id = ? AND order_id = ?"
        )
        .get(itemId, orderId);
      if (!existing) throw new HttpError(404, "Order item not found.");

      db.prepare("UPDATE order_items SET quantity = ? WHERE id = ? AND order_id = ?").run(
        quantity,
        itemId,
        orderId
      );
      db.prepare("UPDATE orders SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(orderId);
    })();

    return c.json({ order: getOrderDetail(orderId) });
  } catch (err) {
    return handleRouteError(c, err, "Could not update order item.");
  }
});

// DELETE /api/admin/orders/:id/items/:itemId — Remove eligible pending line
adminOrdersRoutes.delete("/:id/items/:itemId", (c) => {
  const orderId = parseIdParam(c.req.param("id"));
  const itemId = parseIdParam(c.req.param("itemId"));
  if (!orderId || !itemId) return c.json({ error: "Invalid order or item ID." }, 400);

  try {
    db.transaction(() => {
      const existing = db
        .prepare<[number, number], { id: number }>(
          "SELECT id FROM order_items WHERE id = ? AND order_id = ?"
        )
        .get(itemId, orderId);
      if (!existing) throw new HttpError(404, "Order item not found.");

      db.prepare("DELETE FROM order_items WHERE id = ? AND order_id = ?").run(itemId, orderId);
      db.prepare("UPDATE orders SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(orderId);
    })();

    return c.json({ order: getOrderDetail(orderId) });
  } catch (err) {
    return handleRouteError(c, err, "Could not remove order item.");
  }
});

// POST /api/admin/orders/:id/items/:itemId/serve — Mark line as SERVED
adminOrdersRoutes.post("/:id/items/:itemId/serve", (c) => {
  const orderId = parseIdParam(c.req.param("id"));
  const itemId = parseIdParam(c.req.param("itemId"));
  if (!orderId || !itemId) return c.json({ error: "Invalid order or item ID." }, 400);

  try {
    db.transaction(() => {
      const existing = db
        .prepare<[number, number], { id: number; line_status: string }>(
          "SELECT id, line_status FROM order_items WHERE id = ? AND order_id = ?"
        )
        .get(itemId, orderId);
      if (!existing) throw new HttpError(404, "Order item not found.");
      if (existing.line_status === "SERVED") {
        throw new HttpError(409, "Item is already marked as served.");
      }

      db.prepare(
        `UPDATE order_items
         SET line_status = 'SERVED',
             served_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ? AND order_id = ?`
      ).run(itemId, orderId);

      db.prepare("UPDATE orders SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(orderId);
    })();

    return c.json({ order: getOrderDetail(orderId) });
  } catch (err) {
    return handleRouteError(c, err, "Could not mark item as served.");
  }
});

// PATCH /api/admin/orders/:id/parcel — Toggle parcel charge on open order
adminOrdersRoutes.patch("/:id/parcel", async (c) => {
  const admin = c.get("admin");
  const orderId = parseIdParam(c.req.param("id"));
  if (!orderId) return c.json({ error: "Invalid order ID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (typeof raw.is_parcel !== "boolean") {
    return c.json({ error: "is_parcel must be a boolean." }, 400);
  }
  const isParcel = raw.is_parcel;

  try {
    db.transaction(() => {
      const order = db
        .prepare<[number], { id: number; status: string; is_parcel: number }>(
          "SELECT id, status, is_parcel FROM orders WHERE id = ?"
        )
        .get(orderId);
      if (!order) throw new HttpError(404, "Order not found.");
      if (order.status !== "OPEN") {
        throw new HttpError(409, "Bill is not open.");
      }

      const existingCharge = db
        .prepare<[number], { id: number; line_status: string; unit_price_minor: number }>(
          `SELECT id, line_status, unit_price_minor
           FROM order_items
           WHERE order_id = ? AND line_kind = 'CHARGE' AND item_name = 'Parcel Charge'
           ORDER BY id DESC LIMIT 1`
        )
        .get(orderId);

      const shop = selectShopParcelStmt.get();
      const configuredCharge = shop?.parcel_charge_minor ?? 0;

      if (isParcel) {
        if (!existingCharge && configuredCharge > 0) {
          db.prepare(
            `INSERT INTO order_items (order_id, line_kind, menu_item_id, portion_id, item_name, portion_name, unit_price_minor, quantity, line_status, added_by)
             VALUES (?, 'CHARGE', NULL, NULL, 'Parcel Charge', NULL, ?, 1, 'PENDING', ?)`
          ).run(orderId, configuredCharge, admin.id);
        } else if (existingCharge && existingCharge.unit_price_minor !== configuredCharge) {
          db.prepare("UPDATE order_items SET unit_price_minor = ? WHERE id = ?").run(
            configuredCharge,
            existingCharge.id
          );
          db.prepare(
            `INSERT INTO order_events (order_id, event_type, reason, changed_by)
             VALUES (?, 'PARCEL_CHARGE_CHANGED', ?, ?)`
          ).run(orderId, `Updated parcel charge to ${configuredCharge} paise`, admin.id);
        }

        db.prepare(
          "UPDATE orders SET is_parcel = 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
        ).run(orderId);

        if (order.is_parcel === 0) {
          db.prepare(
            `INSERT INTO order_events (order_id, event_type, reason, changed_by)
             VALUES (?, 'PARCEL_ON', NULL, ?)`
          ).run(orderId, admin.id);
        }
      } else {
        if (existingCharge) {
          db.prepare("DELETE FROM order_items WHERE id = ?").run(existingCharge.id);
        }
        db.prepare(
          "UPDATE orders SET is_parcel = 0, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
        ).run(orderId);

        if (order.is_parcel === 1) {
          db.prepare(
            `INSERT INTO order_events (order_id, event_type, reason, changed_by)
             VALUES (?, 'PARCEL_OFF', NULL, ?)`
          ).run(orderId, admin.id);
        }
      }
    })();

    return c.json({ order: getOrderDetail(orderId) });
  } catch (err) {
    return handleRouteError(c, err, "Could not update parcel setting.");
  }
});

// POST /api/admin/orders/:id/notes — Save note and log NOTE event
adminOrdersRoutes.post("/:id/notes", async (c) => {
  const admin = c.get("admin");
  const orderId = parseIdParam(c.req.param("id"));
  if (!orderId) return c.json({ error: "Invalid order ID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const note = typeof raw.note === "string" ? raw.note.trim() : "";
  if (note.length === 0 || note.length > 200) {
    return c.json({ error: "note must be between 1 and 200 characters." }, 400);
  }

  try {
    db.transaction(() => {
      const order = db.prepare<[number], { id: number }>("SELECT id FROM orders WHERE id = ?").get(orderId);
      if (!order) throw new HttpError(404, "Order not found.");

      db.prepare(
        "UPDATE orders SET notes = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
      ).run(note, orderId);

      db.prepare(
        `INSERT INTO order_events (order_id, event_type, reason, changed_by)
         VALUES (?, 'NOTE', ?, ?)`
      ).run(orderId, note, admin.id);
    })();

    return c.json({ order: getOrderDetail(orderId) });
  } catch (err) {
    return handleRouteError(c, err, "Could not save note.");
  }
});

// POST /api/admin/orders/:id/payments — Record CASH or UPI payment
adminOrdersRoutes.post("/:id/payments", async (c) => {
  const admin = c.get("admin");
  const orderId = parseIdParam(c.req.param("id"));
  if (!orderId) return c.json({ error: "Invalid order ID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  if (raw.method !== "CASH" && raw.method !== "UPI") {
    return c.json({ error: "method must be CASH or UPI." }, 400);
  }
  if (!isPositiveInt(raw.amount_minor)) {
    return c.json({ error: "amount_minor must be a positive integer in paise." }, 400);
  }

  let reference: string | null = null;
  if (raw.reference !== undefined && raw.reference !== null && raw.reference !== "") {
    if (typeof raw.reference !== "string" || raw.reference.trim().length > 60) {
      return c.json({ error: "reference must be a string up to 60 characters." }, 400);
    }
    reference = raw.reference.trim();
  }

  try {
    db.transaction(() => {
      const order = db.prepare<[number], { id: number }>("SELECT id FROM orders WHERE id = ?").get(orderId);
      if (!order) throw new HttpError(404, "Order not found.");

      db.prepare(
        `INSERT INTO payments (order_id, method, amount_minor, reference, recorded_by)
         VALUES (?, ?, ?, ?, ?)`
      ).run(orderId, raw.method, raw.amount_minor, reference, admin.id);

      db.prepare("UPDATE orders SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?").run(orderId);
    })();

    return c.json({ order: getOrderDetail(orderId) }, 201);
  } catch (err) {
    return handleRouteError(c, err, "Could not record payment.");
  }
});

// POST /api/admin/orders/:id/close — Close a fully paid bill
adminOrdersRoutes.post("/:id/close", (c) => {
  const admin = c.get("admin");
  const orderId = parseIdParam(c.req.param("id"));
  if (!orderId) return c.json({ error: "Invalid order ID." }, 400);

  try {
    db.transaction(() => {
      const order = db
        .prepare<[number], { id: number; status: string }>("SELECT id, status FROM orders WHERE id = ?")
        .get(orderId);
      if (!order) throw new HttpError(404, "Order not found.");
      if (order.status !== "OPEN") {
        throw new HttpError(409, "Only open bills can be closed.");
      }

      db.prepare(
        `UPDATE orders
         SET status = 'CLOSED',
             closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
             closed_by = ?,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`
      ).run(admin.id, orderId);

      db.prepare(
        `INSERT INTO order_events (order_id, event_type, reason, changed_by)
         VALUES (?, 'CLOSED', NULL, ?)`
      ).run(orderId, admin.id);
    })();

    return c.json({ order: getOrderDetail(orderId) });
  } catch (err) {
    return handleRouteError(c, err, "Could not close bill.");
  }
});

// POST /api/admin/orders/:id/reopen — Reopen a CLOSED bill (never CANCELLED)
adminOrdersRoutes.post("/:id/reopen", async (c) => {
  const admin = c.get("admin");
  const orderId = parseIdParam(c.req.param("id"));
  if (!orderId) return c.json({ error: "Invalid order ID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    body = {};
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const reason = typeof raw.reason === "string" ? raw.reason.trim() : "";
  if (reason.length < 1 || reason.length > 200) {
    return c.json({ error: "A reason (1 to 200 characters) is required to reopen a bill." }, 400);
  }

  try {
    db.transaction(() => {
      const order = db
        .prepare<[number], { id: number; status: string }>("SELECT id, status FROM orders WHERE id = ?")
        .get(orderId);
      if (!order) throw new HttpError(404, "Order not found.");
      if (order.status === "OPEN") {
        throw new HttpError(409, "Bill is already open.");
      }

      db.prepare(
        `UPDATE orders
         SET status = 'OPEN',
             closed_at = NULL,
             closed_by = NULL,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`
      ).run(orderId);

      db.prepare(
        `INSERT INTO order_events (order_id, event_type, reason, changed_by)
         VALUES (?, 'REOPENED', ?, ?)`
      ).run(orderId, reason, admin.id);
    })();

    return c.json({ order: getOrderDetail(orderId) });
  } catch (err) {
    return handleRouteError(c, err, "Could not reopen bill.");
  }
});

// POST /api/admin/orders/:id/cancel — Cancel an unpaid bill
adminOrdersRoutes.post("/:id/cancel", async (c) => {
  const admin = c.get("admin");
  const orderId = parseIdParam(c.req.param("id"));
  if (!orderId) return c.json({ error: "Invalid order ID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    body = {};
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  let reason: string | null = null;
  if (raw.reason !== undefined && raw.reason !== null && raw.reason !== "") {
    if (typeof raw.reason !== "string" || raw.reason.trim().length > 200) {
      return c.json({ error: "reason must be a string up to 200 characters." }, 400);
    }
    reason = raw.reason.trim();
  }

  try {
    db.transaction(() => {
      const order = db
        .prepare<[number], { id: number; status: string }>("SELECT id, status FROM orders WHERE id = ?")
        .get(orderId);
      if (!order) throw new HttpError(404, "Order not found.");
      if (order.status === "CANCELLED") {
        throw new HttpError(409, "Bill is already cancelled.");
      }

      db.prepare(
        `UPDATE orders
         SET status = 'CANCELLED',
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`
      ).run(orderId);

      db.prepare(
        `INSERT INTO order_events (order_id, event_type, reason, changed_by)
         VALUES (?, 'CANCELLED', ?, ?)`
      ).run(orderId, reason, admin.id);
    })();

    return c.json({ order: getOrderDetail(orderId) });
  } catch (err) {
    return handleRouteError(c, err, "Could not cancel bill.");
  }
});

export default adminOrdersRoutes;
