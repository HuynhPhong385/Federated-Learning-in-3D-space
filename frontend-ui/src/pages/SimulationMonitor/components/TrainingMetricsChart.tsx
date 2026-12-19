import { useState } from 'react';
import {
  Area,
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

interface TrainingMetricsChartProps {
  data: TelemetryHistoryPoint[];
  selectedClientLabel?: string;
}

interface TooltipEntry {
  payload?: TelemetryHistoryPoint;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  scope: 'global' | 'node';
  selectedClientLabel?: string;
}

function formatMetric(value: number | null | undefined, digits: number, suffix = ''): string {
  return value != null ? `${value.toFixed(digits)}${suffix}` : '--';
}

function TrainingTooltip({ active, payload, scope, selectedClientLabel }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }

  const pt = payload[0].payload;
  const accVal = scope === 'node' ? pt.selectedNodeAcc : pt.globalAccuracy;
  const lossVal = scope === 'node' ? pt.selectedNodeLoss : pt.globalLoss;

  return (
    <div className="dev9-tooltip">
      <div className="dev9-tooltip-header">
        <strong>Vòng #{pt.round}</strong>
        <span>{scope === 'node' && selectedClientLabel ? selectedClientLabel : 'Toàn mạng FL'}</span>
      </div>
      <div className="dev9-tooltip-row">
        <span className="dev9-dot" style={{ backgroundColor: '#2dd4bf' }} />
        <span>Độ chính xác:</span>
        <strong>{formatMetric(accVal, 1, '%')}</strong>
      </div>
      <div className="dev9-tooltip-row">
        <span className="dev9-dot" style={{ backgroundColor: '#fbbf24' }} />
        <span>Hàm mất mát (Loss):</span>
        <strong>{formatMetric(lossVal, 3)}</strong>
      </div>
      {scope === 'global' && pt.convergenceError != null && (
        <div className="dev9-tooltip-row">
          <span className="dev9-dot" style={{ backgroundColor: '#38bdf8' }} />
          <span>Sai số hội tụ:</span>
          <strong>{pt.convergenceError.toFixed(1)}%</strong>
        </div>
      )}
      {pt.incidents.length > 0 && (
        <div className="dev9-tooltip-alert">
          ⚠ {pt.incidents.length} sự cố ({pt.incidents[0].clientLabel})
        </div>
      )}
    </div>
  );
}

