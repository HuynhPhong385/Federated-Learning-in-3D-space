export type Vec3 = [number, number, number];

export type DeviceType = 'iot' | 'mobile' | 'edge' | 'car';

export type ClientStatus =
  | 'online'
  | 'training'
  | 'uploading'
  | 'evaluating'
  | 'failed'
  | 'offline';

export type NodeStatus = ClientStatus;

export interface ClientNodeData {
  id: string;
  label: string;
  deviceType: DeviceType;
  status: NodeStatus;
  position: Vec3;
  latencyMs?: number;
  clusterId?: string;
}
