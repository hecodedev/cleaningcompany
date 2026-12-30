-- 06. Consultas (RPC) que devolvem JSON pronto para o site e o app móvel.
-- Cada função monta explicitamente os campos devolvidos.

create function private.resolve_city(p_city_id uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.cities
  where is_active and (p_city_id is null or id = p_city_id)
  order by is_default desc, name limit 1;
$$;

-- Cidade ativa, bairros, categorias e lista de cidades disponíveis.
create function public.get_catalog(p_city_id uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with c as (select * from public.cities where id = private.resolve_city(p_city_id))
  select jsonb_build_object(
    'city', (select jsonb_build_object(
        'id', c.id, 'slug', c.slug, 'name', c.name, 'state_code', s.code, 'state_name', s.name,
        'country_code', co.iso_code, 'currency', cu.code, 'currency_minor_units', cu.minor_units,
        'locale', c.locale, 'timezone', c.timezone,
        'lat', private.point_lat(c.center), 'lng', private.point_lng(c.center))
      from c join public.states s on s.id = c.state_id
      join public.countries co on co.id = s.country_id
      join public.currencies cu on cu.id = c.currency_id),
    'cities', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'slug', x.slug, 'name', x.name,
        'state_code', s.code) order by x.name)
      from public.cities x join public.states s on s.id = x.state_id where x.is_active), '[]'),
    'categories', coalesce((select jsonb_agg(jsonb_build_object(
        'id', k.id, 'slug', k.slug, 'name', k.name, 'short_name', k.short_name, 'icon', k.icon,
        'color', k.color, 'keywords', k.keywords, 'is_popular', k.is_popular, 'is_active', k.is_active)
        order by k.sort_order, k.name)
      from public.categories k), '[]'),
    'neighborhoods', coalesce((select jsonb_agg(jsonb_build_object(
        'id', n.id, 'slug', n.slug, 'name', n.name, 'region', n.region, 'is_default', n.is_default,
        'lat', private.point_lat(n.center), 'lng', private.point_lng(n.center)) order by n.name)
      from public.neighborhoods n join c on c.id = n.city_id where n.is_active), '[]')
  );
$$;

-- ---------------------------------------------------------------- Oportunidades

create function private.opportunity_json(o public.opportunities, p_distance_m double precision default null)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'category_id', o.category_id, 'city_id', o.city_id,
    'title', o.title, 'description', o.description,
    'neighborhood', jsonb_build_object('id', n.id, 'name', n.name, 'region', n.region),
    'lat', private.point_lat(o.approx_location), 'lng', private.point_lng(o.approx_location),
    'distance_m', round(p_distance_m),
    'currency', cu.code, 'is_open_budget', o.is_open_budget,
    'budget_min_minor', o.budget_min_minor, 'budget_max_minor', o.budget_max_minor,
    'start_date', o.start_date, 'estimated_duration', o.estimated_duration,
    'professionals_needed', o.professionals_needed,
    'contracts_count', (select count(*) from public.contracts k where k.opportunity_id = o.id and k.status <> 'cancelled'),
    'status', o.status, 'proposal_count', o.proposal_count,
    'client_name', private.short_name(p.display_name),
    'created_at', o.created_at,
    'is_mine', coalesce(o.client_id = auth.uid(), false),
    'photos', coalesce((select jsonb_agg(f.storage_path order by f.position)
                        from public.opportunity_photos f where f.opportunity_id = o.id), '[]'))
  from public.neighborhoods n, public.currencies cu, public.profiles p
  where n.id = o.neighborhood_id and cu.id = o.currency_id and p.id = o.client_id;
$$;

