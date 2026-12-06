import type { UserSession } from '../../../types/auth.types';
import type { AppLanguage } from '../../../types/settings.types';

interface TopHeaderProps {
  session: UserSession;
  onToggleTopology: () => void;
  onResetCamera: () => void;
  onOpenSettings: () => void;
  onOpenIncidents: () => void;
  language: AppLanguage;
  onToggleLanguage: () => void;
  notificationCount: number;
}

export function TopHeader({
  session,
  onToggleTopology,
  onResetCamera,
  onOpenSettings,
  onOpenIncidents,
  language,
  onToggleLanguage,
  notificationCount,
}: TopHeaderProps) {
  return (
    <header className="sim-header">
      <div className="sim-header-left">
        <button
          type="button"
          className="sim-header-icon-btn"
          onClick={onToggleTopology}
          title="Ẩn/hiện bảng Topology"
          aria-label="Toggle Topology Panel"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="18" x2="20" y2="18" />
          </svg>
        </button>

        <button
          type="button"
          className="sim-header-icon-btn"
          onClick={onResetCamera}
          title={`Đặt lại góc nhìn 3D — ${session.clusterId}`}
          aria-label="Reset 3D View"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 2.5L20 7v10l-8 4.5L4 17V7l8-4.5z" />
            <path d="M12 22V12" />
            <path d="M20 7l-8 5-8-5" />
          </svg>
        </button>
      </div>

      <div className="sim-header-right">
        <div
          className="sim-user-avatar"
          title={`${session.username} (${session.clusterId})`}
        >
          <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
            <circle cx="18" cy="18" r="18" fill="#FDE68A" />
            <circle cx="18" cy="14" r="6" fill="#B45309" />
            <path d="M7 31c1.8-5.5 6.2-8.5 11-8.5s9.2 3 11 8.5" fill="#78350F" />
          </svg>
        </div>

        <button
          type="button"
          className="sim-header-icon-btn"
          onClick={onOpenSettings}
          title="Cài đặt hệ thống"
          aria-label="Settings"
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
        </button>

        <button
          type="button"
          className="sim-header-icon-btn sim-notify-btn"
          onClick={onOpenIncidents}
          title="Sự cố & Thông báo"
          aria-label="Notifications"
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 11v2a1 1 0 001 1h3l5 4V6l-5 4H4a1 1 0 00-1 1z" />
            <path d="M16 9a4 4 0 010 6" />
          </svg>
          {notificationCount > 0 && <span className="sim-notify-badge">{notificationCount}</span>}
        </button>

        <button
          type="button"
          className="sim-lang-btn"
          onClick={onToggleLanguage}
          title={language === 'vi' ? 'Tiếng Việt (Bấm để đổi sang EN)' : 'English (Click to switch VI)'}
          aria-label={language === 'vi' ? 'Ngôn ngữ Tiếng Việt' : 'English language'}
        >
          {language === 'vi' ? (
            <svg width="22" height="22" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" fill="#DA251D" />
              <polygon
                points="12,6.2 13.4,10.3 17.7,10.3 14.2,12.8 15.5,16.9 12,14.4 8.5,16.9 9.8,12.8 6.3,10.3 10.6,10.3"
                fill="#FFCD00"
              />
            </svg>
          ) : (
            <span className="sim-lang-en-pill">EN</span>
          )}
        </button>
      </div>
    </header>
  );
}
