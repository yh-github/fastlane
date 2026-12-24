import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';

const STORAGE_KEY = 'fastlane_work_popup_pos';
const DEFAULT_SIZE = { width: 340, height: 150 };
const MIN_WIDTH = 260;

interface Point { x: number; y: number }
interface Bounds { minX: number; minY: number; maxX: number; maxY: number }

/** The part of the screen that the dashboard, the side panel and the clock leave free. */
function getFreeArea(): Bounds {
  const area: Bounds = { minX: 8, minY: 8, maxX: window.innerWidth - 8, maxY: window.innerHeight - 8 };

  const dashboard = document.querySelector('.dashboard')?.getBoundingClientRect();
  if (dashboard && dashboard.bottom > 0 && dashboard.bottom < window.innerHeight / 2) {
    area.minY = Math.max(area.minY, Math.round(dashboard.bottom) + 6);
  }

  const clock = document.querySelector('.bottom-center-clock, [data-testid="bottom-center-clock"]')?.getBoundingClientRect();
  if (clock && clock.top > 0) {
    area.maxY = Math.min(area.maxY, Math.round(clock.top) - 8);
  }

  const sidePanel = document.querySelector('.side-hud')?.getBoundingClientRect();
  if (sidePanel && sidePanel.right > 0 && sidePanel.left < 50) {
    area.minX = Math.max(area.minX, Math.round(sidePanel.right) + 6);
  } else if (sidePanel && sidePanel.left > 0 && sidePanel.right >= window.innerWidth - 50) {
    area.maxX = Math.min(area.maxX, Math.round(sidePanel.left) - 6);
  }
  return area;
}

/** Keeps a box inside the area; the top left corner wins when it cannot fit. */
function clampToArea(point: Point, size: { width: number; height: number }, area: Bounds): Point {
  return {
    x: Math.max(area.minX, Math.min(area.maxX - size.width, point.x)),
    y: Math.max(area.minY, Math.min(area.maxY - size.height, point.y)),
  };
}

function loadSavedPosition(): Point | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    return typeof saved?.x === 'number' && typeof saved?.y === 'number' ? saved : null;
  } catch {
    return null;
  }
}

function savePosition(position: Point) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(position));
  } catch {
    // Storage is unavailable: the console just opens in the middle next time.
  }
}

function getCentredPosition(area: Bounds): Point {
  return {
    x: Math.max(area.minX, area.minX + Math.round((area.maxX - area.minX - DEFAULT_SIZE.width) / 2)),
    y: Math.max(area.minY, area.minY + Math.round((area.maxY - area.minY - DEFAULT_SIZE.height) / 2)),
  };
}

/** Never wider than the building window it belongs to. */
function useConsoleWidth(modalRef?: RefObject<HTMLDivElement | null>): number {
  const [modalWidth, setModalWidth] = useState<number | null>(null);
  useEffect(() => {
    const measure = () => {
      if (modalRef?.current) setModalWidth(modalRef.current.getBoundingClientRect().width);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [modalRef]);
  return modalWidth
    ? Math.min(DEFAULT_SIZE.width, Math.max(MIN_WIDTH, Math.round(modalWidth - 12)))
    : DEFAULT_SIZE.width;
}

/** Where the draggable work console sits; its place is remembered for the session. */
export function useConsolePosition(modalRef?: RefObject<HTMLDivElement | null>) {
  const popupRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<Point | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const width = useConsoleWidth(modalRef);

  useEffect(() => {
    const area = getFreeArea();
    const saved = loadSavedPosition();
    setPosition(saved ? clampToArea(saved, DEFAULT_SIZE, area) : getCentredPosition(area));
  }, []);

  const startDragging = (e: ReactPointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input, [data-no-drag]')) return;
    if (!popupRef.current) return;
    e.preventDefault();
    setIsDragging(true);

    const pointerStart = { x: e.clientX, y: e.clientY };
    const start = position ?? { x: 50, y: 50 };
    const size = popupRef.current.getBoundingClientRect();
    const area = getFreeArea();

    const onPointerMove = (move: PointerEvent) => {
      const next = clampToArea({
        x: start.x + move.clientX - pointerStart.x,
        y: start.y + move.clientY - pointerStart.y,
      }, size, area);
      setPosition({ x: Math.round(next.x), y: Math.round(next.y) });
    };
    const onPointerUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      if (popupRef.current) {
        const { left, top } = popupRef.current.getBoundingClientRect();
        savePosition({ x: Math.round(left), y: Math.round(top) });
      }
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  return { popupRef, position, width, isDragging, startDragging };
}
