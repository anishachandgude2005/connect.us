-- Additive, rerunnable migration for existing MySQL databases.
-- It is intentionally not invoked by the Flask application.
USE connect_us;

DELIMITER $$

DROP PROCEDURE IF EXISTS connect_us_migrate_maintenance_reminder_dismissal$$

CREATE PROCEDURE connect_us_migrate_maintenance_reminder_dismissal()
BEGIN
    DECLARE v_count INT DEFAULT 0;
    DECLARE v_data_type VARCHAR(64);
    DECLARE v_nullable VARCHAR(3);
    DECLARE v_default VARCHAR(64);

    SELECT COUNT(*) INTO v_count
    FROM information_schema.tables
    WHERE table_schema = DATABASE()
      AND table_name IN ('maintenance_records', 'tasks')
      AND UPPER(engine) = 'INNODB';
    IF v_count <> 2 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Expected maintenance_records and tasks to exist as InnoDB tables.';
    END IF;

    SELECT MAX(data_type), MAX(is_nullable), MAX(column_default)
    INTO v_data_type, v_nullable, v_default
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'maintenance_records'
      AND column_name = 'reminder_dismissed';

    IF v_data_type IS NULL THEN
        ALTER TABLE maintenance_records
            ADD COLUMN reminder_dismissed TINYINT(1) NOT NULL DEFAULT 0;
    ELSEIF v_data_type <> 'tinyint'
        OR v_nullable <> 'NO'
        OR COALESCE(v_default, '') <> '0' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'maintenance_records.reminder_dismissed has an incompatible definition.';
    END IF;
END$$

CALL connect_us_migrate_maintenance_reminder_dismissal()$$
DROP PROCEDURE connect_us_migrate_maintenance_reminder_dismissal$$

DELIMITER ;
