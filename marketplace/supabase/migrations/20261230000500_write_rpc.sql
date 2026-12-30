-- 05. Operações de escrita (RPC). Cada chamada roda em uma única transação
-- e é compartilhada pelo site e pelo aplicativo móvel.

-- ---------------------------------------------------------------- Perfil profissional

-- p_data: { city_id, headline, bio, experience_years, availability, available_days[],
--   available_hours, is_published, category_ids[], neighborhood_ids[], whole_city,
--   prices[{label, amount_minor, billing_model}] }
create function public.save_professional_profile(p_data jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_city public.cities;
  v_id uuid;
  v_categories uuid[];
  v_areas uuid[];
  v_days smallint[];
  v_prices jsonb := coalesce(p_data -> 'prices', '[]');
  v_whole boolean := coalesce((p_data ->> 'whole_city')::boolean, false);
begin
  select * into v_city from public.cities where id = (p_data ->> 'city_id')::uuid and is_active;
  if v_city.id is null then perform private.fail('invalid_city'); end if;

  select coalesce(array_agg(value::uuid order by ord), '{}') into v_categories
  from jsonb_array_elements_text(coalesce(p_data -> 'category_ids', '[]')) with ordinality as x(value, ord);
  select coalesce(array_agg(distinct value::uuid), '{}') into v_areas
  from jsonb_array_elements_text(coalesce(p_data -> 'neighborhood_ids', '[]'));
  select coalesce(array_agg(distinct value::smallint order by value::smallint), '{}') into v_days
  from jsonb_array_elements_text(coalesce(p_data -> 'available_days', '[]'));

  if cardinality(v_categories) not between 1 and 5
     or (select count(*) from public.categories where id = any (v_categories) and is_active) <> cardinality(v_categories) then
    perform private.fail('invalid_categories');
  end if;
  if not v_whole and (cardinality(v_areas) = 0
     or (select count(*) from public.neighborhoods
         where id = any (v_areas) and city_id = v_city.id and is_active) <> cardinality(v_areas)) then
    perform private.fail('invalid_service_areas');
  end if;
  if jsonb_typeof(v_prices) <> 'array' or jsonb_array_length(v_prices) not between 1 and 6 then
    perform private.fail('invalid_prices');
  end if;

  insert into public.professional_profiles as pp
    (user_id, city_id, headline, bio, experience_years, availability, available_days, available_hours, is_published)
  values (v_uid, v_city.id, p_data ->> 'headline', p_data ->> 'bio',
    coalesce((p_data ->> 'experience_years')::smallint, 0),
    coalesce(p_data ->> 'availability', 'available'), v_days,
    coalesce(p_data ->> 'available_hours', ''),
    coalesce((p_data ->> 'is_published')::boolean, true))
  on conflict (user_id) do update set
    city_id = excluded.city_id, headline = excluded.headline, bio = excluded.bio,
    experience_years = excluded.experience_years, availability = excluded.availability,
    available_days = excluded.available_days, available_hours = excluded.available_hours,
    is_published = excluded.is_published
  returning pp.id into v_id;

  delete from public.professional_categories where professional_id = v_id;
  insert into public.professional_categories (professional_id, category_id, position)
  select v_id, c, (ord - 1)::smallint from unnest(v_categories) with ordinality as x(c, ord);

  delete from public.service_areas where professional_id = v_id;
  if v_whole then
    insert into public.service_areas (professional_id, city_id) values (v_id, v_city.id);
  else
    insert into public.service_areas (professional_id, city_id, neighborhood_id)
    select v_id, v_city.id, a from unnest(v_areas) a;
  end if;

  delete from public.professional_prices where professional_id = v_id;
  perform private.check_public_text(variadic array(select e ->> 'label' from jsonb_array_elements(v_prices) e));
  insert into public.professional_prices (professional_id, label, amount_minor, currency_id, billing_model, position)
  select v_id, btrim(e ->> 'label'), (e ->> 'amount_minor')::bigint, v_city.currency_id,
         e ->> 'billing_model', (ord - 1)::smallint
  from jsonb_array_elements(v_prices) with ordinality as x(e, ord);

  return v_id;
end $$;

create function public.add_portfolio_photo(p_storage_path text, p_caption text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_pro uuid := private.my_professional_id(); v_count int; v_id uuid;
begin
  if v_pro is null then perform private.fail('professional_required'); end if;
  perform 1 from public.professional_profiles where id = v_pro for update;
  perform private.check_storage_object('portfolio', p_storage_path, v_uid);
  perform private.check_public_text(p_caption);
  select count(*) into v_count from public.portfolio_photos where professional_id = v_pro;
  if v_count >= 12 then perform private.fail('too_many_photos'); end if;
  insert into public.portfolio_photos (professional_id, storage_path, caption, position)
  values (v_pro, p_storage_path, btrim(coalesce(p_caption, '')),
    coalesce((select max(position) + 1 from public.portfolio_photos where professional_id = v_pro), 0))
  returning id into v_id;
  return v_id;
end $$;

create function public.remove_portfolio_photo(p_photo_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_path text;
begin
  delete from public.portfolio_photos
  where id = p_photo_id and professional_id = private.my_professional_id()
  returning storage_path into v_path;
  if v_path is null then perform private.fail('not_found'); end if;
  return v_path;
end $$;

create function public.request_verification(p_document_path text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_pro public.professional_profiles; v_id uuid;
begin
  select * into v_pro from public.professional_profiles where user_id = v_uid for update;
  if v_pro.id is null then perform private.fail('professional_required'); end if;
  if v_pro.verification_status in ('pending', 'verified') then perform private.fail('verification_exists'); end if;
  perform private.check_storage_object('identity-documents', p_document_path, v_uid);
  insert into public.verification_requests (professional_id, document_path)
  values (v_pro.id, p_document_path) returning id into v_id;
  update public.professional_profiles set verification_status = 'pending' where id = v_pro.id;
  return v_id;
end $$;

-- ---------------------------------------------------------------- Oportunidades

-- Valida os campos comuns de criação e edição e devolve o bairro escolhido.
create function private.opportunity_neighborhood(p_data jsonb) returns public.neighborhoods
language plpgsql stable security definer set search_path = '' as $$
declare v_n public.neighborhoods; v_point extensions.geography;
begin
  if not exists (select 1 from public.categories where id = (p_data ->> 'category_id')::uuid and is_active) then
    perform private.fail('invalid_category');
  end if;
  select n.* into v_n from public.neighborhoods n
  join public.cities c on c.id = n.city_id
  where n.id = (p_data ->> 'neighborhood_id')::uuid and n.is_active and c.is_active;
  if v_n.id is null then perform private.fail('invalid_neighborhood'); end if;
  v_point := private.make_point((p_data ->> 'lat')::float8, (p_data ->> 'lng')::float8);
  -- 3 km de tolerância mais a margem da grade pública.
  if not extensions.st_dwithin(v_n.center, v_point, 3500) then
    perform private.fail('location_outside_neighborhood');
  end if;
  perform private.check_future_date((p_data ->> 'start_date')::date, v_n.city_id);
  return v_n;
end $$;

-- p_data: { category_id, neighborhood_id, title, description, lat, lng, full_address,
--   is_open_budget, budget_min_minor, budget_max_minor, start_date, estimated_duration,
--   professionals_needed, photo_paths[], exact_lat?, exact_lng? }
create function public.create_opportunity(p_data jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_n public.neighborhoods := private.opportunity_neighborhood(p_data);
  v_open boolean := coalesce((p_data ->> 'is_open_budget')::boolean, false);
  v_photos text[] := array(select jsonb_array_elements_text(coalesce(p_data -> 'photo_paths', '[]')));
  v_id uuid; v_path text; v_i int := 0;
begin
  perform 1 from public.profiles where id = v_uid for update;
  if (select count(*) from public.opportunities
      where client_id = v_uid and created_at > now() - interval '1 day') >= 10 then
    perform private.fail('rate_limited');
  end if;
  if cardinality(v_photos) > 5 then perform private.fail('too_many_photos'); end if;

  insert into public.opportunities (client_id, category_id, city_id, neighborhood_id, title, description,
    approx_location, currency_id, is_open_budget, budget_min_minor, budget_max_minor,
    start_date, estimated_duration, professionals_needed)
  values (v_uid, (p_data ->> 'category_id')::uuid, v_n.city_id, v_n.id, p_data ->> 'title', p_data ->> 'description',
    private.make_point((p_data ->> 'lat')::float8, (p_data ->> 'lng')::float8),
    (select currency_id from public.cities where id = v_n.city_id), v_open,
    case when v_open then null else (p_data ->> 'budget_min_minor')::bigint end,
    case when v_open then null else (p_data ->> 'budget_max_minor')::bigint end,
    (p_data ->> 'start_date')::date, btrim(p_data ->> 'estimated_duration'),
    coalesce((p_data ->> 'professionals_needed')::smallint, 1))
  returning id into v_id;

  insert into public.opportunity_private (opportunity_id, full_address, exact_location)
  values (v_id, p_data ->> 'full_address',
    case when p_data ? 'exact_lat' and p_data ->> 'exact_lat' is not null
      then private.make_point((p_data ->> 'exact_lat')::float8, (p_data ->> 'exact_lng')::float8) end);

  foreach v_path in array v_photos loop
    perform private.check_storage_object('opportunity-photos', v_path, v_uid);
    insert into public.opportunity_photos (opportunity_id, storage_path, position) values (v_id, v_path, v_i);
    v_i := v_i + 1;
  end loop;
  return v_id;
end $$;

create function private.lock_own_opportunity(p_id uuid, p_uid uuid) returns public.opportunities
language plpgsql security definer set search_path = '' as $$
declare v_opp public.opportunities;
begin
  select * into v_opp from public.opportunities where id = p_id and client_id = p_uid for update;
  if v_opp.id is null then perform private.fail('not_found'); end if;
  return v_opp;
end $$;

-- Edição permitida enquanto a oportunidade está aberta e sem contratações.
create function public.update_opportunity(p_opportunity_id uuid, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_opp public.opportunities := private.lock_own_opportunity(p_opportunity_id, v_uid);
  v_n public.neighborhoods;
  v_open boolean := coalesce((p_data ->> 'is_open_budget')::boolean, false);
begin
  if v_opp.status <> 'open' or exists (select 1 from public.contracts where opportunity_id = v_opp.id) then
    perform private.fail('opportunity_locked');
  end if;
  v_n := private.opportunity_neighborhood(p_data);
  if v_n.city_id <> v_opp.city_id then perform private.fail('invalid_neighborhood'); end if;
  update public.opportunities set
    category_id = (p_data ->> 'category_id')::uuid, neighborhood_id = v_n.id,
    title = p_data ->> 'title', description = p_data ->> 'description',
    approx_location = private.make_point((p_data ->> 'lat')::float8, (p_data ->> 'lng')::float8),
    is_open_budget = v_open,
    budget_min_minor = case when v_open then null else (p_data ->> 'budget_min_minor')::bigint end,
    budget_max_minor = case when v_open then null else (p_data ->> 'budget_max_minor')::bigint end,
    start_date = (p_data ->> 'start_date')::date,
    estimated_duration = btrim(p_data ->> 'estimated_duration'),
    professionals_needed = coalesce((p_data ->> 'professionals_needed')::smallint, 1)
  where id = v_opp.id;
  update public.opportunity_private set full_address = p_data ->> 'full_address' where opportunity_id = v_opp.id;
end $$;

-- Encerra uma oportunidade aberta. Se já houve serviço concluído, ela é
-- marcada como concluída; caso contrário, cancelada.
create function public.cancel_opportunity(p_opportunity_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_opp public.opportunities := private.lock_own_opportunity(p_opportunity_id, v_uid);
  v_status text;
begin
  if v_opp.status <> 'open' then perform private.fail('opportunity_closed'); end if;
  if exists (select 1 from public.contracts
             where opportunity_id = v_opp.id and status in ('accepted', 'in_progress')) then
    perform private.fail('has_active_contracts');
  end if;
  v_status := case when exists (select 1 from public.contracts
                                where opportunity_id = v_opp.id and status = 'completed')
                   then 'completed' else 'cancelled' end;
  update public.opportunities set status = v_status where id = v_opp.id;
  update public.proposals set status = 'rejected' where opportunity_id = v_opp.id and status = 'pending';
  return v_status;
end $$;

-- ---------------------------------------------------------------- Propostas

-- Envia, edita (se pendente) ou reenvia (se retirada) a única proposta do profissional.
create function public.submit_proposal(
  p_opportunity_id uuid, p_price_minor bigint, p_estimated_duration text,
  p_available_date date, p_description text, p_message text default '',
  p_replace boolean default false
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_pro public.professional_profiles;
  v_opp public.opportunities;
  v_prop public.proposals;
  v_id uuid;
begin
  select * into v_pro from public.professional_profiles where user_id = v_uid;
  if v_pro.id is null or not v_pro.is_published or v_pro.is_hidden then perform private.fail('professional_required'); end if;

  select * into v_opp from public.opportunities where id = p_opportunity_id for update;
  if v_opp.id is null or not private.can_view_opportunity(v_opp.id) then perform private.fail('not_found'); end if;
  if v_opp.client_id = v_uid then perform private.fail('own_opportunity'); end if;
  if v_opp.status <> 'open' or v_opp.is_hidden then perform private.fail('opportunity_closed'); end if;
  perform private.check_future_date(p_available_date, v_opp.city_id);

  select * into v_prop from public.proposals
  where opportunity_id = v_opp.id and professional_id = v_pro.id for update;

  if v_prop.id is not null then
    if v_prop.status = 'withdrawn' or (v_prop.status = 'pending' and p_replace) then
      update public.proposals set price_minor = p_price_minor, estimated_duration = btrim(p_estimated_duration),
        available_date = p_available_date, description = p_description,
        message = coalesce(p_message, ''), status = 'pending'
      where id = v_prop.id;
      return v_prop.id;
    end if;
    perform private.fail('duplicate_proposal');
  end if;

  perform 1 from public.professional_profiles where id = v_pro.id for update;
  if (select count(*) from public.proposals
      where professional_id = v_pro.id and created_at > now() - interval '1 day') >= 30 then
    perform private.fail('rate_limited');
  end if;

  insert into public.proposals (opportunity_id, professional_id, price_minor, currency_id,
    estimated_duration, available_date, description, message)
  values (v_opp.id, v_pro.id, p_price_minor, v_opp.currency_id,
    btrim(p_estimated_duration), p_available_date, p_description, coalesce(p_message, ''))
  returning id into v_id;
  return v_id;
end $$;

-- Bloqueia sempre na mesma ordem: oportunidade e depois proposta.
create function private.lock_proposal(p_id uuid) returns public.proposals
language plpgsql security definer set search_path = '' as $$
declare v_opp uuid; v_prop public.proposals;
begin
  select opportunity_id into v_opp from public.proposals where id = p_id;
  if v_opp is null then perform private.fail('not_found'); end if;
  perform 1 from public.opportunities where id = v_opp for update;
  select * into v_prop from public.proposals where id = p_id for update;
  return v_prop;
end $$;

create function public.withdraw_proposal(p_proposal_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_prop public.proposals := private.lock_proposal(p_proposal_id);
begin
  if v_prop.professional_id is distinct from private.my_professional_id() then perform private.fail('not_found'); end if;
  if v_prop.status <> 'pending' then perform private.fail('proposal_not_pending'); end if;
  update public.proposals set status = 'withdrawn' where id = v_prop.id;
end $$;

create function public.reject_proposal(p_proposal_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_prop public.proposals := private.lock_proposal(p_proposal_id);
begin
  if not private.owns_opportunity(v_prop.opportunity_id) then perform private.fail('not_found'); end if;
  if v_prop.status <> 'pending' then perform private.fail('proposal_not_pending'); end if;
  update public.proposals set status = 'rejected' where id = v_prop.id;
end $$;

-- Aceite transacional. O bloqueio da linha da oportunidade faz aceites
-- simultâneos esperarem um pelo outro; o gatilho de contracts confere as vagas.
-- p_expected_price_minor evita aceitar um valor alterado nesse meio-tempo.
create function public.accept_proposal(
  p_proposal_id uuid, p_full_address text default null, p_expected_price_minor bigint default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_user();
  v_prop public.proposals := private.lock_proposal(p_proposal_id);
  v_opp public.opportunities;
  v_pro_user uuid;
  v_taken int;
  v_id uuid;
begin
  select * into v_opp from public.opportunities where id = v_prop.opportunity_id;
  if v_opp.client_id <> v_uid then perform private.fail('not_found'); end if;

  select count(*) into v_taken from public.contracts
  where opportunity_id = v_opp.id and status <> 'cancelled';
  if v_prop.status = 'accepted' then perform private.fail('proposal_not_pending'); end if;
  if v_taken >= v_opp.professionals_needed then perform private.fail('capacity_reached'); end if;
  if v_opp.status <> 'open' or v_opp.is_hidden then perform private.fail('opportunity_closed'); end if;
  if v_prop.status <> 'pending' then perform private.fail('proposal_not_pending'); end if;
  if p_expected_price_minor is not null and p_expected_price_minor <> v_prop.price_minor then
    perform private.fail('proposal_changed');
  end if;

  select pp.user_id into v_pro_user from public.professional_profiles pp
  join public.profiles p on p.id = pp.user_id
  where pp.id = v_prop.professional_id and not pp.is_hidden and p.status = 'active';
  if v_pro_user is null then perform private.fail('professional_unavailable'); end if;

  if nullif(btrim(coalesce(p_full_address, '')), '') is not null then
    update public.opportunity_private set full_address = p_full_address where opportunity_id = v_opp.id;
  end if;
  if not exists (select 1 from public.opportunity_private
                 where opportunity_id = v_opp.id and full_address is not null) then
    perform private.fail('address_required');
  end if;

  update public.proposals set status = 'accepted' where id = v_prop.id;
  insert into public.contracts (opportunity_id, proposal_id, client_id, professional_id,
    professional_user_id, agreed_price_minor, currency_id)
  values (v_opp.id, v_prop.id, v_uid, v_prop.professional_id, v_pro_user, v_prop.price_minor, v_prop.currency_id)
  returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------- Contratações e avaliações

-- in_progress e cancelled: qualquer parte. completed: somente o contratante.
create function public.update_contract_status(p_contract_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_c public.contracts; v_opp uuid;
begin
  select opportunity_id into v_opp from public.contracts
  where id = p_contract_id and v_uid in (client_id, professional_user_id);
  if v_opp is null then perform private.fail('not_found'); end if;
  perform 1 from public.opportunities where id = v_opp for update;
  select * into v_c from public.contracts where id = p_contract_id for update;

  if p_status is null or p_status not in ('in_progress', 'completed', 'cancelled') or p_status = v_c.status then
    perform private.fail('invalid_transition');
  end if;
  if p_status = 'completed' and v_uid <> v_c.client_id then perform private.fail('forbidden'); end if;
  update public.contracts set status = p_status where id = v_c.id;
end $$;

create function public.create_review(p_contract_id uuid, p_rating integer, p_comment text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_id uuid;
begin
  if not private.is_contract_party(p_contract_id) then perform private.fail('not_found'); end if;
  if p_rating is null or p_rating not between 1 and 5 then perform private.fail('invalid_rating'); end if;
  if exists (select 1 from public.reviews where contract_id = p_contract_id and reviewer_id = v_uid) then
    perform private.fail('duplicate_review');
  end if;
  begin
    insert into public.reviews (contract_id, reviewer_id, rating, comment)
    values (p_contract_id, v_uid, p_rating, coalesce(p_comment, ''))
    returning id into v_id;
  exception when unique_violation then
    perform private.fail('duplicate_review');
  end;
  return v_id;
end $$;

-- ---------------------------------------------------------------- Denúncias

create function public.create_report(p_target_type text, p_target_id uuid, p_reason text, p_details text default '')
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_user(); v_owner uuid; v_id uuid;
begin
  case p_target_type
    when 'profile' then
      select id into v_owner from public.profiles where id = p_target_id
        and (private.profile_is_public(id) or exists (select 1 from public.contracts
          where v_uid in (client_id, professional_user_id) and p_target_id in (client_id, professional_user_id)));
    when 'professional' then
      select user_id into v_owner from public.professional_profiles
      where id = p_target_id and private.professional_is_public(id);
    when 'opportunity' then
      select client_id into v_owner from public.opportunities
      where id = p_target_id and private.can_view_opportunity(id);
    when 'proposal' then
      select pp.user_id into v_owner from public.proposals pr
      join public.professional_profiles pp on pp.id = pr.professional_id
      where pr.id = p_target_id and private.owns_opportunity(pr.opportunity_id);
    when 'review' then
      select reviewer_id into v_owner from public.reviews where id = p_target_id and not is_hidden;
    else perform private.fail('invalid_target');
  end case;
  if v_owner is null then perform private.fail('not_found'); end if;
  if v_owner = v_uid then perform private.fail('invalid_target'); end if;

  perform 1 from public.profiles where id = v_uid for update;
  if (select count(*) from public.reports where reporter_id = v_uid and created_at > now() - interval '1 day') >= 10 then
    perform private.fail('rate_limited');
  end if;
  begin
    insert into public.reports (reporter_id, target_type, target_id, reason, details)
    values (v_uid, p_target_type, p_target_id, p_reason, btrim(coalesce(p_details, '')))
    returning id into v_id;
  exception when unique_violation then
    perform private.fail('duplicate_report');
  end;
  return v_id;
end $$;

-- ---------------------------------------------------------------- Administração

create function public.admin_resolve_report(p_report_id uuid, p_action text, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_admin(); v_r public.reports; v_owner uuid;
begin
  select * into v_r from public.reports where id = p_report_id for update;
  if v_r.id is null then perform private.fail('not_found'); end if;
  if v_r.status <> 'open' then perform private.fail('invalid_transition'); end if;
  if p_action is null or p_action not in ('dismiss', 'hide', 'suspend') then perform private.fail('invalid_action'); end if;

  if p_action = 'hide' then
    case v_r.target_type
      when 'opportunity' then update public.opportunities set is_hidden = true where id = v_r.target_id;
      when 'review' then update public.reviews set is_hidden = true where id = v_r.target_id;
      when 'professional' then update public.professional_profiles set is_hidden = true where id = v_r.target_id;
      else perform private.fail('invalid_action');
    end case;
  elsif p_action = 'suspend' then
    v_owner := case v_r.target_type
      when 'profile' then v_r.target_id
      when 'professional' then (select user_id from public.professional_profiles where id = v_r.target_id)
      when 'opportunity' then (select client_id from public.opportunities where id = v_r.target_id)
      when 'proposal' then (select pp.user_id from public.proposals pr
                            join public.professional_profiles pp on pp.id = pr.professional_id where pr.id = v_r.target_id)
      when 'review' then (select reviewer_id from public.reviews where id = v_r.target_id) end;
    if v_owner is null then perform private.fail('not_found'); end if;
    if exists (select 1 from public.admin_users where profile_id = v_owner) then perform private.fail('forbidden'); end if;
    update public.profiles set status = 'suspended' where id = v_owner;
  end if;

  update public.reports set status = case when p_action = 'dismiss' then 'dismissed' else 'resolved' end,
    resolved_by = v_uid, resolved_at = now(), resolution = left(nullif(btrim(coalesce(p_note, '')), ''), 300)
  where id = v_r.id;
  perform private.audit('report.' || p_action, v_r.target_type, v_r.target_id, jsonb_build_object('report_id', v_r.id));
end $$;

create function public.admin_review_verification(p_request_id uuid, p_approve boolean, p_note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_admin(); v_req public.verification_requests;
begin
  select * into v_req from public.verification_requests where id = p_request_id for update;
  if v_req.id is null then perform private.fail('not_found'); end if;
  if v_req.status <> 'pending' or p_approve is null then perform private.fail('invalid_transition'); end if;
  update public.verification_requests set status = case when p_approve then 'approved' else 'rejected' end,
    reviewed_by = v_uid, reviewed_at = now(), review_note = left(nullif(btrim(coalesce(p_note, '')), ''), 300)
  where id = v_req.id;
  update public.professional_profiles
  set verification_status = case when p_approve then 'verified' else 'rejected' end
  where id = v_req.professional_id;
  perform private.audit(case when p_approve then 'verification.approve' else 'verification.reject' end,
    'professional', v_req.professional_id, jsonb_build_object('request_id', v_req.id));
end $$;
