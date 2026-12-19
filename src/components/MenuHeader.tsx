import { ShoppingBag } from "lucide-react";
import { TABLE_LABEL } from "../data/menu";

interface MenuHeaderProps {
  cartCount: number;
  onOpenCart: () => void;
}

export function MenuHeader({ cartCount, onOpenCart }: MenuHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-light-outline-variant bg-light-surface">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-gutter-sm px-page-margin md:px-gutter-xl">
        {/* Brand Logo & Name */}
        <div className="flex min-w-0 items-center gap-gutter-sm">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-light-primary"
            aria-hidden="true"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M5 13C5 16.866 8.13401 20 12 20C15.866 20 19 16.866 19 13H5Z"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M12 4C10.5 5.8 10.5 7.5 12 9.5"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M16 5.5C15 6.8 15 8 16 9.5"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M8 5.5C7 6.8 7 8 8 9.5"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="font-title text-title-md leading-tight text-light-on-surface">
              Kesar Kitchen
            </p>
            <div className="mt-0.5 flex items-center gap-gutter-xs">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-veg"
                aria-hidden="true"
              />
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                {TABLE_LABEL}
              </span>
            </div>
          </div>
        </div>

        {/* Header Cart Button */}
        <button
          type="button"
          onClick={onOpenCart}
          aria-label="Open cart"
          className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
        >
          <ShoppingBag className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          {cartCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-light-primary px-1 font-label text-label-sm tabular-nums text-light-on-primary">
              {cartCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