-- Busca geográfica. Distâncias e raio usam somente a localização aproximada.
create function public.search_opportunities(
  p_city_id uuid default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_radius_m integer default null,
  p_category_id uuid default null,
  p_budget_min_minor bigint default null,
  p_budget_max_minor bigint default null,
  p_open_budget boolean default null,
  p_start_before date default null,
  p_sort text default 'recent',
  p_limit integer default 100,
  p_offset integer default 0
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_city uuid := private.resolve_city(p_city_id);
  v_origin extensions.geography;
  v_radius integer;
begin
  if p_lat is not null or p_lng is not null then v_origin := private.make_point(p_lat, p_lng); end if;
  if p_radius_m is not null then
    if v_origin is null or p_radius_m <= 0 then perform private.fail('invalid_radius'); end if;
    v_radius := least(p_radius_m, 100000);
  end if;

  return coalesce((
    select jsonb_agg(private.opportunity_json(r.o, r.d) order by r.ord)
    from (
      select q.o, q.d, row_number() over (
        order by case when p_sort = 'distance' then q.d end asc nulls last, q.created_at desc, q.id) as ord
      from (
        select o as o, o.id, o.created_at,
          case when v_origin is not null then extensions.st_distance(o.approx_location, v_origin) end as d
        from public.opportunities o
        join public.profiles c on c.id = o.client_id
        where o.city_id = v_city and o.status = 'open' and not o.is_hidden and c.status = 'active'
          and (v_radius is null or extensions.st_dwithin(o.approx_location, v_origin, v_radius))
          and (p_category_id is null or o.category_id = p_category_id)
          and (p_open_budget is null or o.is_open_budget = p_open_budget)
          and (p_budget_min_minor is null or o.budget_max_minor >= p_budget_min_minor)
          and (p_budget_max_minor is null or o.budget_min_minor <= p_budget_max_minor)
          and (p_start_before is null or o.start_date <= p_start_before)
      ) q
      order by ord
      limit least(greatest(coalesce(p_limit, 100), 1), 200)
      offset greatest(coalesce(p_offset, 0), 0)
    ) r), '[]');
end $$;

create function public.get_opportunity(p_opportunity_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.opportunity_json(o) from public.opportunities o
  where o.id = p_opportunity_id and private.can_view_opportunity(o.id);
$$;

-- ---------------------------------------------------------------- Profissionais

create function private.professional_json(pp public.professional_profiles) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', pp.id, 'name', p.display_name, 'avatar_path', p.avatar_path, 'city_id', pp.city_id,
    'headline', pp.headline, 'experience_years', pp.experience_years,
    'availability', pp.availability, 'verification_status', pp.verification_status,
    'is_featured', pp.is_featured, 'is_published', pp.is_published,
    'rating_avg', pp.rating_avg, 'review_count', pp.review_count, 'completed_jobs', pp.completed_jobs,
    'is_mine', coalesce(pp.user_id = auth.uid(), false),
    'category_ids', coalesce((select jsonb_agg(pc.category_id order by pc.position)
      from public.professional_categories pc where pc.professional_id = pp.id), '[]'),
    'whole_city', exists (select 1 from public.service_areas a where a.professional_id = pp.id and a.neighborhood_id is null),
    'neighborhood_ids', coalesce((select jsonb_agg(distinct n.id)
      from public.service_areas a
      join public.neighborhoods n on n.city_id = a.city_id and (a.neighborhood_id is null or a.neighborhood_id = n.id)
      where a.professional_id = pp.id and n.is_active), '[]'),
    'prices', coalesce((select jsonb_agg(jsonb_build_object('label', pr.label, 'amount_minor', pr.amount_minor,
        'currency', cu.code, 'billing_model', pr.billing_model) order by pr.position)
      from public.professional_prices pr join public.currencies cu on cu.id = pr.currency_id
      where pr.professional_id = pp.id), '[]'))
  from public.profiles p where p.id = pp.user_id;
$$;

create function public.search_professionals(
  p_city_id uuid default null,
  p_query text default null,
  p_category_id uuid default null,
  p_neighborhood_id uuid default null,
  p_only_available boolean default false,
  p_only_verified boolean default false,
  p_sort text default 'relevance',
  p_limit integer default 100,
  p_offset integer default 0
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_city uuid := private.resolve_city(p_city_id);
  v_terms text[] := array_remove(regexp_split_to_array(btrim(private.normalize_text(left(p_query, 100))), '\s+'), '');
begin
  return coalesce((
    select jsonb_agg(private.professional_json(r.pp) order by r.ord)
    from (
      select pp as pp, row_number() over (order by
        case when p_sort = 'experience' then pp.experience_years end desc,
        case when p_sort = 'jobs' then pp.completed_jobs end desc,
        case when coalesce(p_sort, 'relevance') = 'relevance' then pp.is_featured end desc,
        pp.rating_avg desc nulls last,
        case when p_sort = 'rating' then pp.review_count end desc,
        pp.completed_jobs desc, pp.created_at desc, pp.id) as ord
      from public.professional_profiles pp
      join public.profiles p on p.id = pp.user_id
      where pp.is_published and not pp.is_hidden and p.status = 'active'
        and exists (select 1 from public.service_areas a where a.professional_id = pp.id and a.city_id = v_city
                    and (p_neighborhood_id is null or a.neighborhood_id is null or a.neighborhood_id = p_neighborhood_id))
        and (p_category_id is null or exists (select 1 from public.professional_categories pc
                    where pc.professional_id = pp.id and pc.category_id = p_category_id))
        and (not coalesce(p_only_available, false) or pp.availability = 'available')
        and (not coalesce(p_only_verified, false) or pp.verification_status = 'verified')
        and (cardinality(v_terms) = 0 or not exists (
          select 1 from unnest(v_terms) t
          where strpos(private.normalize_text(concat_ws(' ', p.display_name, pp.headline, (
            select string_agg(concat_ws(' ', k.name, k.short_name, array_to_string(k.keywords, ' ')), ' ')
            from public.professional_categories pc join public.categories k on k.id = pc.category_id
            where pc.professional_id = pp.id))), t) = 0))
      order by ord
      limit least(greatest(coalesce(p_limit, 100), 1), 200)
      offset greatest(coalesce(p_offset, 0), 0)
    ) r), '[]');
end $$;

create function public.get_professional(p_professional_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.professional_json(pp) || jsonb_build_object(
    'bio', pp.bio, 'available_days', pp.available_days, 'available_hours', pp.available_hours,
    'portfolio', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'storage_path', f.storage_path,
        'caption', f.caption) order by f.position)
      from public.portfolio_photos f where f.professional_id = pp.id), '[]'),
    'reviews', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'contract_id', r.contract_id,
        'job_title', r.job_title, 'reviewer_name', r.reviewer_name, 'rating', r.rating,
        'comment', r.comment, 'created_at', r.created_at) order by r.created_at desc)
      from (select * from public.reviews where professional_id = pp.id and not is_hidden
            order by created_at desc limit 100) r), '[]'))
  from public.professional_profiles pp
  where pp.id = p_professional_id
    and (pp.user_id = auth.uid() or private.professional_is_public(pp.id) or private.is_admin());
