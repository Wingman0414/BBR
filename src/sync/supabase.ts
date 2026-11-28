import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, SYNC_TABLE } from './config';
import type { Remote, RemoteRow } from './engine';

let client: SupabaseClient | null = null;

/** One client for the app. The session is kept in this browser's storage so you stay signed in. */
export function supabase(): SupabaseClient {
  client ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'bbr-auth' },
  });
  return client;
}

export function supabaseRemote(userId: string): Remote {
  const sb = supabase();
  return {
    userId,
    async fetchSince(after, limit) {
      const { data, error } = await sb.from(SYNC_TABLE).select('tbl, rid, data, deleted, seq').gt('seq', after).order('seq').limit(limit);
      if (error) throw new Error(error.message);
      return (data ?? []) as RemoteRow[];
    },
    async upsert(rows) {
      const { error } = await sb.from(SYNC_TABLE).upsert(rows.map((r) => ({ user_id: userId, tbl: r.tbl, rid: r.rid, data: r.data, deleted: r.deleted })), { onConflict: 'user_id,tbl,rid' });
      if (error) throw new Error(error.message);
    },
    async deleteAll() {
      const { error } = await sb.from(SYNC_TABLE).delete().eq('user_id', userId);
      if (error) throw new Error(error.message);
    },
  };
}
