import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { AdminApp } from "./components/admin/AdminApp.tsx";
import { usePathname } from "./lib/router.ts";

function Root() {
  const pathname = usePathname();
  return pathname.startsWith("/admin") ? <AdminApp /> : <App />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
