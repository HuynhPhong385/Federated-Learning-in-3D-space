import type { DeviceType, NodeStatus, Vec3 } from './node.ts';

export type LayoutType = 'circular' | 'grid3d' | 'network';

export interface LayoutNodeInput {
  id: string;
  deviceType: DeviceType;
  status?: NodeStatus;
  latencyMs?: number;
  clusterId?: string;
}

export type LayoutLinkKind = 'server' | 'cluster' | 'peer';

export interface LayoutLink {
  id: string;
  from: string;
  to: string;
  kind: LayoutLinkKind;
}

export interface LayoutOptions {
  /** Tọa độ tâm của Data Center Server (mặc định [0, 0, 0]) */
  serverPosition?: Vec3;
  /** Khoảng cách tối thiểu giữa tâm 2 client node để tránh chồng lấn model */
  minNodeSpacing?: number;
  /** Bán kính vùng trống an toàn xung quanh Server */
  serverClearance?: number;
  /** Bán kính vòng tròn cơ sở (Circular Layout) */
  baseRadius?: number;
  /** Khoảng cách giữa các vòng đồng tâm (Circular Layout) */
  ringGap?: number;
  /** Khoảng cách giữa các ô trong mặt phẳng XZ (3D Grid Layout) */
  gridSpacing?: number;
  /** Khoảng cách chiều cao giữa các tầng Y (3D Grid Layout) */
  layerHeight?: number;
  /** Số vòng lặp tối ưu lực đẩy-kéo (Network Map Layout) */
  networkIterations?: number;
  /** Seed cố định để đảm bảo bố cục tái lập (deterministic) */
  seed?: number;
}

export interface LayoutBounds {
  /** Bán kính lớn nhất tính theo mặt phẳng XZ tính từ tâm Server */
  radius: number;
  /** Độ cao lớn nhất của các node theo trục Y */
  height: number;
  /** Khoảng cách 3D xa nhất tính từ tâm Server */
  maxDistance: number;
}

export interface LayoutResult {
  layoutType: LayoutType;
  serverPosition: Vec3;
  nodePositions: Record<string, Vec3>;
  links: LayoutLink[];
  bounds: LayoutBounds;
  computeTimeMs: number;
}

export interface LayoutQualityMetrics {
  nodeCount: number;
  minPairDistance: number;
  minServerDistance: number;
  overlapCount: number;
  maxRadius: number;
  maxHeight: number;
}

export interface LayoutMetadata {
  id: LayoutType;
  label: string;
  shortLabel: string;
  description: string;
}
