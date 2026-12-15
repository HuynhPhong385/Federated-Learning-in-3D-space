import { useState, type FormEvent } from 'react';
import type { LoginCredentials, RegisteredAccount, UserSession } from '../../types/auth.types';
import { AuthVisualPanel, BrandMarkIcon, GoogleColorIcon } from './AuthVisualPanel';
import './Login.css';

interface LoginProps {
  onLoginSuccess: (session: UserSession) => void;
  onSwitchToRegister: () => void;
  registeredAccounts?: RegisteredAccount[];
  initialUsername?: string;
  noticeMessage?: string;
}

export function Login({
  onLoginSuccess,
  onSwitchToRegister,
  registeredAccounts = [],
  initialUsername = '',
  noticeMessage = '',
}: LoginProps) {
  const [formData, setFormData] = useState<LoginCredentials>({
    username: initialUsername,
    password: '',
    rememberMe: true,
  });
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    const identifier = formData.username.trim();
    if (!identifier) {
      setError('Vui lòng nhập tên đăng nhập hoặc địa chỉ email của bạn.');
      return;
    }

    if (formData.password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }

    const matchedAccount = registeredAccounts.find(
      (acc) =>
        acc.username.toLowerCase() === identifier.toLowerCase() ||
        acc.email.toLowerCase() === identifier.toLowerCase(),
    );

    if (matchedAccount && matchedAccount.password !== formData.password) {
      setError('Mật khẩu không chính xác. Vui lòng thử lại.');
      return;
    }

    setIsLoading(true);

    window.setTimeout(() => {
      setIsLoading(false);
      if (matchedAccount) {
        onLoginSuccess({
          username: matchedAccount.username,
          email: matchedAccount.email,
          role: matchedAccount.role,
          clusterId: matchedAccount.clusterId,
        });
      } else {
        onLoginSuccess({
          username: identifier,
          role: 'Researcher',
          clusterId: 'FL-CLUSTER-01',
        });
      }
    }, 500);
  };

  const handleGoogleLogin = () => {
    setIsLoading(true);
    window.setTimeout(() => {
      setIsLoading(false);
      onLoginSuccess({
        username: 'researcher@gmail.com',
        email: 'researcher@gmail.com',
        role: 'Researcher',
        clusterId: 'FL-CLUSTER-01',
      });
    }, 500);
  };

  return (
    <div className="login-wrapper">
      {/* Cột trái: Minh họa Isometric đa thiết bị */}
      <AuthVisualPanel />

      {/* Cột phải: Biểu mẫu đăng nhập */}
      <section className="login-form-panel">
        <div className="login-card">
          <BrandMarkIcon />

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
            <GoogleColorIcon />
            <span>Continue with Google</span>
          </button>

          <div className="auth-divider">
            <span>or Sign in with Email</span>
          </div>

          {noticeMessage && !error && <div className="success-banner">{noticeMessage}</div>}
          {error && <div className="error-banner">{error}</div>}

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label htmlFor="email">Email / Username</label>
              <input
                id="email"
                type="text"
                autoComplete="username"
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
                autoComplete="current-password"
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
            <button type="button" className="signup-link" onClick={onSwitchToRegister}>
              Create an account
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}