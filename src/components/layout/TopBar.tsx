import { Grid3x3 } from "lucide-react";
import { useTrayConfig } from "../../context/TrayConfigContext";
import { ChildSwitcher } from "./ChildSwitcher";

export function TopBar() {
  const { traySlots, availableLetters } = useTrayConfig();
  return (
    <header className="sticky top-0 z-20 flex h-18 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-8 backdrop-blur">
      <ChildSwitcher />
      <p className="flex items-center gap-2 text-sm text-slate-600">
        <Grid3x3 className="size-4" aria-hidden />
        {traySlots}-slot tray with {availableLetters.length} letter tiles:
        <span className="font-bold tracking-wide text-slate-800">{availableLetters.join(" ")}</span>
      </p>
    </header>
  );
}
