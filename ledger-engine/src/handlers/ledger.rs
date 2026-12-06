use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use chrono::{NaiveDate, NaiveDateTime};
use sqlx::{MySql, MySqlPool, Row, Transaction};
use std::sync::Arc;

use crate::{
    error::LedgerError,
    models::{
        AccountBalanceSnapshot, LockedAccount, OpeningBalanceRequest, RecordTransactionRequest,
        ReverseTransactionRequest, TransactionResult, TransactionType,
    },
    AppState,
};

async fn lock_account(
    tx: &mut Transaction<'_, MySql>,
    account_id: u64,
    user_id: u64,
) -> Result<LockedAccount, LedgerError> {
    let row = sqlx::query(
        r#"
        SELECT id, name, balance, is_active
        FROM accounts
        WHERE id = ? AND user_id = ?
        FOR UPDATE
        "#,
    )
    .bind(account_id)
    .bind(user_id)
    .fetch_optional(&mut **tx)
    .await?
    .ok_or_else(|| LedgerError::NotFound(format!("Rekening #{} tidak ditemukan.", account_id)))?;

    let account = LockedAccount {
        id: row.try_get("id")?,
        name: row.try_get("name")?,
        balance: row.try_get("balance")?,
        is_active: row.try_get::<bool, _>("is_active")?,
    };

    if !account.is_active {
        return Err(LedgerError::InactiveAccount(format!(
            "Rekening '{}' sedang nonaktif dan tidak dapat bertransaksi.",
            account.name
        )));
    }

    Ok(account)
}

/// Mengunci dua rekening dalam urutan ID menaik (ascending)
/// untuk mencegah deadlock saat dua transfer berlawanan arah terjadi bersamaan di TiDB.
async fn lock_two_accounts_ordered(
    tx: &mut Transaction<'_, MySql>,
    first_id: u64,
    second_id: u64,
    user_id: u64,
) -> Result<(LockedAccount, LockedAccount), LedgerError> {
    let (min_id, max_id) = if first_id < second_id {
        (first_id, second_id)
    } else {
        (second_id, first_id)
    };

    let rows = sqlx::query(
        r#"
        SELECT id, name, balance, is_active
        FROM accounts
        WHERE id IN (?, ?) AND user_id = ?
        ORDER BY id ASC
        FOR UPDATE
        "#,
    )
    .bind(min_id)
    .bind(max_id)
    .bind(user_id)
    .fetch_all(&mut **tx)
    .await?;

    if rows.len() != 2 {
        return Err(LedgerError::NotFound(
            "Rekening sumber atau tujuan tidak ditemukan.".to_string(),
        ));
    }

    let mut mapped: Vec<LockedAccount> = Vec::with_capacity(2);
    for row in rows {
        let acc = LockedAccount {
            id: row.try_get("id")?,
            name: row.try_get("name")?,
            balance: row.try_get("balance")?,
            is_active: row.try_get::<bool, _>("is_active")?,
        };
        if !acc.is_active {
            return Err(LedgerError::InactiveAccount(format!(
                "Rekening '{}' sedang nonaktif dan tidak dapat bertransaksi.",
                acc.name
            )));
        }
        mapped.push(acc);
    }

    let first = mapped
        .iter()
        .find(|a| a.id == first_id)
        .cloned()
        .ok_or_else(|| LedgerError::NotFound("Rekening sumber tidak ditemukan.".to_string()))?;
    let second = mapped
        .iter()
        .find(|a| a.id == second_id)
        .cloned()
        .ok_or_else(|| LedgerError::NotFound("Rekening tujuan tidak ditemukan.".to_string()))?;

    Ok((first, second))
}

