/**
 * BBR Connect (v0.7b): follow requests, shared workouts, likes and comments.
 * Every call needs a connection; who can see what is enforced on the server by row-level security.
 */
import { currentUserId } from '../sync/controller';
import type { SharedRecap, SharedWorkout } from '../domain/share';
import { readSharedRecap, readSharedWorkout } from '../domain/share';
import type { PublicProfile } from './profiles';
import { sb } from './client';
import { mutedIds } from './safety';


function me(): string {
  const id = currentUserId();
  if (!id) throw new Error('Connect to the internet to use BBR Connect.');
  return id;
}

function fail(message: string): never {
  if (/fetch|network|Failed to/i.test(message)) throw new Error('Could not reach BBR. Check your connection and try again.');
  if (/row-level security/i.test(message)) throw new Error('That is not allowed. The post may be private or comments may be off.');
  throw new Error(message);
}

type ProfileRow = { user_id: string; username: string; display_name: string; bio: string };
const toProfile = (r: ProfileRow): PublicProfile => ({ userId: r.user_id, username: r.username, displayName: r.display_name, bio: r.bio });

async function profilesFor(ids: string[]): Promise<Map<string, PublicProfile>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const { data, error } = await (await sb()).from('profiles').select('user_id, username, display_name, bio').in('user_id', unique);
  if (error) fail(error.message);
  return new Map(((data ?? []) as ProfileRow[]).map((r) => [r.user_id, toProfile(r)]));
}

// ---------- Follows ----------

export type FollowState = 'none' | 'requested' | 'following';

export interface FollowInfo {
  /** Me → them. */
  outgoing: FollowState;
  /** Them → me: whether they follow me or have asked to. */
  incoming: FollowState;
  followers: number;
  following: number;
}

export async function followInfo(userId: string): Promise<FollowInfo> {
  const mine = me();
  const client = await sb();
  const [rows, counts] = await Promise.all([
    client.from('follows').select('follower, followee, status').or(`and(follower.eq.${mine},followee.eq.${userId}),and(follower.eq.${userId},followee.eq.${mine})`),
    client.rpc('follow_counts', { person: userId }),
  ]);
  if (rows.error) fail(rows.error.message);
  if (counts.error) fail(counts.error.message);
  const list = (rows.data ?? []) as { follower: string; followee: string; status: string }[];
  const state = (r?: { status: string }): FollowState => (!r ? 'none' : r.status === 'accepted' ? 'following' : 'requested');
  const c = ((counts.data ?? []) as { followers: number; following: number }[])[0];
  return {
    outgoing: state(list.find((r) => r.follower === mine)),
    incoming: state(list.find((r) => r.follower === userId)),
    followers: Number(c?.followers ?? 0),
    following: Number(c?.following ?? 0),
  };
}

export async function requestFollow(userId: string): Promise<void> {
  me();
  const { error } = await (await sb()).from('follows').insert({ followee: userId });
  if (error && !/duplicate key/i.test(error.message)) fail(error.message);
}

/** Unfollow, or cancel a request you sent. */
export async function unfollow(userId: string): Promise<void> {
  const mine = me();
  const { error } = await (await sb()).from('follows').delete().eq('follower', mine).eq('followee', userId);
  if (error) fail(error.message);
}

/** Remove a follower, or decline their request. They are not told. */
export async function removeFollower(userId: string): Promise<void> {
  const mine = me();
  const { error } = await (await sb()).from('follows').delete().eq('follower', userId).eq('followee', mine);
  if (error) fail(error.message);
}

export async function acceptFollower(userId: string): Promise<void> {
  const mine = me();
  const { error } = await (await sb()).from('follows').update({ status: 'accepted' }).eq('follower', userId).eq('followee', mine);
  if (error) fail(error.message);
}

export interface FollowPerson extends PublicProfile {
  status: 'pending' | 'accepted';
}

/** People who follow me or asked to (pending first), or people I follow. */
export async function listFollows(which: 'followers' | 'following'): Promise<FollowPerson[]> {
  const mine = me();
  const mineCol = which === 'followers' ? 'followee' : 'follower';
  const otherCol = which === 'followers' ? 'follower' : 'followee';
  const { data, error } = await (await sb()).from('follows').select('follower, followee, status, created_at').eq(mineCol, mine).order('created_at', { ascending: false }).limit(500);
  if (error) fail(error.message);
  const rows = (data ?? []) as { follower: string; followee: string; status: 'pending' | 'accepted' }[];
  const people = await profilesFor(rows.map((r) => r[otherCol]));
  return rows
    .filter((r) => people.has(r[otherCol]))
    .map((r) => ({ ...people.get(r[otherCol])!, status: r.status }))
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'pending' ? -1 : 1));
}

// ---------- Posts ----------

export interface Post {
  id: string;
  author: PublicProfile;
  mine: boolean;
  /** Exactly one of `workout` and `recap` is set. */
  workout?: SharedWorkout;
  recap?: SharedRecap;
  caption: string;
  commentsEnabled: boolean;
  createdAt: string;
  likes: number;
  likedByMe: boolean;
  comments: number;
  /** Hidden by a moderator: only the author still sees it. */
  hidden: boolean;
}

type PostRow = { id: string; author: string; workout: unknown; caption: string; comments_enabled: boolean; created_at: string; hidden_at?: string | null };
const POST_COLS = 'id, author, workout, caption, comments_enabled, created_at, hidden_at';
export const PAGE_SIZE = 20;

