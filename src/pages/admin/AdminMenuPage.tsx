import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Plus, Trash2 } from "lucide-react";
import {
  adminApi,
  formatRupeesToPaise,
  type AdminMenuCategory,
} from "../../api/admin";
import { formatRupees } from "../../api/menu";

export function AdminMenuPage() {
  const [categories, setCategories] = useState<AdminMenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [newCategoryName, setNewCategoryName] = useState("");

  const [newItemCategoryId, setNewItemCategoryId] = useState<number>(0);
  const [newItemName, setNewItemName] = useState("");
  const [newItemDesc, setNewItemDesc] = useState("");
  const [newItemQuickAdd, setNewItemQuickAdd] = useState(false);
  const [newItemPortionName, setNewItemPortionName] = useState("Regular");
  const [newItemPriceRupees, setNewItemPriceRupees] = useState("");

  const [portionDrafts, setPortionDrafts] = useState<
    Record<number, { name: string; price: string }>
  >({});

  const loadMenu = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.getMenu();
      setCategories(res.categories);
      if (res.categories.length > 0) {
        setNewItemCategoryId((prev) =>
          prev === 0 || !res.categories.some((c) => c.id === prev)
            ? res.categories[0].id
            : prev
        );
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load menu.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  const mutate = async (
    fn: () => Promise<{ categories: AdminMenuCategory[] }>,
    okMsg: string
  ) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fn();
      setCategories(res.categories);
      setNotice(okMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Operation failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddCategory = () => {
    const name = newCategoryName.trim();
    if (!name) return;
    void mutate(
      () => adminApi.createCategory({ name, sort_order: categories.length + 1 }),
      `Category "${name}" created.`
    );
    setNewCategoryName("");
  };

  const handleAddItem = () => {
    const name = newItemName.trim();
    const portionName = newItemPortionName.trim() || "Regular";
    const priceMinor = formatRupeesToPaise(newItemPriceRupees);
    if (!newItemCategoryId || !name || priceMinor === null) {
      setError("Enter item name, category, and a valid price in rupees.");
      return;
    }
    void mutate(
      () =>
        adminApi.createItem({
          category_id: newItemCategoryId,
          name,
          description: newItemDesc.trim() || null,
          is_quick_add: newItemQuickAdd,
          portions: [{ name: portionName, price_minor: priceMinor, is_available: true }],
        }),
      `Item "${name}" added.`
    );
    setNewItemName("");
    setNewItemDesc("");
    setNewItemQuickAdd(false);
    setNewItemPortionName("Regular");
    setNewItemPriceRupees("");
  };

  const handleAddPortion = (itemId: number) => {
    const draft = portionDrafts[itemId];
    if (!draft) return;
    const priceMinor = formatRupeesToPaise(draft.price);
    if (!draft.name.trim() || priceMinor === null) {
      setError("Enter portion name and valid price in rupees.");
      return;
    }
    void mutate(
      () =>
        adminApi.createPortion(itemId, {
          name: draft.name.trim(),
          price_minor: priceMinor,
          is_available: true,
        }),
      `Portion "${draft.name.trim()}" added.`
    );
    setPortionDrafts((prev) => ({ ...prev, [itemId]: { name: "", price: "" } }));
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      <div>
        <h1 className="font-headline text-display-md-mobile">Menu Management</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Changes reflect immediately in the customer menu API. Note: veg/non-veg
          flags are not columns in the current schema.
        </p>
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
      {notice && (
        <div className="rounded-md bg-light-secondary-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-secondary-container">
          {notice}
        </div>
      )}

      {/* Add Category + Add Item */}
      <div className="grid grid-cols-1 gap-gutter-md lg:grid-cols-2">
        <section className="flex flex-col gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
          <h2 className="font-title text-title-md">Add Category</h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="e.g. Desserts"
              className="flex-1 rounded border border-light-outline-variant px-gutter-md py-2 font-body text-body-sm"
            />
            <button
              type="button"
              disabled={busy || !newCategoryName.trim()}
              onClick={handleAddCategory}
              className="inline-flex items-center gap-1 rounded bg-light-primary px-gutter-md py-2 font-label text-label-sm text-light-on-primary disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </button>
          </div>
        </section>

        <section className="flex flex-col gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
          <h2 className="font-title text-title-md">Add Menu Item</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select
              value={newItemCategoryId}
              onChange={(e) => setNewItemCategoryId(Number(e.target.value))}
              className="rounded border border-light-outline-variant px-2 py-2 font-body text-body-sm"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder="Item name"
              className="rounded border border-light-outline-variant px-2 py-2 font-body text-body-sm"
            />
            <input
              type="text"
              value={newItemPortionName}
              onChange={(e) => setNewItemPortionName(e.target.value)}
              placeholder="Portion (e.g. Regular, Half)"
              className="rounded border border-light-outline-variant px-2 py-2 font-body text-body-sm"
            />
            <input
              type="text"
              value={newItemPriceRupees}
              onChange={(e) => setNewItemPriceRupees(e.target.value)}
              placeholder="Price (₹)"
              className="rounded border border-light-outline-variant px-2 py-2 font-body text-body-sm tabular-nums"
            />
          </div>
          <input
            type="text"
            value={newItemDesc}
            onChange={(e) => setNewItemDesc(e.target.value)}
            placeholder="Description (optional)"
            className="rounded border border-light-outline-variant px-2 py-2 font-body text-body-sm"
          />
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 font-body text-body-sm">
              <input
                type="checkbox"
                checked={newItemQuickAdd}
                onChange={(e) => setNewItemQuickAdd(e.target.checked)}
                className="h-4 w-4 accent-light-primary"
              />
              Quick-add item (e.g. Water Bottle)
            </label>
            <button
              type="button"
              disabled={busy || !newItemName.trim()}
              onClick={handleAddItem}
              className="rounded bg-light-primary px-gutter-md py-2 font-label text-label-sm text-light-on-primary disabled:opacity-50"
            >
              Create Item
            </button>
          </div>
        </section>
      </div>

      {/* Category & Item Tree */}
      {loading ? (
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Loading menu...
        </p>
      ) : (
        <div className="flex flex-col gap-gutter-lg">
          {categories.map((cat) => (
            <section
              key={cat.id}
              className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest"
            >
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant bg-light-surface-container-low px-gutter-lg py-gutter-md">
                <div className="flex items-center gap-2">
                  <h2 className="font-headline text-headline-md">{cat.name}</h2>
                  <span
                    className={`rounded-full px-2 py-0.5 font-label text-label-sm ${
                      cat.is_active
                        ? "bg-light-secondary-container text-light-on-secondary-container"
                        : "bg-light-error-container text-light-on-error-container"
                    }`}
                  >
                    {cat.is_active ? "Active" : "Hidden"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void mutate(
                        () =>
                          adminApi.updateCategory(cat.id, {
                            is_active: !cat.is_active,
                          }),
                        `Category "${cat.name}" updated.`
                      )
                    }
                    className="rounded border border-light-outline-variant bg-light-surface px-gutter-md py-1 font-label text-label-sm"
                  >
                    {cat.is_active ? "Hide" : "Activate"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        !window.confirm(
                          `Delete category "${cat.name}"? (Blocked if items exist.)`
                        )
                      )
                        return;
                      void mutate(
                        () => adminApi.deleteCategory(cat.id),
                        `Category "${cat.name}" deleted.`
                      );
                    }}
                    aria-label={`Delete ${cat.name}`}
                    className="rounded border border-light-outline-variant p-1.5 text-light-error hover:bg-light-error-container/40"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </header>

              {cat.items.length === 0 ? (
                <p className="p-gutter-lg font-body text-body-sm text-light-on-surface-variant">
                  No items in this category yet.
                </p>
              ) : (
                <div className="divide-y divide-light-surface-container">
                  {cat.items.map((item) => {
                    const draft = portionDrafts[item.id] ?? { name: "", price: "" };
                    return (
                      <div key={item.id} className="flex flex-col gap-gutter-sm p-gutter-lg">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-title text-title-md">
                                {item.name}
                              </h3>
                              {item.is_quick_add && (
                                <span className="rounded-full bg-popular-bg px-2 py-0.5 font-label text-label-sm text-popular-text">
                                  Quick add
                                </span>
                              )}
                              {!item.is_available && (
                                <span className="rounded-full bg-light-error-container px-2 py-0.5 font-label text-label-sm text-light-on-error-container">
                                  Unavailable
                                </span>
                              )}
                            </div>
                            {item.description && (
                              <p className="mt-0.5 font-body text-body-sm text-light-on-surface-variant">
                                {item.description}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void mutate(
                                  () =>
                                    adminApi.updateItem(item.id, {
                                      is_available: !item.is_available,
                                    }),
                                  `Updated availability for "${item.name}".`
                                )
                              }
                              className="rounded border border-light-outline-variant px-2.5 py-1 font-label text-label-sm"
                            >
                              {item.is_available ? "Mark Unavailable" : "Mark Available"}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void mutate(
                                  () =>
                                    adminApi.updateItem(item.id, {
                                      is_quick_add: !item.is_quick_add,
                                    }),
                                  `Updated quick-add for "${item.name}".`
                                )
                              }
                              className="rounded border border-light-outline-variant px-2.5 py-1 font-label text-label-sm"
                            >
                              {item.is_quick_add ? "Unset Quick-add" : "Set Quick-add"}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (!window.confirm(`Delete "${item.name}"?`)) return;
                                void mutate(
                                  () => adminApi.deleteItem(item.id),
                                  `Deleted "${item.name}".`
                                );
                              }}
                              aria-label={`Delete ${item.name}`}
                              className="rounded border border-light-outline-variant p-1.5 text-light-error"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {/* Portions */}
                        <div className="flex flex-wrap gap-2">
                          {item.portions.map((p) => (
                            <div
                              key={p.id}
                              className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 font-body text-body-sm ${
                                p.is_available
                                  ? "border-light-outline-variant bg-light-surface"
                                  : "border-light-error/30 bg-light-error-container/30"
                              }`}
                            >
                              <span className="font-bold">{p.name}</span>
                              <span className="tabular-nums">
                                {formatRupees(p.price_minor)}
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  const next = window.prompt(
                                    `New price in ₹ for ${item.name} (${p.name}):`,
                                    String(p.price_minor / 100)
                                  );
                                  if (next === null) return;
                                  const minor = formatRupeesToPaise(next);
                                  if (minor === null) {
                                    setError("Invalid price.");
                                    return;
                                  }
                                  void mutate(
                                    () => adminApi.updatePortion(p.id, { price_minor: minor }),
                                    `Updated price for ${item.name} (${p.name}).`
                                  );
                                }}
                                className="font-label text-label-sm text-light-primary hover:underline"
                              >
                                Edit ₹
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void mutate(
                                    () =>
                                      adminApi.updatePortion(p.id, {
                                        is_available: !p.is_available,
                                      }),
                                    `Updated ${p.name}.`
                                  )
                                }
                                className="font-label text-label-sm text-light-on-surface-variant hover:underline"
                              >
                                {p.is_available ? "Hide" : "Show"}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  if (
                                    !window.confirm(
                                      `Delete portion "${p.name}" from "${item.name}"?`
                                    )
                                  )
                                    return;
                                  void mutate(
                                    () => adminApi.deletePortion(p.id),
                                    `Deleted portion "${p.name}".`
                                  );
                                }}
                                className="text-light-error"
                                aria-label={`Delete portion ${p.name}`}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Add Portion Inline */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            placeholder="New portion name"
                            value={draft.name}
                            onChange={(e) =>
                              setPortionDrafts((prev) => ({
                                ...prev,
                                [item.id]: { ...draft, name: e.target.value },
                              }))
                            }
                            className="w-36 rounded border border-light-outline-variant px-2 py-1 font-body text-body-sm"
                          />
                          <input
                            type="text"
                            placeholder="Price (₹)"
                            value={draft.price}
                            onChange={(e) =>
                              setPortionDrafts((prev) => ({
                                ...prev,
                                [item.id]: { ...draft, price: e.target.value },
                              }))
                            }
                            className="w-24 rounded border border-light-outline-variant px-2 py-1 font-body text-body-sm tabular-nums"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAddPortion(item.id)}
                            className="rounded border border-light-primary px-2.5 py-1 font-label text-label-sm text-light-primary"
                          >
                            + Add portion
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
