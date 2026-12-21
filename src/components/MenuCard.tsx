import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cartKey, formatRupees, type MenuItem, type MenuPortion } from "../api/menu";
import { VegMark } from "./VegMark";

interface MenuCardProps {
  item: MenuItem;
  cart: Record<string, number>;
  onUpdateQuantity: (itemId: number, portionId: number, delta: number) => void;
}

export function MenuCard({ item, cart, onUpdateQuantity }: MenuCardProps) {
  const [selectedPortionId, setSelectedPortionId] = useState<number>(
    item.portions[0].id
  );

  const selectedPortion: MenuPortion =
    item.portions.find((p) => p.id === selectedPortionId) ?? item.portions[0];

  const quantity = cart[cartKey(item.id, selectedPortion.id)] ?? 0;

  return (
    <article className="flex h-full flex-col justify-between gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
      <div className="flex min-w-0 flex-col gap-gutter-xs">
        <div className="flex items-center gap-gutter-sm">
          <VegMark />
          {item.is_quick_add && (
            <span className="inline-flex items-center rounded-full bg-popular-bg px-gutter-sm py-0.5 font-label text-label-sm text-popular-text">
              Quick add
            </span>
          )}
        </div>
        <h3 className="font-title text-title-md text-light-on-surface">
          {item.name}
        </h3>
        {item.description && (
          <p className="text-pretty font-body text-body-sm text-light-on-surface-variant">
            {item.description}
          </p>
        )}

        {item.portions.length > 1 && (
          <div
            className="mt-gutter-xs flex flex-wrap gap-gutter-xs"
            role="group"
            aria-label={`${item.name} portion size`}
          >
            {item.portions.map((portion) => {
              const active = portion.id === selectedPortion.id;
              return (
                <button
                  key={portion.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedPortionId(portion.id)}
                  className={
                    active
                      ? "inline-flex items-center gap-1 rounded-full bg-light-secondary-container px-gutter-sm py-1 font-label text-label-sm text-light-on-secondary-container transition-colors duration-state-change ease-state-change"
                      : "inline-flex items-center gap-1 rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1 font-label text-label-sm text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low"
                  }
                >
                  <span>{portion.name}</span>
                  <span className="tabular-nums opacity-80">
                    {formatRupees(portion.price_minor)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <footer className="flex items-center justify-between border-t border-light-surface-container pt-gutter-sm">
        <div className="flex flex-col">
          <span className="font-title text-title-md tabular-nums text-light-on-surface">
            {formatRupees(selectedPortion.price_minor)}
          </span>
          {item.portions.length === 1 && (
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {selectedPortion.name}
            </span>
          )}
        </div>

        {quantity > 0 ? (
          <div className="inline-flex min-h-10 items-center rounded bg-light-primary text-light-on-primary">
            <button
              type="button"
              onClick={() => onUpdateQuantity(item.id, selectedPortion.id, -1)}
              aria-label={`Decrease ${item.name} (${selectedPortion.name}) quantity`}
              className="inline-flex h-10 w-9 items-center justify-center rounded-l transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-on-primary"
            >
              <Minus className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <span className="min-w-6 px-gutter-xs text-center font-label text-label-lg tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => onUpdateQuantity(item.id, selectedPortion.id, 1)}
              aria-label={`Increase ${item.name} (${selectedPortion.name}) quantity`}
              className="inline-flex h-10 w-9 items-center justify-center rounded-r transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-on-primary"
            >
              <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onUpdateQuantity(item.id, selectedPortion.id, 1)}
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
