-- Adds tasks.completed_by (who marked a task done) to a MySQL database created from schema.sql
-- before 25 Dec 2026. Run it once from the repository root:
--
--   mysql -u root -p < database/migrate-2026-12-25-tasks-completed-by.sql
--
-- It is safe to run again, and on a database created from the current schema.sql: MySQL has no
-- ADD COLUMN IF NOT EXISTS, so the change runs only when the column is missing.
--
-- Tasks completed before this change keep completed_by NULL, because who completed them was never
-- recorded. The dashboard then says "“X” was completed" without a name.

USE connect_us;

SET @has_completed_by = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'tasks' AND COLUMN_NAME = 'completed_by'
);

-- One ALTER, so the column and its foreign key are added together or not at all.
SET @migration = IF(
    @has_completed_by = 0,
    'ALTER TABLE tasks
        ADD COLUMN completed_by INT NULL AFTER completed_at,
        ADD CONSTRAINT fk_tasks_completed_by
            FOREIGN KEY (completed_by) REFERENCES users(id) ON DELETE SET NULL',
    'DO 0'
);

PREPARE add_completed_by FROM @migration;
EXECUTE add_completed_by;
DEALLOCATE PREPARE add_completed_by;
