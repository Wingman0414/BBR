/**
 * BBR Connect safety (v0.7c): block, mute, report, and the admin report list.
 * Every rule is enforced on the server; these calls only ask.
 */
import { currentUserId } from '../sync/controller';
import { sb } from './client';
import type { PublicProfile } from './profiles';

function me(): string {
  const id = currentUserId();
  if (!id) throw new Error('Connect to the internet to use BBR Connect.');
  return id;
}

function fail(message: string): never {
  if (/fetch|network|Failed to/i.test(message)) throw new Error('Could not reach BBR. Check your connection and try again.');
  if (/duplicate key/i.test(message)) throw new Error('You already reported this. Thanks, it is waiting for review.');
  throw new Error(message.replace(/^.*?:\s*(?=Slow down|Nothing to report|You cannot)/, ''));
}

export async function block(userId: string): Promise<void> {
  me();
  const { error } = await (await sb()).from('blocks').insert({ blocked: userId });
  if (error && !/duplicate key/i.test(error.message)) fail(error.message);
}

export async function unblock(userId: string): Promise<void> {
  const mine = me();
  const { error } = await (await sb()).from('blocks').delete().eq('blocker', mine).eq('blocked', userId);
  if (error) fail(error.message);
}

export async function listBlocked(): Promise<PublicProfile[]> {
  me();
  const { data, error } = await (await sb()).rpc('my_blocked_people');
  if (error) fail(error.message);
  return ((data ?? []) as { user_id: string; username: string; display_name: string }[]).map((r) => ({ userId: r.user_id, username: r.username, displayName: r.display_name, bio: '' }));
}

export async function setMuted(userId: string, muted: boolean): Promise<void> {
  const mine = me();
  const client = await sb();
  const { error } = muted ? await client.from('mutes').insert({ muted: userId }) : await client.from('mutes').delete().eq('muter', mine).eq('muted', userId);
  if (error && !/duplicate key/i.test(error.message)) fail(error.message);
}

export async function mutedIds(): Promise<Set<string>> {
  const mine = me();
  const { data, error } = await (await sb()).from('mutes').select('muted').eq('muter', mine);
  if (error) fail(error.message);
  return new Set(((data ?? []) as { muted: string }[]).map((r) => r.muted));
}

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or ads' },
  { value: 'harassment', label: 'Harassment, hate or threats' },
  { value: 'unsafe', label: 'Unsafe diet or training' },
  { value: 'inappropriate', label: 'Inappropriate content' },
  { value: 'other', label: 'Something else' },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]['value'];
export type ReportTarget = 'post' | 'comment' | 'profile';

export async function report(targetType: ReportTarget, targetId: string, reason: ReportReason, details: string): Promise<void> {
  me();
  const text = details.trim();
  if (text.length > 500) throw new Error('Details can be at most 500 characters.');
  const { error } = await (await sb()).from('reports').insert({ target_type: targetType, target_id: targetId, reason, details: text });
  if (error) fail(error.message);
}

export async function amISuspended(): Promise<boolean> {
  const mine = me();
  const { data, error } = await (await sb()).from('suspensions').select('user_id').eq('user_id', mine).maybeSingle();
  if (error) fail(error.message);
  return !!data;
}

export async function isAdmin(): Promise<boolean> {
  const mine = me();
  const { data, error } = await (await sb()).from('admins').select('user_id').eq('user_id', mine).maybeSingle();
  if (error) fail(error.message);
  return !!data;
}

export interface OpenReport {
  id: string;
  targetType: ReportTarget;
  targetUser: string | null;
  targetUsername: string | null;
  reporterUsername: string | null;
  reason: ReportReason;
  details: string;
  createdAt: string;
  preview: string;
  hidden: boolean;
  suspended: boolean;
  reportsOnTarget: number;
}

export async function openReports(): Promise<OpenReport[]> {
  me();
  const { data, error } = await (await sb()).rpc('admin_open_reports');
  if (error) fail(error.message);
  type Row = { id: string; target_type: ReportTarget; target_user: string | null; target_username: string | null; reporter_username: string | null; reason: ReportReason; details: string; created_at: string; preview: string; hidden: boolean; suspended: boolean; reports_on_target: number };
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id,
    targetType: r.target_type,
    targetUser: r.target_user,
    targetUsername: r.target_username,
    reporterUsername: r.reporter_username,
    reason: r.reason,
    details: r.details,
    createdAt: r.created_at,
    preview: r.preview,
    hidden: r.hidden,
    suspended: r.suspended,
    reportsOnTarget: Number(r.reports_on_target),
  }));
}

export async function resolveReport(reportId: string, action: 'dismiss' | 'hide' | 'suspend'): Promise<void> {
  me();
  const { error } = await (await sb()).rpc('admin_resolve_report', { report: reportId, action });
  if (error) fail(error.message);
}

export async function unsuspend(userId: string): Promise<void> {
  me();
  const { error } = await (await sb()).rpc('admin_unsuspend', { member: userId });
  if (error) fail(error.message);
}
