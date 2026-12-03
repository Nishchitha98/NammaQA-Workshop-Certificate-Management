-- AlterTable
ALTER TABLE `users` ADD COLUMN `college_name` VARCHAR(255) NULL,
    ADD COLUMN `current_semester` INTEGER NULL,
    ADD COLUMN `department` VARCHAR(255) NULL;
