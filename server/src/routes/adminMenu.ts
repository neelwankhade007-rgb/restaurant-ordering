import { Hono } from "hono";
import { requireAdmin, type AdminEnv } from "../auth";
import db from "../database";
import {
  handleRouteError,
  HttpError,
  isNonNegativeInt,
  isPositiveInt,
  parseIdParam,
} from "../helpers";

interface CategoryRow {
  id: number;
  name: string;
  sort_order: number;
  is_active: number;
}

interface MenuItemRow {
  id: number;
  category_id: number;
  name: string;
  description: string | null;
  is_available: number;
  is_quick_add: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface PortionRow {
  id: number;
  menu_item_id: number;
  name: string;
  price_minor: number;
  is_available: number;
  sort_order: number;
}

const adminMenuRoutes = new Hono<AdminEnv>();
adminMenuRoutes.use("*", requireAdmin);

function getFullMenuTree() {
  const categories = db
    .prepare<[], CategoryRow>(
      "SELECT id, name, sort_order, is_active FROM categories ORDER BY sort_order ASC, id ASC"
    )
    .all();

  const items = db
    .prepare<[], MenuItemRow>(
      `SELECT id, category_id, name, description, is_available, is_quick_add, sort_order, created_at, updated_at
       FROM menu_items ORDER BY sort_order ASC, id ASC`
    )
    .all();

  const portions = db
    .prepare<[], PortionRow>(
      `SELECT id, menu_item_id, name, price_minor, is_available, sort_order
       FROM menu_portions ORDER BY sort_order ASC, id ASC`
    )
    .all();

  const portionsByItem = new Map<number, Array<Omit<PortionRow, "is_available"> & { is_available: boolean }>>();
  for (const p of portions) {
    const list = portionsByItem.get(p.menu_item_id) ?? [];
    list.push({ ...p, is_available: p.is_available === 1 });
    portionsByItem.set(p.menu_item_id, list);
  }

  const itemsByCategory = new Map<
    number,
    Array<
      Omit<MenuItemRow, "is_available" | "is_quick_add"> & {
        is_available: boolean;
        is_quick_add: boolean;
        portions: Array<Omit<PortionRow, "is_available"> & { is_available: boolean }>;
      }
    >
  >();
  for (const item of items) {
    const list = itemsByCategory.get(item.category_id) ?? [];
    list.push({
      ...item,
      is_available: item.is_available === 1,
      is_quick_add: item.is_quick_add === 1,
      portions: portionsByItem.get(item.id) ?? [],
    });
    itemsByCategory.set(item.category_id, list);
  }

  return categories.map((cat) => ({
    ...cat,
    is_active: cat.is_active === 1,
    items: itemsByCategory.get(cat.id) ?? [],
  }));
}

// GET /api/admin/menu
adminMenuRoutes.get("/", (c) => {
  return c.json({ categories: getFullMenuTree() });
});

// Categories CRUD
adminMenuRoutes.post("/categories", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (name.length < 1 || name.length > 60) {
    return c.json({ error: "Category name must be 1 to 60 characters." }, 400);
  }
  const sortOrder = raw.sort_order === undefined ? 0 : raw.sort_order;
  if (!isNonNegativeInt(sortOrder)) {
    return c.json({ error: "sort_order must be a non-negative integer." }, 400);
  }
  const isActive = raw.is_active === undefined ? true : raw.is_active;
  if (typeof isActive !== "boolean") {
    return c.json({ error: "is_active must be a boolean." }, 400);
  }

  try {
    db.prepare(
      "INSERT INTO categories (name, sort_order, is_active) VALUES (?, ?, ?)"
    ).run(name, sortOrder, isActive ? 1 : 0);
    return c.json({ categories: getFullMenuTree() }, 201);
  } catch (err) {
    return handleRouteError(c, err, "Could not create category.");
  }
});

