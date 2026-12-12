-- AlterTable
ALTER TABLE `lessons` ADD COLUMN `author_notes` TEXT NULL,
    ADD COLUMN `hidden` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `next_button` ENUM('course_default', 'always', 'after_all_blocks', 'hidden') NOT NULL DEFAULT 'course_default';
