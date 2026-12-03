-- ATHOSlife — Personalizar o Life (dono, 01/12/2026): conta admin também
-- usa pérola e auréola, pra o dono ver como fica. Auréola combina com
-- qualquer cor. is_admin não é editável pelo usuário (sem grant de update).

create or replace function public.perfil_life_visual_do_fundador()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if (new.life_cor = 'perola' or new.life_acessorio = 'aureola')
     and not exists (select 1 from public.fundadores f where f.user_id = new.id)
     and not coalesce((select p.is_admin from public.profiles p where p.id = new.id), false) then
    raise exception 'so_fundador' using errcode = 'P0001';
  end if;
  return new;
end $function$;
