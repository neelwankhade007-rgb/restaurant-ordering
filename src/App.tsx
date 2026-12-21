import { useEffect, useMemo, useState } from "react";
import { AlertCircle, RefreshCw, Search, UtensilsCrossed } from "lucide-react";
import { cartKey, fetchMenu, type MenuCategory, type MenuItem, type MenuPortion } from "./api/menu";
import { CartSheet, type CartEntry } from "./components/CartSheet";
import { MenuCard } from "./components/MenuCard";
import { MenuHeader } from "./components/MenuHeader";
import { StickyCartBar } from "./components/StickyCartBar";

function App() {
  const [shopName, setShopName] = useState("Menu");
  const [parcelChargeMinor, setParcelChargeMinor] = useState(0);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeCategoryId, setActiveCategoryId] = useState<number | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);

  const [reloadToken, setReloadToken] = useState(0);

  const retryLoad = () => {
    setLoading(true);
    setError(null);
    setReloadToken((n) => n + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchMenu(controller.signal)
      .then((data) => {
        setShopName(data.shop?.shop_name ?? "Menu");
        setParcelChargeMinor(data.shop?.parcel_charge_minor ?? 0);
        setCategories(data.categories);
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(
          err instanceof Error ? err.message : "Could not load the menu."
        );
        setLoading(false);
      });
    return () => controller.abort();
  }, [reloadToken]);

  const allItems = useMemo(() => {
    return categories.flatMap((category) =>
      category.items.map((item) => ({ ...item, categoryId: category.id }))
    );
  }, [categories]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      const matchesCategory =
        activeCategoryId === "all" || item.categoryId === activeCategoryId;
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        (item.description?.toLowerCase().includes(query) ?? false);
      return matchesCategory && matchesSearch;
    });
  }, [allItems, activeCategoryId, searchQuery]);

  const itemLookup = useMemo(() => {
    const map = new Map<string, { item: MenuItem; portion: MenuPortion }>();
    for (const item of allItems) {
      for (const portion of item.portions) {
        map.set(cartKey(item.id, portion.id), { item, portion });
      }
    }
    return map;
  }, [allItems]);

  const { entries, itemCount, totalMinor } = useMemo(() => {
    const list: CartEntry[] = [];
    let count = 0;
    let sum = 0;

    for (const [key, quantity] of Object.entries(cart)) {
      if (quantity <= 0) continue;
      const match = itemLookup.get(key);
      if (!match) continue;
      list.push({ item: match.item, portion: match.portion, quantity });
      count += quantity;
      sum += match.portion.price_minor * quantity;
    }

    return { entries: list, itemCount: count, totalMinor: sum };
  }, [cart, itemLookup]);

  const updateQuantity = (itemId: number, portionId: number, delta: number) => {
    const key = cartKey(itemId, portionId);
    setCart((current) => {
      const nextQty = (current[key] ?? 0) + delta;
      if (nextQty <= 0) {
        const next = { ...current };
        delete next[key];
        return next;
      }
      return { ...current, [key]: nextQty };
    });
  };

  const resetFilters = () => {
    setActiveCategoryId("all");
    setSearchQuery("");
  };

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-light-surface font-body text-light-on-surface selection:bg-light-secondary-container selection:text-light-on-secondary-container">
      <MenuHeader
        shopName={shopName}
        cartCount={itemCount}
        onOpenCart={() => setCartOpen(true)}
      />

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
              Freshly prepared favourites made to order. Browse the menu and
              pick your portions.
            </p>
          </div>
          <div className="md:col-span-6">
            <div className="aspect-video w-full overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container">
              <img
                src="/images/welcome_spread.jpg"
                alt="Freshly prepared food spread"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* Loading State */}
        {loading && (
          <section
            aria-label="Loading menu"
            className="flex flex-col gap-gutter-md"
          >
            <div className="h-11 w-full rounded-md border border-light-outline-variant bg-light-surface-container-low animate-pulse md:max-w-md" />
            <div className="flex gap-gutter-sm">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-9 w-20 rounded-full bg-light-surface-container animate-pulse"
                />
              ))}
            </div>
            <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-44 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md animate-pulse"
                />
              ))}
            </div>
          </section>
        )}

        {/* Error State */}
        {!loading && error && (
          <section
            role="alert"
            className="flex flex-col items-center gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-xl text-center"
          >
            <AlertCircle
              className="h-8 w-8 text-light-error"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <p className="font-title text-title-md text-light-on-surface">
              Unable to load menu
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {error}
            </p>
            <button
              type="button"
              onClick={retryLoad}
              className="mt-gutter-xs inline-flex min-h-10 items-center justify-center gap-gutter-xs rounded border border-light-primary bg-light-surface-container-lowest px-gutter-lg py-gutter-xs text-light-primary transition-colors duration-state-change ease-state-change hover:bg-light-secondary-container"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span className="font-label text-label-lg">Try again</span>
            </button>
          </section>
        )}

        {/* Loaded Menu */}
        {!loading && !error && (
          <>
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
                  placeholder="Search menu items..."
                  className="w-full border-0 bg-transparent py-gutter-md pl-gutter-sm pr-gutter-md font-body text-body-md text-light-on-surface outline-none placeholder:text-light-on-surface-variant"
                />
              </form>

              <div
                role="tablist"
                aria-label="Menu categories"
                className="no-scrollbar flex items-center gap-gutter-sm overflow-x-auto py-gutter-xs"
              >
                <button
                  type="button"
                  aria-pressed={activeCategoryId === "all"}
                  onClick={() => setActiveCategoryId("all")}
                  className={
                    activeCategoryId === "all"
                      ? "inline-flex min-h-9 shrink-0 items-center justify-center rounded-full bg-light-primary px-gutter-lg py-gutter-xs text-light-on-primary transition-colors duration-state-change ease-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                      : "inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-xs text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                  }
                >
                  <span className="font-label text-label-lg">All</span>
                </button>
                {categories.map((category) => {
                  const selected = activeCategoryId === category.id;
                  return (
                    <button
                      key={category.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setActiveCategoryId(category.id)}
                      className={
                        selected
                          ? "inline-flex min-h-9 shrink-0 items-center justify-center rounded-full bg-light-primary px-gutter-lg py-gutter-xs text-light-on-primary transition-colors duration-state-change ease-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                          : "inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-xs text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
                      }
                    >
                      <span className="font-label text-label-lg">
                        {category.name}
                      </span>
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
                  {filteredItems.length === 1
                    ? "1 item"
                    : `${filteredItems.length} items`}
                </span>
              </div>

              {filteredItems.length > 0 ? (
                <div className="grid grid-cols-1 items-stretch gap-gutter-md md:grid-cols-2 lg:grid-cols-3">
                  {filteredItems.map((item) => (
                    <MenuCard
                      key={item.id}
                      item={item}
                      cart={cart}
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
                    No matching items
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Try another search term or clear your category filter.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-gutter-xs inline-flex min-h-10 items-center justify-center rounded border border-light-primary bg-light-surface-container-lowest px-gutter-lg py-gutter-xs text-light-primary transition-colors duration-state-change ease-state-change hover:bg-light-secondary-container"
                  >
                    <span className="font-label text-label-lg">
                      Show all items
                    </span>
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      <StickyCartBar
        itemCount={itemCount}
        subtotalMinor={totalMinor}
        onOpenCart={() => setCartOpen(true)}
      />

      <CartSheet
        open={cartOpen}
        shopName={shopName}
        parcelChargeMinor={parcelChargeMinor}
        entries={entries}
        totalMinor={totalMinor}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={updateQuantity}
        onOrderCreated={() => setCart({})}
      />
    </div>
  );
}

export default App;
