import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type WheelEvent,
} from 'react';
import type {
  EdgeClientNode,
  NodeColorVariant,
  PlaybackSpeed,
  PlaybackStatus,
} from '../../../types/simulation.types';

interface SimulationViewportProps {
  clients: EdgeClientNode[];
  selectedClientId: string | null;
  onSelectClient: (clientId: string) => void;
  playbackStatus: PlaybackStatus;
  onChangePlayback: (status: PlaybackStatus) => void;
  onStepForward: () => void;
  speed: PlaybackSpeed;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  roundCount: number;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  pan: { x: number; y: number };
  onPanChange: (next: { x: number; y: number }) => void;
  onResetView: () => void;
  showGrid?: boolean;
  showWeightVfx?: boolean;
  showNodeLabels?: boolean;
  showFpsCounter?: boolean;
  clusterLabel?: string;
  algorithmLabel?: string;
}

const BASE_W = 1200;
const BASE_H = 680;
const CENTER_X = 600;
const CENTER_Y = 340;
const ISO_X = 72;
const ISO_Y = 41;

function toIso(gx: number, gy: number) {
  return {
    x: CENTER_X + (gx - gy) * ISO_X,
    y: CENTER_Y + (gx + gy) * ISO_Y,
  };
}

function rawFromIso(svgX: number, svgY: number) {
  const dx = (svgX - CENTER_X) / ISO_X;
  const dy = (svgY - CENTER_Y) / ISO_Y;
  return {
    gx: (dx + dy) / 2,
    gy: (dy - dx) / 2,
  };
}

function buildDiamondPoints(gx: number, gy: number, halfSpan: number): string {
  const top = toIso(gx - halfSpan, gy - halfSpan);
  const right = toIso(gx + halfSpan, gy - halfSpan);
  const bottom = toIso(gx + halfSpan, gy + halfSpan);
  const left = toIso(gx - halfSpan, gy + halfSpan);
  return `${top.x},${top.y} ${right.x},${right.y} ${bottom.x},${bottom.y} ${left.x},${left.y}`;
}

const NODE_PALETTE: Record<
  NodeColorVariant,
  {
    top: string;
    sideStart: string;
    sideEnd: string;
    rim: string;
    line: string;
    dot: string;
    glow: string;
  }
> = {
  blue: {
    top: '#38BDF8',
    sideStart: '#0284C7',
    sideEnd: '#0F3B66',
    rim: '#0EA5E9',
    line: '#22D3EE',
    dot: '#38BDF8',
    glow: 'rgba(14, 165, 233, 0.45)',
  },
  teal: {
    top: '#2DD4BF',
    sideStart: '#0D9488',
    sideEnd: '#0A3E3A',
    rim: '#14B8A6',
    line: '#10B981',
    dot: '#14F1C9',
    glow: 'rgba(20, 184, 166, 0.45)',
  },
  amber: {
    top: '#FBBF24',
    sideStart: '#D97706',
    sideEnd: '#4A2C0A',
    rim: '#F59E0B',
    line: '#EAB308',
    dot: '#FBBF24',
    glow: 'rgba(245, 158, 11, 0.45)',
  },
  rose: {
    top: '#FB7185',
    sideStart: '#E11D48',
    sideEnd: '#4C1124',
    rim: '#F43F5E',
    line: '#FB7185',
    dot: '#FB7185',
    glow: 'rgba(244, 63, 94, 0.45)',
  },
};

