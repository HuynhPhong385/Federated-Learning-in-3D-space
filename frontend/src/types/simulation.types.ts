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
  cpuUsage: number;     // 0 - 100
  ramUsage: number;     // Đổi từ gamUsage -> ramUsage
  localEpoch: number;
  loss: number;
  accuracy: number;
  latencyMs: number;    // Thêm độ trễ mạng
  samplesCount: number; // Thêm số mẫu dữ liệu cục bộ
}

export type PlaybackStatus = 'playing' | 'paused' | 'stopped';

export type PlaybackSpeed = 1 | 2 | 5;

export type SidebarNavId =
  | 'dashboard'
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
