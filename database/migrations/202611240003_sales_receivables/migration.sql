-- AlterTable
ALTER TABLE `documents` MODIFY `type` ENUM('SALE', 'SALE_REFUND', 'PURCHASE', 'STOCK_OPENING', 'CONSUMPTION', 'PURCHASE_RETURN') NOT NULL;

-- AlterTable
ALTER TABLE `stock_movements` MODIFY `type` ENUM('SALE', 'SALE_REFUND', 'PURCHASE', 'STOCK_OPENING', 'CONSUMPTION', 'PURCHASE_RETURN') NOT NULL;

-- CreateTable
CREATE TABLE `sales_fee_groups` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `channel` VARCHAR(60) NOT NULL,
    `rule_id` CHAR(36) NOT NULL,
    `period_key` VARCHAR(10) NOT NULL,
    `snapshot` JSON NOT NULL,
    `gross` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `refunds` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `charge` DECIMAL(18, 2) NOT NULL DEFAULT 0,

    UNIQUE INDEX `sales_fee_groups_org_id_store_id_id_key`(`org_id`, `store_id`, `id`),
    UNIQUE INDEX `sales_fee_groups_store_id_channel_rule_id_period_key_key`(`store_id`, `channel`, `rule_id`, `period_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sales_sources` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `business_date` DATE NOT NULL,
    `channel` VARCHAR(60) NOT NULL,
    `mode` VARCHAR(10) NOT NULL,
    `group_id` CHAR(36) NOT NULL,

    UNIQUE INDEX `sales_sources_org_id_store_id_id_key`(`org_id`, `store_id`, `id`),
    UNIQUE INDEX `sales_sources_store_id_business_date_channel_key`(`store_id`, `business_date`, `channel`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sales_receivables` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `group_id` CHAR(36) NOT NULL,
    `booking_month` CHAR(7) NOT NULL,
    `gross` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `refunds` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `fee` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `expected` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `version` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `sales_receivables_org_id_store_id_id_key`(`org_id`, `store_id`, `id`),
    UNIQUE INDEX `sales_receivables_group_id_booking_month_key`(`group_id`, `booking_month`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sales_postings` (
    `document_id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `source_id` CHAR(36) NOT NULL,
    `source_document_id` CHAR(36) NULL,
    `receivable_id` CHAR(36) NOT NULL,
    `business_date` DATE NOT NULL,
    `gross` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `refunds` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `fee` DECIMAL(18, 2) NOT NULL,
    `expected` DECIMAL(18, 2) NOT NULL,
    `snapshot` JSON NOT NULL,

    INDEX `sales_postings_org_id_store_id_business_date_document_id_idx`(`org_id`, `store_id`, `business_date`, `document_id`),
    INDEX `sales_postings_source_document_id_idx`(`source_document_id`),
    UNIQUE INDEX `sales_postings_org_id_store_id_document_id_key`(`org_id`, `store_id`, `document_id`),
    PRIMARY KEY (`document_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sales_fee_groups` ADD CONSTRAINT `sales_fee_groups_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_sources` ADD CONSTRAINT `sales_sources_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_sources` ADD CONSTRAINT `sales_sources_org_id_store_id_group_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `group_id`) REFERENCES `sales_fee_groups`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_receivables` ADD CONSTRAINT `sales_receivables_org_id_store_id_group_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `group_id`) REFERENCES `sales_fee_groups`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_postings` ADD CONSTRAINT `sales_postings_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_postings` ADD CONSTRAINT `sales_postings_org_id_store_id_source_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `source_document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_postings` ADD CONSTRAINT `sales_postings_org_id_store_id_source_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `source_id`) REFERENCES `sales_sources`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_postings` ADD CONSTRAINT `sales_postings_org_id_store_id_receivable_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `receivable_id`) REFERENCES `sales_receivables`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

