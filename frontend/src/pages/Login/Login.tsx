import { useState, type FormEvent } from 'react';
import type { LoginCredentials, UserSession } from '../../types/auth.types';
import './Login.css';

interface LoginProps {
  onLoginSuccess: (session: UserSession) => void;
}

export function Login({ onLoginSuccess }: LoginProps) {
  const [formData, setFormData] = useState<LoginCredentials>({
    username: '',
    password: '',
    rememberMe: true,
  });
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    if (!formData.username.trim()) {
      setError('Vui lòng nhập địa chỉ email của bạn.');
      return;
    }

    if (formData.password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      setIsLoading(false);
      onLoginSuccess({
        username: formData.username.trim(),
        role: 'Researcher',
        clusterId: 'FL-CLUSTER-01',
      });
    }, 500);
  };

  const handleGoogleLogin = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      onLoginSuccess({
        username: 'researcher@gmail.com',
        role: 'Researcher',
        clusterId: 'FL-CLUSTER-01',
      });
    }, 500);
  };

  return (
    <div className="login-wrapper">
      {/* Cột trái: Minh họa Isometric đa thiết bị */}
      <section className="login-visual-panel">
        <div className="illustration-container">
          <svg
            viewBox="0 0 640 480"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="illustration-svg"
          >
            {/* Nền elip xám nhạt */}
            <ellipse cx="315" cy="335" rx="265" ry="125" fill="#F3F4F6" />

            {/* Lá cây trang trí sau Laptop */}
            <path
              d="M78 245 C50 230, 42 195, 65 185 C75 205, 82 225, 85 245 Z"
              fill="#64748B"
            />
            <path
              d="M72 252 C38 250, 26 225, 45 210 C60 222, 70 238, 78 252 Z"
              fill="#475569"
            />

            {/* 1. Laptop bên trái */}
            <g>
              {/* Màn hình laptop */}
              <polygon points="75,140 165,92 168,205 78,255" fill="#25303F" />
              <polygon points="82,144 159,103 162,199 85,243" fill="#FFFFFF" />
              {/* Bàn phím laptop */}
              <polygon points="78,255 168,205 245,250 155,302" fill="#25303F" />
              <polygon points="94,252 165,213 215,242 144,282" fill="#3B4859" />
              {/* Touchpad */}
              <polygon points="158,280 182,266 196,274 172,288" fill="#3B4859" />
            </g>

            {/* 2. Màn hình Desktop trung tâm */}
            <g>
              {/* Chân đế */}
              <polygon points="335,235 355,224 355,268 335,280" fill="#25303F" />
              <polygon points="315,275 355,252 380,267 340,290" fill="#475569" />
              {/* Khung màn hình */}
              <polygon points="295,85 435,165 435,268 295,188" fill="#25303F" />
              <polygon points="301,95 427,167 427,256 301,184" fill="#FFFFFF" />
              {/* Bàn phím rời phía trước */}
              <polygon points="245,278 320,235 375,268 300,312" fill="#475569" />
              <polygon points="254,277 319,240 364,267 299,304" fill="#25303F" />
            </g>

            {/* 3. Đồng hồ thông minh (Smartwatch) dưới trái */}
            <g>
              <polygon points="45,285 62,276 175,342 158,352" fill="#526071" />
              <rect
                x="88"
                y="295"
                width="34"
                height="28"
                rx="4"
                transform="rotate(30 88 295)"
                fill="#FFFFFF"
                stroke="#25303F"
                strokeWidth="3"
              />
              <rect
                x="96"
                y="286"
                width="24"
                height="18"
                rx="2"
                transform="rotate(30 96 286)"
                fill="#25303F"
              />
            </g>

            {/* 4. Điện thoại (Smartphone) dưới giữa */}
            <g>
              <polygon points="185,335 245,300 305,335 245,370" fill="#25303F" />
              <polygon points="195,334 245,305 294,334 244,363" fill="#FFFFFF" />
              {/* 2 thẻ nổi trên điện thoại */}
              <polygon points="215,315 248,296 263,305 230,324" fill="#526071" />
              <polygon points="236,327 269,308 284,317 251,336" fill="#526071" />
            </g>

            {/* 5. Máy tính bảng (Tablet) dưới phải */}
            <g>
              <polygon points="348,348 442,294 522,340 428,395" fill="#25303F" />
              <polygon points="362,347 442,301 508,339 428,386" fill="#FFFFFF" />
              {/* 2 thẻ nổi trên tablet */}
              <polygon points="382,315 438,283 456,294 400,326" fill="#526071" />
              <polygon points="406,329 462,297 480,308 424,340" fill="#526071" />
            </g>

            {/* Cửa sổ giao diện nổi phía trên Laptop */}
            <g>
              <polygon points="118,125 215,70 215,138 118,193" fill="#526071" />
              <polygon points="124,132 166,108 166,158 124,182" fill="#FFFFFF" />
              <polygon points="126,178 140,148 152,162 165,135 165,158" fill="#25303F" />
              <circle cx="135" cy="140" r="4" fill="#25303F" />
              <line x1="174" y1="108" x2="206" y2="90" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
              <line x1="174" y1="120" x2="206" y2="102" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
              <line x1="174" y1="131" x2="200" y2="116" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
            </g>

            {/* Thẻ dọc nổi giữa Laptop và Monitor */}
            <g>
              <polygon points="232,85 272,62 272,135 232,158" fill="#25303F" />
              <polygon points="237,93 267,76 267,125 237,142" fill="#FFFFFF" />
              <polygon points="238,139 252,112 266,125" fill="#526071" />
              <circle cx="246" cy="102" r="4" fill="#526071" />
            </g>

            {/* Cửa sổ nổi trước màn hình Desktop */}
            <g>
              <polygon points="275,92 385,155 385,222 275,159" fill="#526071" />
              <circle cx="294" cy="122" r="10" fill="#FFFFFF" />
              <line x1="312" y1="124" x2="335" y2="137" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
              <line x1="285" y1="142" x2="335" y2="171" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
              <line x1="285" y1="152" x2="330" y2="178" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
              <polygon points="344,142 378,162 378,208 344,188" fill="#FFFFFF" />
              <polygon points="346,187 360,165 377,207" fill="#25303F" />
            </g>

            {/* Cửa sổ nổi bên phải Desktop */}
            <g>
              <polygon points="445,112 552,174 552,242 445,180" fill="#526071" />
              <line x1="456" y1="136" x2="502" y2="162" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
              <line x1="456" y1="148" x2="502" y2="174" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
              <line x1="456" y1="159" x2="495" y2="181" stroke="#E2E8F0" strokeWidth="3" strokeLinecap="round" />
              <polygon points="510,162 544,182 544,228 510,208" fill="#FFFFFF" />
              <polygon points="512,207 526,184 543,227" fill="#25303F" />
            </g>
          </svg>
        </div>
      </section>

      {/* Cột phải: Biểu mẫu đăng nhập */}
      <section className="login-form-panel">
        <div className="login-card">
          {/* Icon logo 4 vạch & 4 chấm */}
          <div className="top-brand-icon">
            <svg width="34" height="34" viewBox="0 0 36 36" fill="none">
              <rect x="16.5" y="3" width="3" height="10" rx="1.5" fill="#25303F" />
              <rect x="16.5" y="23" width="3" height="10" rx="1.5" fill="#25303F" />
              <rect x="3" y="16.5" width="10" height="3" rx="1.5" fill="#25303F" />
              <rect x="23" y="16.5" width="10" height="3" rx="1.5" fill="#25303F" />
              <circle cx="9.5" cy="9.5" r="2.2" fill="#25303F" />
              <circle cx="26.5" cy="9.5" r="2.2" fill="#25303F" />
              <circle cx="9.5" cy="26.5" r="2.2" fill="#25303F" />
              <circle cx="26.5" cy="26.5" r="2.2" fill="#25303F" />
            </svg>
          </div>

          <div className="login-header">
            <h2>Login to your Account</h2>
            <p>See what is going on with your business</p>
          </div>

          <button
            type="button"
            className="btn-google"
            onClick={handleGoogleLogin}
            disabled={isLoading}
          >
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="auth-divider">
            <span>or Sign in with Email</span>
          </div>

          {error && <div className="error-banner">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="form-input"
                placeholder="mail@abc.com"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="form-input"
                placeholder="*****************"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              />
            </div>

            <div className="form-options">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={formData.rememberMe}
                  onChange={(e) => setFormData({ ...formData, rememberMe: e.target.checked })}
                />
                <span>Remember Me</span>
              </label>
              <button type="button" className="forgot-link">
                Forgot Password?
              </button>
            </div>

            <button type="submit" className="btn-submit" disabled={isLoading}>
              {isLoading ? 'Signing in...' : 'Login'}
            </button>
          </form>

          <div className="signup-prompt">
            <span>Not Registered Yet?</span>
            <button type="button" className="signup-link">
              Create an account
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}