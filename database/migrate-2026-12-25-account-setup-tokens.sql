-- Adds account_setup_tokens (the set-password links for members a family admin adds) to a MySQL
-- database created from schema.sql before this change. Run it once from the repository root:
--
--   mysql -u root -p < database/migrate-2026-12-25-account-setup-tokens.sql
--
-- It is safe to run again, and on a database created from the current schema.sql.
-- SQLite needs nothing: the app creates missing tables when it connects.

USE connect_us;

CREATE TABLE IF NOT EXISTS account_setup_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_account_setup_tokens_user (user_id),
    UNIQUE KEY uq_account_setup_tokens_hash (token_hash),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
