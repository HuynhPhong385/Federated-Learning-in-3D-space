import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  EdgeClientNode,
  NodeColorVariant,
  SecurityIncident,
  TelemetryPoint,
} from '../types/simulation.types';

export type TelemetryMode = 'mock' | 'live';

/** Chuẩn gói tin sự kiện theo schema.json (fl-event/v1) */
export interface FlEventV1 {
  schema: 'fl-event/v1';
  event: 'round_start' | 'client_step' | 'round_end';
  server_round: number;
  phase: 'train' | 'evaluate' | 'round';
  status:
    | 'started'
    | 'training'
    | 'uploading'
    | 'evaluating'
    | 'online'
    | 'failed'
    | 'completed';
  node_id: number | null;
  metrics: Record<string, unknown>;
  timestamp: number;
}

export interface TelemetryHistoryPoint {
  round: number;
  roundLabel: string;
  globalLoss: number | null;
  globalAccuracy: number | null;
  convergenceError: number | null;
  modelParams: number | null;
  avgCpu: number | null;
  avgRam: number | null;
  avgLatency: number | null;
  avgBandwidth: number | null;
  activeNodes: number;
  totalNodes: number | null;
  selectedNodeLoss: number | null;
  selectedNodeAcc: number | null;
  selectedNodeCpu: number | null;
  selectedNodeRam: number | null;
  selectedNodeLatency: number | null;
  selectedNodeBandwidth: number | null;
  incidents: SecurityIncident[];
}

interface UseTelemetryMetricsParams {
  mode: TelemetryMode;
  clients: EdgeClientNode[];
  selectedClientId: string | null;
  roundCount: number;
  amberSeries: TelemetryPoint[];
  tealSeries: TelemetryPoint[];
  incidents: SecurityIncident[];
}

interface NodeRoundSnapshot {
  nodeId: number;
  failed: boolean;
  error: string | null;
  loss: number | null;
  accuracy: number | null;
  cpu: number | null;
  ram: number | null;
  latency: number | null;
  bandwidth: number | null;
  samplesCount: number | null;
}

interface RoundEndSummary {
  globalLoss: number | null;
  globalAccuracy: number | null;
  convergenceError: number | null;
  modelParams: number | null;
  avgCpu: number | null;
  avgRam: number | null;
  avgLatency: number | null;
  avgBandwidth: number | null;
  trainOk: number | null;
  trainFailed: number | null;
  evaluateOk: number | null;
  evaluateFailed: number | null;
  totalNodes: number | null;
}

interface MutableRoundBucket {
  round: number;
  completed: boolean;
  totalNodesHint: number | null;
  modelParams: number | null;
  lastTimestamp: number;
  nodes: Map<number, NodeRoundSnapshot>;
  activeNodesSet: Set<number>;
  failedNodesSet: Set<number>;
  roundEnd: RoundEndSummary | null;
  incidents: Map<string, SecurityIncident>;
}

interface RoundBucketSnapshot {
  round: number;
  totalNodesHint: number | null;
  modelParams: number | null;
  nodes: NodeRoundSnapshot[];
  activeCount: number;
  roundEnd: RoundEndSummary | null;
  incidents: SecurityIncident[];
}

interface LiveTelemetryState {
  buckets: RoundBucketSnapshot[];
  latestNodes: NodeRoundSnapshot[];
  latestRound: number | null;
  latestModelParams: number | null;
}

interface MockRoundRecord {
  round: number;
  clients: EdgeClientNode[];
  amberVal: number;
  tealVal: number;
  incidents: SecurityIncident[];
}

const MAX_HISTORY_POINTS = 16;
const MAX_STORED_ROUNDS = 32;
const FLUSH_INTERVAL_MS = 160;
const MAX_LIVE_INCIDENTS = 80;

const EMPTY_LIVE_STATE: LiveTelemetryState = {
  buckets: [],
  latestNodes: [],
  latestRound: null,
  latestModelParams: null,
};

function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function hashClientSeed(clientId: string): number {
  let hash = 0;
  for (let i = 0; i < clientId.length; i += 1) {
    hash = (hash * 31 + clientId.charCodeAt(i)) % 997;
  }
  return hash;
}

