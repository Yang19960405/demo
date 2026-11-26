-- AlterTable
ALTER TABLE `stores` ADD COLUMN `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `creation_key` CHAR(36) NULL,
    ADD COLUMN `location` VARCHAR(200) NOT NULL DEFAULT '',
    ADD COLUMN `manager_name` VARCHAR(80) NOT NULL DEFAULT '',
    ADD COLUMN `request_digest` CHAR(64) NULL,
    ADD COLUMN `version` INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE `memberships` ADD COLUMN `version` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `member_name` VARCHAR(80) NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE `membership_stores` ADD COLUMN `can_export` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `can_view_payroll_details` BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE `invitations` ADD COLUMN `created_by_membership_id` CHAR(36) NULL,
    ADD COLUMN `member_name` VARCHAR(80) NOT NULL DEFAULT '',
    ADD COLUMN `creation_key` CHAR(36) NULL,
    ADD COLUMN `request_digest` CHAR(64) NULL,
    ADD COLUMN `version` INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE `invitation_stores` ADD COLUMN `can_export` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `can_view_payroll_details` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `store_calendar_rules` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `store_id` CHAR(36) NOT NULL,
    `version` INTEGER NOT NULL,
    `business_day_start_minutes` INTEGER NOT NULL,
    `effective_at` DATETIME(3) NOT NULL,

    INDEX `store_calendar_rules_org_id_store_id_effective_at_idx`(`org_id`, `store_id`, `effective_at`),
    UNIQUE INDEX `store_calendar_rules_store_id_version_key`(`store_id`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `access_audits` (
    `id` CHAR(36) NOT NULL,
    `org_id` CHAR(36) NOT NULL,
    `actor_user_id` CHAR(36) NOT NULL,
    `actor_membership_id` CHAR(36) NOT NULL,
    `action` VARCHAR(40) NOT NULL,
    `target_type` VARCHAR(24) NOT NULL,
    `target_id` CHAR(36) NOT NULL,
    `before` JSON NULL,
    `after` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `access_audits_org_id_created_at_idx`(`org_id`, `created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `stores_org_id_creation_key_key` ON `stores`(`org_id`, `creation_key`);

-- CreateIndex
CREATE UNIQUE INDEX `invitations_org_id_creation_key_key` ON `invitations`(`org_id`, `creation_key`);

-- AddForeignKey
ALTER TABLE `invitations` ADD CONSTRAINT `invitations_org_id_created_by_membership_id_fkey` FOREIGN KEY (`org_id`, `created_by_membership_id`) REFERENCES `memberships`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE `store_calendar_rules` ADD CONSTRAINT `store_calendar_rules_org_id_store_id_fkey` FOREIGN KEY (`org_id`, `store_id`) REFERENCES `stores`(`org_id`, `id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `access_audits` ADD CONSTRAINT `access_audits_org_id_fkey` FOREIGN KEY (`org_id`) REFERENCES `organizations`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- Existing ITER-01 stores used the documented 00:00 / Asia/Shanghai baseline.
-- Keep an immutable initial rule; subsequent changes are future-effective rows.
INSERT INTO store_calendar_rules (id, org_id, store_id, version, business_day_start_minutes, effective_at)
SELECT UUID(), org_id, id, 1, 0, '1970-01-01 00:00:00.000' FROM stores;
-- Bootstrap OWNER is the trusted organization operator. Other roles stay deny-by-default.
UPDATE membership_stores ms JOIN memberships m ON m.id = ms.membership_id AND m.org_id = ms.org_id
SET ms.can_view_payroll_details = true, ms.can_export = true WHERE m.role = 'OWNER';
UPDATE invitation_stores s JOIN invitations i ON i.id = s.invitation_id AND i.org_id = s.org_id
SET s.can_view_payroll_details = true, s.can_export = true WHERE i.role = 'OWNER';
ALTER TABLE store_calendar_rules ADD CONSTRAINT calendar_boundary_valid CHECK (business_day_start_minutes >= 0 AND business_day_start_minutes < 1440);