async fn find_idempotent_transaction(
    pool: &MySqlPool,
    user_id: u64,
    idempotency_key: &str,
) -> Result<Option<TransactionResult>, LedgerError> {
    let row = sqlx::query(
        r#"
        SELECT id, user_id, account_id, to_account_id, category_id, `type`, amount,
               description, notes, transaction_date, status, idempotency_key, created_at
        FROM transactions
        WHERE user_id = ? AND idempotency_key = ?
        "#,
    )
    .bind(user_id)
    .bind(idempotency_key)
    .fetch_optional(pool)
    .await?;

    let Some(row) = row else {
        return Ok(None);
    };

    let account_id: u64 = row.try_get("account_id")?;
    let to_account_id: Option<u64> = row.try_get("to_account_id")?;
    let created_naive: NaiveDateTime = row.try_get("created_at")?;
    let mut balances = Vec::new();

    if let Some(bal) = sqlx::query_scalar::<_, i64>("SELECT balance FROM accounts WHERE id = ?")
        .bind(account_id)
        .fetch_optional(pool)
        .await?
    {
        balances.push(AccountBalanceSnapshot {
            account_id,
            balance: bal,
        });
    }

    if let Some(to_id) = to_account_id {
        if let Some(bal) =
            sqlx::query_scalar::<_, i64>("SELECT balance FROM accounts WHERE id = ?")
                .bind(to_id)
                .fetch_optional(pool)
                .await?
        {
            balances.push(AccountBalanceSnapshot {
                account_id: to_id,
                balance: bal,
            });
        }
    }

    Ok(Some(TransactionResult {
        id: row.try_get("id")?,
        user_id: row.try_get("user_id")?,
        account_id,
        to_account_id,
        category_id: row.try_get("category_id")?,
        tx_type: row.try_get("type")?,
        amount: row.try_get("amount")?,
        description: row.try_get("description")?,
        notes: row.try_get("notes")?,
        transaction_date: row.try_get("transaction_date")?,
        status: row.try_get("status")?,
        idempotency_key: row.try_get("idempotency_key")?,
        created_at: created_naive.and_utc(),
        idempotent_replay: true,
        balances,
    }))
}

async fn validate_category(
    tx: &mut Transaction<'_, MySql>,
    category_id: Option<u64>,
    user_id: u64,
    tx_type: &TransactionType,
) -> Result<(), LedgerError> {
    let Some(cat_id) = category_id else {
        if *tx_type != TransactionType::Transfer {
            return Err(LedgerError::Validation(
                "Kategori wajib dipilih untuk transaksi pemasukan atau pengeluaran.".to_string(),
            ));
        }
        return Ok(());
    };

    if *tx_type == TransactionType::Transfer {
        return Err(LedgerError::Validation(
            "Transaksi transfer tidak menggunakan kategori pengeluaran/pemasukan.".to_string(),
        ));
    }

    let expected_type = tx_type.as_str();
    let row = sqlx::query("SELECT `type` FROM categories WHERE id = ? AND user_id = ?")
        .bind(cat_id)
        .bind(user_id)
        .fetch_optional(&mut **tx)
        .await?
        .ok_or_else(|| LedgerError::NotFound("Kategori tidak ditemukan.".to_string()))?;

    let cat_type: String = row.try_get("type")?;
    if cat_type != expected_type {
        return Err(LedgerError::Validation(format!(
            "Tipe kategori ('{}') tidak sesuai dengan tipe transaksi ('{}').",
            cat_type, expected_type
        )));
    }

    Ok(())
}

async fn insert_ledger_entry(
    tx: &mut Transaction<'_, MySql>,
    user_id: u64,
    transaction_id: u64,
    account_id: u64,
    direction: &str,
    amount: i64,
    balance_before: i64,
    balance_after: i64,
) -> Result<(), LedgerError> {
    sqlx::query(
        r#"
        INSERT INTO ledger_entries
            (user_id, transaction_id, account_id, direction, amount, balance_before, balance_after, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())
        "#,
    )
    .bind(user_id)
    .bind(transaction_id)
    .bind(account_id)
    .bind(direction)
    .bind(amount)
    .bind(balance_before)
    .bind(balance_after)
    .execute(&mut **tx)
    .await?;

    Ok(())
}

fn is_duplicate_entry_err(err: &sqlx::Error) -> bool {
    if let sqlx::Error::Database(db_err) = err {
        let code = db_err.code();
        return code.as_deref() == Some("23000")
            || code.as_deref() == Some("1062")
            || db_err.message().contains("Duplicate entry");
    }
    false
}

