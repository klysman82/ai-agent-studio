-- Cover foreign keys with indexes to avoid unnecessary table scans on deletes/updates.
-- These indexes preserve all existing RLS policies and data.

create index if not exists nexus_analysis_outcomes_analysis_user
  on public.nexus_analysis_outcomes (analysis_id, user_id);
create index if not exists nexus_analysis_outcomes_user
  on public.nexus_analysis_outcomes (user_id);

create index if not exists nexus_chart_annotations_user
  on public.nexus_chart_annotations (user_id);

create index if not exists nexus_knowledge_passages_document_user
  on public.nexus_knowledge_passages (document_id, user_id);

create index if not exists nexus_learning_proposals_approved_by
  on public.nexus_learning_proposals (approved_by);
create index if not exists nexus_learning_proposals_user
  on public.nexus_learning_proposals (user_id);

create index if not exists nexus_pattern_observations_analysis_user
  on public.nexus_pattern_observations (analysis_id, user_id);

create index if not exists nexus_indicators_user
  on public.nexus_indicators (user_id);
