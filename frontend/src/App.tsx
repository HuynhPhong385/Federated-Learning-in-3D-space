import { useState } from 'react';
import { Login } from './pages/Login/Login';
import { Register } from './pages/Register/Register';
import { SimulationMonitor } from './pages/SimulationMonitor/SimulationMonitor';
import type { RegisteredAccount, UserSession } from './types/auth.types';

const ACCOUNTS_STORAGE_KEY = 'fl3d_registered_accounts';

function loadStoredAccounts(): RegisteredAccount[] {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RegisteredAccount[]) : [];
  } catch {
    return [];
  }
}

export function App() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [accounts, setAccounts] = useState<RegisteredAccount[]>(loadStoredAccounts);
  const [prefillUsername, setPrefillUsername] = useState('');
  const [loginNotice, setLoginNotice] = useState('');

  const handleRegisterSuccess = (newAccount: RegisteredAccount) => {
    const nextAccounts = [...accounts, newAccount];
    setAccounts(nextAccounts);
    try {
      window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(nextAccounts));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
    setPrefillUsername(newAccount.username);
    setLoginNotice(`Tạo tài khoản "${newAccount.username}" thành công! Vui lòng đăng nhập.`);
    setAuthView('login');
  };

  const handleUpdateProfile = (patch: { username: string; email?: string; clusterId: string }) => {
    if (!session) return { ok: false, message: 'Phiên đăng nhập không hợp lệ.' };

    const duplicate = accounts.some(
      (acc) =>
        acc.username.toLowerCase() === patch.username.toLowerCase() &&
        acc.username.toLowerCase() !== session.username.toLowerCase(),
    );
    if (duplicate) {
      return { ok: false, message: 'Tên đăng nhập này đã được sử dụng.' };
    }

    const nextAccounts = accounts.map((acc) =>
      acc.username.toLowerCase() === session.username.toLowerCase()
        ? {
            ...acc,
            username: patch.username,
            email: patch.email ?? acc.email,
            clusterId: patch.clusterId,
          }
        : acc,
    );
    setAccounts(nextAccounts);
    try {
      window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(nextAccounts));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }

    setSession({
      ...session,
      username: patch.username,
      email: patch.email,
      clusterId: patch.clusterId,
    });
    return { ok: true, message: 'Đã cập nhật thông tin tài khoản thành công.' };
  };

  const handleChangePassword = (currentPassword: string, newPassword: string) => {
    if (!session) return { ok: false, message: 'Phiên đăng nhập không hợp lệ.' };

    const matched = accounts.find(
      (acc) => acc.username.toLowerCase() === session.username.toLowerCase(),
    );
    if (!matched) {
      return {
        ok: false,
        message: 'Tài khoản đăng nhập nhanh/Google không có mật khẩu cục bộ để đổi.',
      };
    }
    if (matched.password !== currentPassword) {
      return { ok: false, message: 'Mật khẩu hiện tại không chính xác.' };
    }

    const nextAccounts = accounts.map((acc) =>
      acc.username.toLowerCase() === session.username.toLowerCase()
        ? { ...acc, password: newPassword }
        : acc,
    );
    setAccounts(nextAccounts);
    try {
      window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(nextAccounts));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
    return { ok: true, message: 'Đã đổi mật khẩu thành công.' };
  };

  if (!session) {
    if (authView === 'register') {
      return (
        <Register
          existingAccounts={accounts}
          onRegisterSuccess={handleRegisterSuccess}
          onGoogleRegister={(userData) => setSession(userData)}
          onSwitchToLogin={() => {
            setLoginNotice('');
            setAuthView('login');
          }}
        />
      );
    }

    return (
      <Login
        key={prefillUsername || 'login-default'}
        registeredAccounts={accounts}
        initialUsername={prefillUsername}
        noticeMessage={loginNotice}
        onLoginSuccess={(userData) => {
          setLoginNotice('');
          setSession(userData);
        }}
        onSwitchToRegister={() => {
          setLoginNotice('');
          setAuthView('register');
        }}
      />
    );
  }

  return (
    <SimulationMonitor
      session={session}
      onUpdateProfile={handleUpdateProfile}
      onChangePassword={handleChangePassword}
      onLogout={() => {
        setSession(null);
        setAuthView('login');
      }}
    />
  );
}

export default App;
