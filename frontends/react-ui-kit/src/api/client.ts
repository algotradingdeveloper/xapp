import type { ErrorResponse, TokenResponse, RefreshTokenRequest } from "./types";

export interface ApiClientConfig {
  baseUrl: string;
  getAccessToken: () => string | null;
  getRefreshToken: () => string | null;
  onTokenRefreshed: (tokens: TokenResponse) => void;
  onAuthError: () => void;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly body: ErrorResponse | null;

  constructor(status: number, body: ErrorResponse | null, message?: string) {
    super(message || body?.title || `HTTP ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Fetch-based API client with automatic auth header injection and token refresh.
 */
export class ApiClient {
  private config: ApiClientConfig;
  private refreshPromise: Promise<TokenResponse> | null = null;

  constructor(config: ApiClientConfig) {
    this.config = config;
  }

  private get baseUrl(): string {
    return this.config.baseUrl.replace(/\/+$/, "");
  }

  private async refreshToken(): Promise<TokenResponse> {
    const refreshToken = this.config.getRefreshToken();
    if (!refreshToken) {
      throw new ApiError(401, null, "No refresh token available");
    }

    const body: RefreshTokenRequest = { refreshToken };
    const response = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      this.config.onAuthError();
      throw new ApiError(response.status, null, "Token refresh failed");
    }

    const tokens: TokenResponse = await response.json();
    this.config.onTokenRefreshed(tokens);
    return tokens;
  }

  private async getValidAccessToken(): Promise<string | null> {
    const token = this.config.getAccessToken();
    return token;
  }

  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers = new Headers(options.headers);

    if (!headers.has("Content-Type") && options.body) {
      headers.set("Content-Type", "application/json");
    }

    const accessToken = await this.getValidAccessToken();
    if (accessToken) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    let response = await fetch(url, { ...options, headers });

    // If 401, attempt a single token refresh and retry
    if (response.status === 401 && accessToken) {
      try {
        // Deduplicate concurrent refresh requests
        if (!this.refreshPromise) {
          this.refreshPromise = this.refreshToken();
        }
        const tokens = await this.refreshPromise;
        this.refreshPromise = null;

        headers.set("Authorization", `Bearer ${tokens.accessToken}`);
        response = await fetch(url, { ...options, headers });
      } catch {
        this.refreshPromise = null;
        this.config.onAuthError();
        throw new ApiError(401, null, "Authentication failed");
      }
    }

    if (!response.ok) {
      let errorBody: ErrorResponse | null = null;
      try {
        errorBody = await response.json();
      } catch {
        // response may not have JSON body
      }
      throw new ApiError(response.status, errorBody);
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  }

  async get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: "GET" });
  }

  async post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "PUT",
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "PATCH",
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async delete<T = void>(path: string): Promise<T> {
    return this.request<T>(path, { method: "DELETE" });
  }
}

// Singleton factory
let clientInstance: ApiClient | null = null;

export function createApiClient(config: ApiClientConfig): ApiClient {
  clientInstance = new ApiClient(config);
  return clientInstance;
}

export function getApiClient(): ApiClient {
  if (!clientInstance) {
    throw new Error(
      "ApiClient has not been initialized. Call createApiClient() first."
    );
  }
  return clientInstance;
}
