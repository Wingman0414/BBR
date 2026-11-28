// bbr-push: sends BBR's Web Push alerts (rest timer, morning reminder, likes, comments, follows).
//
// GET  -> { publicKey } so the app can ask the browser for permission. Creates the key pair on first use.
// POST -> called by the database scheduler (header x-bbr-cron), sends every alert due in the next few seconds.
//
// Deploy with "Verify JWT" turned OFF: the scheduler proves itself with its own secret instead.
// Uses only the built-in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY; the private key never leaves the server.
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';

const CONTACT = 'https://wingman0414.github.io/BBR/';
const AHEAD_MS = 5000;
const TTL: Record<string, number> = { rest: 120, morning: 3 * 3600, social: 24 * 3600 };

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

interface Private {
  cron_secret: string;
  vapid: webpush.ExportedVapidKeys | null;
  public_key: string | null;
}

async function loadPrivate(): Promise<Private> {
  const { data, error } = await db.from('bbr_push_private').select('cron_secret, vapid, public_key').eq('id', 1).single();
  if (error) throw new Error(error.message);
  return data as Private;
}

/** Returns the VAPID keys, creating and storing them the first time. */
async function vapidKeys(): Promise<{ keys: CryptoKeyPair; publicKey: string }> {
  let row = await loadPrivate();
  if (!row.vapid || !row.public_key) {
    const fresh = await webpush.generateVapidKeys({ extractable: true });
    const exported = await webpush.exportVapidKeys(fresh);
    const publicKey = await webpush.exportApplicationServerKey(fresh);
    // Only fills an empty slot, so two first calls at once still end with one key pair.
    await db.from('bbr_push_private').update({ vapid: exported, public_key: publicKey }).eq('id', 1).is('vapid', null);
    row = await loadPrivate();
  }
  return { keys: await webpush.importVapidKeys(row.vapid!), publicKey: row.public_key! };
}

interface Queued {
  id: string;
  user_id: string;
  kind: string;
  tag: string;
  title: string;
  body: string;
  url: string;
  fire_at: string;
}
interface Device {
  endpoint: string;
  user_id: string;
  p256dh: string;
  auth: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sendDue(): Promise<{ sent: number; failed: number }> {
  const until = new Date(Date.now() + AHEAD_MS).toISOString();
  // Claiming in one statement means overlapping runs never send the same alert twice.
  const { data, error } = await db
    .from('push_queue')
    .update({ claimed_at: new Date().toISOString() })
    .is('claimed_at', null)
    .lte('fire_at', until)
    .select('id, user_id, kind, tag, title, body, url, fire_at');
  if (error) throw new Error(error.message);
  const due = ((data ?? []) as Queued[]).sort((a, b) => a.fire_at.localeCompare(b.fire_at));
  if (!due.length) return { sent: 0, failed: 0 };

  const users = [...new Set(due.map((q) => q.user_id))];
  const { data: devs, error: devError } = await db.from('push_devices').select('endpoint, user_id, p256dh, auth').in('user_id', users);
  if (devError) throw new Error(devError.message);
  const devices = (devs ?? []) as Device[];

  const { keys } = await vapidKeys();
  const server = await webpush.ApplicationServer.new({ contactInformation: CONTACT, vapidKeys: keys });
  const encoder = new TextEncoder();
  let sent = 0;
  let failed = 0;

  for (const q of due) {
    // Alerts claimed a moment early wait for their exact time, so the rest alarm is on the second.
    const wait = new Date(q.fire_at).getTime() - Date.now();
    if (wait > 0) await sleep(Math.min(wait, AHEAD_MS));
    const payload = encoder.encode(JSON.stringify({ title: q.title, body: q.body, url: q.url, tag: q.tag, kind: q.kind }));
    for (const d of devices.filter((x) => x.user_id === q.user_id)) {
      try {
        await server
          .subscribe({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } })
          .pushMessage(payload.buffer as ArrayBuffer, { urgency: webpush.Urgency.High, ttl: TTL[q.kind] ?? 3600, topic: q.tag ? q.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || undefined : undefined });
        sent++;
      } catch (e) {
        failed++;
        // 404/410: the device turned notifications off or the app was removed. Forget it.
        if (e instanceof webpush.PushMessageError && (e.isGone() || e.response.status === 404)) {
          await db.from('push_devices').delete().eq('endpoint', d.endpoint);
        } else {
          console.error('push failed', String(e));
        }
      }
    }
    await db.from('push_queue').delete().eq('id', q.id);
  }
  return { sent, failed };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    if (req.method === 'GET') {
      const { publicKey } = await vapidKeys();
      return json({ publicKey });
    }
    if (req.method === 'POST') {
      const secret = req.headers.get('x-bbr-cron') ?? '';
      const row = await loadPrivate();
      if (!secret || secret !== row.cron_secret) return json({ error: 'Not allowed' }, 401);
      return json(await sendDue());
    }
    return json({ error: 'Method not allowed' }, 405);
  } catch (e) {
    console.error(String(e));
    return json({ error: 'Push sender failed' }, 500);
  }
});
