/**
 * Runs sync in the background while signed in: at start, every minute while the app is open,
 * a few seconds after any change, when the device comes back online, and when the app is hidden.
 * Nothing loads from the network until you have signed in once on this device.
 */
import { useSyncExternalStore } from 'react';
import Dexie from 'dexie';
import { db } from '../data/db';
import { resetSyncState, syncOnce, type SyncResult } from './engine';

export interface SyncStatus {
  /** An account is stored on this device (checked without the network, so the app opens offline). */
  hasAccount: boolean;
  signedIn: boolean;
  email?: string;
  phase: 'idle' | 'syncing' | 'error' | 'offline';
  lastSyncAt?: number;
  lastResult?: SyncResult;
  error?: string;
}

const AUTH_KEY = 'bbr-auth';
const storedSession = () => typeof localStorage !== 'undefined' && !!localStorage.getItem(AUTH_KEY);
let status: SyncStatus = { hasAccount: storedSession(), signedIn: false, phase: 'idle' };
const listeners = new Set<() => void>();
const set = (patch: Partial<SyncStatus>) => {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
};

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}

const load = () => import('./supabase');

let userId: string | null = null;
let running: Promise<void> | null = null;
let again = false;
let timer: number | undefined;
let debounce: number | undefined;
let started = false;

function friendly(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/fetch|network|Failed to/i.test(m)) return 'Could not reach the cloud. It will try again.';
  if (/JWT|token|session/i.test(m)) return 'Your sign-in expired. Sign in again.';
  return m;
}

/** Sync now. Calls made while a sync runs are folded into one more run afterwards. */
export async function syncNow(): Promise<void> {
  if (!userId) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    set({ phase: 'offline' });
    return;
  }
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    set({ phase: 'syncing', error: undefined });
    try {
      const { supabaseRemote } = await load();
      const result = await syncOnce(db, supabaseRemote(userId!));
      set({ phase: 'idle', lastSyncAt: Date.now(), lastResult: result });
    } catch (e) {
      set({ phase: 'error', error: friendly(e) });
    }
  })();
  await running;
  running = null;
  if (again) {
    again = false;
    await syncNow();
  }
}

function onMutated(parts: Record<string, unknown>) {
  if (!userId || running) return;
  // Ignore sync's own bookkeeping, or every sync would trigger the next.
  if (!Object.keys(parts).some((k) => !/syncState|syncMeta|photos|settings/.test(k))) return;
  window.clearTimeout(debounce);
  debounce = window.setTimeout(() => void syncNow(), 4000);
}

function startLoop() {
  if (started) return;
  started = true;
  Dexie.on('storagemutated', onMutated);
  window.addEventListener('online', () => void syncNow());
  window.addEventListener('offline', () => set({ phase: 'offline' }));
  document.addEventListener('visibilitychange', () => void syncNow());
  timer = window.setInterval(() => {
    if (document.visibilityState === 'visible') void syncNow();
  }, 60_000);
}

function stopLoop() {
  if (!started) return;
  started = false;
  Dexie.on('storagemutated').unsubscribe(onMutated);
  window.clearInterval(timer);
}

/** Called once at app start. */
export async function initSync(): Promise<void> {
  if (typeof localStorage === 'undefined' || !localStorage.getItem(AUTH_KEY)) return;
  try {
    const { supabase } = await load();
    const { data, error } = await supabase().auth.getSession();
    const user = data.session?.user;
    if (!user) {
      // Online and the server has no session for us (expired or account deleted): ask to sign in again.
      if (!error && navigator.onLine !== false) set({ hasAccount: false });
      return;
    }
    userId = user.id;
    const meta = await db.syncMeta.get('me');
    set({ signedIn: true, email: user.email, lastSyncAt: meta?.lastSyncAt });
    startLoop();
    void syncNow();
  } catch {
    // Offline at start: the stored session is checked again on the next launch.
  }
}

function friendlyAuth(message: string): string {
  if (/closed/i.test(message)) return 'New accounts are not open yet. Sign in if you already have one.';
  if (/18 or older/i.test(message)) return 'You must be 18 or older and accept the terms to create an account.';
  if (/not confirmed/i.test(message)) return 'Confirm your email first: open the link we sent, then sign in here.';
  if (/invalid login|invalid credentials/i.test(message)) return 'Email or password is wrong.';
  if (/not authorized/i.test(message)) return 'Supabase can only email addresses on your Supabase team. Use the email you log in to Supabase with.';
  if (/rate limit/i.test(message)) return 'Too many emails for now. Try again in an hour.';
  if (/already registered/i.test(message)) return 'That email already has an account. Sign in instead.';
  if (/different from the old password/i.test(message)) return 'Choose a password you have not used for BBR before.';
  if (/weak|at least/i.test(message) && /password/i.test(message)) return 'That password is too weak. Use at least 10 characters.';
  return message;
}

