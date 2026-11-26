-- AlterTable
ALTER TABLE `documents` MODIFY `type` ENUM('EXPENSE', 'PAYROLL', 'SALE', 'SALE_REFUND', 'PURCHASE', 'STOCK_OPENING', 'CONSUMPTION', 'PURCHASE_RETURN') NOT NULL;

-- AlterTable
ALTER TABLE `stock_movements` MODIFY `type` ENUM('EXPENSE', 'PAYROLL', 'SALE', 'SALE_REFUND', 'PURCHASE', 'STOCK_OPENING', 'CONSUMPTION', 'PURCHASE_RETURN') NOT NULL;

-- CreateTable
CREATE TABLE `employees` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `version` INTEGER NOT NULL DEFAULT 1,
    `request_id` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    UNIQUE INDEX `employees_org_id_id_key`(`org_id`, `id`),
    UNIQUE INDEX `employees_org_id_request_id_key`(`org_id`, `request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `employee_stores` (
    `org_id` CHAR(36) NOT NULL,
    `employee_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,

    PRIMARY KEY (`employee_id`, `store_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expense_charges` (
    `document_id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `kind` ENUM('EXPENSE', 'PAYROLL', 'SALE', 'SALE_REFUND', 'PURCHASE', 'STOCK_OPENING', 'CONSUMPTION', 'PURCHASE_RETURN') NOT NULL,
    `stage` VARCHAR(10) NOT NULL,
    `service_month` CHAR(7) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `estimate_id` CHAR(36) NULL,

    UNIQUE INDEX `expense_charges_estimate_id_key`(`estimate_id`),
    UNIQUE INDEX `expense_charges_org_id_store_id_document_id_key`(`org_id`, `store_id`, `document_id`),
    PRIMARY KEY (`document_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expense_allocations` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `source_store_id` CHAR(36) NOT NULL,
    `document_id` CHAR(36) NOT NULL,
    `service_month` CHAR(7) NOT NULL,
    `recognized_month` CHAR(7) NOT NULL,
    `kind` ENUM('EXPENSE', 'PAYROLL', 'SALE', 'SALE_REFUND', 'PURCHASE', 'STOCK_OPENING', 'CONSUMPTION', 'PURCHASE_RETURN') NOT NULL,
    `stage` VARCHAR(10) NOT NULL,
    `category_name` VARCHAR(60) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `reversal` BOOLEAN NOT NULL DEFAULT false,

    INDEX `expense_allocations_org_id_store_id_recognized_month_id_idx`(`org_id`, `store_id`, `recognized_month`, `id`),
    UNIQUE INDEX `expense_allocations_document_id_store_id_reversal_key`(`document_id`, `store_id`, `reversal`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expense_balances` (
    `document_id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `paid` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `balance` DECIMAL(18, 2) NOT NULL,
    `superseded` BOOLEAN NOT NULL DEFAULT false,
    `version` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `expense_balances_org_id_store_id_document_id_key`(`org_id`, `store_id`, `document_id`),
    PRIMARY KEY (`document_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expense_payments` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `document_id` CHAR(36) NOT NULL,
    `account_id` CHAR(36) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `business_date` DATE NOT NULL,
    `note` VARCHAR(500) NOT NULL,
    `request_id` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    UNIQUE INDEX `expense_payments_org_id_request_id_key`(`org_id`, `request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payroll_cycles` (
    `org_id` CHAR(36) NOT NULL,
    `employee_id` CHAR(36) NOT NULL,
    `service_month` CHAR(7) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `document_id` CHAR(36) NOT NULL,

    UNIQUE INDEX `payroll_cycles_document_id_key`(`document_id`),
    PRIMARY KEY (`org_id`, `employee_id`, `service_month`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `employees` ADD CONSTRAINT `employees_org_id_fkey` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_stores` ADD CONSTRAINT `employee_stores_org_id_employee_id_fkey` FOREIGN KEY (`org_id`, `employee_id`) REFERENCES `employees`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `employee_stores` ADD CONSTRAINT `employee_stores_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expense_charges` ADD CONSTRAINT `expense_charges_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expense_allocations` ADD CONSTRAINT `expense_allocations_org_id_source_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `source_store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expense_allocations` ADD CONSTRAINT `expense_allocations_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expense_balances` ADD CONSTRAINT `expense_balances_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expense_payments` ADD CONSTRAINT `expense_payments_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `expense_balances`(`org_id`, `store_id`, `document_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expense_payments` ADD CONSTRAINT `expense_payments_org_id_store_id_account_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `account_id`) REFERENCES `funds_accounts`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll_cycles` ADD CONSTRAINT `payroll_cycles_org_id_employee_id_fkey` FOREIGN KEY (`org_id`, `employee_id`) REFERENCES `employees`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payroll_cycles` ADD CONSTRAINT `payroll_cycles_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

