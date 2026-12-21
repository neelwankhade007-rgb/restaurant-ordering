import { useState, type FormEvent } from "react";
import { AlertCircle, Lock, Receipt } from "lucide-react";
import { adminApi, type AdminUser } from "../../api/admin";

interface AdminLoginPageProps {
  onSuccess: (admin: AdminUser) => void;
}

export function AdminLoginPage({ onSuccess }: AdminLoginPageProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const { admin } = await adminApi.login(username.trim(), password, rememberMe);
      onSuccess(admin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-light-surface px-gutter-lg py-section">
      <div className="w-full max-w-sm rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl">
        <div className="mb-gutter-lg flex items-center gap-gutter-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-light-primary text-light-on-primary">
            <Receipt className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Admin Sign In
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Counter POS & stall management
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-1">
            <label htmlFor="admin-username" className="font-label text-label-sm">
              Username
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              required
              disabled={submitting}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md outline-none focus:border-light-primary"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="admin-password" className="font-label text-label-sm">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              disabled={submitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-gutter-md py-gutter-sm font-body text-body-md outline-none focus:border-light-primary"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-gutter-sm font-body text-body-sm text-light-on-surface-variant">
            <input
              type="checkbox"
              disabled={submitting}
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 accent-light-primary"
            />
            <span>Keep me signed in for 30 days</span>
          </label>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-gutter-xs rounded-md bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="font-body text-body-sm">{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-11 items-center justify-center gap-gutter-xs rounded bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors hover:bg-light-primary-container disabled:opacity-60"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? "Signing in..." : "Sign in"}</span>
          </button>
        </form>

        <div className="mt-gutter-lg border-t border-light-surface-container pt-gutter-md text-center">
          <a
            href="/"
            className="font-body text-body-sm text-light-on-surface-variant hover:text-light-primary"
          >
            ← Back to customer menu
          </a>
        </div>
      </div>
    </div>
  );
}
