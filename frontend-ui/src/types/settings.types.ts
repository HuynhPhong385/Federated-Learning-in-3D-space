import type {
  AggregationAlgorithm,
  DataDistributionType,
  DefenseMechanism,
  PlaybackSpeed,
} from './simulation.types';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type AppLanguage = 'vi' | 'en';

export interface AppSettings {
  /* Mục 3: Đồ họa 3D & Hiệu năng */
  showWeightVfx: boolean;
  showNodeLabels: boolean;
  showGrid: boolean;
  showFpsCounter: boolean;
  graphicsQuality: GraphicsQuality;
  autoLod: boolean;
  zoomStep: number;
  edgeAutoPan: boolean;

  /* Mục 4: Tham số Huấn luyện FL mặc định */
  defaultAlgorithm: AggregationAlgorithm;
  defaultDefense: DefenseMechanism;
  defaultSpeed: PlaybackSpeed;
  targetRounds: number;
  defaultDataDistribution: DataDistributionType;

  /* Mục 6: Hệ thống & Giao diện */
  language: AppLanguage;
}

export const SETTINGS_STORAGE_KEY = 'fl3d_app_settings';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  showWeightVfx: true,
  showNodeLabels: true,
  showGrid: true,
  showFpsCounter: false,
  graphicsQuality: 'high',
  autoLod: true,
  zoomStep: 0.12,
  edgeAutoPan: true,

  defaultAlgorithm: 'FedAvg',
  defaultDefense: 'none',
  defaultSpeed: 1,
  targetRounds: 50,
  defaultDataDistribution: 'Non-IID (α=0.3)',

  language: 'vi',
};

const VALID_QUALITIES: GraphicsQuality[] = ['low', 'medium', 'high'];
const VALID_ALGORITHMS: AggregationAlgorithm[] = ['FedAvg', 'FedProx', 'FedNova', 'Krum'];
const VALID_DEFENSES: DefenseMechanism[] = ['none', 'norm-clipping', 'trimmed-mean', 'krum'];
const VALID_SPEEDS: PlaybackSpeed[] = [1, 2, 5];
const VALID_DISTS: DataDistributionType[] = ['IID', 'Non-IID (α=0.3)', 'Non-IID (α=0.1)'];

/** Chuẩn hóa & hợp lệ hóa object cài đặt (dùng cho localStorage và nhập file JSON) */
export function sanitizeAppSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_APP_SETTINGS };
  const obj = raw as Record<string, unknown>;

  const bool = (key: keyof AppSettings, fallback: boolean) =>
    typeof obj[key] === 'boolean' ? (obj[key] as boolean) : fallback;

  const zoomStepRaw = typeof obj.zoomStep === 'number' ? obj.zoomStep : DEFAULT_APP_SETTINGS.zoomStep;
  const targetRoundsRaw =
    typeof obj.targetRounds === 'number' ? obj.targetRounds : DEFAULT_APP_SETTINGS.targetRounds;

  return {
    showWeightVfx: bool('showWeightVfx', DEFAULT_APP_SETTINGS.showWeightVfx),
    showNodeLabels: bool('showNodeLabels', DEFAULT_APP_SETTINGS.showNodeLabels),
    showGrid: bool('showGrid', DEFAULT_APP_SETTINGS.showGrid),
    showFpsCounter: bool('showFpsCounter', DEFAULT_APP_SETTINGS.showFpsCounter),
    graphicsQuality: VALID_QUALITIES.includes(obj.graphicsQuality as GraphicsQuality)
      ? (obj.graphicsQuality as GraphicsQuality)
      : DEFAULT_APP_SETTINGS.graphicsQuality,
    autoLod: bool('autoLod', DEFAULT_APP_SETTINGS.autoLod),
    zoomStep: Number(Math.max(0.06, Math.min(0.25, zoomStepRaw)).toFixed(2)),
    edgeAutoPan: bool('edgeAutoPan', DEFAULT_APP_SETTINGS.edgeAutoPan),

    defaultAlgorithm: VALID_ALGORITHMS.includes(obj.defaultAlgorithm as AggregationAlgorithm)
      ? (obj.defaultAlgorithm as AggregationAlgorithm)
      : DEFAULT_APP_SETTINGS.defaultAlgorithm,
    defaultDefense: VALID_DEFENSES.includes(obj.defaultDefense as DefenseMechanism)
      ? (obj.defaultDefense as DefenseMechanism)
      : DEFAULT_APP_SETTINGS.defaultDefense,
    defaultSpeed: VALID_SPEEDS.includes(obj.defaultSpeed as PlaybackSpeed)
      ? (obj.defaultSpeed as PlaybackSpeed)
      : DEFAULT_APP_SETTINGS.defaultSpeed,
    targetRounds: Math.max(10, Math.min(200, Math.round(targetRoundsRaw))),
    defaultDataDistribution: VALID_DISTS.includes(
      obj.defaultDataDistribution as DataDistributionType,
    )
      ? (obj.defaultDataDistribution as DataDistributionType)
      : DEFAULT_APP_SETTINGS.defaultDataDistribution,

    language: obj.language === 'en' ? 'en' : 'vi',
  };
}

export function loadAppSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    return sanitizeAppSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}
