-- 03. Funções de autorização e gatilhos que garantem as regras de negócio
-- independentemente do caminho de escrita.

-- ---------------------------------------------------------------- Autorização

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_users a
    join public.profiles p on p.id = a.profile_id
    where a.profile_id = (select auth.uid()) and p.status = 'active'
  );
$$;

create function private.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and status = 'active');
$$;

create function private.require_user() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_status text;
begin
  if v_uid is null then perform private.fail('not_authenticated'); end if;
  select status into v_status from public.profiles where id = v_uid;
  if v_status is null then perform private.fail('not_authenticated'); end if;
  if v_status <> 'active' then perform private.fail('account_suspended'); end if;
  return v_uid;
end $$;

create function private.require_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_user();
begin
  if not private.is_admin() then perform private.fail('forbidden'); end if;
  return v_uid;
end $$;

create function private.my_professional_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.professional_profiles where user_id = (select auth.uid());
$$;

create function private.professional_is_public(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.professional_profiles pp
    join public.profiles p on p.id = pp.user_id
    where pp.id = p_id and pp.is_published and not pp.is_hidden and p.status = 'active'
  );
$$;

create function private.profile_is_public(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.professional_profiles pp
    join public.profiles p on p.id = pp.user_id
    where pp.user_id = p_id and pp.is_published and not pp.is_hidden and p.status = 'active'
  );
$$;

create function private.owns_opportunity(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.opportunities where id = p_id and client_id = (select auth.uid()));
$$;

create function private.is_opportunity_participant(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.proposals pr
    join public.professional_profiles pp on pp.id = pr.professional_id
    where pr.opportunity_id = p_id and pp.user_id = (select auth.uid())
  );
$$;

create function private.can_view_opportunity(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.opportunities o
    join public.profiles c on c.id = o.client_id
    where o.id = p_id and (
      (o.status = 'open' and not o.is_hidden and c.status = 'active')
      or o.client_id = (select auth.uid())
      or private.is_opportunity_participant(o.id)
      or private.is_admin()
    )
  );
$$;

-- Endereço: dono ou profissional com contratação ativa.
create function private.can_view_opportunity_private(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.owns_opportunity(p_id) or exists (
    select 1 from public.contracts
    where opportunity_id = p_id
      and professional_user_id = (select auth.uid())
      and status in ('accepted', 'in_progress')
  );
$$;

create function private.is_contract_party(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.contracts
    where id = p_id and (select auth.uid()) in (client_id, professional_user_id)
  );
$$;

-- ---------------------------------------------------------------- Utilitários

create function private.city_today(p_city uuid) returns date
language sql stable security definer set search_path = '' as $$
  select (now() at time zone timezone)::date from public.cities where id = p_city;
$$;

create function private.check_public_text(variadic p_texts text[]) returns void
language plpgsql immutable set search_path = '' as $$
declare t text;
begin
  foreach t in array coalesce(p_texts, '{}') loop
    if private.has_contact_info(t) then perform private.fail('contact_info_not_allowed'); end if;
  end loop;
end $$;

create function private.check_future_date(p_date date, p_city uuid) returns void
language plpgsql stable set search_path = '' as $$
declare v_today date := private.city_today(p_city);
begin
  if p_date is null or p_date < v_today or p_date > v_today + 365 then
    perform private.fail('invalid_date');
  end if;
end $$;

-- Confere se o arquivo pertence ao usuário e existe no bucket.
create function private.check_storage_object(p_bucket text, p_path text, p_owner uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_path is null or split_part(p_path, '/', 1) <> p_owner::text
     or not exists (select 1 from storage.objects o where o.bucket_id = p_bucket and o.name = p_path) then
    perform private.fail('invalid_file');
  end if;
end $$;

create function private.audit(p_action text, p_entity text, p_id uuid, p_meta jsonb default '{}')
returns void language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), p_action, p_entity, p_id, coalesce(p_meta, '{}'));
$$;

-- ---------------------------------------------------------------- Cadastro

