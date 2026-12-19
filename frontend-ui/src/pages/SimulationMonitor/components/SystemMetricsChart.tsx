import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TelemetryHistoryPoint } from '../../../hooks/useTelemetryMetrics';

interface SystemMetricsChartProps {
  data: TelemetryHistoryPoint[];
  selectedClientLabel?: string;
}

interface TooltipEntry {
  payload?: TelemetryHistoryPoint;
}

interface SystemTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  mode: 'compute' | 'network';
  scope: 'global' | 'node';
  selectedClientLabel?: string;
}

function formatMetric(value: number | null | undefined, digits: number, suffix = ''): string {
  return value != null ? `${value.toFixed(digits)}${suffix}` : '--';
}

function SystemTooltip({
  active,
  payload,
  mode,
  scope,
  selectedClientLabel,
}: SystemTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }

  const pt = payload[0].payload;
  const cpuVal = scope === 'node' ? pt.selectedNodeCpu : pt.avgCpu;
  const ramVal = scope === 'node' ? pt.selectedNodeRam : pt.avgRam;
  const latVal = scope === 'node' ? pt.selectedNodeLatency : pt.avgLatency;
  const bwVal = scope === 'node' ? pt.selectedNodeBandwidth : pt.avgBandwidth;

  return (
    <div className="dev9-tooltip">
      <div className="dev9-tooltip-header">
        <strong>Vòng #{pt.round}</strong>
        <span>
          {scope === 'node' && selectedClientLabel
            ? selectedClientLabel
            : pt.totalNodes != null
              ? `${pt.activeNodes}/${pt.totalNodes} node`
              : `${pt.activeNodes} node online`}
        </span>
      </div>

      {mode === 'compute' ? (
        <>
          <div className="dev9-tooltip-row">
            <span className="dev9-dot" style={{ backgroundColor: '#38bdf8' }} />
            <span>{scope === 'node' ? 'CPU node:' : 'CPU trung bình:'}</span>
            <strong>{formatMetric(cpuVal, 0, '%')}</strong>
          </div>
          <div className="dev9-tooltip-row">
            <span className="dev9-dot" style={{ backgroundColor: '#818cf8' }} />
            <span>{scope === 'node' ? 'RAM node:' : 'RAM trung bình:'}</span>
            <strong>{formatMetric(ramVal, 0, '%')}</strong>
          </div>
        </>
      ) : (
        <>
          <div className="dev9-tooltip-row">
            <span className="dev9-dot" style={{ backgroundColor: '#f59e0b' }} />
            <span>{scope === 'node' ? 'Độ trễ node:' : 'Độ trễ Uplink TB:'}</span>
            <strong>{formatMetric(latVal, 0, ' ms')}</strong>
          </div>
          {bwVal != null && (
            <div className="dev9-tooltip-row">
              <span className="dev9-dot" style={{ backgroundColor: '#34d399' }} />
              <span>{scope === 'node' ? 'Băng thông node:' : 'Băng thông TB:'}</span>
              <strong>{formatMetric(bwVal, 1, ' Mbps')}</strong>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function SystemMetricsChart({ data, selectedClientLabel }: SystemMetricsChartProps) {
  const [mode, setMode] = useState<'compute' | 'network'>('compute');
  const [scope, setScope] = useState<'global' | 'node'>('global');
  const effectiveScope = scope === 'node' && selectedClientLabel ? 'node' : 'global';

  const latest = data.length > 0 ? data[data.length - 1] : null;
  const cpuKey = effectiveScope === 'node' ? 'selectedNodeCpu' : 'avgCpu';
  const ramKey = effectiveScope === 'node' ? 'selectedNodeRam' : 'avgRam';
  const latKey = effectiveScope === 'node' ? 'selectedNodeLatency' : 'avgLatency';
  const bwKey = effectiveScope === 'node' ? 'selectedNodeBandwidth' : 'avgBandwidth';

  const cpuVal = effectiveScope === 'node' ? latest?.selectedNodeCpu : latest?.avgCpu;
  const ramVal = effectiveScope === 'node' ? latest?.selectedNodeRam : latest?.avgRam;
  const latVal = effectiveScope === 'node' ? latest?.selectedNodeLatency : latest?.avgLatency;
  const bwVal = effectiveScope === 'node' ? latest?.selectedNodeBandwidth : latest?.avgBandwidth;
  const hasBandwidth = data.some((d) =>
    effectiveScope === 'node' ? d.selectedNodeBandwidth != null : d.avgBandwidth != null,
  );
  const hasNodeData =
    effectiveScope === 'global' ||
    (mode === 'compute'
      ? data.some((d) => d.selectedNodeCpu != null || d.selectedNodeRam != null)
      : data.some((d) => d.selectedNodeLatency != null || d.selectedNodeBandwidth != null));

  return (
    <div className="sim-metric-card">
      <div className="sim-metric-header">
        <div className="sim-metric-title-wrap">
          <span className="sim-metric-dot is-amber" />
          <span className="sim-metric-name">
            {mode === 'compute' ? 'TÀI NGUYÊN • CPU & RAM' : 'MẠNG • LATENCY & BW'}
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
            Mạng
          </button>
        </div>
      </div>

      {selectedClientLabel && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
          <div className="dev9-chart-tabs">
            <button
              type="button"
              className={`dev9-chart-tab ${effectiveScope === 'global' ? 'is-active' : ''}`}
              onClick={() => setScope('global')}
            >
              Toàn cục
            </button>
            <button
              type="button"
              className={`dev9-chart-tab ${effectiveScope === 'node' ? 'is-active' : ''}`}
              onClick={() => setScope('node')}
            >
              {selectedClientLabel}
            </button>
          </div>
        </div>
      )}

      {mode === 'compute' ? (
        <div className="dev9-kpi-inline">
          <div>
            <span className="dev9-mini-label">{effectiveScope === 'node' ? 'CPU NODE' : 'CPU TB'}</span>
            <div className="dev9-mini-val-row">
              <strong className="sim-metric-big-num" style={{ color: '#38bdf8' }}>
                {formatMetric(cpuVal, 0, '%')}
              </strong>
            </div>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span className="dev9-mini-label">{effectiveScope === 'node' ? 'RAM NODE' : 'RAM TB'}</span>
            <div className="dev9-mini-val-row" style={{ justifyContent: 'flex-end' }}>
              <strong className="sim-metric-big-num" style={{ color: '#818cf8' }}>
                {formatMetric(ramVal, 0, '%')}
              </strong>
            </div>
          </div>
        </div>
      ) : (
        <div className="dev9-kpi-inline">
          <div>
            <span className="dev9-mini-label">
              {effectiveScope === 'node' ? 'ĐỘ TRỄ NODE' : 'ĐỘ TRỄ TB'}
            </span>
            <div className="dev9-mini-val-row">
              <strong className="sim-metric-big-num" style={{ color: '#f59e0b' }}>
                {formatMetric(latVal, 0, ' ms')}
              </strong>
            </div>
          </div>

          {hasBandwidth || effectiveScope === 'node' ? (
            <div style={{ textAlign: 'right' }}>
              <span className="dev9-mini-label">
                {effectiveScope === 'node' ? 'BĂNG THÔNG' : 'BW TB'}
              </span>
              <div className="dev9-mini-val-row" style={{ justifyContent: 'flex-end' }}>
                <strong className="sim-metric-big-num" style={{ color: '#34d399' }}>
                  {formatMetric(bwVal, 1, ' Mbps')}
                </strong>
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'right' }}>
              <span className="dev9-mini-label">NODE ONLINE</span>
              <div className="dev9-mini-val-row" style={{ justifyContent: 'flex-end' }}>
                <strong className="sim-metric-big-num" style={{ color: '#34d399' }}>
                  {latest ? latest.activeNodes : '--'}
                </strong>
              </div>
            </div>
          )}
        </div>
      )}

      <div style={{ width: '100%', height: 132, minWidth: 0 }}>
        {data.length === 0 ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 11,
              color: '#64748b',
            }}
          >
            Chờ dữ liệu tài nguyên hệ thống...
          </div>
        ) : !hasNodeData ? (
          <div
            style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 11,
              color: '#64748b',
              textAlign: 'center',
              padding: '0 12px',
            }}
          >
            Chưa có dữ liệu {mode === 'compute' ? 'CPU/RAM' : 'mạng'} hợp lệ cho {selectedClientLabel}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {mode === 'compute' ? (
              <AreaChart data={data} margin={{ top: 6, right: 4, left: -20, bottom: 0 }}>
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
                <Tooltip
                  content={
                    <SystemTooltip
                      mode="compute"
                      scope={effectiveScope}
                      selectedClientLabel={selectedClientLabel}
                    />
                  }
                />

                <ReferenceLine
                  y={85}
                  stroke="#f59e0b"
                  strokeDasharray="3 3"
                  strokeOpacity={0.55}
                />

                <Area
                  type="monotone"
                  dataKey={ramKey}
                  stroke="#818cf8"
                  strokeWidth={1.8}
                  fill="url(#dev9RamGrad)"
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey={cpuKey}
                  stroke="#38bdf8"
                  strokeWidth={2}
                  fill="url(#dev9CpuGrad)"
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </AreaChart>
            ) : (
              <ComposedChart data={data} margin={{ top: 6, right: 4, left: -20, bottom: 0 }}>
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
                  yAxisId="lat"
                  domain={[0, 'auto']}
                  tick={{ fill: '#64748b', fontSize: 9.5 }}
                  axisLine={false}
                  tickLine={false}
                />
                {hasBandwidth && (
                  <YAxis
                    yAxisId="bw"
                    orientation="right"
                    domain={[0, 'auto']}
                    width={32}
                    tick={{ fill: '#34d399', fontSize: 9 }}
                    axisLine={false}
                    tickLine={false}
                  />
                )}
                <Tooltip
                  content={
                    <SystemTooltip
                      mode="network"
                      scope={effectiveScope}
                      selectedClientLabel={selectedClientLabel}
                    />
                  }
                />

                <Area
                  yAxisId="lat"
                  type="monotone"
                  dataKey={latKey}
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fill="url(#dev9LatGrad)"
                  connectNulls={false}
                  isAnimationActive={false}
                />

                {hasBandwidth && (
                  <Line
                    yAxisId="bw"
                    type="monotone"
                    dataKey={bwKey}
                    stroke="#34d399"
                    strokeWidth={1.8}
                    dot={false}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                )}
              </ComposedChart>
            )}
          </ResponsiveContainer>
        )}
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
          <>
            <span>
              <i style={{ backgroundColor: '#f59e0b' }} /> Độ trễ (ms)
            </span>
            {hasBandwidth && (
              <span>
                <i style={{ backgroundColor: '#34d399' }} /> Băng thông (Mbps)
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}