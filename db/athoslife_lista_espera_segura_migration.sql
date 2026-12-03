-- ATHOSlife — lista de espera do site mais segura + 7 dias de teste pra quem
-- veio pela lista (dono, 02/12/2026).
--
-- 1) entrar_na_sala (formulário do site):
--    - responde SEMPRE igual, esteja o e-mail na lista ou não (antes, "você já
--      está na lista" deixava descobrir se o e-mail de alguém estava lá);
--    - limite contra robô: 5 tentativas por IP por hora e 300 inscrições novas
--      por 10 minutos no total (erro 'muitas_tentativas'). O IP é guardado só
--      como hash e apagado depois de 1 dia;
--    - grava aceitou_contato = true (o site avisa, ao lado do botão, que o
--      e-mail é usado só pra avisar do lançamento).
-- 2) liberar_teste_gratis: 7 dias se o e-mail da conta está em pre_registros,
--    3 dias para o resto. O resto da função é igual à versão no ar
--    (db/athoslife_teste_3_dias_migration.sql).

create table if not exists public.pre_registros_tentativas (
  id        bigint generated always as identity primary key,
  ip_hash   text not null,
  criado_em timestamptz not null default now()
);
create index if not exists pre_registros_tentativas_ip_idx
  on public.pre_registros_tentativas (ip_hash, criado_em);
alter table public.pre_registros_tentativas enable row level security;
revoke all on public.pre_registros_tentativas from anon, authenticated;

create index if not exists pre_registros_email_lower_idx
  on public.pre_registros (lower(email));

create or replace function public.entrar_na_sala(p_nome text, p_email text, p_plataforma text default null, p_origem text default null)
returns json
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_email   text := lower(trim(p_email));
  v_nome    text := left(trim(p_nome), 80);
  v_cab     json;
  v_ip      text;
  v_ip_hash text;
  v_total   bigint;
begin
  if v_nome is null or v_nome = '' then raise exception 'nome_invalido'; end if;
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or char_length(v_email) > 254 then raise exception 'email_invalido'; end if;
  if p_plataforma is not null and p_plataforma not in ('android','iphone') then p_plataforma := null; end if;

  -- limite por IP (o IP vem do cabeçalho que o Supabase repassa)
  begin
    v_cab := nullif(current_setting('request.headers', true), '')::json;
  exception when others then v_cab := null;
  end;
  v_ip := btrim(split_part(coalesce(v_cab ->> 'cf-connecting-ip', v_cab ->> 'x-forwarded-for', ''), ',', 1));
  if v_ip <> '' then
    v_ip_hash := encode(sha256(convert_to('athoslife-lista:' || v_ip, 'UTF8')), 'hex');
    delete from pre_registros_tentativas where criado_em < now() - interval '1 day';
    if (select count(*) from pre_registros_tentativas
         where ip_hash = v_ip_hash and criado_em > now() - interval '1 hour') >= 5 then
      raise exception 'muitas_tentativas';
    end if;
    insert into pre_registros_tentativas (ip_hash) values (v_ip_hash);
  end if;

  if not exists (select 1 from pre_registros where lower(email) = v_email) then
    if (select count(*) from pre_registros where criado_em > now() - interval '10 minutes') >= 300 then
      raise exception 'muitas_tentativas';
    end if;
    insert into pre_registros (nome, email, plataforma, origem, aceitou_contato)
    values (v_nome, v_email, p_plataforma, left(nullif(trim(p_origem), ''), 40), true);
  end if;

  -- mesma resposta pra e-mail novo ou repetido
  select count(*) into v_total from pre_registros;
  return json_build_object('ok', true, 'total', v_total, 'posicao', v_total, 'novo', true);
end $function$;

revoke all on function public.entrar_na_sala(text, text, text, text) from public;
grant execute on function public.entrar_na_sala(text, text, text, text) to anon, authenticated;

create or replace function public.liberar_teste_gratis(p_aparelho text)
returns text
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid        uuid := auth.uid();
  v_plano      text;
  v_expira     timestamptz;
  v_email      text;
  v_confirmado timestamptz;
  v_aparelho   text := btrim(coalesce(p_aparelho, ''));
  v_n          integer;
  v_dias       integer := 3;
begin
  if v_uid is null then return 'sem_sessao'; end if;

  select plano, trial_expira into v_plano, v_expira
    from public.profiles where id = v_uid for update;
  if not found then return 'sem_sessao'; end if;
  if v_plano = 'trial' and v_expira is not null and v_expira > now() then return 'ja_liberado'; end if;
  if v_plano not in ('trial', 'free') then return 'nao_elegivel'; end if;
  if exists (select 1 from public.testes_gratis_contas where user_id = v_uid) then return 'conta_ja_usou'; end if;

  select email, email_confirmed_at into v_email, v_confirmado from auth.users where id = v_uid;
  if v_confirmado is null then return 'email_nao_confirmado'; end if;
  if public.email_descartavel(v_email) then return 'email_descartavel'; end if;

  if length(v_aparelho) < 8 or length(v_aparelho) > 200 then return 'aparelho_invalido'; end if;
  insert into public.testes_gratis_aparelhos (aparelho_hash)
  values (encode(sha256(convert_to('athoslife-teste:' || v_aparelho, 'UTF8')), 'hex'))
  on conflict (aparelho_hash) do nothing;
  get diagnostics v_n = row_count;
  if v_n = 0 then return 'aparelho_ja_usou'; end if;

  -- quem entrou na lista de espera do site ganha 7 dias
  if exists (select 1 from public.pre_registros where lower(email) = lower(v_email)) then
    v_dias := 7;
  end if;

  insert into public.testes_gratis_contas (user_id, origem) values (v_uid, 'aparelho');
  update public.profiles
     set plano = 'trial', trial_expira = now() + make_interval(days => v_dias)
   where id = v_uid;
  return 'liberado';
end;
$function$;

revoke all on function public.liberar_teste_gratis(text) from public, anon;
grant execute on function public.liberar_teste_gratis(text) to authenticated;
