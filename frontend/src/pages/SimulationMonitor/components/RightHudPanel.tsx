import { useState } from 'react';
import type { EdgeClientNode, TelemetryPoint } from '../../../types/simulation.types';

interface RightHudPanelProps {
  clients: EdgeClientNode[];
  selectedClientId: string | null;
  onSelectClient: (clientId: string) => void;
  onToggleIsolateClient: (clientId: string) => void;
  amberSeries: TelemetryPoint[];
  tealSeries: TelemetryPoint[];
  roundCount: number;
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

      {/* Giá trị số hiện tại + Delta */}
      <div className="sim-metric-readout">
        <strong className="sim-metric-big-num">
          {activePoint ? `${activePoint.value.toFixed(1)}%` : '--'}
        </strong>
        <span className={`sim-metric-delta ${delta <= 0 ? 'is-good' : 'is-bad'}`}>
          {delta > 0 ? `+${delta.toFixed(1)}%` : `${delta.toFixed(1)}%`}
        </span>
      </div>

      {/* Biểu đồ có trục Y & điểm tương tác */}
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

          {/* Đường lưới ngang chuẩn */}
          <line x1="0" y1="1" x2={width} y2="1" stroke="#243047" strokeDasharray="3 3" />
          <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="#243047" strokeDasharray="3 3" />
          <line x1="0" y1={height - 1} x2={width} y2={height - 1} stroke="#2D3B55" />

          {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
          {linePath && (
            <path d={linePath} fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
          )}

          {/* Vạch gióng & điểm tròn khi hover */}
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

          {/* Vùng bắt sự kiện hover theo cột */}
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
}: RightHudPanelProps) {
  const activeClients = clients.filter((c) => c.status !== 'isolated');
  const avgAccuracy =
    activeClients.length > 0
      ? activeClients.reduce((sum, c) => sum + c.accuracy, 0) / activeClients.length
      : 0;

  const selectedClient = clients.find((c) => c.id === selectedClientId) ?? clients[0];

  const getUsageTone = (val: number) => {
    if (val >= 90) return 'is-danger';
    if (val >= 80) return 'is-warn';
    return 'is-normal';
  };

  return (
    <aside className="sim-hud-panel" aria-label="Bảng thông số hệ thống">
      {/* 1. Khối KPI trên cùng với icon thực tế */}
      <div className="sim-hud-kpis">
        <div className="sim-kpi-item">
          <div className="sim-kpi-badge is-pink">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
            </svg>
          </div>
          <div className="sim-kpi-meta">
            <span className="sim-kpi-label">THAM SỐ</span>
            <strong className="sim-kpi-value">1.2M</strong>
          </div>
        </div>

        <div className="sim-kpi-item">
          <div className="sim-kpi-badge is-blue">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="4" y="4" width="16" height="16" rx="2" />
              <rect x="9" y="9" width="6" height="6" />
            </svg>
          </div>
          <div className="sim-kpi-meta">
            <span className="sim-kpi-label">NODE HOẠT ĐỘNG</span>
            <strong className="sim-kpi-value">
              {activeClients.length}/{clients.length}
            </strong>
          </div>
        </div>

        <div className="sim-kpi-item">
          <div className="sim-kpi-badge is-amber">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="12" cy="12" r="9" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <div className="sim-kpi-meta">
            <span className="sim-kpi-label">CHÍNH XÁC</span>
            <strong className="sim-kpi-value">{avgAccuracy.toFixed(1)}%</strong>
          </div>
        </div>
      </div>

      {/* 2. Khối Biểu đồ Chỉ số hệ thống */}
      <div className="sim-hud-section sim-metrics-section">
        <div className="sim-section-heading-row">
          <h3 className="sim-section-title">Chỉ số hệ thống</h3>
          <span className="sim-round-pill">Vòng #{roundCount}</span>
        </div>

        <MetricChartCard title="TỶ LỆ MẤT MÁT • %" variant="amber" series={amberSeries} />
        <MetricChartCard title="SAI SỐ HỘI TỤ • %" variant="teal" series={tealSeries} />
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
            <div className="sim-inspector-stat">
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

      {/* 4. Khối Tài nguyên Thiết bị biên (Đủ 8 node + Hiện % + Màu cảnh báo) */}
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
    </aside>
  );
}