-- Cria o perfil a cada nova conta. Metadados enviados pelo usuário nunca
-- concedem papéis: apenas o nome de exibição é aproveitado.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text := left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 80);
begin
  if char_length(v_name) < 2 or private.has_contact_info(v_name) then
    v_name := 'Usuário';
  end if;
  insert into public.profiles (id, display_name) values (new.id, v_name);
  insert into public.profile_private (profile_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();

-- Contas que já existiam antes desta migration.
insert into public.profiles (id, display_name)
select id, 'Usuário' from auth.users on conflict (id) do nothing;
insert into public.profile_private (profile_id)
select id from public.profiles on conflict (profile_id) do nothing;

-- ---------------------------------------------------------------- Validação de conteúdo

create function private.validate_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.display_name := regexp_replace(btrim(new.display_name), '\s+', ' ', 'g');
  if new.display_name is distinct from old.display_name then
    perform private.check_public_text(new.display_name);
  end if;
  if new.avatar_path is not null and new.avatar_path is distinct from old.avatar_path then
    perform private.check_storage_object('avatars', new.avatar_path, new.id);
  end if;
  return new;
end $$;
create trigger validate_profile before update on public.profiles
for each row execute function private.validate_profile();

create function private.validate_professional() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.headline := btrim(new.headline);
  new.bio := btrim(new.bio);
  new.available_hours := btrim(coalesce(new.available_hours, ''));
  if tg_op = 'INSERT' or (new.headline, new.bio, new.available_hours)
       is distinct from (old.headline, old.bio, old.available_hours) then
    perform private.check_public_text(new.headline, new.bio, new.available_hours);
  end if;
  return new;
end $$;
create trigger validate_professional before insert or update on public.professional_profiles
for each row execute function private.validate_professional();

create function private.validate_opportunity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.title := btrim(new.title);
  new.description := btrim(new.description);
  new.approx_location := private.approximate_point(new.approx_location);
  if tg_op = 'INSERT' or (new.title, new.description) is distinct from (old.title, old.description) then
    perform private.check_public_text(new.title, new.description);
  end if;
  if tg_op = 'UPDATE' and new.professionals_needed < old.professionals_needed
     and new.professionals_needed < (
       select count(*) from public.contracts where opportunity_id = new.id and status <> 'cancelled'
     ) then
    perform private.fail('capacity_reached');
  end if;
  return new;
end $$;
create trigger validate_opportunity before insert or update on public.opportunities
for each row execute function private.validate_opportunity();

create function private.validate_opportunity_private() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.full_address := nullif(btrim(coalesce(new.full_address, '')), '');
  if tg_op = 'UPDATE' and new.full_address is null and old.full_address is not null
     and exists (select 1 from public.contracts
                 where opportunity_id = new.opportunity_id and status in ('accepted', 'in_progress')) then
    perform private.fail('address_required');
  end if;
  return new;
end $$;
create trigger validate_opportunity_private before insert or update on public.opportunity_private
for each row execute function private.validate_opportunity_private();

-- ---------------------------------------------------------------- Propostas

create function private.validate_proposal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_opp public.opportunities; v_user uuid;
begin
  new.description := btrim(new.description);
  new.message := btrim(coalesce(new.message, ''));
  if tg_op = 'INSERT' then
    select * into v_opp from public.opportunities where id = new.opportunity_id for update;
    select user_id into v_user from public.professional_profiles where id = new.professional_id;
    if v_opp.client_id = v_user then perform private.fail('own_opportunity'); end if;
    if v_opp.status <> 'open' or v_opp.is_hidden then perform private.fail('opportunity_closed'); end if;
    if new.status <> 'pending' then perform private.fail('invalid_transition'); end if;
    new.currency_id := v_opp.currency_id;
    perform private.check_public_text(new.description, new.message);
    return new;
  end if;

  if (new.description, new.message) is distinct from (old.description, old.message) then
    perform private.check_public_text(new.description, new.message);
  end if;
  if new.status <> old.status and not (
       (old.status = 'pending' and new.status in ('accepted', 'rejected', 'withdrawn'))
    or (old.status = 'withdrawn' and new.status = 'pending')
  ) then
    perform private.fail('invalid_transition');
  end if;
  return new;
end $$;
create trigger validate_proposal before insert or update on public.proposals
for each row execute function private.validate_proposal();

create function private.sync_proposal_count() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_opp uuid := coalesce(new.opportunity_id, old.opportunity_id);
begin
  update public.opportunities set proposal_count = (
    select count(*) from public.proposals where opportunity_id = v_opp and status <> 'withdrawn'
  ) where id = v_opp;
  return null;
end $$;
create trigger sync_proposal_count after insert or delete or update of status on public.proposals
for each row execute function private.sync_proposal_count();

-- ---------------------------------------------------------------- Contratações

create function private.validate_contract() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_opp public.opportunities; v_prop public.proposals; v_taken integer;
begin
  -- O bloqueio da oportunidade serializa aceites concorrentes.
  select * into v_opp from public.opportunities where id = new.opportunity_id for update;

  if tg_op = 'INSERT' then
    select * into v_prop from public.proposals where id = new.proposal_id;
    if v_prop.status is distinct from 'accepted' then perform private.fail('proposal_not_accepted'); end if;
    if new.status <> 'accepted' then perform private.fail('invalid_transition'); end if;
    select count(*) into v_taken from public.contracts
    where opportunity_id = new.opportunity_id and status <> 'cancelled';
    if v_taken >= v_opp.professionals_needed then perform private.fail('capacity_reached'); end if;
    if v_opp.status <> 'open' then perform private.fail('opportunity_closed'); end if;
    return new;
  end if;

  if new.status = old.status then return new; end if;
  if not (
       (old.status = 'accepted' and new.status in ('in_progress', 'cancelled'))
    or (old.status = 'in_progress' and new.status in ('completed', 'cancelled'))
  ) then
    perform private.fail('invalid_transition');
  end if;
  if new.status = 'in_progress' then new.started_at := now(); end if;
  if new.status = 'completed' then new.completed_at := now(); end if;
  if new.status = 'cancelled' then
    new.cancelled_at := now();
    new.cancelled_by := auth.uid();
  end if;
  return new;
end $$;
create trigger validate_contract before insert or update on public.contracts
for each row execute function private.validate_contract();

-- Deriva o status da oportunidade a partir das contratações.
create function private.sync_opportunity_status(p_opp uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_opp public.opportunities;
  v_taken integer; v_done integer; v_running integer; v_status text;
begin
  select * into v_opp from public.opportunities where id = p_opp for update;
  if v_opp.status in ('cancelled', 'completed') then return; end if;
  select count(*) filter (where status <> 'cancelled'),
         count(*) filter (where status = 'completed'),
         count(*) filter (where status in ('in_progress', 'completed'))
    into v_taken, v_done, v_running
  from public.contracts where opportunity_id = p_opp;

  v_status := case
    when v_taken < v_opp.professionals_needed then 'open'
    when v_done = v_taken then 'completed'
    when v_running > 0 then 'in_progress'
    else 'filled' end;

  if v_status <> v_opp.status then
    update public.opportunities set status = v_status where id = p_opp;
  end if;
  if v_status <> 'open' then
    update public.proposals set status = 'rejected' where opportunity_id = p_opp and status = 'pending';
  end if;
end $$;

create function private.after_contract_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.status = old.status then return null; end if;
  insert into public.contract_events (contract_id, actor_id, from_status, to_status)
  values (new.id, auth.uid(), case when tg_op = 'UPDATE' then old.status end, new.status);
  if new.status = 'completed' then
    update public.professional_profiles set completed_jobs = completed_jobs + 1
    where id = new.professional_id;
  end if;
  perform private.sync_opportunity_status(new.opportunity_id);
  return null;
end $$;
create trigger after_contract_change after insert or update on public.contracts
for each row execute function private.after_contract_change();

-- ---------------------------------------------------------------- Avaliações

create function private.validate_review() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_c public.contracts;
begin
  new.comment := btrim(coalesce(new.comment, ''));
  if tg_op = 'UPDATE' then
    if (new.contract_id, new.reviewer_id, new.reviewee_id, new.professional_id)
       is distinct from (old.contract_id, old.reviewer_id, old.reviewee_id, old.professional_id) then
      perform private.fail('forbidden');
    end if;
    if new.comment is distinct from old.comment then perform private.check_public_text(new.comment); end if;
    return new;
  end if;

  select * into v_c from public.contracts where id = new.contract_id for share;
  if v_c.id is null then perform private.fail('contract_not_found'); end if;
  if v_c.status <> 'completed' then perform private.fail('contract_not_completed'); end if;
  -- Nesta fase, somente o contratante avalia o profissional.
  if new.reviewer_id <> v_c.client_id then perform private.fail('forbidden'); end if;
  perform private.check_public_text(new.comment);
  new.reviewee_id := v_c.professional_user_id;
  new.professional_id := v_c.professional_id;
  select title into new.job_title from public.opportunities where id = v_c.opportunity_id;
  select private.short_name(display_name) into new.reviewer_name from public.profiles where id = new.reviewer_id;
  return new;
end $$;
create trigger validate_review before insert or update on public.reviews
for each row execute function private.validate_review();

create function private.sync_rating() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_pro uuid := coalesce(new.professional_id, old.professional_id);
begin
  perform 1 from public.professional_profiles where id = v_pro for update;
  update public.professional_profiles pp
  set rating_avg = s.avg, review_count = s.total
  from (select round(avg(rating), 2) as avg, count(*) as total
        from public.reviews where professional_id = v_pro and not is_hidden) s
  where pp.id = v_pro;
  return null;
end $$;
create trigger sync_rating after insert or update or delete on public.reviews
for each row execute function private.sync_rating();
