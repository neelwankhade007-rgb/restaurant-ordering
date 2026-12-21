import { Hono } from "hono";
import db from "../database";

interface ShopSettingsRow {
  shop_name: string;
  currency_code: string;
  timezone: string;
  upi_id: string | null;
  upi_payee_name: string | null;
  parcel_charge_minor: number;
}

interface CategoryRow {
  id: number;
  name: string;
  sort_order: number;
}

interface MenuItemRow {
  id: number;
  category_id: number;
  name: string;
  description: string | null;
  is_quick_add: number;
  sort_order: number;
}

interface PortionRow {
  id: number;
  menu_item_id: number;
  name: string;
  price_minor: number;
  sort_order: number;
}

const menuRoutes = new Hono();

menuRoutes.get("/", (c) => {
  const shop = db
    .prepare<[], ShopSettingsRow>(
      `SELECT shop_name, currency_code, timezone, upi_id, upi_payee_name, parcel_charge_minor
       FROM shop_settings
       WHERE id = 1`
    )
    .get();

  const categories = db
    .prepare<[], CategoryRow>(
      `SELECT id, name, sort_order
       FROM categories
       WHERE is_active = 1
       ORDER BY sort_order ASC, id ASC`
    )
    .all();

  const items = db
    .prepare<[], MenuItemRow>(
      `SELECT id, category_id, name, description, is_quick_add, sort_order
       FROM menu_items
       WHERE is_available = 1
       ORDER BY sort_order ASC, id ASC`
    )
    .all();

  const portions = db
    .prepare<[], PortionRow>(
      `SELECT id, menu_item_id, name, price_minor, sort_order
       FROM menu_portions
       WHERE is_available = 1
       ORDER BY sort_order ASC, id ASC`
    )
    .all();

  const portionsByItem = new Map<number, Array<{ id: number; name: string; price_minor: number }>>();
  for (const p of portions) {
    const list = portionsByItem.get(p.menu_item_id) ?? [];
    list.push({
      id: p.id,
      name: p.name,
      price_minor: p.price_minor,
    });
    portionsByItem.set(p.menu_item_id, list);
  }

  const itemsByCategory = new Map<
    number,
    Array<{
      id: number;
      name: string;
      description: string | null;
      is_quick_add: boolean;
      portions: Array<{ id: number; name: string; price_minor: number }>;
    }>
  >();

  for (const item of items) {
    const itemPortions = portionsByItem.get(item.id) ?? [];
    if (itemPortions.length === 0) continue;

    const list = itemsByCategory.get(item.category_id) ?? [];
    list.push({
      id: item.id,
      name: item.name,
      description: item.description,
      is_quick_add: item.is_quick_add === 1,
      portions: itemPortions,
    });
    itemsByCategory.set(item.category_id, list);
  }

  const menu = categories
    .map((cat) => ({
      id: cat.id,
      name: cat.name,
      items: itemsByCategory.get(cat.id) ?? [],
    }))
    .filter((cat) => cat.items.length > 0);

  return c.json({
    shop: shop ?? null,
    categories: menu,
  });
});

export default menuRoutes;
