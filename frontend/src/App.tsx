import { useMemo, useState } from 'react';
import { SceneCanvas } from './components/scene/SceneCanvas';
import type { VfxDemoMode } from './components/scene/SceneContent';
import {
  SERVER_COLOR,
  STATUS_COLORS,
  type ClientStatus,
} from './components/scene/sceneConstants';
import { NODE_COUNT_PRESETS, generateMockClients } from './data/mockNodes';
import {
  LAYOUT_OPTIONS,
  computeLayoutQualityMetrics,
  computeTopologyLayout,
} from './layouts';
import type { LayoutType } from './types/layout';

interface LegendItem {
  label: string;
  color: string;
}

const CLIENT_LEGEND: { status: ClientStatus; label: string }[] = [
  { status: 'training', label: 'Training (↓ Broadcast)' },
  { status: 'uploading', label: 'Uploading (↑ Weights)' },
  { status: 'evaluating', label: 'Evaluating' },
  { status: 'online', label: 'Online' },
  { status: 'failed', label: 'Failed' },
  { status: 'offline', label: 'Offline' },
];

const LEGEND_ITEMS: LegendItem[] = [
  { label: 'Data Center', color: SERVER_COLOR },
  ...CLIENT_LEGEND.map(({ status, label }) => ({
    label,
    color: STATUS_COLORS[status],
  })),
];

const DEMO_MODES: { id: VfxDemoMode; label: string }[] = [
  { id: 'mixed', label: 'Hỗn hợp' },
  { id: 'auto', label: 'Auto Round' },
  { id: 'broadcast', label: 'Broadcast ↓' },
  { id: 'upload', label: 'Upload ↑' },
];

const SPEED_OPTIONS = [1, 2, 4] as const;

function App() {
  const [demoMode, setDemoMode] = useState<VfxDemoMode>('mixed');
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [layoutType, setLayoutType] = useState<LayoutType>('circular');
  const [nodeCount, setNodeCount] = useState<number>(6);
  const [cameraFitKey, setCameraFitKey] = useState<number>(0);

  const clients = useMemo(() => generateMockClients(nodeCount), [nodeCount]);

  const layout = useMemo(
    () => computeTopologyLayout(clients, layoutType),
    [clients, layoutType],
  );

  const quality = useMemo(() => computeLayoutQualityMetrics(layout), [layout]);

  const activeLayoutMeta =
    LAYOUT_OPTIONS.find((item) => item.id === layoutType) ?? LAYOUT_OPTIONS[0];

  const handleSelectNodeCount = (nextCount: number) => {
    setNodeCount(nextCount);
    setCameraFitKey((prev) => prev + 1);
  };

  return (
    <main className="viewport-shell">
      <SceneCanvas
        clients={clients}
        layout={layout}
        layoutType={layoutType}
        demoMode={demoMode}
        isPlaying={isPlaying}
        speed={speed}
        cameraFitKey={cameraFitKey}
      />

      <div className="overlay-panel overlay-header">
        <h1 className="overlay-title">
          SGOD FL Visualizer · 3D Topology &amp; VFX
        </h1>
        <p className="overlay-subtitle">
          1 Server · {nodeCount} Clients · {activeLayoutMeta.label} · Bezier Tube
          &amp; Particle Trail
        </p>
      </div>

      <aside
        className="overlay-panel overlay-layout-panel"
        aria-label="Điều khiển thuật toán bố trí 3D"
      >
        <div className="layout-section">
          <div className="layout-header-row">
            <span className="layout-label">Topology Layout (GĐ2)</span>
            <button
              type="button"
              className="demo-btn layout-reset-btn"
              onClick={() => setCameraFitKey((prev) => prev + 1)}
            >
              Căn camera
            </button>
          </div>

          <div
            className="layout-btn-group"
            role="group"
            aria-label="Chọn thuật toán bố trí"
          >
            {LAYOUT_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`demo-btn layout-btn ${
                  layoutType === option.id ? 'is-active' : ''
                }`}
                onClick={() => setLayoutType(option.id)}
              >
                {option.shortLabel}
              </button>
            ))}
          </div>
          <p className="layout-description">{activeLayoutMeta.description}</p>
        </div>

        <div className="layout-section">
          <span className="layout-label">Quy mô kiểm thử (Clients)</span>
          <div
            className="layout-btn-group"
            role="group"
            aria-label="Chọn số lượng client"
          >
            {NODE_COUNT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`demo-btn layout-btn ${
                  nodeCount === preset ? 'is-active' : ''
                }`}
                onClick={() => handleSelectNodeCount(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        <div className="layout-stats-grid">
          <div className="layout-stat">
            <span className="layout-stat-label">Tính toán</span>
            <strong className="layout-stat-value">
              {layout.computeTimeMs.toFixed(2)} ms
            </strong>
          </div>
          <div className="layout-stat">
            <span className="layout-stat-label">Bán kính</span>
            <strong className="layout-stat-value">{quality.maxRadius} u</strong>
          </div>
          <div className="layout-stat">
            <span className="layout-stat-label">KC tối thiểu</span>
            <strong className="layout-stat-value">
              {quality.minPairDistance} u
            </strong>
          </div>
          <div className="layout-stat">
            <span className="layout-stat-label">Chồng lấn</span>
            <strong
              className={`layout-stat-value ${
                quality.overlapCount === 0 ? 'is-ok' : 'is-warn'
              }`}
            >
              {quality.overlapCount}
            </strong>
          </div>
        </div>
      </aside>

      <div className="overlay-panel overlay-legend">
        <div className="legend-row">
          {LEGEND_ITEMS.map((item) => (
            <span key={item.label} className="legend-item">
              <span
                className="legend-dot"
                style={{ backgroundColor: item.color }}
              />
              {item.label}
            </span>
          ))}
        </div>
        <div className="controls-hint">
          Chuột trái: Xoay · Cuộn: Zoom · Chuột phải: Di chuyển (Pan)
        </div>
      </div>

      <div className="overlay-panel overlay-controls">
        <div className="controls-group">
          {DEMO_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              className={`demo-btn ${demoMode === mode.id ? 'is-active' : ''}`}
              onClick={() => setDemoMode(mode.id)}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="controls-divider" />

        <div className="controls-group">
          <button
            type="button"
            className={`demo-btn ${isPlaying ? 'is-active' : ''}`}
            onClick={() => setIsPlaying((prev) => !prev)}
          >
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          {SPEED_OPTIONS.map((item) => (
            <button
              key={item}
              type="button"
              className={`demo-btn ${speed === item ? 'is-active' : ''}`}
              onClick={() => setSpeed(item)}
            >
              {item}x
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}

export default App;
