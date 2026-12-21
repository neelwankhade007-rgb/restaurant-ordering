import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  adminApi,
  formatRupeesToPaise,
  type AdminOrderDetail,
  type OrderSummaryItem,
} from "../../api/admin";
import { formatRupees } from "../../api/menu";

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("");
  const [channelFilter, setChannelFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [search, setSearch] = useState("");

  const [selected, setSelected] = useState<AdminOrderDetail | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [payMethod, setPayMethod] = useState<"CASH" | "UPI">("CASH");
  const [payAmountRupees, setPayAmountRupees] = useState("");
  const [payRef, setPayRef] = useState("");
  const [reasonInput, setReasonInput] = useState("");
  const [noteInput, setNoteInput] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listOrders({
        status: statusFilter || undefined,
        channel: channelFilter || undefined,
        date: dateFilter || undefined,
        search: search.trim() || undefined,
      });
      setOrders(res.orders);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, channelFilter, dateFilter, search]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const openDetail = useCallback(async (id: number) => {
    setDetailError(null);
    try {
      const res = await adminApi.getOrder(id);
      setSelected(res.order);
      setPayAmountRupees(
        res.order.balance_minor > 0 ? String(res.order.balance_minor / 100) : ""
      );
      setReasonInput("");
      setNoteInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load order.");
    }
  }, []);

  useEffect(() => {
    const idParam = new URLSearchParams(window.location.search).get("id");
    if (idParam && /^\d+$/.test(idParam)) {
      void openDetail(Number(idParam));
    }
  }, [openDetail]);

  const runAction = async (fn: () => Promise<{ order: AdminOrderDetail }>) => {
    setActionBusy(true);
    setDetailError(null);
    try {
      const res = await fn();
      setSelected(res.order);
      setPayAmountRupees(
        res.order.balance_minor > 0 ? String(res.order.balance_minor / 100) : ""
      );
      await loadOrders();
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setActionBusy(false);
    }
  };

  const handleRecordPayment = () => {
    if (!selected) return;
    const minor = formatRupeesToPaise(payAmountRupees);
    if (!minor || minor <= 0) {
      setDetailError("Enter a valid positive payment amount in rupees.");
      return;
    }
    void runAction(() =>
      adminApi.recordPayment(selected.id, {
        method: payMethod,
        amount_minor: minor,
        reference: payRef.trim() || undefined,
      })
    );
    setPayRef("");
  };

  const handleCancel = () => {
    if (!selected) return;
    if (!window.confirm(`Cancel order #${selected.id} for ${selected.customer_name}?`)) {
      return;
    }
    void runAction(() => adminApi.cancelOrder(selected.id, reasonInput.trim() || undefined));
    setReasonInput("");
  };

  const handleReopen = () => {
    if (!selected) return;
    if (!reasonInput.trim()) {
      setDetailError("Enter a reason before reopening this bill.");
      return;
    }
    void runAction(() => adminApi.reopenOrder(selected.id, reasonInput.trim()));
    setReasonInput("");
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-display-md-mobile">Orders</h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Manage counter and self-order bills
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadOrders()}
          className="inline-flex min-h-10 items-center gap-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md font-label text-label-lg hover:bg-light-surface-container-low"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex items-center rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm">
          <Search className="h-4 w-4 text-light-on-surface-variant" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name, phone, ID, token..."
            className="w-full bg-transparent px-2 py-2 font-body text-body-sm outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-2 font-body text-body-sm"
        >
          <option value="">All statuses</option>
          <option value="OPEN">OPEN</option>
          <option value="CLOSED">CLOSED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>

        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-2 font-body text-body-sm"
        >
          <option value="">All channels</option>
          <option value="SELF">SELF</option>
          <option value="COUNTER">COUNTER</option>
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-2 font-body text-body-sm"
        />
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

      {/* Orders table */}
      <div className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <thead>
            <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
              <th className="px-gutter-md py-gutter-sm">#</th>
              <th className="px-gutter-md py-gutter-sm">Customer</th>
              <th className="px-gutter-md py-gutter-sm">Channel</th>
              <th className="px-gutter-md py-gutter-sm">Date</th>
              <th className="px-gutter-md py-gutter-sm">Status</th>
              <th className="px-gutter-md py-gutter-sm text-right">Total</th>
              <th className="px-gutter-md py-gutter-sm text-right">Paid</th>
              <th className="px-gutter-md py-gutter-sm text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-surface-container">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-gutter-xl text-center font-body text-body-sm text-light-on-surface-variant">
                  {loading ? "Loading..." : "No orders match these filters."}
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr
                  key={order.id}
                  onClick={() => void openDetail(order.id)}
                  className="cursor-pointer hover:bg-light-surface-container-low"
                >
                  <td className="px-gutter-md py-gutter-md font-mono text-mono-sm">
                    #{order.id}
                  </td>
                  <td className="px-gutter-md py-gutter-md">
                    <p className="font-body text-body-md font-bold">
                      {order.customer_name}
                    </p>
                    {order.customer_phone && (
                      <p className="font-mono text-mono-sm text-light-on-surface-variant">
                        {order.customer_phone}
                      </p>
                    )}
                  </td>
                  <td className="px-gutter-md py-gutter-md font-mono text-mono-sm">
                    {order.channel}
                    {order.is_parcel && (
                      <span className="ml-1.5 rounded-full bg-popular-bg px-2 py-0.5 font-label text-label-sm text-popular-text">
                        Parcel
                      </span>
                    )}
                  </td>
                  <td className="px-gutter-md py-gutter-md font-mono text-mono-sm text-light-on-surface-variant">
                    {order.business_date}
                  </td>
                  <td className="px-gutter-md py-gutter-md">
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
                  <td className="px-gutter-md py-gutter-md text-right font-label text-label-lg tabular-nums">
                    {formatRupees(order.total_minor)}
                  </td>
                  <td className="px-gutter-md py-gutter-md text-right font-body text-body-sm tabular-nums text-veg">
                    {formatRupees(order.paid_minor)}
                  </td>
                  <td className="px-gutter-md py-gutter-md text-right font-label text-label-sm tabular-nums text-light-error">
                    {formatRupees(order.balance_minor)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Order Detail Drawer */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-light-on-surface/40"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="flex h-full w-full max-w-xl flex-col border-l border-light-outline-variant bg-light-surface">
            <header className="flex items-center justify-between border-b border-light-outline-variant px-gutter-lg py-gutter-md">
              <div>
                <h2 className="font-headline text-headline-md">
                  Order #{selected.id} · {selected.customer_name}
                </h2>
                <p className="font-mono text-mono-sm text-light-on-surface-variant">
                  {selected.channel} · {selected.status} · {selected.bill_status}
                  {selected.customer_phone ? ` · ${selected.customer_phone}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close detail"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>

            <div className="flex flex-1 flex-col gap-gutter-lg overflow-y-auto p-gutter-lg">
              {detailError && (
                <div
                  role="alert"
                  className="flex items-center gap-gutter-xs rounded-md bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="font-body text-body-sm">{detailError}</span>
                </div>
              )}

              {/* Totals strip */}
              <div className="grid grid-cols-3 gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md text-center">
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">Total</p>
                  <p className="font-title text-title-md tabular-nums">
                    {formatRupees(selected.total_minor)}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">Paid</p>
                  <p className="font-title text-title-md tabular-nums text-veg">
                    {formatRupees(selected.paid_minor)}
                  </p>
                </div>
                <div>
                  <p className="font-label text-label-sm text-light-on-surface-variant">Balance</p>
                  <p className="font-title text-title-md tabular-nums text-light-error">
                    {formatRupees(selected.balance_minor)}
                  </p>
                </div>
              </div>

              {/* Parcel toggle (open only) */}
              {selected.status === "OPEN" && (
                <div className="flex items-center justify-between rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm">
                  <span className="font-body text-body-md">Parcel charge</span>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() =>
                      void runAction(() =>
                        adminApi.toggleParcel(selected.id, !selected.is_parcel)
                      )
                    }
                    className={`rounded-full px-gutter-md py-1 font-label text-label-sm ${
                      selected.is_parcel
                        ? "bg-light-primary text-light-on-primary"
                        : "border border-light-outline-variant text-light-on-surface-variant"
                    }`}
                  >
                    {selected.is_parcel ? "Parcel ON (remove)" : "Parcel OFF (add)"}
                  </button>
                </div>
              )}

              {/* Items */}
              <section className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
                <div className="border-b border-light-outline-variant px-gutter-md py-2 font-label text-label-sm text-light-on-surface-variant">
                  Items ({selected.items.length})
                </div>
                <ul className="divide-y divide-light-surface-container">
                  {selected.items.map((line) => {
                    const canEdit =
                      selected.status === "OPEN" &&
                      line.line_status === "PENDING" &&
                      line.line_kind === "ITEM";
                    const canDelete =
                      selected.status === "OPEN" && line.line_status === "PENDING";
                    return (
                      <li key={line.id} className="flex flex-wrap items-center justify-between gap-2 px-gutter-md py-gutter-sm">
                        <div className="min-w-0">
                          <p className="font-body text-body-md font-bold">
                            {line.item_name}
                            {line.portion_name ? ` (${line.portion_name})` : ""}
                          </p>
                          <p className="font-body text-body-sm tabular-nums text-light-on-surface-variant">
                            {formatRupees(line.unit_price_minor)} × {line.quantity} ={" "}
                            {formatRupees(line.line_total_minor)} · {line.line_status}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {canEdit && (
                            <div className="inline-flex items-center rounded border border-light-outline-variant">
                              <button
                                type="button"
                                disabled={actionBusy || line.quantity <= 1}
                                onClick={() =>
                                  void runAction(() =>
                                    adminApi.updateOrderItemQty(
                                      selected.id,
                                      line.id,
                                      line.quantity - 1
                                    )
                                  )
                                }
                                className="p-1.5 disabled:opacity-40"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <span className="px-2 font-label text-label-sm tabular-nums">
                                {line.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() =>
                                  void runAction(() =>
                                    adminApi.updateOrderItemQty(
                                      selected.id,
                                      line.id,
                                      line.quantity + 1
                                    )
                                  )
                                }
                                className="p-1.5 disabled:opacity-40"
                                aria-label="Increase quantity"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}

                          {selected.status === "OPEN" &&
                            line.line_kind === "ITEM" &&
                            line.line_status === "PENDING" && (
                              <button
                                type="button"
                                disabled={actionBusy}
                                onClick={() =>
                                  void runAction(() =>
                                    adminApi.serveOrderItem(selected.id, line.id)
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded bg-light-primary px-2.5 py-1.5 font-label text-label-sm text-light-on-primary"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                Serve
                              </button>
                            )}

                          {canDelete && (
                            <button
                              type="button"
                              disabled={actionBusy}
                              onClick={() =>
                                void runAction(() =>
                                  adminApi.removeOrderItem(selected.id, line.id)
                                )
                              }
                              aria-label="Remove line"
                              className="rounded border border-light-outline-variant p-1.5 text-light-error hover:bg-light-error-container/40"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Record payment */}
              {selected.status === "OPEN" && selected.balance_minor > 0 && (
                <section className="flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
                  <h3 className="font-title text-title-md">Record Payment</h3>
                  <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-3">
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value as "CASH" | "UPI")}
                      className="rounded border border-light-outline-variant px-2 py-2 font-body text-body-sm"
                    >
                      <option value="CASH">CASH</option>
                      <option value="UPI">UPI</option>
                    </select>
                    <input
                      type="text"
                      value={payAmountRupees}
                      onChange={(e) => setPayAmountRupees(e.target.value)}
                      placeholder="Amount (₹)"
                      className="rounded border border-light-outline-variant px-2 py-2 font-body text-body-sm tabular-nums"
                    />
                    <input
                      type="text"
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="Ref / UTR (opt)"
                      className="rounded border border-light-outline-variant px-2 py-2 font-body text-body-sm"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={handleRecordPayment}
                    className="rounded bg-light-primary px-gutter-md py-2 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
                  >
                    Record {payMethod} Payment
                  </button>
                </section>
              )}

              {/* Payment History */}
              {selected.payments.length > 0 && (
                <section className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
                  <div className="border-b border-light-outline-variant px-gutter-md py-2 font-label text-label-sm text-light-on-surface-variant">
                    Payments ({selected.payments.length})
                  </div>
                  <ul className="divide-y divide-light-surface-container">
                    {selected.payments.map((p) => (
                      <li key={p.id} className="flex items-center justify-between px-gutter-md py-2 font-body text-body-sm">
                        <span>
                          <strong>{p.method}</strong>
                          {p.reference ? ` · ${p.reference}` : ""}
                          {p.recorded_by_name ? ` · by ${p.recorded_by_name}` : ""}
                        </span>
                        <span className="font-label text-label-lg tabular-nums text-veg">
                          {formatRupees(p.amount_minor)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Lifecycle Actions */}
              <section className="flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
                <h3 className="font-title text-title-md">Order Actions</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Add note to order..."
                    className="flex-1 rounded border border-light-outline-variant px-2 py-1.5 font-body text-body-sm"
                  />
                  <button
                    type="button"
                    disabled={actionBusy || !noteInput.trim()}
                    onClick={() => {
                      void runAction(() =>
                        adminApi.addNote(selected.id, noteInput.trim())
                      );
                      setNoteInput("");
                    }}
                    className="rounded border border-light-outline-variant px-gutter-md py-1.5 font-label text-label-sm disabled:opacity-50"
                  >
                    Save Note
                  </button>
                </div>

                <input
                  type="text"
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Reason (required for reopen, optional for cancel)"
                  className="rounded border border-light-outline-variant px-2 py-1.5 font-body text-body-sm"
                />

                <div className="flex flex-wrap gap-2">
                  {selected.status === "OPEN" && (
                    <>
                      <button
                        type="button"
                        disabled={actionBusy || selected.balance_minor > 0}
                        onClick={() =>
                          void runAction(() => adminApi.closeOrder(selected.id))
                        }
                        className="rounded bg-light-primary px-gutter-md py-2 font-label text-label-sm text-light-on-primary disabled:opacity-40"
                      >
                        Close Bill
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy || selected.paid_minor > 0}
                        onClick={handleCancel}
                        className="rounded border border-light-error px-gutter-md py-2 font-label text-label-sm text-light-error disabled:opacity-40"
                      >
                        Cancel Bill
                      </button>
                    </>
                  )}
                  {selected.status === "CLOSED" && (
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleReopen}
                      className="rounded border border-light-primary px-gutter-md py-2 font-label text-label-sm text-light-primary"
                    >
                      Reopen Bill
                    </button>
                  )}
                </div>
              </section>

              {/* Audit Events */}
              <section className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest">
                <div className="border-b border-light-outline-variant px-gutter-md py-2 font-label text-label-sm text-light-on-surface-variant">
                  Audit Log ({selected.events.length})
                </div>
                <ul className="divide-y divide-light-surface-container">
                  {selected.events.map((ev) => (
                    <li key={ev.id} className="px-gutter-md py-2 font-body text-body-sm">
                      <span className="font-mono text-mono-sm font-bold">
                        {ev.event_type}
                      </span>
                      {ev.reason ? ` — ${ev.reason}` : ""}
                      <span className="ml-2 text-light-on-surface-variant">
                        ({ev.changed_by_name ?? "customer"})
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
