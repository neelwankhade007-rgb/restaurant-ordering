import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { adminApi, type ReportsResponse } from "../../api/admin";
import { formatRupees } from "../../api/menu";

export function AdminReportsPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async (fromDate?: string, toDate?: string) => {
    setLoading(true);
    try {
      const res = await adminApi.reports(fromDate || undefined, toDate || undefined);
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  return (
    <div className="flex flex-col gap-gutter-xl">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-display-md-mobile">Reports</h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Sales (orders placed, excluding cancelled) vs collected income (actual
            payments received) in IST.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-body-sm"
            aria-label="From date"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1.5 font-body text-body-sm"
            aria-label="To date"
          />
          <button
            type="button"
            onClick={() => void loadReports(from, to)}
            className="inline-flex min-h-9 items-center gap-1 rounded bg-light-primary px-gutter-md font-label text-label-sm text-light-on-primary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Apply
          </button>
          {(from || to) && (
            <button
              type="button"
              onClick={() => {
                setFrom("");
                setTo("");
                void loadReports("", "");
              }}
              className="rounded border border-light-outline-variant px-gutter-md py-1.5 font-label text-label-sm"
            >
              Clear
            </button>
          )}
        </div>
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

      {data && (
        <>
          {/* Summary Totals */}
          <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Total Sales
              </p>
              <p className="mt-1 font-headline text-headline-md tabular-nums">
                {formatRupees(data.totals.total_sales_minor)}
              </p>
              <p className="mt-1 font-body text-body-sm tabular-nums text-light-on-surface-variant">
                Food {formatRupees(data.totals.food_sales_minor)} · Parcel{" "}
                {formatRupees(data.totals.parcel_sales_minor)}
              </p>
            </div>
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Collected Income
              </p>
              <p className="mt-1 font-headline text-headline-md tabular-nums text-veg">
                {formatRupees(data.totals.total_income_minor)}
              </p>
              <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
                Money actually received
              </p>
            </div>
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Cash vs UPI
              </p>
              <p className="mt-1 font-title text-title-md tabular-nums">
                Cash: {formatRupees(data.totals.cash_income_minor)}
              </p>
              <p className="font-title text-title-md tabular-nums">
                UPI: {formatRupees(data.totals.upi_income_minor)}
              </p>
            </div>
            <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
              <p className="font-label text-label-sm text-light-on-surface-variant">
                Orders Count
              </p>
              <p className="mt-1 font-headline text-headline-md tabular-nums">
                {data.totals.orders_count}
              </p>
              <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
                Excluding cancelled
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
            {/* Daily Sales */}
            <section className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
              <div className="border-b border-light-outline-variant px-gutter-lg py-gutter-md font-title text-title-md">
                Daily Sales
              </div>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                    <th className="px-gutter-md py-2">Date</th>
                    <th className="px-gutter-md py-2 text-right">Orders</th>
                    <th className="px-gutter-md py-2 text-right">Food</th>
                    <th className="px-gutter-md py-2 text-right">Parcel</th>
                    <th className="px-gutter-md py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-surface-container">
                  {data.daily_sales.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
                        No sales in this range.
                      </td>
                    </tr>
                  ) : (
                    data.daily_sales.map((row) => (
                      <tr key={row.business_date}>
                        <td className="px-gutter-md py-2 font-mono text-mono-sm">
                          {row.business_date}
                        </td>
                        <td className="px-gutter-md py-2 text-right tabular-nums">
                          {row.orders_count}
                        </td>
                        <td className="px-gutter-md py-2 text-right tabular-nums">
                          {formatRupees(row.food_sales_minor)}
                        </td>
                        <td className="px-gutter-md py-2 text-right tabular-nums">
                          {formatRupees(row.parcel_sales_minor)}
                        </td>
                        <td className="px-gutter-md py-2 text-right font-label text-label-sm tabular-nums">
                          {formatRupees(row.total_sales_minor)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>

            {/* Daily Income */}
            <section className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
              <div className="border-b border-light-outline-variant px-gutter-lg py-gutter-md font-title text-title-md">
                Daily Collected Income
              </div>
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                    <th className="px-gutter-md py-2">Date</th>
                    <th className="px-gutter-md py-2 text-right">Cash</th>
                    <th className="px-gutter-md py-2 text-right">UPI</th>
                    <th className="px-gutter-md py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-surface-container">
                  {data.daily_income.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
                        No payments recorded in this range.
                      </td>
                    </tr>
                  ) : (
                    data.daily_income.map((row) => (
                      <tr key={row.business_date}>
                        <td className="px-gutter-md py-2 font-mono text-mono-sm">
                          {row.business_date}
                        </td>
                        <td className="px-gutter-md py-2 text-right tabular-nums">
                          {formatRupees(row.cash_minor)}
                        </td>
                        <td className="px-gutter-md py-2 text-right tabular-nums">
                          {formatRupees(row.upi_minor)}
                        </td>
                        <td className="px-gutter-md py-2 text-right font-label text-label-sm tabular-nums text-veg">
                          {formatRupees(row.total_income_minor)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>
          </div>

          {/* Best Sellers */}
          <section className="overflow-x-auto rounded-lg border border-light-outline-variant bg-light-surface-container-lowest">
            <div className="border-b border-light-outline-variant px-gutter-lg py-gutter-md font-title text-title-md">
              Best-Selling Items
            </div>
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-light-outline-variant bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant">
                  <th className="px-gutter-md py-2">Item</th>
                  <th className="px-gutter-md py-2">Portion</th>
                  <th className="px-gutter-md py-2 text-right">Units Sold</th>
                  <th className="px-gutter-md py-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-surface-container">
                {data.best_sellers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
                      No item sales in this range.
                    </td>
                  </tr>
                ) : (
                  data.best_sellers.map((row) => (
                    <tr key={`${row.item_name}-${row.portion_name ?? "none"}`}>
                      <td className="px-gutter-md py-2 font-body text-body-md font-bold">
                        {row.item_name}
                      </td>
                      <td className="px-gutter-md py-2 font-body text-body-sm text-light-on-surface-variant">
                        {row.portion_name ?? "—"}
                      </td>
                      <td className="px-gutter-md py-2 text-right tabular-nums">
                        {row.units_sold}
                      </td>
                      <td className="px-gutter-md py-2 text-right font-label text-label-sm tabular-nums">
                        {formatRupees(row.revenue_minor)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
