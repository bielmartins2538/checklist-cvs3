-- Checklist: nomes dos insumos das Fichas para a busca da tela de etiquetas.
-- Rode depois de criptografia.sql (no site). Pode rodar de novo. Não muda nenhum dado.
-- Devolve só nome e categoria, da própria conta e de todas as casas dela. Preço, fornecedor e receita não saem daqui.
begin;
create or replace function public.checklist_insumos()
returns jsonb language sql stable security definer set search_path = '' as $$
  with conta as (
    select cofre.abrir(n.cifrado) as j from public.negocios n where n.user_id = (select auth.uid())
  ), casa as (
    select j from conta
    union all
    select x.v from conta, jsonb_array_elements(case when jsonb_typeof(conta.j -> 'casas') = 'array' then conta.j -> 'casas' else '[]'::jsonb end) as x(v)
  ), item as (
    select btrim(left(btrim(i.v ->> 'nome'), 60)) as nome, left(btrim(coalesce(i.v ->> 'categoria', '')), 60) as categoria
    from casa, jsonb_array_elements(case when jsonb_typeof(casa.j -> 'insumos') = 'array' then casa.j -> 'insumos' else '[]'::jsonb end) as i(v)
    where jsonb_typeof(i.v -> 'nome') = 'string' and (i.v ->> 'tipo') is distinct from 'embalagem'
  ), unico as (
    select distinct on (lower(nome)) nome, categoria from item where nome <> '' order by lower(nome), (categoria = ''), nome limit 3000
  )
  select coalesce(jsonb_agg(jsonb_build_object('nome', nome, 'categoria', categoria)), '[]'::jsonb) from unico;
$$;
revoke all on function public.checklist_insumos() from public, anon;
grant execute on function public.checklist_insumos() to authenticated;
notify pgrst, 'reload schema';
commit;
