/**
 * Two-way sync between this device's database and the cloud copy.
 *
 * Every synced record is sent as JSON under (table, record id). Auto-id tables use the row's random
 * `uid` as its record id, so rows made on different devices never clash. Changes are found by
 * comparing each record with a fingerprint of the version last synced, so nothing has to be logged
 * as you go and edits made offline are picked up on the next sync.
 *
 * Order: pull what changed in the cloud, then push what changed here.
 * Conflicts: if a record changed both here and in the cloud since the last sync, this device's
 * version wins, except on a device's very first sync, where the cloud copy wins.
 */
import { AUTO_ID_TABLES, REMOTE_FLAG, type BbrDb } from '../data/db';

/** Synced tables. Settings (theme, tips) stay per device; photos never leave the device. */
export const SYNCED_TABLES = [
  'profile', 'targetHistory', 'water', 'weight',
  'routines', 'workouts', 'customExercises',
  'foods', 'recipes', 'diary', 'dayTypes',
  'plan', 'groceryExtras', 'groceryChecks',
  'measurements', 'checkIns', 'savedMeals',
] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

const AUTO = new Set<string>(AUTO_ID_TABLES);
/** Tables pulled first because others point at them. */
const ORDER: Record<string, number> = { routines: 0, diary: 0 };

export interface RemoteRow {
  tbl: string;
  rid: string;
  data: Record<string, unknown> | null;
  deleted: boolean;
  seq?: number;
}

export interface Remote {
  userId: string;
  /** Rows with seq above `after`, oldest first. */
  fetchSince(after: number, limit: number): Promise<RemoteRow[]>;
  upsert(rows: RemoteRow[]): Promise<void>;
  deleteAll(): Promise<void>;
}

export interface SyncResult {
  pulled: number;
  pushed: number;
  deleted: number;
}

/** JSON with sorted keys, so the same record always gives the same text. */
export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map((x) => (x === undefined ? 'null' : stableStringify(x))).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`)
    .join(',')}}`;
}

/** 53-bit FNV-1a style fingerprint of a string. */
export function fingerprint(s: string): number {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ c, 2246822519);
  }
  return (h2 >>> 0) * 2 ** 21 + ((h1 >>> 0) & 0x1fffff);
}

interface IdMaps {
  routineUid: Map<number, string>;
  routineId: Map<string, number>;
  diaryUid: Map<number, string>;
  diaryId: Map<string, number>;
}

async function idMaps(db: BbrDb): Promise<IdMaps> {
  const [routines, diary] = await Promise.all([db.routines.toArray(), db.diary.toArray()]);
  return {
    routineUid: new Map(routines.filter((r) => r.uid).map((r) => [r.id!, r.uid!])),
    routineId: new Map(routines.filter((r) => r.uid).map((r) => [r.uid!, r.id!])),
    diaryUid: new Map(diary.filter((d) => d.uid).map((d) => [d.id!, d.uid!])),
    diaryId: new Map(diary.filter((d) => d.uid).map((d) => [d.uid!, d.id!])),
  };
}

type Row = Record<string, unknown>;

/** The cloud form of a local row: no local id, and links to other rows by uid instead of local id. */
function toRemote(tbl: string, row: Row, maps: IdMaps): { rid: string; data: Row } | null {
  const data: Row = { ...row };
  let rid: string;
  if (AUTO.has(tbl)) {
    if (typeof row.uid !== 'string') return null;
    rid = row.uid;
    delete data.id;
  } else {
    const key = tbl === 'dayTypes' || tbl === 'checkIns' ? row.day : tbl === 'groceryChecks' ? row.key : row.id;
    if (key === undefined || key === null) return null;
    rid = String(key);
  }
  if (tbl === 'workouts') {
    if (typeof row.routineId === 'number') data.routineUid = maps.routineUid.get(row.routineId) ?? row.routineUid;
    delete data.routineId;
  }
  if (tbl === 'plan') {
    if (typeof row.loggedEntryId === 'number') data.loggedEntryUid = maps.diaryUid.get(row.loggedEntryId) ?? row.loggedEntryUid;
    delete data.loggedEntryId;
  }
  return { rid, data };
}

/** The local form of a cloud row. */
function fromRemote(tbl: string, data: Row, maps: IdMaps): Row {
  const row: Row = { ...data };
  if (tbl === 'workouts') {
    const id = typeof data.routineUid === 'string' ? maps.routineId.get(data.routineUid) : undefined;
    if (id !== undefined) row.routineId = id;
    else delete row.routineId;
  }
  if (tbl === 'plan') {
    const id = typeof data.loggedEntryUid === 'string' ? maps.diaryId.get(data.loggedEntryUid) : undefined;
    if (id !== undefined) row.loggedEntryId = id;
    else delete row.loggedEntryId;
  }
  return row;
}

const stateKey = (tbl: string, rid: string) => `${tbl}|${rid}`;

async function localRow(db: BbrDb, tbl: string, rid: string): Promise<Row | undefined> {
  const t = db.table(tbl);
  return AUTO.has(tbl) ? ((await t.where('uid').equals(rid).first()) as Row | undefined) : ((await t.get(rid)) as Row | undefined);
}

/** Gives any auto-id row without a uid a fresh one (older rows, or rows written around the hooks). */
async function ensureUids(db: BbrDb): Promise<void> {
  for (const tbl of AUTO_ID_TABLES) {
    await db.table(tbl).filter((r: Row) => typeof r.uid !== 'string').modify((r: Row) => { r.uid = crypto.randomUUID(); });
  }
}

