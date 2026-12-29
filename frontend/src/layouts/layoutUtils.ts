import type {
  LayoutBounds,
  LayoutNodeInput,
  LayoutQualityMetrics,
  LayoutResult,
} from '../types/layout.ts';
import type { DeviceType, Vec3 } from '../types/node.ts';

export const SERVER_NODE_ID = '__server__';

export const DEFAULT_SERVER_POSITION: Vec3 = [0, 0, 0];
export const DEFAULT_MIN_NODE_SPACING = 2.35;
export const DEFAULT_SERVER_CLEARANCE = 3.2;

const DEVICE_ORDER: Record<DeviceType, number> = {
  edge: 0,
  mobile: 1,
  car: 2,
  iot: 3,
};

export function roundCoord(value: number): number {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function roundVec3(vec: Vec3): Vec3 {
  return [roundCoord(vec[0]), roundCoord(vec[1]), roundCoord(vec[2])];
}

export function distance3D(a: Vec3, b: Vec3): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.hypot(dx, dy, dz);
}

export function distanceXZ(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
}

/**
 * Bộ sinh số giả ngẫu nhiên Mulberry32 cố định theo seed,
 * đảm bảo cùng một tập node luôn sinh ra đúng cùng một bố cục 3D.
 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sortNodesByDeviceAndId<T extends LayoutNodeInput>(
  nodes: readonly T[],
  groupByDevice = false,
): T[] {
  return [...nodes].sort((a, b) => {
    if (groupByDevice) {
      const deviceDiff = DEVICE_ORDER[a.deviceType] - DEVICE_ORDER[b.deviceType];
      if (deviceDiff !== 0) return deviceDiff;
    }
    return a.id.localeCompare(b.id, undefined, { numeric: true });
  });
}

export function computeLayoutBounds(
  serverPosition: Vec3,
  nodePositions: Record<string, Vec3>,
): LayoutBounds {
  let radius = 0;
  let height = serverPosition[1];
  let maxDistance = 0;

  for (const pos of Object.values(nodePositions)) {
    const r = distanceXZ(pos, serverPosition);
    const d = distance3D(pos, serverPosition);
    if (r > radius) radius = r;
    if (pos[1] > height) height = pos[1];
    if (d > maxDistance) maxDistance = d;
  }

  return {
    radius: roundCoord(radius),
    height: roundCoord(height),
    maxDistance: roundCoord(maxDistance),
  };
}

export function computeLayoutQualityMetrics(
  result: LayoutResult,
  minSpacing = DEFAULT_MIN_NODE_SPACING,
): LayoutQualityMetrics {
  const entries = Object.values(result.nodePositions);
  const nodeCount = entries.length;

  if (nodeCount === 0) {
    return {
      nodeCount: 0,
      minPairDistance: 0,
      minServerDistance: 0,
      overlapCount: 0,
      maxRadius: 0,
      maxHeight: 0,
    };
  }

  let minPairDistance = nodeCount > 1 ? Number.POSITIVE_INFINITY : 0;
  let minServerDistance = Number.POSITIVE_INFINITY;
  let overlapCount = 0;
  const overlapThreshold = minSpacing * 0.95;

  for (let i = 0; i < nodeCount; i += 1) {
    const serverDist = distance3D(entries[i], result.serverPosition);
    if (serverDist < minServerDistance) {
      minServerDistance = serverDist;
    }

    for (let j = i + 1; j < nodeCount; j += 1) {
      const dist = distance3D(entries[i], entries[j]);
      if (dist < minPairDistance) {
        minPairDistance = dist;
      }
      if (dist < overlapThreshold) {
        overlapCount += 1;
      }
    }
  }

  return {
    nodeCount,
    minPairDistance: roundCoord(minPairDistance),
    minServerDistance: roundCoord(minServerDistance),
    overlapCount,
    maxRadius: result.bounds.radius,
    maxHeight: result.bounds.height,
  };
}
