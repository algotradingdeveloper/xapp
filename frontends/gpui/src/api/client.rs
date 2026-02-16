use anyhow::{Context, Result};
use reqwest::{header, Client, StatusCode};
use std::sync::{Arc, RwLock};

use crate::models::{
    ApiKey, ApiKeyCreated, CreateApiKeyRequest, CreateDeviceRequest, CreateRoleRequest,
    CreateTeamRequest, Device, ErrorResponse, LoginRequest, Organization, Role, Team,
    TokenResponse, UpdateDeviceRequest, UpdateRoleRequest, UpdateTeamRequest, User,
};

/// HTTP client for interacting with the EAF API.
#[derive(Clone)]
pub struct ApiClient {
    client: Client,
    base_url: String,
    access_token: Arc<RwLock<Option<String>>>,
    refresh_token: Arc<RwLock<Option<String>>>,
}

impl ApiClient {
    /// Create a new API client targeting the given base URL.
    pub fn new(base_url: impl Into<String>) -> Result<Self> {
        let client = Client::builder()
            .timeout(std::time::Duration::from_secs(30))
            .build()
            .context("Failed to build HTTP client")?;

        Ok(Self {
            client,
            base_url: base_url.into().trim_end_matches('/').to_string(),
            access_token: Arc::new(RwLock::new(None)),
            refresh_token: Arc::new(RwLock::new(None)),
        })
    }

    /// Store access and refresh tokens (used after login success).
    pub fn set_tokens(&self, access_token: &str, refresh_token: &str) {
        *self.access_token.write().unwrap() = Some(access_token.to_string());
        *self.refresh_token.write().unwrap() = Some(refresh_token.to_string());
    }

    /// Authenticate with email and password.
    pub async fn login(&self, email: &str, password: &str) -> Result<TokenResponse> {
        let url = format!("{}/api/v1/auth/login", self.base_url);
        let payload = LoginRequest {
            email: email.to_string(),
            password: password.to_string(),
        };

        let response = self
            .client
            .post(&url)
            .json(&payload)
            .send()
            .await
            .context("Failed to send login request")?;

        if !response.status().is_success() {
            let status = response.status();
            let error: ErrorResponse = response
                .json()
                .await
                .unwrap_or(ErrorResponse {
                    r#type: "error".into(),
                    title: format!("HTTP {}", status.as_u16()),
                    status: status.as_u16(),
                    detail: None,
                    trace_id: None,
                });
            anyhow::bail!(
                "Login failed ({}): {}",
                error.status,
                error.detail.unwrap_or(error.title)
            );
        }

        let tokens: TokenResponse = response
            .json()
            .await
            .context("Failed to parse login response")?;

        // Store tokens
        if !tokens.mfa_required {
            *self.access_token.write().unwrap() = Some(tokens.access_token.clone());
            *self.refresh_token.write().unwrap() = Some(tokens.refresh_token.clone());
        }

        Ok(tokens)
    }

    /// Refresh the access token using the stored refresh token.
    pub async fn refresh_tokens(&self) -> Result<TokenResponse> {
        let rt = self
            .refresh_token
            .read()
            .unwrap()
            .clone()
            .context("No refresh token available")?;

        let url = format!("{}/api/v1/auth/refresh", self.base_url);
        let response = self
            .client
            .post(&url)
            .json(&serde_json::json!({ "refreshToken": rt }))
            .send()
            .await
            .context("Failed to send refresh request")?;

        if !response.status().is_success() {
            anyhow::bail!("Token refresh failed with status {}", response.status());
        }

        let tokens: TokenResponse = response.json().await?;
        *self.access_token.write().unwrap() = Some(tokens.access_token.clone());
        *self.refresh_token.write().unwrap() = Some(tokens.refresh_token.clone());

        Ok(tokens)
    }

    /// Clear stored authentication tokens.
    pub fn logout(&self) {
        *self.access_token.write().unwrap() = None;
        *self.refresh_token.write().unwrap() = None;
    }

