-- SEAR initial database schema. Run in the Supabase SQL editor.
create extension if not exists pgcrypto;

create table if not exists public.cookbooks (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our cookbook',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.cookbook_members (
  cookbook_id uuid not null references public.cookbooks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'editor' check (role in ('owner','editor','viewer')),
  joined_at timestamptz not null default now(),
  primary key (cookbook_id,user_id)
);

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  cookbook_id uuid not null references public.cookbooks(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  title text not null,
  description text,
  image_url text,
  source_url text,
  total_time integer,
  servings numeric not null default 4,
  category text,
  ingredients jsonb not null default '[]'::jsonb,
  instructions jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists recipes_cookbook_idx on public.recipes(cookbook_id);
create index if not exists cookbook_members_user_idx on public.cookbook_members(user_id);

alter table public.cookbooks enable row level security;
alter table public.cookbook_members enable row level security;
alter table public.recipes enable row level security;

create or replace function public.is_cookbook_member(target uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.cookbook_members m where m.cookbook_id=target and m.user_id=auth.uid()) $$;

create policy "Members can view cookbooks" on public.cookbooks for select using (public.is_cookbook_member(id));
create policy "Signed-in users can create cookbooks" on public.cookbooks for insert with check (created_by=auth.uid());
create policy "Owners can update cookbooks" on public.cookbooks for update using (exists(select 1 from public.cookbook_members m where m.cookbook_id=id and m.user_id=auth.uid() and m.role='owner'));

create policy "Members can view membership" on public.cookbook_members for select using (public.is_cookbook_member(cookbook_id));
create policy "Owners can add members" on public.cookbook_members for insert with check (
  user_id=auth.uid() and role='owner'
  or exists(select 1 from public.cookbook_members m where m.cookbook_id=cookbook_members.cookbook_id and m.user_id=auth.uid() and m.role='owner')
);

create policy "Members can view recipes" on public.recipes for select using (public.is_cookbook_member(cookbook_id));
create policy "Editors can add recipes" on public.recipes for insert with check (
  exists(select 1 from public.cookbook_members m where m.cookbook_id=recipes.cookbook_id and m.user_id=auth.uid() and m.role in ('owner','editor'))
);
create policy "Editors can update recipes" on public.recipes for update using (
  exists(select 1 from public.cookbook_members m where m.cookbook_id=recipes.cookbook_id and m.user_id=auth.uid() and m.role in ('owner','editor'))
);
create policy "Editors can delete recipes" on public.recipes for delete using (
  exists(select 1 from public.cookbook_members m where m.cookbook_id=recipes.cookbook_id and m.user_id=auth.uid() and m.role in ('owner','editor'))
);

-- Create a private cookbook for a newly registered user via an auth trigger.
create or replace function public.create_default_cookbook()
returns trigger language plpgsql security definer set search_path = public
as $$
declare new_book uuid;
begin
  insert into public.cookbooks(name,created_by) values ('My cookbook',new.id) returning id into new_book;
  insert into public.cookbook_members(cookbook_id,user_id,role) values(new_book,new.id,'owner');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_sear on auth.users;
create trigger on_auth_user_created_sear after insert on auth.users
for each row execute procedure public.create_default_cookbook();
