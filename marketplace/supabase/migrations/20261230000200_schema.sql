-- 02. Tabelas, restrições e índices.
-- Convenções: chave primária uuid, created_at e updated_at em todas as tabelas,
-- valores monetários em unidades menores (centavos) acompanhados da moeda.

-- ---------------------------------------------------------------- Localidades

create table public.currencies (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{3}$'),
  name text not null check (char_length(name) between 2 and 60),
  minor_units smallint not null default 2 check (minor_units between 0 and 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.countries (
  id uuid primary key default gen_random_uuid(),
  iso_code text not null unique check (iso_code ~ '^[A-Z]{2}$'),
  name text not null check (char_length(name) between 2 and 80),
  default_currency_id uuid not null references public.currencies (id) on delete restrict,
  default_locale text not null check (default_locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index countries_currency_idx on public.countries (default_currency_id);

-- Estados, províncias ou divisões equivalentes.
create table public.states (
  id uuid primary key default gen_random_uuid(),
  country_id uuid not null references public.countries (id) on delete restrict,
  code text not null check (char_length(code) between 1 and 10),
  name text not null check (char_length(name) between 2 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (country_id, code)
);

create table public.cities (
  id uuid primary key default gen_random_uuid(),
  state_id uuid not null references public.states (id) on delete restrict,
  currency_id uuid not null references public.currencies (id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 2 and 100),
  official_code text,
  locale text not null check (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
  timezone text not null,
  center extensions.geography(Point, 4326) not null,
  is_active boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_default or is_active)
);
create index cities_state_idx on public.cities (state_id);
create index cities_currency_idx on public.cities (currency_id);
create index cities_center_idx on public.cities using gist (center);
create unique index cities_single_default_idx on public.cities (is_default) where is_default;

create table public.neighborhoods (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references public.cities (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 2 and 100),
  region text not null default '' check (char_length(region) <= 80),
  center extensions.geography(Point, 4326) not null,
  is_active boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (city_id, slug),
  unique (id, city_id)
);
create index neighborhoods_center_idx on public.neighborhoods using gist (center);
create unique index neighborhoods_single_default_idx on public.neighborhoods (city_id) where is_default;

-- ---------------------------------------------------------------- Catálogo

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 2 and 60),
  short_name text not null check (char_length(short_name) between 2 and 30),
  icon text not null default 'outros' check (icon ~ '^[a-z0-9-]+$'),
  color text not null default '#4338CA' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  keywords text[] not null default '{}',
  is_popular boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- Identidade

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 80),
  avatar_path text,
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (avatar_path is null or split_part(avatar_path, '/', 1) = id::text)
);

-- Dados privados da conta. O e-mail permanece apenas em auth.users.
create table public.profile_private (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  phone text check (phone is null or phone ~ '^\+?[0-9]{8,15}$'),
  preferred_neighborhood_id uuid references public.neighborhoods (id) on delete set null,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profile_private_neighborhood_idx on public.profile_private (preferred_neighborhood_id);

-- Administradores. Concessão feita somente por SQL no painel do banco.
create table public.admin_users (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- Profissionais

create table public.professional_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete restrict,
  city_id uuid not null references public.cities (id) on delete restrict,
  headline text not null check (char_length(btrim(headline)) between 5 and 80),
  bio text not null check (char_length(btrim(bio)) between 30 and 1500),
  experience_years smallint not null default 0 check (experience_years between 0 and 70),
  availability text not null default 'available'
    check (availability in ('available', 'limited', 'unavailable')),
  -- Dias da semana ISO 8601: 1 = segunda ... 7 = domingo.
  available_days smallint[] not null default '{1,2,3,4,5}'
    check (available_days <@ array[1,2,3,4,5,6,7]::smallint[]),
  available_hours text not null default '' check (char_length(available_hours) <= 60),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'pending', 'verified', 'rejected')),
  is_published boolean not null default true,
  is_hidden boolean not null default false,
  is_featured boolean not null default false,
  rating_avg numeric(3,2) check (rating_avg between 1 and 5),
  review_count integer not null default 0 check (review_count >= 0),
  completed_jobs integer not null default 0 check (completed_jobs >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index professional_profiles_city_idx on public.professional_profiles (city_id) where is_published;

create table public.professional_categories (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professional_profiles (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete restrict,
  position smallint not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_id, category_id)
);
create index professional_categories_category_idx on public.professional_categories (category_id);

-- Área atendida. neighborhood_id nulo significa a cidade inteira.
create table public.service_areas (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professional_profiles (id) on delete cascade,
  city_id uuid not null references public.cities (id) on delete restrict,
  neighborhood_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (neighborhood_id, city_id) references public.neighborhoods (id, city_id) on delete restrict,
  unique nulls not distinct (professional_id, city_id, neighborhood_id)
);
create index service_areas_city_idx on public.service_areas (city_id);
create index service_areas_neighborhood_idx on public.service_areas (neighborhood_id, city_id);

create table public.professional_prices (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professional_profiles (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 2 and 60),
  amount_minor bigint not null check (amount_minor between 1 and 100000000),
  currency_id uuid not null references public.currencies (id) on delete restrict,
  billing_model text not null check (billing_model in ('daily', 'hourly', 'fixed')),
  position smallint not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index professional_prices_professional_idx on public.professional_prices (professional_id, position);
create index professional_prices_currency_idx on public.professional_prices (currency_id);

create table public.portfolio_photos (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professional_profiles (id) on delete cascade,
  storage_path text not null unique,
  caption text not null default '' check (char_length(caption) <= 120),
  position smallint not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index portfolio_photos_professional_idx on public.portfolio_photos (professional_id, position);

-- Pedidos de verificação de identidade. O arquivo fica em bucket privado.
create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professional_profiles (id) on delete cascade,
  document_path text not null unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (char_length(review_note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'pending') = (reviewed_at is null))
);
create unique index verification_requests_pending_idx on public.verification_requests (professional_id) where status = 'pending';
create index verification_requests_professional_idx on public.verification_requests (professional_id);
create index verification_requests_reviewer_idx on public.verification_requests (reviewed_by);

-- ---------------------------------------------------------------- Oportunidades

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete restrict,
  category_id uuid not null references public.categories (id) on delete restrict,
  city_id uuid not null references public.cities (id) on delete restrict,
  neighborhood_id uuid not null,
  title text not null check (char_length(btrim(title)) between 8 and 80),
  description text not null check (char_length(btrim(description)) between 30 and 1000),
  -- Sempre aproximada: um gatilho encaixa o ponto na grade pública.
  approx_location extensions.geography(Point, 4326) not null,
  currency_id uuid not null references public.currencies (id) on delete restrict,
  is_open_budget boolean not null default false,
  budget_min_minor bigint,
  budget_max_minor bigint,
  start_date date not null,
  estimated_duration text not null check (char_length(btrim(estimated_duration)) between 1 and 40),
  professionals_needed smallint not null default 1 check (professionals_needed between 1 and 10),
  status text not null default 'open'
    check (status in ('open', 'filled', 'in_progress', 'completed', 'cancelled')),
  proposal_count integer not null default 0 check (proposal_count >= 0),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (neighborhood_id, city_id) references public.neighborhoods (id, city_id) on delete restrict,
  unique (id, client_id),
  constraint opportunities_budget_check check (
    (is_open_budget and budget_min_minor is null and budget_max_minor is null)
    or (not is_open_budget and budget_min_minor is not null and budget_max_minor is not null
        and budget_min_minor >= 1 and budget_max_minor >= budget_min_minor
        and budget_max_minor <= 100000000)
  )
);
create index opportunities_location_idx on public.opportunities using gist (approx_location);
create index opportunities_client_idx on public.opportunities (client_id, created_at desc);
create index opportunities_search_idx on public.opportunities (city_id, status, created_at desc);
create index opportunities_category_idx on public.opportunities (category_id, status, start_date);
create index opportunities_neighborhood_idx on public.opportunities (neighborhood_id, city_id);
create index opportunities_currency_idx on public.opportunities (currency_id);

create table public.opportunity_private (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null unique references public.opportunities (id) on delete cascade,
  full_address text check (full_address is null or char_length(btrim(full_address)) between 5 and 160),
  exact_location extensions.geography(Point, 4326),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.opportunity_photos (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  storage_path text not null unique,
  position smallint not null default 0 check (position between 0 and 4),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (opportunity_id, position)
);

-- ---------------------------------------------------------------- Propostas e contratações

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete restrict,
  professional_id uuid not null references public.professional_profiles (id) on delete restrict,
  price_minor bigint not null check (price_minor between 1 and 100000000),
  currency_id uuid not null references public.currencies (id) on delete restrict,
  estimated_duration text not null check (char_length(btrim(estimated_duration)) between 1 and 40),
  available_date date not null,
  description text not null check (char_length(btrim(description)) between 20 and 800),
  message text not null default '' check (char_length(message) <= 400),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Uma única proposta por profissional em cada oportunidade.
  constraint proposals_one_per_professional unique (opportunity_id, professional_id),
  unique (id, opportunity_id, professional_id)
);
create index proposals_professional_idx on public.proposals (professional_id, created_at desc);
create index proposals_currency_idx on public.proposals (currency_id);

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null,
  proposal_id uuid not null unique,
  client_id uuid not null references public.profiles (id) on delete restrict,
  professional_id uuid not null,
  professional_user_id uuid not null references public.profiles (id) on delete restrict,
  agreed_price_minor bigint not null check (agreed_price_minor between 1 and 100000000),
  currency_id uuid not null references public.currencies (id) on delete restrict,
  status text not null default 'accepted'
    check (status in ('accepted', 'in_progress', 'completed', 'cancelled')),
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Chaves compostas garantem coerência entre proposta, oportunidade e partes.
  foreign key (proposal_id, opportunity_id, professional_id)
    references public.proposals (id, opportunity_id, professional_id) on delete restrict,
  foreign key (opportunity_id, client_id)
    references public.opportunities (id, client_id) on delete restrict,
  foreign key (professional_id, professional_user_id)
    references public.professional_profiles (id, user_id) on delete restrict,
  check (client_id <> professional_user_id),
  check ((status = 'completed') = (completed_at is not null)),
  check ((status = 'cancelled') = (cancelled_at is not null))
);
create index contracts_opportunity_idx on public.contracts (opportunity_id, client_id);
create index contracts_client_idx on public.contracts (client_id, created_at desc);
create index contracts_professional_idx on public.contracts (professional_id, professional_user_id);
create index contracts_professional_user_idx on public.contracts (professional_user_id, created_at desc);
create index contracts_currency_idx on public.contracts (currency_id);
create index contracts_cancelled_by_idx on public.contracts (cancelled_by);

create table public.contract_events (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  from_status text check (from_status in ('accepted', 'in_progress', 'completed', 'cancelled')),
  to_status text not null check (to_status in ('accepted', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index contract_events_contract_idx on public.contract_events (contract_id, created_at);
create index contract_events_actor_idx on public.contract_events (actor_id);

-- ---------------------------------------------------------------- Avaliações

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id) on delete restrict,
  reviewer_id uuid not null references public.profiles (id) on delete restrict,
  reviewee_id uuid not null references public.profiles (id) on delete restrict,
  professional_id uuid not null references public.professional_profiles (id) on delete restrict,
  -- Cópia do título e do nome abreviado, pois a oportunidade concluída não é pública.
  job_title text not null,
  reviewer_name text not null,
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 600),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reviews_one_per_reviewer unique (contract_id, reviewer_id),
  check (reviewer_id <> reviewee_id)
);
create index reviews_professional_idx on public.reviews (professional_id, created_at desc);
create index reviews_reviewer_idx on public.reviews (reviewer_id);
create index reviews_reviewee_idx on public.reviews (reviewee_id);

-- ---------------------------------------------------------------- Moderação

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('profile', 'professional', 'opportunity', 'proposal', 'review')),
  target_id uuid not null,
  reason text not null check (reason in ('fraud', 'inappropriate', 'spam', 'unsafe', 'other')),
  details text not null default '' check (char_length(details) <= 600),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  resolution text check (char_length(resolution) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'open') = (resolved_at is null))
);
create unique index reports_single_open_idx on public.reports (reporter_id, target_type, target_id) where status = 'open';
create index reports_status_idx on public.reports (status, created_at);
create index reports_target_idx on public.reports (target_type, target_id);
create index reports_resolver_idx on public.reports (resolved_by);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audit_logs_actor_idx on public.audit_logs (actor_id);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- updated_at automático e RLS ligado em todas as tabelas.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function private.set_updated_at()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