    // ── Generic HTTP methods ────────────────────────────────────────────

    /// Perform an authenticated GET request and deserialize the response.
    pub async fn get<T: serde::de::DeserializeOwned>(&self, path: &str) -> Result<T> {
        let url = format!("{}{}", self.base_url, path);
        let mut request = self.client.get(&url);

        if let Some(token) = self.access_token.read().unwrap().as_ref() {
            request = request.header(header::AUTHORIZATION, format!("Bearer {}", token));
        }

        let response = request.send().await.context("GET request failed")?;

        // Attempt token refresh on 401
        if response.status() == StatusCode::UNAUTHORIZED {
            if self.refresh_tokens().await.is_ok() {
                let token = self.access_token.read().unwrap().clone().unwrap_or_default();
                let retry = self
                    .client
                    .get(&url)
                    .header(header::AUTHORIZATION, format!("Bearer {}", token))
                    .send()
                    .await
                    .context("Retry GET request failed")?;

                if retry.status().is_success() {
                    return retry.json().await.context("Failed to parse response");
                }
            }
            anyhow::bail!("Authentication failed");
        }

        if !response.status().is_success() {
            anyhow::bail!("Request failed with status {}", response.status());
        }

        response.json().await.context("Failed to parse response")
    }

    /// Perform an authenticated POST request.
    pub async fn post<T: serde::de::DeserializeOwned, B: serde::Serialize>(
        &self,
        path: &str,
        body: &B,
    ) -> Result<T> {
        let url = format!("{}{}", self.base_url, path);
        let mut request = self.client.post(&url).json(body);

        if let Some(token) = self.access_token.read().unwrap().as_ref() {
            request = request.header(header::AUTHORIZATION, format!("Bearer {}", token));
        }

        let response = request.send().await.context("POST request failed")?;

        if !response.status().is_success() {
            anyhow::bail!("Request failed with status {}", response.status());
        }

        response.json().await.context("Failed to parse response")
    }

    /// Perform an authenticated PUT request.
    pub async fn put<T: serde::de::DeserializeOwned, B: serde::Serialize>(
        &self,
        path: &str,
        body: &B,
    ) -> Result<T> {
        let url = format!("{}{}", self.base_url, path);
        let mut request = self.client.put(&url).json(body);

        if let Some(token) = self.access_token.read().unwrap().as_ref() {
            request = request.header(header::AUTHORIZATION, format!("Bearer {}", token));
        }

        let response = request.send().await.context("PUT request failed")?;

        if !response.status().is_success() {
            anyhow::bail!("Request failed with status {}", response.status());
        }

        response.json().await.context("Failed to parse response")
    }

    /// Perform an authenticated DELETE request (returns no body).
    pub async fn delete(&self, path: &str) -> Result<()> {
        let url = format!("{}{}", self.base_url, path);
        let mut request = self.client.delete(&url);

        if let Some(token) = self.access_token.read().unwrap().as_ref() {
            request = request.header(header::AUTHORIZATION, format!("Bearer {}", token));
        }

        let response = request.send().await.context("DELETE request failed")?;

        if !response.status().is_success() {
            anyhow::bail!("Request failed with status {}", response.status());
        }

        Ok(())
    }

    // ── Users ───────────────────────────────────────────────────────────

    /// Fetch the currently authenticated user's profile.
    pub async fn get_current_user(&self) -> Result<User> {
        self.get("/api/v1/users/me").await
    }

    /// List users with pagination.
    pub async fn list_users(&self, page: u32, page_size: u32) -> Result<serde_json::Value> {
        self.get(&format!(
            "/api/v1/users?page={}&pageSize={}",
            page, page_size
        ))
        .await
    }

    /// Get a user by ID.
    pub async fn get_user(&self, id: &str) -> Result<User> {
        self.get(&format!("/api/v1/users/{}", id)).await
    }

    /// Create a new user.
    pub async fn create_user(&self, body: &serde_json::Value) -> Result<User> {
        self.post("/api/v1/users", body).await
    }

