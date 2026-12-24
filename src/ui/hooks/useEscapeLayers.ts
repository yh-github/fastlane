import { useEffect, useRef } from 'react';

export interface EscapeLayer { isOpen: boolean; close: () => void }

/**
 * Esc closes the first open layer in the list, and only that one: whatever is
 * behind it, such as the building window, does not see the key.
 */
export function useEscapeLayers(layers: EscapeLayer[]): void {
  const latestLayers = useRef(layers);
  latestLayers.current = layers;
  const isAnyOpen = layers.some(layer => layer.isOpen);

  useEffect(() => {
    if (!isAnyOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const top = latestLayers.current.find(layer => layer.isOpen);
      if (!top) return;
      e.stopImmediatePropagation();
      top.close();
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isAnyOpen]);
}
