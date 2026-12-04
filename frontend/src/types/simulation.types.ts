export type NodeColorVariant = 'blue' | 'teal' | 'amber' | 'rose';

export type ClientHealthStatus = 'online' | 'warning' | 'isolated';

export interface EdgeClientNode {
  id: string;
  label: string;
  nodeLabel: string;
  status: ClientHealthStatus;
  color: NodeColorVariant;
  gridX: number;
  gridY: number;
  cpuUsage: number;
  ramUsage: number;
  localEpoch: number;
  loss: number;
  accuracy: number;
  latencyMs: number;
  samplesCount: number;
}

export type PlaybackStatus = 'playing' | 'paused' | 'stopped';

export type PlaybackSpeed = 1 | 2 | 5;

export type SidebarNavId =
  | 'dashboard'
  | 'builder'
  | 'exchange'
  | 'wallet'
  | 'tradeview'
  | 'notifications'
  | 'settings'
  | 'faq';

export interface TelemetryPoint {
  round: number;
  value: number;
}

/* ==================== TYPES CHO MÀN HÌNH TOPOLOGY BUILDER ==================== */

export type BuilderDeviceType = 'server' | 'edge' | 'iot' | 'mobile' | 'non-iid';

export type DataDistributionType = 'IID' | 'Non-IID (α=0.3)' | 'Non-IID (α=0.1)';

export type AggregationAlgorithm = 'FedAvg' | 'FedProx' | 'FedNova' | 'Krum';

export interface BuilderNode {
  id: string;
  label: string;
  deviceType: BuilderDeviceType;
  status: 'online' | 'standby';
  ipAddress: string;
  gridX: number;
  gridY: number;
  latencyMs: number;
  samplesCount: number;
  computeCapGflops: number;
  dataDistribution: DataDistributionType;
  dropoutRate: number;
}

export interface BuilderLink {
  id: string;
  sourceId: string;
  targetId: string;
  bandwidthMbps: number;
  latencyMs: number;
  packetLossPct: number;
}