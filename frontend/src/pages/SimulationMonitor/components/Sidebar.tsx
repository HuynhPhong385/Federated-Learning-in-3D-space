import type { SidebarNavId } from '../../../types/simulation.types';

interface SidebarProps {
  activeNav: SidebarNavId;
  onSelectNav: (id: SidebarNavId) => void;
  onLogout: () => void;
  isCollapsed: boolean;
  /** Số sự cố đang mở, hiển thị badge trên mục "Sự cố & Tấn công" */
  incidentCount?: number;
  /** Số kịch bản inject lỗi đang hoạt động */
  activeFaultCount?: number;
}

export function Sidebar({
  activeNav,
  onSelectNav,
  onLogout,
  isCollapsed,
  incidentCount = 0,
  activeFaultCount = 0,
}: SidebarProps) {
  if (isCollapsed) {
    return null;
  }

  return (
    <aside className="sim-sidebar" aria-label="Điều hướng chính">
      <div className="sim-logo-block">
        <div className="sim-logo-row">
          <svg
            width="28"
            height="28"
            viewBox="0 0 32 34"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="sim-logo-svg"
          >
            <polygon points="3,3 14,1 14,14 3,17" fill="#4A7CF7" />
            <polygon points="14,1 28,0 18,12 14,14" fill="#6D9BFF" />
            <polygon points="3,17 14,14 14,32 3,30" fill="#2F59D1" />
            <polygon points="14,14 29,18 28,33 14,32" fill="#4672F0" />
            <polygon points="14,14 24,10 29,18" fill="#82AEFF" />
          </svg>
          <span className="sim-logo-text">FL-3D SPACE</span>
        </div>
        <div className="sim-logo-divider" />
      </div>

      <div className="sim-nav-sections">
        <div className="sim-nav-group">
          <div className="sim-nav-group-title">Truy cập nhanh</div>
          <nav className="sim-nav-list">
            <button
              type="button"
              className={`sim-nav-item ${activeNav === 'dashboard' ? 'is-active' : ''}`}
              onClick={() => onSelectNav('dashboard')}
            >
              <span className="sim-nav-icon">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 3.2L3 10.4V21a1 1 0 001 1h5.5v-6.5h5V22H20a1 1 0 001-1V10.4L12 3.2z" />
                </svg>
              </span>
              <span className="sim-nav-label">Giám sát 3D</span>
            </button>

            <button
              type="button"
              className={`sim-nav-item ${activeNav === 'builder' ? 'is-active' : ''}`}
              onClick={() => onSelectNav('builder')}
            >
              <span className="sim-nav-icon">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2" />
                  <line x1="12" y1="22" x2="12" y2="12" />
                  <polyline points="21 7 12 12 3 7" />
                </svg>
              </span>
              <span className="sim-nav-label">Thiết kế mạng 3D</span>
            </button>

            <button
              type="button"
              className={`sim-nav-item ${activeNav === 'exchange' ? 'is-active' : ''}`}
              onClick={() => onSelectNav('exchange')}
            >
              <span className="sim-nav-icon">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M17 2l4 4-4 4" />
                  <path d="M3 11v-1a4 4 0 014-4h14" />
                  <path d="M7 22l-4-4 4-4" />
                  <path d="M21 13v1a4 4 0 01-4 4H3" />
                </svg>
              </span>
              <span className="sim-nav-label">Đồng bộ trọng số</span>
            </button>

            <button
              type="button"
              className={`sim-nav-item ${activeNav === 'wallet' ? 'is-active' : ''}`}
              onClick={() => onSelectNav('wallet')}
            >
              <span className="sim-nav-icon">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2" y="6" width="20" height="14" rx="2" />
                  <path d="M2 10h20" />
                  <circle cx="17" cy="14.5" r="1" fill="currentColor" />
                </svg>
              </span>
              <span className="sim-nav-label">Cụm thiết bị</span>
              <span className="sim-nav-chevron">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </span>
            </button>

            <button
              type="button"
              className={`sim-nav-item ${activeNav === 'tradeview' ? 'is-active' : ''}`}
              onClick={() => onSelectNav('tradeview')}
            >
              <span className="sim-nav-icon">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 3v18h18" />
                  <path d="M7 15v3" />
                  <path d="M11 11v7" />
                  <path d="M15 7v11" />
                  <path d="M19 10v8" />
                </svg>
              </span>
              <span className="sim-nav-label">Biểu đồ trực tiếp</span>
            </button>

            <button
              type="button"
              className={`sim-nav-item ${activeNav === 'incidents' ? 'is-active' : ''}`}
              onClick={() => onSelectNav('incidents')}
            >
              <span className="sim-nav-icon">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6l8-4z" />
                  <path d="M12 8v4.5" />
                  <circle cx="12" cy="15.8" r="0.6" fill="currentColor" />
                </svg>
              </span>
              <span className="sim-nav-label">Sự cố &amp; Tấn công</span>
              {incidentCount > 0 && (
                <span className="sim-nav-badge">{incidentCount > 99 ? '99+' : incidentCount}</span>
              )}
            </button>

            <button
              type="button"
              className={`sim-nav-item ${activeNav === 'fault-injection' ? 'is-active' : ''}`}
              onClick={() => onSelectNav('fault-injection')}
            >
              <span className="sim-nav-icon">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                </svg>
              </span>
              <span className="sim-nav-label">Tiêm lỗi &amp; Tấn công</span>
              {activeFaultCount > 0 && (
                <span className="sim-nav-badge is-warn">
                  {activeFaultCount > 99 ? '99+' : activeFaultCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        <div className="sim-nav-group sim-nav-group-account">
          <div className="sim-nav-group-title">Tài khoản</div>
          <nav className="sim-nav-list">
            <button
              type="button"
              className={`sim-nav-item ${activeNav === 'notifications' ? 'is-active' : ''}`}
              onClick={() => onSelectNav('notifications')}
            >
              <span className="sim-nav-icon">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 11v2a1 1 0 001 1h3l5 4V6l-5 4H4a1 1 0 00-1 1z" />
                  <path d="M16 9.5a3.5 3.5 0 010 5" />
                </svg>
              </span>
              <span className="sim-nav-label">Thông báo</span>
            </button>

            <button
              type="button"
              className={`sim-nav-item ${activeNav === 'settings' ? 'is-active' : ''}`}
              onClick={() => onSelectNav('settings')}
            >
              <span className="sim-nav-icon">
                <svg
                  width="15"
                  height="15"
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
              </span>
              <span className="sim-nav-label">Cài đặt</span>
            </button>

            <button
              type="button"
              className={`sim-nav-item ${activeNav === 'faq' ? 'is-active' : ''}`}
              onClick={() => onSelectNav('faq')}
            >
              <span className="sim-nav-icon">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M9.5 9a2.5 2.5 0 015 0c0 1.5-2.5 2-2.5 3.5" />
                  <circle cx="12" cy="16.5" r="0.6" fill="currentColor" />
                </svg>
              </span>
              <span className="sim-nav-label">Hỏi đáp</span>
            </button>
          </nav>
        </div>
      </div>

      <div className="sim-sidebar-footer">
        <button type="button" className="sim-logout-btn" onClick={onLogout}>
          <span className="sim-nav-icon">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v8" />
              <path d="M18.36 6.64a9 9 0 11-12.73 0" />
            </svg>
          </span>
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
  );
}