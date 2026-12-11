-- NEXUS private knowledge, immutable analysis audit and supervised learning foundation.
-- Apply with Supabase migrations. Never store uploaded book files in the public Git repository.

create extension if not exists pgcrypto;
create schema if not exists extensions;
create extension if not exists vector with schema extensions;

create table if not exists public.nexus_knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  original_name text not null,
  storage_path text not null unique,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0),
  content_hash text,
  status text not null default 'uploaded' check (status in ('uploaded','queued','processing','ready','failed')),
  extraction_error text,
  page_count integer,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index if not exists nexus_docs_user_created on public.nexus_knowledge_documents(user_id, created_at desc);

create table if not exists public.nexus_knowledge_passages (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  page_number integer,
  section_title text,
  passage_text text not null,
  embedding extensions.vector(1536),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  foreign key (document_id, user_id) references public.nexus_knowledge_documents(id, user_id) on delete cascade,
  check (page_number is null or page_number > 0)
);
create index if not exists nexus_passages_document on public.nexus_knowledge_passages(document_id, page_number);
create index if not exists nexus_passages_user on public.nexus_knowledge_passages(user_id);

create table if not exists public.nexus_analysis_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  market text not null default 'forex',
  timeframe_context jsonb not null default '[]'::jsonb,
  market_evidence jsonb not null default '{}'::jsonb,
  indicator_evidence jsonb not null default '[]'::jsonb,
  chart_evidence jsonb not null default '[]'::jsonb,
  knowledge_evidence jsonb not null default '[]'::jsonb,
  methodology jsonb not null default '[]'::jsonb,
  findings jsonb not null default '[]'::jsonb,
  opposing_evidence jsonb not null default '[]'::jsonb,
  decision text not null check (decision in ('BUY','SELL','AGUARDAR')),
  decision_rationale text not null,
  limitations jsonb not null default '[]'::jsonb,
  engine_version text not null,
  ruleset_version text not null,
  prompt_version text,
  model_provider text,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index if not exists nexus_analysis_user_created on public.nexus_analysis_runs(user_id, created_at desc);

create table if not exists public.nexus_analysis_outcomes (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  reviewed_at timestamptz not null default now(),
  review_horizon text not null check (review_horizon in ('24h','48h','5d')),
  outcome text not null check (outcome in ('target_hit','invalidation_hit','neither','ambiguous','unavailable')),
  max_favorable_excursion numeric,
  max_adverse_excursion numeric,
  costs jsonb not null default '{}'::jsonb,
  notes text,
  outcome_source text not null default 'manual' check (outcome_source in ('manual','trusted_feed')),
  is_verified boolean not null default false,
  created_at timestamptz not null default now(),
  unique (analysis_id, review_horizon),
  foreign key (analysis_id, user_id) references public.nexus_analysis_runs(id, user_id) on delete cascade,
  check ((is_verified and outcome_source = 'trusted_feed') or (not is_verified and outcome_source = 'manual'))
);

create table if not exists public.nexus_pattern_observations (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  pattern_key text not null,
  features jsonb not null default '{}'::jsonb,
  outcome text check (outcome in ('target_hit','invalidation_hit','neither','ambiguous','unavailable')),
  state text not null default 'observed' check (state in ('observed','recurring_candidate','under_validation','validated','rejected','retired')),
  created_at timestamptz not null default now(),
  unique (analysis_id, pattern_key),
  foreign key (analysis_id, user_id) references public.nexus_analysis_runs(id, user_id) on delete cascade
);
create index if not exists nexus_pattern_user_key on public.nexus_pattern_observations(user_id, pattern_key);

create table if not exists public.nexus_learning_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pattern_key text not null,
  sample_size integer not null default 0 check (sample_size >= 0),
  evidence_summary jsonb not null default '{}'::jsonb,
  proposed_change jsonb not null,
  validation_status text not null default 'proposed' check (validation_status in ('proposed','backtesting','passed','failed','approved','rejected')),
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check (approved_by is null or approved_by = user_id),
  check ((validation_status = 'approved' and approved_at is not null and approved_by = user_id) or (validation_status <> 'approved' and approved_at is null and approved_by is null))
);

create table if not exists public.nexus_indicators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  version text not null,
  source_code text,
  manifest jsonb not null default '{}'::jsonb,
  validation_status text not null default 'draft' check (validation_status in ('draft','validating','validated','rejected')),
  created_at timestamptz not null default now(),
  unique(user_id, name, version)
);

