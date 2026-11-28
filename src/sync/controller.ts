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
  signedIn: boolean;
  email?: string;
  phase: 'idle' | 'syncing' | 'error' | 'offline';
  lastSyncAt?: number;
  lastResult?: SyncResult;
  error?: string;
}

const AUTH_KEY = 'bbr-auth';
let status: SyncStatus = { signedIn: false, phase: 'idle' };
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
    const { data } = await supabase().auth.getSession();
    const user = data.session?.user;
    if (!user) return;
    userId = user.id;
    const meta = await db.syncMeta.get('me');
    set({ signedIn: true, email: user.email, lastSyncAt: meta?.lastSyncAt });
    startLoop();
    void syncNow();
  } catch {
    // Offline at start: the stored session is checked again on the next launch.
  }
}

/** Emails a 6-digit sign-in code. */
export async function sendCode(email: string): Promise<void> {
  const { supabase } = await load();
  const { error } = await supabase().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  if (error) throw new Error(/closed/i.test(error.message) ? 'This app already has an owner account. Use that email.' : error.message);
}

export async function verifyCode(email: string, code: string): Promise<void> {
  const { supabase } = await load();
  const { data, error } = await supabase().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
  if (error || !data.user) throw new Error(error?.message.match(/expired|invalid/i) ? 'That code is wrong or has expired. Request a new one.' : (error?.message ?? 'Sign-in failed.'));
  userId = data.user.id;
  set({ signedIn: true, email: data.user.email, phase: 'idle', error: undefined });
  startLoop();
  await syncNow();
}

/** Signs out on this device. Your data stays here and in the cloud. */
export async function signOut(): Promise<void> {
  stopLoop();
  userId = null;
  try {
    const { supabase } = await load();
    await supabase().auth.signOut({ scope: 'local' });
  } finally {
    await resetSyncState(db);
    set({ signedIn: false, email: undefined, phase: 'idle', lastSyncAt: undefined, lastResult: undefined, error: undefined });
  }
}

/** Deletes every record in the cloud copy and signs out. Data on this device is kept. */
export async function deleteCloudCopy(): Promise<void> {
  if (!userId) return;
  const { supabaseRemote } = await load();
  await supabaseRemote(userId).deleteAll();
  await signOut();
}
