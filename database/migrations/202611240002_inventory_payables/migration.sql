-- CreateTable
CREATE TABLE `stock_balances` (
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `item_id` CHAR(36) NOT NULL,
    `quantity` DECIMAL(20, 6) NOT NULL DEFAULT 0,
    `value` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `version` INTEGER NOT NULL DEFAULT 1,

    INDEX `stock_balances_org_id_store_id_item_id_idx`(`org_id`, `store_id`, `item_id`),
    PRIMARY KEY (`store_id`, `item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `stock_movements` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `item_id` CHAR(36) NOT NULL,
    `document_id` CHAR(36) NOT NULL,
    `line_id` CHAR(36) NOT NULL,
    `business_date` DATE NOT NULL,
    `type` ENUM('PURCHASE', 'STOCK_OPENING', 'CONSUMPTION', 'PURCHASE_RETURN') NOT NULL,
    `quantity_delta` DECIMAL(20, 6) NOT NULL,
    `value_delta` DECIMAL(18, 2) NOT NULL,
    `return_variance` DECIMAL(18, 2) NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `stock_movements_org_id_store_id_item_id_business_date_idx`(`org_id`, `store_id`, `item_id`, `business_date`),
    UNIQUE INDEX `stock_movements_document_id_line_id_key`(`document_id`, `line_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `purchase_lines` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `document_id` CHAR(36) NOT NULL,
    `line_key` CHAR(36) NOT NULL,
    `item_id` CHAR(36) NOT NULL,
    `unit_id` CHAR(36) NOT NULL,
    `snapshot` JSON NOT NULL,
    `quantity` DECIMAL(20, 6) NOT NULL,
    `base_quantity` DECIMAL(20, 6) NOT NULL,
    `unit_price` DECIMAL(24, 8) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `returned_base` DECIMAL(20, 6) NOT NULL DEFAULT 0,
    `returned_credit` DECIMAL(18, 2) NOT NULL DEFAULT 0,

    INDEX `purchase_lines_org_id_store_id_document_id_idx`(`org_id`, `store_id`, `document_id`),
    UNIQUE INDEX `purchase_lines_document_id_line_key_key`(`document_id`, `line_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `funds_accounts` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `version` INTEGER NOT NULL DEFAULT 1,
    `request_id` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    UNIQUE INDEX `funds_accounts_org_id_store_id_id_key`(`org_id`, `store_id`, `id`),
    UNIQUE INDEX `funds_accounts_store_id_name_key`(`store_id`, `name`),
    UNIQUE INDEX `funds_accounts_org_id_request_id_key`(`org_id`, `request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payables` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `document_id` CHAR(36) NOT NULL,
    `supplier_id` CHAR(36) NOT NULL,
    `original_amount` DECIMAL(18, 2) NOT NULL,
    `balance` DECIMAL(18, 2) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `payables_document_id_key`(`document_id`),
    INDEX `payables_org_id_store_id_id_idx`(`org_id`, `store_id`, `id`),
    UNIQUE INDEX `payables_org_id_store_id_id_key`(`org_id`, `store_id`, `id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payments` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `payable_id` CHAR(36) NOT NULL,
    `account_id` CHAR(36) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,
    `business_date` DATE NOT NULL,
    `request_id` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,
    `note` VARCHAR(500) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `payments_org_id_store_id_payable_id_idx`(`org_id`, `store_id`, `payable_id`),
    UNIQUE INDEX `payments_org_id_request_id_key`(`org_id`, `request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payable_credits` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `payable_id` CHAR(36) NOT NULL,
    `document_id` CHAR(36) NOT NULL,
    `amount` DECIMAL(18, 2) NOT NULL,

    UNIQUE INDEX `payable_credits_document_id_key`(`document_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `stock_balances` ADD CONSTRAINT `stock_balances_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_balances` ADD CONSTRAINT `stock_balances_org_id_item_id_fkey` FOREIGN KEY (`org_id`, `item_id`) REFERENCES `catalog_items`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_org_id_item_id_fkey` FOREIGN KEY (`org_id`, `item_id`) REFERENCES `catalog_items`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `stock_movements` ADD CONSTRAINT `stock_movements_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_lines` ADD CONSTRAINT `purchase_lines_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `purchase_lines` ADD CONSTRAINT `purchase_lines_org_id_item_id_fkey` FOREIGN KEY (`org_id`, `item_id`) REFERENCES `catalog_items`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `funds_accounts` ADD CONSTRAINT `funds_accounts_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payables` ADD CONSTRAINT `payables_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payables` ADD CONSTRAINT `payables_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payables` ADD CONSTRAINT `payables_org_id_supplier_id_fkey` FOREIGN KEY (`org_id`, `supplier_id`) REFERENCES `suppliers`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_org_id_store_id_payable_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `payable_id`) REFERENCES `payables`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_org_id_store_id_account_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `account_id`) REFERENCES `funds_accounts`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payable_credits` ADD CONSTRAINT `payable_credits_org_id_store_id_payable_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `payable_id`) REFERENCES `payables`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payable_credits` ADD CONSTRAINT `payable_credits_org_id_store_id_document_id_fkey` FOREIGN KEY (`org_id`, `store_id`, `document_id`) REFERENCES `documents`(`org_id`, `store_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE stock_balances ADD CONSTRAINT stock_nonnegative CHECK (quantity >= 0 AND value >= 0 AND (quantity > 0 OR value = 0));
ALTER TABLE purchase_lines ADD CONSTRAINT purchase_quantities CHECK (quantity > 0 AND base_quantity > 0 AND returned_base >= 0 AND returned_base <= base_quantity AND amount >= 0 AND returned_credit >= 0 AND returned_credit <= amount);
ALTER TABLE payables ADD CONSTRAINT payable_amount_valid CHECK (original_amount >= 0);
ALTER TABLE payments ADD CONSTRAINT payment_positive CHECK (amount > 0);
ALTER TABLE payable_credits ADD CONSTRAINT credit_nonnegative CHECK (amount >= 0);


