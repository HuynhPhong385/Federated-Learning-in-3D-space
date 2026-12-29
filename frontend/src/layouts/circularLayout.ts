import type {
  LayoutLink,
  LayoutNodeInput,
  LayoutOptions,
  LayoutResult,
} from '../types/layout.ts';
import type { Vec3 } from '../types/node.ts';
import {
  DEFAULT_MIN_NODE_SPACING,
  DEFAULT_SERVER_CLEARANCE,
  DEFAULT_SERVER_POSITION,
  SERVER_NODE_ID,
  computeLayoutBounds,
  roundVec3,
} from './layoutUtils.ts';

interface RingPlan {
  radius: number;
  capacity: number;
  count: number;
}

function buildConcentricRingPlan(
  totalNodes: number,
  baseRadius: number,
  ringGap: number,
  minSpacing: number,
): RingPlan[] {
  const rings: RingPlan[] = [];
  let accumulatedCapacity = 0;

  for (let ringIndex = 0; accumulatedCapacity < totalNodes; ringIndex += 1) {
    const radius = baseRadius + ringIndex * ringGap;
    const capacity = Math.max(
      6,
      Math.floor((2 * Math.PI * radius) / minSpacing),
    );
    rings.push({ radius, capacity, count: 0 });
    accumulatedCapacity += capacity;
  }

  if (rings.length === 1) {
    rings[0].count = totalNodes;
    return rings;
  }

  let assigned = 0;
  for (let i = 0; i < rings.length; i += 1) {
    const exact = (rings[i].capacity / accumulatedCapacity) * totalNodes;
    const count = Math.min(rings[i].capacity, Math.max(1, Math.floor(exact)));
    rings[i].count = count;
    assigned += count;
  }

  let remaining = totalNodes - assigned;
  while (remaining > 0) {
    let placedInPass = false;
    for (let i = rings.length - 1; i >= 0 && remaining > 0; i -= 1) {
      if (rings[i].count < rings[i].capacity) {
        rings[i].count += 1;
        remaining -= 1;
        placedInPass = true;
      }
    }
    if (!placedInPass) break;
  }

  while (remaining < 0) {
    for (let i = rings.length - 1; i >= 0 && remaining < 0; i -= 1) {
      if (rings[i].count > 1) {
        rings[i].count -= 1;
        remaining += 1;
      }
    }
  }

  return rings;
}

/**
 * Thuật toán bố trí Vòng tròn / Đa vòng đồng tâm (Concentric Circular Layout).
 */
export function computeCircularLayout(
  nodes: readonly LayoutNodeInput[],
  options: LayoutOptions = {},
): LayoutResult {
  const startedAt = performance.now();
  const serverPosition: Vec3 = options.serverPosition ?? DEFAULT_SERVER_POSITION;
  const minSpacing = Math.max(
    1.5,
    options.minNodeSpacing ?? DEFAULT_MIN_NODE_SPACING,
  );
  const serverClearance = Math.max(
    2.2,
    options.serverClearance ?? DEFAULT_SERVER_CLEARANCE,
  );
  const baseRadius = Math.max(
    options.baseRadius ?? 5.5,
    serverClearance + 1.2,
  );
  const ringGap = Math.max(options.ringGap ?? 3.2, minSpacing * 1.2);

  const nodePositions: Record<string, Vec3> = {};
  const links: LayoutLink[] = [];

  if (nodes.length === 0) {
    return {
      layoutType: 'circular',
      serverPosition: roundVec3(serverPosition),
      nodePositions,
      links,
      bounds: { radius: 0, height: serverPosition[1], maxDistance: 0 },
      computeTimeMs: performance.now() - startedAt,
    };
  }

  const ringPlans = buildConcentricRingPlan(
    nodes.length,
    baseRadius,
    ringGap,
    minSpacing,
  );

  let cursor = 0;
  for (let ringIndex = 0; ringIndex < ringPlans.length; ringIndex += 1) {
    const { radius, count } = ringPlans[ringIndex];
    const angleStep = (Math.PI * 2) / count;
    const angleOffset = ringIndex % 2 === 1 ? angleStep / 2 : 0;

    for (let slot = 0; slot < count && cursor < nodes.length; slot += 1) {
      const node = nodes[cursor];
      cursor += 1;

      const angle = angleOffset + slot * angleStep;
      const x = serverPosition[0] + Math.cos(angle) * radius;
      const y = serverPosition[1];
      const z = serverPosition[2] + Math.sin(angle) * radius;

      nodePositions[node.id] = roundVec3([x, y, z]);
      links.push({
        id: `circular-${SERVER_NODE_ID}-${node.id}`,
        from: SERVER_NODE_ID,
        to: node.id,
        kind: 'server',
      });
    }
  }

  return {
    layoutType: 'circular',
    serverPosition: roundVec3(serverPosition),
    nodePositions,
    links,
    bounds: computeLayoutBounds(serverPosition, nodePositions),
    computeTimeMs: performance.now() - startedAt,
  };
}
