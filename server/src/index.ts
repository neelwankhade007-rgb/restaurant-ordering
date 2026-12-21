import { serve } from "@hono/node-server";
import { Hono } from "hono";
import db from "./database";
import adminAuthRoutes from "./routes/adminAuth";
import adminMenuRoutes from "./routes/adminMenu";
import adminOrdersRoutes from "./routes/adminOrders";
import adminReportsRoutes from "./routes/adminReports";
import adminSettingsRoutes from "./routes/adminSettings";
import menuRoutes from "./routes/menu";
import ordersRoutes from "./routes/orders";

const app = new Hono();

// Public customer APIs
app.route("/api/menu", menuRoutes);
app.route("/api/orders", ordersRoutes);

// Admin APIs
app.route("/api/admin", adminAuthRoutes);
app.route("/api/admin", adminReportsRoutes);
app.route("/api/admin/orders", adminOrdersRoutes);
app.route("/api/admin/menu", adminMenuRoutes);
app.route("/api/admin/settings", adminSettingsRoutes);

app.get("/", (c) => {
  return c.json({
    status: "success",
    message: "Restaurant backend is running!",
  });
});

app.get("/health", (c) => {
  const ping = db.prepare<[], { ok: number }>("SELECT 1 AS ok").get();

  const shop = db
    .prepare<[], { shop_name: string }>("SELECT shop_name FROM shop_settings WHERE id = 1")
    .get();

  const menu = db
    .prepare<[], { n: number }>("SELECT COUNT(*) AS n FROM menu_items")
    .get();

  return c.json({
    status: "success",
    database: ping,
    shop_name: shop?.shop_name ?? null,
    menu_items: menu?.n ?? 0,
  });
});

const port = Number(process.env.PORT) || 3000;

serve({
  fetch: app.fetch,
  port,
});

console.log(`Backend running at http://localhost:${port}`);