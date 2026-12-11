-- Improve RLS policy evaluation by evaluating auth.uid() once per statement.
-- This preserves the same user ownership predicates and does not broaden access.

alter policy nexus_knowledge_documents_owner_select
  on public.nexus_knowledge_documents
  using ((select auth.uid()) = user_id);

alter policy nexus_knowledge_documents_owner_insert
  on public.nexus_knowledge_documents
  with check (
    (select auth.uid()) = user_id
    and status = 'queued'
    and (storage.foldername(storage_path))[1] = (select auth.uid())::text
    and exists (
      select 1 from storage.objects o
      where o.bucket_id = 'nexus-private-library'
        and o.name = nexus_knowledge_documents.storage_path
    )
  );

alter policy nexus_knowledge_passages_owner_select
  on public.nexus_knowledge_passages
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.nexus_knowledge_documents d
      where d.id = document_id and d.user_id = (select auth.uid())
    )
  );

alter policy nexus_analysis_runs_owner_select
  on public.nexus_analysis_runs
  using ((select auth.uid()) = user_id);

alter policy nexus_analysis_runs_owner_insert
  on public.nexus_analysis_runs
  with check ((select auth.uid()) = user_id);

alter policy nexus_analysis_outcomes_owner_select
  on public.nexus_analysis_outcomes
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.nexus_analysis_runs a
      where a.id = analysis_id and a.user_id = (select auth.uid())
    )
  );

alter policy nexus_analysis_outcomes_owner_insert
  on public.nexus_analysis_outcomes
  with check (
    (select auth.uid()) = user_id
    and outcome_source = 'manual'
    and is_verified = false
    and exists (
      select 1 from public.nexus_analysis_runs a
      where a.id = analysis_id and a.user_id = (select auth.uid())
    )
  );

alter policy nexus_pattern_observations_owner_select
  on public.nexus_pattern_observations
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.nexus_analysis_runs a
      where a.id = analysis_id and a.user_id = (select auth.uid())
    )
  );

alter policy nexus_pattern_observations_owner_insert
  on public.nexus_pattern_observations
  with check (
    (select auth.uid()) = user_id
    and outcome is null
    and state = 'observed'
    and exists (
      select 1 from public.nexus_analysis_runs a
      where a.id = analysis_id and a.user_id = (select auth.uid())
    )
  );

alter policy nexus_learning_proposals_owner_select
  on public.nexus_learning_proposals
  using ((select auth.uid()) = user_id);

alter policy nexus_learning_proposals_owner_insert
  on public.nexus_learning_proposals
  with check ((select auth.uid()) = user_id);

alter policy nexus_indicators_owner_all
  on public.nexus_indicators
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter policy nexus_chart_annotations_owner_all
  on public.nexus_chart_annotations
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter policy nexus_private_files_owner_select
  on storage.objects
  using (
    bucket_id = 'nexus-private-library'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

alter policy nexus_private_files_owner_insert
  on storage.objects
  with check (
    bucket_id = 'nexus-private-library'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

alter policy nexus_private_files_owner_delete
  on storage.objects
  using (
    bucket_id = 'nexus-private-library'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
