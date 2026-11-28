import { createContext, useContext, type ReactNode } from "react";
import { api } from "../api/client";
import type { TrayConfig } from "../api/types";
import { useAsync } from "../hooks/useAsync";
import { ErrorState, LoadingState } from "../components/ui/States";

const TrayConfigContext = createContext<TrayConfig | null>(null);

/** Loads which letter tiles exist and the tray size once, before the app renders. */
export function TrayConfigProvider({ children }: { children: ReactNode }) {
  const config = useAsync(() => api.getTrayConfig(), []);

  if (config.status === "loading") {
    return (
      <div className="grid min-h-screen place-items-center">
        <LoadingState label="Loading Braille Blocks…" />
      </div>
    );
  }
  if (config.status === "error") {
    return (
      <main className="grid min-h-screen place-items-center p-8">
        <div className="w-full max-w-lg">
          <ErrorState
            title="Braille Blocks couldn't start"
            message={config.error.message}
            onRetry={config.reload}
            headingLevel={1}
          />
        </div>
      </main>
    );
  }
  return <TrayConfigContext.Provider value={config.data}>{children}</TrayConfigContext.Provider>;
}

export function useTrayConfig(): TrayConfig {
  const value = useContext(TrayConfigContext);
  if (!value) throw new Error("useTrayConfig must be used inside TrayConfigProvider");
  return value;
}