    /// Update an existing user.
    pub async fn update_user(&self, id: &str, body: &serde_json::Value) -> Result<User> {
        self.put(&format!("/api/v1/users/{}", id), body).await
    }

    /// Delete a user.
    pub async fn delete_user(&self, id: &str) -> Result<()> {
        self.delete(&format!("/api/v1/users/{}", id)).await
    }

    // ── Organizations ───────────────────────────────────────────────────

    /// List organizations with pagination.
    pub async fn list_organizations(
        &self,
        page: u32,
        page_size: u32,
    ) -> Result<serde_json::Value> {
        self.get(&format!(
            "/api/v1/organizations?page={}&pageSize={}",
            page, page_size
        ))
        .await
    }

    /// Get an organization by ID.
    pub async fn get_organization(&self, id: &str) -> Result<Organization> {
        self.get(&format!("/api/v1/organizations/{}", id)).await
    }

    /// Create a new organization.
    pub async fn create_organization(
        &self,
        body: &serde_json::Value,
    ) -> Result<Organization> {
        self.post("/api/v1/organizations", body).await
    }

    /// Update an existing organization.
    pub async fn update_organization(
        &self,
        id: &str,
        body: &serde_json::Value,
    ) -> Result<Organization> {
        self.put(&format!("/api/v1/organizations/{}", id), body)
            .await
    }

    /// Delete an organization.
    pub async fn delete_organization(&self, id: &str) -> Result<()> {
        self.delete(&format!("/api/v1/organizations/{}", id)).await
    }

    // ── Teams ───────────────────────────────────────────────────────────

    /// List teams with pagination.
    pub async fn list_teams(&self, page: u32, page_size: u32) -> Result<serde_json::Value> {
        self.get(&format!(
            "/api/v1/teams?page={}&pageSize={}",
            page, page_size
        ))
        .await
    }

    /// Get a team by ID.
    pub async fn get_team(&self, id: &str) -> Result<Team> {
        self.get(&format!("/api/v1/teams/{}", id)).await
    }

    /// Create a new team.
    pub async fn create_team(&self, body: &CreateTeamRequest) -> Result<Team> {
        self.post("/api/v1/teams", body).await
    }

    /// Update an existing team.
    pub async fn update_team(&self, id: &str, body: &UpdateTeamRequest) -> Result<Team> {
        self.put(&format!("/api/v1/teams/{}", id), body).await
    }

    /// Delete a team.
    pub async fn delete_team(&self, id: &str) -> Result<()> {
        self.delete(&format!("/api/v1/teams/{}", id)).await
    }

    // ── Devices ─────────────────────────────────────────────────────────

    /// List devices with pagination.
    pub async fn list_devices(&self, page: u32, page_size: u32) -> Result<serde_json::Value> {
        self.get(&format!(
            "/api/v1/devices?page={}&pageSize={}",
            page, page_size
        ))
        .await
    }

    /// Get a device by ID.
    pub async fn get_device(&self, id: &str) -> Result<Device> {
        self.get(&format!("/api/v1/devices/{}", id)).await
    }

    /// Register a new device.
    pub async fn create_device(&self, body: &CreateDeviceRequest) -> Result<Device> {
        self.post("/api/v1/devices", body).await
    }

    /// Update an existing device.
    pub async fn update_device(&self, id: &str, body: &UpdateDeviceRequest) -> Result<Device> {
        self.put(&format!("/api/v1/devices/{}", id), body).await
    }

    /// Delete a device.
    pub async fn delete_device(&self, id: &str) -> Result<()> {
        self.delete(&format!("/api/v1/devices/{}", id)).await
    }

    /// Trust a device.
    pub async fn trust_device(&self, id: &str) -> Result<serde_json::Value> {
        self.post(&format!("/api/v1/devices/{}/trust", id), &serde_json::json!({}))
            .await
    }

