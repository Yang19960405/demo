-- Additive migration. Existing WeChat sessions and financial records remain intact.
ALTER TABLE sessions ADD COLUMN auth_method VARCHAR(16) NOT NULL DEFAULT 'WECHAT',
 MODIFY terms_version VARCHAR(64) NULL, MODIFY privacy_version VARCHAR(64) NULL, MODIFY consented_at DATETIME(3) NULL;
CREATE TABLE password_credentials (
 user_id CHAR(36) NOT NULL, org_id CHAR(36) NOT NULL,
 username VARCHAR(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
 password_hash VARCHAR(256) NOT NULL, version INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY (user_id), UNIQUE INDEX password_credentials_username_key (username), INDEX password_credentials_org_id_idx (org_id),
 CONSTRAINT password_credentials_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT password_credentials_org_id_fkey FOREIGN KEY (org_id) REFERENCES organizations(id) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
