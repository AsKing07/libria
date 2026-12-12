-- Libria · Sprint 1 (v0.1) : profils, livres, favoris.
-- Stories : LIB-13 socle, LIB-14 inscription, LIB-15 connexion, LIB-18/19/20 catalogue, LIB-27 favoris.
-- Voir docs/modele-donnees.md.

-- ---------------------------------------------------------------------------
-- Profils
-- ---------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text not null unique check (username ~ '^[a-zA-Z0-9_.-]{3,30}$'),
  display_name text check (char_length(display_name) <= 60),
  avatar_url   text,
  bio          text check (char_length(bio) <= 500),
  role         text not null default 'user' check (role in ('user', 'admin')),
  plan         text not null default 'free' check (plan in ('free', 'premium')),
  locale       text not null default 'fr' check (locale in ('fr', 'en')),
  created_at   timestamptz not null default now()
);

comment on column public.profiles.role is 'Modifiable uniquement par un admin (jamais par le front de l’utilisateur).';
comment on column public.profiles.plan is 'Modifié par le webhook Stripe (Edge Function), jamais par le front.';

-- Vrai si l’utilisateur connecté est administrateur. Sert aux règles RLS des sprints suivants.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Crée le profil à l’inscription. Le pseudo vient des métadonnées d’inscription
-- (supabase.auth.signUp({ options: { data: { username } } })), sinon de l’email.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := coalesce(nullif(new.raw_user_meta_data ->> 'username', ''),
                          split_part(new.email, '@', 1));
  base   text := left(regexp_replace(wanted, '[^a-zA-Z0-9_.-]', '', 'g'), 24);
  final  text;
begin
  if char_length(base) < 3 then
    base := 'lecteur';
  end if;
  final := base;
  while exists (select 1 from public.profiles where username = final) loop
    final := base || '_' || substr(md5(random()::text), 1, 4);
  end loop;

  insert into public.profiles (id, username, display_name, locale)
  values (
    new.id,
    final,
    nullif(new.raw_user_meta_data ->> 'display_name', ''),
    case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'fr' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;

-- Les profils sont publics (pseudo, avatar…) : groupes, annotations et classements les affichent.
create policy "profils lisibles par tous"
  on public.profiles for select
  to anon, authenticated
  using (true);

create policy "chacun modifie son profil"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Le front ne peut modifier que ces colonnes : ni role, ni plan.
revoke update on public.profiles from authenticated;
grant update (username, display_name, avatar_url, bio, locale) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Livres (copie locale minimale des livres venus des API, créée au premier usage)
-- ---------------------------------------------------------------------------
create table public.books (
  id             uuid primary key default gen_random_uuid(),
  source         text not null check (source in ('openlibrary', 'googlebooks', 'gutendex', 'librivox', 'community')),
  source_id      text not null,
  title          text not null check (char_length(title) between 1 and 300),
  authors        text[] not null default '{}',
  cover_url      text,
  language       text,
  published_year int check (published_year between -3000 and 2100),
  description    text,
  epub_url       text,
  audio_url      text,
  subjects       text[] not null default '{}',
  created_at     timestamptz not null default now(),
  unique (source, source_id)
);

create index books_title_idx on public.books using gin (to_tsvector('simple', title));

alter table public.books enable row level security;

create policy "livres lisibles par tous"
  on public.books for select
  to anon, authenticated
  using (true);

-- Un utilisateur connecté enregistre un livre au premier usage (favori, lecture…).
-- Pas de modification ni de suppression depuis le front.
create policy "livre ajouté par un utilisateur connecté"
  on public.books for insert
  to authenticated
  with check (source <> 'community' or public.is_admin());

-- ---------------------------------------------------------------------------
-- Favoris
-- ---------------------------------------------------------------------------
create table public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  book_id    uuid not null references public.books (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create index favorites_book_idx on public.favorites (book_id);

alter table public.favorites enable row level security;

create policy "je lis mes favoris"
  on public.favorites for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "j’ajoute mes favoris"
  on public.favorites for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "je retire mes favoris"
  on public.favorites for delete
  to authenticated
  using (user_id = (select auth.uid()));
