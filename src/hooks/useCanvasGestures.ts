import { useCallback, useRef } from "react";

interface GestureCallbacks {
  getZoom: () => number;
  getPan: () => { x: number; y: number };
  onViewportChange: (zoom: number, panX: number, panY: number) => void;
}

export function useCanvasGestures({
  getZoom,
  getPan,
  onViewportChange,
}: GestureCallbacks) {
  const draggingRef = useRef(false);
  const lastPosRef = useRef({ x: 0, y: 0 });

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const currentZoom = getZoom();
      const pan = getPan();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextZoom = Math.min(8, Math.max(0.25, Number((currentZoom * factor).toFixed(2))));
      onViewportChange(nextZoom, pan.x, pan.y);
    },
    [getZoom, getPan, onViewportChange]
  );

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - lastPosRef.current.x;
      const dy = e.clientY - lastPosRef.current.y;
      lastPosRef.current = { x: e.clientX, y: e.clientY };
      const pan = getPan();
      onViewportChange(getZoom(), pan.x + dx, pan.y + dy);
    },
    [getZoom, getPan, onViewportChange]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }, []);

  return {
    handleWheel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
  };
}
