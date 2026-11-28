/**
 * BBR Connect profile cards (v0.7a). A profile holds only a username, display name and short bio:
 * no health data. Members can read each other's cards; nobody else can.
 */
import { currentUserId } from '../sync/controller';

export interface PublicProfile {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
}
export interface MyProfile extends PublicProfile {
  discoverable: boolean;
}

export const USERNAME_RULE = 'Use 3 to 20 lowercase letters, numbers or underscores.';
export const normalizeUsername = (s: string) => s.trim().toLowerCase().replace(/^@/, '');
export const validUsername = (s: string) => /^[a-z0-9_]{3,20}$/.test(s);

export function profileErrors(p: { username: string; displayName: string; bio: string }): string[] {
  const errors: string[] = [];
  if (!validUsername(p.username)) errors.push(USERNAME_RULE);
  if (p.displayName.trim().length < 1 || p.displayName.trim().length > 40) errors.push('Display name must be 1 to 40 characters.');
  if (p.bio.length > 160) errors.push('Bio can be at most 160 characters.');
  return errors;
}

const load = async () => (await import('../sync/supabase')).supabase();

function friendly(message: string): string {
  if (/duplicate key|profiles_username_key/i.test(message)) return 'That username is taken. Try another.';
  if (/fetch|network|Failed to/i.test(message)) return 'Could not reach BBR. Check your connection and try again.';
  return message;
}

function me(): string {
  const id = currentUserId();
  if (!id) throw new Error('Connect to the internet to use your BBR profile.');
  return id;
}

type Row = { user_id: string; username: string; display_name: string; bio: string; discoverable?: boolean };
const toPublic = (r: Row): PublicProfile => ({ userId: r.user_id, username: r.username, displayName: r.display_name, bio: r.bio });

export async function getMyProfile(): Promise<MyProfile | null> {
  const id = me();
  const { data, error } = await (await load()).from('profiles').select('user_id, username, display_name, bio, discoverable').eq('user_id', id).maybeSingle();
  if (error) throw new Error(friendly(error.message));
  if (!data) return null;
  const r = data as Row;
  return { ...toPublic(r), discoverable: r.discoverable !== false };
}

export async function saveMyProfile(p: Omit<MyProfile, 'userId'>): Promise<void> {
  const id = me();
  const row = { user_id: id, username: normalizeUsername(p.username), display_name: p.displayName.trim(), bio: p.bio.trim(), discoverable: p.discoverable };
  const errors = profileErrors({ username: row.username, displayName: row.display_name, bio: row.bio });
  if (errors.length) throw new Error(errors[0]);
  const { error } = await (await load()).from('profiles').upsert(row, { onConflict: 'user_id' });
  if (error) throw new Error(friendly(error.message));
}

export async function searchProfiles(q: string): Promise<PublicProfile[]> {
  me();
  const term = q.trim().replace(/^@/, '');
  if (term.length < 2) return [];
  const { data, error } = await (await load()).rpc('search_profiles', { q: term });
  if (error) throw new Error(friendly(error.message));
  return ((data ?? []) as Row[]).map(toPublic);
}

export async function getProfile(username: string): Promise<PublicProfile | null> {
  me();
  const { data, error } = await (await load()).from('profiles').select('user_id, username, display_name, bio').eq('username', normalizeUsername(username)).maybeSingle();
  if (error) throw new Error(friendly(error.message));
  return data ? toPublic(data as Row) : null;
}
