import type { SupabaseClient } from '@supabase/supabase-js';

let client: Promise<SupabaseClient> | null = null;

/** The shared Supabase client, loaded once on first use so the app opens without it. */
export function sb(): Promise<SupabaseClient> {
  client ??= import('../sync/supabase').then((m) => m.supabase());
  return client;
}
