-- Connect.us MySQL Database Schema (Developer 1 Modules)
-- Modules: Authentication, Family Registration, Emergency Profiles, Tasks, Purchase Requests

CREATE DATABASE IF NOT EXISTS connect_us;
USE connect_us;

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(180) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verification_code VARCHAR(6),
    verification_expires_at DATETIME,
    verification_attempts INT NOT NULL DEFAULT 0,
    account_status VARCHAR(50) NOT NULL DEFAULT 'active',
    family_id INT NULL,
    role VARCHAR(40) NOT NULL DEFAULT 'Member',
    relation VARCHAR(60) DEFAULT '',
    phone VARCHAR(30) DEFAULT '',
    date_of_birth DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS families (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(255) DEFAULT '',
    city VARCHAR(100) DEFAULT '',
    invite_code VARCHAR(20) NOT NULL UNIQUE,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- The set-password link emailed to someone a family admin adds (not in the ERD; requested on 25 Dec 2026).
-- One live link per account: sending a new one replaces it. Only a SHA-256 hash of the link's token is stored.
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

-- One profile per person (ERD HAS_PROFILE 1:1). It belongs to the user, not the family,
-- so medical details leave with a member who is removed from the family.
CREATE TABLE IF NOT EXISTS emergency_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    blood_group VARCHAR(10) NOT NULL,
    allergies TEXT,
    medications TEXT,
    medical_conditions TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS emergency_contacts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    profile_id INT NOT NULL,
    contact_name VARCHAR(100) NOT NULL,
    contact_phone VARCHAR(20) NOT NULL,
    relationship VARCHAR(15) DEFAULT '',
    FOREIGN KEY (profile_id) REFERENCES emergency_profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS purchase_requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    family_id INT NOT NULL,
    item_name VARCHAR(200) NOT NULL,
    product_url TEXT,
    estimated_price DECIMAL(10, 2) NULL,
    priority VARCHAR(10) NOT NULL DEFAULT 'Medium',
    notes TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    requested_by INT NOT NULL,
    handled_by INT NULL,
    handled_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_purchase_requests_family_status (family_id, status),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (requested_by) REFERENCES users(id),
    FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS documents (
    id INT AUTO_INCREMENT PRIMARY KEY,
    family_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(60) NOT NULL DEFAULT 'Other',
    owner_id INT NULL,
    issue_date DATE NULL,
    expiry_date DATE NULL,
    cloud_link TEXT,
    notes TEXT,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS appliances (
    id INT AUTO_INCREMENT PRIMARY KEY,
    family_id INT NOT NULL,
    name VARCHAR(200) NOT NULL,
    brand_model VARCHAR(150) DEFAULT '',
    serial_number VARCHAR(100) DEFAULT '',
    purchase_date DATE NULL,
    warranty_end_date DATE NULL,
    amc_start_date DATE NULL,
    amc_end_date DATE NULL,
    notes TEXT,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS maintenance_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    appliance_id INT NOT NULL,
    maintenance_type VARCHAR(30) NOT NULL,
    maintenance_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Scheduled',
    completion_date DATE NULL,
    cost DECIMAL(10, 2) NULL,
    service_provider VARCHAR(160) DEFAULT '',
    contact_number VARCHAR(20) DEFAULT '',
    notes TEXT,
    created_by INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_maintenance_records_appliance (appliance_id, maintenance_date),
    CONSTRAINT fk_maintenance_records_appliance
        FOREIGN KEY (appliance_id) REFERENCES appliances(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    family_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    assigned_to INT NOT NULL,
    -- NULL for tasks the app creates itself (is_auto_generated).
    created_by INT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'Pending',
    priority VARCHAR(10) NOT NULL DEFAULT 'Medium',
    due_date DATE NULL,
    completed_at TIMESTAMP NULL,
    -- Who marked it done: the assignee, an admin, or the admin who recorded its maintenance visit.
    completed_by INT NULL,
    maintenance_id INT NULL,
    -- Renewal reminders: several over a document's life (one per expiry date), at most one open.
    document_id INT NULL,
    is_auto_generated BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    -- A maintenance record has at most one task over its life.
    UNIQUE KEY uq_tasks_maintenance_id (maintenance_id),
    KEY idx_tasks_family_due (family_id, due_date),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_to) REFERENCES users(id),
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_tasks_completed_by
        FOREIGN KEY (completed_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_tasks_document
        FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL,
    CONSTRAINT fk_tasks_maintenance
        FOREIGN KEY (maintenance_id) REFERENCES maintenance_records(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS events (
    id INT AUTO_INCREMENT PRIMARY KEY,
    family_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    event_type VARCHAR(60) NOT NULL DEFAULT 'Other',
    description TEXT,
    event_date DATE NOT NULL,
    -- 'HH:MM', or NULL for an all-day event.
    event_time VARCHAR(5) NULL,
    location VARCHAR(200) DEFAULT '',
    is_recurring_yearly BOOLEAN NOT NULL DEFAULT FALSE,
    related_user_id INT NULL,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_events_family_date (family_id, event_date),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (related_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS notifications (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Unread',
    -- The id of the record notification_type names; no FK, as it can point at several tables.
    reference_id INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP NULL,
    KEY idx_notifications_user_status (user_id, status),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS email_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    task_id INT NOT NULL,
    user_id INT NOT NULL,
    alert_type VARCHAR(100) NOT NULL,
    delivery_status VARCHAR(50) NOT NULL DEFAULT 'pending',
    -- When the last attempt went out; a retry of a failed alert updates this row.
    sent_at TIMESTAMP NULL,
    UNIQUE KEY uq_email_logs_alert (task_id, user_id, alert_type),
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
