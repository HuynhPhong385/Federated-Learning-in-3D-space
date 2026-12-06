export interface LoginCredentials {
  username: string;
  password: string;
  rememberMe: boolean;
}

export type UserRole = 'Admin' | 'Researcher';

export interface RegisterFormData {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

export interface RegisteredAccount {
  username: string;
  email: string;
  password: string;
  role: UserRole;
  clusterId: string;
}

export interface UserSession {
  username: string;
  email?: string;
  role: UserRole;
  clusterId: string;
}