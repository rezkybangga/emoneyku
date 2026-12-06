use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde::Serialize;

#[derive(Debug, Serialize)]
pub struct ErrorBody {
    pub code: &'static str,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub available_balance: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub requested_amount: Option<i64>,
}

#[derive(Debug)]
pub enum LedgerError {
    Unauthorized(String),
    Validation(String),
    NotFound(String),
    InactiveAccount(String),
    InsufficientBalance {
        available: i64,
        requested: i64,
    },
    Conflict(String),
    Database(sqlx::Error),
}

impl From<sqlx::Error> for LedgerError {
    fn from(err: sqlx::Error) -> Self {
        Self::Database(err)
    }
}

impl IntoResponse for LedgerError {
    fn into_response(self) -> Response {
        match self {
            LedgerError::Unauthorized(message) => (
                StatusCode::UNAUTHORIZED,
                Json(ErrorBody {
                    code: "UNAUTHORIZED",
                    message,
                    available_balance: None,
                    requested_amount: None,
                }),
            )
                .into_response(),
            LedgerError::Validation(message) => (
                StatusCode::BAD_REQUEST,
                Json(ErrorBody {
                    code: "VALIDATION_ERROR",
                    message,
                    available_balance: None,
                    requested_amount: None,
                }),
            )
                .into_response(),
            LedgerError::NotFound(message) => (
                StatusCode::NOT_FOUND,
                Json(ErrorBody {
                    code: "NOT_FOUND",
                    message,
                    available_balance: None,
                    requested_amount: None,
                }),
            )
                .into_response(),
            LedgerError::InactiveAccount(message) => (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(ErrorBody {
                    code: "INACTIVE_ACCOUNT",
                    message,
                    available_balance: None,
                    requested_amount: None,
                }),
            )
                .into_response(),
            LedgerError::InsufficientBalance {
                available,
                requested,
            } => (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(ErrorBody {
                    code: "INSUFFICIENT_BALANCE",
                    message: format!(
                        "Saldo tidak mencukupi. Tersedia: Rp {}, dibutuhkan: Rp {}.",
                        available, requested
                    ),
                    available_balance: Some(available),
                    requested_amount: Some(requested),
                }),
            )
                .into_response(),
            LedgerError::Conflict(message) => (
                StatusCode::CONFLICT,
                Json(ErrorBody {
                    code: "CONFLICT",
                    message,
                    available_balance: None,
                    requested_amount: None,
                }),
            )
                .into_response(),
            LedgerError::Database(err) => {
                tracing::error!(error = ?err, "Database error in ledger engine");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(ErrorBody {
                        code: "DATABASE_ERROR",
                        message: "Terjadi kesalahan internal pada mesin transaksi.".to_string(),
                        available_balance: None,
                        requested_amount: None,
                    }),
                )
                    .into_response()
            }
        }
    }
}