function readOptionalNumber(
  metrics: Record<string, unknown>,
  keys: string[],
): number | null {
  for (const key of keys) {
    const val = metrics[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
  }
  return null;
}

function readModelParams(metrics: Record<string, unknown>): number | null {
  const raw = readOptionalNumber(metrics, [
    'model_params',
    'num_params',
    'total_params',
    'model_parameters',
    'parameters',
  ]);
  return raw !== null && raw > 0 ? Math.round(raw) : null;
}

export function formatModelParams(count: number | null | undefined): string {
  if (count == null || !Number.isFinite(count) || count <= 0) return '--';
  if (count >= 1e9) {
    return `${(count / 1e9).toFixed(count >= 1e10 ? 0 : 1).replace(/\.0$/, '')}B`;
  }
  if (count >= 1e6) {
    return `${(count / 1e6).toFixed(count >= 1e7 ? 0 : 1).replace(/\.0$/, '')}M`;
  }
  if (count >= 1e3) {
    return `${(count / 1e3).toFixed(count >= 1e4 ? 0 : 1).replace(/\.0$/, '')}K`;
  }
  return String(Math.round(count));
}

function normalizeAccuracy(raw: number | null): number | null {
  if (raw === null) return null;
  const pct = raw >= 0 && raw <= 1 ? raw * 100 : raw;
  return roundTo(Math.max(0, Math.min(100, pct)), 1);
}

function averageNullable(values: Array<number | null>, digits: number): number | null {
  let sum = 0;
  let count = 0;
  for (const v of values) {
    if (v !== null && Number.isFinite(v)) {
      sum += v;
      count += 1;
    }
  }
  return count > 0 ? roundTo(sum / count, digits) : null;
}

function readClientBandwidth(client: EdgeClientNode | null): number | null {
  if (!client) return null;
  return typeof client.bandwidthMbps === 'number' && Number.isFinite(client.bandwidthMbps)
    ? client.bandwidthMbps
    : null;
}

export function parseNodeId(clientId: string | null): number | null {
  if (!clientId) return null;
  if (clientId.startsWith('node-')) {
    const num = Number(clientId.slice(5));
    return Number.isInteger(num) && num >= 0 ? num : null;
  }
  if (clientId.startsWith('client-')) {
    const num = Number(clientId.slice(7));
    return Number.isInteger(num) && num >= 1 ? num - 1 : null;
  }
  if (/^\d+$/.test(clientId)) {
    const num = Number(clientId);
    return Number.isInteger(num) && num >= 0 ? num : null;
  }
  return null;
}

function createEmptyNodeSnapshot(nodeId: number): NodeRoundSnapshot {
  return {
    nodeId,
    failed: false,
    error: null,
    loss: null,
    accuracy: null,
    cpu: null,
    ram: null,
    latency: null,
    bandwidth: null,
    samplesCount: null,
  };
}

function computeGridPosition(index: number, total: number): { gridX: number; gridY: number } {
  if (total <= 1) return { gridX: 0, gridY: -2.8 };
  if (total <= 10) {
    const angle = (index / total) * Math.PI * 2 - Math.PI / 2;
    return {
      gridX: roundTo(Math.cos(angle) * 2.8, 2),
      gridY: roundTo(Math.sin(angle) * 2.8, 2),
    };
  }
  const cols = Math.ceil(Math.sqrt(total));
  const rows = Math.ceil(total / cols);
  const col = index % cols;
  const row = Math.floor(index / cols);
  const spanX = cols > 1 ? 6.4 : 0;
  const spanY = rows > 1 ? 6.4 : 0;
  return {
    gridX: roundTo(cols > 1 ? (col / (cols - 1) - 0.5) * spanX : 0, 2),
    gridY: roundTo(rows > 1 ? (row / (rows - 1) - 0.5) * spanY : 0, 2),
  };
}

function buildLiveClients(
  latestNodes: NodeRoundSnapshot[],
  latestRound: number | null,
): EdgeClientNode[] {
  const sorted = [...latestNodes].sort((a, b) => a.nodeId - b.nodeId);
  const total = sorted.length;

  return sorted.map((node, idx) => {
    const cpuVal = node.cpu !== null ? Math.round(node.cpu) : 0;
    const ramVal = node.ram !== null ? Math.round(node.ram) : 0;
    const isWarn = !node.failed && (cpuVal >= 85 || ramVal >= 90);
    const status = node.failed ? 'isolated' : isWarn ? 'warning' : 'online';
    const color: NodeColorVariant = node.failed
      ? 'rose'
      : isWarn
        ? 'amber'
        : node.nodeId % 3 === 1
          ? 'teal'
          : 'blue';
    const { gridX, gridY } = computeGridPosition(idx, total);

    return {
      id: `node-${node.nodeId}`,
      label: `Node_${node.nodeId}`,
      nodeLabel: `NODE_${node.nodeId}`,
      status,
      color,
      gridX,
      gridY,
      cpuUsage: cpuVal,
      ramUsage: ramVal,
      localEpoch: latestRound ?? 0,
      loss: node.loss !== null ? roundTo(node.loss, 3) : 0,
      accuracy: node.accuracy !== null ? roundTo(node.accuracy, 1) : 0,
      latencyMs: node.latency !== null ? Math.round(node.latency) : 0,
      bandwidthMbps: node.bandwidth !== null ? roundTo(node.bandwidth, 1) : undefined,
      samplesCount: node.samplesCount ?? 0,
    };
  });
}

function shouldResetLiveRun(
  buckets: Map<number, MutableRoundBucket>,
  payload: FlEventV1,
): boolean {
  if (buckets.size === 0 || payload.server_round !== 1) return false;

  let maxRound = 0;
  let maxTimestamp = 0;
  for (const bucket of buckets.values()) {
    if (bucket.round > maxRound) maxRound = bucket.round;
    if (bucket.lastTimestamp > maxTimestamp) maxTimestamp = bucket.lastTimestamp;
  }

  const round1 = buckets.get(1);
  if (payload.event === 'round_start') {
    return maxRound > 1 || round1?.completed === true;
  }
  if (maxRound >= 2) {
    if (!round1) return payload.timestamp > maxTimestamp;
    return round1.completed && payload.timestamp > round1.lastTimestamp + 1;
  }
  return false;
}

function buildPointFromMockState(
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
  const avgBandwidth = averageNullable(pool.map(readClientBandwidth), 1);

  const baselineError = 44.2;
  const errorDrift = (amberVal - baselineError) / 100;
  const globalLoss = roundTo(Math.max(0.03, Math.min(1.5, rawAvgLoss + errorDrift * 0.45)), 3);
  const globalAccuracy = roundTo(
    Math.max(10, Math.min(99.8, rawAvgAcc - Math.max(0, errorDrift * 22))),
    1,
  );

  const selected = clients.find((c) => c.id === selectedClientId) ?? null;
  const selectedBw = readClientBandwidth(selected);

  return {
    round,
    roundLabel: `R${round}`,
    globalLoss,
    globalAccuracy,
    convergenceError: roundTo(tealVal, 1),
    modelParams: null,
    avgCpu,
    avgRam,
    avgLatency,
    avgBandwidth,
    activeNodes: activeClients.length,
    totalNodes: clients.length,
    selectedNodeLoss: selected ? roundTo(selected.loss, 3) : null,
    selectedNodeAcc: selected ? roundTo(selected.accuracy, 1) : null,
    selectedNodeCpu: selected ? selected.cpuUsage : null,
    selectedNodeRam: selected ? selected.ramUsage : null,
    selectedNodeLatency: selected ? selected.latencyMs : null,
    selectedNodeBandwidth: selectedBw !== null ? roundTo(selectedBw, 1) : null,
    incidents: incidents.filter((inc) => inc.round === round),
  };
}

function buildInitialMockHistory(
  seedClients: EdgeClientNode[],
  seedRound: number,
  selectedClientId: string | null,
  amberSeries: TelemetryPoint[],
  tealSeries: TelemetryPoint[],
  incidents: SecurityIncident[],
): TelemetryHistoryPoint[] {
  const history: TelemetryHistoryPoint[] = [];
  const activePool = seedClients.filter((c) => c.status !== 'isolated');
  const pool = activePool.length > 0 ? activePool : seedClients;
  const count = Math.max(1, pool.length);

  const seedAvgLoss = pool.reduce((sum, c) => sum + c.loss, 0) / count;
  const seedAvgAcc = pool.reduce((sum, c) => sum + c.accuracy, 0) / count;
  const seedAvgCpu = pool.reduce((sum, c) => sum + c.cpuUsage, 0) / count;
  const seedAvgRam = pool.reduce((sum, c) => sum + c.ramUsage, 0) / count;
  const seedAvgLatency = pool.reduce((sum, c) => sum + c.latencyMs, 0) / count;
  const seedAvgBw = averageNullable(pool.map(readClientBandwidth), 1);

  const selected = seedClients.find((c) => c.id === selectedClientId) ?? null;
  const selectedBw = readClientBandwidth(selected);
  const nodeSeed = selected ? hashClientSeed(selected.id) : 0;

  const lossOffset = selected ? selected.loss - seedAvgLoss : 0;
  const accOffset = selected ? selected.accuracy - seedAvgAcc : 0;
  const cpuOffset = selected ? selected.cpuUsage - seedAvgCpu : 0;
  const ramOffset = selected ? selected.ramUsage - seedAvgRam : 0;
  const latOffset = selected ? selected.latencyMs - seedAvgLatency : 0;

  for (let i = 0; i < amberSeries.length; i += 1) {
    const pt = amberSeries[i];
    const tealPt = tealSeries[i] ?? pt;

    if (pt.round === seedRound) {
      history.push(
        buildPointFromMockState(
          pt.round,
          seedClients,
          selectedClientId,
          pt.value,
          tealPt.value,
          incidents,
        ),
      );
    } else {
      const progress = Math.max(
        0,
        Math.min(1, (pt.round - 1) / Math.max(1, seedRound - 1)),
      );
      const damp = 1 - progress;
      const nodeWave = Math.sin(pt.round * 1.15 + nodeSeed * 0.17) * damp;
      const nodeWaveCos = Math.cos(pt.round * 0.85 + nodeSeed * 0.23) * damp;

      const histLoss = roundTo(0.46 - progress * 0.21 + Math.sin(pt.round) * 0.012, 3);
      const histAcc = roundTo(78.5 + progress * 11.5 + Math.cos(pt.round) * 0.6, 1);
      const histCpu = Math.round(62 + Math.sin(pt.round * 0.9) * 11);
      const histRam = Math.round(74 + Math.cos(pt.round * 0.7) * 8);
      const histLatency = Math.round(22 + Math.sin(pt.round * 1.1) * 7);
      const histBw =
        seedAvgBw !== null
          ? roundTo(
              Math.max(0.1, seedAvgBw + Math.sin(pt.round * 0.8) * Math.min(8, seedAvgBw * 0.08) * damp),
              1,
            )
          : null;

      history.push({
        round: pt.round,
        roundLabel: `R${pt.round}`,
        globalLoss: histLoss,
        globalAccuracy: histAcc,
        convergenceError: roundTo(tealPt.value, 1),
        modelParams: null,
        avgCpu: histCpu,
        avgRam: histRam,
        avgLatency: histLatency,
        avgBandwidth: histBw,
        activeNodes: activePool.length,
        totalNodes: seedClients.length,
        selectedNodeLoss: selected
          ? roundTo(Math.max(0.02, histLoss + lossOffset + nodeWave * 0.025), 3)
          : null,
        selectedNodeAcc: selected
          ? roundTo(Math.max(0, Math.min(100, histAcc + accOffset - nodeWave * 1.4)), 1)
          : null,
        selectedNodeCpu: selected
          ? Math.max(5, Math.min(100, Math.round(histCpu + cpuOffset + nodeWave * 5)))
          : null,
        selectedNodeRam: selected
          ? Math.max(10, Math.min(100, Math.round(histRam + ramOffset + nodeWaveCos * 4)))
          : null,
        selectedNodeLatency: selected
          ? Math.max(1, Math.round(histLatency + latOffset + nodeWaveCos * 3))
          : null,
        selectedNodeBandwidth:
          selected && selectedBw !== null
            ? roundTo(Math.max(0.1, selectedBw + nodeWave * Math.min(6, selectedBw * 0.08)), 1)
            : null,
        incidents: incidents.filter((inc) => inc.round === pt.round),
      });
    }
  }

  return history;
}

export function useTelemetryMetrics({
  mode,
  clients,
  selectedClientId,
  roundCount,
  amberSeries,
  tealSeries,
  incidents,
}: UseTelemetryMetricsParams) {
  /* ==================== MOCK MODE ==================== */
  const latestAmber = amberSeries[amberSeries.length - 1]?.value ?? 44.2;
  const latestTeal = tealSeries[tealSeries.length - 1]?.value ?? 45.8;

  const [mockState, setMockState] = useState<{
    records: MockRoundRecord[];
    lastRound: number;
    lastClients: EdgeClientNode[];
    lastAmber: number;
    lastTeal: number;
    lastIncidents: SecurityIncident[];
  }>(() => ({
    records: [
      {
        round: roundCount,
        clients,
        amberVal: latestAmber,
        tealVal: latestTeal,
        incidents,
      },
    ],
    lastRound: roundCount,
    lastClients: clients,
    lastAmber: latestAmber,
    lastTeal: latestTeal,
    lastIncidents: incidents,
  }));

  if (
    mode === 'mock' &&
    (roundCount !== mockState.lastRound ||
      clients !== mockState.lastClients ||
      !Object.is(latestAmber, mockState.lastAmber) ||
      !Object.is(latestTeal, mockState.lastTeal) ||
      incidents !== mockState.lastIncidents)
  ) {
    const shouldClear =
      roundCount < mockState.lastRound || (roundCount === 1 && amberSeries.length === 1);
    const nextMap = new Map<number, MockRoundRecord>();
    if (!shouldClear) {
      for (const rec of mockState.records) {
        nextMap.set(rec.round, rec);
      }
    }
    nextMap.set(roundCount, {
      round: roundCount,
      clients,
      amberVal: latestAmber,
      tealVal: latestTeal,
      incidents,
    });
    const nextRecords = Array.from(nextMap.values())
      .sort((a, b) => a.round - b.round)
      .slice(-MAX_STORED_ROUNDS);

    setMockState({
      records: nextRecords,
      lastRound: roundCount,
      lastClients: clients,
      lastAmber: latestAmber,
      lastTeal: latestTeal,
      lastIncidents: incidents,
    });
  }

  const mockHistory = useMemo<TelemetryHistoryPoint[]>(() => {
    if (mode !== 'mock') return [];

    const seedRecord = mockState.records[0];
    const seedClients = seedRecord?.clients ?? clients;
    const seedRound = seedRecord?.round ?? roundCount;

    const baseHistory = buildInitialMockHistory(
      seedClients,
      seedRound,
      selectedClientId,
      amberSeries,
      tealSeries,
      incidents,
    );
    const byRound = new Map<number, TelemetryHistoryPoint>(
      baseHistory.map((pt) => [pt.round, pt]),
    );

    for (const rec of mockState.records) {
      byRound.set(
        rec.round,
        buildPointFromMockState(
          rec.round,
          rec.clients,
          selectedClientId,
          rec.amberVal,
          rec.tealVal,
          rec.incidents,
        ),
      );
    }

    return Array.from(byRound.values())
      .sort((a, b) => a.round - b.round)
      .slice(-MAX_HISTORY_POINTS);
  }, [mode, mockState.records, clients, selectedClientId, roundCount, amberSeries, tealSeries, incidents]);

  /* ==================== LIVE WEBSOCKET MODE ==================== */
  const [liveState, setLiveState] = useState<LiveTelemetryState>(EMPTY_LIVE_STATE);
  const roundBucketsRef = useRef(new Map<number, MutableRoundBucket>());
  const latestNodeStatesRef = useRef(new Map<number, NodeRoundSnapshot>());
  const latestRoundRef = useRef<number | null>(null);
  const latestModelParamsRef = useRef<number | null>(null);
  const flushTimerRef = useRef<number | null>(null);

  const commitLiveState = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }

    const bucketsSnapshot: RoundBucketSnapshot[] = Array.from(roundBucketsRef.current.values())
      .sort((a, b) => a.round - b.round)
      .map((b) => ({
        round: b.round,
        totalNodesHint: b.totalNodesHint,
        modelParams: b.modelParams,
        nodes: Array.from(b.nodes.values()).map((n) => ({ ...n })),
        activeCount: b.activeNodesSet.size,
        roundEnd: b.roundEnd ? { ...b.roundEnd } : null,
        incidents: Array.from(b.incidents.values()),
      }));

    const latestNodesSnapshot = Array.from(latestNodeStatesRef.current.values()).map((n) => ({
      ...n,
    }));

    setLiveState({
      buckets: bucketsSnapshot,
      latestNodes: latestNodesSnapshot,
      latestRound: latestRoundRef.current,
      latestModelParams: latestModelParamsRef.current,
    });
  }, []);

  const scheduleLiveCommit = useCallback(
    (immediate: boolean) => {
      if (immediate) {
        commitLiveState();
        return;
      }
      if (flushTimerRef.current === null) {
        flushTimerRef.current = window.setTimeout(() => {
          commitLiveState();
        }, FLUSH_INTERVAL_MS);
      }
    },
    [commitLiveState],
  );

  useEffect(() => {
    return () => {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
  }, []);

  const resetLiveTelemetry = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    roundBucketsRef.current.clear();
    latestNodeStatesRef.current.clear();
    latestRoundRef.current = null;
    latestModelParamsRef.current = null;
    setLiveState(EMPTY_LIVE_STATE);
  }, []);

  const ingestFlEvent = useCallback(
    (payload: FlEventV1) => {
      if (payload.schema !== 'fl-event/v1') return;

      const buckets = roundBucketsRef.current;

      if (shouldResetLiveRun(buckets, payload)) {
        buckets.clear();
        latestNodeStatesRef.current.clear();
        latestRoundRef.current = null;
        latestModelParamsRef.current = null;
      }

      const round = payload.server_round;
      const m = payload.metrics ?? {};

      let bucket = buckets.get(round);
      if (!bucket) {
        bucket = {
          round,
          completed: false,
          totalNodesHint: null,
          modelParams: null,
          lastTimestamp: payload.timestamp,
          nodes: new Map(),
          activeNodesSet: new Set(),
          failedNodesSet: new Set(),
          roundEnd: null,
          incidents: new Map(),
        };
        buckets.set(round, bucket);
      }

      bucket.lastTimestamp = Math.max(bucket.lastTimestamp, payload.timestamp);
      if (latestRoundRef.current === null || round > latestRoundRef.current) {
        latestRoundRef.current = round;
      }

      if (payload.event === 'round_start') {
        const total = readOptionalNumber(m, ['total_nodes']);
        if (total !== null) {
          bucket.totalNodesHint = Math.max(0, Math.round(total));
        }
        const paramsCount = readModelParams(m);
        if (paramsCount !== null) {
          bucket.modelParams = paramsCount;
          if (round >= (latestRoundRef.current ?? round)) {
            latestModelParamsRef.current = paramsCount;
          }
        }
      } else if (payload.event === 'client_step' && payload.node_id !== null) {
        const nodeId = payload.node_id;

        if (payload.status === 'failed') {
          const errorText =
            typeof m.error === 'string' && m.error.trim().length > 0
              ? m.error.trim()
              : 'client_failed';

          // Bỏ qua mọi số liệu của event failed để không làm méo trung bình / KPI node
          const failedSnap: NodeRoundSnapshot = {
            ...createEmptyNodeSnapshot(nodeId),
            failed: true,
            error: errorText,
          };
          bucket.nodes.set(nodeId, failedSnap);
          bucket.activeNodesSet.delete(nodeId);
          bucket.failedNodesSet.add(nodeId);

          // Chỉ ghi nhận sự cố của chính vòng này (không copy từ vòng trước)
          const incKey = `${round}-${nodeId}`;
          if (!bucket.incidents.has(incKey)) {
            bucket.incidents.set(incKey, {
              id: `inc-live-r${round}-node-${nodeId}`,
              clientId: `node-${nodeId}`,
              clientLabel: `Node_${nodeId}`,
              type: 'node-dropout',
              severity: 'high',
              status: 'active',
              round,
              description: `Node_${nodeId} lỗi (${payload.phase}): ${errorText}`,
            });
          }

          if (round >= (latestRoundRef.current ?? round)) {
            latestNodeStatesRef.current.set(nodeId, failedSnap);
          }
        } else {
          const prevSnap = bucket.nodes.get(nodeId) ?? createEmptyNodeSnapshot(nodeId);
          const loss = readOptionalNumber(m, ['loss', 'train_loss', 'evaluate_loss']);
          const accuracy = normalizeAccuracy(
            readOptionalNumber(m, ['accuracy', 'val_accuracy', 'evaluate_accuracy']),
          );
          const cpu = readOptionalNumber(m, ['cpu_percent', 'cpu', 'cpu_usage', 'avg_cpu']);
          const ram = readOptionalNumber(m, ['ram_percent', 'ram', 'ram_usage', 'avg_ram']);
          const latency = readOptionalNumber(m, [
            'network_latency_ms',
            'latency_ms',
            'latency',
            'avg_latency',
          ]);
          const bandwidth = readOptionalNumber(m, [
            'bandwidth_mbps',
            'bandwidth',
            'avg_bandwidth',
          ]);
          const samplesCount = readOptionalNumber(m, [
            'num-examples',
            'num_examples',
            'samples_count',
          ]);
          const paramsCount = readModelParams(m);
          if (paramsCount !== null) {
            bucket.modelParams = paramsCount;
            if (round >= (latestRoundRef.current ?? round)) {
              latestModelParamsRef.current = paramsCount;
            }
          }

          const nextSnap: NodeRoundSnapshot = {
            nodeId,
            failed: false,
            error: null,
            loss: loss !== null ? loss : prevSnap.failed ? null : prevSnap.loss,
            accuracy: accuracy !== null ? accuracy : prevSnap.failed ? null : prevSnap.accuracy,
            cpu: cpu !== null ? cpu : prevSnap.failed ? null : prevSnap.cpu,
            ram: ram !== null ? ram : prevSnap.failed ? null : prevSnap.ram,
            latency: latency !== null ? latency : prevSnap.failed ? null : prevSnap.latency,
            bandwidth: bandwidth !== null ? bandwidth : prevSnap.failed ? null : prevSnap.bandwidth,
            samplesCount:
              samplesCount !== null
                ? Math.round(samplesCount)
                : prevSnap.failed
                  ? null
                  : prevSnap.samplesCount,
          };

          bucket.nodes.set(nodeId, nextSnap);
          bucket.failedNodesSet.delete(nodeId);
          bucket.activeNodesSet.add(nodeId);

          if (round >= (latestRoundRef.current ?? round)) {
            latestNodeStatesRef.current.set(nodeId, nextSnap);
          }
        }
      } else if (payload.event === 'round_end') {
        bucket.completed = true;

        const rawLoss = readOptionalNumber(m, [
          'evaluate_loss',
          'train_loss',
          'loss',
          'global_loss',
          'train_train_loss',
        ]);
        const rawAcc = readOptionalNumber(m, [
          'evaluate_accuracy',
          'evaluate_val_accuracy',
          'accuracy',
          'global_accuracy',
          'val_accuracy',
        ]);
        const convergenceError = readOptionalNumber(m, [
          'convergence_error',
          'convergenceError',
          'conv_error',
        ]);
        const paramsCount = readModelParams(m);
        if (paramsCount !== null) {
          bucket.modelParams = paramsCount;
          if (round >= (latestRoundRef.current ?? round)) {
            latestModelParamsRef.current = paramsCount;
          }
        }
        const avgCpu = readOptionalNumber(m, ['avg_cpu', 'cpu_percent', 'cpu', 'cpu_usage']);
        const avgRam = readOptionalNumber(m, ['avg_ram', 'ram_percent', 'ram', 'ram_usage']);
        const avgLatency = readOptionalNumber(m, [
          'avg_latency',
          'network_latency_ms',
          'latency_ms',
          'latency',
        ]);
        const avgBandwidth = readOptionalNumber(m, [
          'avg_bandwidth',
          'bandwidth_mbps',
          'bandwidth',
        ]);
        const trainOk = readOptionalNumber(m, ['train_ok']);
        const trainFailed = readOptionalNumber(m, ['train_failed']);
        const evaluateOk = readOptionalNumber(m, ['evaluate_ok']);
        const evaluateFailed = readOptionalNumber(m, ['evaluate_failed']);
        const totalNodes = readOptionalNumber(m, ['total_nodes']);

        bucket.roundEnd = {
          globalLoss: rawLoss !== null ? roundTo(rawLoss, 3) : null,
          globalAccuracy: normalizeAccuracy(rawAcc),
          convergenceError: convergenceError !== null ? roundTo(convergenceError, 1) : null,
          modelParams: paramsCount,
          avgCpu: avgCpu !== null ? Math.round(avgCpu) : null,
          avgRam: avgRam !== null ? Math.round(avgRam) : null,
          avgLatency: avgLatency !== null ? Math.round(avgLatency) : null,
          avgBandwidth: avgBandwidth !== null ? roundTo(avgBandwidth, 1) : null,
          trainOk: trainOk !== null ? Math.max(0, Math.round(trainOk)) : null,
          trainFailed: trainFailed !== null ? Math.max(0, Math.round(trainFailed)) : null,
          evaluateOk: evaluateOk !== null ? Math.max(0, Math.round(evaluateOk)) : null,
          evaluateFailed:
            evaluateFailed !== null ? Math.max(0, Math.round(evaluateFailed)) : null,
          totalNodes: totalNodes !== null ? Math.max(0, Math.round(totalNodes)) : null,
        };
        if (bucket.roundEnd.totalNodes !== null) {
          bucket.totalNodesHint = bucket.roundEnd.totalNodes;
        }
      }

      if (buckets.size > MAX_STORED_ROUNDS) {
        const sortedRounds = Array.from(buckets.keys()).sort((a, b) => a - b);
        for (const oldRound of sortedRounds.slice(0, sortedRounds.length - MAX_STORED_ROUNDS)) {
          buckets.delete(oldRound);
        }
      }

      scheduleLiveCommit(payload.event === 'round_start' || payload.event === 'round_end');
    },
    [scheduleLiveCommit],
  );

  const liveClients = useMemo(
    () => buildLiveClients(liveState.latestNodes, liveState.latestRound),
    [liveState.latestNodes, liveState.latestRound],
  );

  const resolvedSelectedClientId = useMemo(() => {
    if (mode !== 'live') return selectedClientId;
    if (selectedClientId && liveClients.some((c) => c.id === selectedClientId)) {
      return selectedClientId;
    }
    return liveClients[0]?.id ?? null;
  }, [mode, selectedClientId, liveClients]);

  const liveHistory = useMemo<TelemetryHistoryPoint[]>(() => {
    const selectedNodeId = parseNodeId(resolvedSelectedClientId);

    return liveState.buckets.slice(-MAX_HISTORY_POINTS).map((bucket) => {
      const validNodes = bucket.nodes.filter((n) => !n.failed);
      const nodeAvgLoss = averageNullable(
        validNodes.map((n) => n.loss),
        3,
      );
      const nodeAvgAcc = averageNullable(
        validNodes.map((n) => n.accuracy),
        1,
      );
      const nodeAvgCpu = averageNullable(
        validNodes.map((n) => n.cpu),
        0,
      );
      const nodeAvgRam = averageNullable(
        validNodes.map((n) => n.ram),
        0,
      );
      const nodeAvgLatency = averageNullable(
        validNodes.map((n) => n.latency),
        0,
      );
      const nodeAvgBandwidth = averageNullable(
        validNodes.map((n) => n.bandwidth),
        1,
      );

      const selectedSnap =
        selectedNodeId !== null
          ? (bucket.nodes.find((n) => n.nodeId === selectedNodeId) ?? null)
          : null;
      const validSelected = selectedSnap && !selectedSnap.failed ? selectedSnap : null;

      return {
        round: bucket.round,
        roundLabel: `R${bucket.round}`,
        globalLoss: bucket.roundEnd?.globalLoss ?? nodeAvgLoss,
        globalAccuracy: bucket.roundEnd?.globalAccuracy ?? nodeAvgAcc,
        convergenceError: bucket.roundEnd?.convergenceError ?? null,
        modelParams: bucket.roundEnd?.modelParams ?? bucket.modelParams,
        avgCpu: bucket.roundEnd?.avgCpu ?? nodeAvgCpu,
        avgRam: bucket.roundEnd?.avgRam ?? nodeAvgRam,
        avgLatency: bucket.roundEnd?.avgLatency ?? nodeAvgLatency,
        avgBandwidth: bucket.roundEnd?.avgBandwidth ?? nodeAvgBandwidth,
        activeNodes:
          bucket.roundEnd?.evaluateOk ?? bucket.roundEnd?.trainOk ?? bucket.activeCount,
        totalNodes: bucket.roundEnd?.totalNodes ?? bucket.totalNodesHint,
        selectedNodeLoss:
          validSelected && validSelected.loss !== null ? roundTo(validSelected.loss, 3) : null,
        selectedNodeAcc:
          validSelected && validSelected.accuracy !== null
            ? roundTo(validSelected.accuracy, 1)
            : null,
        selectedNodeCpu:
          validSelected && validSelected.cpu !== null ? Math.round(validSelected.cpu) : null,
        selectedNodeRam:
          validSelected && validSelected.ram !== null ? Math.round(validSelected.ram) : null,
        selectedNodeLatency:
          validSelected && validSelected.latency !== null
            ? Math.round(validSelected.latency)
            : null,
        selectedNodeBandwidth:
          validSelected && validSelected.bandwidth !== null
            ? roundTo(validSelected.bandwidth, 1)
            : null,
        incidents: bucket.incidents,
      };
    });
  }, [liveState.buckets, resolvedSelectedClientId]);

  const liveIncidents = useMemo<SecurityIncident[]>(() => {
    const items: SecurityIncident[] = [];
    for (let i = liveState.buckets.length - 1; i >= 0; i -= 1) {
      items.push(...liveState.buckets[i].incidents);
      if (items.length >= MAX_LIVE_INCIDENTS) break;
    }
    return items.slice(0, MAX_LIVE_INCIDENTS);
  }, [liveState.buckets]);

  const telemetryHistory = mode === 'live' ? liveHistory : mockHistory;
  const latestPoint = telemetryHistory[telemetryHistory.length - 1] ?? null;

  return {
    telemetryHistory,
    latestPoint,
    liveClients,
    liveIncidents,
    liveRound: liveState.latestRound,
    liveModelParams: liveState.latestModelParams,
    resolvedSelectedClientId,
    ingestFlEvent,
    resetLiveTelemetry,
  };
}