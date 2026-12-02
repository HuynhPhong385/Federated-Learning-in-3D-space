export interface LoginCredentials {
  username: string;
  password: string;
  rememberMe: boolean;
}

export interface UserSession {
  username: string;
  role: 'Admin' | 'Researcher';
  clusterId: string;
}