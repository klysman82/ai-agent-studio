-- NEXUS Market AI: single-owner access.
-- The authorized identity is stored in Supabase Vault, never in this public repository.
-- Enable this function as the Auth > Hooks > Before User Created hook.

create or replace function public.nexus_allow_owner_signup(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  signup_email text := lower(btrim(coalesce(event #>> '{user,email}', '')));
  owner_email text;
begin
  select lower(btrim(decrypted_secret))
    into owner_email
    from vault.decrypted_secrets
   where name = 'nexus_owner_email'
   order by created_at desc
   limit 1;

  if owner_email is not null and signup_email = owner_email then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error',
    jsonb_build_object(
      'http_code', 403,
      'message', 'Acesso privado. Somente a conta proprietária está autorizada.'
    )
  );
end;
$$;

revoke all on function public.nexus_allow_owner_signup(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.nexus_allow_owner_signup(jsonb) to supabase_auth_admin;

create or replace function public.nexus_is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users as users
    where users.id = (select auth.uid())
      and lower(users.email) = (
        select lower(btrim(decrypted_secret))
        from vault.decrypted_secrets
        where name = 'nexus_owner_email'
        order by created_at desc
        limit 1
      )
  );
$$;

revoke all on function public.nexus_is_owner() from public, anon;
grant execute on function public.nexus_is_owner() to authenticated;