async function signedIn(user: { id: string; email?: string }) {
  userId = user.id;
  set({ hasAccount: true, signedIn: true, email: user.email, phase: 'idle', error: undefined });
  startLoop();
  await syncNow();
}

/** Version of the terms and privacy notice a new account accepts. Change it when the terms change. */
export const TERMS_VERSION = '2026-11-28';

/**
 * Creates an account. The person must confirm they are 18 or older and accept the terms; the server checks both.
 * Supabase emails a confirmation link; after opening it, sign in with the password.
 * Returns true if no confirmation was needed and you are signed in.
 */
export async function createAccount(email: string, password: string, consent: { adult: boolean; terms: boolean }): Promise<boolean> {
  if (!consent.adult || !consent.terms) throw new Error(friendlyAuth('18 or older'));
  const { supabase } = await load();
  const redirect = signInUrl();
  const { data, error } = await supabase().auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: redirect, data: { age_confirmed: 'true', terms_version: TERMS_VERSION } },
  });
  if (error) throw new Error(friendlyAuth(error.message));
  // Supabase answers a repeat sign-up with a user that has no identities.
  if (data.user && data.user.identities?.length === 0) throw new Error(friendlyAuth('already registered'));
  if (data.session?.user) {
    await signedIn(data.session.user);
    return true;
  }
  return false;
}

export async function signIn(email: string, password: string): Promise<void> {
  const { supabase } = await load();
  const { data, error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
  if (error || !data.user) throw new Error(friendlyAuth(error?.message ?? 'Sign-in failed.'));
  await signedIn(data.user);
}

const signInUrl = () => (typeof location !== 'undefined' ? `${location.origin}${import.meta.env.BASE_URL}signin` : undefined);

/**
 * Forgot password: Supabase emails a reset link that opens the sign-in page.
 * The answer is the same whether or not the email has an account, so nobody can probe for accounts.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const { supabase } = await load();
  const { error } = await supabase().auth.resetPasswordForEmail(email.trim(), { redirectTo: signInUrl() });
  if (error) throw new Error(friendlyAuth(error.message));
}

export type RecoveryLink = { tokens: { access_token: string; refresh_token: string } } | { error: string } | null;

/** Reads a password reset link's address fragment (#access_token=…&type=recovery, or #error=…). */
export function readRecoveryLink(hash: string): RecoveryLink {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (p.get('error') || p.get('error_code')) {
    const code = p.get('error_code') ?? '';
    return { error: /expired|otp/i.test(code + (p.get('error_description') ?? '')) ? 'That reset link has expired or was already used. Ask for a new one below.' : (p.get('error_description') ?? 'That reset link did not work. Ask for a new one below.') };
  }
  const access = p.get('access_token');
  const refresh = p.get('refresh_token');
  if (p.get('type') === 'recovery' && access && refresh) return { tokens: { access_token: access, refresh_token: refresh } };
  return null;
}

/** Sets a new password from a reset link, then signs in. */
export async function setNewPassword(tokens: { access_token: string; refresh_token: string }, password: string): Promise<void> {
  if (password.length < 10) throw new Error('Use at least 10 characters.');
  const { supabase } = await load();
  const sb = supabase();
  const session = await sb.auth.setSession(tokens);
  if (session.error || !session.data.user) throw new Error('That reset link has expired or was already used. Ask for a new one.');
  const { data, error } = await sb.auth.updateUser({ password });
  if (error || !data.user) throw new Error(friendlyAuth(error?.message ?? 'Could not change the password.'));
  await signedIn(data.user);
}

/** Signs out on this device. Your data stays here and in the cloud. */
export async function signOut(): Promise<void> {
  stopLoop();
  userId = null;
  try {
    const { supabase } = await load();
    await supabase().auth.signOut({ scope: 'local' });
  } finally {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(AUTH_KEY);
    await resetSyncState(db);
    set({ hasAccount: false, signedIn: false, email: undefined, phase: 'idle', lastSyncAt: undefined, lastResult: undefined, error: undefined });
  }
}

/**
 * Deletes the account on the server (sign-in, cloud copy and profile), then signs out
 * and clears this device. Needs a connection. Cannot be undone.
 */
export async function deleteAccount(): Promise<void> {
  if (!userId) throw new Error('Connect to the internet and sign in to delete your account.');
  const { supabase } = await load();
  const { error } = await supabase().rpc('delete_my_account');
  if (error) throw new Error(friendly(new Error(error.message)));
  await signOut();
  const { deleteAllData } = await import('../data/repo');
  await deleteAllData();
}

/** Deletes every record in the cloud copy and signs out. Data on this device is kept. */
export async function deleteCloudCopy(): Promise<void> {
  if (!userId) return;
  const { supabaseRemote } = await load();
  await supabaseRemote(userId).deleteAll();
  await signOut();
}

/** The signed-in account's id, or null when not signed in on this device yet. */
export const currentUserId = (): string | null => userId;
