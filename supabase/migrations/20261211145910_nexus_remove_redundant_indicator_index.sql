-- Remove an index made redundant by the unique (user_id, name, version) index.
-- The composite unique index already supports predicates on its leading user_id column.
drop index if exists public.nexus_indicators_user;
