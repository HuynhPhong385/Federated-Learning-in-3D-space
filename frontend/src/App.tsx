import { useState } from 'react';
import { SceneCanvas } from './components/scene/SceneCanvas';
import type { VfxDemoMode } from './components/scene/SceneContent';
import {
  SERVER_COLOR,
  STATUS_COLORS,
  type ClientStatus,
} from './components/scene/sceneConstants';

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

  return (
    <main className="viewport-shell">
      <SceneCanvas demoMode={demoMode} isPlaying={isPlaying} speed={speed} />

      <div className="overlay-panel overlay-header">
        <h1 className="overlay-title">SGOD FL Visualizer · GĐ3 VFX</h1>
        <p className="overlay-subtitle">
          Bezier Tube Glow &amp; Instanced Particle Trail (Weight Transfer)
        </p>
      </div>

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
