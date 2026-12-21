import { ArrowRight } from "lucide-react";
import { formatRupees } from "../api/menu";

interface StickyCartBarProps {
  itemCount: number;
  subtotalMinor: number;
  onOpenCart: () => void;
}

export function StickyCartBar({
  itemCount,
  subtotalMinor,
  onOpenCart,
}: StickyCartBarProps) {
  if (itemCount === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 p-page-margin md:px-gutter-xl">
      <div className="mx-auto max-w-5xl">
        <div className="pointer-events-auto flex items-center justify-between gap-gutter-md rounded-lg border border-light-primary-container bg-light-primary p-gutter-md text-light-on-primary">
          <div className="flex min-w-0 flex-col">
            <span className="font-label text-label-sm tabular-nums opacity-90">
              {itemCount === 1 ? "1 item added" : `${itemCount} items added`}
            </span>
            <span className="font-title text-title-md tabular-nums">
              {formatRupees(subtotalMinor)} total
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-gutter-xs rounded bg-light-surface-container-lowest px-gutter-lg py-gutter-sm text-light-primary transition-colors duration-state-change ease-state-change hover:bg-light-secondary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-on-primary"
          >
            <span className="font-label text-label-lg">View Cart</span>
            <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
