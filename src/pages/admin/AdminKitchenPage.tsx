import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, ChefHat, RefreshCw } from "lucide-react";
import { adminApi, type KitchenOrder } from "../../api/admin";

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function AdminKitchenPage() {
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoPoll, setAutoPoll] = useState(true);
  const [busyLineId, setBusyLineId] = useState<number | null>(null);

  const loadQueue = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await adminApi.pendingLines();
      setOrders(res.orders);
      setPendingCount(res.pending_lines_count);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load kitchen queue.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue(false);
  }, [loadQueue]);

  useEffect(() => {
    if (!autoPoll) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadQueue(false);
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [autoPoll, loadQueue]);

  const handleServe = async (orderId: number, itemId: number) => {
    setBusyLineId(itemId);
    setError(null);
    try {
      await adminApi.serveOrderItem(orderId, itemId);
      await loadQueue(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark item served.");
    } finally {
      setBusyLineId(null);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-display-md-mobile text-light-on-surface">
            Kitchen Queue
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {pendingCount} pending line{pendingCount === 1 ? "" : "s"} across{" "}
            {orders.length} open order{orders.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <label className="flex cursor-pointer items-center gap-2 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-2 font-body text-body-sm">
            <input
              type="checkbox"
              checked={autoPoll}
              onChange={(e) => setAutoPoll(e.target.checked)}
              className="h-4 w-4 accent-light-primary"
            />
            <span>Auto-refresh (15s)</span>
          </label>
          <button
            type="button"
            onClick={() => void loadQueue(true)}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md font-label text-label-lg hover:bg-light-surface-container-low disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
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

      {!loading && orders.length === 0 ? (
        <div className="flex flex-col items-center gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl text-center">
          <ChefHat className="h-8 w-8 text-light-on-surface-variant" aria-hidden="true" />
          <p className="font-title text-title-md">Kitchen is clear</p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            No open orders with food items right now.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2 xl:grid-cols-3">
          {orders.map((order) => {
            const pendingItems = order.items.filter(
              (i) => i.line_status === "PENDING"
            );
            return (
              <article
                key={order.id}
                className="flex flex-col overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <header className="flex items-start justify-between gap-gutter-sm border-b border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-md">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-mono-sm font-bold">
                        #{order.id}
                      </span>
                      <span className="font-title text-title-md">
                        {order.customer_name}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-mono-sm text-light-on-surface-variant">
                      {order.channel} · {formatTime(order.created_at)}
                      {order.customer_phone ? ` · ${order.customer_phone}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {order.is_parcel && (
                      <span className="rounded-full bg-popular-bg px-2 py-0.5 font-label text-label-sm text-popular-text">
                        Parcel
                      </span>
                    )}
                    <span className="rounded-full bg-light-surface px-2 py-0.5 font-label text-label-sm tabular-nums text-light-on-surface-variant border border-light-outline-variant">
                      {pendingItems.length} pending
                    </span>
                  </div>
                </header>

                {order.notes && (
                  <p className="border-b border-light-surface-container bg-popular-bg/40 px-gutter-md py-2 font-body text-body-sm text-popular-text">
                    Note: {order.notes}
                  </p>
                )}

                <ul className="divide-y divide-light-surface-container">
                  {order.items.map((line) => {
                    const served = line.line_status === "SERVED";
                    return (
                      <li
                        key={line.id}
                        className={`flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm ${
                          served ? "bg-light-surface-container-low/60 opacity-75" : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <p
                            className={`font-title text-title-md ${
                              served ? "line-through text-light-on-surface-variant" : ""
                            }`}
                          >
                            {line.quantity}× {line.item_name}
                          </p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {line.portion_name ?? "Standard"} ·{" "}
                            {served ? "SERVED" : "PENDING"}
                          </p>
                        </div>

                        {served ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-light-secondary-container px-2.5 py-1 font-label text-label-sm text-light-on-secondary-container">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            Served
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyLineId === line.id}
                            onClick={() => void handleServe(order.id, line.id)}
                            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded bg-light-primary px-gutter-md font-label text-label-sm text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {busyLineId === line.id ? "..." : "Serve"}
                            </span>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
