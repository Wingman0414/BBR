/**
 * Web Push alerts (v0.7e): rest timer alarm, morning reminder and social alerts on this device.
 * The server only ever holds this device's push address and the alert text; the private key that
 * signs pushes stays in the bbr-push Edge Function. Everything here is best-effort: offline or
 * unsupported devices simply get no push, and the in-app alarm still works.
 */
import { SUPABASE_URL } from '../sync/config';
import { currentUserId } from '../sync/controller';
import { sb } from '../social/client';
import { morningTimes } from '../domain/reminders';

export const PUSH_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/bbr-push`;
const ON_KEY = 'bbr-push-on';
const SETTINGS_KEY = 'bbr-push-settings';
/** Fired when alerts are turned on or their settings change, so the morning reminders are rescheduled. */
export const PUSH_CHANGED = 'bbr-push-changed';

export interface PushSettings {
  rest: boolean;
  social: boolean;
  morning: boolean;
  /** HH:MM, local time. */
  morningTime: string;
}
export const DEFAULT_PUSH_SETTINGS: PushSettings = { rest: true, social: true, morning: false, morningTime: '07:00' };

export type PushSupport = 'supported' | 'install-first' | 'unsupported';

/** iPhone and iPad only allow web notifications from an app added to the Home Screen (iOS 16.4+). */
export function pushSupport(): PushSupport {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
  if (ios && !standalone) return 'install-first';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  return 'supported';
}

/** Whether this device has turned alerts on (kept locally so the rest timer can decide instantly). */
export const pushOnHere = (): boolean => localStorage.getItem(ON_KEY) === '1' && 'Notification' in window && Notification.permission === 'granted';

export function cachedPushSettings(): PushSettings {
  try {
    return { ...DEFAULT_PUSH_SETTINGS, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<PushSettings>) };
  } catch {
    return DEFAULT_PUSH_SETTINGS;
  }
}

function base64UrlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function friendly(e: unknown): Error {
  const m = e instanceof Error ? e.message : String(e);
  if (/fetch|network|Failed to/i.test(m)) return new Error('Could not reach BBR. Check your connection and try again.');
  return new Error(m);
}

/** Asks permission (must run from a tap), subscribes this device and saves it on the server. */
export async function enablePush(): Promise<void> {
  const support = pushSupport();
  if (support === 'install-first') throw new Error('On iPhone, add BBR to your Home Screen first (Share, then Add to Home Screen), then open it from there.');
  if (support === 'unsupported') throw new Error('This browser cannot show notifications from BBR.');
  if (!currentUserId()) throw new Error('Sign in and connect to the internet to turn on notifications.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Notifications are blocked. Allow them for BBR in your device settings, then try again.');
  try {
    const res = await fetch(PUSH_FUNCTION_URL, { method: 'GET' });
    if (!res.ok) throw new Error('The notification service is not set up yet.');
    const { publicKey } = (await res.json()) as { publicKey?: string };
    if (!publicKey) throw new Error('The notification service is not set up yet.');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    const key = base64UrlToBytes(publicKey);
    // A subscription made with an older server key can never be delivered to.
    const old = sub?.options.applicationServerKey;
    if (sub && old && !sameBytes(new Uint8Array(old), key)) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    const j = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    if (!j.endpoint || !j.keys?.p256dh || !j.keys.auth) throw new Error('This browser returned an incomplete push address.');
    const client = await sb();
    await client.from('push_devices').delete().eq('endpoint', j.endpoint);
    const { error } = await client.from('push_devices').insert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (error) throw new Error(error.message);
    localStorage.setItem(ON_KEY, '1');
    await loadPushSettings().catch(() => undefined);
    window.dispatchEvent(new Event(PUSH_CHANGED));
  } catch (e) {
    throw friendly(e);
  }
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** Stops alerts on this device only. */
export async function disablePush(): Promise<void> {
  localStorage.removeItem(ON_KEY);
  try {
    const reg = await navigator.serviceWorker?.ready;
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await (await sb()).from('push_devices').delete().eq('endpoint', sub.endpoint);
      await sub.unsubscribe();
    }
  } catch (e) {
    throw friendly(e);
  }
}

type SettingsRow = { rest: boolean; social: boolean; morning: boolean; morning_time: string };

export async function loadPushSettings(): Promise<PushSettings> {
  const { data, error } = await (await sb()).from('push_settings').select('rest, social, morning, morning_time').maybeSingle();
  if (error) throw friendly(new Error(error.message));
  const r = data as SettingsRow | null;
  const s = r ? { rest: r.rest, social: r.social, morning: r.morning, morningTime: r.morning_time } : DEFAULT_PUSH_SETTINGS;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  return s;
}

export async function savePushSettings(s: PushSettings): Promise<void> {
  const client = await sb();
  const row = { rest: s.rest, social: s.social, morning: s.morning, morning_time: s.morningTime, updated_at: new Date().toISOString() };
  const { data, error } = await client.from('push_settings').update(row).eq('user_id', currentUserId() ?? '').select('user_id');
  if (error) throw friendly(new Error(error.message));
  if (!data?.length) {
    const ins = await client.from('push_settings').insert(row);
    if (ins.error) throw friendly(new Error(ins.error.message));
  }
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  window.dispatchEvent(new Event(PUSH_CHANGED));
}

// ---------- Scheduling ----------

async function clearKind(kind: 'rest' | 'morning'): Promise<void> {
  if (!currentUserId()) return;
  await (await sb()).from('push_queue').delete().eq('kind', kind);
}

let restChain: Promise<void> = Promise.resolve();

/**
 * Schedules (or with null, cancels) the "rest is over" push. Calls run in order, so a quick
 * skip after a tick never leaves an old alarm behind.
 */
export function syncRestAlarm(endsAt: number | null, label?: string): Promise<void> {
  restChain = restChain
    .then(async () => {
      if (!currentUserId()) return;
      await clearKind('rest');
      if (endsAt === null || !pushOnHere() || !cachedPushSettings().rest || endsAt <= Date.now() + 1000) return;
      await (await sb()).from('push_queue').insert({
        kind: 'rest',
        tag: 'bbr-rest',
        title: 'Rest is over',
        body: label ? `Time for your next set: ${label.slice(0, 120)}` : 'Time for your next set.',
        url: 'train/workout',
        fire_at: new Date(endsAt).toISOString(),
      });
    })
    .catch(() => undefined);
  return restChain;
}

/** Replaces the morning reminders for the next 7 days. Run when the app opens and after a workout. */
export async function syncMorningReminders(routineName: string | null, now = new Date()): Promise<void> {
  if (!currentUserId() || !pushOnHere()) return;
  const s = cachedPushSettings();
  try {
    await clearKind('morning');
    if (!s.morning) return;
    const title = routineName ? `Today: ${routineName}`.slice(0, 80) : 'Good morning from BBR';
    const body = routineName ? 'Your next routine is ready when you are.' : 'Plan your training and log your check-in.';
    const rows = morningTimes(s.morningTime, now, 7).map((t) => ({ kind: 'morning', tag: 'bbr-morning', title, body, url: 'home', fire_at: t.toISOString() }));
    await (await sb()).from('push_queue').insert(rows);
  } catch {
    /* best-effort */
  }
}

/** Sends a test alert in 5 seconds, so you can lock the phone and check it arrives. */
export async function sendTestAlert(): Promise<void> {
  const { error } = await (await sb()).from('push_queue').insert({
    kind: 'rest',
    tag: 'bbr-test',
    title: 'BBR test alert',
    body: 'Notifications are working on this device.',
    url: 'settings',
    fire_at: new Date(Date.now() + 5000).toISOString(),
  });
  if (error) throw friendly(new Error(error.message));
}
