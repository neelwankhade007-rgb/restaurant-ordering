import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Save } from "lucide-react";
import { adminApi, formatRupeesToPaise } from "../../api/admin";

export function AdminSettingsPage() {
  const [shopName, setShopName] = useState("");
  const [currencyCode, setCurrencyCode] = useState("INR");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [upiId, setUpiId] = useState("");
  const [upiPayeeName, setUpiPayeeName] = useState("");
  const [parcelChargeRupees, setParcelChargeRupees] = useState("0");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .getSettings()
      .then(({ settings }) => {
        if (!cancelled) {
          setShopName(settings.shop_name);
          setCurrencyCode(settings.currency_code);
          setTimezone(settings.timezone);
          setUpiId(settings.upi_id ?? "");
          setUpiPayeeName(settings.upi_payee_name ?? "");
          setParcelChargeRupees(String(settings.parcel_charge_minor / 100));
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load settings.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parcelMinor = formatRupeesToPaise(parcelChargeRupees);
    if (parcelMinor === null) {
      setError("Enter a valid parcel charge in rupees (e.g. 10 or 12.50).");
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const { settings } = await adminApi.updateSettings({
        shop_name: shopName.trim(),
        currency_code: currencyCode.trim().toUpperCase(),
        timezone: timezone.trim(),
        upi_id: upiId.trim() || null,
        upi_payee_name: upiPayeeName.trim() || null,
        parcel_charge_minor: parcelMinor,
      });
      setShopName(settings.shop_name);
      setCurrencyCode(settings.currency_code);
      setTimezone(settings.timezone);
      setUpiId(settings.upi_id ?? "");
      setUpiPayeeName(settings.upi_payee_name ?? "");
      setParcelChargeRupees(String(settings.parcel_charge_minor / 100));
      setNotice("Settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <p className="font-body text-body-sm text-light-on-surface-variant">
        Loading settings...
      </p>
    );
  }

  return (
    <div className="flex max-w-2xl flex-col gap-gutter-xl">
      <div>
        <h1 className="font-headline text-display-md-mobile">Shop Settings</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Updates appear immediately on the customer menu and new bills.
        </p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex flex-col gap-gutter-md rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl"
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="set-shop-name" className="font-label text-label-sm">
            Shop name
          </label>
          <input
            id="set-shop-name"
            type="text"
            required
            maxLength={100}
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            className="rounded border border-light-outline-variant px-gutter-md py-2 font-body text-body-md"
          />
        </div>

        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="set-currency" className="font-label text-label-sm">
              Currency code (3 letters)
            </label>
            <input
              id="set-currency"
              type="text"
              required
              maxLength={3}
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              className="rounded border border-light-outline-variant px-gutter-md py-2 font-mono text-mono-sm uppercase"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="set-timezone" className="font-label text-label-sm">
              Timezone
            </label>
            <input
              id="set-timezone"
              type="text"
              required
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="rounded border border-light-outline-variant px-gutter-md py-2 font-mono text-mono-sm"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="set-parcel" className="font-label text-label-sm">
            Parcel charge (₹)
          </label>
          <input
            id="set-parcel"
            type="text"
            required
            value={parcelChargeRupees}
            onChange={(e) => setParcelChargeRupees(e.target.value)}
            className="rounded border border-light-outline-variant px-gutter-md py-2 font-body text-body-md tabular-nums"
          />
        </div>

        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="set-upi-id" className="font-label text-label-sm">
              UPI ID
            </label>
            <input
              id="set-upi-id"
              type="text"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="name@bank"
              className="rounded border border-light-outline-variant px-gutter-md py-2 font-mono text-mono-sm"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="set-upi-name" className="font-label text-label-sm">
              UPI payee name
            </label>
            <input
              id="set-upi-name"
              type="text"
              value={upiPayeeName}
              onChange={(e) => setUpiPayeeName(e.target.value)}
              className="rounded border border-light-outline-variant px-gutter-md py-2 font-body text-body-md"
            />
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
        {notice && (
          <div className="rounded-md bg-light-secondary-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-secondary-container">
            {notice}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 items-center justify-center gap-gutter-xs self-start rounded bg-light-primary px-gutter-xl py-2 font-label text-label-lg text-light-on-primary hover:bg-light-primary-container disabled:opacity-60"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>{saving ? "Saving..." : "Save Settings"}</span>
        </button>
      </form>
    </div>
  );
}
