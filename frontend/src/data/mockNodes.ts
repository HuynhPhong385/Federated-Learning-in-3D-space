import { createSeededRandom } from '../layouts/layoutUtils.ts';
import type { ClientNodeData, ClientStatus, DeviceType } from '../types/node.ts';

export const NODE_COUNT_PRESETS = [6, 24, 50, 100] as const;

const DEVICE_TYPES: readonly DeviceType[] = ['edge', 'mobile', 'car', 'iot'];
const STATUS_POOL: readonly ClientStatus[] = [
  'training',
  'training',
  'uploading',
  'online',
  'online',
  'evaluating',
  'failed',
  'offline',
];

const LATENCY_RANGES: Record<DeviceType, [number, number]> = {
  edge: [8, 25],
  mobile: [22, 60],
  car: [30, 80],
  iot: [45, 130],
};

const DEVICE_LABEL_PREFIX: Record<DeviceType, string> = {
  edge: 'Edge Box',
  mobile: 'Mobile Node',
  car: 'Auto Car',
  iot: 'IoT Sensor',
};

export const SHOWCASE_NODES: readonly ClientNodeData[] = [
  {
    id: 'c1',
    label: 'IoT Sensor',
    deviceType: 'iot',
    status: 'training',
    position: [0, 0, 0],
    latencyMs: 68,
    clusterId: 'iot',
  },
  {
    id: 'c2',
    label: 'Mobile Node',
    deviceType: 'mobile',
    status: 'uploading',
    position: [0, 0, 0],
    latencyMs: 32,
    clusterId: 'mobile',
  },
  {
    id: 'c3',
    label: 'Edge Box',
    deviceType: 'edge',
    status: 'online',
    position: [0, 0, 0],
    latencyMs: 12,
    clusterId: 'edge',
  },
  {
    id: 'c4',
    label: 'Auto Car',
    deviceType: 'car',
    status: 'evaluating',
    position: [0, 0, 0],
    latencyMs: 44,
    clusterId: 'car',
  },
  {
    id: 'c5',
    label: 'Edge Gateway',
    deviceType: 'edge',
    status: 'failed',
    position: [0, 0, 0],
    latencyMs: 18,
    clusterId: 'edge',
  },
  {
    id: 'c6',
    label: 'IoT Relay',
    deviceType: 'iot',
    status: 'offline',
    position: [0, 0, 0],
    latencyMs: 85,
    clusterId: 'iot',
  },
];

export function generateMockClients(
  count: number,
  seed = 202602,
): ClientNodeData[] {
  if (count <= 0) return [];
  if (count <= SHOWCASE_NODES.length) {
    return SHOWCASE_NODES.slice(0, count).map((node) => ({
      ...node,
      position: [...node.position],
    }));
  }

  const rand = createSeededRandom(seed);
  const result: ClientNodeData[] = SHOWCASE_NODES.map((node) => ({
    ...node,
    position: [...node.position],
  }));

  for (let i = SHOWCASE_NODES.length + 1; i <= count; i += 1) {
    const deviceType = DEVICE_TYPES[(i - 1) % DEVICE_TYPES.length];
    const status = STATUS_POOL[Math.floor(rand() * STATUS_POOL.length)];
    const [minLat, maxLat] = LATENCY_RANGES[deviceType];
    const latencyMs = Math.round(minLat + rand() * (maxLat - minLat));

    result.push({
      id: `c${i}`,
      label: `${DEVICE_LABEL_PREFIX[deviceType]} #${i}`,
      deviceType,
      status,
      position: [0, 0, 0],
      latencyMs,
      clusterId: deviceType,
    });
  }

  return result;
}
