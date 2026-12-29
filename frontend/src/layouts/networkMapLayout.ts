import type {
  LayoutLink,
  LayoutNodeInput,
  LayoutOptions,
  LayoutResult,
} from '../types/layout.ts';
import type { DeviceType, Vec3 } from '../types/node.ts';
import {
  DEFAULT_MIN_NODE_SPACING,
  DEFAULT_SERVER_CLEARANCE,
  DEFAULT_SERVER_POSITION,
  SERVER_NODE_ID,
  computeLayoutBounds,
  createSeededRandom,
  distance3D,
  roundVec3,
} from './layoutUtils.ts';

interface SimNode {
  id: string;
  clusterKey: string;
  isHub: boolean;
  hubIndex: number;
  x: number;
  y: number;
  z: number;
  targetY: number;
  idealLinkDist: number;
}

interface SimEdge {
  fromIndex: number;
  toIndex: number;
  restLength: number;
  strength: number;
}

const DEVICE_ELEVATION: Record<DeviceType, number> = {
  edge: 1.5,
  mobile: 0.75,
  iot: 0.2,
  car: 0.0,
};

const DEVICE_DEFAULT_LATENCY: Record<DeviceType, number> = {
  edge: 15,
  mobile: 35,
  car: 45,
  iot: 65,
};

function getNormalizedLatencyFactor(node: LayoutNodeInput): number {
  const latency = node.latencyMs ?? DEVICE_DEFAULT_LATENCY[node.deviceType];
  const clamped = Math.max(5, Math.min(200, latency));
  return 0.85 + ((clamped - 5) / 195) * 0.6;
}

/**
 * Thuật toán Bản đồ mạng 3D (Clustered Force-Directed Network Map Layout).
 */