$$;

-- ---------------------------------------------------------------- Área do usuário

create function private.proposal_json(pr public.proposals) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', pr.id, 'opportunity_id', pr.opportunity_id, 'opportunity_title', o.title,
    'price_minor', pr.price_minor, 'currency', cu.code, 'estimated_duration', pr.estimated_duration,
    'available_date', pr.available_date, 'description', pr.description, 'message', pr.message,
    'status', pr.status, 'created_at', pr.created_at,
    'is_mine', coalesce(pp.user_id = auth.uid(), false),
    'professional', jsonb_build_object('id', pp.id, 'name', p.display_name, 'avatar_path', p.avatar_path,
      'rating_avg', pp.rating_avg, 'review_count', pp.review_count, 'completed_jobs', pp.completed_jobs,
      'verified', pp.verification_status = 'verified'))
  from public.professional_profiles pp
  join public.profiles p on p.id = pp.user_id
  join public.opportunities o on o.id = pr.opportunity_id
  join public.currencies cu on cu.id = pr.currency_id
  where pp.id = pr.professional_id;
$$;

-- Contratação vista por uma das partes. Contato e endereço só enquanto ativa.
create function private.contract_json(k public.contracts) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', k.id, 'opportunity_id', k.opportunity_id, 'proposal_id', k.proposal_id,
    'opportunity_title', o.title, 'professional_id', k.professional_id,
    'role', case when k.client_id = auth.uid() then 'client' else 'professional' end,
    'counterpart_name', other.display_name, 'counterpart_avatar_path', other.avatar_path,
    'agreed_price_minor', k.agreed_price_minor, 'currency', cu.code, 'status', k.status,
    'created_at', k.created_at, 'started_at', k.started_at,
    'completed_at', k.completed_at, 'cancelled_at', k.cancelled_at,
    'counterpart_phone', case when k.status in ('accepted', 'in_progress') then pv.phone end,
    'full_address', case when k.status in ('accepted', 'in_progress') then op.full_address end,
    'review', (select jsonb_build_object('id', r.id, 'rating', r.rating, 'comment', r.comment)
               from public.reviews r where r.contract_id = k.id and r.reviewer_id = k.client_id))
  from public.opportunities o
  join public.currencies cu on cu.id = k.currency_id
  join public.profiles other on other.id = case when k.client_id = auth.uid() then k.professional_user_id else k.client_id end
  left join public.profile_private pv on pv.profile_id = other.id
  left join public.opportunity_private op on op.opportunity_id = o.id
  where o.id = k.opportunity_id;
$$;

