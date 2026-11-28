import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Check, ChevronDown, Plus, Users } from "lucide-react";
import { useChildren } from "../../context/ChildrenContext";
import { Avatar } from "../ui/Avatar";

/** Avatar + name dropdown. Switching keeps you on the same page for the new child. */
export function ChildSwitcher() {
  const { list, selectedChild, status } = useChildren();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);

  useEffect(() => {
    if (!open) return;
    const all = items();
    const current = all.find((el) => el.getAttribute("aria-checked") === "true") ?? all[0];
    current?.focus();
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node) && !buttonRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  function close(focusButton = true) {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  }

  function choose(childId: string) {
    close();
    const rest = location.pathname.match(/^\/child\/[^/]+(\/.*)?$/)?.[1] ?? "";
    navigate(`/child/${childId}${rest}`);
  }

  function onMenuKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const all = items();
    const index = all.indexOf(document.activeElement as HTMLElement);
    const focusAt = (i: number) => all[(i + all.length) % all.length]?.focus();
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        focusAt(index + 1);
        break;
      case "ArrowUp":
        e.preventDefault();
        focusAt(index - 1);
        break;
      case "Home":
        e.preventDefault();
        focusAt(0);
        break;
      case "End":
        e.preventDefault();
        focusAt(all.length - 1);
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
      case "Tab":
        close(false);
        break;
    }
  }

  if (status === "loading" && list.length === 0) {
    return <div className="h-11 w-48 animate-pulse rounded-xl bg-slate-100" aria-hidden />;
  }

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="flex h-12 items-center gap-3 rounded-xl border border-slate-300 bg-white py-1 pr-3 pl-1.5 hover:border-slate-400 hover:bg-slate-50"
      >
        {selectedChild ? (
          <>
            <Avatar child={selectedChild} size="md" />
            <span className="text-left leading-tight">
              <span className="sr-only">Child: </span>
              <span className="block font-bold text-slate-900">{selectedChild.name}</span>
              <span className="block text-sm text-slate-600">Age {selectedChild.age}</span>
            </span>
          </>
        ) : (
          <span className="px-2 font-bold text-slate-700">Choose a child</span>
        )}
        <span className="sr-only">, switch child</span>
        <ChevronDown className={`ml-1 size-5 text-slate-600 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Switch child"
          onKeyDown={onMenuKeyDown}
          className="animate-fade-in absolute top-full left-0 z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg"
        >
          {list.map((child) => {
            const selected = child.id === selectedChild?.id;
            return (
              <button
                key={child.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                tabIndex={-1}
                onClick={() => choose(child.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-100 focus-visible:bg-slate-100 ${selected ? "bg-accent-50" : ""}`}
              >
                <Avatar child={child} size="sm" />
                <span className="flex-1">
                  <span className="font-bold text-slate-900">{child.name}</span>
                  <span className="text-slate-600">, {child.age}</span>
                </span>
                {selected && <Check className="size-5 text-accent-700" aria-hidden />}
              </button>
            );
          })}
          {list.length > 0 && <div role="separator" className="my-2 border-t border-slate-200" />}
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              close(false);
              navigate("/children?add=1");
            }}
            className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left font-bold text-accent-700 hover:bg-slate-100 focus-visible:bg-slate-100"
          >
            <span className="grid size-8 place-items-center rounded-full bg-accent-50" aria-hidden>
              <Plus className="size-5" />
            </span>
            Add child
          </button>
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            onClick={() => {
              close(false);
              navigate("/children");
            }}
            className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-slate-800 hover:bg-slate-100 focus-visible:bg-slate-100"
          >
            <span className="grid size-8 place-items-center rounded-full bg-slate-100" aria-hidden>
              <Users className="size-5" />
            </span>
            Manage children
          </button>
        </div>
      )}
    </div>
  );
}
