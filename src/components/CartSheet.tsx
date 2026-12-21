import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBag,
  X,
} from "lucide-react";
import { formatRupees, type MenuItem, type MenuPortion } from "../api/menu";
import {
  createOrder,
  fetchOrderByToken,
  type PublicOrderResponse,
} from "../api/orders";
import { VegMark } from "./VegMark";

export interface CartEntry {
  item: MenuItem;
  portion: MenuPortion;
  quantity: number;
}

interface CartSheetProps {
  open: boolean;
  shopName: string;
  parcelChargeMinor: number;
  entries: CartEntry[];
  totalMinor: number;
  onClose: () => void;
  onUpdateQuantity: (itemId: number, portionId: number, delta: number) => void;
  onOrderCreated: () => void;
}

const PHONE_REGEX = /^[0-9+]+$/;

export function CartSheet({
  open,
  shopName,
  parcelChargeMinor,
  entries,
  totalMinor,
  onClose,
  onUpdateQuantity,
  onOrderCreated,
}: CartSheetProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [includeParcel, setIncludeParcel] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [confirmedOrder, setConfirmedOrder] =
    useState<PublicOrderResponse | null>(null);
  const [refreshingBill, setRefreshingBill] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  if (!open) return null;

  const estimatedTotalMinor =
    totalMinor + (includeParcel ? parcelChargeMinor : 0);

  const handleClose = () => {
    setFormError(null);
    setLookupError(null);
    onClose();
  };

  const handleStartNewOrder = () => {
    setConfirmedOrder(null);
    setCustomerName("");
    setCustomerPhone("");
    setIncludeParcel(false);
    setFormError(null);
    setLookupError(null);
    onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting || entries.length === 0) return;

    const trimmedName = customerName.trim();
    const trimmedPhone = customerPhone.trim();

    if (trimmedName.length < 1 || trimmedName.length > 60) {
      setFormError("Please enter your name (1 to 60 characters).");
      return;
    }

    if (
      trimmedPhone.length < 10 ||
      trimmedPhone.length > 15 ||
      !PHONE_REGEX.test(trimmedPhone)
    ) {
      setFormError(
        "Please enter a valid phone number (10 to 15 digits, optional '+')."
      );
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setLookupError(null);

    try {
      const order = await createOrder({
        customer_name: trimmedName,
        customer_phone: trimmedPhone,
        include_parcel_charge: includeParcel,
        items: entries.map(({ portion, quantity }) => ({
          portion_id: portion.id,
          quantity,
        })),
      });
      setConfirmedOrder(order);
      onOrderCreated();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not place your order."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefreshBill = async () => {
    if (!confirmedOrder || refreshingBill) return;
    setRefreshingBill(true);
    setLookupError(null);
    try {
      const updated = await fetchOrderByToken(confirmedOrder.bill_token);
      setConfirmedOrder(updated);
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : "Could not refresh bill status."
      );
    } finally {
      setRefreshingBill(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end bg-light-on-surface/40 md:items-center md:justify-end"
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-dialog-title"
        className="flex max-h-[88vh] w-full flex-col rounded-t-xl border-t border-light-outline-variant bg-light-surface text-light-on-surface md:h-full md:max-h-full md:w-[420px] md:rounded-none md:border-l md:border-t-0"
      >
        {/* Cart Header */}
        <div className="flex shrink-0 items-center justify-between gap-gutter-sm border-b border-light-outline-variant px-gutter-lg py-gutter-lg">
          <div>
            <h2
              id="cart-dialog-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              {confirmedOrder ? "Order Placed" : "Your Order"}
            </h2>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              {shopName}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close cart"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Confirmed Order View */}
        {confirmedOrder ? (
          <>
            <div className="flex flex-1 flex-col gap-gutter-md overflow-y-auto px-gutter-lg py-gutter-lg">
              <div className="flex items-start gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-light-secondary-container text-light-on-secondary-container">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-title text-title-md text-light-on-surface">
                    Thank you, {confirmedOrder.customer_name}
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Status: <span className="font-bold">{confirmedOrder.status}</span>
                    {" · "}
                    <span className="font-bold">{confirmedOrder.bill_status}</span>
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
                <p className="font-label text-label-sm text-light-on-surface-variant">
                  Bill token
                </p>
                <p className="mt-1 break-all font-mono text-mono-sm text-light-on-surface">
                  {confirmedOrder.bill_token}
                </p>
              </div>

              <div className="flex flex-col gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
                {confirmedOrder.items.map((line, index) => (
                  <div
                    key={`${line.line_kind}-${line.item_name}-${line.portion_name ?? "none"}-${index}`}
                    className="flex items-center justify-between gap-gutter-sm py-1"
                  >
                    <div className="min-w-0">
                      <p className="font-body text-body-md text-light-on-surface">
                        {line.item_name}
                        {line.portion_name ? ` (${line.portion_name})` : ""}
                      </p>
                      <p className="font-body text-body-sm tabular-nums text-light-on-surface-variant">
                        {line.quantity} × {formatRupees(line.unit_price_minor)}
                        {" · "}
                        {line.line_status}
                      </p>
                    </div>
                    <span className="shrink-0 font-label text-label-lg tabular-nums text-light-on-surface">
                      {formatRupees(line.line_total_minor)}
                    </span>
                  </div>
                ))}

                <div className="mt-gutter-xs flex items-center justify-between border-t border-light-outline-variant pt-gutter-sm">
                  <span className="font-title text-title-md text-light-on-surface">
                    Total
                  </span>
                  <span className="font-title text-title-md tabular-nums text-light-on-surface">
                    {formatRupees(confirmedOrder.total_minor)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-light-on-surface-variant">
                  <span className="font-body text-body-sm">Balance due</span>
                  <span className="font-body text-body-sm tabular-nums">
                    {formatRupees(confirmedOrder.balance_minor)}
                  </span>
                </div>
              </div>

              {lookupError && (
                <div
                  role="alert"
                  className="flex items-center gap-gutter-xs rounded-md border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="font-body text-body-sm">{lookupError}</span>
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-col gap-gutter-sm border-t border-light-outline-variant bg-light-surface-container-low px-gutter-lg py-gutter-lg">
              <button
                type="button"
                disabled={refreshingBill}
                onClick={() => void handleRefreshBill()}
                className="inline-flex min-h-11 w-full items-center justify-center gap-gutter-xs rounded border border-light-primary bg-light-surface-container-lowest px-gutter-lg py-gutter-sm text-light-primary transition-colors duration-state-change ease-state-change hover:bg-light-secondary-container disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshingBill ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span className="font-label text-label-lg">
                  {refreshingBill ? "Checking bill..." : "Refresh bill status"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleStartNewOrder}
                className="inline-flex min-h-11 w-full items-center justify-center rounded bg-light-primary px-gutter-lg py-gutter-sm text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
              >
                <span className="font-label text-label-lg">Back to Menu</span>
              </button>
            </div>
          </>
        ) : (
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="flex min-h-0 flex-1 flex-col"
          >
            {/* Cart Body */}
            <div className="flex flex-1 flex-col gap-gutter-md overflow-y-auto px-gutter-lg py-gutter-lg">
              {entries.length === 0 ? (
                <div className="flex flex-col items-center gap-gutter-sm py-gutter-xl text-center">
                  <ShoppingBag
                    className="h-8 w-8 text-light-on-surface-variant"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                  <p className="font-title text-title-md text-light-on-surface">
                    Your cart is empty
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Add dishes from the menu to start your order.
                  </p>
                </div>
              ) : (
                <>
                  {entries.map(({ item, portion, quantity }) => (
                    <div
                      key={`${item.id}:${portion.id}`}
                      className="flex items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md"
                    >
                      <div className="flex min-w-0 items-start gap-gutter-sm">
                        <VegMark className="mt-1" />
                        <div className="min-w-0">
                          <p className="font-title text-title-md text-light-on-surface">
                            {item.name}
                          </p>
                          <p className="font-body text-body-sm tabular-nums text-light-on-surface-variant">
                            {portion.name} · {formatRupees(portion.price_minor)}{" "}
                            each
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-gutter-md">
                        <div className="inline-flex items-center rounded border border-light-outline-variant bg-light-surface">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() =>
                              onUpdateQuantity(item.id, portion.id, -1)
                            }
                            aria-label={`Decrease ${item.name} (${portion.name})`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-l text-light-primary hover:bg-light-surface-container-low disabled:opacity-50"
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <span className="min-w-5 px-gutter-xs text-center font-label text-label-lg tabular-nums">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() =>
                              onUpdateQuantity(item.id, portion.id, 1)
                            }
                            aria-label={`Increase ${item.name} (${portion.name})`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-r text-light-primary hover:bg-light-surface-container-low disabled:opacity-50"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                        <span className="w-12 text-right font-label text-label-lg tabular-nums text-light-on-surface">
                          {formatRupees(portion.price_minor * quantity)}
                        </span>
                      </div>
                    </div>
                  ))}

                  {/* Customer Details */}
                  <div className="flex flex-col gap-gutter-sm border-t border-light-outline-variant pt-gutter-md">
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="checkout-name"
                        className="font-label text-label-sm text-light-on-surface"
                      >
                        Your name
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        required
                        maxLength={60}
                        disabled={submitting}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="e.g. Aarav"
                        className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none focus:border-light-primary disabled:opacity-60"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="checkout-phone"
                        className="font-label text-label-sm text-light-on-surface"
                      >
                        Phone number
                      </label>
                      <input
                        id="checkout-phone"
                        type="tel"
                        required
                        maxLength={15}
                        disabled={submitting}
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="10 to 15 digits"
                        className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none focus:border-light-primary disabled:opacity-60"
                      />
                    </div>

                    {parcelChargeMinor > 0 && (
                      <label className="mt-gutter-xs flex cursor-pointer items-center justify-between rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm">
                        <span className="flex items-center gap-gutter-sm">
                          <input
                            type="checkbox"
                            disabled={submitting}
                            checked={includeParcel}
                            onChange={(e) => setIncludeParcel(e.target.checked)}
                            className="h-4 w-4 accent-light-primary"
                          />
                          <span className="font-body text-body-md text-light-on-surface">
                            Pack as parcel
                          </span>
                        </span>
                        <span className="font-label text-label-sm tabular-nums text-light-on-surface-variant">
                          +{formatRupees(parcelChargeMinor)}
                        </span>
                      </label>
                    )}

                    {formError && (
                      <div
                        role="alert"
                        className="flex items-center gap-gutter-xs rounded-md border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container"
                      >
                        <AlertCircle
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="font-body text-body-sm">
                          {formError}
                        </span>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Cart Footer Summary */}
            {entries.length > 0 && (
              <div className="flex shrink-0 flex-col gap-gutter-md border-t border-light-outline-variant bg-light-surface-container-low px-gutter-lg py-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between text-light-on-surface-variant">
                    <span className="font-body text-body-sm">Items total</span>
                    <span className="font-body text-body-sm tabular-nums">
                      {formatRupees(totalMinor)}
                    </span>
                  </div>
                  {includeParcel && parcelChargeMinor > 0 && (
                    <div className="flex items-center justify-between text-light-on-surface-variant">
                      <span className="font-body text-body-sm">
                        Parcel charge
                      </span>
                      <span className="font-body text-body-sm tabular-nums">
                        {formatRupees(parcelChargeMinor)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-light-outline-variant pt-gutter-sm">
                    <span className="font-title text-title-md text-light-on-surface">
                      Estimated total
                    </span>
                    <span className="font-title text-title-md tabular-nums text-light-on-surface">
                      {formatRupees(estimatedTotalMinor)}
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded bg-light-primary px-gutter-lg py-gutter-sm text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="font-label text-label-lg tabular-nums">
                    {submitting
                      ? "Placing order..."
                      : `Place Order · ${formatRupees(estimatedTotalMinor)}`}
                  </span>
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
