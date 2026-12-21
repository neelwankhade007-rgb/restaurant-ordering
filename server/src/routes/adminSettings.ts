import { Hono } from "hono";
import { requireAdmin, type AdminEnv } from "../auth";
import db from "../database";
import { handleRouteError, HttpError, isNonNegativeInt } from "../helpers";

interface ShopSettingsRow {
  id: number;
  shop_name: string;
  currency_code: string;
  timezone: string;
  upi_id: string | null;
  upi_payee_name: string | null;
  parcel_charge_minor: number;
  updated_at: string;
}

const adminSettingsRoutes = new Hono<AdminEnv>();
adminSettingsRoutes.use("*", requireAdmin);

adminSettingsRoutes.get("/", (c) => {
  const settings = db
    .prepare<[], ShopSettingsRow>(
      `SELECT id, shop_name, currency_code, timezone, upi_id, upi_payee_name, parcel_charge_minor, updated_at
       FROM shop_settings WHERE id = 1`
    )
    .get();

  if (!settings) {
    return c.json({ error: "Shop settings not found." }, 404);
  }
  return c.json({ settings });
});

adminSettingsRoutes.patch("/", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  try {
    const existing = db
      .prepare<[], ShopSettingsRow>(
        `SELECT id, shop_name, currency_code, timezone, upi_id, upi_payee_name, parcel_charge_minor, updated_at
         FROM shop_settings WHERE id = 1`
      )
      .get();
    if (!existing) throw new HttpError(404, "Shop settings not found.");

    const shopName =
      raw.shop_name === undefined
        ? existing.shop_name
        : typeof raw.shop_name === "string"
          ? raw.shop_name.trim()
          : "";
    if (shopName.length < 1 || shopName.length > 100) {
      throw new HttpError(400, "shop_name must be 1 to 100 characters.");
    }

    const currencyCode =
      raw.currency_code === undefined
        ? existing.currency_code
        : typeof raw.currency_code === "string"
          ? raw.currency_code.trim().toUpperCase()
          : "";
    if (currencyCode.length !== 3) {
      throw new HttpError(400, "currency_code must be a 3-letter ISO code (e.g. INR).");
    }

    const timezone =
      raw.timezone === undefined
        ? existing.timezone
        : typeof raw.timezone === "string"
          ? raw.timezone.trim()
          : "";
    if (!timezone || timezone.length > 60) {
      throw new HttpError(400, "timezone must be a valid non-empty string.");
    }

    let upiId = existing.upi_id;
    if (raw.upi_id !== undefined) {
      if (raw.upi_id === null || raw.upi_id === "") {
        upiId = null;
      } else if (typeof raw.upi_id === "string" && raw.upi_id.trim().length <= 100) {
        upiId = raw.upi_id.trim();
      } else {
        throw new HttpError(400, "upi_id must be a string up to 100 characters.");
      }
    }

    let upiPayeeName = existing.upi_payee_name;
    if (raw.upi_payee_name !== undefined) {
      if (raw.upi_payee_name === null || raw.upi_payee_name === "") {
        upiPayeeName = null;
      } else if (typeof raw.upi_payee_name === "string" && raw.upi_payee_name.trim().length <= 100) {
        upiPayeeName = raw.upi_payee_name.trim();
      } else {
        throw new HttpError(400, "upi_payee_name must be a string up to 100 characters.");
      }
    }

    const parcelChargeMinor =
      raw.parcel_charge_minor === undefined ? existing.parcel_charge_minor : raw.parcel_charge_minor;
    if (!isNonNegativeInt(parcelChargeMinor)) {
      throw new HttpError(400, "parcel_charge_minor must be a non-negative integer in paise.");
    }

    db.prepare(
      `UPDATE shop_settings
       SET shop_name = ?, currency_code = ?, timezone = ?, upi_id = ?, upi_payee_name = ?,
           parcel_charge_minor = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = 1`
    ).run(shopName, currencyCode, timezone, upiId, upiPayeeName, parcelChargeMinor);

    const updated = db
      .prepare<[], ShopSettingsRow>(
        `SELECT id, shop_name, currency_code, timezone, upi_id, upi_payee_name, parcel_charge_minor, updated_at
         FROM shop_settings WHERE id = 1`
      )
      .get();

    return c.json({ settings: updated });
  } catch (err) {
    return handleRouteError(c, err, "Could not update shop settings.");
  }
});

export default adminSettingsRoutes;
