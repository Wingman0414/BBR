/**
 * BBR Connect profile cards. A profile holds a username, display name, short bio and an optional
 * training showcase (focus tags, featured lifts, training stats): no body, food or goal data.
 * Members can read each other's cards; nobody else can.
 */
import { currentUserId } from '../sync/controller';
import { sb } from './client';
import { readFeatured, readFocus, readStats, type FeaturedLift, type FocusTag, type TrainingStats } from '../domain/showcase';

export interface PublicProfile {
  userId: string;
  username: string;
  displayName: string;
  bio: string;
}
export interface Showcase {
  focus: FocusTag[];
  featured: FeaturedLift[];
  /** Null when the member hides their training stats. */
  stats: TrainingStats | null;
}
export interface FullProfile extends PublicProfile, Showcase {}
export interface MyProfile extends FullProfile {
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

type Row = { user_id: string; username: string; display_name: string; bio: string; discoverable?: boolean; focus?: unknown; featured?: unknown; stats?: unknown };
const toPublic = (r: Row): PublicProfile => ({ userId: r.user_id, username: r.username, displayName: r.display_name, bio: r.bio });
const toFull = (r: Row): FullProfile => ({ ...toPublic(r), focus: readFocus(r.focus), featured: readFeatured(r.featured), stats: readStats(r.stats) });
const FULL_COLS = 'user_id, username, display_name, bio, focus, featured, stats';

export async function getMyProfile(): Promise<MyProfile | null> {
  const id = me();
  const { data, error } = await (await sb()).from('profiles').select(`${FULL_COLS}, discoverable`).eq('user_id', id).maybeSingle();
  if (error) throw new Error(friendly(error.message));
  if (!data) return null;
  const r = data as Row;
  return { ...toFull(r), discoverable: r.discoverable !== false };
}

export async function saveMyProfile(p: Omit<MyProfile, 'userId'>): Promise<void> {
  const id = me();
  const row = {
    user_id: id,
    username: normalizeUsername(p.username),
    display_name: p.displayName.trim(),
    bio: p.bio.trim(),
    discoverable: p.discoverable,
    focus: readFocus(p.focus),
    featured: readFeatured(p.featured),
    stats: p.stats,
  };
  const errors = profileErrors({ username: row.username, displayName: row.display_name, bio: row.bio });
  if (errors.length) throw new Error(errors[0]);
  // Update the existing card, or create it. (An upsert would need permission to rewrite user_id, which members don't have.)
  const client = await sb();
  const changes = { username: row.username, display_name: row.display_name, bio: row.bio, discoverable: row.discoverable, focus: row.focus, featured: row.featured, stats: row.stats };
  const updated = await client.from('profiles').update(changes).eq('user_id', id).select('user_id');
  if (updated.error) throw new Error(friendly(updated.error.message));
  if ((updated.data ?? []).length > 0) return;
  const { error } = await client.from('profiles').insert(row);
  if (error) throw new Error(friendly(error.message));
}

export async function searchProfiles(q: string): Promise<PublicProfile[]> {
  me();
  const term = q.trim().replace(/^@/, '');
  if (term.length < 2) return [];
  const { data, error } = await (await sb()).rpc('search_profiles', { q: term });
  if (error) throw new Error(friendly(error.message));
  return ((data ?? []) as Row[]).map(toPublic);
}

export async function getProfile(username: string): Promise<FullProfile | null> {
  me();
  const { data, error } = await (await sb()).from('profiles').select(FULL_COLS).eq('username', normalizeUsername(username)).maybeSingle();
  if (error) throw new Error(friendly(error.message));
  return data ? toFull(data as Row) : null;
}

/** Keeps the published training stats current. Does nothing when the member has them hidden. */
export async function refreshMyStats(stats: TrainingStats): Promise<void> {
  const id = currentUserId();
  if (!id) return;
  const { error } = await (await sb()).from('profiles').update({ stats }).eq('user_id', id).not('stats', 'is', null);
  if (error) throw new Error(friendly(error.message));
}
