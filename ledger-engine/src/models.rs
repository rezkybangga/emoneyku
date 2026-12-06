use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};

#[derive(Debug, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TransactionType {
    Income,
    Expense,
    Transfer,
}

impl TransactionType {
    pub fn as_str(&self) -> &'static str {
        match self {
            TransactionType::Income => "income",
            TransactionType::Expense => "expense",
            TransactionType::Transfer => "transfer",
        }
    }
}

#[derive(Debug, Deserialize)]
pub struct RecordTransactionRequest {
    pub user_id: u64,
    pub account_id: u64,
    pub to_account_id: Option<u64>,
    pub category_id: Option<u64>,
    #[serde(rename = "type")]
    pub tx_type: TransactionType,
    pub amount: i64,
    pub description: String,
    pub notes: Option<String>,
    pub transaction_date: NaiveDate,
    pub idempotency_key: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct OpeningBalanceRequest {
    pub user_id: u64,
    pub account_id: u64,
    pub amount: i64,
    pub description: Option<String>,
    pub transaction_date: NaiveDate,
    pub idempotency_key: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ReverseTransactionRequest {
    pub user_id: u64,
    pub reason: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct AccountBalanceSnapshot {
    pub account_id: u64,
    pub balance: i64,
}

#[derive(Debug, Serialize)]
pub struct TransactionResult {
    pub id: u64,
    pub user_id: u64,
    pub account_id: u64,
    pub to_account_id: Option<u64>,
    pub category_id: Option<u64>,
    #[serde(rename = "type")]
    pub tx_type: String,
    pub amount: i64,
    pub description: String,
    pub notes: Option<String>,
    pub transaction_date: NaiveDate,
    pub status: String,
    pub idempotency_key: Option<String>,
    pub created_at: DateTime<Utc>,
    pub idempotent_replay: bool,
    pub balances: Vec<AccountBalanceSnapshot>,
}

#[derive(Debug, Clone)]
pub struct LockedAccount {
    pub id: u64,
    pub name: String,
    pub balance: i64,
    pub is_active: bool,
}
