import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

const Tank = lazy(() => import("./App"));
const Settings = lazy(() => import("./components/Config/SettingsPage"));

export function AppRoutes() {
  return (
    <Suspense fallback={<div role="status" className="grid min-h-screen place-items-center bg-bg-primary text-text-primary">Loading…</div>}>
      <Routes>
        <Route path="/" element={<Tank />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/config" element={<Navigate replace to="/settings" />} />
        <Route path="/deadfish" element={<Navigate replace to="/settings?status=down" />} />
        <Route path="/brand" element={<Navigate replace to="/settings#appearance" />} />
        <Route path="*" element={<Navigate replace to="/" />} />
      </Routes>
    </Suspense>
  );
}
