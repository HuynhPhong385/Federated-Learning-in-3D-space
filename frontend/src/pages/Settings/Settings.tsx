import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { DEFENSE_META } from '../../data/faultInjectionData';
import type { UserSession } from '../../types/auth.types';
import {
  DEFAULT_APP_SETTINGS,
  sanitizeAppSettings,
  type AppLanguage,
  type AppSettings,
  type GraphicsQuality,
} from '../../types/settings.types';
import type {
  AggregationAlgorithm,
  DataDistributionType,
  DefenseMechanism,
  PlaybackSpeed,
} from '../../types/simulation.types';
import './Settings.css';

interface SettingsProps {
  session: UserSession;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onUpdateProfile: (patch: { username: string; email?: string; clusterId: string }) => {
    ok: boolean;
    message: string;
  };
  onChangePassword: (currentPassword: string, newPassword: string) => {
    ok: boolean;
    message: string;
  };
  onLogout: () => void;
}

type SettingsTabId = 'account' | 'graphics' | 'fl-defaults' | 'system';

const QUALITY_OPTIONS: { value: GraphicsQuality; label: string; desc: string }[] = [
  { value: 'low', label: 'Thấp', desc: 'Tắt đổ bóng & hiệu ứng phát sáng, ưu tiên FPS' },
  { value: 'medium', label: 'Trung bình', desc: 'Cân bằng giữa hiển thị và hiệu năng 100+ node' },
  { value: 'high', label: 'Cao', desc: 'Đầy đủ hiệu ứng glow, luồng hạt sắc nét' },
];

const ALGORITHM_OPTIONS: AggregationAlgorithm[] = ['FedAvg', 'FedProx', 'FedNova', 'Krum'];

const DEFENSE_OPTIONS: DefenseMechanism[] = ['none', 'norm-clipping', 'trimmed-mean', 'krum'];

const SPEED_OPTIONS: PlaybackSpeed[] = [1, 2, 5];

