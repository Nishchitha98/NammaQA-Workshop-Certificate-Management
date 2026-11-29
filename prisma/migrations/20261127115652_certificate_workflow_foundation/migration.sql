-- DropForeignKey
ALTER TABLE `certificates` DROP FOREIGN KEY `certificates_registration_id_fkey`;

-- DropForeignKey
ALTER TABLE `registrations` DROP FOREIGN KEY `registrations_user_id_fkey`;

-- DropForeignKey
ALTER TABLE `registrations` DROP FOREIGN KEY `registrations_workshop_id_fkey`;

-- DropIndex
DROP INDEX `registrations_workshop_id_fkey` ON `registrations`;

-- AlterTable
ALTER TABLE `certificates` ADD COLUMN `approval_status` VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    ADD COLUMN `approved_at` DATETIME(0) NULL,
    ADD COLUMN `approved_by` INTEGER NULL,
    ADD COLUMN `generation_status` VARCHAR(30) NOT NULL DEFAULT 'PENDING';

-- Preserve the generation state of existing certificates.
UPDATE `certificates`
SET `generation_status` = 'GENERATED';

-- Previously emailed certificates are already approved.
UPDATE `certificates`
SET `approval_status` = 'APPROVED'
WHERE `email_status` = 'SENT';

-- AddForeignKey
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `registrations` ADD CONSTRAINT `registrations_workshop_id_fkey` FOREIGN KEY (`workshop_id`) REFERENCES `workshops`(`workshop_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `certificates` ADD CONSTRAINT `certificates_registration_id_fkey` FOREIGN KEY (`registration_id`) REFERENCES `registrations`(`registration_id`) ON DELETE RESTRICT ON UPDATE CASCADE;
