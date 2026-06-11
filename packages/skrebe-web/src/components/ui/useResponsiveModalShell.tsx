"use client";

import { useMemo, type ComponentType, type ReactNode } from "react";
import { Modal } from "@/components/ui/Modal";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useIsMobile } from "@/hooks/useIsMobile";

export interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  /** Wired to the underlying `<Modal>`'s `aria-labelledby` on desktop. */
  labelledBy?: string;
  /** Card-positioning classes for the desktop `<Modal>` variant. */
  className?: string;
  children: ReactNode;
}

interface UseResponsiveModalShellOptions {
  mobileBreakpoint?: number;
}

interface UseResponsiveModalShellResult {
  Shell: ComponentType<ModalShellProps>;
  isMobile: boolean;
}

/**
 * Hook that swaps `<Modal>` for `<BottomSheet>` based on viewport width.
 *
 * Returns a stable `Shell` component reference per `isMobile` state — so the
 * underlying React reconciler unmounts and re-mounts the children only when
 * the user actually crosses the breakpoint, not on every viewport pixel.
 *
 * Per Spec 052 W1/T-06. Both `<WordEntryModal>` and `<GlossaryEntryModal>`
 * wrap with this hook in W2/W3.
 *
 * SSR-safe — composes on top of `useIsMobile` which defaults to `false`
 * (desktop) on the server via `useSyncExternalStore`.
 *
 * Form-state invariant: declare every `useState` for form fields in the
 * **parent modal component** (the one that calls this hook), *not* inside
 * `<Shell>`'s children. On breakpoint crossing the `Shell` reference flips
 * and React unmounts the wrapper subtree — any `useState` hook scoped under
 * `Shell` loses its value. Parent-scoped state survives and re-flows into
 * controlled inputs after the swap. WordEntryModal and GlossaryEntryModal
 * follow this shape; new consumers must too.
 */
export function useResponsiveModalShell({
  mobileBreakpoint = 768,
}: UseResponsiveModalShellOptions = {}): UseResponsiveModalShellResult {
  const isMobile = useIsMobile(mobileBreakpoint);

  const Shell = useMemo<ComponentType<ModalShellProps>>(() => {
    if (isMobile) {
      return function MobileShell({
        open,
        onClose,
        children,
      }: ModalShellProps) {
        // BottomSheet uses `snapTo` percentage from the top — 10 ≈ 90% height.
        // Per FR-006 the mobile sheet defaults to the 90% snap.
        return (
          <BottomSheet open={open} onClose={onClose} snapTo={10}>
            {children}
          </BottomSheet>
        );
      };
    }
    return function DesktopShell({
      open,
      onClose,
      labelledBy,
      className,
      children,
    }: ModalShellProps) {
      return (
        <Modal
          open={open}
          onClose={onClose}
          labelledBy={labelledBy}
          className={className}
        >
          {children}
        </Modal>
      );
    };
  }, [isMobile]);

  return { Shell, isMobile };
}
