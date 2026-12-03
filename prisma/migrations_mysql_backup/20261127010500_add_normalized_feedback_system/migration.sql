-- DropForeignKey
ALTER TABLE `feedback` DROP FOREIGN KEY `feedback_question_id_fkey`;

-- AlterTable
ALTER TABLE `feedback` DROP COLUMN `comments`,
    ADD COLUMN `category_snapshot` VARCHAR(100) NULL,
    ADD COLUMN `question_text_snapshot` VARCHAR(500) NOT NULL,
    ADD COLUMN `submission_id` INTEGER NOT NULL;

-- AlterTable
ALTER TABLE `feedback_questions` ADD COLUMN `category` VARCHAR(100) NOT NULL DEFAULT 'General',
    ADD COLUMN `display_order` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `updated_at` DATETIME(0) NOT NULL,
    ADD COLUMN `workshop_id` INTEGER NOT NULL;

-- CreateTable
CREATE TABLE `feedback_submissions` (
    `submission_id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `workshop_id` INTEGER NOT NULL,
    `remarks` TEXT NULL,
    `submitted_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `feedback_submissions_workshop_id_idx`(`workshop_id`),
    UNIQUE INDEX `feedback_submissions_user_id_workshop_id_key`(`user_id`, `workshop_id`),
    PRIMARY KEY (`submission_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `feedback_submission_id_question_id_key` ON `feedback`(`submission_id`, `question_id`);

-- CreateIndex
CREATE INDEX `feedback_questions_workshop_id_is_active_display_order_idx` ON `feedback_questions`(`workshop_id`, `is_active`, `display_order`);

-- AddForeignKey
ALTER TABLE `feedback_questions` ADD CONSTRAINT `feedback_questions_workshop_id_fkey` FOREIGN KEY (`workshop_id`) REFERENCES `workshops`(`workshop_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `feedback_submissions` ADD CONSTRAINT `feedback_submissions_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `feedback_submissions` ADD CONSTRAINT `feedback_submissions_workshop_id_fkey` FOREIGN KEY (`workshop_id`) REFERENCES `workshops`(`workshop_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `feedback` ADD CONSTRAINT `feedback_submission_id_fkey` FOREIGN KEY (`submission_id`) REFERENCES `feedback_submissions`(`submission_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `feedback` ADD CONSTRAINT `feedback_question_id_fkey` FOREIGN KEY (`question_id`) REFERENCES `feedback_questions`(`question_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- RenameIndex
ALTER TABLE `feedback` RENAME INDEX `feedback_question_id_fkey` TO `feedback_question_id_idx`;

-- RenameIndex
ALTER TABLE `feedback` RENAME INDEX `feedback_workshop_id_fkey` TO `feedback_workshop_id_idx`;