create table if not exists public.nexus_chart_annotations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  timeframe text not null,
  annotation jsonb not null,
  source text not null default 'manual' check (source in ('manual','detector','imported')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.nexus_knowledge_documents enable row level security;
alter table public.nexus_knowledge_passages enable row level security;
alter table public.nexus_analysis_runs enable row level security;
alter table public.nexus_analysis_outcomes enable row level security;
alter table public.nexus_pattern_observations enable row level security;
alter table public.nexus_learning_proposals enable row level security;
alter table public.nexus_indicators enable row level security;
alter table public.nexus_chart_annotations enable row level security;

do $$
declare t text;
begin
  foreach t in array array[
    'nexus_analysis_runs',
    'nexus_analysis_outcomes','nexus_pattern_observations',
    'nexus_indicators','nexus_chart_annotations'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_owner_all', t);
    execute format('create policy %I on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)', t || '_owner_all', t);
  end loop;
end;
$$;

-- Documents can be created by their owner only in the queued state.
-- Processing metadata and passage content are reserved for a trusted worker.
drop policy if exists nexus_knowledge_documents_owner_all on public.nexus_knowledge_documents;
create policy nexus_knowledge_documents_owner_select on public.nexus_knowledge_documents
  for select to authenticated using (auth.uid() = user_id);
create policy nexus_knowledge_documents_owner_insert on public.nexus_knowledge_documents
  for insert to authenticated with check (
    auth.uid() = user_id
    and status = 'queued'
    and (storage.foldername(storage_path))[1] = auth.uid()::text
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'nexus-private-library' and o.name = storage_path
    )
  );

drop policy if exists nexus_knowledge_passages_owner_all on public.nexus_knowledge_passages;
create policy nexus_knowledge_passages_owner_select on public.nexus_knowledge_passages
  for select to authenticated using (
    auth.uid() = user_id
    and exists (
      select 1 from public.nexus_knowledge_documents d
      where d.id = document_id and d.user_id = auth.uid()
    )
  );

-- Learning proposals are immutable to browser clients. Approval/status transitions
-- must be performed by a trusted server workflow after explicit owner authorization.
drop policy if exists nexus_learning_proposals_owner_all on public.nexus_learning_proposals;
create policy nexus_learning_proposals_owner_select on public.nexus_learning_proposals
  for select to authenticated using (auth.uid() = user_id);
create policy nexus_learning_proposals_owner_insert on public.nexus_learning_proposals
  for insert to authenticated with check (auth.uid() = user_id);

-- Never trust a sample count supplied by the browser. Compare it with resolved,
-- persisted outcomes visible to this user before accepting a proposal.
create or replace function public.nexus_validate_learning_proposal()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare actual_sample_size integer;
begin
  if new.validation_status <> 'proposed' or new.approved_at is not null or new.approved_by is not null then
    raise exception 'Novas propostas devem iniciar como proposed e sem aprovação; a aprovação exige fluxo confiável separado.';
  end if;

  select count(*)::integer into actual_sample_size
  from public.nexus_pattern_observations
  where user_id = new.user_id
    and pattern_key = new.pattern_key
    and outcome in ('target_hit', 'invalidation_hit', 'neither');

  if actual_sample_size < 30 or new.sample_size <> actual_sample_size then
    raise exception 'A proposta exige ao menos 30 resultados resolvidos persistidos; contagem informada: %, contagem real: %',
      new.sample_size, actual_sample_size;
  end if;
  return new;
end;
$$;

drop trigger if exists nexus_learning_proposal_validate on public.nexus_learning_proposals;
create trigger nexus_learning_proposal_validate
before insert on public.nexus_learning_proposals
for each row execute function public.nexus_validate_learning_proposal();

-- Analysis snapshots and outcome reviews are append-only for authenticated clients.
drop policy if exists nexus_analysis_runs_owner_all on public.nexus_analysis_runs;
create policy nexus_analysis_runs_owner_select on public.nexus_analysis_runs for select to authenticated using (auth.uid() = user_id);
create policy nexus_analysis_runs_owner_insert on public.nexus_analysis_runs for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists nexus_analysis_outcomes_owner_all on public.nexus_analysis_outcomes;
create policy nexus_analysis_outcomes_owner_select on public.nexus_analysis_outcomes for select to authenticated
using (auth.uid() = user_id and exists (select 1 from public.nexus_analysis_runs a where a.id = analysis_id and a.user_id = auth.uid()));
create policy nexus_analysis_outcomes_owner_insert on public.nexus_analysis_outcomes for insert to authenticated
with check (auth.uid() = user_id and outcome_source = 'manual' and is_verified = false and exists (select 1 from public.nexus_analysis_runs a where a.id = analysis_id and a.user_id = auth.uid()));

drop policy if exists nexus_pattern_observations_owner_all on public.nexus_pattern_observations;
create policy nexus_pattern_observations_owner_select on public.nexus_pattern_observations for select to authenticated
using (auth.uid() = user_id and exists (select 1 from public.nexus_analysis_runs a where a.id = analysis_id and a.user_id = auth.uid()));
create policy nexus_pattern_observations_owner_insert on public.nexus_pattern_observations for insert to authenticated
with check (auth.uid() = user_id and outcome is null and state = 'observed' and exists (select 1 from public.nexus_analysis_runs a where a.id = analysis_id and a.user_id = auth.uid()));

create or replace function public.nexus_sync_pattern_outcome()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  -- Pattern learning uses one fixed horizon (24h); other reviews remain audit-only.
  if new.review_horizon = '24h' then
    update public.nexus_pattern_observations
    set outcome = case
      when new.is_verified and new.outcome_source = 'trusted_feed' then new.outcome
      else null
    end
    where analysis_id = new.analysis_id and user_id = new.user_id;
  end if;
  return new;
end;
$$;

drop trigger if exists nexus_outcome_sync_patterns on public.nexus_analysis_outcomes;
create trigger nexus_outcome_sync_patterns
after insert or update on public.nexus_analysis_outcomes
for each row execute function public.nexus_sync_pattern_outcome();

-- Trigger-only functions: prevent direct invocation by API roles.
revoke all on function public.nexus_sync_pattern_outcome() from public, anon, authenticated;
revoke all on function public.nexus_validate_learning_proposal() from public, anon, authenticated;

-- The existing project-level DDL event trigger must remain callable by PostgreSQL,
-- but must not be exposed as an RPC to anonymous or signed-in API clients.
do $function$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$function$;

-- Explicit Data API grants are required for tables created after Supabase's
-- 2026-10-30 exposure change. No anonymous access is granted.
grant usage on schema public to authenticated, service_role;
grant select, insert on public.nexus_knowledge_documents to authenticated;
grant select on public.nexus_knowledge_passages to authenticated;
grant select, insert on public.nexus_analysis_runs to authenticated;
grant select, insert on public.nexus_analysis_outcomes to authenticated;
grant select, insert on public.nexus_pattern_observations to authenticated;
grant select, insert on public.nexus_learning_proposals to authenticated;
grant select, insert, update, delete on public.nexus_indicators to authenticated;
grant select, insert, update, delete on public.nexus_chart_annotations to authenticated;

-- Trusted workers use the service role and remain subject to explicit server-side
-- authorization in their own code; this role is never exposed in browser clients.
grant select, insert, update, delete on public.nexus_knowledge_documents to service_role;
grant select, insert, update, delete on public.nexus_knowledge_passages to service_role;
grant select, insert, update, delete on public.nexus_analysis_runs to service_role;
grant select, insert, update, delete on public.nexus_analysis_outcomes to service_role;
grant select, insert, update, delete on public.nexus_pattern_observations to service_role;
grant select, insert, update, delete on public.nexus_learning_proposals to service_role;
grant select, insert, update, delete on public.nexus_indicators to service_role;
grant select, insert, update, delete on public.nexus_chart_annotations to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('nexus-private-library','nexus-private-library',false,52428800,
  array['application/pdf','text/plain','text/markdown','text/csv',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'image/png','image/jpeg','image/webp'])
on conflict (id) do update set public=false, file_size_limit=52428800, allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists nexus_private_files_owner_insert on storage.objects;
create policy nexus_private_files_owner_insert on storage.objects for insert to authenticated
with check (bucket_id = 'nexus-private-library' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists nexus_private_files_owner_select on storage.objects;
create policy nexus_private_files_owner_select on storage.objects for select to authenticated
using (bucket_id = 'nexus-private-library' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists nexus_private_files_owner_delete on storage.objects;
create policy nexus_private_files_owner_delete on storage.objects for delete to authenticated
using (bucket_id = 'nexus-private-library' and (storage.foldername(name))[1] = auth.uid()::text);
