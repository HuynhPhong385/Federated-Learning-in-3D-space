export type ClientStatus = 'online' | 'training' | 'uploading' | 'offline'

export const SERVER_COLOR = '#6366f1'

export const STATUS_COLORS: Record<ClientStatus, string> = {
  online: '#38bdf8',
  training: '#22c55e',
  uploading: '#f59e0b',
  offline: '#64748b',
}
