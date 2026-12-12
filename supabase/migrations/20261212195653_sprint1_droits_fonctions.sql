-- Libria · Sprint 1 : droits d'exécution des fonctions SECURITY DEFINER (audit Supabase).

-- handle_new_user ne sert qu'au trigger on_auth_user_created : personne ne doit l'appeler via l'API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- is_admin sert aux règles RLS des utilisateurs connectés ; elle ne renvoie que le statut de l'appelant.
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
