-- BBR: open sign-ups (alex chose "Open sign-ups to anyone", 4 Dec 2026).
-- Removes the one-account lock. The 18+ and terms check stays on.
drop trigger if exists bbr_single_owner on auth.users;
drop function if exists public.bbr_single_owner();