adminMenuRoutes.patch("/categories/:id", async (c) => {
  const id = parseIdParam(c.req.param("id"));
  if (!id) return c.json({ error: "Invalid category ID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  try {
    const existing = db
      .prepare<[number], CategoryRow>("SELECT id, name, sort_order, is_active FROM categories WHERE id = ?")
      .get(id);
    if (!existing) throw new HttpError(404, "Category not found.");

    const name = raw.name === undefined ? existing.name : typeof raw.name === "string" ? raw.name.trim() : "";
    if (name.length < 1 || name.length > 60) {
      throw new HttpError(400, "Category name must be 1 to 60 characters.");
    }
    const sortOrder = raw.sort_order === undefined ? existing.sort_order : raw.sort_order;
    if (!isNonNegativeInt(sortOrder)) {
      throw new HttpError(400, "sort_order must be a non-negative integer.");
    }
    const isActive = raw.is_active === undefined ? existing.is_active === 1 : raw.is_active;
    if (typeof isActive !== "boolean") {
      throw new HttpError(400, "is_active must be a boolean.");
    }

    db.prepare(
      "UPDATE categories SET name = ?, sort_order = ?, is_active = ? WHERE id = ?"
    ).run(name, sortOrder, isActive ? 1 : 0, id);

    return c.json({ categories: getFullMenuTree() });
  } catch (err) {
    return handleRouteError(c, err, "Could not update category.");
  }
});

adminMenuRoutes.delete("/categories/:id", (c) => {
  const id = parseIdParam(c.req.param("id"));
  if (!id) return c.json({ error: "Invalid category ID." }, 400);

  try {
    const result = db.prepare("DELETE FROM categories WHERE id = ?").run(id);
    if (result.changes === 0) return c.json({ error: "Category not found." }, 404);
    return c.json({ categories: getFullMenuTree() });
  } catch (err) {
    return handleRouteError(c, err, "Could not delete category.");
  }
});

// Items CRUD
adminMenuRoutes.post("/items", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  if (!isPositiveInt(raw.category_id)) {
    return c.json({ error: "category_id must be a positive integer." }, 400);
  }
  const categoryId = raw.category_id;

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (name.length < 1 || name.length > 80) {
    return c.json({ error: "Item name must be 1 to 80 characters." }, 400);
  }

  let description: string | null = null;
  if (raw.description !== undefined && raw.description !== null && raw.description !== "") {
    if (typeof raw.description !== "string" || raw.description.trim().length > 300) {
      return c.json({ error: "description must be a string up to 300 characters." }, 400);
    }
    description = raw.description.trim();
  }

  const isAvailable = raw.is_available === undefined ? true : raw.is_available;
  const isQuickAdd = raw.is_quick_add === undefined ? false : raw.is_quick_add;
  const sortOrder = raw.sort_order === undefined ? 0 : raw.sort_order;

  if (typeof isAvailable !== "boolean" || typeof isQuickAdd !== "boolean") {
    return c.json({ error: "is_available and is_quick_add must be booleans." }, 400);
  }
  if (!isNonNegativeInt(sortOrder)) {
    return c.json({ error: "sort_order must be a non-negative integer." }, 400);
  }

  try {
    db.transaction(() => {
      const cat = db.prepare<[number], { id: number }>("SELECT id FROM categories WHERE id = ?").get(categoryId);
      if (!cat) throw new HttpError(400, "Selected category does not exist.");

      const res = db
        .prepare(
          `INSERT INTO menu_items (category_id, name, description, is_available, is_quick_add, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(categoryId, name, description, isAvailable ? 1 : 0, isQuickAdd ? 1 : 0, sortOrder);

      const newItemId = Number(res.lastInsertRowid);

      if (Array.isArray(raw.portions) && raw.portions.length > 0) {
        const insertPortion = db.prepare(
          `INSERT INTO menu_portions (menu_item_id, name, price_minor, is_available, sort_order)
           VALUES (?, ?, ?, ?, ?)`
        );
        for (let i = 0; i < raw.portions.length; i++) {
          const p = raw.portions[i] as Record<string, unknown>;
          const pName = typeof p?.name === "string" ? p.name.trim() : "";
          if (pName.length < 1 || pName.length > 40) {
            throw new HttpError(400, `portions[${i}].name must be 1 to 40 characters.`);
          }
          if (!isNonNegativeInt(p?.price_minor)) {
            throw new HttpError(400, `portions[${i}].price_minor must be a non-negative integer in paise.`);
          }
          const pAvail = p.is_available === undefined ? true : p.is_available;
          if (typeof pAvail !== "boolean") {
            throw new HttpError(400, `portions[${i}].is_available must be a boolean.`);
          }
          insertPortion.run(newItemId, pName, p.price_minor, pAvail ? 1 : 0, i);
        }
      }
    })();

    return c.json({ categories: getFullMenuTree() }, 201);
  } catch (err) {
    return handleRouteError(c, err, "Could not create menu item.");
  }
});

adminMenuRoutes.patch("/items/:id", async (c) => {
  const id = parseIdParam(c.req.param("id"));
  if (!id) return c.json({ error: "Invalid item ID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  try {
    const existing = db
      .prepare<[number], MenuItemRow>(
        `SELECT id, category_id, name, description, is_available, is_quick_add, sort_order, created_at, updated_at
         FROM menu_items WHERE id = ?`
      )
      .get(id);
    if (!existing) throw new HttpError(404, "Menu item not found.");

    const categoryId = raw.category_id === undefined ? existing.category_id : raw.category_id;
    if (!isPositiveInt(categoryId)) throw new HttpError(400, "category_id must be a positive integer.");

    const name = raw.name === undefined ? existing.name : typeof raw.name === "string" ? raw.name.trim() : "";
    if (name.length < 1 || name.length > 80) {
      throw new HttpError(400, "Item name must be 1 to 80 characters.");
    }

    let description = existing.description;
    if (raw.description !== undefined) {
      if (raw.description === null || raw.description === "") {
        description = null;
      } else if (typeof raw.description === "string" && raw.description.trim().length <= 300) {
        description = raw.description.trim();
      } else {
        throw new HttpError(400, "description must be a string up to 300 characters.");
      }
    }

    const isAvailable = raw.is_available === undefined ? existing.is_available === 1 : raw.is_available;
    const isQuickAdd = raw.is_quick_add === undefined ? existing.is_quick_add === 1 : raw.is_quick_add;
    const sortOrder = raw.sort_order === undefined ? existing.sort_order : raw.sort_order;

    if (typeof isAvailable !== "boolean" || typeof isQuickAdd !== "boolean") {
      throw new HttpError(400, "is_available and is_quick_add must be booleans.");
    }
    if (!isNonNegativeInt(sortOrder)) {
      throw new HttpError(400, "sort_order must be a non-negative integer.");
    }

    db.prepare(
      `UPDATE menu_items
       SET category_id = ?, name = ?, description = ?, is_available = ?, is_quick_add = ?, sort_order = ?,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`
    ).run(categoryId, name, description, isAvailable ? 1 : 0, isQuickAdd ? 1 : 0, sortOrder, id);

    return c.json({ categories: getFullMenuTree() });
  } catch (err) {
    return handleRouteError(c, err, "Could not update menu item.");
  }
});

adminMenuRoutes.delete("/items/:id", (c) => {
  const id = parseIdParam(c.req.param("id"));
  if (!id) return c.json({ error: "Invalid item ID." }, 400);

  try {
    const result = db.prepare("DELETE FROM menu_items WHERE id = ?").run(id);
    if (result.changes === 0) return c.json({ error: "Menu item not found." }, 404);
    return c.json({ categories: getFullMenuTree() });
  } catch (err) {
    return handleRouteError(c, err, "Could not delete menu item.");
  }
});

// Portions CRUD
adminMenuRoutes.post("/items/:id/portions", async (c) => {
  const itemId = parseIdParam(c.req.param("id"));
  if (!itemId) return c.json({ error: "Invalid item ID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (name.length < 1 || name.length > 40) {
    return c.json({ error: "Portion name must be 1 to 40 characters." }, 400);
  }
  if (!isNonNegativeInt(raw.price_minor)) {
    return c.json({ error: "price_minor must be a non-negative integer in paise." }, 400);
  }
  const isAvailable = raw.is_available === undefined ? true : raw.is_available;
  const sortOrder = raw.sort_order === undefined ? 0 : raw.sort_order;
  if (typeof isAvailable !== "boolean" || !isNonNegativeInt(sortOrder)) {
    return c.json({ error: "Invalid portion availability or sort_order." }, 400);
  }

  try {
    const item = db.prepare<[number], { id: number }>("SELECT id FROM menu_items WHERE id = ?").get(itemId);
    if (!item) throw new HttpError(404, "Menu item not found.");

    db.prepare(
      `INSERT INTO menu_portions (menu_item_id, name, price_minor, is_available, sort_order)
       VALUES (?, ?, ?, ?, ?)`
    ).run(itemId, name, raw.price_minor, isAvailable ? 1 : 0, sortOrder);

    return c.json({ categories: getFullMenuTree() }, 201);
  } catch (err) {
    return handleRouteError(c, err, "Could not create portion.");
  }
});

adminMenuRoutes.patch("/portions/:id", async (c) => {
  const id = parseIdParam(c.req.param("id"));
  if (!id) return c.json({ error: "Invalid portion ID." }, 400);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON request body." }, 400);
  }
  const raw = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  try {
    const existing = db
      .prepare<[number], PortionRow>(
        "SELECT id, menu_item_id, name, price_minor, is_available, sort_order FROM menu_portions WHERE id = ?"
      )
      .get(id);
    if (!existing) throw new HttpError(404, "Portion not found.");

    const name = raw.name === undefined ? existing.name : typeof raw.name === "string" ? raw.name.trim() : "";
    if (name.length < 1 || name.length > 40) {
      throw new HttpError(400, "Portion name must be 1 to 40 characters.");
    }
    const priceMinor = raw.price_minor === undefined ? existing.price_minor : raw.price_minor;
    if (!isNonNegativeInt(priceMinor)) {
      throw new HttpError(400, "price_minor must be a non-negative integer in paise.");
    }
    const isAvailable = raw.is_available === undefined ? existing.is_available === 1 : raw.is_available;
    const sortOrder = raw.sort_order === undefined ? existing.sort_order : raw.sort_order;
    if (typeof isAvailable !== "boolean" || !isNonNegativeInt(sortOrder)) {
      throw new HttpError(400, "Invalid portion availability or sort_order.");
    }

    db.prepare(
      `UPDATE menu_portions
       SET name = ?, price_minor = ?, is_available = ?, sort_order = ?
       WHERE id = ?`
    ).run(name, priceMinor, isAvailable ? 1 : 0, sortOrder, id);

    return c.json({ categories: getFullMenuTree() });
  } catch (err) {
    return handleRouteError(c, err, "Could not update portion.");
  }
});

adminMenuRoutes.delete("/portions/:id", (c) => {
  const id = parseIdParam(c.req.param("id"));
  if (!id) return c.json({ error: "Invalid portion ID." }, 400);

  try {
    const result = db.prepare("DELETE FROM menu_portions WHERE id = ?").run(id);
    if (result.changes === 0) return c.json({ error: "Portion not found." }, 404);
    return c.json({ categories: getFullMenuTree() });
  } catch (err) {
    return handleRouteError(c, err, "Could not delete portion.");
  }
});

export default adminMenuRoutes;
