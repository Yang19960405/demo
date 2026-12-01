-- Add editable defaults to existing organizations without overwriting their categories.
-- Re-execution is safe; inactive or renamed presets are deliberately not restored.
INSERT INTO expense_categories (id, org_id, name, parent_id, status, version, creation_key, request_digest)
SELECT UUID(), o.id, d.name, NULL, 'ACTIVE', 1, d.creation_key, d.request_digest
FROM organizations o
CROSS JOIN (
  SELECT 'bdba14c9-9b76-4406-b23f-508ddc64e814' AS creation_key, '房租' AS name, 'b13810f405f551f630040ce87c64c5a14b0dea30d1529d8d2e9d1243a6c9874d' AS request_digest
  UNION ALL
  SELECT '675e878f-689a-4e16-97b8-cb05a5ebef9c' AS creation_key, '水费' AS name, '23eb5a7195da4e5a3431c3eb99ca6959f2a8fab3161085b158d6ab0970bcee46' AS request_digest
  UNION ALL
  SELECT '414462e2-4182-44e7-a13a-7e2e0cb3c9d3' AS creation_key, '电费' AS name, '20d653c83439890d3e8e6b1df5741b14f08424e7d3f9c0d793c8b8022e8d8a0d' AS request_digest
  UNION ALL
  SELECT 'e934be1a-212f-4014-9e8d-9bec581572cc' AS creation_key, '燃气费' AS name, '8d1970a312a9bdbac9563011e6ad71a4f3cea07d2870007c65ffdf5865406da2' AS request_digest
  UNION ALL
  SELECT '03e402ea-b222-4aec-b56c-f9199ad7c939' AS creation_key, '员工宿舍' AS name, '953c0f910dab2a85e8b01c9e7c18cd7b038ec758781b390f6f60a9960a61b221' AS request_digest
  UNION ALL
  SELECT 'c9bafcab-16ad-4f51-9a8d-f9cd9d1354a4' AS creation_key, '包装耗材' AS name, '841556f3761052b967839b442a49abc6b8dad16baf6a5443e84bf49ce540cb06' AS request_digest
  UNION ALL
  SELECT 'c4b46778-74a5-4722-9963-b1409fbd411d' AS creation_key, '维修维护' AS name, 'f9b9d6aecc43020e8e428216ef1b5c9ce487085891f246b57c13401a2ae36623' AS request_digest
  UNION ALL
  SELECT 'd6611b74-ad51-4110-b8ef-11801d9c5d45' AS creation_key, '运输费' AS name, '5bf5244b9121c80a576ebee2b3eb93b494675520e7e7405e5da5291ca6c748bd' AS request_digest
  UNION ALL
  SELECT '2b2b03d4-c4b6-43b5-a9e0-eacb5181977e' AS creation_key, '其他费用' AS name, '1894a6f3f12be5f0a3584fddb20817e97daa43211625957261e97273cc1afbef' AS request_digest
) d
LEFT JOIN expense_categories by_name ON by_name.org_id = o.id AND by_name.name = d.name
LEFT JOIN expense_categories by_key ON by_key.org_id = o.id AND by_key.creation_key = d.creation_key
WHERE by_name.id IS NULL AND by_key.id IS NULL;