async function hydrate(rows: PostRow[]): Promise<Post[]> {
  const mine = me();
  if (!rows.length) return [];
  const client = await sb();
  const ids = rows.map((r) => r.id);
  const [people, likes, comments] = await Promise.all([
    profilesFor(rows.map((r) => r.author)),
    client.from('likes').select('post_id, user_id').in('post_id', ids),
    client.from('comments').select('post_id').in('post_id', ids),
  ]);
  if (likes.error) fail(likes.error.message);
  if (comments.error) fail(comments.error.message);
  const likeRows = (likes.data ?? []) as { post_id: string; user_id: string }[];
  const commentRows = (comments.data ?? []) as { post_id: string }[];
  const out: Post[] = [];
  for (const r of rows) {
    const workout = readSharedWorkout(r.workout) ?? undefined;
    const recap = workout ? undefined : (readSharedRecap(r.workout) ?? undefined);
    const author = people.get(r.author) ?? { userId: r.author, username: 'member', displayName: 'BBR member', bio: '' };
    if (!workout && !recap) continue;
    out.push({
      id: r.id,
      author,
      mine: r.author === mine,
      workout,
      recap,
      caption: r.caption,
      commentsEnabled: r.comments_enabled,
      createdAt: r.created_at,
      likes: likeRows.filter((l) => l.post_id === r.id).length,
      likedByMe: likeRows.some((l) => l.post_id === r.id && l.user_id === mine),
      comments: commentRows.filter((c) => c.post_id === r.id).length,
      hidden: !!r.hidden_at,
    });
  }
  return out;
}

/** Newest first: your posts and those of people you follow (the server returns only what you may see). */
export async function loadFeed(before?: string, author?: string): Promise<Post[]> {
  me();
  let q = (await sb()).from('posts').select(POST_COLS).order('created_at', { ascending: false }).limit(PAGE_SIZE);
  if (before) q = q.lt('created_at', before);
  if (author) q = q.eq('author', author);
  const [{ data, error }, muted] = await Promise.all([q, author ? Promise.resolve(new Set<string>()) : mutedIds()]);
  if (error) fail(error.message);
  // Muted people's posts stay out of the feed; their profile still shows them.
  return hydrate(((data ?? []) as PostRow[]).filter((r) => !muted.has(r.author)));
}

export interface MySharedPost {
  id: string;
  caption: string;
  commentsEnabled: boolean;
}

export async function myPostForWorkout(workoutUid: string): Promise<MySharedPost | null> {
  const mine = me();
  const { data, error } = await (await sb()).from('posts').select('id, caption, comments_enabled').eq('author', mine).eq('workout_uid', workoutUid).maybeSingle();
  if (error) fail(error.message);
  if (!data) return null;
  const r = data as { id: string; caption: string; comments_enabled: boolean };
  return { id: r.id, caption: r.caption, commentsEnabled: r.comments_enabled };
}

/** Shares a workout or weekly recap, or updates the existing post for it. */
export async function shareWorkout(workoutUid: string, workout: SharedWorkout | SharedRecap, caption: string, commentsEnabled: boolean): Promise<void> {
  me();
  const text = caption.trim();
  if (text.length > 500) throw new Error('Caption can be at most 500 characters.');
  const client = await sb();
  const existing = await myPostForWorkout(workoutUid);
  const { error } = existing
    ? await client.from('posts').update({ workout, caption: text, comments_enabled: commentsEnabled }).eq('id', existing.id)
    : await client.from('posts').insert({ workout_uid: workoutUid, workout, caption: text, comments_enabled: commentsEnabled });
  if (error) fail(error.message);
}

export async function deletePost(postId: string): Promise<void> {
  me();
  const { error } = await (await sb()).from('posts').delete().eq('id', postId);
  if (error) fail(error.message);
}

export async function deletePostForWorkout(workoutUid: string): Promise<void> {
  const mine = me();
  const { error } = await (await sb()).from('posts').delete().eq('author', mine).eq('workout_uid', workoutUid);
  if (error) fail(error.message);
}

export async function setLiked(postId: string, liked: boolean): Promise<void> {
  const mine = me();
  const client = await sb();
  const { error } = liked
    ? await client.from('likes').insert({ post_id: postId })
    : await client.from('likes').delete().eq('post_id', postId).eq('user_id', mine);
  if (error && !/duplicate key/i.test(error.message)) fail(error.message);
}

// ---------- Comments ----------

export interface Comment {
  id: string;
  author: PublicProfile;
  mine: boolean;
  body: string;
  createdAt: string;
}

export async function loadComments(postId: string): Promise<Comment[]> {
  const mine = me();
  const { data, error } = await (await sb()).from('comments').select('id, author, body, created_at').eq('post_id', postId).order('created_at').limit(200);
  if (error) fail(error.message);
  const rows = (data ?? []) as { id: string; author: string; body: string; created_at: string }[];
  const people = await profilesFor(rows.map((r) => r.author));
  return rows.map((r) => ({
    id: r.id,
    author: people.get(r.author) ?? { userId: r.author, username: 'member', displayName: 'BBR member', bio: '' },
    mine: r.author === mine,
    body: r.body,
    createdAt: r.created_at,
  }));
}

export async function addComment(postId: string, body: string): Promise<void> {
  me();
  const text = body.trim();
  if (!text) throw new Error('Write something first.');
  if (text.length > 500) throw new Error('Comments can be at most 500 characters.');
  const { error } = await (await sb()).from('comments').insert({ post_id: postId, body: text });
  if (error) fail(error.message);
}

export async function deleteComment(commentId: string): Promise<void> {
  me();
  const { error } = await (await sb()).from('comments').delete().eq('id', commentId);
  if (error) fail(error.message);
}
