import { Route, Routes } from "react-router-dom";
import { TrayConfigProvider } from "./context/TrayConfigContext";
import { ChildrenProvider } from "./context/ChildrenContext";
import { AppShell } from "./components/layout/AppShell";
import { HomeRedirect } from "./pages/HomeRedirect";
import { ChildLayout } from "./pages/ChildLayout";
import { OverviewPage } from "./pages/OverviewPage";
import { SessionPage } from "./pages/SessionPage";
import { SettingsPage } from "./pages/SettingsPage";
import { ChildrenPage } from "./pages/ChildrenPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export default function App() {
  return (
    <TrayConfigProvider>
      <ChildrenProvider>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<HomeRedirect />} />
            <Route path="children" element={<ChildrenPage />} />
            <Route path="child/:childId" element={<ChildLayout />}>
              <Route index element={<OverviewPage />} />
              <Route path="session" element={<SessionPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </ChildrenProvider>
    </TrayConfigProvider>
  );
}
