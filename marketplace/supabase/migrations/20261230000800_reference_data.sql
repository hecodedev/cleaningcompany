-- 08. Dados de referência iniciais: moeda, país, estado, cidade, bairros e categorias.
-- São dados reais de catálogo. Nenhum usuário, anúncio ou avaliação fictícia é criado.

insert into public.currencies (code, name, minor_units) values ('BRL', 'Real brasileiro', 2);

insert into public.countries (iso_code, name, default_currency_id, default_locale)
select 'BR', 'Brasil', id, 'pt-BR' from public.currencies where code = 'BRL';

insert into public.states (country_id, code, name)
select id, 'GO', 'Goiás' from public.countries where iso_code = 'BR';

insert into public.cities (state_id, currency_id, slug, name, official_code, locale, timezone, center, is_default)
select s.id, c.default_currency_id, 'goiania-go', 'Goiânia', '5208707', 'pt-BR', 'America/Sao_Paulo',
  private.make_point(-16.6869, -49.2648), true
from public.states s join public.countries c on c.id = s.country_id
where c.iso_code = 'BR' and s.code = 'GO';

insert into public.neighborhoods (city_id, slug, name, region, center, is_default)
select c.id, v.slug, v.name, v.region, private.make_point(v.lat, v.lng), v.is_default
from public.cities c, (values
  ('setor-central', 'Setor Central', 'Região Central', -16.6799::float8, -49.255::float8, false),
  ('setor-aeroporto', 'Setor Aeroporto', 'Região Central', -16.668::float8, -49.269::float8, false),
  ('setor-oeste', 'Setor Oeste', 'Região Central', -16.684::float8, -49.27::float8, true),
  ('setor-sul', 'Setor Sul', 'Região Sul', -16.693::float8, -49.256::float8, false),
  ('setor-marista', 'Setor Marista', 'Região Sul', -16.699::float8, -49.265::float8, false),
  ('setor-bueno', 'Setor Bueno', 'Região Sul', -16.706::float8, -49.274::float8, false),
  ('jardim-america', 'Jardim América', 'Região Sul', -16.704::float8, -49.292::float8, false),
  ('setor-pedro-ludovico', 'Setor Pedro Ludovico', 'Região Sul', -16.71::float8, -49.252::float8, false),
  ('jardim-goias', 'Jardim Goiás', 'Região Sul', -16.704::float8, -49.238::float8, false),
  ('alto-da-gloria', 'Alto da Glória', 'Região Sul', -16.718::float8, -49.236::float8, false),
  ('parque-amazonia', 'Parque Amazônia', 'Região Sul', -16.733::float8, -49.278::float8, false),
  ('setor-campinas', 'Setor Campinas', 'Região Campinas', -16.668::float8, -49.29::float8, false),
  ('setor-coimbra', 'Setor Coimbra', 'Região Campinas', -16.684::float8, -49.287::float8, false),
  ('setor-universitario', 'Setor Leste Universitário', 'Região Leste', -16.676::float8, -49.24::float8, false),
  ('vila-nova', 'Vila Nova', 'Região Leste', -16.662::float8, -49.244::float8, false),
  ('jardim-novo-mundo', 'Jardim Novo Mundo', 'Região Leste', -16.672::float8, -49.215::float8, false),
  ('setor-santa-genoveva', 'Setor Santa Genoveva', 'Região Norte', -16.642::float8, -49.228::float8, false),
  ('setor-urias-magalhaes', 'Setor Urias Magalhães', 'Região Norte', -16.645::float8, -49.272::float8, false),
  ('setor-sudoeste', 'Setor Sudoeste', 'Região Sudoeste', -16.695::float8, -49.305::float8, false),
  ('jardim-atlantico', 'Jardim Atlântico', 'Região Sudoeste', -16.735::float8, -49.305::float8, false),
  ('faicalville', 'Residencial Faiçalville', 'Região Sudoeste', -16.735::float8, -49.335::float8, false),
  ('cidade-jardim', 'Cidade Jardim', 'Região Oeste', -16.685::float8, -49.315::float8, false),
  ('jardim-guanabara', 'Jardim Guanabara', 'Região Norte', -16.625::float8, -49.215::float8, false),
  ('setor-jao', 'Setor Jaó', 'Região Norte', -16.652::float8, -49.222::float8, false)
) as v(slug, name, region, lat, lng, is_default)
where c.slug = 'goiania-go';

insert into public.categories (slug, name, short_name, icon, color, is_popular, sort_order, keywords) values
  ('pedreiros', 'Pedreiros', 'Pedreiro', 'pedreiro', '#C2410C', true, 10, array['obra', 'reforma', 'muro', 'reboco', 'piso', 'porcelanato', 'alvenaria', 'contrapiso']),
  ('eletricistas', 'Eletricistas', 'Eletricista', 'eletricista', '#A16207', true, 20, array['elétrica', 'tomada', 'chuveiro', 'disjuntor', 'fiação', 'iluminação', 'luz']),
  ('encanadores', 'Encanadores', 'Encanador', 'encanador', '#0369A1', true, 30, array['hidráulica', 'vazamento', 'torneira', 'cano', 'desentupir', 'caixa d''água', 'bombeiro']),
  ('pintores', 'Pintores', 'Pintor', 'pintor', '#7C3AED', true, 40, array['pintura', 'tinta', 'parede', 'textura', 'massa corrida']),
  ('jardineiros', 'Jardineiros', 'Jardineiro', 'jardineiro', '#15803D', true, 50, array['jardim', 'jardinagem', 'grama', 'poda', 'paisagismo', 'plantas']),
  ('montadores', 'Montadores de móveis', 'Montador', 'montador', '#9A3412', true, 60, array['montagem', 'móveis', 'guarda-roupa', 'armário', 'desmontagem']),
  ('vidraceiros', 'Vidraceiros', 'Vidraceiro', 'vidraceiro', '#0F766E', true, 70, array['vidro', 'box', 'espelho', 'sacada', 'janela', 'temperado']),
  ('gesseiros', 'Gesseiros', 'Gesseiro', 'gesseiro', '#475569', true, 80, array['gesso', 'forro', 'sanca', 'drywall', 'teto', 'moldura']),
  ('serralheiros', 'Serralheiros', 'Serralheiro', 'serralheiro', '#BE123C', false, 90, array['serralheria', 'portão', 'grade', 'solda', 'corrimão', 'ferro']),
  ('outros', 'Outros serviços', 'Outros', 'outros', '#4338CA', false, 100, array['reparos', 'marido de aluguel', 'faz tudo', 'instalação', 'cortina', 'suporte de tv']);
