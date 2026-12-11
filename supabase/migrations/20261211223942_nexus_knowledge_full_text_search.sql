-- User-scoped full-text retrieval for the private NEXUS knowledge library.
-- Lexical retrieval only: no paid embedding or LLM API dependency.

create index if not exists nexus_knowledge_passages_fts
  on public.nexus_knowledge_passages
  using gin (to_tsvector('simple', passage_text));

create or replace function public.nexus_search_knowledge(
  search_query text,
  result_limit integer default 8
)
returns table (
  passage_id uuid,
  document_id uuid,
  document_title text,
  original_name text,
  page_number integer,
  passage_text text,
  rank real
)
language sql
stable
security invoker
set search_path = pg_catalog, public
as $function$
  select
    p.id as passage_id,
    p.document_id,
    d.title as document_title,
    d.original_name,
    p.page_number,
    p.passage_text,
    pg_catalog.ts_rank_cd(
      pg_catalog.to_tsvector('simple', p.passage_text),
      pg_catalog.websearch_to_tsquery('simple', search_query)
    ) as rank
  from public.nexus_knowledge_passages p
  join public.nexus_knowledge_documents d
    on d.id = p.document_id and d.user_id = p.user_id
  where p.user_id = (select auth.uid())
    and d.user_id = (select auth.uid())
    and d.status = 'ready'
    and length(trim(coalesce(search_query, ''))) between 2 and 500
    and pg_catalog.to_tsvector('simple', p.passage_text)
      @@ pg_catalog.websearch_to_tsquery('simple', search_query)
  order by rank desc, p.created_at desc
  limit least(greatest(coalesce(result_limit, 8), 1), 20);
$function$;

revoke all on function public.nexus_search_knowledge(text, integer) from public, anon;
grant execute on function public.nexus_search_knowledge(text, integer) to authenticated, service_role;
