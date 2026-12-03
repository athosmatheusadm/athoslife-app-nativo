-- ================================================================
-- ATHOSlife · Lembretes criados pelo Life no chat (03/12/2026)
--
-- Conta knt, 03/12: "deixa as refeições de amanhã prontas… e me lembra
-- durante o dia" — o Life respondeu que não conseguia criar lembrete (não
-- havia como). Agora o Life propõe um cartão (ferramenta criar_lembrete na
-- ai-proxy, só pro app que manda recursos: ['lembretes']) e, quando a pessoa
-- confirma, o APP grava aqui e agenda os avisos no aparelho (funcionam sem
-- internet, como os lembretes do dia). O servidor lê esta tabela pra:
--   * contar o teto de 6 avisos do Life por dia (life-push soma o push);
--   * saber se um tipo de aviso foi ignorado 3 dias seguidos e oferecer
--     chamar menos (life_lembretes_ignorados).
--
-- life_lembretes_toques: cada toque numa notificação de lembrete do Life
-- (ou no ✓ "Comi" dela). É o "abriu" dos avisos locais.
-- ================================================================

create table if not exists public.life_lembretes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  tipo text not null check (tipo in ('agua', 'cafe', 'almoco', 'lanche', 'jantar', 'treino', 'livre')),
  titulo text not null check (char_length(titulo) between 1 and 60),
  detalhe text not null default '' check (char_length(detalhe) <= 120),
  -- Primeiro (ou único) aviso do dia. Água: começo da janela.
  hora time not null check (hora >= '07:00' and hora < '22:00'),
  -- Água: fim da janela e o intervalo entre avisos (1 por hora no máximo).
  ate time check (ate is null or (ate > hora and ate <= '22:00')),
  intervalo_min int check (intervalo_min is null or intervalo_min between 60 and 240),
  -- uma_vez = só no dia `dia` ("hoje tô na correria" vale só pra hoje).
  repeticao text not null default 'uma_vez' check (repeticao in ('uma_vez', 'todo_dia', 'dias_uteis')),
  dia date,
  -- Refeição: o aviso acompanha a refeição programada (✓ "Comi" na notificação).
  acompanhar boolean not null default false,
  ligado boolean not null default true,
  origem text not null default 'life' check (origem in ('life', 'pessoa')),
  -- Um cartão do chat = um lote.
  lote uuid,
  -- Quando o Life ofereceu chamar menos deste lembrete (não oferece de novo por 7 dias).
  oferta_menos_em timestamptz,
  criado_em timestamptz not null default now(),
  check (repeticao <> 'uma_vez' or dia is not null),
  check (tipo <> 'agua' or (ate is not null and intervalo_min is not null))
);

create index if not exists life_lembretes_user_idx on public.life_lembretes (user_id, ligado);

alter table public.life_lembretes enable row level security;

drop policy if exists "life_lembretes: dono le" on public.life_lembretes;
create policy "life_lembretes: dono le" on public.life_lembretes
  for select using ((select auth.uid()) = user_id);
drop policy if exists "life_lembretes: dono insere" on public.life_lembretes;
create policy "life_lembretes: dono insere" on public.life_lembretes
  for insert with check ((select auth.uid()) = user_id);
drop policy if exists "life_lembretes: dono altera" on public.life_lembretes;
create policy "life_lembretes: dono altera" on public.life_lembretes
  for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "life_lembretes: dono apaga" on public.life_lembretes;
create policy "life_lembretes: dono apaga" on public.life_lembretes
  for delete using ((select auth.uid()) = user_id);

-- Teto anti-abuso: 40 lembretes por pessoa (os "uma vez" vencidos saem antes de contar).
create or replace function public.life_lembretes_teto()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.life_lembretes
   where user_id = new.user_id and repeticao = 'uma_vez' and dia < current_date - 7;
  if (select count(*) from public.life_lembretes where user_id = new.user_id) >= 40 then
    raise exception 'limite_lembretes' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.life_lembretes_teto() from public, anon, authenticated;

drop trigger if exists life_lembretes_teto on public.life_lembretes;
create trigger life_lembretes_teto before insert on public.life_lembretes
  for each row execute function public.life_lembretes_teto();

create table if not exists public.life_lembretes_toques (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  lembrete_id uuid references public.life_lembretes(id) on delete cascade,
  tipo text not null check (tipo in ('agua', 'cafe', 'almoco', 'lanche', 'jantar', 'treino', 'livre')),
  dia date not null,
  -- abriu = tocou na notificação; comi = tocou no ✓ dela.
  acao text not null default 'abriu' check (acao in ('abriu', 'comi')),
  criado_em timestamptz not null default now()
);

