import { useState, type ReactNode } from "react";
import {
  BarChart3,
  ChefHat,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type { AdminUser } from "../../api/admin";
import { navigate } from "../../lib/router";

interface AdminLayoutProps {
  admin: AdminUser;
  pathname: string;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS = [
  { path: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { path: "/admin/billing", label: "Counter POS", icon: Receipt },
  { path: "/admin/orders", label: "Orders", icon: ClipboardList },
  { path: "/admin/kitchen", label: "Kitchen", icon: ChefHat },
  { path: "/admin/menu", label: "Menu", icon: UtensilsCrossed },
  { path: "/admin/reports", label: "Reports", icon: BarChart3 },
  { path: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminLayout({
  admin,
  pathname,
  onLogout,
  children,
}: AdminLayoutProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleNav = (path: string) => {
    setMobileNavOpen(false);
    navigate(path);
  };

  return (
    <div className="flex min-h-screen bg-light-surface text-light-on-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-light-outline-variant bg-light-surface-container-low lg:flex">
        <div className="flex h-16 items-center gap-gutter-sm border-b border-light-outline-variant px-gutter-lg">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-light-primary text-light-on-primary">
            <Receipt className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-title text-title-md leading-tight">
              Stall Admin
            </p>
            <p className="truncate font-mono text-mono-sm text-light-on-surface-variant">
              {admin.username}
            </p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-gutter-md" aria-label="Admin navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.path === "/admin"
                ? pathname === "/admin" || pathname === "/admin/"
                : pathname.startsWith(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={
                  active
                    ? "flex items-center gap-gutter-sm rounded-md bg-light-primary px-gutter-md py-2.5 text-left font-label text-label-lg text-light-on-primary"
                    : "flex items-center gap-gutter-sm rounded-md px-gutter-md py-2.5 text-left font-label text-label-lg text-light-on-surface-variant transition-colors hover:bg-light-surface-container hover:text-light-on-surface"
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col gap-1 border-t border-light-outline-variant p-gutter-md">
          <a
            href="/"
            className="flex items-center gap-gutter-sm rounded-md px-gutter-md py-2 font-body text-body-sm text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface"
          >
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Customer menu</span>
          </a>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-gutter-sm rounded-md px-gutter-md py-2 text-left font-label text-label-lg text-light-error hover:bg-light-error-container/50"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-light-on-surface/40 lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileNavOpen(false);
          }}
        >
          <aside className="flex h-full w-64 flex-col bg-light-surface-container-low border-r border-light-outline-variant">
            <div className="flex h-16 items-center justify-between border-b border-light-outline-variant px-gutter-lg">
              <p className="font-title text-title-md">Stall Admin</p>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-md p-1.5 hover:bg-light-surface-container"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex flex-1 flex-col gap-1 p-gutter-md">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.path === "/admin"
                    ? pathname === "/admin" || pathname === "/admin/"
                    : pathname.startsWith(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleNav(item.path)}
                    className={
                      active
                        ? "flex items-center gap-gutter-sm rounded-md bg-light-primary px-gutter-md py-2.5 text-left font-label text-label-lg text-light-on-primary"
                        : "flex items-center gap-gutter-sm rounded-md px-gutter-md py-2.5 text-left font-label text-label-lg text-light-on-surface-variant hover:bg-light-surface-container"
                    }
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-light-outline-variant p-gutter-md">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-gutter-sm rounded-md px-gutter-md py-2 text-left font-label text-label-lg text-light-error hover:bg-light-error-container/50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-light-outline-variant bg-light-surface px-gutter-lg lg:hidden">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-light-outline-variant bg-light-surface-container-lowest"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="font-title text-title-md">Stall Admin</span>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-light-outline-variant bg-light-surface-container-lowest text-light-error"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-gutter-lg lg:p-gutter-xl">
          {children}
        </main>
      </div>
    </div>
  );
}
