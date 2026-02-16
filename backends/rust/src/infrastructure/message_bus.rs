use async_nats::Client as NatsClient;
use tracing::info;

use crate::core::config::NatsConfig;
use crate::core::errors::AppError;

/// Wrapper around the NATS client providing topic-based publish/subscribe
/// for inter-service event communication.
#[derive(Clone)]
pub struct MessageBus {
    client: NatsClient,
}

impl MessageBus {
    /// Connect to the NATS server described by `cfg`.
    pub async fn new(cfg: &NatsConfig) -> Result<Self, AppError> {
        info!(url = %cfg.url, "Connecting to NATS");
        let client = async_nats::connect(&cfg.url)
            .await
            .map_err(|e| AppError::Internal(format!("NATS connection error: {e}")))?;
        info!("NATS connection established");
        Ok(Self { client })
    }

    /// Publish a message to the given subject.
    pub async fn publish(&self, subject: &str, payload: &[u8]) -> Result<(), AppError> {
        self.client
            .publish(subject.into(), payload.into())
            .await
            .map_err(|e| AppError::Internal(format!("NATS publish error: {e}")))?;
        Ok(())
    }

    /// Publish a serialisable event as JSON to the given subject.
    pub async fn publish_event<T: serde::Serialize>(
        &self,
        subject: &str,
        event: &T,
    ) -> Result<(), AppError> {
        let payload = serde_json::to_vec(event)
            .map_err(|e| AppError::Internal(format!("Event serialization error: {e}")))?;
        self.publish(subject, &payload).await
    }

    /// Subscribe to a subject and return a message stream.
    pub async fn subscribe(
        &self,
        subject: &str,
    ) -> Result<async_nats::Subscriber, AppError> {
        self.client
            .subscribe(subject.into())
            .await
            .map_err(|e| AppError::Internal(format!("NATS subscribe error: {e}")))
    }

    /// Get the underlying NATS client.
    pub fn client(&self) -> &NatsClient {
        &self.client
    }
}
