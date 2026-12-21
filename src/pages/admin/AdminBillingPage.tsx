import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, Minus, Plus, Receipt, Trash2 } from "lucide-react";
import {
  adminApi,
  formatRupeesToPaise,
  type AdminMenuCategory,
  type AdminOrderDetail,
  type OrderSummaryItem,
} from "../../api/admin";
import { formatRupees } from "../../api/menu";

export function AdminBillingPage() {
  const [categories, setCategories] = useState<AdminMenuCategory[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState<number | "all">("all");
  const [openOrders, setOpenOrders] = useState<OrderSummaryItem[]>([]);
  const [parcelChargeMinor, setParcelChargeMinor] = useState(0);

  const [activeOrder, setActiveOrder] = useState<AdminOrderDetail | null>(null);
  const [customerName, setCustomerName] = useState("Walk-in");
  const [customerPhone, setCustomerPhone] = useState("");
  const [isParcel, setIsParcel] = useState(false);

  const [payMethod, setPayMethod] = useState<"CASH" | "UPI">("CASH");
  const [payAmountRupees, setPayAmountRupees] = useState("");
  const [payRef, setPayRef] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [menuRes, ordersRes, settingsRes] = await Promise.all([
        adminApi.getMenu(),
        adminApi.listOrders({ status: "OPEN" }),
        adminApi.getSettings(),
      ]);
      setCategories(menuRes.categories);
      setOpenOrders(ordersRes.orders);
      setParcelChargeMinor(settingsRes.settings.parcel_charge_minor);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load billing data.");
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const syncOrder = (order: AdminOrderDetail) => {
    setActiveOrder(order);
    setOpenOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              total_minor: order.total_minor,
              paid_minor: order.paid_minor,
              balance_minor: order.balance_minor,
              is_parcel: order.is_parcel,
              bill_status: order.bill_status,
            }
          : o
      )
    );
    setPayAmountRupees(order.balance_minor > 0 ? String(order.balance_minor / 100) : "");
  };

  const handleSelectOrder = async (orderId: number) => {
    setError(null);
    setMessage(null);
    try {
      const res = await adminApi.getOrder(orderId);
      syncOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open bill.");
    }
  };

  const handleOpenNewBill = async () => {
    const trimmed = customerName.trim();
    if (!trimmed) {
      setError("Enter a customer name for the bill.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await adminApi.createCounterOrder({
        customer_name: trimmed,
        customer_phone: customerPhone.trim() || undefined,
        is_parcel: isParcel,
      });
      syncOrder(res.order);
      setMessage(`Opened bill #${res.order.id}`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open bill.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddPortion = async (portionId: number) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (!activeOrder) {
        const res = await adminApi.createCounterOrder({
          customer_name: customerName.trim() || "Walk-in",
          customer_phone: customerPhone.trim() || undefined,
          is_parcel: isParcel,
          items: [{ portion_id: portionId, quantity: 1 }],
        });
        syncOrder(res.order);
        await loadData();
      } else {
        const res = await adminApi.addOrderItems(activeOrder.id, [
          { portion_id: portionId, quantity: 1 },
        ]);
        syncOrder(res.order);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add item.");
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!activeOrder) return;
    const minor = formatRupeesToPaise(payAmountRupees);
    if (!minor || minor <= 0) {
      setError("Enter a valid positive amount in rupees.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await adminApi.recordPayment(activeOrder.id, {
        method: payMethod,
        amount_minor: minor,
        reference: payRef.trim() || undefined,
      });
      syncOrder(res.order);
      setPayRef("");
      setMessage(`Recorded ${payMethod} payment of ${formatRupees(minor)}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCloseBill = async () => {
    if (!activeOrder) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await adminApi.closeOrder(activeOrder.id);
      setMessage(`Closed bill #${activeOrder.id}.`);
      setActiveOrder(null);
      setCustomerName("Walk-in");
      setCustomerPhone("");
      setIsParcel(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not close bill.");
    } finally {
      setBusy(false);
    }
  };

  const visibleCategories = categories.filter(
    (c) => c.is_active && (activeCategoryId === "all" || c.id === activeCategoryId)
  );

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-display-md-mobile">Counter POS</h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Tap items to add, collect Cash/UPI, and close bills
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setActiveOrder(null);
            setCustomerName("Walk-in");
            setCustomerPhone("");
            setIsParcel(false);
            setError(null);
            setMessage(null);
          }}
          className="rounded border border-light-primary px-gutter-md py-2 font-label text-label-lg text-light-primary hover:bg-light-secondary-container"
        >
          + New Bill
        </button>
      </div>

      {/* Open Bills Strip */}
      {openOrders.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {openOrders.map((order) => (
            <button
              key={order.id}
              type="button"
              onClick={() => void handleSelectOrder(order.id)}
              className={`shrink-0 rounded-md border px-gutter-md py-2 text-left transition-colors ${
                activeOrder?.id === order.id
                  ? "border-light-primary bg-light-primary text-light-on-primary"
                  : "border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low"
              }`}
            >
              <p className="font-label text-label-sm">
                #{order.id} · {order.customer_name}
              </p>
              <p className="font-mono text-mono-sm opacity-85 tabular-nums">
                {formatRupees(order.total_minor)} · Due {formatRupees(order.balance_minor)}
              </p>
            </button>
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-gutter-xs rounded-md bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-body text-body-sm">{error}</span>
        </div>
      )}
      {message && (
        <div className="rounded-md bg-light-secondary-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-secondary-container">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-gutter-lg xl:grid-cols-12">
        {/* Menu Picker */}
        <section className="flex flex-col gap-gutter-md xl:col-span-7">
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveCategoryId("all")}
              className={`shrink-0 rounded-full px-gutter-md py-1.5 font-label text-label-sm ${
                activeCategoryId === "all"
                  ? "bg-light-primary text-light-on-primary"
                  : "border border-light-outline-variant bg-light-surface-container-lowest"
              }`}
            >
              All
            </button>
            {categories
              .filter((c) => c.is_active)
              .map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategoryId(cat.id)}
                  className={`shrink-0 rounded-full px-gutter-md py-1.5 font-label text-label-sm ${
                    activeCategoryId === cat.id
                      ? "bg-light-primary text-light-on-primary"
                      : "border border-light-outline-variant bg-light-surface-container-lowest"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
          </div>

          {visibleCategories.map((cat) => (
            <div key={cat.id} className="flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-light-on-surface-variant">
                {cat.name}
              </h2>
              <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
                {cat.items
                  .filter((i) => i.is_available && i.portions.some((p) => p.is_available))
                  .map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-title text-title-md">{item.name}</p>
                        {item.is_quick_add && (
                          <span className="rounded-full bg-popular-bg px-2 py-0.5 font-label text-label-sm text-popular-text">
                            Quick
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {item.portions
                          .filter((p) => p.is_available)
                          .map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              disabled={busy}
                              onClick={() => void handleAddPortion(p.id)}
                              className="inline-flex min-h-9 items-center gap-1.5 rounded border border-light-primary bg-light-surface px-gutter-md py-1 font-label text-label-sm text-light-primary hover:bg-light-secondary-container disabled:opacity-50"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{p.name}</span>
                              <span className="tabular-nums">
                                {formatRupees(p.price_minor)}
                              </span>
                            </button>
                          ))}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </section>

        {/* Active Bill Panel */}
        <aside className="flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg xl:col-span-5 xl:self-start">
          {!activeOrder ? (
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-light-primary" aria-hidden="true" />
                <h2 className="font-headline text-headline-md">New Counter Bill</h2>
              </div>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer name"
                className="rounded border border-light-outline-variant px-gutter-md py-2 font-body text-body-md"
              />
              <input
                type="tel"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="rounded border border-light-outline-variant px-gutter-md py-2 font-body text-body-md"
              />
              <label className="flex items-center justify-between rounded border border-light-outline-variant px-gutter-md py-2 font-body text-body-sm">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isParcel}
                    onChange={(e) => setIsParcel(e.target.checked)}
                    className="h-4 w-4 accent-light-primary"
                  />
                  Pack as parcel
                </span>
                <span className="tabular-nums text-light-on-surface-variant">
                  +{formatRupees(parcelChargeMinor)}
                </span>
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleOpenNewBill()}
                className="min-h-11 rounded bg-light-primary font-label text-label-lg text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
              >
                Open Empty Bill
              </button>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Tip: You can also tap any menu item on the left to open a bill automatically.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-light-outline-variant pb-gutter-sm">
                <div>
                  <h2 className="font-headline text-headline-md">
                    Bill #{activeOrder.id}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {activeOrder.customer_name} · {activeOrder.channel}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    try {
                      const res = await adminApi.toggleParcel(
                        activeOrder.id,
                        !activeOrder.is_parcel
                      );
                      syncOrder(res.order);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : "Failed.");
                    }
                  }}
                  className={`rounded-full px-3 py-1 font-label text-label-sm ${
                    activeOrder.is_parcel
                      ? "bg-popular-bg text-popular-text"
                      : "border border-light-outline-variant text-light-on-surface-variant"
                  }`}
                >
                  {activeOrder.is_parcel ? "Parcel ON" : "+ Parcel"}
                </button>
              </div>

              <ul className="divide-y divide-light-surface-container">
                {activeOrder.items.length === 0 ? (
                  <li className="py-gutter-md text-center font-body text-body-sm text-light-on-surface-variant">
                    Tap items on the left to add them to this bill.
                  </li>
                ) : (
                  activeOrder.items.map((line) => {
                    const editable =
                      line.line_status === "PENDING" && line.line_kind === "ITEM";
                    const removable = line.line_status === "PENDING";
                    return (
                      <li key={line.id} className="flex items-center justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <p className="font-body text-body-md font-bold">
                            {line.item_name}
                            {line.portion_name ? ` (${line.portion_name})` : ""}
                          </p>
                          <p className="font-body text-body-sm tabular-nums text-light-on-surface-variant">
                            {formatRupees(line.unit_price_minor)} × {line.quantity} ·{" "}
                            {line.line_status}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {editable && (
                            <>
                              <button
                                type="button"
                                disabled={busy || line.quantity <= 1}
                                onClick={async () => {
                                  const res = await adminApi.updateOrderItemQty(
                                    activeOrder.id,
                                    line.id,
                                    line.quantity - 1
                                  );
                                  syncOrder(res.order);
                                }}
                                className="rounded border border-light-outline-variant p-1 disabled:opacity-40"
                              >
                                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  const res = await adminApi.updateOrderItemQty(
                                    activeOrder.id,
                                    line.id,
                                    line.quantity + 1
                                  );
                                  syncOrder(res.order);
                                }}
                                className="rounded border border-light-outline-variant p-1"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  const res = await adminApi.serveOrderItem(
                                    activeOrder.id,
                                    line.id
                                  );
                                  syncOrder(res.order);
                                }}
                                aria-label="Mark served"
                                className="rounded bg-light-primary p-1 text-light-on-primary"
                              >
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </>
                          )}
                          {removable && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                try {
                                  const res = await adminApi.removeOrderItem(
                                    activeOrder.id,
                                    line.id
                                  );
                                  syncOrder(res.order);
                                } catch (err) {
                                  setError(err instanceof Error ? err.message : "Failed.");
                                }
                              }}
                              aria-label="Remove item"
                              className="rounded border border-light-outline-variant p-1 text-light-error"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                          <span className="ml-1 w-14 text-right font-label text-label-sm tabular-nums">
                            {formatRupees(line.line_total_minor)}
                          </span>
                        </div>
                      </li>
                    );
                  })
                )}
              </ul>

              <div className="border-t border-light-outline-variant pt-gutter-sm text-sm">
                <div className="flex justify-between">
                  <span className="text-light-on-surface-variant">Total</span>
                  <span className="font-title text-title-md tabular-nums">
                    {formatRupees(activeOrder.total_minor)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-light-on-surface-variant">Paid</span>
                  <span className="tabular-nums text-veg">
                    {formatRupees(activeOrder.paid_minor)}
                  </span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>Balance due</span>
                  <span className="tabular-nums text-light-error">
                    {formatRupees(activeOrder.balance_minor)}
                  </span>
                </div>
              </div>

              {activeOrder.balance_minor > 0 && (
                <div className="flex flex-col gap-2 border-t border-light-outline-variant pt-gutter-sm">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPayMethod("CASH")}
                      className={`rounded border py-1.5 font-label text-label-sm ${
                        payMethod === "CASH"
                          ? "border-light-primary bg-light-secondary-container text-light-on-secondary-container"
                          : "border-light-outline-variant"
                      }`}
                    >
                      CASH
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayMethod("UPI")}
                      className={`rounded border py-1.5 font-label text-label-sm ${
                        payMethod === "UPI"
                          ? "border-light-primary bg-light-secondary-container text-light-on-secondary-container"
                          : "border-light-outline-variant"
                      }`}
                    >
                      UPI
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={payAmountRupees}
                      onChange={(e) => setPayAmountRupees(e.target.value)}
                      placeholder="Amount (₹)"
                      className="rounded border border-light-outline-variant px-2 py-1.5 font-body text-body-sm tabular-nums"
                    />
                    <input
                      type="text"
                      value={payRef}
                      onChange={(e) => setPayRef(e.target.value)}
                      placeholder="UTR / note (opt)"
                      className="rounded border border-light-outline-variant px-2 py-1.5 font-body text-body-sm"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRecordPayment()}
                    className="min-h-10 rounded bg-light-primary font-label text-label-lg text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
                  >
                    Record {payMethod} Payment
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={busy || activeOrder.balance_minor > 0}
                onClick={() => void handleCloseBill()}
                className="min-h-10 rounded border border-light-primary font-label text-label-lg text-light-primary hover:bg-light-secondary-container disabled:opacity-40"
              >
                Close Bill
              </button>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
