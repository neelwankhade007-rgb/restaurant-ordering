import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  ChefHat,
  ClipboardList,
  Receipt,
  RefreshCw,
} from "lucide-react";
import {
  adminApi,
  type DashboardMetrics,
  type OrderSummaryItem,
} from "../../api/admin";
import { formatRupees } from "../../api/menu";
import { navigate } from "../../lib/router";

export function AdminDashboardPage() {
  const [businessDate, setBusinessDate] = useState("");
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .dashboard()
      .then((res) => {
        if (!cancelled) {
          setBusinessDate(res.business_date);
          setMetrics(res.metrics);
          setRecentOrders(res.recent_orders);
          setError(null);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not load dashboard."
          );
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const handleRefresh = () => {
    setLoading(true);
    setRefreshTick((n) => n + 1);
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-display-md-mobile text-light-on-surface">
            Dashboard
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {businessDate ? `Business date (IST): ${businessDate}` : "Live overview"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-gutter-xs rounded-md bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-body text-body-sm">{error}</span>
        </div>
      )}

      {/* Key Metrics */}
      {metrics && (
        <section className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Today&apos;s Sales
            </p>
            <p className="mt-1 font-headline text-headline-md tabular-nums text-light-on-surface">
              {formatRupees(metrics.sales_today_minor)}
            </p>
            <p className="mt-1 font-body text-body-sm tabular-nums text-light-on-surface-variant">
              Food {formatRupees(metrics.food_sales_today_minor)} · Parcel{" "}
              {formatRupees(metrics.parcel_sales_today_minor)}
            </p>
          </div>

          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Collected Today
            </p>
            <p className="mt-1 font-headline text-headline-md tabular-nums text-veg">
              {formatRupees(metrics.income_today_minor)}
            </p>
            <p className="mt-1 font-body text-body-sm tabular-nums text-light-on-surface-variant">
              Cash {formatRupees(metrics.cash_today_minor)} · UPI{" "}
              {formatRupees(metrics.upi_today_minor)}
            </p>
          </div>

          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Orders Today
            </p>
            <p className="mt-1 font-headline text-headline-md tabular-nums text-light-on-surface">
              {metrics.orders_today}
            </p>
            <p className="mt-1 font-body text-body-sm tabular-nums text-light-on-surface-variant">
              {metrics.open_orders} open · {metrics.closed_orders_today} closed today
            </p>
          </div>

          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
            <p className="font-label text-label-sm text-light-on-surface-variant">
              Outstanding Balance
            </p>
            <p className="mt-1 font-headline text-headline-md tabular-nums text-light-error">
              {formatRupees(metrics.outstanding_balance_minor)}
            </p>
            <p className="mt-1 font-body text-body-sm tabular-nums text-light-on-surface-variant">
              {metrics.pending_lines_count} pending item
              {metrics.pending_lines_count === 1 ? "" : "s"} in kitchen
            </p>
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <section className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
        <button
          type="button"
          onClick={() => navigate("/admin/billing")}
          className="flex items-center justify-between rounded-lg border border-light-primary bg-light-primary p-gutter-lg text-left text-light-on-primary hover:bg-light-primary-container"
        >
          <div className="flex items-center gap-gutter-sm">
            <Receipt className="h-5 w-5" aria-hidden="true" />
            <div>
              <p className="font-title text-title-md">Counter POS</p>
              <p className="font-body text-body-sm opacity-85">
                Open bill & take payment
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/admin/kitchen")}
          className="flex items-center justify-between rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg text-left hover:bg-light-surface-container-low"
        >
          <div className="flex items-center gap-gutter-sm">
            <ChefHat className="h-5 w-5 text-light-primary" aria-hidden="true" />
            <div>
              <p className="font-title text-title-md">Kitchen Queue</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Mark pending lines served
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-light-on-surface-variant" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/admin/orders")}
          className="flex items-center justify-between rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg text-left hover:bg-light-surface-container-low"
        >
          <div className="flex items-center gap-gutter-sm">
            <ClipboardList className="h-5 w-5 text-light-primary" aria-hidden="true" />
            <div>
              <p className="font-title text-title-md">All Orders</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Filter, inspect & manage bills
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-light-on-surface-variant" aria-hidden="true" />
        </button>
      </section>

      {/* Recent Orders */}
      <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <div className="flex items-center justify-between border-b border-light-outline-variant px-gutter-lg py-gutter-md">
          <h2 className="font-headline text-headline-md">Recent Orders</h2>
          <button
            type="button"
            onClick={() => navigate("/admin/orders")}
            className="font-label text-label-sm text-light-primary hover:underline"
          >
            View all
          </button>
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-gutter-xl text-center font-body text-body-sm text-light-on-surface-variant">
            {loading ? "Loading orders..." : "No orders recorded yet."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                  <th className="px-gutter-lg py-gutter-sm">Order</th>
                  <th className="px-gutter-lg py-gutter-sm">Customer</th>
                  <th className="px-gutter-lg py-gutter-sm">Channel</th>
                  <th className="px-gutter-lg py-gutter-sm">Status</th>
                  <th className="px-gutter-lg py-gutter-sm text-right">Total</th>
                  <th className="px-gutter-lg py-gutter-sm text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-surface-container">
                {recentOrders.map((order) => (
                  <tr
                    key={order.id}
                    className="cursor-pointer hover:bg-light-surface-container-low"
                    onClick={() => navigate(`/admin/orders?id=${order.id}`)}
                  >
                    <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm">
                      #{order.id}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-body text-body-md">
                      {order.customer_name}
                      {order.is_parcel && (
                        <span className="ml-2 rounded-full bg-popular-bg px-2 py-0.5 font-label text-label-sm text-popular-text">
                          Parcel
                        </span>
                      )}
                    </td>
                    <td className="px-gutter-lg py-gutter-md font-mono text-mono-sm text-light-on-surface-variant">
                      {order.channel}
                    </td>
                    <td className="px-gutter-lg py-gutter-md">
                      <span
                        className={
                          order.status === "OPEN"
                            ? "rounded-full bg-popular-bg px-2.5 py-0.5 font-label text-label-sm text-popular-text"
                            : order.status === "CLOSED"
                              ? "rounded-full bg-light-secondary-container px-2.5 py-0.5 font-label text-label-sm text-light-on-secondary-container"
                              : "rounded-full bg-light-error-container px-2.5 py-0.5 font-label text-label-sm text-light-on-error-container"
                        }
                      >
                        {order.status} · {order.bill_status}
                      </span>
                    </td>
                    <td className="px-gutter-lg py-gutter-md text-right font-label text-label-lg tabular-nums">
                      {formatRupees(order.total_minor)}
                    </td>
                    <td className="px-gutter-lg py-gutter-md text-right font-body text-body-sm tabular-nums text-light-on-surface-variant">
                      {formatRupees(order.balance_minor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