export async function pull(db: BbrDb, remote: Remote): Promise<number> {
  const meta = (await db.syncMeta.get('me')) ?? { id: 'me' as const, userId: remote.userId, lastSeq: 0 };
  const firstSync = meta.lastSeq === 0;
  let after = meta.lastSeq;
  let applied = 0;
  for (;;) {
    const raw = await remote.fetchSince(after, 1000);
    const batch = raw.filter((r) => (SYNCED_TABLES as readonly string[]).includes(r.tbl));
    if (raw.length === 0) break;
    batch.sort((a, b) => (ORDER[a.tbl] ?? 1) - (ORDER[b.tbl] ?? 1) || (a.seq ?? 0) - (b.seq ?? 0));
    const tables = [...SYNCED_TABLES.map((t) => db.table(t)), db.syncState];
    await db.transaction('rw', tables, async (tx) => {
      (tx as unknown as Record<string, unknown>)[REMOTE_FLAG] = true;
      let maps = await idMaps(db);
      let tbl = '';
      for (const r of batch) {
        if (r.tbl !== tbl && (r.tbl === 'workouts' || r.tbl === 'plan')) maps = await idMaps(db); // links may point at rows just pulled
        tbl = r.tbl;
        const key = stateKey(r.tbl, r.rid);
        const state = await db.syncState.get(key);
        const local = await localRow(db, r.tbl, r.rid);
        const remoteH = r.deleted || !r.data ? null : fingerprint(stableStringify(r.data));
        if (local) {
          const mine = toRemote(r.tbl, local, maps);
          const mineH = mine ? fingerprint(stableStringify(mine.data)) : null;
          if (mineH !== null && mineH === remoteH) {
            // Already the same here (often our own push coming back): just record it.
            if (state?.h !== remoteH) await db.syncState.put({ key, h: remoteH });
            continue;
          }
          if (!firstSync && mineH !== state?.h) continue; // changed here too: this device's version is pushed next
        } else if (r.deleted || !r.data) {
          await db.syncState.delete(key);
          continue;
        }
        const t = db.table(r.tbl);
        if (r.deleted || !r.data) {
          if (local) await t.delete(AUTO.has(r.tbl) ? (local.id as number) : r.rid);
          await db.syncState.delete(key);
        } else {
          const row = fromRemote(r.tbl, r.data, maps);
          if (AUTO.has(r.tbl)) {
            if (local) row.id = local.id;
            else delete row.id;
          }
          await t.put(row);
          await db.syncState.put({ key, h: remoteH! });
        }
        applied++;
      }
    });
    after = Math.max(after, ...raw.map((r) => r.seq ?? 0));
    await db.syncMeta.put({ ...meta, userId: remote.userId, lastSeq: after });
    if (raw.length < 1000) break;
  }
  return applied;
}

export async function push(db: BbrDb, remote: Remote): Promise<{ pushed: number; deleted: number }> {
  await ensureUids(db);
  const maps = await idMaps(db);
  const states = new Map((await db.syncState.toArray()).map((s) => [s.key, s.h]));
  const changed: { row: RemoteRow; h: number }[] = [];
  const seen = new Set<string>();
  for (const tbl of SYNCED_TABLES) {
    for (const row of (await db.table(tbl).toArray()) as Row[]) {
      const r = toRemote(tbl, row, maps);
      if (!r) continue;
      const key = stateKey(tbl, r.rid);
      seen.add(key);
      const h = fingerprint(stableStringify(r.data));
      if (states.get(key) !== h) changed.push({ row: { tbl, rid: r.rid, data: r.data, deleted: false }, h });
    }
  }
  const gone = [...states.keys()].filter((k) => !seen.has(k) && (SYNCED_TABLES as readonly string[]).includes(k.slice(0, k.indexOf('|'))));
  const tombstones = gone.map((k) => ({ tbl: k.slice(0, k.indexOf('|')), rid: k.slice(k.indexOf('|') + 1), data: null, deleted: true }));

  for (let i = 0; i < changed.length; i += 500) {
    const part = changed.slice(i, i + 500);
    await remote.upsert(part.map((c) => c.row));
    await db.syncState.bulkPut(part.map((c) => ({ key: stateKey(c.row.tbl, c.row.rid), h: c.h })));
  }
  for (let i = 0; i < tombstones.length; i += 500) {
    const part = tombstones.slice(i, i + 500);
    await remote.upsert(part);
    await db.syncState.bulkDelete(part.map((t) => stateKey(t.tbl, t.rid)));
  }
  return { pushed: changed.length, deleted: tombstones.length };
}

/** Pull then push. A different account than last time starts over from a full pull. */
export async function syncOnce(db: BbrDb, remote: Remote): Promise<SyncResult> {
  const meta = await db.syncMeta.get('me');
  if (meta && meta.userId !== remote.userId) await resetSyncState(db);
  const pulled = await pull(db, remote);
  const { pushed, deleted } = await push(db, remote);
  const m = await db.syncMeta.get('me');
  await db.syncMeta.put({ id: 'me', userId: remote.userId, lastSeq: m?.lastSeq ?? 0, lastSyncAt: Date.now() });
  return { pulled, pushed, deleted };
}

/** Forget what was synced (e.g. after signing out), without touching the data itself. */
export async function resetSyncState(db: BbrDb): Promise<void> {
  await db.transaction('rw', db.syncState, db.syncMeta, async () => {
    await db.syncState.clear();
    await db.syncMeta.clear();
  });
}
