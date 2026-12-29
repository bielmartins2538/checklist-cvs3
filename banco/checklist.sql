-- Checklist CVS 3 · tabelas no mesmo projeto Supabase das contas da Soluções A & B.
-- Cada conta só enxerga e grava os próprios dados. Pode ser rodado mais de uma vez.

create table if not exists public.checklist_config (
  user_id uuid primary key references auth.users (id) on delete cascade,
  dados jsonb not null,
  atualizado_em timestamptz not null default clock_timestamp(),
  constraint checklist_config_tamanho check (jsonb_typeof(dados) = 'object' and pg_column_size(dados) <= 2097152)
);

create table if not exists public.checklist_registros (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  dados jsonb not null,
  atualizado_em timestamptz not null default clock_timestamp(),
  primary key (user_id, id),
  constraint checklist_registros_id check (id ~ '^[A-Za-z0-9_-]{1,60}$'),
  constraint checklist_registros_tamanho check (jsonb_typeof(dados) = 'object' and pg_column_size(dados) <= 65536)
);
create index if not exists checklist_registros_novos on public.checklist_registros (user_id, atualizado_em, id);

-- A hora é a do servidor: o relógio errado de um celular não esconde a mudança dos outros.
create or replace function public.checklist_hora() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.atualizado_em := clock_timestamp();
  return new;
end; $$;
revoke all on function public.checklist_hora() from public, anon, authenticated;

drop trigger if exists checklist_config_hora on public.checklist_config;
create trigger checklist_config_hora before insert or update on public.checklist_config for each row execute function public.checklist_hora();
drop trigger if exists checklist_registros_hora on public.checklist_registros;
create trigger checklist_registros_hora before insert or update on public.checklist_registros for each row execute function public.checklist_hora();

alter table public.checklist_config enable row level security;
alter table public.checklist_registros enable row level security;

-- Sem permissão de apagar: registro de fiscalização se anula, não some. Apagar a conta apaga tudo (on delete cascade).
revoke all on public.checklist_config, public.checklist_registros from anon, authenticated;
grant select, insert, update on public.checklist_config, public.checklist_registros to authenticated;

drop policy if exists "checklist: ver a propria config" on public.checklist_config;
drop policy if exists "checklist: criar a propria config" on public.checklist_config;
drop policy if exists "checklist: mudar a propria config" on public.checklist_config;
create policy "checklist: ver a propria config" on public.checklist_config for select to authenticated using ((select auth.uid()) = user_id);
create policy "checklist: criar a propria config" on public.checklist_config for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "checklist: mudar a propria config" on public.checklist_config for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "checklist: ver os proprios registros" on public.checklist_registros;
drop policy if exists "checklist: criar os proprios registros" on public.checklist_registros;
drop policy if exists "checklist: mudar os proprios registros" on public.checklist_registros;
create policy "checklist: ver os proprios registros" on public.checklist_registros for select to authenticated using ((select auth.uid()) = user_id);
create policy "checklist: criar os proprios registros" on public.checklist_registros for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "checklist: mudar os proprios registros" on public.checklist_registros for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Fotos: espaço privado, uma pasta por conta (<id da conta>/<id da foto>.jpg), só JPEG de até 3 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('checklist-fotos', 'checklist-fotos', false, 3145728, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Sem regra de alteração: foto enviada não é trocada. Apagar serve para a exclusão da conta.
drop policy if exists "checklist: ver as proprias fotos" on storage.objects;
drop policy if exists "checklist: enviar as proprias fotos" on storage.objects;
drop policy if exists "checklist: apagar as proprias fotos" on storage.objects;
create policy "checklist: ver as proprias fotos" on storage.objects for select to authenticated
  using (bucket_id = 'checklist-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "checklist: enviar as proprias fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'checklist-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "checklist: apagar as proprias fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'checklist-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

notify pgrst, 'reload schema';
