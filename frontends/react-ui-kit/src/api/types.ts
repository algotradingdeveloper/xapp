// ---- Common ----

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ErrorResponse {
  type: string;
  title: string;
  status: number;
  detail?: string;
  errors?: Record<string, string[]>;
  traceId?: string;
}

// ---- Auth ----

export interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
  mfaRequired: boolean;
  mfaToken?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
  deviceInfo?: Record<string, unknown>;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  organizationName?: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface MfaVerifyRequest {
  mfaToken: string;
  code: string;
}

export interface MfaSetupResponse {
  secret: string;
  qrCodeUri: string;
}

// ---- User ----

export interface User {
  id: string;
  organizationId: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  isSuperAdmin: boolean;
  mfaEnabled: boolean;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  roleIds?: string[];
}

export interface UpdateUserRequest {
  firstName?: string;
  lastName?: string;
  email?: string;
  isActive?: boolean;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// ---- Organization ----

export interface Organization {
  id: string;
  name: string;
  slug: string;
  displayName: string;
  isActive: boolean;
  subscriptionTier: string;
  maxUsers: number;
  maxTeams: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrganizationRequest {
  name: string;
  displayName: string;
  subscriptionTier?: string;
  maxUsers?: number;
  maxTeams?: number;
}

export interface UpdateOrganizationRequest {
  displayName?: string;
  isActive?: boolean;
  subscriptionTier?: string;
  maxUsers?: number;
  maxTeams?: number;
}

// ---- Team ----

export interface Team {
  id: string;
  organizationId: string;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamMember {
  id: string;
  teamId: string;
  userId: string;
  role: string;
  joinedAt: string;
}

export interface CreateTeamRequest {
  name: string;
  description?: string;
}

export interface UpdateTeamRequest {
  name?: string;
  description?: string;
  isActive?: boolean;
}

export interface AddTeamMemberRequest {
  userId: string;
  role?: string;
}

// ---- Role ----

export interface Role {
  id: string;
  organizationId: string;
  name: string;
  description: string;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Permission {
  id: string;
  name: string;
  description: string;
  category: string;
}

export interface CreateRoleRequest {
  name: string;
  description?: string;
  permissionIds?: string[];
}

export interface UpdateRoleRequest {
  name?: string;
  description?: string;
}

// ---- Device ----

export interface Device {
  id: string;
  userId: string;
  name: string;
  deviceType: string;
  fingerprint: string;
  isTrusted: boolean;
  lastSeenAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDeviceRequest {
  name: string;
  deviceType: string;
  fingerprint: string;
}

export interface UpdateDeviceRequest {
  name?: string;
  isTrusted?: boolean;
}

// ---- API Key ----

export interface ApiKey {
  id: string;
  organizationId: string;
  name: string;
  prefix: string;
  scopes: string[];
  expiresAt: string | null;
  lastUsedAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface CreateApiKeyRequest {
  name: string;
  scopes: string[];
  expiresAt?: string;
}

export interface CreateApiKeyResponse {
  id: string;
  key: string;
  prefix: string;
  name: string;
  scopes: string[];
  expiresAt: string | null;
  createdAt: string;
}
