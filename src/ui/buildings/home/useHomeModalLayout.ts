import { useEffect, useState, type RefObject } from 'react';

/**
 * Temporarily adjusts the enclosing .building-modal and .building-modal__content
 * layout for full-height apartment views, restoring all original inline styles on unmount.
 */
export function useHomeModalLayout(panelRef: RefObject<HTMLDivElement | null>): HTMLElement | null {
  const [modalParent, setModalParent] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;

    const modal = el.closest<HTMLElement>('.building-modal');
    const prevModalOverflow = modal?.style.overflow;
    if (modal) {
      modal.style.overflow = 'visible';
      setModalParent(modal);
    }

    const content = el.closest<HTMLElement>('.building-modal__content');
    const prevOverflow = content?.style.overflowY;
    const prevDisplay = content?.style.display;
    const prevDirection = content?.style.flexDirection;
    if (content) {
      content.style.overflowY = 'hidden';
      content.style.display = 'flex';
      content.style.flexDirection = 'column';
    }

    const parent = el.parentElement;
    const prevParentHeight = parent?.style.height;
    const prevParentFlex = parent?.style.flex;
    const prevParentMinHeight = parent?.style.minHeight;
    const prevParentDisplay = parent?.style.display;
    const prevParentDirection = parent?.style.flexDirection;
    if (parent && parent !== content) {
      parent.style.height = '100%';
      parent.style.flex = '1';
      parent.style.minHeight = '0';
      parent.style.display = 'flex';
      parent.style.flexDirection = 'column';
    }

    return () => {
      if (modal) {
        modal.style.overflow = prevModalOverflow || '';
      }
      if (content) {
        content.style.overflowY = prevOverflow || '';
        content.style.display = prevDisplay || '';
        content.style.flexDirection = prevDirection || '';
      }
      if (parent && parent !== content) {
        parent.style.height = prevParentHeight || '';
        parent.style.flex = prevParentFlex || '';
        parent.style.minHeight = prevParentMinHeight || '';
        parent.style.display = prevParentDisplay || '';
        parent.style.flexDirection = prevParentDirection || '';
      }
    };
  }, [panelRef]);

  return modalParent;
}