create index if not exists life_lembretes_toques_user_idx on public.life_lembretes_toques (user_id, dia);

alter table public.life_lembretes_toques enable row level security;

drop policy if exists "life_lembretes_toques: dono le" on public.life_lembretes_toques;
create policy "life_lembretes_toques: dono le" on public.life_lembretes_toques
  for select using ((select auth.uid()) = user_id);
drop policy if exists "life_lembretes_toques: dono insere" on public.life_lembretes_toques;
create policy "life_lembretes_toques: dono insere" on public.life_lembretes_toques
  for insert with check ((select auth.uid()) = user_id and dia between current_date - 2 and current_date + 2);

-- Toques com mais de 60 dias não servem pra nada: saem a cada inserção (barato, por pessoa).
create or replace function public.life_lembretes_toques_limpar()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.life_lembretes_toques where user_id = new.user_id and dia < current_date - 60;
  return new;
end $$;
revoke all on function public.life_lembretes_toques_limpar() from public, anon, authenticated;

drop trigger if exists life_lembretes_toques_limpar on public.life_lembretes_toques;
create trigger life_lembretes_toques_limpar after insert on public.life_lembretes_toques
  for each row execute function public.life_lembretes_toques_limpar();

-- ----------------------------------------------------------------
-- Vale neste dia? (dias úteis = segunda a sexta)
-- ----------------------------------------------------------------
create or replace function public.life_lembrete_vale(l public.life_lembretes, p_dia date)
returns boolean language sql immutable set search_path = public as $$
  select l.ligado and case l.repeticao
    when 'uma_vez' then l.dia = p_dia
    when 'todo_dia' then l.criado_em::date <= p_dia
    else l.criado_em::date <= p_dia and extract(isodow from p_dia) between 1 and 5
  end
$$;

-- ----------------------------------------------------------------
-- Tipos ignorados 3 dias seguidos (ontem, anteontem e o dia antes).
-- Ignorado = o lembrete valia no dia, ela não tocou em nenhum aviso desse
-- tipo e não fez a coisa (refeição desse tipo / água depois da hora).
-- Treino e livre: só o toque conta. Não repete a oferta por 7 dias.
-- Só a ai-proxy (service role) chama.
-- ----------------------------------------------------------------
create or replace function public.life_lembretes_ignorados(p_user_id uuid, p_hoje date)
returns text[] language sql stable security definer set search_path = public as $$
  with ativos as (
    select * from public.life_lembretes l
     where l.user_id = p_user_id and l.ligado
       and (l.oferta_menos_em is null or l.oferta_menos_em < now() - interval '7 days')
  ),
  dias as (select (p_hoje - g)::date as dia from generate_series(1, 3) g),
  por_dia as (
    select a.tipo, d.dia,
      bool_or(public.life_lembrete_vale(a, d.dia)) as valia,
      bool_or(
        exists (select 1 from public.life_lembretes_toques t
                 where t.user_id = p_user_id and t.tipo = a.tipo and t.dia = d.dia)
        or (a.tipo in ('cafe', 'almoco', 'lanche', 'jantar') and exists (
              select 1 from public.itens_refeicao i
               where i.user_id = p_user_id and i.data = d.dia and i.tipo = a.tipo))
        or (a.tipo = 'agua' and exists (
              select 1 from public.registros_agua r
               where r.user_id = p_user_id and r.data = d.dia
                 and (r.created_at at time zone (select coalesce(nullif(pr.fuso, ''), 'America/Sao_Paulo')
                                                   from public.profiles pr where pr.id = p_user_id))::time >= a.hora))
      ) as atendeu
      from ativos a cross join dias d
     group by a.tipo, d.dia
  )
  select coalesce(array_agg(tipo order by tipo), '{}') from (
    select tipo from por_dia
     group by tipo
    having count(*) filter (where valia and not atendeu) = 3
  ) x
$$;
revoke all on function public.life_lembretes_ignorados(uuid, date) from public, anon, authenticated;
grant execute on function public.life_lembretes_ignorados(uuid, date) to service_role;

-- Interruptor do servidor (como aviso_risco/antecipar): '1' liga a ferramenta
-- do chat; '0' o Life para de oferecer lembrete (os já criados continuam).
insert into public.life_config (chave, valor) values ('lembretes_chat', '1')
  on conflict (chave) do nothing;
-- Life puxa assunto no horário em que a pessoa costuma comer (life-push).
insert into public.life_config (chave, valor) values ('rotina_push', '1')
  on conflict (chave) do nothing;
