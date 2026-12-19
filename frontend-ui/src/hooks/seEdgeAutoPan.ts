import { useEffect, useRef } from 'react';

interface UseEdgeAutoPanOptions {
  /** Ref gắn vào thẻ <svg> hoặc div bao ngoài khung 3D */
  containerRef: React.RefObject<HTMLElement | SVGSVGElement | null>;
  /** Đang kéo thiết bị nào đó hay không (vd: draggingNodeId !== null) */
  isDragging: boolean;
  /** Khoảng cách từ mép khung nhìn bắt đầu kích hoạt trượt (px) */
  edgeThreshold?: number;
  /** Tốc độ trượt tối đa mỗi frame (px) */
  maxSpeed?: number;
  /**
   * Hàm callback chạy mỗi frame khi con trỏ nằm trong vùng mép.
   * - vx > 0: con trỏ ở mép phải (camera cần tiến sang phải)
   * - vy > 0: con trỏ ở mép dưới (camera cần tiến xuống dưới)
   * - clientX, clientY: tọa độ chuột hiện tại trên màn hình để cập nhật lại vị trí thiết bị
   */
  onAutoPanFrame: (
    vx: number,
    vy: number,
    clientX: number,
    clientY: number
  ) => void;
}

export function useEdgeAutoPan({
  containerRef,
  isDragging,
  edgeThreshold = 52,
  maxSpeed = 14,
  onAutoPanFrame,
}: UseEdgeAutoPanOptions) {
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const callbackRef = useRef(onAutoPanFrame);
  useEffect(() => {
  callbackRef.current = onAutoPanFrame;
}, [onAutoPanFrame]);
  useEffect(() => {
    if (!isDragging) {
      pointerPosRef.current = null;
      return;
    }

    const handlePointerMove = (e: PointerEvent | MouseEvent) => {
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('mousemove', handlePointerMove, { passive: true });

    let rafId: number;

    const tick = () => {
      const container = containerRef.current;
      const pointer = pointerPosRef.current;

      if (container && pointer) {
        const rect = container.getBoundingClientRect();

        // Tính khoảng cách từ con trỏ tới 4 cạnh của khung 3D
        const distLeft = pointer.x - rect.left;
        const distRight = rect.right - pointer.x;
        const distTop = pointer.y - rect.top;
        const distBottom = rect.bottom - pointer.y;

        let vx = 0;
        let vy = 0;

        // Gia tốc tuyến tính từ 0 -> 1 khi tiến sát mép (và giữ maxSpeed nếu kéo vượt ra ngoài khung)
        if (distLeft < edgeThreshold) {
          const factor = Math.min(1, Math.max(0.15, (edgeThreshold - distLeft) / edgeThreshold));
          vx = -factor * maxSpeed;
        } else if (distRight < edgeThreshold) {
          const factor = Math.min(1, Math.max(0.15, (edgeThreshold - distRight) / edgeThreshold));
          vx = factor * maxSpeed;
        }

        if (distTop < edgeThreshold) {
          const factor = Math.min(1, Math.max(0.15, (edgeThreshold - distTop) / edgeThreshold));
          vy = -factor * maxSpeed;
        } else if (distBottom < edgeThreshold) {
          const factor = Math.min(1, Math.max(0.15, (edgeThreshold - distBottom) / edgeThreshold));
          vy = factor * maxSpeed;
        }

        if (vx !== 0 || vy !== 0) {
          callbackRef.current(vx, vy, pointer.x, pointer.y);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('mousemove', handlePointerMove);
    };
  }, [isDragging, containerRef, edgeThreshold, maxSpeed]);
}