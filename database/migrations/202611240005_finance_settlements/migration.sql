-- AlterTable
ALTER TABLE `payments` ADD COLUMN `account_name` VARCHAR(60) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE `expense_payments` ADD COLUMN `account_name` VARCHAR(60) NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE `account_openings` (
    `account_id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `business_date` DATE NOT NULL,
    `reason` VARCHAR(500) NOT NULL,
    `request_id` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    UNIQUE INDEX `account_openings_org_id_request_id_key`(`org_id`, `request_id`),
    UNIQUE INDEX `account_openings_org_id_store_id_account_id_key`(`org_id`, `store_id`, `account_id`),
    PRIMARY KEY (`account_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `market_settlements` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `business_date` DATE NOT NULL,
    `expected` DECIMAL(18, 2) NOT NULL,
    `expected_fee` DECIMAL(18, 2) NOT NULL,
    `actual_fee` DECIMAL(18, 2) NOT NULL,
    `adjustment` DECIMAL(18, 2) NOT NULL,
    `final_expected` DECIMAL(18, 2) NOT NULL,
    `received` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `balance` DECIMAL(18, 2) NOT NULL,
    `snapshot` JSON NOT NULL,
    `reason` VARCHAR(500) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `request_id` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    INDEX `market_settlements_org_id_store_id_business_date_id_idx`(`org_id`, `store_id`, `business_date`, `id`),
    UNIQUE INDEX `market_settlements_org_id_store_id_id_key`(`org_id`, `store_id`, `id`),
    UNIQUE INDEX `market_settlements_org_id_request_id_key`(`org_id`, `request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `market_settlement_lines` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `settlement_id` CHAR(36) NOT NULL,
    `receivable_id` CHAR(36) NOT NULL,
    `source_version` INTEGER NOT NULL,
    `gross` DECIMAL(18, 2) NOT NULL,
    `refunds` DECIMAL(18, 2) NOT NULL,
    `fee` DECIMAL(18, 2) NOT NULL,
    `expected` DECIMAL(18, 2) NOT NULL,

    INDEX `market_settlement_lines_org_id_store_id_receivable_id_idx`(`org_id`, `store_id`, `receivable_id`),
    UNIQUE INDEX `market_settlement_lines_receivable_id_source_version_key`(`receivable_id`, `source_version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `settlement_adjustments` (
    `settlement_id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `business_date` DATE NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `details` JSON NOT NULL,
    `reason` VARCHAR(500) NOT NULL,

    INDEX `settlement_adjustments_org_id_store_id_business_date_idx`(`org_id`, `store_id`, `business_date`),
    UNIQUE INDEX `settlement_adjustments_org_id_store_id_settlement_id_key`(`org_id`, `store_id`, `settlement_id`),
    PRIMARY KEY (`settlement_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `market_cash` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `account_id` CHAR(36) NOT NULL,
    `account_name` VARCHAR(60) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `business_date` DATE NOT NULL,
    `note` VARCHAR(500) NOT NULL,
    `request_id` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    INDEX `market_cash_org_id_store_id_account_id_business_date_idx`(`org_id`, `store_id`, `account_id`, `business_date`),
    UNIQUE INDEX `market_cash_org_id_store_id_id_key`(`org_id`, `store_id`, `id`),
    UNIQUE INDEX `market_cash_org_id_request_id_key`(`org_id`, `request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `market_cash_allocations` (
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `cash_id` CHAR(36) NOT NULL,
    `settlement_id` CHAR(36) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,

    INDEX `market_cash_allocations_org_id_store_id_settlement_id_idx`(`org_id`, `store_id`, `settlement_id`),
    PRIMARY KEY (`cash_id`, `settlement_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `supplier_refunds` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `payable_id` CHAR(36) NOT NULL,
    `account_id` CHAR(36) NOT NULL,
    `account_name` VARCHAR(60) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `business_date` DATE NOT NULL,
    `note` VARCHAR(500) NOT NULL,
    `request_id` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    INDEX `supplier_refunds_org_id_store_id_account_id_business_date_idx`(`org_id`, `store_id`, `account_id`, `business_date`),
    UNIQUE INDEX `supplier_refunds_org_id_request_id_key`(`org_id`, `request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `payments_org_id_store_id_account_id_business_date_idx` ON `payments`(`org_id`, `store_id`, `account_id`, `business_date`);

-- CreateIndex
CREATE INDEX `expense_payments_org_id_store_id_account_id_business_date_idx` ON `expense_payments`(`org_id`, `store_id`, `account_id`, `business_date`);

-- AddForeignKey
ALTER TABLE `account_openings` ADD CONSTRAINT `account_openings_org_id_store_id_account_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `account_id`) REFERENCES `funds_accounts`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `market_settlements` ADD CONSTRAINT `market_settlements_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `market_settlement_lines` ADD CONSTRAINT `market_settlement_lines_org_id_store_id_settlement_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `settlement_id`) REFERENCES `market_settlements`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `market_settlement_lines` ADD CONSTRAINT `market_settlement_lines_org_id_store_id_receivable_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `receivable_id`) REFERENCES `sales_receivables`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `settlement_adjustments` ADD CONSTRAINT `settlement_adjustments_org_id_store_id_settlement_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `settlement_id`) REFERENCES `market_settlements`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `market_cash` ADD CONSTRAINT `market_cash_org_id_store_id_account_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `account_id`) REFERENCES `funds_accounts`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `market_cash_allocations` ADD CONSTRAINT `market_cash_allocations_org_id_store_id_cash_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `cash_id`) REFERENCES `market_cash`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `market_cash_allocations` ADD CONSTRAINT `market_cash_allocations_org_id_store_id_settlement_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `settlement_id`) REFERENCES `market_settlements`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier_refunds` ADD CONSTRAINT `supplier_refunds_org_id_store_id_payable_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `payable_id`) REFERENCES `payables`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier_refunds` ADD CONSTRAINT `supplier_refunds_org_id_store_id_account_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `account_id`) REFERENCES `funds_accounts`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- Existing records have no historic account-name snapshot. Capture the known upgrade-time name, preserving all original financial rows.
UPDATE payments p JOIN funds_accounts a ON a.id = p.account_id AND a.org_id = p.org_id AND a.store_id = p.store_id SET p.account_name = a.name;
UPDATE expense_payments p JOIN funds_accounts a ON a.id = p.account_id AND a.org_id = p.org_id AND a.store_id = p.store_id SET p.account_name = a.name;
