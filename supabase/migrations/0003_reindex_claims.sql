-- Freno de reindexación de fragmentos del chat (reindexContract).
--
-- El chat reindexa en segundo plano los contratos sin document_chunks. Para no
-- repetir corridas ni costo de embeddings, cada contrato se "reclama" a lo más
-- una vez por ventana. El estado vive en una tabla que el cliente no puede
-- leer ni modificar (RLS sin policies) y el reclamo es atómico.

create table if not exists public.contract_reindex_claims (
  contract_id uuid primary key references public.contracts(id) on delete cascade,
  claimed_at timestamptz not null default now()
);

alter table public.contract_reindex_claims enable row level security;
revoke all on public.contract_reindex_claims from anon, authenticated;

-- true si se obtuvo el reclamo (no hubo otro dentro de la ventana)
create or replace function public.claim_contract_reindex(p_contract_id uuid, p_cooldown interval)
returns boolean
language sql
security definer
set search_path = public
as $$
  with claimed as (
    insert into public.contract_reindex_claims as c (contract_id, claimed_at)
    values (p_contract_id, now())
    on conflict (contract_id) do update
      set claimed_at = excluded.claimed_at
      where c.claimed_at < now() - p_cooldown
    returning 1
  )
  select exists (select 1 from claimed);
$$;

revoke all on function public.claim_contract_reindex(uuid, interval) from public, anon, authenticated;
grant execute on function public.claim_contract_reindex(uuid, interval) to service_role;
