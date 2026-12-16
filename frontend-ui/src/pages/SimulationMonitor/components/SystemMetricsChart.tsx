import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TelemetryHistoryPoint } from '../../../hooks/useTelemetryMetrics';

interface SystemMetricsChartProps {
  data: TelemetryHistoryPoint[];
}

interface TooltipEntry {
  payload?: TelemetryHistoryPoint;
}

interface SystemTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  mode: 'compute' | 'network';
}

function SystemTooltip({ active, payload, mode }: SystemTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }

  const pt = payload[0].payload;

  return (
    <div className="dev9-tooltip">
      <div className="dev9-tooltip-header">
        <strong>Vòng #{pt.round}</strong>
        <span>{pt.activeNodes} node hoạt động</span>
      </div>

      {mode === 'compute' ? (
        <>
          <div className="dev9-tooltip-row">
            <span className="dev9-dot" style={{ backgroundColor: '#38bdf8' }} />
            <span>CPU trung bình:</span>
            <strong>{pt.avgCpu}%</strong>
          </div>
          <div className="dev9-tooltip-row">
            <span className="dev9-dot" style={{ backgroundColor: '#818cf8' }} />
            <span>RAM trung bình:</span>
            <strong>{pt.avgRam}%</strong>
          </div>
        </>
      ) : (
        <div className="dev9-tooltip-row">
          <span className="dev9-dot" style={{ backgroundColor: '#f59e0b' }} />
          <span>Độ trễ Uplink TB:</span>
          <strong>{pt.avgLatency} ms</strong>
        </div>
      )}
    </div>
  );
}

export function SystemMetricsChart({ data }: SystemMetricsChartProps) {
  const [mode, setMode] = useState<'compute' | 'network'>('compute');
  const latest = data[data.length - 1];

  return (
    <div className="sim-metric-card">
      <div className="sim-metric-header">
        <div className="sim-metric-title-wrap">
          <span className="sim-metric-dot is-amber" />
          <span className="sim-metric-name">
            {mode === 'compute' ? 'TÀI NGUYÊN • CPU & RAM' : 'MẠNG • ĐỘ TRỄ UPLINK'}
          </span>
        </div>

        <div className="dev9-chart-tabs">
          <button
            type="button"
            className={`dev9-chart-tab ${mode === 'compute' ? 'is-active' : ''}`}
            onClick={() => setMode('compute')}
          >
            CPU/RAM
          </button>
          <button
            type="button"
            className={`dev9-chart-tab ${mode === 'network' ? 'is-active' : ''}`}
            onClick={() => setMode('network')}
          >
            Latency
          </button>
        </div>
      </div>

      {mode === 'compute' ? (
        <div className="dev9-kpi-inline">
          <div>
            <span className="dev9-mini-label">CPU TB</span>
            <div className="dev9-mini-val-row">
              <strong className="sim-metric-big-num" style={{ color: '#38bdf8' }}>
                {latest?.avgCpu ?? 0}%
              </strong>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span className="dev9-mini-label">RAM TB</span>
            <div className="dev9-mini-val-row" style={{ justifyContent: 'flex-end' }}>
              <strong className="sim-metric-big-num" style={{ color: '#818cf8' }}>
                {latest?.avgRam ?? 0}%
              </strong>
            </div>
          </div>
        </div>
      ) : (
        <div className="dev9-kpi-inline">
          <div>
            <span className="dev9-mini-label">ĐỘ TRỄ TRUNG BÌNH</span>
            <div className="dev9-mini-val-row">
              <strong className="sim-metric-big-num" style={{ color: '#f59e0b' }}>
                {latest?.avgLatency ?? 0} ms
              </strong>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span className="dev9-mini-label">NODE ONLINE</span>
            <div className="dev9-mini-val-row" style={{ justifyContent: 'flex-end' }}>
              <strong className="sim-metric-big-num" style={{ color: '#34d399' }}>
                {latest?.activeNodes ?? 0}
              </strong>
            </div>
          </div>
        </div>
      )}

      <div style={{ width: '100%', height: 132, minWidth: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          {mode === 'compute' ? (
            <AreaChart data={data} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="dev9CpuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="dev9RamGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#818cf8" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#818cf8" stopOpacity={0.02} />
                </linearGradient>
              </defs>

              <CartesianGrid stroke="#243047" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="roundLabel"
                tick={{ fill: '#64748b', fontSize: 9.5 }}
                axisLine={{ stroke: '#2d3b55' }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: '#64748b', fontSize: 9.5 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<SystemTooltip mode="compute" />} />

              <ReferenceLine
                y={85}
                stroke="#f59e0b"
                strokeDasharray="3 3"
                strokeOpacity={0.55}
              />

              <Area
                type="monotone"
                dataKey="avgRam"
                stroke="#818cf8"
                strokeWidth={1.8}
                fill="url(#dev9RamGrad)"
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="avgCpu"
                stroke="#38bdf8"
                strokeWidth={2}
                fill="url(#dev9CpuGrad)"
                isAnimationActive={false}
              />
            </AreaChart>
          ) : (
            <AreaChart data={data} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="dev9LatGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.36} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                </linearGradient>
              </defs>

              <CartesianGrid stroke="#243047" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="roundLabel"
                tick={{ fill: '#64748b', fontSize: 9.5 }}
                axisLine={{ stroke: '#2d3b55' }}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={[0, 'auto']}
                tick={{ fill: '#64748b', fontSize: 9.5 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<SystemTooltip mode="network" />} />

              <Area
                type="monotone"
                dataKey="avgLatency"
                stroke="#f59e0b"
                strokeWidth={2}
                fill="url(#dev9LatGrad)"
                isAnimationActive={false}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>

      <div className="dev9-legend-row">
        {mode === 'compute' ? (
          <>
            <span>
              <i style={{ backgroundColor: '#38bdf8' }} /> CPU (%)
            </span>
            <span>
              <i style={{ backgroundColor: '#818cf8' }} /> RAM (%)
            </span>
            <span>
              <i style={{ backgroundColor: '#f59e0b' }} /> Ngưỡng 85%
            </span>
          </>
        ) : (
          <span>
            <i style={{ backgroundColor: '#f59e0b' }} /> Độ trễ mạng trung bình (ms)
          </span>
        )}
      </div>
    </div>
  );
}
