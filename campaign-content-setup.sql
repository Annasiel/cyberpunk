-- =============================================================================
-- Cyberpunk RED - GM Portal: NPCs and Locations
-- Run once in the Supabase SQL editor of the SAME project, after campaign-setup.sql.
-- Safe to run again: it only creates what's missing and replaces the policies.
--
-- Each campaign's NPC cards and Locations are rows in campaign_items. Only the GM
-- who owns the campaign can read or change them; players never see them.
-- =============================================================================

create table if not exists public.campaign_items (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('npc', 'location')),
  data        jsonb not null default '{}'::jsonb,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- a card with a picture stays well under this; it stops runaway uploads
  constraint campaign_items_size check (pg_column_size(data) < 2000000)
);
create index if not exists campaign_items_campaign_idx on public.campaign_items (campaign_id, kind, sort_order);

-- updated_at follows every change
create or replace function public.campaign_items_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists campaign_items_touch on public.campaign_items;
create trigger campaign_items_touch before update on public.campaign_items
  for each row execute function public.campaign_items_touch();

-- Row Level Security: the campaign's GM only
alter table public.campaign_items enable row level security;

drop policy if exists "GM manages own campaign items" on public.campaign_items;
create policy "GM manages own campaign items" on public.campaign_items
  for all to authenticated
  using (user_id = auth.uid()
         and exists (select 1 from public.campaigns c where c.id = campaign_id and c.user_id = auth.uid()))
  with check (user_id = auth.uid()
              and exists (select 1 from public.campaigns c where c.id = campaign_id and c.user_id = auth.uid()));

revoke all on public.campaign_items from anon;
grant select, insert, delete on public.campaign_items to authenticated;
-- a card can't be moved to another campaign or another owner after it's made
revoke update on public.campaign_items from authenticated;
grant update (data, sort_order) on public.campaign_items to authenticated;

-- =============================================================================
-- Player Portal: players see what the GM shares
--   * A card is shared when its data has "shared": true (the Shared switch in the GM Portal).
--   * Players read through these two functions only; they still can't read campaign_items.
--   * Only the player-facing parts leave the database: GM notes, stats, HP, weapons,
--     linked sheets and NET architectures never do.
-- =============================================================================

-- campaigns the signed-in player has a character in
create or replace function public.player_campaigns()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id,
           'name', c.name,
           'characters', (select coalesce(jsonb_agg(coalesce(nullif(cs.sheet_data #>> '{identity,handle}', ''), cs.handle, 'Edgerunner') order by m2.joined_at), '[]'::jsonb)
                            from public.campaign_members m2
                            join public.character_sheets cs on cs.id = m2.sheet_id
                           where m2.campaign_id = c.id and m2.user_id = auth.uid())
         ) order by c.name), '[]'::jsonb)
    from public.campaigns c
   where auth.uid() is not null
     and exists (select 1 from public.campaign_members m where m.campaign_id = c.id and m.user_id = auth.uid());
$$;

-- one campaign as a player sees it: the party, shared NPCs, shared locations
create or replace function public.player_campaign_view(p_campaign_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.campaigns;
  shared_npcs jsonb;
begin
  if me is null then
    raise exception 'Sign in first.' using errcode = '28000';
  end if;
  select * into c from public.campaigns where id = p_campaign_id;
  if not found or not exists (select 1 from public.campaign_members m where m.campaign_id = c.id and m.user_id = me) then
    raise exception 'You don''t have a character in that campaign.' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(i.id::text), '[]'::jsonb) into shared_npcs
    from public.campaign_items i
   where i.campaign_id = c.id and i.kind = 'npc' and i.data ->> 'shared' = 'true';

  return jsonb_build_object(
    'id', c.id,
    'name', c.name,
    'party', coalesce((
      select jsonb_agg(jsonb_build_object(
               'handle', coalesce(nullif(cs.sheet_data #>> '{identity,handle}', ''), cs.handle, 'Edgerunner'),
               'roles', coalesce(cs.sheet_data #> '{identity,roles}', '[]'::jsonb),
               'portrait', case when cs.sheet_data ->> 'portrait' like 'data:image/%' then cs.sheet_data ->> 'portrait' end,
               'mine', m.user_id = me,
               'sheetId', case when m.user_id = me then cs.id end
             ) order by m.joined_at)
        from public.campaign_members m
        join public.character_sheets cs on cs.id = m.sheet_id
       where m.campaign_id = c.id), '[]'::jsonb),
    'npcs', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id,
               'name', i.data ->> 'name',
               'role', i.data ->> 'role',
               'faction', i.data ->> 'faction',
               'attitude', i.data ->> 'attitude',
               'status', i.data ->> 'status',
               'portrait', case when i.data ->> 'portrait' like 'data:image/%' then i.data ->> 'portrait' end,
               'notes', i.data ->> 'publicNotes'
             ) order by i.sort_order, i.created_at)
        from public.campaign_items i
       where i.campaign_id = c.id and i.kind = 'npc' and i.data ->> 'shared' = 'true'), '[]'::jsonb),
    'locations', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', i.id,
               'name', i.data ->> 'name',
               'area', i.data ->> 'area',
               'image', case when i.data ->> 'image' like 'data:image/%' then i.data ->> 'image' end,
               'description', i.data ->> 'description',
               'npcIds', (select coalesce(jsonb_agg(x), '[]'::jsonb)
                            from jsonb_array_elements_text(case when jsonb_typeof(i.data -> 'npcIds') = 'array' then i.data -> 'npcIds' else '[]'::jsonb end) x
                           where shared_npcs ? x)
             ) order by i.sort_order, i.created_at)
        from public.campaign_items i
       where i.campaign_id = c.id and i.kind = 'location' and i.data ->> 'shared' = 'true'), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.player_campaigns() from public;
revoke all on function public.player_campaign_view(uuid) from public;
grant execute on function public.player_campaigns() to authenticated;
grant execute on function public.player_campaign_view(uuid) to authenticated;
