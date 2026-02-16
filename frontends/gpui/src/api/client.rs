use anyhow::{Context, Result};
use reqwest::{header, Client, StatusCode};
use std::sync::{Arc, RwLock};

use crate::models::{ErrorResponse, LoginRequest, TokenResponse, User};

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

    /// Fetch the currently authenticated user's profile.
    pub async fn get_current_user(&self) -> Result<User> {
        self.get("/api/v1/users/me").await
    }

    /// Clear stored authentication tokens.
    pub fn logout(&self) {
        *self.access_token.write().unwrap() = None;
        *self.refresh_token.write().unwrap() = None;
    }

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
}
