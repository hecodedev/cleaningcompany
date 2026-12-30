-- 04. Privilégios e políticas RLS.
-- Leituras diretas passam por RLS. Escritas diretas existem apenas para
-- colunas específicas de dados do próprio usuário. Operações com várias
-- tabelas ou mudança de status acontecem somente pelas funções RPC.

grant execute on function
  private.is_admin(),
  private.is_active_user(),
  private.my_professional_id(),
  private.professional_is_public(uuid),
  private.profile_is_public(uuid),
  private.owns_opportunity(uuid),
  private.is_opportunity_participant(uuid),
  private.can_view_opportunity(uuid),
  private.can_view_opportunity_private(uuid),
  private.is_contract_party(uuid)
to anon, authenticated, service_role;

-- Catálogo e localidades: leitura pública, escrita só administrativa.
grant select on public.currencies, public.countries, public.states,
  public.cities, public.neighborhoods, public.categories to anon, authenticated;

create policy currencies_read on public.currencies for select to anon, authenticated using (true);
create policy countries_read on public.countries for select to anon, authenticated using (true);
create policy states_read on public.states for select to anon, authenticated using (true);
create policy cities_read on public.cities for select to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy neighborhoods_read on public.neighborhoods for select to anon, authenticated
  using (is_active or (select private.is_admin()));
create policy categories_read on public.categories for select to anon, authenticated
  using (is_active or (select private.is_admin()));

-- Perfis: público apenas para profissionais publicados.
grant select on public.profiles to anon, authenticated;
grant update (display_name, avatar_path) on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to anon, authenticated
  using (id = (select auth.uid()) or private.profile_is_public(id) or (select private.is_admin()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid()) and status = 'active')
  with check (id = (select auth.uid()) and status = 'active');

grant select on public.profile_private to authenticated;
grant update (phone, preferred_neighborhood_id) on public.profile_private to authenticated;
create policy profile_private_read_own on public.profile_private for select to authenticated
  using (profile_id = (select auth.uid()));
create policy profile_private_update_own on public.profile_private for update to authenticated
  using (profile_id = (select auth.uid()) and (select private.is_active_user()))
  with check (profile_id = (select auth.uid()));

-- admin_users: sem nenhuma concessão a anon/authenticated. RLS nega tudo.
create policy admin_users_deny_all on public.admin_users for all to anon, authenticated
  using (false) with check (false);

-- Profissionais.
grant select on public.professional_profiles, public.professional_categories,
  public.service_areas, public.professional_prices, public.portfolio_photos to anon, authenticated;
grant update (headline, bio, experience_years, availability, available_days, available_hours, is_published)
  on public.professional_profiles to authenticated;

create policy professional_profiles_read on public.professional_profiles for select to anon, authenticated
  using (user_id = (select auth.uid()) or private.professional_is_public(id) or (select private.is_admin()));
create policy professional_profiles_update_own on public.professional_profiles for update to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_user()))
  with check (user_id = (select auth.uid()));

create policy professional_categories_read on public.professional_categories for select to anon, authenticated
  using (professional_id = (select private.my_professional_id())
         or private.professional_is_public(professional_id) or (select private.is_admin()));
create policy service_areas_read on public.service_areas for select to anon, authenticated
  using (professional_id = (select private.my_professional_id())
         or private.professional_is_public(professional_id) or (select private.is_admin()));
create policy professional_prices_read on public.professional_prices for select to anon, authenticated
  using (professional_id = (select private.my_professional_id())
         or private.professional_is_public(professional_id) or (select private.is_admin()));
create policy portfolio_photos_read on public.portfolio_photos for select to anon, authenticated
  using (professional_id = (select private.my_professional_id())
         or private.professional_is_public(professional_id) or (select private.is_admin()));

grant select on public.verification_requests to authenticated;
create policy verification_requests_read on public.verification_requests for select to authenticated
  using (professional_id = (select private.my_professional_id()) or (select private.is_admin()));

-- Oportunidades. A coluna client_id fica fora da leitura direta para não
-- permitir agrupar anúncios de um mesmo contratante; os clientes usam as RPCs.
grant select (id, category_id, city_id, neighborhood_id, title, description, approx_location,
  currency_id, is_open_budget, budget_min_minor, budget_max_minor, start_date,
  estimated_duration, professionals_needed, status, proposal_count, is_hidden, created_at, updated_at)
  on public.opportunities to anon, authenticated;
create policy opportunities_read on public.opportunities for select to anon, authenticated
  using (private.can_view_opportunity(id));

grant select on public.opportunity_private to authenticated;
grant update (full_address) on public.opportunity_private to authenticated;
create policy opportunity_private_read on public.opportunity_private for select to authenticated
  using (private.can_view_opportunity_private(opportunity_id));
create policy opportunity_private_update_own on public.opportunity_private for update to authenticated
  using (private.owns_opportunity(opportunity_id) and (select private.is_active_user()))
  with check (private.owns_opportunity(opportunity_id));

grant select on public.opportunity_photos to anon, authenticated;
create policy opportunity_photos_read on public.opportunity_photos for select to anon, authenticated
  using (private.can_view_opportunity(opportunity_id));

-- Propostas: autor, dono da oportunidade e administração.
grant select on public.proposals to authenticated;
create policy proposals_read on public.proposals for select to authenticated
  using (professional_id = (select private.my_professional_id())
         or (status <> 'withdrawn' and private.owns_opportunity(opportunity_id))
         or (select private.is_admin()));

-- Contratações: somente as partes e a administração.
grant select on public.contracts, public.contract_events to authenticated;
create policy contracts_read on public.contracts for select to authenticated
  using ((select auth.uid()) in (client_id, professional_user_id) or (select private.is_admin()));
create policy contract_events_read on public.contract_events for select to authenticated
  using (private.is_contract_party(contract_id) or (select private.is_admin()));

-- Avaliações: leitura pública sem identificar a conta do avaliador.
grant select (id, contract_id, professional_id, job_title, reviewer_name, rating, comment,
  is_hidden, created_at, updated_at) on public.reviews to anon, authenticated;
grant update (rating, comment) on public.reviews to authenticated;
create policy reviews_read on public.reviews for select to anon, authenticated
  using ((not is_hidden and private.professional_is_public(professional_id))
         or reviewer_id = (select auth.uid()) or (select private.is_admin()));
create policy reviews_update_own on public.reviews for update to authenticated
  using (reviewer_id = (select auth.uid()) and not is_hidden and (select private.is_active_user()))
  with check (reviewer_id = (select auth.uid()) and not is_hidden);

-- Moderação.
grant select on public.reports, public.audit_logs to authenticated;
create policy reports_read on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select private.is_admin()));
create policy audit_logs_read_admin on public.audit_logs for select to authenticated
  using ((select private.is_admin()));
