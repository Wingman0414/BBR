/**
 * In-app notifications (v0.7e): likes, comments, follow requests and accepted follows.
 * The server creates them with triggers; members can only read, mark read and clear their own.
 */
import { currentUserId } from '../sync/controller';
import { sb } from './client';

export type NotificationKind = 'like' | 'comment' | 'follow_request' | 'follow_accepted';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  actor: { userId: string; username: string; displayName: string } | null;
  postId: string | null;
  createdAt: string;
  read: boolean;
}

type Row = { id: string; kind: NotificationKind; actor: string; post_id: string | null; created_at: string; read_at: string | null };

function fail(message: string): never {
  if (/fetch|network|Failed to/i.test(message)) throw new Error('Could not reach BBR. Check your connection and try again.');
  throw new Error(message);
}

export const NOTIFICATION_TEXT: Record<NotificationKind, string> = {
  like: 'liked your workout',
  comment: 'commented on your workout',
  follow_request: 'asked to follow you',
  follow_accepted: 'accepted your follow request',
};

/** Where tapping a notification goes. */
export const notificationLink = (n: Pick<AppNotification, 'kind'>): string => (n.kind === 'follow_request' ? '/people' : '/feed');

export async function loadNotifications(limit = 50): Promise<AppNotification[]> {
  if (!currentUserId()) throw new Error('Connect to the internet to see notifications.');
  const client = await sb();
  const { data, error } = await client.from('notifications').select('id, kind, actor, post_id, created_at, read_at').order('created_at', { ascending: false }).limit(limit);
  if (error) fail(error.message);
  const rows = (data ?? []) as Row[];
  const ids = [...new Set(rows.map((r) => r.actor))];
  const people = new Map<string, { userId: string; username: string; displayName: string }>();
  if (ids.length) {
    const res = await client.from('profiles').select('user_id, username, display_name').in('user_id', ids);
    if (res.error) fail(res.error.message);
    for (const p of (res.data ?? []) as { user_id: string; username: string; display_name: string }[]) people.set(p.user_id, { userId: p.user_id, username: p.username, displayName: p.display_name });
  }
  return rows.map((r) => ({ id: r.id, kind: r.kind, actor: people.get(r.actor) ?? null, postId: r.post_id, createdAt: r.created_at, read: r.read_at !== null }));
}

export async function unreadCount(): Promise<number> {
  if (!currentUserId()) return 0;
  try {
    const { data, error } = await (await sb()).from('notifications').select('id').is('read_at', null).limit(100);
    return error ? 0 : (data ?? []).length;
  } catch {
    // The bell is a hint only; it never breaks the screen.
    return 0;
  }
}

export async function markAllRead(): Promise<void> {
  if (!currentUserId()) return;
  const { error } = await (await sb()).from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
  if (error) fail(error.message);
}

export async function clearNotifications(): Promise<void> {
  const id = currentUserId();
  if (!id) return;
  const { error } = await (await sb()).from('notifications').delete().eq('recipient', id);
  if (error) fail(error.message);
}