export function TrainingMetricsChart({ data, selectedClientLabel }: TrainingMetricsChartProps) {
  const [scope, setScope] = useState<'global' | 'node'>('global');
  const effectiveScope = scope === 'node' && selectedClientLabel ? 'node' : 'global';

  const latest = data.length > 0 ? data[data.length - 1] : null;
  const prev = data.length > 1 ? data[data.length - 2] : null;

  const currentAcc =
    effectiveScope === 'node'
      ? (latest?.selectedNodeAcc ?? null)
      : (latest?.globalAccuracy ?? null);
  const prevAcc =
    effectiveScope === 'node'
      ? (prev?.selectedNodeAcc ?? null)
      : (prev?.globalAccuracy ?? null);
  const accDelta = currentAcc != null && prevAcc != null ? currentAcc - prevAcc : null;

  const currentLoss =
    effectiveScope === 'node'
      ? (latest?.selectedNodeLoss ?? null)
      : (latest?.globalLoss ?? null);

  const incidentRounds = data.filter((d) => d.incidents.length > 0);
  const accKey = effectiveScope === 'node' ? 'selectedNodeAcc' : 'globalAccuracy';
  const lossKey = effectiveScope === 'node' ? 'selectedNodeLoss' : 'globalLoss';
  const hasConvergenceError =
    effectiveScope === 'global' && data.some((d) => d.convergenceError != null);
  const hasNodeTrainingData =
    effectiveScope === 'global' ||
    data.some((d) => d.selectedNodeAcc != null || d.selectedNodeLoss != null);

  return (
    <div className="sim-metric-card">
      <div className="sim-metric-header">
        <div className="sim-metric-title-wrap">
          <span className="sim-metric-dot is-teal" />
          <span className="sim-metric-name">HUẤN LUYỆN • ACC & LOSS</span>
        </div>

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
            disabled={!selectedClientLabel}
            title={selectedClientLabel ? `Xem riêng ${selectedClientLabel}` : 'Chọn 1 node để xem'}
          >
            {selectedClientLabel ?? 'Node'}
          </button>
        </div>
      </div>

      <div className="dev9-kpi-inline">
        <div>
          <span className="dev9-mini-label">ACCURACY</span>
          <div className="dev9-mini-val-row">
            <strong className="sim-metric-big-num" style={{ color: '#2dd4bf' }}>
              {formatMetric(currentAcc, 1, '%')}
            </strong>
            {accDelta != null && (
              <span className={`sim-metric-delta ${accDelta >= 0 ? 'is-good' : 'is-bad'}`}>
                {accDelta >= 0 ? `+${accDelta.toFixed(1)}%` : `${accDelta.toFixed(1)}%`}
              </span>
            )}
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <span className="dev9-mini-label">LOSS</span>
          <div className="dev9-mini-val-row" style={{ justifyContent: 'flex-end' }}>
            <strong className="sim-metric-big-num" style={{ color: '#fbbf24' }}>
              {formatMetric(currentLoss, 3)}
            </strong>
          </div>
        </div>
      </div>

      <div style={{ width: '100%', height: 148, minWidth: 0 }}>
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
            Chờ dữ liệu huấn luyện...
          </div>
        ) : !hasNodeTrainingData ? (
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
            Chưa có dữ liệu hợp lệ cho {selectedClientLabel}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 6, right: 4, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="dev9AccGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2dd4bf" stopOpacity={0.36} />
                  <stop offset="95%" stopColor="#2dd4bf" stopOpacity={0.02} />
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
                yAxisId="acc"
                domain={[0, 100]}
                tick={{ fill: '#64748b', fontSize: 9.5 }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                yAxisId="loss"
                orientation="right"
                domain={[0, 'auto']}
                width={32}
                tick={{ fill: '#fbbf24', fontSize: 9 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => (Number.isFinite(v) ? v.toFixed(1) : '')}
              />

              <Tooltip
                content={
                  <TrainingTooltip
                    scope={effectiveScope}
                    selectedClientLabel={selectedClientLabel}
                  />
                }
              />

              {incidentRounds.map((pt) => (
                <ReferenceLine
                  key={pt.round}
                  yAxisId="acc"
                  x={pt.roundLabel}
                  stroke="#f43f5e"
                  strokeDasharray="3 3"
                  strokeOpacity={0.7}
                />
              ))}

              <Area
                yAxisId="acc"
                type="monotone"
                dataKey={accKey}
                stroke="#2dd4bf"
                strokeWidth={2}
                fill="url(#dev9AccGrad)"
                connectNulls={false}
                isAnimationActive={false}
              />

              {hasConvergenceError && (
                <Line
                  yAxisId="acc"
                  type="monotone"
                  dataKey="convergenceError"
                  stroke="#38bdf8"
                  strokeWidth={1.6}
                  strokeDasharray="4 3"
                  dot={false}
                  activeDot={{ r: 3.5, fill: '#0f172a', stroke: '#38bdf8', strokeWidth: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              )}

              <Line
                yAxisId="loss"
                type="monotone"
                dataKey={lossKey}
                stroke="#fbbf24"
                strokeWidth={2}
                dot={{ r: 2, fill: '#fbbf24', strokeWidth: 0 }}
                activeDot={{ r: 4, fill: '#0f172a', stroke: '#fbbf24', strokeWidth: 2 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="dev9-legend-row">
        <span>
          <i style={{ backgroundColor: '#2dd4bf' }} /> Accuracy (%)
        </span>
        <span>
          <i style={{ backgroundColor: '#fbbf24' }} /> Loss
        </span>
        {hasConvergenceError && (
          <span>
            <i style={{ backgroundColor: '#38bdf8' }} /> Sai số hội tụ (%)
          </span>
        )}
        <span>
          <i style={{ backgroundColor: '#f43f5e' }} /> Mốc sự cố
        </span>
      </div>
    </div>
  );
}