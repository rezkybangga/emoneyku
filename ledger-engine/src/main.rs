mod config;
mod error;
mod handlers;
mod models;

use axum::{
    extract::{Request, State},
    middleware::{self, Next},
    response::Response,
    routing::{get, post},
    Router,
};
use sqlx::mysql::{MySqlConnectOptions, MySqlPoolOptions};
use std::{net::SocketAddr, str::FromStr, sync::Arc, time::Duration};
use tower_http::trace::TraceLayer;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

use crate::{config::AppConfig, error::LedgerError};

pub struct AppState {
    pub db: sqlx::MySqlPool,
    pub config: AppConfig,
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

async fn verify_internal_secret(
    State(state): State<Arc<AppState>>,
    request: Request,
    next: Next,
) -> Result<Response, LedgerError> {
    let provided = request
        .headers()
        .get("x-ledger-secret")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");

    if !constant_time_eq(provided.as_bytes(), state.config.internal_secret.as_bytes()) {
        return Err(LedgerError::Unauthorized(
            "Kredensial mesin transaksi tidak valid.".to_string(),
        ));
    }

    Ok(next.run(request).await)
}

#[tokio::main]
async fn main() {
    let _ = dotenvy::dotenv();

    tracing_subscriber::registry()
        .with(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "info,emoneyku_ledger_engine=debug".into()),
        )
        .with(tracing_subscriber::fmt::layer())
        .init();

    let config = AppConfig::from_env().expect("Konfigurasi ledger engine tidak valid");

    let connect_options = MySqlConnectOptions::from_str(&config.database_url)
        .expect("Format DATABASE_URL TiDB/MySQL tidak valid");

    let db = MySqlPoolOptions::new()
        .max_connections(25)
        .acquire_timeout(Duration::from_secs(10))
        .connect_with(connect_options)
        .await
        .expect("Gagal terhubung ke TiDB Cloud / MySQL");

    let addr: SocketAddr = format!("{}:{}", config.host, config.port)
        .parse()
        .expect("Alamat bind server tidak valid");

    let state = Arc::new(AppState { db, config });

    let protected_routes = Router::new()
        .route("/api/v1/ledger/transactions", post(handlers::ledger::record_transaction))
        .route(
            "/api/v1/ledger/opening-balance",
            post(handlers::ledger::record_opening_balance),
        )
        .route(
            "/api/v1/ledger/transactions/:id/reverse",
            post(handlers::ledger::reverse_transaction),
        )
        .route_layer(middleware::from_fn_with_state(
            state.clone(),
            verify_internal_secret,
        ));

    let app = Router::new()
        .route("/health", get(handlers::health::health_check))
        .merge(protected_routes)
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    tracing::info!("emoneyku Rust Ledger Engine (TiDB/MySQL) berjalan di http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Gagal membuka port TCP");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("Server ledger engine berhenti dengan error");
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
    tracing::info!("Menerima sinyal shutdown, menghentikan ledger engine...");
}
