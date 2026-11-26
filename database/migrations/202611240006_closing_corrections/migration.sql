-- DropIndex
DROP INDEX `expense_charges_estimate_id_key` ON `expense_charges`;

-- DropIndex
DROP INDEX `market_settlement_lines_receivable_id_source_version_key` ON `market_settlement_lines`;

-- AlterTable
ALTER TABLE `store_periods` ADD COLUMN `correction_only` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `documents` ADD COLUMN `correction_case_id` CHAR(36) NULL,
    ADD COLUMN `reversal_of_id` CHAR(36) NULL,
    MODIFY `status` ENUM('CANCELLED', 'DRAFT', 'SUBMITTED', 'RETURNED', 'POSTED') NOT NULL DEFAULT 'DRAFT';

-- AlterTable
ALTER TABLE `document_audits` MODIFY `from_status` ENUM('CANCELLED', 'DRAFT', 'SUBMITTED', 'RETURNED', 'POSTED') NOT NULL,
    MODIFY `to_status` ENUM('CANCELLED', 'DRAFT', 'SUBMITTED', 'RETURNED', 'POSTED') NOT NULL;

-- AlterTable
ALTER TABLE `payable_credits` ADD COLUMN `correction_case_id` CHAR(36) NULL;

-- AlterTable
ALTER TABLE `expense_charges` ADD COLUMN `cancelled` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `payroll_cycles` ADD COLUMN `cancelled` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `market_settlements` ADD COLUMN `cancelled` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `closing_policies` (
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `enabled_from` DATE NOT NULL,
    `weekdays` JSON NOT NULL,
    `require_consumption` BOOLEAN NOT NULL,
    `payroll_required` BOOLEAN NOT NULL,
    `monthly_category_ids` JSON NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `closing_policies_org_id_store_id_key`(`org_id`, `store_id`),
    PRIMARY KEY (`store_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `closing_days` (
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `business_date` DATE NOT NULL,
    `closed` BOOLEAN NOT NULL DEFAULT false,
    `correction_only` BOOLEAN NOT NULL DEFAULT false,
    `version` INTEGER NOT NULL DEFAULT 1,

    INDEX `closing_days_org_id_store_id_business_date_idx`(`org_id`, `store_id`, `business_date`),
    PRIMARY KEY (`store_id`, `business_date`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `closing_records` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `grain` VARCHAR(5) NOT NULL,
    `period_key` VARCHAR(10) NOT NULL,
    `version` INTEGER NOT NULL,
    `action` VARCHAR(6) NOT NULL,
    `reason` VARCHAR(500) NOT NULL,
    `snapshot` JSON NOT NULL,
    `digest` CHAR(64) NOT NULL,
    `actor_name` VARCHAR(80) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `closing_records_org_id_store_id_grain_period_key_idx`(`org_id`, `store_id`, `grain`, `period_key`),
    UNIQUE INDEX `closing_records_store_id_grain_period_key_version_key`(`store_id`, `grain`, `period_key`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `closing_commands` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `request_id` CHAR(36) NOT NULL,
    `action` VARCHAR(24) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,
    `result_id` CHAR(36) NOT NULL,

    UNIQUE INDEX `closing_commands_org_id_request_id_key`(`org_id`, `request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `correction_cases` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `kind` VARCHAR(24) NOT NULL,
    `source_id` CHAR(36) NOT NULL,
    `source_document_id` CHAR(36) NULL,
    `status` VARCHAR(10) NOT NULL DEFAULT 'PENDING',
    `version` INTEGER NOT NULL DEFAULT 1,
    `business_date` DATE NOT NULL,
    `created_by` CHAR(36) NOT NULL,
    `reason` VARCHAR(500) NOT NULL,
    `decision_reason` VARCHAR(500) NOT NULL DEFAULT '',
    `input` JSON NOT NULL,
    `preview` JSON NOT NULL,
    `fingerprint` CHAR(64) NOT NULL,
    `replacement_document_id` CHAR(36) NULL,
    `reversal_document_id` CHAR(36) NULL,
    `effect_key` VARCHAR(80) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `correction_cases_effect_key_key`(`effect_key`),
    INDEX `correction_cases_org_id_store_id_status_id_idx`(`org_id`, `store_id`, `status`, `id`),
    UNIQUE INDEX `correction_cases_org_id_store_id_id_key`(`org_id`, `store_id`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `correction_entries` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `case_id` CHAR(36) NOT NULL,
    `account_id` CHAR(36) NULL,
    `account_name` VARCHAR(60) NOT NULL DEFAULT '',
    `business_date` DATE NOT NULL,
    `cash_amount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `balance_amount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `cost_amount` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `details` JSON NOT NULL,

    INDEX `correction_entries_org_id_store_id_business_date_idx`(`org_id`, `store_id`, `business_date`),
    INDEX `correction_entries_org_id_store_id_account_id_business_date_idx`(`org_id`, `store_id`, `account_id`, `business_date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `documents_reversal_of_id_key` ON `documents`(`reversal_of_id`);

-- CreateIndex
CREATE UNIQUE INDEX `documents_org_id_store_id_reversal_of_id_key` ON `documents`(`org_id`, `store_id`, `reversal_of_id`);

-- CreateIndex
CREATE INDEX `expense_charges_estimate_id_idx` ON `expense_charges`(`estimate_id`);

-- CreateIndex
CREATE UNIQUE INDEX `market_settlement_lines_settlement_id_receivable_id_key` ON `market_settlement_lines`(`settlement_id`, `receivable_id`);

-- AddForeignKey
ALTER TABLE `documents` ADD CONSTRAINT `documents_org_id_store_id_reversal_of_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `reversal_of_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `payable_credits` ADD CONSTRAINT `payable_credits_org_id_store_id_correction_case_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `correction_case_id`) REFERENCES `correction_cases`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `closing_policies` ADD CONSTRAINT `closing_policies_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `closing_days` ADD CONSTRAINT `closing_days_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `closing_records` ADD CONSTRAINT `closing_records_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `correction_cases` ADD CONSTRAINT `correction_cases_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `correction_entries` ADD CONSTRAINT `correction_entries_org_id_store_id_case_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `case_id`) REFERENCES `correction_cases`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `correction_entries` ADD CONSTRAINT `correction_entries_org_id_store_id_account_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `account_id`) REFERENCES `funds_accounts`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;


-- Preserve nonnegative normal documents/credits; controlled reversal rows carry explicit source/case links.
ALTER TABLE documents DROP CHECK documents_total_nonnegative;
ALTER TABLE documents ADD CONSTRAINT documents_total_nonnegative CHECK (total >= 0 OR (reversal_of_id IS NOT NULL AND correction_case_id IS NOT NULL));
ALTER TABLE payable_credits DROP CHECK credit_nonnegative;
ALTER TABLE payable_credits ADD CONSTRAINT credit_nonnegative CHECK (amount >= 0 OR correction_case_id IS NOT NULL);
