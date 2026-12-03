export type NodeColorVariant = 'blue' | 'teal' | 'amber' | 'rose';

export type ClientHealthStatus = 'online' | 'warning';

export interface EdgeClientNode {
  id: string;
  label: string;
  nodeLabel: string;
  status: ClientHealthStatus;
  color: NodeColorVariant;
  /** Vị trí chuẩn hóa trên lưới đẳng cự (-3.5..3.5) */
  gridX: number;
  gridY: number;
  cpuUsage: number; // 0 - 100
  gamUsage: number; // 0 - 100
  localEpoch: number;
  loss: number;
  accuracy: number;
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
