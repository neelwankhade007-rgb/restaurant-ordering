import { CheckCircle2, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { TABLE_LABEL, type MenuItem } from "../data/menu";
import { VegMark } from "./VegMark";

export interface CartEntry {
  item: MenuItem;
  quantity: number;
}

interface CartSheetProps {
  open: boolean;
  confirmed: boolean;
  entries: CartEntry[];
  subtotal: number;
  tax: number;
  total: number;
  onClose: () => void;
  onUpdateQuantity: (id: string, delta: number) => void;
  onPlaceOrder: () => void;
}

export function CartSheet({
  open,
  confirmed,
  entries,
  subtotal,
  tax,
  total,
  onClose,
  onUpdateQuantity,
  onPlaceOrder,
}: CartSheetProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end bg-light-on-surface/40 md:items-center md:justify-end"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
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
              Your Order
            </h2>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              {TABLE_LABEL}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {confirmed ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-gutter-md px-gutter-lg py-gutter-xl text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-light-secondary-container text-light-on-secondary-container">
              <CheckCircle2 className="h-[26px] w-[26px]" aria-hidden="true" />
            </div>
            <h3 className="font-headline text-headline-md text-light-on-surface">
              Order sent to kitchen
            </h3>
            <p className="max-w-prose font-body text-body-md text-light-on-surface-variant">
              Your freshly prepared dishes will be served at Table 04 in about
              15–20 minutes.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-gutter-sm inline-flex min-h-11 items-center justify-center rounded bg-light-primary px-gutter-xl py-gutter-sm text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
            >
              <span className="font-label text-label-lg">Back to Menu</span>
            </button>
          </div>
        ) : (
          <>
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
                entries.map(({ item, quantity }) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md"
                  >
                    <div className="flex min-w-0 items-start gap-gutter-sm">
                      {item.veg && <VegMark className="mt-1" />}
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-light-on-surface">
                          {item.name}
                        </p>
                        <p className="font-body text-body-sm tabular-nums text-light-on-surface-variant">
                          ₹{item.price} each
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-gutter-md">
                      <div className="inline-flex items-center rounded border border-light-outline-variant bg-light-surface">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, -1)}
                          aria-label={`Decrease ${item.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-l text-light-primary hover:bg-light-surface-container-low"
                        >
                          <Minus className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <span className="min-w-5 px-gutter-xs text-center font-label text-label-lg tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.id, 1)}
                          aria-label={`Increase ${item.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-r text-light-primary hover:bg-light-surface-container-low"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                      <span className="w-12 text-right font-label text-label-lg tabular-nums text-light-on-surface">
                        ₹{item.price * quantity}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Cart Footer Summary & Checkout */}
            {entries.length > 0 && (
              <div className="flex shrink-0 flex-col gap-gutter-md border-t border-light-outline-variant bg-light-surface-container-low px-gutter-lg py-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Item subtotal
                    </span>
                    <span className="font-body text-body-sm tabular-nums text-light-on-surface">
                      ₹{subtotal}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      GST (5%)
                    </span>
                    <span className="font-body text-body-sm tabular-nums text-light-on-surface">
                      ₹{tax}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-light-outline-variant pt-gutter-sm">
                    <span className="font-title text-title-md text-light-on-surface">
                      Total amount
                    </span>
                    <span className="font-title text-title-md tabular-nums text-light-on-surface">
                      ₹{total}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onPlaceOrder}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded bg-light-primary px-gutter-lg py-gutter-sm text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary active:scale-[0.99]"
                >
                  <span className="font-label text-label-lg tabular-nums">
                    Place Order · ₹{total}
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
