import type {
  LayoutMetadata,
  LayoutNodeInput,
  LayoutOptions,
  LayoutResult,
  LayoutType,
} from '../types/layout.ts';
import type { ClientNodeData } from '../types/node.ts';
import { computeCircularLayout } from './circularLayout.ts';
import { computeGrid3DLayout } from './grid3dLayout.ts';
import {
  DEFAULT_MIN_NODE_SPACING,
  DEFAULT_SERVER_CLEARANCE,
  DEFAULT_SERVER_POSITION,
  SERVER_NODE_ID,
  computeLayoutQualityMetrics,
} from './layoutUtils.ts';
import { computeNetworkMapLayout } from './networkMapLayout.ts';

export {
  DEFAULT_MIN_NODE_SPACING,
  DEFAULT_SERVER_CLEARANCE,
  DEFAULT_SERVER_POSITION,
  SERVER_NODE_ID,
  computeCircularLayout,
  computeGrid3DLayout,
  computeLayoutQualityMetrics,
  computeNetworkMapLayout,
};

export const LAYOUT_OPTIONS: readonly LayoutMetadata[] = [
  {
    id: 'circular',
    label: 'Vòng tròn đồng tâm',
    shortLabel: 'Vòng tròn',
    description:
      'Bố trí các node thành một hoặc nhiều vòng tròn so le quanh Data Center Server.',
  },
  {
    id: 'grid3d',
    label: 'Lưới 3D phân tầng',
    shortLabel: 'Lưới 3D',
    description:
      'Sắp xếp node thành ma trận 3 chiều đối xứng (X, Y, Z) chừa khoảng trống trung tâm cho Server.',
  },
  {
    id: 'network',
    label: 'Bản đồ mạng phân cụm',
    shortLabel: 'Bản đồ mạng',
    description:
      'Gom cụm theo nhóm thiết bị/độ trễ và tối ưu lực đẩy-kéo 3D quanh các Gateway.',
  },
] as const;

export function computeTopologyLayout(
  nodes: readonly LayoutNodeInput[],
  layoutType: LayoutType,
  options?: LayoutOptions,
): LayoutResult {
  switch (layoutType) {
    case 'circular':
      return computeCircularLayout(nodes, options);
    case 'grid3d':
      return computeGrid3DLayout(nodes, options);
    case 'network':
      return computeNetworkMapLayout(nodes, options);
  }
}

export function applyTopologyLayout(
  clients: readonly ClientNodeData[],
  layoutType: LayoutType,
  options?: LayoutOptions,
): { clients: ClientNodeData[]; layout: LayoutResult } {
  const layout = computeTopologyLayout(clients, layoutType, options);
  const positionedClients = clients.map((client) => ({
    ...client,
    position: layout.nodePositions[client.id] ?? client.position,
  }));

  return { clients: positionedClients, layout };
}
