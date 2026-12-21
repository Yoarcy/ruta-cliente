-- Ruta Cliente v35: lectura y altas públicas; cambios y borrados solo para propietarios.
-- Propietario confirmado en Authentication > Users: yoarcy82@gmail.com

begin;

alter table public.clientes enable row level security;

create table if not exists public.app_owners (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creado_en timestamptz not null default now()
);

alter table public.app_owners enable row level security;
grant select on public.app_owners to authenticated;

drop policy if exists "app_owners_ve_su_acceso" on public.app_owners;
create policy "app_owners_ve_su_acceso"
on public.app_owners for select
to authenticated
using (user_id = auth.uid());

do $$
declare policy_row record;
begin
  for policy_row in select policyname from pg_policies where schemaname = 'public' and tablename = 'clientes'
  loop
    execute format('drop policy if exists %I on public.clientes', policy_row.policyname);
  end loop;
end $$;

create policy "clientes_lectura_app"
on public.clientes for select
to anon, authenticated
using (true);

create policy "clientes_alta_app"
on public.clientes for insert
to anon, authenticated
with check (true);

create policy "clientes_modificacion_propietario"
on public.clientes for update
to authenticated
using (exists (select 1 from public.app_owners o where o.user_id = auth.uid()))
with check (exists (select 1 from public.app_owners o where o.user_id = auth.uid()));

create policy "clientes_borrado_propietario"
on public.clientes for delete
to authenticated
using (exists (select 1 from public.app_owners o where o.user_id = auth.uid()));

insert into public.app_owners(user_id)
values ('5136802c-8e74-4c4e-bf93-580c900880b3')
on conflict do nothing;

commit;
