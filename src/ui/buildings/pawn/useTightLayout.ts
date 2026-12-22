import { useEffect, useState, type RefObject } from 'react';

/**
 * Whether a panel needs its tightest layout, because it is asked for (`compact`)
 * or because the panel would scroll. Measured again when `content` changes.
 */
export function useTightLayout(panelRef: RefObject<HTMLDivElement | null>, compact: boolean, content: string): boolean {
  const [isTight, setIsTight] = useState<boolean>(compact);

  useEffect(() => {
    if (compact) {
      setIsTight(true);
      return;
    }

    const checkFit = () => {
      const el = panelRef.current;
      if (!el) return;

      const scrollParent = el.closest('.building-modal__content') || el.parentElement;
      if (scrollParent) {
        const hasScroll = scrollParent.clientHeight > 0 && scrollParent.scrollHeight > scrollParent.clientHeight + 1;
        const isNarrow = el.clientWidth > 0 && el.clientWidth < 480;
        const isSmallScreen = typeof window !== 'undefined' && window.innerWidth > 0 && (window.innerWidth <= 600 || window.innerHeight <= 600);

        if (hasScroll || isNarrow || isSmallScreen) {
          setIsTight(true);
          return;
        }
      }
      setIsTight(false);
    };

    checkFit();
    window.addEventListener('resize', checkFit);
    const timer = setTimeout(checkFit, 40);
    return () => {
      window.removeEventListener('resize', checkFit);
      clearTimeout(timer);
    };
  }, [panelRef, compact, content]);

  return compact || isTight;
}
