-- 01. Fundação: extensões, esquema interno e funções utilitárias.

create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Esquema interno. Não é exposto pela API do Supabase.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;
grant usage on schema extensions to anon, authenticated, service_role;

-- Nenhuma tabela ou função nova fica acessível sem concessão explícita.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
-- A concessão padrão a PUBLIC é removida explicitamente na migration 06.
create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Erro de negócio com código estável, traduzido pelos clientes (site e app).
create function private.fail(p_code text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = p_code;
end $$;

create function private.normalize_text(p_text text) returns text
language sql stable set search_path = '' as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p_text, '')));
$$;

-- Detecta telefone ou e-mail em textos públicos.
create function private.has_contact_info(p_text text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(p_text, '') ~ '9?[0-9]{4}[[:space:].-]?[0-9]{4}'
      or coalesce(p_text, '') ~ '[[:alnum:]_.+-]+@[[:alnum:]_-]+\.[[:alnum:]_.]+';
$$;

create function private.make_point(p_lat double precision, p_lng double precision)
returns extensions.geography
language plpgsql immutable set search_path = '' as $$
begin
  if p_lat is null or p_lng is null
     or not (p_lat between -90 and 90) or not (p_lng between -180 and 180) then
    perform private.fail('invalid_location');
  end if;
  return extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography;
end $$;

-- Encaixa a coordenada no centro de uma célula de 0,005° (cerca de 550 m).
-- O resultado é determinístico: repetir a consulta não revela o ponto original.
create function private.snap_coordinate(p_value double precision) returns double precision
language sql immutable set search_path = '' as $$
  select ((floor(round(p_value::numeric, 8) / 0.005) + 0.5) * 0.005)::double precision;
$$;

create function private.approximate_point(p_point extensions.geography)
returns extensions.geography
language sql immutable set search_path = '' as $$
  select extensions.st_setsrid(extensions.st_makepoint(
    private.snap_coordinate(extensions.st_x(p_point::extensions.geometry)),
    private.snap_coordinate(extensions.st_y(p_point::extensions.geometry))
  ), 4326)::extensions.geography;
$$;

create function private.point_lat(p_point extensions.geography) returns double precision
language sql immutable set search_path = '' as $$
  select round(extensions.st_y(p_point::extensions.geometry)::numeric, 6)::double precision;
$$;

create function private.point_lng(p_point extensions.geography) returns double precision
language sql immutable set search_path = '' as $$
  select round(extensions.st_x(p_point::extensions.geometry)::numeric, 6)::double precision;
$$;

-- Nome abreviado para exibição pública de contratantes: "Maria S."
create function private.short_name(p_name text) returns text
language sql immutable set search_path = '' as $$
  select case
    when cardinality(parts) > 1 then parts[1] || ' ' || upper(left(parts[cardinality(parts)], 1)) || '.'
    else parts[1]
  end
  from (select regexp_split_to_array(btrim(p_name), '\s+') as parts) s;
$$;
