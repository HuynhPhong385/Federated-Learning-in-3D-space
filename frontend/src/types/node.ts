export type DeviceType = 'iot' | 'mobile' | 'edge' | 'car';

export type NodeStatus = 'online' | 'offline' | 'training' | 'uploading';

export interface ClientNodeData {
    id: string;
    label: string;
    deviceType: DeviceType;
    status: NodeStatus;
    position: [number, number, number];
}