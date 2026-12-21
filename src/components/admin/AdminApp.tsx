import { useEffect, useState } from "react";
import { adminApi, type AdminUser } from "../../api/admin";
import { navigate, usePathname } from "../../lib/router";
import { AdminBillingPage } from "../../pages/admin/AdminBillingPage";
import { AdminDashboardPage } from "../../pages/admin/AdminDashboardPage";
import { AdminKitchenPage } from "../../pages/admin/AdminKitchenPage";
import { AdminLoginPage } from "../../pages/admin/AdminLoginPage";
import { AdminMenuPage } from "../../pages/admin/AdminMenuPage";
import { AdminOrdersPage } from "../../pages/admin/AdminOrdersPage";
import { AdminReportsPage } from "../../pages/admin/AdminReportsPage";
import { AdminSettingsPage } from "../../pages/admin/AdminSettingsPage";
import { AdminLayout } from "./AdminLayout";

export function AdminApp() {
  const pathname = usePathname();
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .me()
      .then((res) => {
        if (!cancelled) {
          setAdmin(res.admin);
          setChecking(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAdmin(null);
          setChecking(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (checking) return;
    if (!admin && pathname !== "/admin/login") {
      navigate("/admin/login", true);
    } else if (admin && pathname === "/admin/login") {
      navigate("/admin", true);
    }
  }, [checking, admin, pathname]);

  const handleLogout = async () => {
    try {
      await adminApi.logout();
    } catch {
      // Ignore logout network error
    }
    setAdmin(null);
    navigate("/admin/login", true);
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-light-surface">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Checking session...
        </p>
      </div>
    );
  }

  if (!admin) {
    return (
      <AdminLoginPage
        onSuccess={(user) => {
          setAdmin(user);
          navigate("/admin", true);
        }}
      />
    );
  }

  let page = <AdminDashboardPage />;
  if (pathname.startsWith("/admin/orders")) {
    page = <AdminOrdersPage />;
  } else if (pathname.startsWith("/admin/kitchen")) {
    page = <AdminKitchenPage />;
  } else if (pathname.startsWith("/admin/billing")) {
    page = <AdminBillingPage />;
  } else if (pathname.startsWith("/admin/menu")) {
    page = <AdminMenuPage />;
  } else if (pathname.startsWith("/admin/reports")) {
    page = <AdminReportsPage />;
  } else if (pathname.startsWith("/admin/settings")) {
    page = <AdminSettingsPage />;
  }

  return (
    <AdminLayout admin={admin} pathname={pathname} onLogout={() => void handleLogout()}>
      {page}
    </AdminLayout>
  );
}