export function SimulationViewport({
  clients,
  selectedClientId,
  onSelectClient,
  playbackStatus,
  onChangePlayback,
  onStepForward,
  speed,
  onChangeSpeed,
  roundCount,
  zoom,
  onZoomIn,
  onZoomOut,
  pan,
  onPanChange,
  onResetView,
  showGrid = true,
  showWeightVfx = true,
  showNodeLabels = true,
  showFpsCounter = false,
  clusterLabel = 'CLUSTER-01',
  algorithmLabel = 'FedAvg',
}: SimulationViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ width: BASE_W, height: BASE_H });
  const [isPanMode, setIsPanMode] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fps, setFps] = useState<number>(60);
  const dragOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  useEffect(() => {
    if (!showFpsCounter) return undefined;
    let rafId = 0;
    let frames = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      frames += 1;
      if (now - lastTime >= 500) {
        setFps(Math.round((frames * 1000) / (now - lastTime)));
        frames = 0;
        lastTime = now;
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [showFpsCounter]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    const handleWindowPointerUp = () => {
      setIsDragging(false);
      dragOriginRef.current = null;
    };
    window.addEventListener('pointerup', handleWindowPointerUp);
    return () => window.removeEventListener('pointerup', handleWindowPointerUp);
  }, [isDragging]);

  const visibleGridBounds = useMemo(() => {
    const baseScale = Math.min(viewportSize.width / BASE_W, viewportSize.height / BASE_H) || 1;
    const effectiveScale = baseScale * zoom;

    const camSvgX = CENTER_X - pan.x / effectiveScale;
    const camSvgY = CENTER_Y - pan.y / effectiveScale;
    const halfSvgW = viewportSize.width / 2 / effectiveScale;
    const halfSvgH = viewportSize.height / 2 / effectiveScale;

    const corners = [
      rawFromIso(camSvgX - halfSvgW, camSvgY - halfSvgH),
      rawFromIso(camSvgX + halfSvgW, camSvgY - halfSvgH),
      rawFromIso(camSvgX + halfSvgW, camSvgY + halfSvgH),
      rawFromIso(camSvgX - halfSvgW, camSvgY + halfSvgH),
    ];

    const gxVals = corners.map((c) => c.gx);
    const gyVals = corners.map((c) => c.gy);

    const margin = 4;
    return {
      camSvgX,
      camSvgY,
      halfSvgW,
      halfSvgH,
      minGx: Math.floor(Math.min(...gxVals)) - margin,
      maxGx: Math.ceil(Math.max(...gxVals)) + margin,
      minGy: Math.floor(Math.min(...gyVals)) - margin,
      maxGy: Math.ceil(Math.max(...gyVals)) + margin,
    };
  }, [viewportSize.width, viewportSize.height, pan.x, pan.y, zoom]);

  const gxIndices = useMemo(() => {
    const arr: number[] = [];
    for (let i = visibleGridBounds.minGx; i <= visibleGridBounds.maxGx; i += 1) {
      arr.push(i);
    }
    return arr;
  }, [visibleGridBounds.minGx, visibleGridBounds.maxGx]);

  const gyIndices = useMemo(() => {
    const arr: number[] = [];
    for (let j = visibleGridBounds.minGy; j <= visibleGridBounds.maxGy; j += 1) {
      arr.push(j);
    }
    return arr;
  }, [visibleGridBounds.minGy, visibleGridBounds.maxGy]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!isPanMode && e.button !== 1) return;
    if ((e.target as HTMLElement).closest('button, .sim-iso-node-group')) return;
    setIsDragging(true);
    dragOriginRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    onPanChange({
      x: dragOriginRef.current.panX + dx,
      y: dragOriginRef.current.panY + dy,
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragOriginRef.current = null;
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (e.deltaY < 0) {
      onZoomIn();
    } else if (e.deltaY > 0) {
      onZoomOut();
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && viewportRef.current) {
        await viewportRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  const serverCenter = toIso(0, 0);
  const isPlaying = playbackStatus === 'playing';
  const pulseDuration = `${(2.4 / speed).toFixed(2)}s`;

  return (
    <section
      ref={viewportRef}
      className={`sim-viewport ${isPanMode ? 'is-pan-ready' : ''} ${isDragging ? 'is-dragging' : ''} ${
        isFullscreen ? 'is-fullscreen' : ''
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onWheel={handleWheel}
      aria-label="Không gian mô phỏng Federated Learning 3D"
    >
      {/* HUD trạng thái & chú giải góc trên bên trái */}
      <div className="sim-viewport-hud-badge">
        <div className="sim-hud-status-line">
          <span className={`sim-status-pulse ${isPlaying ? 'is-running' : ''}`} />
          <strong>
            {clusterLabel} • {algorithmLabel}
          </strong>
          {showFpsCounter && <span className="sim-hud-fps-tag">{fps} FPS</span>}
          <span className="sim-hud-zoom-tag">{Math.round(zoom * 100)}%</span>
        </div>
        <div className="sim-hud-legend">
          <span>
            <i style={{ background: '#38BDF8' }} /> Chuẩn
          </span>
          <span>
            <i style={{ background: '#2DD4BF' }} /> Tối ưu
          </span>
          <span>
            <i style={{ background: '#FBBF24' }} /> Tải cao
          </span>
          <span>
            <i style={{ background: '#FB7185' }} /> Non-IID
          </span>
        </div>
      </div>

      {/* Thanh công cụ góc trên bên phải của khung 3D */}
      <div className="sim-viewport-top-controls">
        <div className="sim-tool-pill">
          <button
            type="button"
            className="sim-tool-btn"
            onClick={onResetView}
            title="Đặt lại vị trí & góc nhìn"
            aria-label="Reset camera"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>

          <button
            type="button"
            className={`sim-tool-btn ${isPanMode ? 'is-active' : ''}`}
            onClick={() => setIsPanMode((prev) => !prev)}
            title="Kéo để di chuyển góc nhìn"
            aria-label="Toggle pan mode"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2v20" />
              <path d="M2 12h20" />
              <path d="M9 5l3-3 3 3" />
              <path d="M9 19l3 3 3-3" />
              <path d="M5 9l-3 3 3 3" />
              <path d="M19 9l3 3-3 3" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bộ điều khiển Zoom & Fullscreen dọc ngay dưới góc trên bên phải */}
      <div className="sim-viewport-side-controls">
        <div className="sim-zoom-box">
          <button
            type="button"
            className="sim-zoom-btn"
            onClick={onZoomIn}
            title="Phóng to"
            aria-label="Zoom in"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
          <div className="sim-zoom-divider" />
          <button
            type="button"
            className="sim-zoom-btn"
            onClick={onZoomOut}
            title="Thu nhỏ"
            aria-label="Zoom out"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>

        <button
          type="button"
          className={`sim-fullscreen-btn ${isFullscreen ? 'is-active' : ''}`}
          onClick={handleToggleFullscreen}
          title="Toàn màn hình"
          aria-label="Toggle fullscreen"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 9V5a1 1 0 011-1h4" />
            <path d="M20 9V5a1 1 0 00-1-1h-4" />
            <path d="M4 15v4a1 1 0 001 1h4" />
            <path d="M20 15v4a1 1 0 01-1 1h-4" />
          </svg>
        </button>
      </div>

      {/* Khung vẽ không gian 3D đẳng cự */}
      <div
        className="sim-iso-stage"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transition: isDragging ? 'none' : undefined,
        }}
      >
        <svg viewBox={`0 0 ${BASE_W} ${BASE_H}`} className="sim-iso-svg" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="iso-grid-fade" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
              <stop offset="82%" stopColor="#FFFFFF" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.28" />
            </radialGradient>

            {/* Mở rộng vùng clip của mask theo đúng kích thước tầm nhìn thực tế */}
            <mask
              id="iso-grid-mask"
              maskUnits="userSpaceOnUse"
              x={visibleGridBounds.camSvgX - visibleGridBounds.halfSvgW * 2}
              y={visibleGridBounds.camSvgY - visibleGridBounds.halfSvgH * 2}
              width={visibleGridBounds.halfSvgW * 4}
              height={visibleGridBounds.halfSvgH * 4}
            >
              <ellipse
                cx={visibleGridBounds.camSvgX}
                cy={visibleGridBounds.camSvgY}
                rx={visibleGridBounds.halfSvgW * 1.6}
                ry={visibleGridBounds.halfSvgH * 1.6}
                fill="url(#iso-grid-fade)"
              />
            </mask>

            <radialGradient id="server-aura" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.65" />
              <stop offset="55%" stopColor="#6366F1" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#1D263B" stopOpacity="0" />
            </radialGradient>

            <linearGradient id="server-tier-1" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#4338CA" />
              <stop offset="50%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#2E2478" />
            </linearGradient>

            <linearGradient id="server-tier-2" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#4F46E5" />
              <stop offset="50%" stopColor="#7C3AED" />
              <stop offset="100%" stopColor="#3730A3" />
            </linearGradient>

            <linearGradient id="server-tier-3" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6366F1" />
              <stop offset="50%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#4338CA" />
            </linearGradient>

            {(['blue', 'teal', 'amber', 'rose'] as const).map((variant) => (
              <linearGradient key={variant} id={`cyl-side-${variant}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={NODE_PALETTE[variant].sideStart} />
                <stop offset="55%" stopColor={NODE_PALETTE[variant].top} stopOpacity="0.92" />
                <stop offset="100%" stopColor={NODE_PALETTE[variant].sideEnd} />
              </linearGradient>
            ))}

            <filter id="soft-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* 1. Lưới mặt phẳng đẳng cự mở rộng theo vùng tầm nhìn */}
          {showGrid && (
          <g className="sim-iso-grid" mask="url(#iso-grid-mask)">
            {gxIndices.map((gx) => {
              const start = toIso(gx, visibleGridBounds.minGy);
              const end = toIso(gx, visibleGridBounds.maxGy);
              const isMajor = gx % 4 === 0;
              const strokeColor = isMajor
                ? 'rgba(199, 206, 238, 0.28)'
                : 'rgba(199, 206, 238, 0.14)';

              return (
                <line
                  key={`gx-${gx}`}
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                  stroke={strokeColor}
                  strokeWidth={isMajor ? '1.15' : '0.95'}
                />
              );
            })}

            {gyIndices.map((gy) => {
              const start = toIso(visibleGridBounds.minGx, gy);
              const end = toIso(visibleGridBounds.maxGx, gy);
              const isMajor = gy % 4 === 0;
              const strokeColor = isMajor
                ? 'rgba(199, 206, 238, 0.28)'
                : 'rgba(199, 206, 238, 0.14)';

              return (
                <line
                  key={`gy-${gy}`}
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                  stroke={strokeColor}
                  strokeWidth={isMajor ? '1.15' : '0.95'}
                />
              );
            })}
          </g>
          )}

          {/* 2. Các đường kết nối nét đứt từ Client về Global Server */}
          <g className="sim-iso-links">
            {clients.map((client) => {
              const pos = toIso(client.gridX, client.gridY);
              const palette = NODE_PALETTE[client.color];
              const isSelected = selectedClientId === client.id;
              const isIsolated = client.status === 'isolated';
              const pathId = `link-path-${client.id}`;
              const d = `M ${pos.x} ${pos.y} L ${serverCenter.x} ${serverCenter.y}`;

              return (
                <g key={client.id} opacity={isIsolated ? 0.2 : 1}>
                  <path
                    id={pathId}
                    d={d}
                    fill="none"
                    stroke={palette.line}
                    strokeWidth={isSelected ? 2.4 : 1.4}
                    strokeOpacity={isSelected ? 0.95 : 0.65}
                    strokeDasharray={isIsolated ? '2 6' : '5 4'}
                  />
                  {isPlaying && !isIsolated && showWeightVfx && (
                    <circle r="3.6" fill={palette.dot} filter="url(#soft-glow)">
                      <animateMotion dur={pulseDuration} repeatCount="indefinite">
                        <mpath href={`#${pathId}`} />
                      </animateMotion>
                    </circle>
                  )}
                </g>
              );
            })}
          </g>

          {/* 3. Đế và khối trụ 3 tầng của Global Server trung tâm */}
          <g className="sim-iso-server">
            <ellipse cx={serverCenter.x} cy={serverCenter.y} rx="145" ry="84" fill="url(#server-aura)" />

            {isPlaying && showWeightVfx && (
              <ellipse
                cx={serverCenter.x}
                cy={serverCenter.y}
                rx="65"
                ry="38"
                fill="none"
                stroke="#A78BFA"
                strokeWidth="1.5"
                strokeOpacity="0.6"
              >
                <animate attributeName="rx" from="55" to="195" dur={pulseDuration} repeatCount="indefinite" />
                <animate attributeName="ry" from="32" to="112" dur={pulseDuration} repeatCount="indefinite" />
                <animate
                  attributeName="stroke-opacity"
                  from="0.7"
                  to="0"
                  dur={pulseDuration}
                  repeatCount="indefinite"
                />
              </ellipse>
            )}

            <polygon
              points={buildDiamondPoints(0, 0, 1.35)}
              fill="#171E31"
              stroke="#7C5CFF"
              strokeWidth="1.5"
              strokeOpacity="0.85"
            />
            <polygon
              points={buildDiamondPoints(0, 0, 1.1)}
              fill="#1E2540"
              stroke="#6366F1"
              strokeWidth="0.9"
              strokeOpacity="0.45"
            />

            {/* Tầng 1 (đáy) */}
            <path
              d={`M ${serverCenter.x - 42} ${serverCenter.y - 10} L ${serverCenter.x - 42} ${
                serverCenter.y + 8
              } A 42 22 0 0 0 ${serverCenter.x + 42} ${serverCenter.y + 8} L ${serverCenter.x + 42} ${
                serverCenter.y - 10
              } Z`}
              fill="url(#server-tier-1)"
            />
            <ellipse
              cx={serverCenter.x}
              cy={serverCenter.y - 10}
              rx="42"
              ry="22"
              fill="#4F46E5"
              stroke="#818CF8"
              strokeWidth="1"
            />

            {/* Tầng 2 (giữa) */}
            <path
              d={`M ${serverCenter.x - 31} ${serverCenter.y - 26} L ${serverCenter.x - 31} ${
                serverCenter.y - 11
              } A 31 16 0 0 0 ${serverCenter.x + 31} ${serverCenter.y - 11} L ${serverCenter.x + 31} ${
                serverCenter.y - 26
              } Z`}
              fill="url(#server-tier-2)"
            />
            <ellipse
              cx={serverCenter.x}
              cy={serverCenter.y - 26}
              rx="31"
              ry="16"
              fill="#6366F1"
              stroke="#A5B4FC"
              strokeWidth="1"
            />

            {/* Tầng 3 (đỉnh phát sáng) */}
            <path
              d={`M ${serverCenter.x - 20} ${serverCenter.y - 40} L ${serverCenter.x - 20} ${
                serverCenter.y - 28
              } A 20 11 0 0 0 ${serverCenter.x + 20} ${serverCenter.y - 28} L ${serverCenter.x + 20} ${
                serverCenter.y - 40
              } Z`}
              fill="url(#server-tier-3)"
            />
            <ellipse
              cx={serverCenter.x}
              cy={serverCenter.y - 40}
              rx="20"
              ry="11"
              fill="#8B5CF6"
              stroke="#C4B5FD"
              strokeWidth="1.2"
              filter="url(#soft-glow)"
            />

            {/* Nhãn nổi GLOBAL SERVER */}
            <g transform={`translate(${serverCenter.x - 54}, ${serverCenter.y - 76})`}>
              <rect
                width="108"
                height="22"
                rx="5"
                fill="#131A2B"
                fillOpacity="0.94"
                stroke="#8B5CF6"
                strokeWidth="1.1"
              />
              <text
                x="54"
                y="14.5"
                textAnchor="middle"
                fill="#DDD6FE"
                fontSize="10"
                fontWeight="700"
                fontFamily="'Inter', sans-serif"
                letterSpacing="0.06em"
              >
                GLOBAL SERVER
              </text>
            </g>
          </g>

          {/* 4. Các Edge Client 3D xung quanh */}
          {[...clients]
            .sort((a, b) => a.gridX + a.gridY - (b.gridX + b.gridY))
            .map((client) => {
              const pos = toIso(client.gridX, client.gridY);
              const palette = NODE_PALETTE[client.color];
              const isSelected = selectedClientId === client.id;
              const isIsolated = client.status === 'isolated';
              const badgeWidth = isSelected ? 124 : 88;

              return (
                <g
                  key={client.id}
                  className={`sim-iso-node-group ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onSelectClient(client.id)}
                  style={{ cursor: 'pointer' }}
                  opacity={isIsolated ? 0.45 : 1}
                >
                  {/* Đế vuông đẳng cự */}
                  <polygon
                    points={buildDiamondPoints(client.gridX, client.gridY, 0.56)}
                    fill="#141B29"
                    stroke={isSelected ? '#FFFFFF' : palette.rim}
                    strokeWidth={isSelected ? 1.8 : 1.1}
                    strokeOpacity={isSelected ? 0.95 : 0.7}
                  />
                  <ellipse cx={pos.x} cy={pos.y} rx="22" ry="12" fill={palette.glow} />

                  {/* Khối trụ phát sáng */}
                  <path
                    d={`M ${pos.x - 16} ${pos.y - 16} L ${pos.x - 16} ${pos.y - 2} A 16 9 0 0 0 ${
                      pos.x + 16
                    } ${pos.y - 2} L ${pos.x + 16} ${pos.y - 16} Z`}
                    fill={`url(#cyl-side-${client.color})`}
                  />
                  <ellipse
                    cx={pos.x}
                    cy={pos.y - 16}
                    rx="16"
                    ry="9"
                    fill={palette.top}
                    stroke="#FFFFFF"
                    strokeOpacity="0.45"
                    strokeWidth="0.9"
                    filter="url(#soft-glow)"
                  />

                  {/* Nhãn nổi CLIENT_X */}
                  {showNodeLabels && (
                  <g transform={`translate(${pos.x - badgeWidth / 2}, ${pos.y - 50})`}>
                    <rect
                      width={badgeWidth}
                      height="22"
                      rx="5"
                      fill="#0B111E"
                      fillOpacity="0.94"
                      stroke={isSelected ? '#FFFFFF' : palette.rim}
                      strokeOpacity={isSelected ? 0.95 : 0.55}
                      strokeWidth={isSelected ? 1.3 : 1}
                    />
                    <circle cx="11" cy="11" r="3" fill={palette.dot} />
                    <text
                      x="19"
                      y="14.5"
                      fill="#F1F5F9"
                      fontSize="10.5"
                      fontWeight="700"
                      fontFamily="'Inter', sans-serif"
                      letterSpacing="0.04em"
                    >
                      {isSelected
                        ? `${client.nodeLabel} • ${client.accuracy.toFixed(0)}%`
                        : client.nodeLabel}
                    </text>
                  </g>
                  )}
                </g>
              );
            })}
        </svg>
      </div>

      {/* Thanh điều khiển phát mô phỏng nổi phía dưới */}
      <div className="sim-playback-dock" role="toolbar" aria-label="Điều khiển mô phỏng">
        <div className="sim-playback-actions">
          <button
            type="button"
            className={`sim-playback-btn ${playbackStatus === 'playing' ? 'is-active' : ''}`}
            onClick={() => onChangePlayback('playing')}
            title="Chạy mô phỏng"
            aria-label="Play"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 4l14 8-14 8V4z" />
            </svg>
          </button>

          <button
            type="button"
            className={`sim-playback-btn ${playbackStatus === 'paused' ? 'is-active' : ''}`}
            onClick={() => onChangePlayback('paused')}
            title="Tạm dừng"
            aria-label="Pause"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          </button>

          <button
            type="button"
            className={`sim-playback-btn ${playbackStatus === 'stopped' ? 'is-active' : ''}`}
            onClick={() => onChangePlayback('stopped')}
            title="Dừng"
            aria-label="Stop"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <rect x="5" y="5" width="14" height="14" rx="2" />
            </svg>
          </button>

          <button
            type="button"
            className="sim-playback-btn"
            onClick={onStepForward}
            title="Tiến 1 vòng huấn luyện"
            aria-label="Step forward"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
              <path d="M5 5l10 7-10 7V5z" />
              <rect x="17" y="5" width="2.5" height="14" rx="1" />
            </svg>
          </button>
        </div>

        <div className="sim-playback-divider" />

        <div className="sim-speed-group">
          {([1, 2, 5] as const).map((item) => (
            <button
              key={item}
              type="button"
              className={`sim-speed-btn ${speed === item ? 'is-active' : ''}`}
              onClick={() => onChangeSpeed(item)}
            >
              {item}x
            </button>
          ))}
        </div>

        <div className="sim-playback-divider" />

        <span className="sim-dock-round-label">Vòng #{roundCount}</span>
      </div>
    </section>
  );
}