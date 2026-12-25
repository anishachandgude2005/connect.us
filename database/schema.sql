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
    quantity INT NOT NULL DEFAULT 1,
    priority ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Medium',
    notes TEXT,
    status ENUM('Requested', 'Approved', 'Rejected', 'Ordered', 'Delivered') NOT NULL DEFAULT 'Requested',
    requested_by INT NOT NULL,
    requested_by_name VARCHAR(120) NOT NULL,
    reviewed_by_name VARCHAR(120) DEFAULT '',
    rejection_reason VARCHAR(255) DEFAULT '',
    tracking_note VARCHAR(255) DEFAULT '',
    expected_delivery DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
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
    purchase_date DATE NULL,
    warranty_end_date DATE NULL,
    amc_end_date DATE NULL,
    next_service_date DATE NULL,
    service_interval_days INT NULL,
    technician_name VARCHAR(120) DEFAULT '',
    technician_phone VARCHAR(30) DEFAULT '',
    notes TEXT,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS maintenance_records (
    id INT AUTO_INCREMENT PRIMARY KEY,
    appliance_id INT NOT NULL,
    maintenance_type ENUM('Scheduled', 'Repair', 'Additional Service') NOT NULL DEFAULT 'Scheduled',
    source ENUM('automatic', 'manual') NOT NULL DEFAULT 'manual',
    maintenance_date DATE NOT NULL,
    status ENUM('Scheduled', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Scheduled',
    reminder_dismissed TINYINT(1) NOT NULL DEFAULT 0,
    completion_date DATE NULL,
    cost DECIMAL(10, 2) NULL,
    service_provider VARCHAR(160) DEFAULT '',
    notes TEXT,
    created_by INT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_maintenance_records_schedule (
        appliance_id, maintenance_date, maintenance_type
    ),
    CONSTRAINT fk_maintenance_records_appliance
        FOREIGN KEY (appliance_id) REFERENCES appliances(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tasks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    family_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    assigned_to INT NULL,
    assigned_name VARCHAR(120) DEFAULT '',
    created_by INT NOT NULL,
    status ENUM('Pending', 'In Progress', 'Completed') NOT NULL DEFAULT 'Pending',
    priority ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Medium',
    category VARCHAR(60) DEFAULT 'Household',
    due_date DATE NULL,
    maintenance_id INT NULL,
    -- Renewal reminders: several over a document's life (one per expiry date), at most one open.
    document_id INT NULL,
    is_auto_generated BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_tasks_maintenance_id (maintenance_id),
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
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
    event_time VARCHAR(20) DEFAULT '',
    location VARCHAR(200) DEFAULT '',
    is_recurring_yearly BOOLEAN NOT NULL DEFAULT FALSE,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);
