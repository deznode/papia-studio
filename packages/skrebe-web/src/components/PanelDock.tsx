"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { nextWidthFromDrag } from "@/lib/editor/panel-width";

interface PanelDockProps {
  /** Whether a panel is currently docked (false → collapsed to 0 width). */
  isOpen: boolean;
  /** Persisted panel width in px (already clamped by the caller's hook). */
  width: number;
  /** Called with the new (clamped) width as the handle is dragged. */
  onWidthChange: (next: number) => void;
  children: ReactNode;
}

/**
 * Right-edge resizable column that hosts the active editor panel (design
 * handoff Feature A). Owns the open/close width animation and the drag handle;
 * the panels it wraps render at `w-full` and no longer control their own width.
 */
export function PanelDock({
  isOpen,
  width,
  onWidthChange,
  children,
}: PanelDockProps) {
  const [isResizing, setIsResizing] = useState(false);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  // Keep a stable ref to onWidthChange so the pointermove listener doesn't
  // need to be re-registered when the prop changes.
  const onWidthChangeRef = useRef(onWidthChange);
  useEffect(() => {
    onWidthChangeRef.current = onWidthChange;
  });

  // endDragRef holds the cleanup function so it can remove itself without
  // creating a circular useCallback dependency.
  const endDragRef = useRef<(() => void) | null>(null);

  const onPointerMove = useCallback((e: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    onWidthChangeRef.current(
      nextWidthFromDrag(drag.startWidth, drag.startX, e.clientX)
    );
  }, []);

  // If the dock unmounts mid-drag (e.g. the editor navigates away while the
  // handle is held), tear down the window listeners so they don't leak.
  useEffect(() => () => endDragRef.current?.(), []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      dragRef.current = { startX: e.clientX, startWidth: width };
      setIsResizing(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);

      const endDrag = () => {
        dragRef.current = null;
        setIsResizing(false);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", endDrag);
        endDragRef.current = null;
      };
      endDragRef.current = endDrag;

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", endDrag);
    },
    [width, onPointerMove]
  );

  return (
    <div
      data-testid="panel-dock"
      className={`relative flex shrink-0 overflow-hidden ${
        isResizing ? "" : "transition-[width] duration-200 ease-out"
      }`}
      style={{ width: isOpen ? width : 0 }}
    >
      {isOpen && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panel"
          onPointerDown={onPointerDown}
          className="group absolute top-0 bottom-0 left-[-4px] z-[6] flex w-[9px] cursor-col-resize justify-center hover:bg-[oklch(from_var(--primary)_l_c_h_/_0.06)]"
        >
          <span className="h-full w-[2px] bg-[oklch(from_var(--primary)_l_c_h_/_0.32)]" />
        </div>
      )}
      {children}
    </div>
  );
}
