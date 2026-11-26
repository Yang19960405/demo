-- CreateTable
CREATE TABLE `export_tasks` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `creator_id` CHAR(36) NOT NULL,
    `creator_membership_id` CHAR(36) NOT NULL,
    `request_id` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,
    `format` VARCHAR(4) NOT NULL,
    `status` VARCHAR(10) NOT NULL DEFAULT 'PENDING',
    `criteria` JSON NOT NULL,
    `requirements` JSON NOT NULL,
    `snapshot` JSON NULL,
    `snapshot_digest` CHAR(64) NOT NULL,
    `object_key` VARCHAR(80) NULL,
    `sha256` CHAR(64) NULL,
    `bytes` INTEGER NOT NULL DEFAULT 0,
    `row_count` INTEGER NOT NULL DEFAULT 0,
    `error` VARCHAR(200) NOT NULL DEFAULT '',
    `last_retry_id` CHAR(36) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completed_at` DATETIME(3) NULL,
    `expires_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `export_tasks_object_key_key`(`object_key`),
    INDEX `export_tasks_org_id_creator_id_id_idx`(`org_id`, `creator_id`, `id`),
    INDEX `export_tasks_expires_at_status_idx`(`expires_at`, `status`),
    UNIQUE INDEX `export_tasks_org_id_request_id_key`(`org_id`, `request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `export_download_tickets` (
    `id` CHAR(36) NOT NULL,
    `task_id` CHAR(36) NOT NULL,
    `token_digest` CHAR(64) NOT NULL,
    `expires_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `export_download_tickets_token_digest_key`(`token_digest`),
    INDEX `export_download_tickets_expires_at_idx`(`expires_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `export_tasks` ADD CONSTRAINT `export_tasks_org_id_fkey` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `export_tasks` ADD CONSTRAINT `export_tasks_creator_id_fkey` FOREIGN KEY (`creator_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `export_tasks` ADD CONSTRAINT `export_tasks_org_id_creator_membership_id_fkey` FOREIGN KEY (`org_id`, `creator_membership_id`) REFERENCES `memberships`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `export_download_tickets` ADD CONSTRAINT `export_download_tickets_task_id_fkey` FOREIGN KEY (`task_id`) REFERENCES `export_tasks`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- No READY metadata may pretend a missing object/hash is a generated file.
ALTER TABLE export_tasks ADD CONSTRAINT export_format_valid CHECK (format IN ('XLSX','CSV'));
ALTER TABLE export_tasks ADD CONSTRAINT export_status_valid CHECK (status IN ('PENDING','READY','FAILED','EXPIRED'));
ALTER TABLE export_tasks ADD CONSTRAINT export_size_nonnegative CHECK (bytes >= 0 AND row_count >= 0);
ALTER TABLE export_tasks ADD CONSTRAINT export_ready_has_file CHECK (status <> 'READY' OR (object_key IS NOT NULL AND sha256 IS NOT NULL AND bytes > 0));
