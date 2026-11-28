import { BbrDb } from '../data/db';
import { fingerprint, stableStringify, syncOnce, type Remote, type RemoteRow } from './engine';

/** In-memory stand-in for the cloud table, with the same seq behaviour as the server trigger. */
function fakeCloud(userId = 'user-1') {
  const rows = new Map<string, RemoteRow & { seq: number }>();
  let seq = 0;
  const remote: Remote = {
    userId,
    async fetchSince(after, limit) {
      return [...rows.values()].filter((r) => r.seq > after).sort((a, b) => a.seq - b.seq).slice(0, limit).map((r) => structuredClone(r));
    },
    async upsert(list) {
      for (const r of list) rows.set(`${r.tbl}|${r.rid}`, { ...structuredClone(r), seq: ++seq });
    },
    async deleteAll() {
      rows.clear();
    },
  };
  return { remote, rows };
}

let n = 0;
const freshDb = async () => {
  const d = new BbrDb(`sync-test-${++n}`);
  await d.open();
  return d;
};

describe('sync helpers', () => {
  it('fingerprints the same record the same way whatever the key order', () => {
    expect(stableStringify({ b: 1, a: { d: [1, undefined], c: 'x' }, z: undefined })).toBe('{"a":{"c":"x","d":[1,null]},"b":1}');
    expect(fingerprint(stableStringify({ a: 1, b: 2 }))).toBe(fingerprint(stableStringify({ b: 2, a: 1 })));
    expect(fingerprint('a')).not.toBe(fingerprint('b'));
  });
});

describe('two devices', () => {
  it('copies data both ways, keeps links between rows, and passes on deletions', async () => {
    const { remote, rows } = fakeCloud();
    const phone = await freshDb();
    const laptop = await freshDb();

    const routineId = (await phone.routines.add({ name: 'Push', notes: '', exercises: [], createdAt: 1, updatedAt: 1 })) as number;
    await phone.workouts.add({ name: 'Push', routineId, status: 'done', startedAt: 1, day: '2026-11-28', exercises: [], notes: '' });
    await phone.weight.add({ day: '2026-11-28', kg: 90, at: 1 });
    await phone.checkIns.put({ day: '2026-11-28', energy: 4, at: 1 });
    await phone.photos.add({ day: '2026-11-28', pose: 'front', data: new ArrayBuffer(1), thumb: new ArrayBuffer(1), type: 'image/jpeg', w: 1, h: 1, note: '', at: 1 });

    expect(await syncOnce(phone, remote)).toEqual({ pulled: 0, pushed: 4, deleted: 0 });
    expect([...rows.values()].some((r) => r.tbl === 'photos')).toBe(false); // photos never leave the device
    expect(await syncOnce(phone, remote)).toEqual({ pulled: 0, pushed: 0, deleted: 0 }); // nothing changed

    // A routine on the laptop already has id 1, so the pulled one gets a different local id.
    await laptop.routines.add({ name: 'Legs', notes: '', exercises: [], createdAt: 1, updatedAt: 1 });
    const r = await syncOnce(laptop, remote);
    expect(r.pulled).toBe(4);
    expect(r.pushed).toBe(1); // the laptop's own routine
    const pulledPush = (await laptop.routines.toArray()).find((x) => x.name === 'Push');
    const workout = await laptop.workouts.toCollection().first();
    expect(workout?.routineId).toBe(pulledPush?.id);
    expect(pulledPush?.id).not.toBe(routineId);
    expect((await laptop.checkIns.get('2026-11-28'))?.energy).toBe(4);

    // Laptop edits and deletes; phone picks it up.
    await laptop.weight.toCollection().modify({ kg: 89.5 });
    await laptop.checkIns.delete('2026-11-28');
    expect(await syncOnce(laptop, remote)).toMatchObject({ pushed: 1, deleted: 1 });
    expect((await syncOnce(phone, remote)).pulled).toBe(3); // weight, check-in deletion, laptop's routine
    expect((await phone.weight.toArray()).map((w) => w.kg)).toEqual([89.5]);
    expect(await phone.checkIns.count()).toBe(0);
    expect(await phone.routines.count()).toBe(2);
    expect(await phone.photos.count()).toBe(1);
  });

  it('keeps this device’s edit when both changed, but lets the cloud win on a first sync', async () => {
    const { remote } = fakeCloud();
    const a = await freshDb();
    const b = await freshDb();
    await a.dayTypes.put({ day: '2026-11-28', type: 'training' });
    await syncOnce(a, remote);

    // b already had its own value before ever syncing: the cloud copy wins.
    await b.dayTypes.put({ day: '2026-11-28', type: 'rest' });
    await syncOnce(b, remote);
    expect((await b.dayTypes.get('2026-11-28'))?.type).toBe('training');

    // Both change it before syncing again: each keeps its own until it pushes, last push wins.
    await a.dayTypes.put({ day: '2026-11-28', type: 'rest' });
    await b.dayTypes.delete('2026-11-28');
    await syncOnce(a, remote);
    await syncOnce(b, remote);
    expect(await b.dayTypes.get('2026-11-28')).toBeUndefined();
    await syncOnce(a, remote);
    expect(await a.dayTypes.get('2026-11-28')).toBeUndefined();
  });

  it('gives copied rows their own ids, and restored rows keep theirs', async () => {
    const d = await freshDb();
    const id = (await d.diary.add({ day: '2026-11-27', meal: 'lunch', foodId: 'f', foodName: 'Rice', source: 'custom', quantity: 1, servingLabel: 'bowl', servingAmount: 1, nutrients: { kcal: 1, proteinG: 0, carbsG: 0, fatG: 0 }, at: 1 })) as number;
    const original = (await d.diary.get(id))!;
    const copy = { ...original, day: '2026-11-28' };
    delete copy.id;
    await d.diary.add(copy);
    const all = await d.diary.toArray();
    expect(new Set(all.map((e) => e.uid)).size).toBe(2);
    await d.diary.delete(id);
    await d.diary.put(original);
    expect((await d.diary.get(id))?.uid).toBe(original.uid);
    await d.diary.put({ ...original, uid: undefined, quantity: 2 });
    expect((await d.diary.get(id))?.uid).toBe(original.uid); // replacing without a uid keeps it
  });

  it('starts over when a different account signs in', async () => {
    const one = fakeCloud('user-1');
    const two = fakeCloud('user-2');
    const d = await freshDb();
    await d.weight.add({ day: '2026-11-28', kg: 80, at: 1 });
    await syncOnce(d, one.remote);
    expect((await syncOnce(d, two.remote)).pushed).toBe(1);
  });
});
