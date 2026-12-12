-- Smoke tests for the NEXUS migration against an isolated PostgreSQL/pgvector container.
-- The caller bootstraps minimal auth/storage schemas and runs this file as psql.
\set ON_ERROR_STOP on

insert into auth.users (id) values
  ('11111111-1111-4111-8111-111111111111'),
  ('22222222-2222-4222-8222-222222222222')
on conflict (id) do nothing;

set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);

do $$
declare
  v_analysis_id uuid;
  v_document_id uuid;
  v_alert_id uuid;
  v_error text;
begin
  insert into storage.objects (bucket_id, name)
  values ('nexus-private-library', auth.uid()::text || '/manual.pdf');

  insert into public.nexus_knowledge_documents (
    user_id, title, original_name, storage_path, mime_type, byte_size, status
  ) values (
    auth.uid(), 'Manual test', 'manual.pdf',
    auth.uid()::text || '/manual.pdf', 'application/pdf', 100, 'queued'
  ) returning id into v_document_id;

  insert into public.nexus_analysis_runs (
    user_id, symbol, decision, decision_rationale, engine_version, ruleset_version
  ) values (
    auth.uid(), 'EURUSD', 'AGUARDAR', 'Smoke test', 'test', 'test'
  ) returning id into v_analysis_id;

  insert into public.nexus_pattern_observations (
    analysis_id, user_id, pattern_key, features, state
  ) values (
    v_analysis_id, auth.uid(), 'EURUSD:H4:MANUAL', '{"source":"smoke_test"}', 'observed'
  );

  insert into public.nexus_alerts (
    user_id, symbol, timeframe, candle_time, detected_at, kind, direction,
    title, rationale, close, indicator_value, provider, quality, disclaimer
  ) values (
    auth.uid(), 'EURUSD', 'M1', now() - interval '1 minute', now(),
    'ema20_cross_up', 'bullish', 'EMA20 cruzada', 'Smoke test de alerta',
    1.085, 1.084, 'biquote-indicative', 'unknown', 'Alerta informativo de teste.'
  ) returning id into v_alert_id;

  if not exists (select 1 from public.nexus_alerts where id = v_alert_id) then
    raise exception 'Alert owner cannot read their own alert';
  end if;
  if has_table_privilege('authenticated', 'public.nexus_alerts', 'UPDATE')
    or has_table_privilege('authenticated', 'public.nexus_alerts', 'DELETE') then
    raise exception 'Authenticated clients can mutate immutable alert history';
  end if;

  -- Duplicate events for the same user, symbol, candle and condition are rejected.
  begin
    insert into public.nexus_alerts (
      user_id, symbol, timeframe, candle_time, detected_at, kind, direction,
      title, rationale, close, indicator_value, provider, quality, disclaimer
    ) values (
      auth.uid(), 'EURUSD', 'M1', now() - interval '1 minute', now(),
      'ema20_cross_up', 'bullish', 'EMA20 cruzada', 'Duplicado de teste',
      1.085, 1.084, 'biquote-indicative', 'unknown', 'Alerta informativo de teste.'
    );
    raise exception 'Duplicate alert was unexpectedly accepted';
  exception
    when unique_violation then null;
  end;

  -- A manual report must never be copied into the trusted learning outcome.
  insert into public.nexus_analysis_outcomes (
    analysis_id, user_id, review_horizon, outcome
  ) values (v_analysis_id, auth.uid(), '24h', 'target_hit');

  if exists (
    select 1 from public.nexus_pattern_observations
    where nexus_pattern_observations.analysis_id = v_analysis_id and outcome is not null
  ) then
    raise exception 'Manual report incorrectly entered trusted pattern learning';
  end if;

  -- A manual report must not satisfy the 30-result learning threshold.
  begin
    insert into public.nexus_learning_proposals (
      user_id, pattern_key, sample_size, proposed_change
    ) values (
      auth.uid(), 'EURUSD:H4:MANUAL', 30, '{"rule":"smoke_test"}'
    );
    raise exception 'Manual reports incorrectly satisfied the learning threshold';
  exception
    when raise_exception then
      get stacked diagnostics v_error = message_text;
      if v_error not like 'A proposta exige%' then raise; end if;
  end;

  -- Browser clients cannot mark their own report as trusted.
  begin
    insert into public.nexus_analysis_outcomes (
      analysis_id, user_id, review_horizon, outcome, outcome_source, is_verified
    ) values (v_analysis_id, auth.uid(), '48h', 'target_hit', 'trusted_feed', true);
    raise exception 'Authenticated client unexpectedly inserted a trusted outcome';
  exception
    when insufficient_privilege then null;
  end;

  -- Passage content and processing state are worker-only, not browser writable.
  begin
    update public.nexus_knowledge_documents
    set status = 'ready'
    where id = v_document_id;
    raise exception 'Authenticated client unexpectedly changed processing state';
  exception
    when insufficient_privilege then null;
  end;

  begin
    insert into public.nexus_knowledge_passages (
      document_id, user_id, passage_text
    ) values (v_document_id, auth.uid(), 'Forged passage');
    raise exception 'Authenticated client unexpectedly inserted a knowledge passage';
  exception
    when insufficient_privilege then null;
  end;

  -- Another authenticated user must not see this user's document.
  perform set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
  if exists (
    select 1 from public.nexus_knowledge_documents
    where user_id = '11111111-1111-4111-8111-111111111111'
  ) then
    raise exception 'Cross-user document isolation failed';
  end if;
  if exists (
    select 1 from storage.objects
    where name = '11111111-1111-4111-8111-111111111111/manual.pdf'
  ) then
    raise exception 'Cross-user storage isolation failed';
  end if;
  if exists (
    select 1 from public.nexus_analysis_runs
    where id = v_analysis_id
  ) then
    raise exception 'Cross-user analysis history isolation failed';
  end if;

  if exists (
    select 1 from public.nexus_alerts
    where id = v_alert_id
  ) then
    raise exception 'Cross-user alert history isolation failed';
  end if;

  -- Another user cannot forge an alert for the first user's account.
  begin
    insert into public.nexus_alerts (
      user_id, symbol, timeframe, candle_time, detected_at, kind, direction,
      title, rationale, close, indicator_value, provider, quality, disclaimer
    ) values (
      '11111111-1111-4111-8111-111111111111', 'GBPUSD', 'M5',
      now() - interval '5 minutes', now(), 'rsi_oversold', 'bullish',
      'RSI extremo', 'Tentativa cross-user', 1.25, 25,
      'biquote-indicative', 'unknown', 'Alerta informativo de teste.'
    );
    raise exception 'Cross-user alert insertion was unexpectedly accepted';
  exception
    when insufficient_privilege then null;
  end;
  if exists (
    select 1 from public.nexus_analysis_outcomes
    where analysis_id = v_analysis_id
  ) then
    raise exception 'Cross-user outcome isolation failed';
  end if;
  if exists (
    select 1 from public.nexus_pattern_observations
    where analysis_id = v_analysis_id
  ) then
    raise exception 'Cross-user pattern isolation failed';
  end if;
