import { useEffect, useRef } from "react";

/**
 * Focus Trap Hook for Modals and Dialogs
 *
 * Traps focus within a container element for accessibility compliance.
 * Cycles through focusable elements with Tab key.
 * Returns focus to trigger element when closed.
 *
 * @param isOpen - Whether the modal is open
 * @param onClose - Callback to close the modal
 * @returns ref to attach to the modal container
 */
export function useFocusTrap(isOpen: boolean, onClose: () => void) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<Element | null>(null);
  // Store onClose in a ref so the effect doesn't re-run every render
  // (inline arrow functions get a new reference on every render, which
  //  caused the effect cleanup to fire — and focus to jump — on every keystroke)
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;

    // Store the currently focused element before opening
    previousActiveElement.current = document.activeElement;

    const container = containerRef.current;
    if (!container) return;

    // Get all focusable elements
    const focusableElements = container.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    // Initial focus: prefer first field (input/select/textarea) over buttons.
    // The close button (×) is typically first in DOM order but should NOT receive
    // initial focus — users expect to land on the first form field.
    // Tab cycling still includes firstElement (the × button) normally.
    const autoFocusElement = container.querySelector<HTMLElement>("[autoFocus]");
    const firstField = container.querySelector<HTMLElement>(
      "input:not([disabled]), select:not([disabled]), textarea:not([disabled])"
    );
    const initialFocus = autoFocusElement ?? firstField ?? firstElement;
    initialFocus?.focus();

    const handleTabKey = (e: KeyboardEvent) => {
      // Close on Escape
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }

      // Handle Tab key cycling
      if (e.key !== "Tab") return;

      if (e.shiftKey) {
        // Shift + Tab: If on first element, go to last
        if (document.activeElement === firstElement) {
          e.preventDefault();
          lastElement?.focus();
        }
      } else {
        // Tab: If on last element, go to first
        if (document.activeElement === lastElement) {
          e.preventDefault();
          firstElement?.focus();
        }
      }
    };

    container.addEventListener("keydown", handleTabKey);

    return () => {
      container.removeEventListener("keydown", handleTabKey);
      // Restore focus to the element that was focused before opening
      (previousActiveElement.current as HTMLElement)?.focus();
    };
  }, [isOpen]); // depends only on isOpen — onClose is accessed via ref

  return containerRef;
}