create function public.get_my_account() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'display_name', p.display_name, 'avatar_path', p.avatar_path, 'status', p.status,
    'phone', pv.phone, 'preferred_neighborhood_id', pv.preferred_neighborhood_id,
    'professional_id', (select id from public.professional_profiles where user_id = p.id),
    'is_admin', private.is_admin())
  from public.profiles p left join public.profile_private pv on pv.profile_id = p.id
  where p.id = auth.uid();
$$;

-- Tudo o que o usuário atual pode ver além dos dados públicos de uma oportunidade.
create function public.get_opportunity_context(p_opportunity_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'full_address', case when private.can_view_opportunity_private(o.id)
      then (select full_address from public.opportunity_private where opportunity_id = o.id) end,
    'can_edit', o.client_id = auth.uid() and o.status = 'open'
      and not exists (select 1 from public.contracts where opportunity_id = o.id),
    'proposals', coalesce((select jsonb_agg(private.proposal_json(pr) order by pr.price_minor)
      from public.proposals pr
      where pr.opportunity_id = o.id and o.client_id = auth.uid() and pr.status <> 'withdrawn'), '[]'),
    'my_proposal', (select private.proposal_json(pr) from public.proposals pr
      where pr.opportunity_id = o.id and pr.professional_id = private.my_professional_id()),
    'contracts', coalesce((select jsonb_agg(private.contract_json(k) order by k.created_at)
      from public.contracts k
      where k.opportunity_id = o.id and auth.uid() in (k.client_id, k.professional_user_id)), '[]'))
  from public.opportunities o
  where o.id = p_opportunity_id and auth.uid() is not null and private.can_view_opportunity(o.id);
$$;

create function public.get_my_activity() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'opportunities', coalesce((select jsonb_agg(private.opportunity_json(o) order by o.created_at desc)
      from (select * from public.opportunities where client_id = auth.uid() order by created_at desc limit 100) o), '[]'),
    'proposals', coalesce((select jsonb_agg(private.proposal_json(pr) order by pr.created_at desc)
      from (select * from public.proposals where professional_id = private.my_professional_id()
            order by created_at desc limit 100) pr), '[]'),
    'contracts', coalesce((select jsonb_agg(private.contract_json(k) order by k.created_at desc)
      from (select * from public.contracts where auth.uid() in (client_id, professional_user_id)
            order by created_at desc limit 100) k), '[]'));
$$;

-- ---------------------------------------------------------------- Administração

create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'stats', jsonb_build_object(
      'users', (select count(*) from public.profiles),
      'professionals', (select count(*) from public.professional_profiles),
      'open_opportunities', (select count(*) from public.opportunities where status = 'open'),
      'active_contracts', (select count(*) from public.contracts where status in ('accepted', 'in_progress')),
      'completed_contracts', (select count(*) from public.contracts where status = 'completed'),
      'reviews', (select count(*) from public.reviews)),
    'reports', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'target_type', r.target_type, 'target_id', r.target_id, 'reason', r.reason,
        'details', r.details, 'created_at', r.created_at,
        'target_label', case r.target_type
          when 'opportunity' then (select title from public.opportunities where id = r.target_id)
          when 'professional' then (select p.display_name from public.professional_profiles pp
                                    join public.profiles p on p.id = pp.user_id where pp.id = r.target_id)
          when 'profile' then (select display_name from public.profiles where id = r.target_id)
          when 'proposal' then (select left(description, 120) from public.proposals where id = r.target_id)
          when 'review' then (select job_title || ': ' || left(comment, 100) from public.reviews where id = r.target_id) end
      ) order by r.created_at) from public.reports r where r.status = 'open'), '[]'),
    'verifications', coalesce((select jsonb_agg(jsonb_build_object(
        'id', v.id, 'professional_id', v.professional_id, 'name', p.display_name,
        'document_path', v.document_path, 'created_at', v.created_at) order by v.created_at)
      from public.verification_requests v
      join public.professional_profiles pp on pp.id = v.professional_id
      join public.profiles p on p.id = pp.user_id
      where v.status = 'pending'), '[]'));
end $$;

-- ---------------------------------------------------------------- Permissões de execução

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig, n.nspname, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prokind = 'f'
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke all on function %s from public', f.sig);
    if f.nspname = 'public' then
      execute format('revoke all on function %s from anon, authenticated', f.sig);
      execute format('grant execute on function %s to authenticated, service_role', f.sig);
      if f.proname in ('get_catalog', 'search_opportunities', 'get_opportunity',
                       'search_professionals', 'get_professional') then
        execute format('grant execute on function %s to anon', f.sig);
      end if;
    end if;
  end loop;
end $$;