pub async fn record_transaction(
    State(state): State<Arc<AppState>>,
    Json(req): Json<RecordTransactionRequest>,
) -> Result<(StatusCode, Json<TransactionResult>), LedgerError> {
    if req.amount <= 0 {
        return Err(LedgerError::Validation(
            "Nominal transaksi harus lebih dari 0.".to_string(),
        ));
    }

    let description = req.description.trim().to_string();
    if description.is_empty() {
        return Err(LedgerError::Validation(
            "Keterangan transaksi wajib diisi.".to_string(),
        ));
    }

    let clean_idem = req
        .idempotency_key
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);

    if let Some(ref key) = clean_idem {
        if let Some(existing) = find_idempotent_transaction(&state.db, req.user_id, key).await? {
            return Ok((StatusCode::OK, Json(existing)));
        }
    }

    let mut tx = state.db.begin().await?;

    validate_category(&mut tx, req.category_id, req.user_id, &req.tx_type).await?;

    let (balances, to_account_id) = match req.tx_type {
        TransactionType::Income => {
            let account = lock_account(&mut tx, req.account_id, req.user_id).await?;
            let new_balance = account
                .balance
                .checked_add(req.amount)
                .ok_or_else(|| LedgerError::Validation("Nominal melebihi batas maksimum.".to_string()))?;

            sqlx::query("UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?")
                .bind(new_balance)
                .bind(account.id)
                .execute(&mut *tx)
                .await?;

            (
                vec![(account.id, "credit", account.balance, new_balance)],
                None,
            )
        }
        TransactionType::Expense => {
            let account = lock_account(&mut tx, req.account_id, req.user_id).await?;
            if account.balance < req.amount {
                return Err(LedgerError::InsufficientBalance {
                    available: account.balance,
                    requested: req.amount,
                });
            }
            let new_balance = account.balance - req.amount;

            sqlx::query("UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?")
                .bind(new_balance)
                .bind(account.id)
                .execute(&mut *tx)
                .await?;

            (
                vec![(account.id, "debit", account.balance, new_balance)],
                None,
            )
        }
        TransactionType::Transfer => {
            let target_id = req.to_account_id.ok_or_else(|| {
                LedgerError::Validation("Rekening tujuan wajib dipilih untuk transfer.".to_string())
            })?;
            if target_id == req.account_id {
                return Err(LedgerError::Validation(
                    "Rekening asal dan tujuan tidak boleh sama.".to_string(),
                ));
            }

            let (source, target) =
                lock_two_accounts_ordered(&mut tx, req.account_id, target_id, req.user_id).await?;

            if source.balance < req.amount {
                return Err(LedgerError::InsufficientBalance {
                    available: source.balance,
                    requested: req.amount,
                });
            }

            let source_new = source.balance - req.amount;
            let target_new = target
                .balance
                .checked_add(req.amount)
                .ok_or_else(|| LedgerError::Validation("Nominal melebihi batas maksimum.".to_string()))?;

            sqlx::query("UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?")
                .bind(source_new)
                .bind(source.id)
                .execute(&mut *tx)
                .await?;

            sqlx::query("UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?")
                .bind(target_new)
                .bind(target.id)
                .execute(&mut *tx)
                .await?;

            (
                vec![
                    (source.id, "debit", source.balance, source_new),
                    (target.id, "credit", target.balance, target_new),
                ],
                Some(target.id),
            )
        }
    };

    let insert_res = sqlx::query(
        r#"
        INSERT INTO transactions
            (user_id, account_id, to_account_id, category_id, `type`, amount, description, notes,
             transaction_date, status, idempotency_key, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'posted', ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())
        "#,
    )
    .bind(req.user_id)
    .bind(req.account_id)
    .bind(to_account_id)
    .bind(req.category_id)
    .bind(req.tx_type.as_str())
    .bind(req.amount)
    .bind(&description)
    .bind(req.notes.as_deref())
    .bind(req.transaction_date)
    .bind(clean_idem.as_deref())
    .execute(&mut *tx)
    .await;

    let tx_id = match insert_res {
        Ok(res) => res.last_insert_id(),
        Err(ref err) if is_duplicate_entry_err(err) => {
            tx.rollback().await?;
            if let Some(ref key) = clean_idem {
                if let Some(existing) =
                    find_idempotent_transaction(&state.db, req.user_id, key).await?
                {
                    return Ok((StatusCode::OK, Json(existing)));
                }
            }
            return Err(LedgerError::Conflict(
                "Transaksi duplikat terdeteksi.".to_string(),
            ));
        }
        Err(err) => return Err(LedgerError::Database(err)),
    };

    let created_naive: NaiveDateTime =
        sqlx::query_scalar("SELECT created_at FROM transactions WHERE id = ?")
            .bind(tx_id)
            .fetch_one(&mut *tx)
            .await?;

    let mut snapshots = Vec::with_capacity(balances.len());
    for (acc_id, direction, before, after) in balances {
        insert_ledger_entry(
            &mut tx,
            req.user_id,
            tx_id,
            acc_id,
            direction,
            req.amount,
            before,
            after,
        )
        .await?;

        snapshots.push(AccountBalanceSnapshot {
            account_id: acc_id,
            balance: after,
        });
    }

    tx.commit().await?;

    Ok((
        StatusCode::CREATED,
        Json(TransactionResult {
            id: tx_id,
            user_id: req.user_id,
            account_id: req.account_id,
            to_account_id,
            category_id: req.category_id,
            tx_type: req.tx_type.as_str().to_string(),
            amount: req.amount,
            description,
            notes: req.notes,
            transaction_date: req.transaction_date,
            status: "posted".to_string(),
            idempotency_key: clean_idem,
            created_at: created_naive.and_utc(),
            idempotent_replay: false,
            balances: snapshots,
        }),
    ))
}

