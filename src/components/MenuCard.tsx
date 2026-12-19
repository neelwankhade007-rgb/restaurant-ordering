import { Minus, Plus } from "lucide-react";
import type { MenuItem } from "../data/menu";
import { VegMark } from "./VegMark";

interface MenuCardProps {
  item: MenuItem;
  quantity: number;
  onUpdateQuantity: (id: string, delta: number) => void;
}

export function MenuCard({ item, quantity, onUpdateQuantity }: MenuCardProps) {
  return (
    <article className="flex h-full flex-col justify-between gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
      <div className="flex items-start gap-gutter-md">
        <div className="flex min-w-0 flex-1 flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            {item.veg && <VegMark />}
            {item.popular && (
              <span className="inline-flex items-center rounded-full bg-popular-bg px-gutter-sm py-0.5 font-label text-label-sm text-popular-text">
                Popular
              </span>
            )}
          </div>
          <h3 className="font-title text-title-md text-light-on-surface">
            {item.name}
          </h3>
          <p className="text-pretty font-body text-body-sm text-light-on-surface-variant">
            {item.description}
          </p>
        </div>

        <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md border border-light-surface-container-high bg-light-surface-container">
          <img
            src={item.image}
            alt={item.name}
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      <footer className="flex items-center justify-between border-t border-light-surface-container pt-gutter-sm">
        <span className="font-title text-title-md tabular-nums text-light-on-surface">
          ₹{item.price}
        </span>

        {quantity > 0 ? (
          <div className="inline-flex min-h-10 items-center rounded bg-light-primary text-light-on-primary">
            <button
              type="button"
              onClick={() => onUpdateQuantity(item.id, -1)}
              aria-label={`Decrease ${item.name} quantity`}
              className="inline-flex h-10 w-9 items-center justify-center rounded-l transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-on-primary"
            >
              <Minus className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <span className="min-w-6 px-gutter-xs text-center font-label text-label-lg tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => onUpdateQuantity(item.id, 1)}
              aria-label={`Increase ${item.name} quantity`}
              className="inline-flex h-10 w-9 items-center justify-center rounded-r transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-on-primary"
            >
              <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onUpdateQuantity(item.id, 1)}
            className="inline-flex min-h-10 items-center justify-center gap-gutter-xs rounded border border-light-primary bg-light-surface-container-lowest px-gutter-md py-gutter-xs text-light-primary transition-colors duration-state-change ease-state-change hover:bg-light-secondary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="font-label text-label-lg">Add</span>
          </button>
        )}
      </footer>
    </article>
  );
}
