import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import type { EdgeClientNode, TelemetryPoint } from '../../../types/simulation.types';
import { HudKpiCards } from './HudKpiCards';

const HUD_WIDTH_STORAGE_KEY = 'fl_hud_panel_width';
const DEFAULT_HUD_WIDTH = 340;
const MIN_HUD_WIDTH = 312;
const MAX_HUD_WIDTH = 720;
const VIEWPORT_RESERVE_PX = 120;

function clampHudWidth(raw: number): number {
  const viewportMax =
    typeof window !== 'undefined' ? window.innerWidth - VIEWPORT_RESERVE_PX : MAX_HUD_WIDTH;
  const upper = Math.max(MIN_HUD_WIDTH, Math.min(MAX_HUD_WIDTH, viewportMax));
  return Math.round(Math.max(MIN_HUD_WIDTH, Math.min(upper, raw)));
}

function loadHudWidth(): number | null {
  try {
    const raw = window.localStorage.getItem(HUD_WIDTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? clampHudWidth(parsed) : null;
  } catch {
    return null;
  }
}

function saveHudWidth(width: number | null): void {
  try {
    if (width === null) {
      window.localStorage.removeItem(HUD_WIDTH_STORAGE_KEY);
    } else {
      window.localStorage.setItem(HUD_WIDTH_STORAGE_KEY, String(Math.round(width)));
    }
  } catch {
    // bỏ qua nếu trình duyệt chặn localStorage
  }
}

interface RightHudPanelProps {
  clients: EdgeClientNode[];
  selectedClientId: string | null;
  onSelectClient: (clientId: string) => void;
  onToggleIsolateClient: (clientId: string) => void;
  amberSeries: TelemetryPoint[];
  tealSeries: TelemetryPoint[];
  roundCount: number;
  globalLoss?: number | null;
  globalAccuracy?: number | null;
  /** Slot để Dev 9 cắm TrainingMetricsChart & SystemMetricsChart */
  chartsSlot?: ReactNode;
}

interface MetricChartCardProps {
  title: string;
  variant: 'amber' | 'teal';
  series: TelemetryPoint[];
}

function MetricChartCard({ title, variant, series }: MetricChartCardProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 232;
  const height = 64;
  const maxVal = 100;

  const coords = series.map((pt, idx) => {
    const x = series.length > 1 ? (idx / (series.length - 1)) * width : width / 2;
    const clamped = Math.max(0, Math.min(maxVal, pt.value));
    const y = height - (clamped / maxVal) * height;
    return { x, y, ...pt };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = coords.length > 0 ? `${linePath} L ${width} ${height} L 0 ${height} Z` : '';

  const activePoint = hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : coords[coords.length - 1];
  const prevPoint = coords.length > 1 ? coords[coords.length - 2] : activePoint;
  const delta = activePoint && prevPoint ? activePoint.value - prevPoint.value : 0;

  const strokeColor = variant === 'amber' ? '#FBBF24' : '#2DD4BF';
  const gradId = `metric-grad-${variant}`;

  return (
    <div className="sim-metric-card">
      <div className="sim-metric-header">
        <div className="sim-metric-title-wrap">
          <span className={`sim-metric-dot is-${variant}`} />
          <span className="sim-metric-name">{title}</span>
        </div>
        <span className={`sim-live-tag is-${variant}`}>
          {hoverIdx !== null && activePoint ? `VÒNG #${activePoint.round}` : 'TRỰC TIẾP'}
        </span>
      </div>

      <div className="sim-metric-readout">
        <strong className="sim-metric-big-num">
          {activePoint ? `${activePoint.value.toFixed(1)}%` : '--'}
        </strong>
        <span className={`sim-metric-delta ${delta <= 0 ? 'is-good' : 'is-bad'}`}>
          {delta > 0 ? `+${delta.toFixed(1)}%` : `${delta.toFixed(1)}%`}
        </span>
      </div>

      <div className="sim-metric-chart-grid">
        <div className="sim-y-axis">
          <span>100</span>
          <span>50</span>
          <span>0</span>
        </div>

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="sim-metric-svg"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.42" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <line x1="0" y1="1" x2={width} y2="1" stroke="#243047" strokeDasharray="3 3" />
          <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="#243047" strokeDasharray="3 3" />
          <line x1="0" y1={height - 1} x2={width} y2={height - 1} stroke="#2D3B55" />

          {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
          {linePath && (
            <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          )}

          {activePoint && (
            <>
              <line
                x1={activePoint.x}
                y1="0"
                x2={activePoint.x}
                y2={height}
                stroke={strokeColor}
                strokeOpacity="0.35"
                strokeWidth="1"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="3.5"
                fill="#0F172A"
                stroke={strokeColor}
                strokeWidth="2"
              />
            </>
          )}

          {coords.map((c, idx) => {
            const sliceW = width / Math.max(1, coords.length);
            return (
              <rect
                key={c.round}
                x={Math.max(0, c.x - sliceW / 2)}
                y={0}
                width={sliceW}
                height={height}
                fill="transparent"
                style={{ cursor: 'crosshair' }}
                onMouseEnter={() => setHoverIdx(idx)}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function RightHudPanel({
  clients,
  selectedClientId,
  onSelectClient,
  onToggleIsolateClient,
  amberSeries,
  tealSeries,
  roundCount,
  globalLoss,
  globalAccuracy,
  chartsSlot,
}: RightHudPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [panelWidth, setPanelWidth] = useState<number | null>(() => loadHudWidth());
  const [isResizing, setIsResizing] = useState(false);

  const panelRef = useRef<HTMLElement | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const hasCustomWidth = panelWidth !== null;

  useEffect(() => {
    return () => {
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!hasCustomWidth) return undefined;
    const handleWindowResize = () => {
      setPanelWidth((prev) => (prev === null ? null : clampHudWidth(prev)));
    };
    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, [hasCustomWidth]);

  const handleResizePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (isCollapsed || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    dragCleanupRef.current?.();

    const startX = e.clientX;
    const startWidth =
      panelRef.current?.getBoundingClientRect().width ?? panelWidth ?? DEFAULT_HUD_WIDTH;
    let latestWidth = clampHudWidth(startWidth);

    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = 'ew-resize';
    document.body.style.userSelect = 'none';
    setIsResizing(true);

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaX = startX - moveEvent.clientX; // kéo sang trái => mở rộng HUD
      latestWidth = clampHudWidth(startWidth + deltaX);
      setPanelWidth(latestWidth);
    };

    const removeListeners = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      dragCleanupRef.current = null;
    };

    const finishDrag = () => {
      removeListeners();
      setIsResizing(false);
      saveHudWidth(latestWidth);
    };

    dragCleanupRef.current = removeListeners;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
  };

  const handleResetWidth = (e: SyntheticEvent) => {
    if (isCollapsed) return;
    e.stopPropagation();
    setPanelWidth(null);
    saveHudWidth(null);
  };

  const handleResizeKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (isCollapsed) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    e.stopPropagation();

    const step = e.shiftKey ? 40 : 16;
    const baseWidth =
      panelRef.current?.getBoundingClientRect().width ?? panelWidth ?? DEFAULT_HUD_WIDTH;
    const nextWidth = clampHudWidth(baseWidth + (e.key === 'ArrowLeft' ? step : -step));
    setPanelWidth(nextWidth);
    saveHudWidth(nextWidth);
  };

  const activeClients = clients.filter((c) => c.status !== 'isolated');
  const avgLoss =
    globalLoss !== undefined
      ? globalLoss
      : activeClients.length > 0
        ? activeClients.reduce((sum, c) => sum + c.loss, 0) / activeClients.length
        : null;
  const avgAccuracy =
    globalAccuracy !== undefined
      ? globalAccuracy
      : activeClients.length > 0
        ? activeClients.reduce((sum, c) => sum + c.accuracy, 0) / activeClients.length
        : null;

  const selectedClient = clients.find((c) => c.id === selectedClientId) ?? clients[0];

  const getUsageTone = (val: number) => {
    if (val >= 90) return 'is-danger';
    if (val >= 80) return 'is-warn';
    return 'is-normal';
  };

  // Ngăn sự kiện chuột/cuộn bên trong HUD lọt xuống SimulationViewport (OrbitControls / Pan-Zoom)
  const stopViewportPropagation = (e: SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div className="sim-hud-overlay-anchor">
      <aside
        ref={panelRef}
        className={`sim-hud-panel ${isCollapsed ? 'is-collapsed' : ''} ${isResizing ? 'is-resizing' : ''}`}
        style={!isCollapsed && panelWidth !== null ? { width: `${panelWidth}px` } : undefined}
        aria-label="Bảng thông số hệ thống"
        onPointerDown={stopViewportPropagation}
        onMouseDown={stopViewportPropagation}
        onWheel={stopViewportPropagation}
      >
        {!isCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Kéo để thay đổi chiều rộng HUD"
            aria-valuemin={MIN_HUD_WIDTH}
            aria-valuemax={MAX_HUD_WIDTH}
            aria-valuenow={panelWidth !== null ? Math.round(panelWidth) : DEFAULT_HUD_WIDTH}
            tabIndex={0}
            className="sim-hud-resize-handle"
            title="Kéo trái/phải để đổi chiều rộng (nhấp đúp để đặt lại)"
            onPointerDown={handleResizePointerDown}
            onDoubleClick={handleResetWidth}
            onKeyDown={handleResizeKeyDown}
          />
        )}

        {/* Thanh điều khiển đầu HUD: Tiêu đề + Nút thu gọn/mở rộng */}
        <div className="sim-hud-topbar">
          <div className="sim-hud-topbar-title">
            <span className="sim-hud-live-dot" />
            <span>HUD Giám sát</span>
            <span className="sim-round-pill">Vòng #{roundCount}</span>
          </div>

          <button
            type="button"
            className="sim-hud-collapse-btn"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-expanded={!isCollapsed}
            title={isCollapsed ? 'Mở rộng bảng thông số' : 'Thu gọn để xem toàn cảnh 3D'}
          >
            {isCollapsed ? (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                <span>Mở HUD</span>
              </>
            ) : (
              <>
                <span>Thu gọn</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </>
            )}
          </button>
        </div>

        {/* 1. Khối KPI trên cùng (luôn hiện ở dạng gọn khi thu nhỏ, hoặc đầy đủ khi mở) */}
        <HudKpiCards
          avgLoss={avgLoss}
          activeNodeCount={activeClients.length}
          totalNodeCount={clients.length}
          avgAccuracy={avgAccuracy}
          compact={isCollapsed}
        />

        {/* Phần thân chi tiết: Ẩn khi thu gọn để giải phóng tầm nhìn 3D */}
        {!isCollapsed && (
          <div className="sim-hud-scroll-body">
            {/* 2. Khối Biểu đồ Chỉ số hệ thống (ưu tiên slot của Dev 9 nếu có) */}
            <div className="sim-hud-section sim-metrics-section">
              <div className="sim-section-heading-row">
                <h3 className="sim-section-title">Chỉ số hệ thống</h3>
                <span className="sim-round-pill">Vòng #{roundCount}</span>
              </div>

              {chartsSlot ?? (
                <>
                  <MetricChartCard title="TỶ LỆ MẤT MÁT • %" variant="amber" series={amberSeries} />
                  <MetricChartCard title="SAI SỐ HỘI TỤ • %" variant="teal" series={tealSeries} />
                </>
              )}
            </div>

            {/* 3. Thẻ Inspector chi tiết Node đang chọn */}
            {selectedClient && (
              <div className="sim-hud-section sim-inspector-section">
                <div className="sim-inspector-header">
                  <div className="sim-inspector-title-group">
                    <span className={`sim-topology-status-dot status-${selectedClient.status}`} />
                    <strong>{selectedClient.label}</strong>
                    <span className="sim-inspector-tag">
                      {selectedClient.status === 'isolated'
                        ? 'Đã cô lập'
                        : selectedClient.status === 'warning'
                          ? 'Tải cao'
                          : 'Ổn định'}
                    </span>
                  </div>

                  <button
                    type="button"
                    className={`sim-isolate-btn ${selectedClient.status === 'isolated' ? 'is-restore' : ''}`}
                    onClick={() => onToggleIsolateClient(selectedClient.id)}
                  >
                    {selectedClient.status === 'isolated' ? 'Kết nối lại' : 'Cô lập node'}
                  </button>
                </div>

                <div className="sim-inspector-grid">
                  <div className="sim-inspector-stat">
                    <span>Độ chính xác</span>
                    <strong>{selectedClient.accuracy.toFixed(1)}%</strong>
                  </div>
                  <div className="sim-inspector-stat">
                    <span>Loss cục bộ</span>
                    <strong>{selectedClient.loss.toFixed(2)}</strong>
                  </div>
                  <div
                    className="sim-inspector-stat"
                    title={
                      selectedClient.bandwidthMbps != null
                        ? `Độ trễ mạng · Băng thông: ${selectedClient.bandwidthMbps.toFixed(1)} Mbps`
                        : 'Độ trễ mạng'
                    }
                  >
                    <span>Độ trễ</span>
                    <strong>{selectedClient.latencyMs} ms</strong>
                  </div>
                  <div className="sim-inspector-stat">
                    <span>Dữ liệu mẫu</span>
                    <strong>{(selectedClient.samplesCount / 1000).toFixed(1)}k</strong>
                  </div>
                </div>
              </div>
            )}

            {/* 4. Khối Tài nguyên Thiết bị biên */}
            <div className="sim-hud-section sim-clients-section">
              <div className="sim-clients-header">
                <span className="sim-clients-title">Thiết bị biên ({clients.length})</span>
                <span className="sim-clients-subtitle">CPU / RAM</span>
              </div>

              <div className="sim-client-bars-list">
                {clients.map((client) => {
                  const isSelected = selectedClientId === client.id;
                  const isIsolated = client.status === 'isolated';

                  return (
                    <button
                      key={client.id}
                      type="button"
                      className={`sim-client-bar-card ${isSelected ? 'is-selected' : ''} ${
                        isIsolated ? 'is-isolated' : ''
                      }`}
                      onClick={() => onSelectClient(client.id)}
                    >
                      <span className="sim-client-bar-name">{client.label}</span>

                      <div className="sim-client-meters">
                        <div className="sim-meter-row">
                          <span className="sim-meter-label">CPU</span>
                          <div className="sim-meter-track">
                            <div
                              className={`sim-meter-fill ${getUsageTone(client.cpuUsage)}`}
                              style={{ width: `${Math.min(100, Math.max(5, client.cpuUsage))}%` }}
                            />
                          </div>
                          <span className="sim-meter-pct">{client.cpuUsage}%</span>
                        </div>

                        <div className="sim-meter-row">
                          <span className="sim-meter-label">RAM</span>
                          <div className="sim-meter-track">
                            <div
                              className={`sim-meter-fill is-ram ${getUsageTone(client.ramUsage)}`}
                              style={{ width: `${Math.min(100, Math.max(5, client.ramUsage))}%` }}
                            />
                          </div>
                          <span className="sim-meter-pct">{client.ramUsage}%</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}