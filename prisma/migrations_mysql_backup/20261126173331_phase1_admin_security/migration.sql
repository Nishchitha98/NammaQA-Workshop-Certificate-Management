/*
  Warnings:

  - A unique constraint covering the columns `[phone]` on the table `users` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `certificates` ADD COLUMN `drive_file_id` VARCHAR(255) NULL,
    ADD COLUMN `email_attempts` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `email_error` TEXT NULL,
    ADD COLUMN `email_last_attempt_at` DATETIME(0) NULL,
    ADD COLUMN `email_message_id` VARCHAR(255) NULL,
    ADD COLUMN `email_status` VARCHAR(30) NOT NULL DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE `users` ADD COLUMN `role` ENUM('STUDENT', 'ADMIN') NOT NULL DEFAULT 'STUDENT';

-- CreateTable
CREATE TABLE `admin_audit_logs` (
    `audit_id` INTEGER NOT NULL AUTO_INCREMENT,
    `admin_user_id` INTEGER NOT NULL,
    `action` VARCHAR(100) NOT NULL,
    `entity_type` VARCHAR(100) NULL,
    `entity_id` INTEGER NULL,
    `details` TEXT NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `admin_audit_logs_admin_user_id_idx`(`admin_user_id`),
    INDEX `admin_audit_logs_created_at_idx`(`created_at`),
    PRIMARY KEY (`audit_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `users_phone_key` ON `users`(`phone`);
-- Resolve duplicate phone numbers before adding uniqueness.
-- Preserve every user account; clear duplicate phone values.

UPDATE users AS u
JOIN (
    SELECT
        phone,
        MIN(user_id) AS keep_user_id
    FROM users
    WHERE phone IS NOT NULL
      AND phone <> ''
    GROUP BY phone
    HAVING COUNT(*) > 1
) AS duplicates
ON u.phone = duplicates.phone
SET u.phone = NULL
WHERE u.user_id <> duplicates.keep_user_id;
-- AddForeignKey
ALTER TABLE `admin_audit_logs` ADD CONSTRAINT `admin_audit_logs_admin_user_id_fkey` FOREIGN KEY (`admin_user_id`) REFERENCES `users`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;