end;
$$;

reset role;

-- Seed a processed passage as the trusted worker and verify owner-only full-text retrieval.
set role service_role;
update public.nexus_knowledge_documents set status = 'ready'
where user_id = '11111111-1111-4111-8111-111111111111' and original_name = 'manual.pdf';
insert into public.nexus_knowledge_passages (document_id, user_id, passage_text, page_number)
select id, user_id, 'Smart Money Concepts: CHOCH confirms a change in character after a structural break.', 7
from public.nexus_knowledge_documents
where user_id = '11111111-1111-4111-8111-111111111111' and original_name = 'manual.pdf';
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
do $knowledge_search_owner$
begin
  if not exists (
    select 1 from public.nexus_search_knowledge('CHOCH structural break', 5)
    where page_number = 7 and original_name = 'manual.pdf'
  ) then
    raise exception 'Knowledge search failed to retrieve owner passage and page citation';
  end if;
end;
$knowledge_search_owner$;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', false);
do $knowledge_search_other$
begin
  if exists (select 1 from public.nexus_search_knowledge('CHOCH structural break', 5)) then
    raise exception 'Cross-user knowledge search isolation failed';
  end if;
end;
$knowledge_search_other$;
reset role;

-- The pre-existing DDL event trigger must still work, but not be exposed as an RPC.
do $function$
begin
  if has_function_privilege('anon', 'public.rls_auto_enable()', 'EXECUTE') then
    raise exception 'anon can execute rls_auto_enable';
  end if;
  if has_function_privilege('authenticated', 'public.rls_auto_enable()', 'EXECUTE') then
    raise exception 'authenticated can execute rls_auto_enable';
  end if;
end;
$function$;
create table public.rls_trigger_probe (id integer);
do $function$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.rls_trigger_probe'::regclass) then
    raise exception 'DDL event trigger stopped enabling RLS';
  end if;
end;
$function$;
drop table public.rls_trigger_probe;

-- Only a trusted server role can verify the 24h result; it is synced to learning.
set role service_role;
update public.nexus_analysis_outcomes o
set outcome_source = 'trusted_feed', is_verified = true
from public.nexus_analysis_runs a
where o.analysis_id = a.id
  and a.symbol = 'EURUSD'
  and a.decision_rationale = 'Smoke test'
  and o.review_horizon = '24h';
reset role;

-- A later 48h manual report must not overwrite the trusted 24h learning outcome.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', false);
insert into public.nexus_analysis_outcomes (
  analysis_id, user_id, review_horizon, outcome
)
select a.id, auth.uid(), '48h', 'neither'
from public.nexus_analysis_runs a
where a.symbol = 'EURUSD' and a.decision_rationale = 'Smoke test';

do $$
begin
  if not exists (
    select 1
    from public.nexus_pattern_observations p
    join public.nexus_analysis_runs a on a.id = p.analysis_id
    where a.symbol = 'EURUSD'
      and a.decision_rationale = 'Smoke test'
      and p.outcome = 'target_hit'
  ) then
    raise exception 'Trusted 24h outcome was not synchronized to pattern learning';
  end if;
end;
$$;

reset role;

-- Verify all seven foreign-key support indexes from the performance migration exist.
do $function$
declare missing_index text;
begin
  select expected.name into missing_index
  from (values
    ('nexus_analysis_outcomes_analysis_user'),
    ('nexus_analysis_outcomes_user'),
    ('nexus_chart_annotations_user'),
    ('nexus_knowledge_passages_document_user'),
    ('nexus_learning_proposals_approved_by'),
    ('nexus_learning_proposals_user'),
    ('nexus_pattern_observations_analysis_user')
  ) as expected(name)
  where to_regclass(format('public.%I', expected.name)) is null
  limit 1;

  if missing_index is not null then
    raise exception 'Missing NEXUS foreign-key index: %', missing_index;
  end if;
end;
$function$;

-- The indicator owner's unique (user_id, name, version) index covers user_id;
-- a separate single-column owner index would be redundant.
do $function$
begin
  if to_regclass('public.nexus_indicators_user') is not null then
    raise exception 'Redundant nexus_indicators_user index must be removed';
  end if;
end;
$function$;
