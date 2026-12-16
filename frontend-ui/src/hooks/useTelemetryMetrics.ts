import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  EdgeClientNode,
  SecurityIncident,
  TelemetryPoint,
} from '../types/simulation.types';

/** Chuẩn gói tin sự kiện theo schema.json (fl-event/v1) */
export interface FlEventV1 {
  schema: 'fl-event/v1';
  event: 'round_start' | 'client_step' | 'round_end';
  server_round: number;
  phase: 'train' | 'evaluate' | 'round';
  status: 'started' | 'training' | 'uploading' | 'evaluating' | 'online' | 'failed' | 'completed';
  node_id: number | null;
  metrics: Record<string, unknown>;
  timestamp: number;
}

export interface TelemetryHistoryPoint {
  round: number;
  roundLabel: string;
  globalLoss: number;
  globalAccuracy: number;
  convergenceError: number;
  avgCpu: number;
  avgRam: number;
  avgLatency: number;
  activeNodes: number;
  selectedNodeLoss: number | null;
  selectedNodeAcc: number | null;
  selectedNodeCpu: number | null;
  selectedNodeRam: number | null;
  incidents: SecurityIncident[];
}

interface UseTelemetryMetricsParams {
  clients: EdgeClientNode[];
  selectedClientId: string | null;
  roundCount: number;
  amberSeries: TelemetryPoint[];
  tealSeries: TelemetryPoint[];
  incidents: SecurityIncident[];
}

const MAX_HISTORY_POINTS = 16;

