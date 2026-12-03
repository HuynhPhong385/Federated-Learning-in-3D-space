import type { EdgeClientNode, TelemetryPoint } from '../../../types/simulation.types';

interface RightHudPanelProps {
  clients: EdgeClientNode[];
  selectedClientId: string | null;
  onSelectClient: (clientId: string) => void;
  amberSeries: TelemetryPoint[];
  tealSeries: TelemetryPoint[];
  roundCount: number;
}

function buildAreaChartPaths(points: TelemetryPoint[], width: number, height: number) {
  if (points.length === 0) {
    return { linePath: '', areaPath: '' };
  }

  const maxVal = 100;
  const minVal = 0;
  const stepX = points.length > 1 ? width / (points.length - 1) : width;

  const coords = points.map((pt, idx) => {
    const x = idx * stepX;
    const clamped = Math.max(minVal, Math.min(maxVal, pt.value));
    const y = height - (clamped / maxVal) * height;
    return { x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;

  return { linePath, areaPath };
}

export function RightHudPanel({
  clients,
  selectedClientId,
  onSelectClient,
  amberSeries,
  tealSeries,
  roundCount,
}: RightHudPanelProps) {
  const amberChart = buildAreaChartPaths(amberSeries, 260, 72);
  const tealChart = buildAreaChartPaths(tealSeries, 260, 72);
  const visibleClients = clients.slice(0, 7);

  return (
    <aside className="sim-hud-panel" aria-label="Bảng thông số hệ thống">
      {/* Khối KPI trên cùng */}
      <div className="sim-hud-kpis">
        <div className="sim-kpi-item">
          <div className="sim-kpi-badge is-pink">
            <span>0</span>
          </div>
          <div className="sim-kpi-meta">
            <span className="sim-kpi-label">KẾT NỐI</span>
            <strong className="sim-kpi-value">1.2M</strong>
          </div>
        </div>

        <div className="sim-kpi-item">
          <div className="sim-kpi-badge is-blue">
            <span>1</span>
          </div>
          <div className="sim-kpi-meta">
            <span className="sim-kpi-label">THIẾT BỊ</span>
            <strong className="sim-kpi-value">184k</strong>
          </div>
        </div>

        <div className="sim-kpi-item">
          <div className="sim-kpi-badge is-amber">
            <span>2</span>
          </div>
          <div className="sim-kpi-meta">
            <span className="sim-kpi-label">CHÍNH XÁC</span>
            <strong className="sim-kpi-value">92.4%</strong>
          </div>
        </div>
      </div>

      {/* Khối Chỉ số hệ thống */}
      <div className="sim-hud-section sim-metrics-section">
        <div className="sim-section-heading-row">
          <h3 className="sim-section-title">Chỉ số hệ thống</h3>
          <span className="sim-round-pill">Vòng #{roundCount}</span>
        </div>

        {/* Biểu đồ Amber */}
        <div className="sim-metric-card">
          <div className="sim-metric-header">
            <div className="sim-metric-title-wrap">
              <span className="sim-metric-dot is-amber" />
              <span className="sim-metric-name">TỶ LỆ MẤT MÁT • %</span>
            </div>
            <span className="sim-live-tag is-amber">TRỰC TIẾP</span>
          </div>

          <div className="sim-metric-chart-wrap">
            <svg viewBox="0 0 260 92" className="sim-metric-svg" preserveAspectRatio="none">
              <defs>
                <linearGradient id="amber-area-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <rect x="0" y="0" width="248" height="14" rx="2" fill="#1F293B" fillOpacity="0.55" />
              <rect x="0" y="20" width="260" height="58" rx="2" fill="#1E2738" fillOpacity="0.4" />
              <g transform="translate(0, 14)">
                <path d={amberChart.areaPath} fill="url(#amber-area-grad)" />
                <path
                  d={amberChart.linePath}
                  fill="none"
                  stroke="#FBBF24"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </g>
              <line x1="0" y1="90" x2="260" y2="90" stroke="#2D3748" strokeWidth="1" />
            </svg>
          </div>
        </div>

        {/* Biểu đồ Teal */}
        <div className="sim-metric-card">
          <div className="sim-metric-header">
            <div className="sim-metric-title-wrap">
              <span className="sim-metric-dot is-teal" />
              <span className="sim-metric-name">SAI SỐ HỘI TỤ • %</span>
            </div>
            <span className="sim-live-tag is-teal">TRỰC TIẾP</span>
          </div>

          <div className="sim-metric-chart-wrap">
            <svg viewBox="0 0 260 92" className="sim-metric-svg" preserveAspectRatio="none">
              <defs>
                <linearGradient id="teal-area-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.18" />
                </linearGradient>
              </defs>
              <rect x="0" y="0" width="248" height="14" rx="2" fill="#1F293B" fillOpacity="0.55" />
              <rect x="0" y="20" width="260" height="58" rx="2" fill="#1E2738" fillOpacity="0.4" />
              <g transform="translate(0, 14)">
                <path d={tealChart.areaPath} fill="url(#teal-area-grad)" />
                <path
                  d={tealChart.linePath}
                  fill="none"
                  stroke="#2DD4BF"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </g>
              <line x1="0" y1="90" x2="260" y2="90" stroke="#2D3748" strokeWidth="1" />
            </svg>
          </div>
        </div>
      </div>

      {/* Khối Thiết bị biên / CPU / RAM */}
      <div className="sim-hud-section sim-clients-section">
        <div className="sim-clients-header">
          <span className="sim-clients-title">Thiết bị biên</span>
          <span className="sim-clients-subtitle">CPU / RAM</span>
        </div>

        <div className="sim-client-bars-list">
          {visibleClients.map((client) => {
            const isSelected = selectedClientId === client.id;
            return (
              <button
                key={client.id}
                type="button"
                className={`sim-client-bar-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => onSelectClient(client.id)}
              >
                <span className="sim-client-bar-name">{client.label}</span>

                <div className="sim-client-meters">
                  <div className="sim-meter-row">
                    <span className="sim-meter-label">CPU</span>
                    <div className="sim-meter-track">
                      <div
                        className="sim-meter-fill is-cpu"
                        style={{ width: `${Math.min(100, Math.max(5, client.cpuUsage))}%` }}
                      />
                    </div>
                  </div>

                  <div className="sim-meter-row">
                    <span className="sim-meter-label">RAM</span>
                    <div className="sim-meter-track is-gam-track">
                      <div
                        className="sim-meter-fill is-gam"
                        style={{ width: `${Math.min(100, Math.max(5, client.gamUsage))}%` }}
                      />
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