    /// Revoke trust from a device.
    pub async fn revoke_device_trust(&self, id: &str) -> Result<serde_json::Value> {
        self.post(
            &format!("/api/v1/devices/{}/revoke", id),
            &serde_json::json!({}),
        )
        .await
    }

    // ── Roles ───────────────────────────────────────────────────────────

    /// List roles with pagination.
    pub async fn list_roles(&self, page: u32, page_size: u32) -> Result<serde_json::Value> {
        self.get(&format!(
            "/api/v1/roles?page={}&pageSize={}",
            page, page_size
        ))
        .await
    }

    /// Get a role by ID.
    pub async fn get_role(&self, id: &str) -> Result<Role> {
        self.get(&format!("/api/v1/roles/{}", id)).await
    }

    /// Create a new role.
    pub async fn create_role(&self, body: &CreateRoleRequest) -> Result<Role> {
        self.post("/api/v1/roles", body).await
    }

    /// Update an existing role.
    pub async fn update_role(&self, id: &str, body: &UpdateRoleRequest) -> Result<Role> {
        self.put(&format!("/api/v1/roles/{}", id), body).await
    }

    /// Delete a role.
    pub async fn delete_role(&self, id: &str) -> Result<()> {
        self.delete(&format!("/api/v1/roles/{}", id)).await
    }

    /// List permissions for a role.
    pub async fn get_role_permissions(&self, role_id: &str) -> Result<serde_json::Value> {
        self.get(&format!("/api/v1/roles/{}/permissions", role_id))
            .await
    }

    /// Assign a permission to a role.
    pub async fn assign_role_permission(
        &self,
        role_id: &str,
        permission_id: &str,
    ) -> Result<serde_json::Value> {
        self.post(
            &format!("/api/v1/roles/{}/permissions", role_id),
            &serde_json::json!({ "permissionId": permission_id }),
        )
        .await
    }

    /// Remove a permission from a role.
    pub async fn remove_role_permission(
        &self,
        role_id: &str,
        permission_id: &str,
    ) -> Result<()> {
        self.delete(&format!(
            "/api/v1/roles/{}/permissions/{}",
            role_id, permission_id
        ))
        .await
    }

    /// List all available permissions.
    pub async fn list_permissions(
        &self,
        page: u32,
        page_size: u32,
    ) -> Result<serde_json::Value> {
        self.get(&format!(
            "/api/v1/permissions?page={}&pageSize={}",
            page, page_size
        ))
        .await
    }

    // ── API Keys ────────────────────────────────────────────────────────

    /// List API keys with pagination.
    pub async fn list_api_keys(
        &self,
        page: u32,
        page_size: u32,
    ) -> Result<serde_json::Value> {
        self.get(&format!(
            "/api/v1/api-keys?page={}&pageSize={}",
            page, page_size
        ))
        .await
    }

    /// Get an API key by ID.
    pub async fn get_api_key(&self, id: &str) -> Result<ApiKey> {
        self.get(&format!("/api/v1/api-keys/{}", id)).await
    }

    /// Create a new API key. The full key is returned only in this response.
    pub async fn create_api_key(&self, body: &CreateApiKeyRequest) -> Result<ApiKeyCreated> {
        self.post("/api/v1/api-keys", body).await
    }

    /// Delete an API key.
    pub async fn delete_api_key(&self, id: &str) -> Result<()> {
        self.delete(&format!("/api/v1/api-keys/{}", id)).await
    }

    /// Revoke an API key.
    pub async fn revoke_api_key(&self, id: &str) -> Result<serde_json::Value> {
        self.post(
            &format!("/api/v1/api-keys/{}/revoke", id),
            &serde_json::json!({}),
        )
        .await
    }

    /// Regenerate an API key. The new full key is returned only in this response.
    pub async fn regenerate_api_key(&self, id: &str) -> Result<ApiKeyCreated> {
        self.post(
            &format!("/api/v1/api-keys/{}/regenerate", id),
            &serde_json::json!({}),
        )
        .await
    }
}
