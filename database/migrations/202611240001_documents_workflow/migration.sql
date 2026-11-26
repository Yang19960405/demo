-- CreateTable
CREATE TABLE `workflow_policies` (
    `org_id` CHAR(36) NOT NULL,
    `allow_owner_self_review` BOOLEAN NOT NULL DEFAULT true,
    `version` INTEGER NOT NULL DEFAULT 1,

    PRIMARY KEY (`org_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `store_periods` (
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `month` CHAR(7) NOT NULL,
    `closed` BOOLEAN NOT NULL DEFAULT false,
    `version` INTEGER NOT NULL DEFAULT 1,

    PRIMARY KEY (`store_id`, `month`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `documents` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `author_user_id` CHAR(36) NOT NULL,
    `type` ENUM('PURCHASE', 'STOCK_OPENING', 'CONSUMPTION', 'PURCHASE_RETURN') NOT NULL,
    `status` ENUM('DRAFT', 'SUBMITTED', 'RETURNED', 'POSTED') NOT NULL DEFAULT 'DRAFT',
    `version` INTEGER NOT NULL DEFAULT 1,
    `business_date` DATE NULL,
    `total` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `payload` JSON NOT NULL,
    `calendar_snapshot` JSON NULL,
    `return_reason` VARCHAR(500) NOT NULL DEFAULT '',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `posted_at` DATETIME(3) NULL,

    INDEX `documents_org_id_store_id_status_id_idx`(`org_id`, `store_id`, `status`, `id`),
    INDEX `documents_author_user_id_status_idx`(`author_user_id`, `status`),
    UNIQUE INDEX `documents_org_id_store_id_id_key`(`org_id`, `store_id`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `document_commands` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `document_id` CHAR(36) NOT NULL,
    `request_id` CHAR(36) NOT NULL,
    `digest` CHAR(64) NOT NULL,
    `action` VARCHAR(20) NOT NULL,

    UNIQUE INDEX `document_commands_org_id_request_id_key`(`org_id`, `request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `document_audits` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `document_id` CHAR(36) NOT NULL,
    `actor_user_id` CHAR(36) NOT NULL,
    `actor_name` VARCHAR(80) NOT NULL DEFAULT '微信成员',
    `action` VARCHAR(20) NOT NULL,
    `from_status` ENUM('DRAFT', 'SUBMITTED', 'RETURNED', 'POSTED') NOT NULL,
    `to_status` ENUM('DRAFT', 'SUBMITTED', 'RETURNED', 'POSTED') NOT NULL,
    `version` INTEGER NOT NULL,
    `reason` VARCHAR(500) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `document_audits_org_id_store_id_document_id_created_at_idx`(`org_id`, `store_id`, `document_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `private_attachments` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `document_id` CHAR(36) NOT NULL,
    `object_key` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `mime` VARCHAR(32) NOT NULL,
    `bytes` INTEGER NOT NULL,
    `sha256` CHAR(64) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `private_attachments_object_key_key`(`object_key`),
    INDEX `private_attachments_org_id_store_id_document_id_idx`(`org_id`, `store_id`, `document_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `workflow_policies` ADD CONSTRAINT `workflow_policies_org_id_fkey` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `store_periods` ADD CONSTRAINT `store_periods_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `documents_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `documents_author_user_id_fkey` FOREIGN KEY (`author_user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `document_commands` ADD CONSTRAINT `document_commands_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `document_audits` ADD CONSTRAINT `document_audits_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `private_attachments` ADD CONSTRAINT `private_attachments_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE documents ADD CONSTRAINT documents_total_nonnegative CHECK (total >= 0);
ALTER TABLE private_attachments ADD CONSTRAINT attachment_size_valid CHECK (bytes > 0 AND bytes <= 5242880);
