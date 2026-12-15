import { SceneCanvas } from './components/scene/SceneCanvas';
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
  { status: 'training', label: 'Training' },
  { status: 'uploading', label: 'Uploading' },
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

function App() {
  return (
    <main className="viewport-shell">
      <SceneCanvas />

      <div className="overlay-panel overlay-header">
        <h1 className="overlay-title">SGOD FL Visualizer · GĐ2 3D Assets</h1>
        <p className="overlay-subtitle">
          1 Server (Data Center) · 6 Clients (IoT, Mobile, Edge, Car)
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
    </main>
  );
}

export default App;