const DISTRIBUTION_OPTIONS: DataDistributionType[] = [
  'IID',
  'Non-IID (α=0.3)',
  'Non-IID (α=0.1)',
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function ToggleSwitch({
  checked,
  onChange,
  label,
  desc,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  desc: string;
}) {
  return (
    <div className="stg-toggle-row">
      <div className="stg-toggle-text">
        <strong>{label}</strong>
        <span>{desc}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        className={`stg-switch ${checked ? 'is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="stg-switch-thumb" />
      </button>
    </div>
  );
}

export function Settings({
  session,
  settings,
  onUpdateSettings,
  onUpdateProfile,
  onChangePassword,
  onLogout,
}: SettingsProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>('account');

  /* State cục bộ cho Mục 1: Hồ sơ & Đổi mật khẩu */
  const [usernameInput, setUsernameInput] = useState(session.username);
  const [emailInput, setEmailInput] = useState(session.email ?? '');
  const [clusterInput, setClusterInput] = useState(session.clusterId);
  const [profileNotice, setProfileNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdNotice, setPwdNotice] = useState<{ ok: boolean; text: string } | null>(null);

  /* State thông báo cho Mục 6: Xuất / Nhập / Reset */
  const [systemNotice, setSystemNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const patchSettings = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const handleSaveProfile = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileNotice(null);

    const trimmedUser = usernameInput.trim();
    const trimmedEmail = emailInput.trim();
    const trimmedCluster = clusterInput.trim() || 'FL-CLUSTER-01';

    if (trimmedUser.length < 3) {
      setProfileNotice({ ok: false, text: 'Tên đăng nhập phải có ít nhất 3 ký tự.' });
      return;
    }
    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      setProfileNotice({ ok: false, text: 'Địa chỉ Gmail không đúng định dạng.' });
      return;
    }

    const res = onUpdateProfile({
      username: trimmedUser,
      email: trimmedEmail || undefined,
      clusterId: trimmedCluster,
    });
    setProfileNotice({ ok: res.ok, text: res.message });
  };

  const handleSubmitPassword = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPwdNotice(null);

    if (!currentPwd) {
      setPwdNotice({ ok: false, text: 'Vui lòng nhập mật khẩu hiện tại.' });
      return;
    }
    if (newPwd.length < 6) {
      setPwdNotice({ ok: false, text: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdNotice({ ok: false, text: 'Mật khẩu nhập lại không khớp.' });
      return;
    }

    const res = onChangePassword(currentPwd, newPwd);
    setPwdNotice({ ok: res.ok, text: res.message });
    if (res.ok) {
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fl3d-settings.json';
    a.click();
    URL.revokeObjectURL(url);
    setSystemNotice({ ok: true, text: 'Đã tải xuống tệp cấu hình fl3d-settings.json.' });
  };

  const handleImportJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const next = sanitizeAppSettings(parsed);
        onUpdateSettings(next);
        setSystemNotice({ ok: true, text: `Đã nhập và áp dụng cấu hình từ "${file.name}".` });
      } catch {
        setSystemNotice({
          ok: false,
          text: 'Tệp JSON không hợp lệ. Vui lòng kiểm tra lại định dạng.',
        });
      }
    };
    reader.readAsText(file);
  };

  const handleResetDefaults = () => {
    onUpdateSettings({ ...DEFAULT_APP_SETTINGS });
    setSystemNotice({ ok: true, text: 'Đã khôi phục toàn bộ cài đặt về giá trị mặc định.' });
  };

  const avatarLetter = (session.username.trim()[0] ?? 'U').toUpperCase();

  return (
    <div className="stg-page">
      {/* ===== Header ===== */}
      <div className="stg-header">
        <div>
          <h1 className="stg-title">Cài đặt hệ thống</h1>
          <p className="stg-subtitle">
            Tùy chỉnh hồ sơ tài khoản, hiệu năng hiển thị 3D, tham số huấn luyện FL và sao lưu cấu
            hình
          </p>
        </div>
        <span className="stg-autosave-pill">
          <span className="stg-autosave-dot" />
          Tự động lưu trên trình duyệt
        </span>
      </div>

      {/* ===== Khung 2 cột: Tab trái + Nội dung phải ===== */}
      <div className="stg-body">
        <nav className="stg-nav" aria-label="Danh mục cài đặt">
          <button
            type="button"
            className={`stg-nav-btn ${activeTab === 'account' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('account')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c1.6-4 5-6 8-6s6.4 2 8 6" />
            </svg>
            <span>Hồ sơ &amp; Tài khoản</span>
          </button>

          <button
            type="button"
            className={`stg-nav-btn ${activeTab === 'graphics' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('graphics')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2" />
              <line x1="12" y1="22" x2="12" y2="12" />
              <polyline points="21 7 12 12 3 7" />
            </svg>
            <span>Đồ họa 3D &amp; Hiệu năng</span>
          </button>

          <button
            type="button"
            className={`stg-nav-btn ${activeTab === 'fl-defaults' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('fl-defaults')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
            </svg>
            <span>Huấn luyện FL mặc định</span>
          </button>

          <button
            type="button"
            className={`stg-nav-btn ${activeTab === 'system' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('system')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>Hệ thống &amp; Sao lưu</span>
          </button>
        </nav>

        <div className="stg-content">
          {/* ==================== MỤC 1: HỒ SƠ & TÀI KHOẢN (KHÔNG HIỂN THỊ VAI TRÒ) ==================== */}
          {activeTab === 'account' && (
            <>
              <section className="stg-card">
                <div className="stg-profile-banner">
                  <div className="stg-avatar">{avatarLetter}</div>
                  <div className="stg-profile-meta">
                    <strong>{session.username}</strong>
                    <span>{session.email || 'Chưa liên kết địa chỉ Gmail'}</span>
                  </div>
                  <span className="stg-cluster-pill">{session.clusterId}</span>
                </div>

                <div className="stg-card-head">
                  <h2>Thông tin tài khoản</h2>
                  <p>Cập nhật tên đăng nhập, địa chỉ Gmail và mã cụm mặc định của bạn</p>
                </div>

                {profileNotice && (
                  <div className={`stg-notice ${profileNotice.ok ? 'is-ok' : 'is-err'}`}>
                    {profileNotice.text}
                  </div>
                )}

                <form className="stg-form" onSubmit={handleSaveProfile} noValidate>
                  <div className="stg-form-grid">
                    <div className="stg-field">
                      <label htmlFor="stg-username">Tên đăng nhập</label>
                      <input
                        id="stg-username"
                        type="text"
                        className="stg-input"
                        value={usernameInput}
                        onChange={(e) => setUsernameInput(e.target.value)}
                      />
                    </div>

                    <div className="stg-field">
                      <label htmlFor="stg-email">Gmail</label>
                      <input
                        id="stg-email"
                        type="email"
                        className="stg-input"
                        placeholder="tenban@gmail.com"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="stg-field">
                    <label htmlFor="stg-cluster">Mã cụm làm việc (Cluster ID)</label>
                    <input
                      id="stg-cluster"
                      type="text"
                      className="stg-input"
                      placeholder="FL-CLUSTER-01"
                      value={clusterInput}
                      onChange={(e) => setClusterInput(e.target.value)}
                    />
                  </div>

                  <div className="stg-form-actions">
                    <button type="submit" className="stg-primary-btn">
                      Lưu thông tin
                    </button>
                  </div>
                </form>
              </section>

              <section className="stg-card">
                <div className="stg-card-head">
                  <h2>Đổi mật khẩu</h2>
                  <p>Áp dụng cho tài khoản đã đăng ký trên hệ thống</p>
                </div>

                {pwdNotice && (
                  <div className={`stg-notice ${pwdNotice.ok ? 'is-ok' : 'is-err'}`}>
                    {pwdNotice.text}
                  </div>
                )}

                <form className="stg-form" onSubmit={handleSubmitPassword} noValidate>
                  <div className="stg-field">
                    <label htmlFor="stg-cur-pwd">Mật khẩu hiện tại</label>
                    <input
                      id="stg-cur-pwd"
                      type="password"
                      className="stg-input"
                      placeholder="Nhập mật khẩu hiện tại"
                      value={currentPwd}
                      onChange={(e) => setCurrentPwd(e.target.value)}
                    />
                  </div>

                  <div className="stg-form-grid">
                    <div className="stg-field">
                      <label htmlFor="stg-new-pwd">Mật khẩu mới</label>
                      <input
                        id="stg-new-pwd"
                        type="password"
                        className="stg-input"
                        placeholder="Tối thiểu 6 ký tự"
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                      />
                    </div>

                    <div className="stg-field">
                      <label htmlFor="stg-confirm-pwd">Nhập lại mật khẩu mới</label>
                      <input
                        id="stg-confirm-pwd"
                        type="password"
                        className="stg-input"
                        placeholder="Nhập lại mật khẩu mới"
                        value={confirmPwd}
                        onChange={(e) => setConfirmPwd(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="stg-form-actions">
                    <button type="submit" className="stg-primary-btn">
                      Cập nhật mật khẩu
                    </button>
                  </div>
                </form>
              </section>

              <section className="stg-card stg-danger-card">
                <div className="stg-danger-row">
                  <div>
                    <h2>Phiên đăng nhập</h2>
                    <p>Thoát khỏi phiên làm việc hiện tại và quay về màn hình đăng nhập</p>
                  </div>
                  <button type="button" className="stg-danger-btn" onClick={onLogout}>
                    Đăng xuất
                  </button>
                </div>
              </section>
            </>
          )}

          {/* ==================== MỤC 3: ĐỒ HỌA 3D & HIỆU NĂNG ==================== */}
          {activeTab === 'graphics' && (
            <>
              <section className="stg-card">
                <div className="stg-card-head">
                  <h2>Hiển thị không gian 3D</h2>
                  <p>Bật hoặc tắt các thành phần trực quan trên Viewport giám sát 3D</p>
                </div>

                <div className="stg-toggle-list">
                  <ToggleSwitch
                    checked={settings.showWeightVfx}
                    onChange={(val) => patchSettings('showWeightVfx', val)}
                    label="Hiệu ứng luồng truyền trọng số (Particle VFX)"
                    desc="Hiển thị các hạt sáng di chuyển giữa thiết bị biên và Global Server khi đang huấn luyện"
                  />
                  <ToggleSwitch
                    checked={settings.showNodeLabels}
                    onChange={(val) => patchSettings('showNodeLabels', val)}
                    label="Nhãn tên thiết bị (Node Labels)"
                    desc="Hiển thị thẻ tên CLIENT_X phía trên mỗi node trong không gian 3D"
                  />
                  <ToggleSwitch
                    checked={settings.showGrid}
                    onChange={(val) => patchSettings('showGrid', val)}
                    label="Lưới tọa độ nền 3D"
                    desc="Hiển thị lưới mặt phẳng đẳng cự giúp căn chỉnh khoảng cách giữa các node"
                  />
                  <ToggleSwitch
                    checked={settings.showFpsCounter}
                    onChange={(val) => patchSettings('showFpsCounter', val)}
                    label="Bộ đếm khung hình (FPS Overlay)"
                    desc="Theo dõi tốc độ dựng hình thời gian thực ở góc trên trái Viewport"
                  />
                </div>
              </section>

              <section className="stg-card">
                <div className="stg-card-head">
                  <h2>Hiệu năng &amp; Tương tác Camera</h2>
                  <p>Tối ưu FPS khi giám sát mạng quy mô lớn (100+ node) và điều chỉnh thao tác</p>
                </div>

                <div className="stg-field">
                  <label>Chất lượng đồ họa</label>
                  <div className="stg-option-grid is-3">
                    {QUALITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`stg-option-card ${
                          settings.graphicsQuality === opt.value ? 'is-selected' : ''
                        }`}
                        onClick={() => patchSettings('graphicsQuality', opt.value)}
                      >
                        <strong>{opt.label}</strong>
                        <span>{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="stg-slider-field">
                  <div className="stg-slider-head">
                    <span>Độ nhạy thu phóng (Zoom Step)</span>
                    <strong>{Math.round(settings.zoomStep * 100)}% / bước</strong>
                  </div>
                  <input
                    type="range"
                    min={0.06}
                    max={0.24}
                    step={0.02}
                    value={settings.zoomStep}
                    onChange={(e) => patchSettings('zoomStep', Number(e.target.value))}
                  />
                </div>

                <div className="stg-toggle-list">
                  <ToggleSwitch
                    checked={settings.autoLod}
                    onChange={(val) => patchSettings('autoLod', val)}
                    label="Tự động giảm chi tiết (Auto LOD > 100 node)"
                    desc="Giảm mức chi tiết mesh ở khoảng cách xa để giữ khung hình ổn định trên 60 FPS"
                  />
                  <ToggleSwitch
                    checked={settings.edgeAutoPan}
                    onChange={(val) => patchSettings('edgeAutoPan', val)}
                    label="Tự trượt mép khung nhìn (Edge Auto-Pan)"
                    desc="Tự động đẩy camera khi kéo thiết bị ra sát cạnh màn hình trong Topology Builder"
                  />
                </div>
              </section>
            </>
          )}

          {/* ==================== MỤC 4: THAM SỐ HUẤN LUYỆN FL MẶC ĐỊNH ==================== */}
          {activeTab === 'fl-defaults' && (
            <section className="stg-card">
              <div className="stg-card-head">
                <h2>Tham số Huấn luyện Học liên kết (FL)</h2>
                <p>Áp dụng làm cấu hình mặc định cho mô phỏng và đồng bộ với chiến lược phòng thủ</p>
              </div>

              <div className="stg-field">
                <label>Thuật toán tổng hợp mặc định (Aggregation Strategy)</label>
                <div className="stg-pill-row is-4">
                  {ALGORITHM_OPTIONS.map((alg) => (
                    <button
                      key={alg}
                      type="button"
                      className={`stg-pill-btn ${
                        settings.defaultAlgorithm === alg ? 'is-active' : ''
                      }`}
                      onClick={() => patchSettings('defaultAlgorithm', alg)}
                    >
                      {alg}
                    </button>
                  ))}
                </div>
              </div>

              <div className="stg-field">
                <label>Chiến lược phòng thủ mặc định (Defense Strategy)</label>
                <div className="stg-option-grid is-2">
                  {DEFENSE_OPTIONS.map((def) => (
                    <button
                      key={def}
                      type="button"
                      className={`stg-option-card ${
                        settings.defaultDefense === def ? 'is-selected' : ''
                      }`}
                      onClick={() => patchSettings('defaultDefense', def)}
                    >
                      <strong>{DEFENSE_META[def].label}</strong>
                      <span>{DEFENSE_META[def].shortDesc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="stg-two-col">
                <div className="stg-field">
                  <label>Tốc độ mô phỏng mặc định</label>
                  <div className="stg-pill-row is-3">
                    {SPEED_OPTIONS.map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        className={`stg-pill-btn ${
                          settings.defaultSpeed === sp ? 'is-active' : ''
                        }`}
                        onClick={() => patchSettings('defaultSpeed', sp)}
                      >
                        {sp}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="stg-field">
                  <label>Phân bố dữ liệu mặc định</label>
                  <div className="stg-pill-row is-3">
                    {DISTRIBUTION_OPTIONS.map((dist) => (
                      <button
                        key={dist}
                        type="button"
                        className={`stg-pill-btn ${
                          settings.defaultDataDistribution === dist ? 'is-active' : ''
                        }`}
                        onClick={() => patchSettings('defaultDataDistribution', dist)}
                      >
                        {dist}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="stg-slider-field">
                <div className="stg-slider-head">
                  <span>Số vòng huấn luyện mục tiêu (Target Rounds)</span>
                  <strong>{settings.targetRounds} vòng</strong>
                </div>
                <input
                  type="range"
                  min={10}
                  max={200}
                  step={5}
                  value={settings.targetRounds}
                  onChange={(e) => patchSettings('targetRounds', Number(e.target.value))}
                />
              </div>
            </section>
          )}

          {/* ==================== MỤC 6: HỆ THỐNG & SAO LƯU CẤU HÌNH ==================== */}
          {activeTab === 'system' && (
            <>
              <section className="stg-card">
                <div className="stg-card-head">
                  <h2>Ngôn ngữ giao diện</h2>
                  <p>Đồng bộ với nút chuyển ngôn ngữ ở góc trên phải thanh tiêu đề</p>
                </div>

                <div className="stg-option-grid is-2">
                  {(
                    [
                      {
                        value: 'vi',
                        label: 'Tiếng Việt',
                        desc: 'Ngôn ngữ mặc định của nền tảng FL-3D Space',
                      },
                      {
                        value: 'en',
                        label: 'English',
                        desc: 'Chế độ chuẩn bị cho bản giao diện tiếng Anh',
                      },
                    ] as { value: AppLanguage; label: string; desc: string }[]
                  ).map((lang) => (
                    <button
                      key={lang.value}
                      type="button"
                      className={`stg-option-card ${
                        settings.language === lang.value ? 'is-selected' : ''
                      }`}
                      onClick={() => patchSettings('language', lang.value)}
                    >
                      <strong>{lang.label}</strong>
                      <span>{lang.desc}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="stg-card">
                <div className="stg-card-head">
                  <h2>Sao lưu &amp; Khôi phục cấu hình</h2>
                  <p>Xuất cấu hình hiện tại ra tệp JSON để chia sẻ giữa các máy hoặc khôi phục lại</p>
                </div>

                {systemNotice && (
                  <div className={`stg-notice ${systemNotice.ok ? 'is-ok' : 'is-err'}`}>
                    {systemNotice.text}
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="stg-hidden-file"
                  onChange={handleImportJson}
                />

                <div className="stg-backup-grid">
                  <div className="stg-backup-box">
                    <div>
                      <strong>Xuất cấu hình (.json)</strong>
                      <span>Tải xuống tệp fl3d-settings.json chứa toàn bộ tùy chọn hiện tại</span>
                    </div>
                    <button type="button" className="stg-primary-btn" onClick={handleExportJson}>
                      Xuất JSON
                    </button>
                  </div>

                  <div className="stg-backup-box">
                    <div>
                      <strong>Nhập cấu hình (.json)</strong>
                      <span>Nạp lại tệp cài đặt đã xuất trước đó và áp dụng ngay lập tức</span>
                    </div>
                    <button
                      type="button"
                      className="stg-secondary-btn"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Chọn tệp JSON
                    </button>
                  </div>

                  <div className="stg-backup-box is-reset">
                    <div>
                      <strong>Khôi phục mặc định</strong>
                      <span>Đặt lại toàn bộ tùy chọn đồ họa 3D, tham số FL và ngôn ngữ về ban đầu</span>
                    </div>
                    <button type="button" className="stg-danger-btn" onClick={handleResetDefaults}>
                      Khôi phục mặc định
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
