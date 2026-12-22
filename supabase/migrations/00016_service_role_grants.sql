-- ========================================
-- Service Role Table Grants
-- ========================================

-- The backend reaches these tables only as service_role. Newer Supabase projects
-- do not grant table access to API roles automatically, so without this every
-- query fails with 42501 "permission denied". anon and authenticated are left
-- without access on purpose: the browser never queries the database directly.
GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON profiles, brands, brand_kits, provider_keys, generations
  TO service_role;
