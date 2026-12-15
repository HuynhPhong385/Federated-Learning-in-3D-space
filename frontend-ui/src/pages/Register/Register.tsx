import { useState, type FormEvent } from 'react';
import type {
  RegisterFormData,
  RegisteredAccount,
  UserSession,
} from '../../types/auth.types';
import { AuthVisualPanel, BrandMarkIcon, GoogleColorIcon } from '../Login/AuthVisualPanel';
import '../Login/Login.css';
import './Register.css';

interface RegisterProps {
  existingAccounts: RegisteredAccount[];
  onRegisterSuccess: (account: RegisteredAccount) => void;
  onGoogleRegister: (session: UserSession) => void;
  onSwitchToLogin: () => void;
}

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,32}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESERVED_USERNAMES = new Set(['admin', 'administrator', 'root', 'superadmin']);

function evaluatePasswordStrength(password: string): {
  level: 0 | 1 | 2 | 3;
  label: string;
} {
  if (!password) return { level: 0, label: '' };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10 || (/[A-Z]/.test(password) && /[0-9]/.test(password))) score += 1;
  if (/[^a-zA-Z0-9]/.test(password) && password.length >= 8) score += 1;

  if (score <= 1) return { level: 1, label: 'Yếu' };
  if (score === 2) return { level: 2, label: 'Trung bình' };
  return { level: 3, label: 'Mạnh' };
}

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function Register({
  existingAccounts,
  onRegisterSuccess,
  onGoogleRegister,
  onSwitchToLogin,
}: RegisterProps) {
  const [formData, setFormData] = useState<RegisterFormData>({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptTerms: true,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const strength = evaluatePasswordStrength(formData.password);
  const passwordsMismatch =
    formData.confirmPassword.length > 0 && formData.confirmPassword !== formData.password;

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    const username = formData.username.trim();
    const email = formData.email.trim().toLowerCase();

    if (!username) {
      setError('Vui lòng nhập tên đăng nhập.');
      return;
    }

    if (!USERNAME_REGEX.test(username)) {
      setError('Tên đăng nhập gồm 3–32 ký tự, không dấu và không chứa khoảng trắng.');
      return;
    }

    if (RESERVED_USERNAMES.has(username.toLowerCase())) {
      setError('Tên đăng nhập này dành riêng cho quản trị viên (được cấp riêng).');
      return;
    }

    if (!email) {
      setError('Vui lòng nhập địa chỉ Gmail của bạn.');
      return;
    }

    if (!EMAIL_REGEX.test(email)) {
      setError('Địa chỉ Gmail/Email không đúng định dạng (ví dụ: tenban@gmail.com).');
      return;
    }

    if (formData.password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Mật khẩu nhập lại không khớp.');
      return;
    }

    if (!formData.acceptTerms) {
      setError('Vui lòng đồng ý với điều khoản sử dụng để tạo tài khoản.');
      return;
    }

    const isDuplicateUsername = existingAccounts.some(
      (acc) => acc.username.toLowerCase() === username.toLowerCase(),
    );
    if (isDuplicateUsername) {
      setError('Tên đăng nhập này đã tồn tại. Vui lòng chọn tên khác.');
      return;
    }

    const isDuplicateEmail = existingAccounts.some(
      (acc) => acc.email.toLowerCase() === email,
    );
    if (isDuplicateEmail) {
      setError('Địa chỉ Gmail này đã được đăng ký.');
      return;
    }

    setIsLoading(true);

    window.setTimeout(() => {
      setIsLoading(false);
      onRegisterSuccess({
        username,
        email,
        password: formData.password,
        role: 'Researcher',
        clusterId: 'FL-CLUSTER-01',
      });
    }, 500);
  };

  const handleGoogleSignup = () => {
    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);
      onGoogleRegister({
        username: 'researcher@gmail.com',
        email: 'researcher@gmail.com',
        role: 'Researcher',
        clusterId: 'FL-CLUSTER-01',
      });
    }, 500);
  };

  return (
    <div className="login-wrapper">
      {/* Cột trái: Minh họa Isometric đồng bộ với trang Đăng nhập */}
      <AuthVisualPanel />

      {/* Cột phải: Biểu mẫu tạo tài khoản */}
      <section className="login-form-panel register-form-panel">
        <div className="login-card register-card">
          <BrandMarkIcon />

          <div className="login-header register-header">
            <h2>Tạo tài khoản mới</h2>
            <p>Đăng ký để thiết kế và giám sát mạng Học liên kết 3D</p>
          </div>

          <button
            type="button"
            className="btn-google"
            onClick={handleGoogleSignup}
            disabled={isLoading}
          >
            <GoogleColorIcon />
            <span>Đăng ký nhanh với Google</span>
          </button>

          <div className="auth-divider register-divider">
            <span>hoặc đăng ký bằng thông tin tài khoản</span>
          </div>

          {error && <div className="error-banner">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group register-field">
              <label htmlFor="reg-username">Tên đăng nhập</label>
              <input
                id="reg-username"
                type="text"
                autoComplete="username"
                className="form-input"
                placeholder="vd: tuanviet_fl"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              />
            </div>

            <div className="form-group register-field">
              <label htmlFor="reg-email">Gmail</label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                className="form-input"
                placeholder="tenban@gmail.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="form-group register-field">
              <label htmlFor="reg-password">Mật khẩu</label>
              <div className="password-input-wrap">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="form-input has-toggle"
                  placeholder="Tối thiểu 6 ký tự"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  <EyeIcon visible={showPassword} />
                </button>
              </div>
              {strength.level > 0 && (
                <div className="password-strength" aria-live="polite">
                  <div className="strength-bars">
                    {[1, 2, 3].map((step) => (
                      <span
                        key={step}
                        className={`strength-bar ${
                          strength.level >= step ? `is-level-${strength.level}` : ''
                        }`}
                      />
                    ))}
                  </div>
                  <span className={`strength-label is-level-${strength.level}`}>
                    Độ mạnh: {strength.label}
                  </span>
                </div>
              )}
            </div>

            <div className="form-group register-field">
              <label htmlFor="reg-confirm-password">Nhập lại mật khẩu</label>
              <div className="password-input-wrap">
                <input
                  id="reg-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className={`form-input has-toggle ${passwordsMismatch ? 'is-invalid' : ''}`}
                  placeholder="Nhập lại mật khẩu ở trên"
                  value={formData.confirmPassword}
                  onChange={(e) =>
                    setFormData({ ...formData, confirmPassword: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  <EyeIcon visible={showConfirmPassword} />
                </button>
              </div>
              {passwordsMismatch && (
                <span className="field-hint-error">Mật khẩu nhập lại chưa khớp</span>
              )}
            </div>

            <div className="register-terms">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={formData.acceptTerms}
                  onChange={(e) =>
                    setFormData({ ...formData, acceptTerms: e.target.checked })
                  }
                />
                <span>Tôi đồng ý với điều khoản sử dụng nền tảng FL-3D Space</span>
              </label>
            </div>

            <button type="submit" className="btn-submit" disabled={isLoading}>
              {isLoading ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
            </button>
          </form>

          <div className="signup-prompt register-footer">
            <span>Đã có tài khoản?</span>
            <button type="button" className="signup-link" onClick={onSwitchToLogin}>
              Đăng nhập ngay
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
