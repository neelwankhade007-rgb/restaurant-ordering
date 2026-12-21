import { Hono } from "hono";
import { requireAdmin, type AdminEnv } from "../auth";
import db from "../database";
import { getIstToday, isValidDate } from "../helpers";

interface SalesByDayRow {
  business_date: string;
  orders_count: number;
  food_sales_minor: number;
  parcel_sales_minor: number;
  total_sales_minor: number;
}

interface IncomeByDayRow {
  business_date: string;
  cash_minor: number;
  upi_minor: number;
  total_income_minor: number;
}

interface BestSellerRow {
  item_name: string;
  portion_name: string | null;
  units_sold: number;
  revenue_minor: number;
}

const adminReportsRoutes = new Hono<AdminEnv>();
adminReportsRoutes.use("*", requireAdmin);

// GET /api/admin/dashboard — Live today (IST) stats + recent orders
adminReportsRoutes.get("/dashboard", (c) => {
  const today = getIstToday();

  const salesToday = db
    .prepare<[string], SalesByDayRow>(
      `SELECT business_date, orders_count, food_sales_minor, parcel_sales_minor, total_sales_minor
       FROM report_sales_by_day
       WHERE business_date = ?`
    )
    .get(today) ?? {
    business_date: today,
    orders_count: 0,
    food_sales_minor: 0,
    parcel_sales_minor: 0,
    total_sales_minor: 0,
  };

  const incomeToday = db
    .prepare<[string], IncomeByDayRow>(
      `SELECT business_date, cash_minor, upi_minor, total_income_minor
       FROM report_income_by_day
       WHERE business_date = ?`
    )
    .get(today) ?? {
    business_date: today,
    cash_minor: 0,
    upi_minor: 0,
    total_income_minor: 0,
  };

  const statusCounts = db
    .prepare<[string], { open_orders: number; closed_today: number; outstanding_balance_minor: number }>(
      `SELECT
         SUM(CASE WHEN status = 'OPEN' THEN 1 ELSE 0 END) AS open_orders,
         SUM(CASE WHEN status = 'CLOSED' AND business_date = ? THEN 1 ELSE 0 END) AS closed_today,
         COALESCE(SUM(CASE WHEN status = 'OPEN' AND balance_minor > 0 THEN balance_minor ELSE 0 END), 0) AS outstanding_balance_minor
       FROM order_summary`
    )
    .get(today) ?? {
    open_orders: 0,
    closed_today: 0,
    outstanding_balance_minor: 0,
  };

  const pendingLinesCount =
    db.prepare<[], { n: number }>("SELECT COUNT(*) AS n FROM open_pending_lines").get()?.n ?? 0;

  const recentOrders = db
    .prepare(
      `SELECT id, bill_token, channel, customer_name, is_parcel, status, bill_status,
              business_date, created_at, total_minor, paid_minor, balance_minor
       FROM order_summary
       ORDER BY id DESC
       LIMIT 10`
    )
    .all()
    .map((row) => {
      const r = row as Record<string, unknown>;
      return { ...r, is_parcel: r.is_parcel === 1 };
    });

  return c.json({
    business_date: today,
    metrics: {
      sales_today_minor: salesToday.total_sales_minor,
      food_sales_today_minor: salesToday.food_sales_minor,
      parcel_sales_today_minor: salesToday.parcel_sales_minor,
      orders_today: salesToday.orders_count,
      open_orders: statusCounts.open_orders ?? 0,
      closed_orders_today: statusCounts.closed_today ?? 0,
      pending_lines_count: pendingLinesCount,
      outstanding_balance_minor: statusCounts.outstanding_balance_minor ?? 0,
      income_today_minor: incomeToday.total_income_minor,
      cash_today_minor: incomeToday.cash_minor,
      upi_today_minor: incomeToday.upi_minor,
    },
    recent_orders: recentOrders,
  });
});

// GET /api/admin/reports?from=YYYY-MM-DD&to=YYYY-MM-DD
adminReportsRoutes.get("/reports", (c) => {
  const from = c.req.query("from")?.trim() || null;
  const to = c.req.query("to")?.trim() || null;

  if (from && !isValidDate(from)) {
    return c.json({ error: "from must be YYYY-MM-DD." }, 400);
  }
  if (to && !isValidDate(to)) {
    return c.json({ error: "to must be YYYY-MM-DD." }, 400);
  }
  if (from && to && from > to) {
    return c.json({ error: "from date cannot be after to date." }, 400);
  }

  const dateWhere: string[] = [];
  const dateParams: string[] = [];
  if (from) {
    dateWhere.push("business_date >= ?");
    dateParams.push(from);
  }
  if (to) {
    dateWhere.push("business_date <= ?");
    dateParams.push(to);
  }
  const dateWhereSql = dateWhere.length > 0 ? `WHERE ${dateWhere.join(" AND ")}` : "";

  const dailySales = db
    .prepare<string[], SalesByDayRow>(
      `SELECT business_date, orders_count, food_sales_minor, parcel_sales_minor, total_sales_minor
       FROM report_sales_by_day
       ${dateWhereSql}
       ORDER BY business_date DESC`
    )
    .all(...dateParams);

  const dailyIncome = db
    .prepare<string[], IncomeByDayRow>(
      `SELECT business_date, cash_minor, upi_minor, total_income_minor
       FROM report_income_by_day
       ${dateWhereSql}
       ORDER BY business_date DESC`
    )
    .all(...dateParams);

  let bestSellers: BestSellerRow[];
  if (from || to) {
    const orderWhere = ["oi.line_kind = 'ITEM'", "o.status <> 'CANCELLED'"];
    const orderParams: string[] = [];
    if (from) {
      orderWhere.push("o.business_date >= ?");
      orderParams.push(from);
    }
    if (to) {
      orderWhere.push("o.business_date <= ?");
      orderParams.push(to);
    }
    bestSellers = db
      .prepare<string[], BestSellerRow>(
        `SELECT oi.item_name, oi.portion_name,
                SUM(oi.quantity) AS units_sold,
                SUM(oi.line_total_minor) AS revenue_minor
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
         WHERE ${orderWhere.join(" AND ")}
         GROUP BY oi.item_name, oi.portion_name
         ORDER BY units_sold DESC
         LIMIT 25`
      )
      .all(...orderParams);
  } else {
    bestSellers = db
      .prepare<[], BestSellerRow>(
        `SELECT item_name, portion_name, units_sold, revenue_minor
         FROM report_best_sellers
         LIMIT 25`
      )
      .all();
  }

  const totals = {
    orders_count: dailySales.reduce((acc, r) => acc + r.orders_count, 0),
    food_sales_minor: dailySales.reduce((acc, r) => acc + r.food_sales_minor, 0),
    parcel_sales_minor: dailySales.reduce((acc, r) => acc + r.parcel_sales_minor, 0),
    total_sales_minor: dailySales.reduce((acc, r) => acc + r.total_sales_minor, 0),
    cash_income_minor: dailyIncome.reduce((acc, r) => acc + r.cash_minor, 0),
    upi_income_minor: dailyIncome.reduce((acc, r) => acc + r.upi_minor, 0),
    total_income_minor: dailyIncome.reduce((acc, r) => acc + r.total_income_minor, 0),
  };

  return c.json({
    range: { from, to },
    timezone: "Asia/Kolkata",
    totals,
    daily_sales: dailySales,
    daily_income: dailyIncome,
    best_sellers: bestSellers,
  });
});

export default adminReportsRoutes;
