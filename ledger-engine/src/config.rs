use std::env;

#[derive(Clone, Debug)]
pub struct AppConfig {
    pub host: String,
    pub port: u16,
    pub database_url: String,
    pub internal_secret: String,
}

impl AppConfig {
    pub fn from_env() -> Result<Self, String> {
        let host = env::var("HOST").unwrap_or_else(|_| "0.0.0.0".to_string());
        let port = env::var("PORT")
            .unwrap_or_else(|_| "8081".to_string())
            .parse::<u16>()
            .map_err(|_| "PORT harus berupa angka 1-65535".to_string())?;

        let database_url = env::var("DATABASE_URL")
            .map_err(|_| "DATABASE_URL wajib diisi".to_string())?;

        let internal_secret = env::var("LEDGER_INTERNAL_SECRET")
            .map_err(|_| "LEDGER_INTERNAL_SECRET wajib diisi".to_string())?;

        if internal_secret.len() < 16 {
            return Err("LEDGER_INTERNAL_SECRET minimal 16 karakter".to_string());
        }

        Ok(Self {
            host,
            port,
            database_url,
            internal_secret,
        })
    }
}
