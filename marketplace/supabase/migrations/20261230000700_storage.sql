-- 07. Armazenamento de arquivos. Caminho obrigatório: <user_id>/<uuid>.<extensão>

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('portfolio', 'portfolio', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('opportunity-photos', 'opportunity-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  -- Documentos de identidade: bucket privado, sem URL pública.
  ('identity-documents', 'identity-documents', false, 5242880,
   array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create function private.can_upload(p_bucket text, p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_limit int; v_ext text;
begin
  if v_uid is null or not private.is_active_user() then return false; end if;
  case p_bucket
    when 'avatars' then v_limit := 10; v_ext := '(jpg|jpeg|png|webp)';
    when 'portfolio' then v_limit := 30; v_ext := '(jpg|jpeg|png|webp)';
    when 'opportunity-photos' then v_limit := 200; v_ext := '(jpg|jpeg|png|webp)';
    when 'identity-documents' then v_limit := 5; v_ext := '(jpg|jpeg|png|webp|pdf)';
    else return false;
  end case;
  if p_name !~ ('^' || v_uid::text || '/[0-9a-f-]{36}\.' || v_ext || '$') then return false; end if;
  if p_bucket in ('portfolio', 'identity-documents') and private.my_professional_id() is null then
    return false;
  end if;
  return (select count(*) from storage.objects o
          where o.bucket_id = p_bucket and o.name like v_uid::text || '/%') < v_limit;
end $$;

-- Arquivos em uso não podem ser apagados pelo dono.
create function private.storage_object_in_use(p_bucket text, p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case p_bucket
    when 'avatars' then exists (select 1 from public.profiles where id = auth.uid() and avatar_path = p_name)
    when 'portfolio' then exists (select 1 from public.portfolio_photos where storage_path = p_name)
    when 'opportunity-photos' then exists (select 1 from public.opportunity_photos where storage_path = p_name)
    when 'identity-documents' then exists (select 1 from public.verification_requests where document_path = p_name)
    else true end;
$$;

revoke all on function private.can_upload(text, text), private.storage_object_in_use(text, text) from public;
grant execute on function private.can_upload(text, text), private.storage_object_in_use(text, text) to authenticated;

create policy marketplace_storage_insert on storage.objects for insert to authenticated
  with check (private.can_upload(bucket_id, name));

-- Buckets públicos servem arquivos pela URL pública. A listagem fica restrita ao dono.
create policy marketplace_storage_select_own on storage.objects for select to authenticated
  using (bucket_id in ('avatars', 'portfolio', 'opportunity-photos', 'identity-documents')
         and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy marketplace_storage_select_admin on storage.objects for select to authenticated
  using (bucket_id = 'identity-documents' and (select private.is_admin()));

create policy marketplace_storage_delete_own on storage.objects for delete to authenticated
  using (bucket_id in ('avatars', 'portfolio', 'opportunity-photos', 'identity-documents')
         and (storage.foldername(name))[1] = (select auth.uid())::text
         and not private.storage_object_in_use(bucket_id, name));
-- Sem política de UPDATE: arquivos enviados não podem ser sobrescritos.