pub async fn record_opening_balance(
    State(state): State<Arc<AppState>>,
    Json(req): Json<OpeningBalanceRequest>,
) -> Result<(StatusCode, Json<TransactionResult>), LedgerError> {
    if req.amount <= 0 {
        return Err(LedgerError::Validation(
            "Saldo awal harus lebih dari 0.".to_string(),
        ));
    }

    let clean_idem = req
        .idempotency_key
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string);

    if let Some(ref key) = clean_idem {
        if let Some(existing) = find_idempotent_transaction(&state.db, req.user_id, key).await? {
            return Ok((StatusCode::OK, Json(existing)));
        }
    }

    let mut tx = state.db.begin().await?;
    let account = lock_account(&mut tx, req.account_id, req.user_id).await?;

    let new_balance = account
        .balance
        .checked_add(req.amount)
        .ok_or_else(|| LedgerError::Validation("Nominal saldo melebihi batas.".to_string()))?;

    sqlx::query("UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?")
        .bind(new_balance)
        .bind(account.id)
        .execute(&mut *tx)
        .await?;

    let description = req
        .description
        .unwrap_or_else(|| format!("Saldo awal rekening {}", account.name));

    let res = sqlx::query(
        r#"
        INSERT INTO transactions
            (user_id, account_id, to_account_id, category_id, `type`, amount, description, notes,
             transaction_date, status, idempotency_key, created_at, updated_at)
        VALUES (?, ?, NULL, NULL, 'opening_balance', ?, ?, NULL, ?, 'posted', ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())
        "#,
    )
    .bind(req.user_id)
    .bind(account.id)
    .bind(req.amount)
    .bind(&description)
    .bind(req.transaction_date)
    .bind(clean_idem.as_deref())
    .execute(&mut *tx)
    .await?;

    let tx_id = res.last_insert_id();
    let created_naive: NaiveDateTime =
        sqlx::query_scalar("SELECT created_at FROM transactions WHERE id = ?")
            .bind(tx_id)
            .fetch_one(&mut *tx)
            .await?;

    insert_ledger_entry(
        &mut tx,
        req.user_id,
        tx_id,
        account.id,
        "credit",
        req.amount,
        account.balance,
        new_balance,
    )
    .await?;

    tx.commit().await?;

    Ok((
        StatusCode::CREATED,
        Json(TransactionResult {
            id: tx_id,
            user_id: req.user_id,
            account_id: account.id,
            to_account_id: None,
            category_id: None,
            tx_type: "opening_balance".to_string(),
            amount: req.amount,
            description,
            notes: None,
            transaction_date: req.transaction_date,
            status: "posted".to_string(),
            idempotency_key: clean_idem,
            created_at: created_naive.and_utc(),
            idempotent_replay: false,
            balances: vec![AccountBalanceSnapshot {
                account_id: account.id,
                balance: new_balance,
            }],
        }),
    ))
}

