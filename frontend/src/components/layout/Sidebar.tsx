import { NavLink } from "react-router-dom";
import { LayoutDashboard, PlayCircle, SlidersHorizontal, Users, FlaskConical } from "lucide-react";
import type { ReactNode } from "react";
import { useChildren } from "../../context/ChildrenContext";
import { USING_MOCKS } from "../../api/client";
import { Logo } from "./Logo";

function NavItem({ to, icon, children, end }: { to: string; icon: ReactNode; children: ReactNode; end?: boolean }) {
  return (
    <li>
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) =>
          `flex items-center gap-3 rounded-xl px-3 py-2.5 font-bold transition-colors ${
            isActive ? "bg-accent-50 text-accent-800" : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
          }`
        }
      >
        {({ isActive }) => (
          <>
            <span className={isActive ? "text-accent-700" : "text-slate-500"} aria-hidden>
              {icon}
            </span>
            {children}
          </>
        )}
      </NavLink>
    </li>
  );
}

export function Sidebar() {
  const { selectedChild } = useChildren();
  const base = selectedChild ? `/child/${selectedChild.id}` : null;

  return (
    <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex items-center gap-3 px-5 py-5">
        <Logo />
        <div className="leading-tight">
          <p className="text-lg font-bold text-slate-900">Braille Blocks</p>
          <p className="text-sm text-slate-600">Parent app</p>
        </div>
      </div>

      <nav aria-label="Main" className="flex-1 px-3 py-2">
        {base && (
          <>
            <p className="px-3 pt-2 pb-2 text-sm font-bold text-slate-600">
              {selectedChild!.name}
            </p>
            <ul className="space-y-1">
              <NavItem to={base} end icon={<LayoutDashboard className="size-5" />}>
                Overview
              </NavItem>
              <NavItem to={`${base}/session`} icon={<PlayCircle className="size-5" />}>
                Live session
              </NavItem>
              <NavItem to={`${base}/settings`} icon={<SlidersHorizontal className="size-5" />}>
                Practice settings
              </NavItem>
            </ul>
            <div className="my-4 border-t border-slate-200" />
          </>
        )}
        <ul className="space-y-1">
          <NavItem to="/children" icon={<Users className="size-5" />}>
            Children
          </NavItem>
        </ul>
      </nav>

      {USING_MOCKS && (
        <div className="m-3 flex items-start gap-2 rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
          <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            <span className="font-bold">Demo mode.</span> Using sample data, no tray connected.
          </p>
        </div>
      )}
    </aside>
  );
}
