-- Additive, rerunnable migration for existing MySQL databases.
-- Review this file against the target database before running it manually.
-- It is intentionally not invoked by the Flask application.

USE connect_us;

DELIMITER $$

DROP PROCEDURE IF EXISTS connect_us_migrate_maintenance_records$$

CREATE PROCEDURE connect_us_migrate_maintenance_records()
BEGIN
    DECLARE v_count INT DEFAULT 0;
    DECLARE v_maintenance_table_exists INT DEFAULT 0;
    DECLARE v_data_type VARCHAR(64);
    DECLARE v_column_type VARCHAR(64);
    DECLARE v_nullable VARCHAR(3);
    DECLARE v_engine VARCHAR(64);
    DECLARE v_delete_rule VARCHAR(30);
    DECLARE v_index_columns VARCHAR(255);

    SELECT COUNT(*) INTO v_count
    FROM information_schema.tables
    WHERE table_schema = DATABASE()
      AND table_name IN ('appliances', 'tasks');
    IF v_count <> 2 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Expected appliances and tasks tables in the selected database.';
    END IF;

    SELECT engine INTO v_engine
    FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_name = 'appliances';
    IF UPPER(COALESCE(v_engine, '')) <> 'INNODB' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'appliances must use InnoDB before maintenance migration.';
    END IF;

    SELECT engine INTO v_engine
    FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_name = 'tasks';
    IF UPPER(COALESCE(v_engine, '')) <> 'INNODB' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'tasks must use InnoDB before maintenance migration.';
    END IF;

    SELECT data_type, column_type INTO v_data_type, v_column_type
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'appliances'
      AND column_name = 'id';
    IF COALESCE(v_data_type, '') <> 'int'
        OR COALESCE(v_column_type, '') LIKE '%unsigned%' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'appliances.id must be a signed INT; migration stopped without changing records.';
    END IF;
    SELECT COUNT(*) INTO v_count
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'appliances'
      AND column_name = 'id'
      AND column_key = 'PRI'
      AND extra LIKE '%auto_increment%';
    IF v_count <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'appliances.id must be an AUTO_INCREMENT primary key.';
    END IF;

    SELECT MAX(data_type), MAX(column_type), MAX(is_nullable)
    INTO v_data_type, v_column_type, v_nullable
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'tasks'
      AND column_name = 'maintenance_id';
    IF v_column_type IS NOT NULL
        AND (
            v_data_type <> 'int'
            OR v_column_type LIKE '%unsigned%'
            OR v_nullable <> 'YES'
        ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Existing tasks.maintenance_id must be nullable INT.';
    END IF;
    IF v_column_type IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1
            FROM tasks
            WHERE maintenance_id IS NOT NULL
            GROUP BY maintenance_id
            HAVING COUNT(*) > 1
            LIMIT 1
        ) INTO v_count;
        IF v_count > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Duplicate task maintenance links exist; migration stopped.';
        END IF;
    END IF;

    SELECT COUNT(*) INTO v_maintenance_table_exists
    FROM information_schema.tables
    WHERE table_schema = DATABASE()
      AND table_name = 'maintenance_records';
    IF v_maintenance_table_exists > 0 THEN
        SELECT COUNT(*) INTO v_count
        FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'maintenance_records'
          AND column_name = 'appliance_id';
        IF v_count <> 1 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'maintenance_records.appliance_id is missing; migration stopped before table changes.';
        END IF;

        SELECT EXISTS (
            SELECT 1
            FROM maintenance_records mr
            LEFT JOIN appliances a ON a.id = mr.appliance_id
            WHERE a.id IS NULL
            LIMIT 1
        ) INTO v_count;
        IF v_count > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Orphan maintenance_records.appliance_id values exist; migration stopped before table changes.';
        END IF;
    END IF;

    IF v_maintenance_table_exists = 0 AND v_column_type IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1 FROM tasks WHERE maintenance_id IS NOT NULL
        ) INTO v_count;
        IF v_count > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Task links exist but maintenance_records is absent; migration stopped.';
        END IF;
    ELSEIF v_maintenance_table_exists > 0 AND v_column_type IS NOT NULL THEN
        SELECT EXISTS (
            SELECT 1
            FROM tasks t
            LEFT JOIN maintenance_records mr ON mr.id = t.maintenance_id
            WHERE t.maintenance_id IS NOT NULL AND mr.id IS NULL
        ) INTO v_count;
        IF v_count > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Orphan task maintenance links exist; migration stopped.';
        END IF;
    END IF;

    SELECT COUNT(*) INTO v_count
    FROM information_schema.tables
    WHERE table_schema = DATABASE()
      AND table_name = 'maintenance_records';
    IF v_count = 0 THEN
        CREATE TABLE maintenance_records (
            id INT AUTO_INCREMENT PRIMARY KEY,
            appliance_id INT NOT NULL,
            maintenance_type ENUM('Scheduled', 'Repair', 'Additional Service')
                NOT NULL DEFAULT 'Scheduled',
            source ENUM('automatic', 'manual') NOT NULL DEFAULT 'manual',
            maintenance_date DATE NOT NULL,
            status ENUM('Scheduled', 'Completed', 'Cancelled')
                NOT NULL DEFAULT 'Scheduled',
            completion_date DATE NULL,
            cost DECIMAL(10, 2) NULL,
            service_provider VARCHAR(160) DEFAULT '',
            notes TEXT,
            created_by INT NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                ON UPDATE CURRENT_TIMESTAMP,
            CONSTRAINT fk_maintenance_records_appliance
                FOREIGN KEY (appliance_id) REFERENCES appliances(id)
                ON DELETE RESTRICT,
            UNIQUE KEY uq_maintenance_records_schedule
                (appliance_id, maintenance_date, maintenance_type)
        ) ENGINE=InnoDB;
    END IF;

    SELECT engine INTO v_engine
    FROM information_schema.tables
    WHERE table_schema = DATABASE() AND table_name = 'maintenance_records';
    IF UPPER(COALESCE(v_engine, '')) <> 'INNODB' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'maintenance_records must use InnoDB.';
    END IF;

    SELECT column_type, is_nullable
    INTO v_column_type, v_nullable
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'maintenance_records'
      AND column_name = 'status';
    IF v_nullable <> 'NO'
        OR v_column_type NOT IN (
            'enum(''Scheduled'',''Completed'')',
            'enum(''Scheduled'',''Completed'',''Cancelled'')'
        ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'maintenance_records.status has an incompatible type or nullability.';
    END IF;
    SELECT COUNT(*) INTO v_count
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'maintenance_records'
      AND (
          (column_name = 'id' AND data_type = 'int'
              AND column_type NOT LIKE '%unsigned%' AND is_nullable = 'NO')
          OR (column_name = 'appliance_id' AND data_type = 'int'
              AND column_type NOT LIKE '%unsigned%' AND is_nullable = 'NO')
          OR (column_name = 'maintenance_type'
              AND column_type = 'enum(''Scheduled'',''Repair'',''Additional Service'')'
              AND is_nullable = 'NO')
          OR (column_name = 'source'
              AND column_type = 'enum(''automatic'',''manual'')'
              AND is_nullable = 'NO')
          OR (column_name = 'maintenance_date' AND column_type = 'date' AND is_nullable = 'NO')
          OR (column_name = 'status'
              AND column_type IN (
                  'enum(''Scheduled'',''Completed'')',
                  'enum(''Scheduled'',''Completed'',''Cancelled'')'
              )
              AND is_nullable = 'NO')
          OR (column_name = 'completion_date' AND column_type = 'date' AND is_nullable = 'YES')
          OR (column_name = 'cost' AND column_type = 'decimal(10,2)' AND is_nullable = 'YES')
          OR (column_name = 'service_provider'
              AND column_type = 'varchar(160)' AND is_nullable = 'YES')
          OR (column_name = 'notes' AND column_type = 'text' AND is_nullable = 'YES')
          OR (column_name = 'created_by' AND data_type = 'int'
              AND column_type NOT LIKE '%unsigned%' AND is_nullable = 'NO')
          OR (column_name = 'created_at' AND data_type = 'timestamp')
          OR (column_name = 'updated_at' AND data_type = 'timestamp')
      );
    IF v_count <> 13 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Existing maintenance_records columns are incompatible; migration stopped.';
    END IF;
    SELECT COUNT(*) INTO v_count
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'maintenance_records'
      AND column_name = 'id'
      AND column_key = 'PRI'
      AND extra LIKE '%auto_increment%';
    IF v_count <> 1 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'maintenance_records.id must be an AUTO_INCREMENT primary key.';
    END IF;

    SELECT COUNT(*) INTO v_count
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'maintenance_records'
      AND column_name IN ('created_at', 'updated_at')
      AND data_type = 'timestamp';
    IF v_count <> 2 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'maintenance_records timestamps must use TIMESTAMP.';
    END IF;
    SELECT EXISTS (
        SELECT 1
        FROM maintenance_records
        WHERE created_at IS NULL OR updated_at IS NULL
    ) INTO v_count;
    IF v_count > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'maintenance_records has NULL timestamps; timestamp normalization stopped.';
    END IF;
    ALTER TABLE maintenance_records
        MODIFY COLUMN status
            ENUM('Scheduled', 'Completed', 'Cancelled')
            NOT NULL DEFAULT 'Scheduled';
    ALTER TABLE maintenance_records
        MODIFY COLUMN created_at
            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        MODIFY COLUMN updated_at
            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            ON UPDATE CURRENT_TIMESTAMP;

    SELECT COUNT(*) INTO v_count
    FROM information_schema.key_column_usage
    WHERE table_schema = DATABASE()
      AND table_name = 'maintenance_records'
      AND column_name = 'appliance_id'
      AND referenced_table_name = 'appliances'
      AND referenced_column_name = 'id';
    SELECT MAX(rc.delete_rule) INTO v_delete_rule
    FROM information_schema.referential_constraints rc
    JOIN information_schema.key_column_usage kcu
      ON kcu.constraint_schema = rc.constraint_schema
     AND kcu.constraint_name = rc.constraint_name
     AND kcu.table_name = rc.table_name
    WHERE kcu.table_schema = DATABASE()
      AND kcu.table_name = 'maintenance_records'
      AND kcu.column_name = 'appliance_id'
      AND kcu.referenced_table_name = 'appliances'
      AND kcu.referenced_column_name = 'id';
    IF v_count = 0 THEN
        SELECT COUNT(*) INTO v_count
        FROM information_schema.table_constraints
        WHERE table_schema = DATABASE()
          AND table_name = 'maintenance_records'
          AND constraint_name = 'fk_maintenance_records_appliance';
        IF v_count > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Conflicting appliance FK name on maintenance_records.';
        END IF;
        ALTER TABLE maintenance_records
            ADD CONSTRAINT fk_maintenance_records_appliance
            FOREIGN KEY (appliance_id) REFERENCES appliances(id)
            ON DELETE RESTRICT;
    ELSEIF UPPER(COALESCE(v_delete_rule, '')) <> 'RESTRICT' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'The maintenance-to-appliance FK must use ON DELETE RESTRICT.';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM maintenance_records
        GROUP BY appliance_id, maintenance_date, maintenance_type
        HAVING COUNT(*) > 1
        LIMIT 1
    ) INTO v_count;
    IF v_count > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Duplicate maintenance schedule keys exist; unique index not added.';
    END IF;

    SELECT COUNT(*), GROUP_CONCAT(column_name ORDER BY seq_in_index)
    INTO v_count, v_index_columns
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'maintenance_records'
      AND index_name = 'uq_maintenance_records_schedule'
      AND non_unique = 0;
    IF v_count = 0 THEN
        ALTER TABLE maintenance_records
            ADD UNIQUE INDEX uq_maintenance_records_schedule
            (appliance_id, maintenance_date, maintenance_type);
    ELSEIF v_count <> 3
        OR v_index_columns <> 'appliance_id,maintenance_date,maintenance_type' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Existing maintenance schedule index has an incompatible definition.';
    END IF;

    SELECT MAX(data_type), MAX(column_type), MAX(is_nullable)
    INTO v_data_type, v_column_type, v_nullable
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = 'tasks'
      AND column_name = 'maintenance_id';
    IF v_column_type IS NULL THEN
        SET @maintenance_migration_sql =
            'ALTER TABLE tasks ADD COLUMN maintenance_id INT NULL';
        PREPARE maintenance_migration_stmt FROM @maintenance_migration_sql;
        EXECUTE maintenance_migration_stmt;
        DEALLOCATE PREPARE maintenance_migration_stmt;
        SET v_data_type = 'int';
        SET v_column_type = 'int';
        SET v_nullable = 'YES';
    ELSEIF v_data_type <> 'int'
        OR v_column_type LIKE '%unsigned%'
        OR v_nullable <> 'YES' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'tasks.maintenance_id must be nullable INT; migration stopped.';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM tasks
        WHERE maintenance_id IS NOT NULL
        GROUP BY maintenance_id
        HAVING COUNT(*) > 1
        LIMIT 1
    ) INTO v_count;
    IF v_count > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Duplicate tasks.maintenance_id values exist; unique index not added.';
    END IF;

    SELECT COUNT(*), GROUP_CONCAT(column_name ORDER BY seq_in_index)
    INTO v_count, v_index_columns
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = 'tasks'
      AND index_name = 'uq_tasks_maintenance_id'
      AND non_unique = 0;
    IF v_count = 0 THEN
        ALTER TABLE tasks
            ADD UNIQUE INDEX uq_tasks_maintenance_id (maintenance_id);
    ELSEIF v_count <> 1 OR v_index_columns <> 'maintenance_id' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Existing task maintenance index has an incompatible definition.';
    END IF;

    SELECT COUNT(*) INTO v_count
    FROM information_schema.key_column_usage
    WHERE table_schema = DATABASE()
      AND table_name = 'tasks'
      AND column_name = 'maintenance_id'
      AND referenced_table_name = 'maintenance_records'
      AND referenced_column_name = 'id';
    SELECT MAX(rc.delete_rule) INTO v_delete_rule
    FROM information_schema.referential_constraints rc
    JOIN information_schema.key_column_usage kcu
      ON kcu.constraint_schema = rc.constraint_schema
     AND kcu.constraint_name = rc.constraint_name
     AND kcu.table_name = rc.table_name
    WHERE kcu.table_schema = DATABASE()
      AND kcu.table_name = 'tasks'
      AND kcu.column_name = 'maintenance_id'
      AND kcu.referenced_table_name = 'maintenance_records'
      AND kcu.referenced_column_name = 'id';
    IF v_count = 0 THEN
        SELECT COUNT(*) INTO v_count
        FROM information_schema.table_constraints
        WHERE table_schema = DATABASE()
          AND table_name = 'tasks'
          AND constraint_name = 'fk_tasks_maintenance';
        IF v_count > 0 THEN
            SIGNAL SQLSTATE '45000'
                SET MESSAGE_TEXT = 'Conflicting maintenance FK name on tasks.';
        END IF;
        ALTER TABLE tasks
            ADD CONSTRAINT fk_tasks_maintenance
            FOREIGN KEY (maintenance_id) REFERENCES maintenance_records(id)
            ON DELETE SET NULL;
    ELSEIF UPPER(COALESCE(v_delete_rule, '')) <> 'SET NULL' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'The task-to-maintenance FK must use ON DELETE SET NULL.';
    END IF;
END$$

CALL connect_us_migrate_maintenance_records()$$
DROP PROCEDURE connect_us_migrate_maintenance_records$$

DELIMITER ;
