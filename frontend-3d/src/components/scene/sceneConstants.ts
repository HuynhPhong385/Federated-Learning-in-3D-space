import type { ClientStatus, DeviceType } from '../../types/node';

export type { ClientStatus };

export const SCENE_BG_COLOR = '#0b0f19';

export const SERVER_COLOR = '#6366f1';

export const STATUS_COLORS: Record<ClientStatus, string> = {
  online: '#38bdf8',
  training: '#22c55e',
  uploading: '#f59e0b',
  evaluating: '#a855f7',
  failed: '#ef4444',
  offline: '#64748b',
};

export const SERVER_MODEL_PATH = '/models/server-datacenter.glb';

export const CLIENT_MODEL_PATHS: Record<DeviceType, string> = {
  iot: '/models/client-iot.glb',
  mobile: '/models/client-mobile.glb',
  edge: '/models/client-edge.glb',
  car: '/models/client-car.glb',
};

export const CLIENT_MODEL_SCALES: Record<DeviceType, number> = {
  iot: 1.0,
  mobile: 1.0,
  edge: 1.0,
  car: 0.9,
};
