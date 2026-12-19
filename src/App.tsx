import { useMemo, useState } from "react";
import { Search, UtensilsCrossed } from "lucide-react";
import { CartSheet, type CartEntry } from "./components/CartSheet";
import { MenuCard } from "./components/MenuCard";
import { MenuHeader } from "./components/MenuHeader";
import { StickyCartBar } from "./components/StickyCartBar";
import {
  GST_RATE,
  INITIAL_CART,
  MENU_CATEGORIES,
  MENU_ITEMS,
  WELCOME_IMAGE,
  type MenuCategory,
} from "./data/menu";

function App() {
  const [activeCategory, setActiveCategory] = useState<MenuCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<Record<string, number>>(INITIAL_CART);
  const [cartOpen, setCartOpen] = useState(false);
  const [orderConfirmed, setOrderConfirmed] = useState(false);

  const filteredMenu = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return MENU_ITEMS.filter((item) => {
      const matchesCategory =
        activeCategory === "All" || item.category === activeCategory;
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [activeCategory, searchQuery]);

  const { entries, itemCount, subtotal, tax, total } = useMemo(() => {
    const list: CartEntry[] = [];
    let count = 0;
    let sum = 0;

    for (const [id, quantity] of Object.entries(cart)) {
      if (quantity <= 0) continue;
      const item = MENU_ITEMS.find((entry) => entry.id === id);
      if (!item) continue;
      list.push({ item, quantity });
      count += quantity;
      sum += item.price * quantity;
    }

    const calculatedTax = Math.round(sum * GST_RATE);
    return {
      entries: list,
      itemCount: count,
      subtotal: sum,
      tax: calculatedTax,
      total: sum + calculatedTax,
    };
  }, [cart]);

  const updateQuantity = (id: string, delta: number) => {
    setCart((current) => {
      const nextQty = (current[id] || 0) + delta;
      if (nextQty <= 0) {
        const next = { ...current };
        delete next[id];
        return next;
      }
      return { ...current, [id]: nextQty };
    });
  };

  const openCart = () => {
    setOrderConfirmed(false);
    setCartOpen(true);
  };

  const closeCart = () => {
    setCartOpen(false);
  };

  const handlePlaceOrder = () => {
    setOrderConfirmed(true);
    setCart({});
  };

  const resetFilters = () => {
    setActiveCategory("All");
    setSearchQuery("");
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-light-surface font-body text-light-on-surface selection:bg-light-secondary-container selection:text-light-on-secondary-container">
      <MenuHeader cartCount={itemCount} onOpenCart={openCart} />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-gutter-xl px-page-margin pb-32 pt-gutter-xl md:px-gutter-xl">
        {/* Welcome Section */}
        <section
          aria-labelledby="welcome-heading"
          className="grid grid-cols-1 items-center gap-gutter-lg md:grid-cols-12 md:gap-gutter-xl"
        >
          <div className="flex flex-col gap-gutter-sm md:col-span-6">
            <h1
              id="welcome-heading"
              className="text-balance font-headline text-display-md-mobile text-light-on-surface md:text-display-md"
            >
              Good food, good moments.
            </h1>
            <p className="max-w-prose text-pretty font-body text-body-md text-light-on-surface-variant">
              Freshly cooked Indian classics, served warm at your table. Browse
              the menu and order whenever you&apos;re ready.
            </p>
          </div>
          <div className="md:col-span-6">
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container">
              <img
                src={WELCOME_IMAGE}
                alt="Casual Indian meal spread with butter naan, curry, and fresh lime soda"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* Search & Category Filters */}
        <section
          aria-label="Search and filter menu"
          className="flex flex-col gap-gutter-md"
        >
          <form
            role="search"
            onSubmit={(event) => event.preventDefault()}
            className="relative flex w-full items-center rounded-md border border-light-outline-variant bg-light-surface-container-lowest transition-colors duration-state-change ease-state-change focus-within:border-light-primary md:max-w-md"
          >
            <Search
              className="pointer-events-none ml-gutter-md h-5 w-5 shrink-0 text-light-on-surface-variant"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Search dishes"
              placeholder="Search paneer, biryani, naan..."
              className="w-full border-0 bg-transparent py-gutter-md pl-gutter-sm pr-gutter-md font-body text-body-md text-light-on-surface outline-none placeholder:text-light-on-surface-variant"
            />
          </form>

          <div
            role="tablist"
            aria-label="Menu categories"
            className="no-scrollbar flex items-center gap-gutter-sm overflow-x-auto py-gutter-xs"
          >
            {MENU_CATEGORIES.map((category) => {
              const selected = activeCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveCategory(category)}
                  className={
                    selected
                      ? "inline-flex min-h-9 shrink-0 items-center justify-center rounded-full bg-light-primary px-gutter-lg py-gutter-xs text-light-on-primary transition-colors duration-state-change ease-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                      : "inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-xs text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                  }
                >
                  <span className="font-label text-label-lg">{category}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Food Menu Grid */}
        <section
          aria-labelledby="menu-section-heading"
          className="flex flex-col gap-gutter-md"
        >
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <h2
              id="menu-section-heading"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Menu
            </h2>
            <span className="font-body text-body-sm tabular-nums text-light-on-surface-variant">
              {filteredMenu.length === 1
                ? "1 dish"
                : `${filteredMenu.length} dishes`}
            </span>
          </div>

          {filteredMenu.length > 0 ? (
            <div className="grid grid-cols-1 items-stretch gap-gutter-md md:grid-cols-2 lg:grid-cols-3">
              {filteredMenu.map((item) => (
                <MenuCard
                  key={item.id}
                  item={item}
                  quantity={cart[item.id] || 0}
                  onUpdateQuantity={updateQuantity}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-xl text-center">
              <UtensilsCrossed
                className="h-8 w-8 text-light-on-surface-variant"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <p className="font-title text-title-md text-light-on-surface">
                No matching dishes
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Try another dish name or clear your search filter.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-gutter-xs inline-flex min-h-10 items-center justify-center rounded border border-light-primary bg-light-surface-container-lowest px-gutter-lg py-gutter-xs text-light-primary transition-colors duration-state-change ease-state-change hover:bg-light-secondary-container"
              >
                <span className="font-label text-label-lg">
                  Show all dishes
                </span>
              </button>
            </div>
          )}
        </section>
      </main>

      <StickyCartBar
        itemCount={itemCount}
        subtotal={subtotal}
        onOpenCart={openCart}
      />

      <CartSheet
        open={cartOpen}
        confirmed={orderConfirmed}
        entries={entries}
        subtotal={subtotal}
        tax={tax}
        total={total}
        onClose={closeCart}
        onUpdateQuantity={updateQuantity}
        onPlaceOrder={handlePlaceOrder}
      />
    </div>
  );
}

export default App;
