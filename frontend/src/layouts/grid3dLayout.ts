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

interface GridSlot {
  position: Vec3;
  sortScore: number;
  angle: number;
}

const SERVER_HEIGHT_CLEARANCE = 3.2;

function resolveLayerCount(nodeCount: number): number {
  if (nodeCount <= 4) return 1;
  if (nodeCount <= 16) return 2;
  return Math.max(2, Math.min(6, Math.round(Math.cbrt(nodeCount * 0.65))));
}

function generateValidGridSlots(
  requiredCount: number,
  serverPosition: Vec3,
  gridSpacing: number,
  layerHeight: number,
  serverClearance: number,
): GridSlot[] {
  const layers = resolveLayerCount(requiredCount);
  const perLayerEstimate = Math.ceil(requiredCount / layers);
  let halfSpan = Math.max(1, Math.ceil((Math.sqrt(perLayerEstimate + 4) - 1) / 2));

  while (true) {
    const slots: GridSlot[] = [];

    for (let layer = 0; layer < layers; layer += 1) {
      const y = serverPosition[1] + layer * layerHeight;
      const isNearServerBody = y - serverPosition[1] < SERVER_HEIGHT_CLEARANCE;
      const clearanceRadius = isNearServerBody
        ? serverClearance
        : serverClearance * 0.55;

      for (let ix = -halfSpan; ix <= halfSpan; ix += 1) {
        for (let iz = -halfSpan; iz <= halfSpan; iz += 1) {
          const offsetX = ix * gridSpacing;
          const offsetZ = iz * gridSpacing;
          const radialDist = Math.hypot(offsetX, offsetZ);

          if (radialDist < clearanceRadius) {
            continue;
          }

          const x = serverPosition[0] + offsetX;
          const z = serverPosition[2] + offsetZ;
          const relY = y - serverPosition[1];
          const sortScore =
            Math.max(Math.abs(ix), Math.abs(iz)) * 100 +
            radialDist * 2.2 +
            relY * 1.15;

          slots.push({
            position: roundVec3([x, y, z]),
            sortScore,
            angle: Math.atan2(offsetZ, offsetX),
          });
        }
      }
    }

    if (slots.length >= requiredCount) {
      slots.sort((a, b) => {
        if (Math.abs(a.sortScore - b.sortScore) > 1e-6) {
          return a.sortScore - b.sortScore;
        }
        if (Math.abs(a.position[1] - b.position[1]) > 1e-6) {
          return a.position[1] - b.position[1];
        }
        return a.angle - b.angle;
      });
      return slots.slice(0, requiredCount);
    }

    halfSpan += 1;
  }
}

/**
 * Thuật toán bố trí Lưới 3D phân tầng (3D Spatial Grid Layout).
 */
export function computeGrid3DLayout(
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
    2.4,
    options.serverClearance ?? DEFAULT_SERVER_CLEARANCE,
  );
  const gridSpacing = Math.max(options.gridSpacing ?? 3.1, minSpacing * 1.2);
  const layerHeight = Math.max(options.layerHeight ?? 2.6, minSpacing);

  const nodePositions: Record<string, Vec3> = {};
  const links: LayoutLink[] = [];

  if (nodes.length === 0) {
    return {
      layoutType: 'grid3d',
      serverPosition: roundVec3(serverPosition),
      nodePositions,
      links,
      bounds: { radius: 0, height: serverPosition[1], maxDistance: 0 },
      computeTimeMs: performance.now() - startedAt,
    };
  }

  const slots = generateValidGridSlots(
    nodes.length,
    serverPosition,
    gridSpacing,
    layerHeight,
    serverClearance,
  );

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    nodePositions[node.id] = slots[i].position;
    links.push({
      id: `grid3d-${SERVER_NODE_ID}-${node.id}`,
      from: SERVER_NODE_ID,
      to: node.id,
      kind: 'server',
    });
  }

  return {
    layoutType: 'grid3d',
    serverPosition: roundVec3(serverPosition),
    nodePositions,
    links,
    bounds: computeLayoutBounds(serverPosition, nodePositions),
    computeTimeMs: performance.now() - startedAt,
  };
}