export function computeNetworkMapLayout(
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
    2.8,
    options.serverClearance ?? DEFAULT_SERVER_CLEARANCE + 0.6,
  );
  const iterations = options.networkIterations ?? 90;
  const rand = createSeededRandom(options.seed ?? 202607);

  const nodePositions: Record<string, Vec3> = {};
  const links: LayoutLink[] = [];

  if (nodes.length === 0) {
    return {
      layoutType: 'network',
      serverPosition: roundVec3(serverPosition),
      nodePositions,
      links,
      bounds: { radius: 0, height: serverPosition[1], maxDistance: 0 },
      computeTimeMs: performance.now() - startedAt,
    };
  }

  const clusterBuckets = new Map<string, LayoutNodeInput[]>();
  for (const node of nodes) {
    const key = node.clusterId ?? node.deviceType;
    const list = clusterBuckets.get(key);
    if (list) {
      list.push(node);
    } else {
      clusterBuckets.set(key, [node]);
    }
  }

  const clusterEntries = Array.from(clusterBuckets.entries()).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  const clusterCount = clusterEntries.length;
  const scaleFactor = Math.max(1, Math.sqrt(nodes.length / 8));
  const hubBaseRadius = Math.max(
    serverClearance + 2.0,
    4.6 * Math.min(2.4, 0.75 + scaleFactor * 0.45),
  );

  const simNodes: SimNode[] = [];
  const simEdges: SimEdge[] = [];
  const clusterMemberIndices = new Map<string, number[]>();
  const hubIndices: number[] = [];

  clusterEntries.forEach(([clusterKey, rawMembers], clusterIdx) => {
    const members = [...rawMembers].sort((a, b) => {
      const latA = a.latencyMs ?? DEVICE_DEFAULT_LATENCY[a.deviceType];
      const latB = b.latencyMs ?? DEVICE_DEFAULT_LATENCY[b.deviceType];
      if (latA !== latB) return latA - latB;
      return a.id.localeCompare(b.id, undefined, { numeric: true });
    });

    const sectorAngle = (clusterIdx / clusterCount) * Math.PI * 2 + Math.PI / 6;
    const memberIndices: number[] = [];

    const hubNode = members[0];
    const hubLatencyFactor = getNormalizedLatencyFactor(hubNode);
    const hubDist = hubBaseRadius * (0.85 + hubLatencyFactor * 0.25);
    const hubTargetY =
      serverPosition[1] + Math.max(0.8, DEVICE_ELEVATION[hubNode.deviceType]);

    const hubIdx = simNodes.length;
    simNodes.push({
      id: hubNode.id,
      clusterKey,
      isHub: true,
      hubIndex: hubIdx,
      x: serverPosition[0] + Math.cos(sectorAngle) * hubDist,
      y: hubTargetY,
      z: serverPosition[2] + Math.sin(sectorAngle) * hubDist,
      targetY: hubTargetY,
      idealLinkDist: hubDist,
    });
    hubIndices.push(hubIdx);
    memberIndices.push(hubIdx);

    simEdges.push({
      fromIndex: -1,
      toIndex: hubIdx,
      restLength: hubDist,
      strength: 0.14,
    });

    const leafCount = members.length - 1;
    const localOrbitBase = Math.max(
      minSpacing * 1.18,
      minSpacing * (0.65 + Math.sqrt(Math.max(1, leafCount)) * 0.55),
    );

    for (let m = 1; m < members.length; m += 1) {
      const member = members[m];
      const latFactor = getNormalizedLatencyFactor(member);
      const localAngle =
        sectorAngle +
        ((m - 1) / Math.max(1, leafCount)) * Math.PI * 1.7 -
        Math.PI * 0.85 +
        (rand() - 0.5) * 0.25;
      const radialOffset = localOrbitBase * (0.8 + latFactor * 0.35);
      const targetY =
        serverPosition[1] +
        DEVICE_ELEVATION[member.deviceType] +
        ((m % 3) * 0.45);

      const nodeIdx = simNodes.length;
      simNodes.push({
        id: member.id,
        clusterKey,
        isHub: false,
        hubIndex: hubIdx,
        x: simNodes[hubIdx].x + Math.cos(localAngle) * radialOffset,
        y: Math.max(serverPosition[1], targetY),
        z: simNodes[hubIdx].z + Math.sin(localAngle) * radialOffset,
        targetY: Math.max(serverPosition[1], targetY),
        idealLinkDist: radialOffset,
      });
      memberIndices.push(nodeIdx);

      simEdges.push({
        fromIndex: hubIdx,
        toIndex: nodeIdx,
        restLength: radialOffset,
        strength: 0.1,
      });
    }

    clusterMemberIndices.set(clusterKey, memberIndices);
  });

  if (hubIndices.length > 2) {
    const chordDist =
      2 * hubBaseRadius * Math.sin(Math.PI / hubIndices.length);
    for (let i = 0; i < hubIndices.length; i += 1) {
      const nextIdx = (i + 1) % hubIndices.length;
      simEdges.push({
        fromIndex: hubIndices[i],
        toIndex: hubIndices[nextIdx],
        restLength: Math.max(minSpacing * 1.8, chordDist),
        strength: 0.04,
      });
    }
  }

  const count = simNodes.length;
  const dispX = new Float64Array(count);
  const dispY = new Float64Array(count);
  const dispZ = new Float64Array(count);

  const repulsionRange = minSpacing * 3.2;
  const repulsionRangeSq = repulsionRange * repulsionRange;
  const repulsionK = minSpacing * minSpacing * 0.55;

  for (let iter = 0; iter < iterations; iter += 1) {
    const progress = iter / Math.max(1, iterations - 1);
    const maxStep = (1 - progress * 0.82) * 1.15;

    dispX.fill(0);
    dispY.fill(0);
    dispZ.fill(0);

    for (let i = 0; i < count; i += 1) {
      const a = simNodes[i];
      for (let j = i + 1; j < count; j += 1) {
        const b = simNodes[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let dz = a.z - b.z;
        let distSq = dx * dx + dy * dy + dz * dz;

        if (distSq > repulsionRangeSq) continue;

        if (distSq < 1e-6) {
          dx = (rand() - 0.5) * 0.1;
          dy = rand() * 0.05;
          dz = (rand() - 0.5) * 0.1;
          distSq = dx * dx + dy * dy + dz * dz;
        }

        const dist = Math.sqrt(distSq);
        const sameCluster = a.clusterKey === b.clusterKey;
        const clusterMultiplier = sameCluster ? 1.0 : 1.45;
        const force = (repulsionK * clusterMultiplier) / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force * 0.55;
        const fz = (dz / dist) * force;

        dispX[i] += fx;
        dispY[i] += fy;
        dispZ[i] += fz;

        dispX[j] -= fx;
        dispY[j] -= fy;
        dispZ[j] -= fz;
      }
    }

    for (let e = 0; e < simEdges.length; e += 1) {
      const edge = simEdges[e];
      const target = simNodes[edge.toIndex];
      const anchorX =
        edge.fromIndex === -1 ? serverPosition[0] : simNodes[edge.fromIndex].x;
      const anchorY =
        edge.fromIndex === -1 ? serverPosition[1] : simNodes[edge.fromIndex].y;
      const anchorZ =
        edge.fromIndex === -1 ? serverPosition[2] : simNodes[edge.fromIndex].z;

      const dx = target.x - anchorX;
      const dy = target.y - anchorY;
      const dz = target.z - anchorZ;
      const dist = Math.max(0.001, Math.hypot(dx, dy, dz));
      const delta = dist - edge.restLength;
      const pull = delta * edge.strength;

      const px = (dx / dist) * pull;
      const py = (dy / dist) * pull * 0.35;
      const pz = (dz / dist) * pull;

      dispX[edge.toIndex] -= px;
      dispY[edge.toIndex] -= py;
      dispZ[edge.toIndex] -= pz;

      if (edge.fromIndex !== -1) {
        const anchorWeight = simNodes[edge.fromIndex].isHub ? 0.25 : 0.75;
        dispX[edge.fromIndex] += px * anchorWeight;
        dispY[edge.fromIndex] += py * anchorWeight;
        dispZ[edge.fromIndex] += pz * anchorWeight;
      }
    }

    for (let i = 0; i < count; i += 1) {
      const node = simNodes[i];
      dispY[i] += (node.targetY - node.y) * 0.12;

      const sx = node.x - serverPosition[0];
      const sz = node.z - serverPosition[2];
      const radialDist = Math.hypot(sx, sz);
      const minRadial = node.isHub ? serverClearance + 1.0 : serverClearance;

      if (radialDist < minRadial) {
        const push = (minRadial - radialDist) * 0.65;
        if (radialDist < 1e-4) {
          const angle = (i / Math.max(1, count)) * Math.PI * 2;
          dispX[i] += Math.cos(angle) * push;
          dispZ[i] += Math.sin(angle) * push;
        } else {
          dispX[i] += (sx / radialDist) * push;
          dispZ[i] += (sz / radialDist) * push;
        }
      }

      const stepMag = Math.hypot(dispX[i], dispY[i], dispZ[i]);
      if (stepMag > 1e-6) {
        const scale = Math.min(stepMag, maxStep) / stepMag;
        node.x += dispX[i] * scale;
        node.y += dispY[i] * scale;
        node.z += dispZ[i] * scale;
      }

      if (node.y < serverPosition[1]) {
        node.y = serverPosition[1];
      }
    }
  }

  const targetMinDist = minSpacing * 1.02;
  for (let pass = 0; pass < 18; pass += 1) {
    let moved = false;

    for (let i = 0; i < count; i += 1) {
      const a = simNodes[i];
      for (let j = i + 1; j < count; j += 1) {
        const b = simNodes[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let dz = a.z - b.z;
        let dist = Math.hypot(dx, dy, dz);

        if (dist < targetMinDist) {
          moved = true;
          if (dist < 1e-4) {
            const angle = ((i + j) * 2.399963) % (Math.PI * 2);
            dx = Math.cos(angle);
            dy = 0;
            dz = Math.sin(angle);
            dist = 1;
          }
          const overlap = (targetMinDist - dist) * 0.52;
          const nx = dx / dist;
          const ny = (dy / dist) * 0.35;
          const nz = dz / dist;

          a.x += nx * overlap;
          a.y = Math.max(serverPosition[1], a.y + ny * overlap);
          a.z += nz * overlap;

          b.x -= nx * overlap;
          b.y = Math.max(serverPosition[1], b.y - ny * overlap);
          b.z -= nz * overlap;
        }
      }

      const sx = a.x - serverPosition[0];
      const sz = a.z - serverPosition[2];
      const radialDist = Math.hypot(sx, sz);
      if (radialDist < serverClearance) {
        moved = true;
        const safeAngle =
          radialDist < 1e-4
            ? (i / Math.max(1, count)) * Math.PI * 2
            : Math.atan2(sz, sx);
        a.x = serverPosition[0] + Math.cos(safeAngle) * serverClearance;
        a.z = serverPosition[2] + Math.sin(safeAngle) * serverClearance;
      }
    }

    if (!moved) break;
  }

  for (const node of simNodes) {
    nodePositions[node.id] = roundVec3([node.x, node.y, node.z]);
  }

  const seenLinkKeys = new Set<string>();
  const addLink = (from: string, to: string, kind: LayoutLink['kind']) => {
    const key = from < to ? `${from}|${to}` : `${to}|${from}`;
    if (seenLinkKeys.has(key)) return;
    seenLinkKeys.add(key);
    links.push({
      id: `network-${kind}-${from}-${to}`,
      from,
      to,
      kind,
    });
  };

  for (let i = 0; i < hubIndices.length; i += 1) {
    const hub = simNodes[hubIndices[i]];
    addLink(SERVER_NODE_ID, hub.id, 'server');

    if (hubIndices.length >= 3) {
      const nextHub = simNodes[hubIndices[(i + 1) % hubIndices.length]];
      addLink(hub.id, nextHub.id, 'peer');
    }
  }

  for (const memberIndices of clusterMemberIndices.values()) {
    if (memberIndices.length <= 1) continue;
    const hub = simNodes[memberIndices[0]];

    for (let i = 1; i < memberIndices.length; i += 1) {
      const member = simNodes[memberIndices[i]];
      addLink(hub.id, member.id, 'cluster');

      if (memberIndices.length >= 3) {
        let nearestId: string | null = null;
        let nearestDist = Number.POSITIVE_INFINITY;
        const memberPos = nodePositions[member.id];

        for (let j = 1; j < memberIndices.length; j += 1) {
          if (i === j) continue;
          const candidate = simNodes[memberIndices[j]];
          const d = distance3D(memberPos, nodePositions[candidate.id]);
          if (d < nearestDist) {
            nearestDist = d;
            nearestId = candidate.id;
          }
        }

        if (nearestId && nearestDist <= minSpacing * 2.8) {
          addLink(member.id, nearestId, 'peer');
        }
      }
    }
  }

  return {
    layoutType: 'network',
    serverPosition: roundVec3(serverPosition),
    nodePositions,
    links,
    bounds: computeLayoutBounds(serverPosition, nodePositions),
    computeTimeMs: performance.now() - startedAt,
  };
}
