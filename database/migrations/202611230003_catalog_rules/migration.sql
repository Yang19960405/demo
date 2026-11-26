-- CreateTable
CREATE TABLE `catalog_units` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `name` VARCHAR(20) NOT NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `version` INTEGER NOT NULL DEFAULT 1,
    `creation_key` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    UNIQUE INDEX `catalog_units_org_id_id_key`(`org_id`, `id`),
    UNIQUE INDEX `catalog_units_org_id_name_key`(`org_id`, `name`),
    UNIQUE INDEX `catalog_units_org_id_creation_key_key`(`org_id`, `creation_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_items` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `kind` ENUM('MATERIAL', 'PRODUCT') NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `base_unit_id` CHAR(36) NOT NULL,
    `reference_price` DECIMAL(24, 8) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `version` INTEGER NOT NULL DEFAULT 1,
    `creation_key` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    UNIQUE INDEX `catalog_items_org_id_id_key`(`org_id`, `id`),
    UNIQUE INDEX `catalog_items_org_id_kind_name_key`(`org_id`, `kind`, `name`),
    UNIQUE INDEX `catalog_items_org_id_creation_key_key`(`org_id`, `creation_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `item_units` (
    `org_id` CHAR(36) NOT NULL,
    `item_id` CHAR(36) NOT NULL,
    `unit_id` CHAR(36) NOT NULL,
    `factor` DECIMAL(20, 8) NOT NULL,

    INDEX `item_units_org_id_unit_id_idx`(`org_id`, `unit_id`),
    PRIMARY KEY (`item_id`, `unit_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `suppliers` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `contact_name` VARCHAR(80) NOT NULL,
    `phone` VARCHAR(40) NOT NULL,
    `note` VARCHAR(500) NOT NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `version` INTEGER NOT NULL DEFAULT 1,
    `creation_key` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    UNIQUE INDEX `suppliers_org_id_id_key`(`org_id`, `id`),
    UNIQUE INDEX `suppliers_org_id_name_key`(`org_id`, `name`),
    UNIQUE INDEX `suppliers_org_id_creation_key_key`(`org_id`, `creation_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `expense_categories` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `parent_id` CHAR(36) NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `version` INTEGER NOT NULL DEFAULT 1,
    `creation_key` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    UNIQUE INDEX `expense_categories_org_id_id_key`(`org_id`, `id`),
    UNIQUE INDEX `expense_categories_org_id_name_key`(`org_id`, `name`),
    UNIQUE INDEX `expense_categories_org_id_creation_key_key`(`org_id`, `creation_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `field_definitions` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `name` VARCHAR(60) NOT NULL,
    `document_type` ENUM('PURCHASE', 'SALES', 'EXPENSE') NOT NULL,
    `value_type` ENUM('TEXT', 'NUMBER', 'DATE', 'CHOICE') NOT NULL,
    `required` BOOLEAN NOT NULL,
    `sort_order` INTEGER NOT NULL,
    `choices` JSON NOT NULL,
    `status` ENUM('ACTIVE', 'DISABLED') NOT NULL DEFAULT 'ACTIVE',
    `version` INTEGER NOT NULL DEFAULT 1,
    `creation_key` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    UNIQUE INDEX `field_definitions_org_id_id_key`(`org_id`, `id`),
    UNIQUE INDEX `field_definitions_org_id_document_type_name_key`(`org_id`, `document_type`, `name`),
    UNIQUE INDEX `field_definitions_org_id_creation_key_key`(`org_id`, `creation_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `catalog_revisions` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `entity_type` VARCHAR(24) NOT NULL,
    `entity_id` CHAR(36) NOT NULL,
    `version` INTEGER NOT NULL,
    `actor_user_id` CHAR(36) NOT NULL,
    `snapshot` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `catalog_revisions_org_id_entity_type_entity_id_version_key`(`org_id`, `entity_type`, `entity_id`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fee_rules` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `channel` VARCHAR(60) NOT NULL,
    `base` ENUM('NET_SALES', 'GROSS_SALES') NOT NULL,
    `rate` DECIMAL(10, 8) NOT NULL,
    `period` ENUM('DAILY', 'MONTHLY') NOT NULL,
    `starts_on` DATE NOT NULL,
    `ends_before` DATE NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `creation_key` CHAR(36) NOT NULL,
    `request_digest` CHAR(64) NOT NULL,

    INDEX `fee_rules_org_id_store_id_channel_starts_on_idx`(`org_id`, `store_id`, `channel`, `starts_on`),
    UNIQUE INDEX `fee_rules_org_id_id_key`(`org_id`, `id`),
    UNIQUE INDEX `fee_rules_org_id_creation_key_key`(`org_id`, `creation_key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `catalog_units` ADD CONSTRAINT `catalog_units_org_id_fkey` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_items` ADD CONSTRAINT `catalog_items_org_id_fkey` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_items` ADD CONSTRAINT `catalog_items_org_id_base_unit_id_fkey` FOREIGN KEY (`org_id`, `base_unit_id`) REFERENCES `catalog_units`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `item_units` ADD CONSTRAINT `item_units_org_id_item_id_fkey` FOREIGN KEY (`org_id`, `item_id`) REFERENCES `catalog_items`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `item_units` ADD CONSTRAINT `item_units_org_id_unit_id_fkey` FOREIGN KEY (`org_id`, `unit_id`) REFERENCES `catalog_units`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `suppliers` ADD CONSTRAINT `suppliers_org_id_fkey` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expense_categories` ADD CONSTRAINT `expense_categories_org_id_fkey` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `expense_categories` ADD CONSTRAINT `expense_categories_org_id_parent_id_fkey` FOREIGN KEY (`org_id`, `parent_id`) REFERENCES `expense_categories`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `field_definitions` ADD CONSTRAINT `field_definitions_org_id_fkey` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `catalog_revisions` ADD CONSTRAINT `catalog_revisions_org_id_fkey` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fee_rules` ADD CONSTRAINT `fee_rules_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE item_units ADD CONSTRAINT item_unit_factor_positive CHECK (factor > 0);
ALTER TABLE catalog_items ADD CONSTRAINT item_reference_price_nonnegative CHECK (reference_price IS NULL OR reference_price >= 0);
ALTER TABLE fee_rules ADD CONSTRAINT fee_rate_range CHECK (rate >= 0 AND rate <= 1), ADD CONSTRAINT fee_interval_valid CHECK (ends_before IS NULL OR starts_on < ends_before);