pub async fn reverse_transaction(
    State(state): State<Arc<AppState>>,
    Path(transaction_id): Path<u64>,
    Json(req): Json<ReverseTransactionRequest>,
) -> Result<(StatusCode, Json<TransactionResult>), LedgerError> {
    let mut tx = state.db.begin().await?;

    let row = sqlx::query(
        r#"
        SELECT id, user_id, account_id, to_account_id, category_id, `type`, amount,
               description, transaction_date, status
        FROM transactions
        WHERE id = ? AND user_id = ?
        FOR UPDATE
        "#,
    )
    .bind(transaction_id)
    .bind(req.user_id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or_else(|| LedgerError::NotFound("Transaksi tidak ditemukan.".to_string()))?;

    let status: String = row.try_get("status")?;
    if status != "posted" {
        return Err(LedgerError::Conflict(
            "Transaksi ini sudah pernah dibatalkan/direversal.".to_string(),
        ));
    }

    let tx_type: String = row.try_get("type")?;
    if tx_type == "reversal" {
        return Err(LedgerError::Validation(
            "Transaksi reversal tidak dapat dibatalkan ulang.".to_string(),
        ));
    }

    let account_id: u64 = row.try_get("account_id")?;
    let to_account_id: Option<u64> = row.try_get("to_account_id")?;
    let category_id: Option<u64> = row.try_get("category_id")?;
    let amount: i64 = row.try_get("amount")?;
    let orig_desc: String = row.try_get("description")?;
    let orig_date: NaiveDate = row.try_get("transaction_date")?;

    let entries = match tx_type.as_str() {
        "income" | "opening_balance" => {
            let account = lock_account(&mut tx, account_id, req.user_id).await?;
            if account.balance < amount {
                return Err(LedgerError::InsufficientBalance {
                    available: account.balance,
                    requested: amount,
                });
            }
            let new_balance = account.balance - amount;
            sqlx::query("UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?")
                .bind(new_balance)
                .bind(account.id)
                .execute(&mut *tx)
                .await?;
            vec![(account.id, "debit", account.balance, new_balance)]
        }
        "expense" => {
            let account = lock_account(&mut tx, account_id, req.user_id).await?;
            let new_balance = account
                .balance
                .checked_add(amount)
                .ok_or_else(|| LedgerError::Validation("Nominal melebihi batas.".to_string()))?;
            sqlx::query("UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?")
                .bind(new_balance)
                .bind(account.id)
                .execute(&mut *tx)
                .await?;
            vec![(account.id, "credit", account.balance, new_balance)]
        }
        "transfer" => {
            let target_id = to_account_id.ok_or_else(|| {
                LedgerError::Validation("Data transfer tidak memiliki rekening tujuan.".to_string())
            })?;
            let (source, target) =
                lock_two_accounts_ordered(&mut tx, account_id, target_id, req.user_id).await?;
            if target.balance < amount {
                return Err(LedgerError::InsufficientBalance {
                    available: target.balance,
                    requested: amount,
                });
            }
            let source_new = source
                .balance
                .checked_add(amount)
                .ok_or_else(|| LedgerError::Validation("Nominal melebihi batas.".to_string()))?;
            let target_new = target.balance - amount;

            sqlx::query("UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?")
                .bind(source_new)
                .bind(source.id)
                .execute(&mut *tx)
                .await?;
            sqlx::query("UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?")
                .bind(target_new)
                .bind(target.id)
                .execute(&mut *tx)
                .await?;

            vec![
                (source.id, "credit", source.balance, source_new),
                (target.id, "debit", target.balance, target_new),
            ]
        }
        _ => {
            return Err(LedgerError::Validation(
                "Tipe transaksi tidak mendukung reversal.".to_string(),
            ))
        }
    };

    let reversal_desc = format!(
        "Pembatalan: {}{}",
        orig_desc,
        req.reason
            .as_deref()
            .filter(|r| !r.trim().is_empty())
            .map(|r| format!(" ({})", r.trim()))
            .unwrap_or_default()
    );

    let rev_res = sqlx::query(
        r#"
        INSERT INTO transactions
            (user_id, account_id, to_account_id, category_id, `type`, amount, description, notes,
             transaction_date, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'reversal', ?, ?, ?, ?, 'posted', UTC_TIMESTAMP(), UTC_TIMESTAMP())
        "#,
    )
    .bind(req.user_id)
    .bind(account_id)
    .bind(to_account_id)
    .bind(category_id)
    .bind(amount)
    .bind(&reversal_desc)
    .bind(req.reason.as_deref())
    .bind(orig_date)
    .execute(&mut *tx)
    .await?;

    let reversal_id = rev_res.last_insert_id();
    let created_naive: NaiveDateTime =
        sqlx::query_scalar("SELECT created_at FROM transactions WHERE id = ?")
            .bind(reversal_id)
            .fetch_one(&mut *tx)
            .await?;

    sqlx::query(
        r#"
        UPDATE transactions
        SET status = 'reversed', reversed_by_transaction_id = ?, updated_at = UTC_TIMESTAMP()
        WHERE id = ?
        "#,
    )
    .bind(reversal_id)
    .bind(transaction_id)
    .execute(&mut *tx)
    .await?;

    let mut snapshots = Vec::with_capacity(entries.len());
    for (acc_id, direction, before, after) in entries {
        insert_ledger_entry(
            &mut tx,
            req.user_id,
            reversal_id,
            acc_id,
            direction,
            amount,
            before,
            after,
        )
        .await?;

        snapshots.push(AccountBalanceSnapshot {
            account_id: acc_id,
            balance: after,
        });
    }

    tx.commit().await?;

    Ok((
        StatusCode::CREATED,
        Json(TransactionResult {
            id: reversal_id,
            user_id: req.user_id,
            account_id,
            to_account_id,
            category_id,
            tx_type: "reversal".to_string(),
            amount,
            description: reversal_desc,
            notes: req.reason,
            transaction_date: orig_date,
            status: "posted".to_string(),
            idempotency_key: None,
            created_at: created_naive.and_utc(),
            idempotent_replay: false,
            balances: snapshots,
        }),
    ))
}