function readNumericMetric(metrics: Record<string, unknown>, keys: string[], fallback: number): number {
  for (const key of keys) {
    const val = metrics[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
  }
  return fallback;
}

function buildPointFromState(
  round: number,
  clients: EdgeClientNode[],
  selectedClientId: string | null,
  amberVal: number,
  tealVal: number,
  incidents: SecurityIncident[],
): TelemetryHistoryPoint {
  const activeClients = clients.filter((c) => c.status !== 'isolated');
  const pool = activeClients.length > 0 ? activeClients : clients;
  const count = Math.max(1, pool.length);

  const rawAvgLoss = pool.reduce((sum, c) => sum + c.loss, 0) / count;
  const rawAvgAcc = pool.reduce((sum, c) => sum + c.accuracy, 0) / count;
  const avgCpu = Math.round(pool.reduce((sum, c) => sum + c.cpuUsage, 0) / count);
  const avgRam = Math.round(pool.reduce((sum, c) => sum + c.ramUsage, 0) / count);
  const avgLatency = Math.round(pool.reduce((sum, c) => sum + c.latencyMs, 0) / count);

  const baselineError = 44.2;
  const errorDrift = (amberVal - baselineError) / 100;
  const globalLoss = Number(Math.max(0.03, Math.min(1.5, rawAvgLoss + errorDrift * 0.45)).toFixed(3));
  const globalAccuracy = Number(
    Math.max(10, Math.min(99.8, rawAvgAcc - Math.max(0, errorDrift * 22))).toFixed(1),
  );

  const selected = clients.find((c) => c.id === selectedClientId) ?? null;
  const roundIncidents = incidents.filter((inc) => inc.round === round);

  return {
    round,
    roundLabel: `R${round}`,
    globalLoss,
    globalAccuracy,
    convergenceError: Number(tealVal.toFixed(1)),
    avgCpu,
    avgRam,
    avgLatency,
    activeNodes: activeClients.length,
    selectedNodeLoss: selected ? Number(selected.loss.toFixed(3)) : null,
    selectedNodeAcc: selected ? Number(selected.accuracy.toFixed(1)) : null,
    selectedNodeCpu: selected ? selected.cpuUsage : null,
    selectedNodeRam: selected ? selected.ramUsage : null,
    incidents: roundIncidents,
  };
}

function buildInitialHistory(
  clients: EdgeClientNode[],
  selectedClientId: string | null,
  roundCount: number,
  amberSeries: TelemetryPoint[],
  tealSeries: TelemetryPoint[],
  incidents: SecurityIncident[],
): TelemetryHistoryPoint[] {
  const history: TelemetryHistoryPoint[] = [];

  for (let i = 0; i < amberSeries.length; i += 1) {
    const pt = amberSeries[i];
    const tealPt = tealSeries[i] ?? pt;
    const isLatest = pt.round === roundCount;

    if (isLatest) {
      history.push(
        buildPointFromState(pt.round, clients, selectedClientId, pt.value, tealPt.value, incidents),
      );
    } else {
      const progress = (pt.round - 1) / Math.max(1, roundCount - 1);
      const histLoss = Number((0.46 - progress * 0.21 + Math.sin(pt.round) * 0.012).toFixed(3));
      const histAcc = Number((78.5 + progress * 11.5 + Math.cos(pt.round) * 0.6).toFixed(1));
      const histCpu = Math.round(62 + Math.sin(pt.round * 0.9) * 11);
      const histRam = Math.round(74 + Math.cos(pt.round * 0.7) * 8);
      const histLatency = Math.round(22 + Math.sin(pt.round * 1.1) * 7);
      const selected = clients.find((c) => c.id === selectedClientId) ?? null;

      history.push({
        round: pt.round,
        roundLabel: `R${pt.round}`,
        globalLoss: histLoss,
        globalAccuracy: histAcc,
        convergenceError: Number(tealPt.value.toFixed(1)),
        avgCpu: histCpu,
        avgRam: histRam,
        avgLatency: histLatency,
        activeNodes: clients.filter((c) => c.status !== 'isolated').length,
        selectedNodeLoss: selected ? Number((histLoss * 0.96).toFixed(3)) : null,
        selectedNodeAcc: selected ? Number(Math.min(99, histAcc + 1.2).toFixed(1)) : null,
        selectedNodeCpu: selected ? Math.min(98, histCpu + 4) : null,
        selectedNodeRam: selected ? Math.min(98, histRam + 3) : null,
        incidents: incidents.filter((inc) => inc.round === pt.round),
      });
    }
  }

  return history;
}

export function useTelemetryMetrics({
  clients,
  selectedClientId,
  roundCount,
  amberSeries,
  tealSeries,
  incidents,
}: UseTelemetryMetricsParams) {
  const [history, setHistory] = useState<TelemetryHistoryPoint[]>(() =>
    buildInitialHistory(clients, selectedClientId, roundCount, amberSeries, tealSeries, incidents),
  );
  const prevRoundRef = useRef<number>(roundCount);

  useEffect(() => {
    const latestAmber = amberSeries[amberSeries.length - 1]?.value ?? 44.2;
    const latestTeal = tealSeries[tealSeries.length - 1]?.value ?? 45.8;
    const currentPoint = buildPointFromState(
      roundCount,
      clients,
      selectedClientId,
      latestAmber,
      latestTeal,
      incidents,
    );

    setHistory((prev) => {
      if (roundCount < prevRoundRef.current || (roundCount === 1 && amberSeries.length === 1)) {
        return [currentPoint];
      }

      const existingIdx = prev.findIndex((item) => item.round === roundCount);
      if (existingIdx !== -1) {
        const updated = [...prev];
        updated[existingIdx] = currentPoint;
        return updated;
      }

      return [...prev.slice(-(MAX_HISTORY_POINTS - 1)), currentPoint];
    });

    prevRoundRef.current = roundCount;
  }, [clients, selectedClientId, roundCount, amberSeries, tealSeries, incidents]);

  /** Bộ nhận sự kiện chuẩn fl-event/v1 từ WebSocket Middleware khi tích hợp Backend thật */
  const ingestFlEvent = useCallback((payload: FlEventV1) => {
    if (payload.schema !== 'fl-event/v1') return;
    if (payload.event !== 'round_end' && payload.event !== 'client_step') return;

    const round = payload.server_round;
    const m = payload.metrics ?? {};

    setHistory((prev) => {
      const fallback = prev[prev.length - 1];
      const rawAcc = readNumericMetric(m, ['accuracy', 'global_accuracy', 'val_accuracy'], fallback?.globalAccuracy ?? 85);
      const normalizedAcc = rawAcc <= 1 ? Number((rawAcc * 100).toFixed(1)) : Number(rawAcc.toFixed(1));
      const nextLoss = Number(readNumericMetric(m, ['loss', 'global_loss', 'train_loss'], fallback?.globalLoss ?? 0.25).toFixed(3));
      const nextCpu = Math.round(readNumericMetric(m, ['cpu', 'cpu_usage', 'avg_cpu'], fallback?.avgCpu ?? 60));
      const nextRam = Math.round(readNumericMetric(m, ['ram', 'ram_usage', 'avg_ram'], fallback?.avgRam ?? 72));
      const nextLat = Math.round(readNumericMetric(m, ['latency_ms', 'latency', 'avg_latency'], fallback?.avgLatency ?? 20));

      const nextPoint: TelemetryHistoryPoint = {
        round,
        roundLabel: `R${round}`,
        globalLoss: nextLoss,
        globalAccuracy: normalizedAcc,
        convergenceError: fallback?.convergenceError ?? 45,
        avgCpu: nextCpu,
        avgRam: nextRam,
        avgLatency: nextLat,
        activeNodes: fallback?.activeNodes ?? 8,
        selectedNodeLoss: payload.node_id !== null ? nextLoss : (fallback?.selectedNodeLoss ?? nextLoss),
        selectedNodeAcc: payload.node_id !== null ? normalizedAcc : (fallback?.selectedNodeAcc ?? normalizedAcc),
        selectedNodeCpu: payload.node_id !== null ? nextCpu : (fallback?.selectedNodeCpu ?? nextCpu),
        selectedNodeRam: payload.node_id !== null ? nextRam : (fallback?.selectedNodeRam ?? nextRam),
        incidents: fallback?.incidents ?? [],
      };

      const existingIdx = prev.findIndex((item) => item.round === round);
      if (existingIdx !== -1) {
        const updated = [...prev];
        updated[existingIdx] = nextPoint;
        return updated;
      }
      return [...prev.slice(-(MAX_HISTORY_POINTS - 1)), nextPoint];
    });
  }, []);

  const latestPoint = history[history.length - 1] ?? null;

  return {
    telemetryHistory: history,
    latestPoint,
    ingestFlEvent,
  };
}
