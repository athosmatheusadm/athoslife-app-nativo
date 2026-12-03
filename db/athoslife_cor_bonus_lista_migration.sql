-- ATHOSlife — cor do Life como bônus da lista de espera (dono, 03/12/2026).
--  - Verde: todo mundo.
--  - Amarelo e rosa: só quem entrou pela lista de espera do site, e ela
--    escolhe UMA das duas (fica dela; não troca depois).
--  - Quem já usava amarelo ou rosa antes desta mudança fica com as duas.
--  - Pérola, auréola e o Apoiador Anjo: Fundador (quem paga) e conta admin.
-- A coluna life_cor_bonus não é editável pelo usuário (sem grant de update);
-- só a função escolher_cor_bonus grava.

alter table public.profiles add column if not exists life_cor_bonus text;
alter table public.profiles drop constraint if exists profiles_life_cor_bonus_check;
alter table public.profiles add constraint profiles_life_cor_bonus_check
  check (life_cor_bonus is null or life_cor_bonus in ('amarelo', 'rosa', 'ambas'));

-- Quem já usava amarelo/rosa fica com as duas.
update public.profiles set life_cor_bonus = 'ambas'
 where life_cor in ('amarelo', 'rosa') and life_cor_bonus is null;

-- A conta logada entrou pela lista de espera (mesmo e-mail)?
create or replace function public.na_lista_de_espera()
 returns boolean
 language sql
 stable
 security definer
 set search_path to 'public'
as $function$
  select exists (
    select 1 from public.pre_registros r
      join auth.users u on lower(u.email) = lower(r.email)
     where u.id = auth.uid()
  )
$function$;

-- O que o app precisa pra tela "Personalizar o Life".
create or replace function public.minhas_cores_life()
 returns json
 language sql
 stable
 security definer
 set search_path to 'public'
as $function$
  select json_build_object(
    'na_lista', public.na_lista_de_espera(),
    'bonus', (select p.life_cor_bonus from public.profiles p where p.id = auth.uid())
  )
$function$;

-- Escolha única do bônus: grava a cor escolhida e já veste o Life com ela.
create or replace function public.escolher_cor_bonus(p_cor text)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_bonus text;
begin
  if v_uid is null then return 'sem_sessao'; end if;
  if p_cor not in ('amarelo', 'rosa') then return 'cor_invalida'; end if;
  select life_cor_bonus into v_bonus from public.profiles where id = v_uid for update;
  if not found then return 'sem_sessao'; end if;
  if v_bonus is not null then return 'ja_escolheu'; end if;
  if not public.na_lista_de_espera() then return 'fora_da_lista'; end if;

  update public.profiles set life_cor_bonus = p_cor, life_cor = p_cor where id = v_uid;
  update public.pre_registros r set bonus_entregue = true
    from auth.users u
   where u.id = v_uid and lower(r.email) = lower(u.email);
  return 'ok';
end $function$;

revoke all on function public.na_lista_de_espera() from public, anon;
revoke all on function public.minhas_cores_life() from public, anon;
revoke all on function public.escolher_cor_bonus(text) from public, anon;
grant execute on function public.minhas_cores_life() to authenticated;
grant execute on function public.escolher_cor_bonus(text) to authenticated;

-- Trava no banco: cada cor só pra quem tem direito.
create or replace function public.perfil_life_visual_do_fundador()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_admin boolean := coalesce((select p.is_admin from public.profiles p where p.id = new.id), false);
begin
  if (new.life_cor = 'perola' or new.life_acessorio = 'aureola')
     and not exists (select 1 from public.fundadores f where f.user_id = new.id)
     and not v_admin then
    raise exception 'so_fundador' using errcode = 'P0001';
  end if;
  if new.life_cor in ('amarelo', 'rosa')
     and new.life_cor is distinct from old.life_cor
     and not v_admin
     and coalesce(new.life_cor_bonus, '') not in ('ambas', new.life_cor) then
    raise exception 'so_lista' using errcode = 'P0001';
  end if;
  return new;
end $function$;
