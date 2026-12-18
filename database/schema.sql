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

CREATE TABLE IF NOT EXISTS family_invitations (
    id INT AUTO_INCREMENT PRIMARY KEY,
    family_id INT NOT NULL,
    email VARCHAR(180) NOT NULL,
    invited_by INT NOT NULL,
    status ENUM('pending', 'accepted', 'cancelled') NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE,
    FOREIGN KEY (invited_by) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS emergency_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    family_id INT NOT NULL,
    user_id INT NULL,
    member_name VARCHAR(120) NOT NULL,
    relation VARCHAR(60) DEFAULT '',
    blood_group VARCHAR(10) NOT NULL,
    allergies TEXT,
    medications TEXT,
    medical_conditions TEXT,
    emergency_contact_name VARCHAR(120) NOT NULL,
    emergency_contact_relation VARCHAR(60) DEFAULT '',
    emergency_contact_phone VARCHAR(30) NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
);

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
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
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
    owner_name VARCHAR(120) DEFAULT '',
    expiry_date DATE NULL,
    cloud_link TEXT,
    notes TEXT,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (family_id) REFERENCES families(id) ON DELETE CASCADE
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
