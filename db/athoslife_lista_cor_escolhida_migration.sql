-- ATHOSlife — a skin do Life (amarela ou rosa) é escolhida no site, na hora
-- de entrar na lista de espera (dono, 03/12/2026). Fica guardada junto do
-- e-mail; quando a conta com esse e-mail nasce, o Life já vem com ela
-- (ver athoslife_cor_bonus_lista_migration.sql).
-- A primeira escolha vale: mandar o mesmo e-mail de novo não troca a cor.

alter table public.pre_registros add column if not exists cor_escolhida text;
alter table public.pre_registros drop constraint if exists pre_registros_cor_escolhida_check;
alter table public.pre_registros add constraint pre_registros_cor_escolhida_check
  check (cor_escolhida is null or cor_escolhida in ('amarelo', 'rosa'));

drop function if exists public.entrar_na_sala(text, text, text, text);

create or replace function public.entrar_na_sala(
  p_nome text, p_email text, p_plataforma text default null, p_origem text default null, p_cor text default null)
 returns json
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_email   text := lower(trim(p_email));
  v_nome    text := left(trim(p_nome), 80);
  v_cor     text := case when p_cor in ('amarelo', 'rosa') then p_cor end;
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
    insert into pre_registros (nome, email, plataforma, origem, aceitou_contato, cor_escolhida)
    values (v_nome, v_email, p_plataforma, left(nullif(trim(p_origem), ''), 40), true, v_cor);
  elsif v_cor is not null then
    -- já estava na lista sem cor (entrou antes da escolha existir): grava a primeira
    update pre_registros set cor_escolhida = v_cor where lower(email) = v_email and cor_escolhida is null;
  end if;

  -- mesma resposta pra e-mail novo ou repetido
  select count(*) into v_total from pre_registros;
  return json_build_object('ok', true, 'total', v_total, 'posicao', v_total, 'novo', true);
end $function$;

revoke all on function public.entrar_na_sala(text, text, text, text, text) from public;
grant execute on function public.entrar_na_sala(text, text, text, text, text) to anon, authenticated, service_role;
