create table if not exists public.ie_data (
  id smallint primary key default 1 check (id = 1),
  data jsonb not null,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

do $$
begin
  if to_regclass('public.ie_members') is not null and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'ie_members' and column_name = 'user_id'
  ) then
    drop table public.ie_members;
  end if;
end
$$;

create table if not exists public.ie_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null check (role in ('owner', 'partner')),
  created_at timestamptz not null default now()
);

create unique index if not exists ie_members_one_owner on public.ie_members (role) where role = 'owner';

create table if not exists public.ie_invites (
  token uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.ie_data enable row level security;
alter table public.ie_members enable row level security;
alter table public.ie_invites enable row level security;

revoke all on public.ie_data, public.ie_members, public.ie_invites from public, anon, authenticated;
grant select, insert, update on public.ie_data to authenticated;

create or replace function public.ie_my_role()
returns text
language sql stable security definer set search_path = ''
as $$
  select role from public.ie_members where user_id = auth.uid();
$$;

create or replace function public.ie_is_member()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.ie_members where user_id = auth.uid());
$$;

create or replace function public.ie_require_owner()
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.ie_members where user_id = auth.uid() and role = 'owner') then
    raise exception 'owner_only';
  end if;
end
$$;

create or replace function public.ie_create_invite(p_hours integer)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  invite public.ie_invites;
begin
  perform public.ie_require_owner();
  if p_hours is null or p_hours < 1 or p_hours > 168 then
    raise exception 'invalid_hours';
  end if;
  delete from public.ie_invites where true;
  insert into public.ie_invites (created_by, expires_at)
  values (auth.uid(), now() + make_interval(hours => p_hours))
  returning * into invite;
  return json_build_object('token', invite.token, 'expires_at', invite.expires_at);
end
$$;

create or replace function public.ie_get_invite()
returns json
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.ie_require_owner();
  delete from public.ie_invites where expires_at <= now();
  return (select json_build_object('token', token, 'expires_at', expires_at) from public.ie_invites limit 1);
end
$$;

create or replace function public.ie_revoke_invite()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.ie_require_owner();
  delete from public.ie_invites where true;
end
$$;

create or replace function public.ie_check_invite(p_token uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.ie_invites where token = p_token and expires_at > now());
$$;

create or replace function public.ie_list_members()
returns table (user_id uuid, email text, role text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.ie_require_owner();
  return query select m.user_id, m.email, m.role from public.ie_members m order by m.created_at;
end
$$;

create or replace function public.ie_remove_member(p_user uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.ie_require_owner();
  delete from auth.users u
  where u.id = p_user
    and exists (select 1 from public.ie_members m where m.user_id = p_user and m.role = 'partner');
end
$$;

create or replace function public.ie_handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  invite_text text := new.raw_user_meta_data ->> 'invite_token';
  used uuid;
begin
  if not exists (select 1 from public.ie_members where role = 'owner') then
    return new;
  end if;
  if invite_text is null or invite_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'invite_required';
  end if;
  delete from public.ie_invites
  where token = invite_text::uuid and expires_at > now()
  returning token into used;
  if used is null then
    raise exception 'invite_invalid';
  end if;
  insert into public.ie_members (user_id, email, role) values (new.id, new.email, 'partner');
  return new;
end
$$;

drop trigger if exists ie_on_auth_user_created on auth.users;
create trigger ie_on_auth_user_created
  after insert on auth.users
  for each row execute function public.ie_handle_new_user();

create or replace function public.ie_set_owner(p_email text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  account auth.users;
begin
  select * into account from auth.users where lower(email) = lower(trim(p_email));
  if account.id is null then
    raise exception 'Primero crea la cuenta % en Authentication > Users', p_email;
  end if;
  delete from public.ie_members where role = 'owner';
  insert into public.ie_members (user_id, email, role) values (account.id, account.email, 'owner')
  on conflict (user_id) do update set role = 'owner';
  return 'Dueño configurado: ' || account.email;
end
$$;

revoke all on function
  public.ie_my_role(), public.ie_is_member(), public.ie_require_owner(), public.ie_create_invite(integer),
  public.ie_get_invite(), public.ie_revoke_invite(), public.ie_check_invite(uuid), public.ie_list_members(),
  public.ie_remove_member(uuid), public.ie_handle_new_user(), public.ie_set_owner(text)
from public, anon, authenticated;

grant execute on function
  public.ie_my_role(), public.ie_is_member(), public.ie_create_invite(integer), public.ie_get_invite(),
  public.ie_revoke_invite(), public.ie_list_members(), public.ie_remove_member(uuid)
to authenticated;

grant execute on function public.ie_check_invite(uuid) to anon, authenticated;

drop policy if exists ie_data_select on public.ie_data;
drop policy if exists ie_data_insert on public.ie_data;
drop policy if exists ie_data_update on public.ie_data;

create policy ie_data_select on public.ie_data
  for select to authenticated using (public.ie_is_member());

create policy ie_data_insert on public.ie_data
  for insert to authenticated with check (public.ie_is_member());

create policy ie_data_update on public.ie_data
  for update to authenticated using (public.ie_is_member()) with check (public.ie_is_member());

notify pgrst, 'reload schema';
