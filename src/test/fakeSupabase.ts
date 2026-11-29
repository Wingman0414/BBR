/**
 * A small in-memory stand-in for the Supabase client's table and RPC calls used by BBR Connect,
 * for screen tests. Access rules are not modelled here beyond who can read posts: they are tested against Postgres in supabase/tests.
 */
type Row = Record<string, unknown>;
type Filter = (r: Row) => boolean;

export interface FakeDb {
  me: string;
  tables: Record<string, Row[]>;
}

let counter = 0;
const defaults: Record<string, (db: FakeDb) => Row> = {
  follows: (db) => ({ follower: db.me, status: 'pending', created_at: new Date(Date.now() + counter++).toISOString() }),
  posts: (db) => ({ id: `post-${++counter}`, author: db.me, caption: '', comments_enabled: true, created_at: new Date(Date.now() + counter).toISOString() }),
  likes: (db) => ({ user_id: db.me }),
  comments: (db) => ({ id: `c-${++counter}`, author: db.me, created_at: new Date(Date.now() + counter).toISOString() }),
  profiles: (db) => ({ user_id: db.me, discoverable: true }),
  blocks: (db) => ({ blocker: db.me, created_at: new Date().toISOString() }),
  mutes: (db) => ({ muter: db.me }),
  reports: (db) => ({ id: `r-${++counter}`, reporter: db.me, status: 'open', details: '', created_at: new Date().toISOString() }),
};
const keys: Record<string, string[]> = { blocks: ['blocker', 'blocked'], mutes: ['muter', 'muted'], reports: ['reporter', 'target_type', 'target_id'], follows: ['follower', 'followee'], likes: ['post_id', 'user_id'], posts: ['author', 'workout_uid'], profiles: ['user_id'] };

function parseOr(expr: string): Filter {
  const groups = [...expr.matchAll(/and\(([^)]*)\)/g)].map((m) =>
    m[1]!.split(',').map((c) => {
      const [col, , val] = c.split('.');
      return (r: Row) => String(r[col!]) === val;
    }),
  );
  return (r) => groups.some((g) => g.every((f) => f(r)));
}

class Query implements PromiseLike<{ data: unknown; error: { message: string } | null }> {
  private filters: Filter[] = [];
  private sort?: { col: string; asc: boolean };
  private max?: number;
  private single = false;
  private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
  private payload: Row | Row[] | null = null;
  private cols?: string[];
  constructor(private db: FakeDb, private table: string) {}
  select(cols?: string) { if (this.op === 'select') this.cols = cols?.split(',').map((c) => c.trim()); return this; }
  eq(col: string, val: unknown) { this.filters.push((r) => r[col] === val); return this; }
  in(col: string, vals: unknown[]) { this.filters.push((r) => vals.includes(r[col])); return this; }
  lt(col: string, val: string) { this.filters.push((r) => String(r[col]) < val); return this; }
  lte(col: string, val: string) { this.filters.push((r) => String(r[col]) <= val); return this; }
  is(col: string, val: unknown) { this.filters.push((r) => (r[col] ?? null) === val); return this; }
  not(col: string, op: string, val: unknown) { if (op === 'is') this.filters.push((r) => (r[col] ?? null) !== val); return this; }
  or(expr: string) { this.filters.push(parseOr(expr)); return this; }
  order(col: string, o?: { ascending?: boolean }) { this.sort = { col, asc: o?.ascending !== false }; return this; }
  limit(n: number) { this.max = n; return this; }
  maybeSingle() { this.single = true; return this; }
  insert(p: Row | Row[]) { this.op = 'insert'; this.payload = p; return this; }
  upsert(p: Row | Row[]) { this.op = 'upsert'; this.payload = p; return this; }
  update(p: Row) { this.op = 'update'; this.payload = p; return this; }
  delete() { this.op = 'delete'; return this; }
  private rows() { return (this.db.tables[this.table] ??= []); }
  private run(): { data: unknown; error: { message: string } | null } {
    const rows = this.rows();
    const match = (r: Row) => this.filters.every((f) => f(r));
    if (this.op === 'insert' || this.op === 'upsert') {
      for (const p of Array.isArray(this.payload) ? this.payload : [this.payload!]) {
        const row = { ...defaults[this.table]?.(this.db), ...p };
        const k = keys[this.table];
        const existing = k ? rows.findIndex((r) => k.every((c) => r[c] === row[c])) : -1;
        if (existing >= 0) {
          if (this.op === 'insert') return { data: null, error: { message: 'duplicate key value violates unique constraint' } };
          // An upsert that hits an existing row rewrites every column it sends, owner columns included.
          if (['user_id', 'author', 'follower'].some((k) => k in p)) return { data: null, error: { message: `permission denied for table ${this.table}` } };
          rows[existing] = { ...rows[existing], ...p };
        } else rows.push(row);
      }
      return { data: null, error: null };
    }
    if (this.op === 'update') {
      // Like PostgREST, an update may not change user_id-style owner columns: members lack that permission.
      if (this.payload && ['user_id', 'author', 'follower', 'followee'].some((k) => k in (this.payload as Row))) return { data: null, error: { message: `permission denied for table ${this.table}` } };
      const changed = rows.filter(match);
      changed.forEach((r) => Object.assign(r, this.payload));
      return { data: changed.map((r) => ({ ...r })), error: null };
    }
    if (this.op === 'delete') {
      const keep = rows.filter((r) => !match(r));
      const gone = new Set(rows.filter(match).map((r) => r.id));
      this.db.tables[this.table] = keep;
      if (this.table === 'posts') for (const t of ['likes', 'comments']) this.db.tables[t] = (this.db.tables[t] ?? []).filter((r) => !gone.has(r.post_id));
      return { data: null, error: null };
    }
    let out = rows.filter(match);
    // The one read rule screens depend on: posts are visible to their author and accepted followers.
    if (this.table === 'posts') {
      const follows = this.db.tables.follows ?? [];
      out = out.filter((r) => r.author === this.db.me || follows.some((f) => f.follower === this.db.me && f.followee === r.author && f.status === 'accepted'));
    }
    if (this.sort) {
      const { col, asc } = this.sort;
      out = [...out].sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : String(a[col]) > String(b[col]) ? 1 : 0) * (asc ? 1 : -1));
    }
    if (this.max !== undefined) out = out.slice(0, this.max);
    const pick = (r: Row) => (this.cols && !this.cols.includes('*') ? Object.fromEntries(this.cols.map((c) => [c, r[c]])) : { ...r });
    out = out.map(pick);
    return { data: this.single ? (out[0] ?? null) : out, error: null };
  }
  then<A, B>(ok?: ((v: { data: unknown; error: { message: string } | null }) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve(this.run()).then(ok, bad);
  }
}

export function fakeClient(db: FakeDb) {
  return {
    from: (table: string) => new Query(db, table),
    rpc: async (fn: string, args: Record<string, unknown> = {}) => {
      const profiles = db.tables.profiles ?? [];
      const follows = db.tables.follows ?? [];
      if (fn === 'search_profiles') {
        const q = String(args.q).toLowerCase();
        return { data: profiles.filter((p) => p.user_id !== db.me && p.discoverable !== false && (String(p.username).startsWith(q) || String(p.display_name).toLowerCase().includes(q))), error: null };
      }
      if (fn === 'follow_counts') {
        const person = args.person;
        return { data: [{ followers: follows.filter((f) => f.followee === person && f.status === 'accepted').length, following: follows.filter((f) => f.follower === person && f.status === 'accepted').length }], error: null };
      }
      if (fn === 'my_blocked_people') {
        return { data: (db.tables.blocks ?? []).filter((b) => b.blocker === db.me).map((b) => {
          const p = profiles.find((x) => x.user_id === b.blocked);
          return { user_id: b.blocked, username: p?.username, display_name: p?.display_name };
        }), error: null };
      }
      if (fn === 'admin_open_reports') {
        if (!(db.tables.admins ?? []).some((a) => a.user_id === db.me)) return { data: null, error: { message: 'Admins only' } };
        return { data: (db.tables.reports ?? []).filter((r) => r.status === 'open').map((r) => ({
          id: r.id, target_type: r.target_type, target_id: r.target_id, target_user: r.target_user ?? null,
          target_username: profiles.find((p) => p.user_id === r.target_user)?.username ?? null,
          reporter_username: profiles.find((p) => p.user_id === r.reporter)?.username ?? null,
          reason: r.reason, details: r.details, created_at: r.created_at, preview: String(r.preview ?? ''), hidden: false, suspended: false, reports_on_target: 1,
        })), error: null };
      }
      if (fn === 'admin_resolve_report') {
        const r = (db.tables.reports ?? []).find((x) => x.id === args.report);
        if (r) r.status = args.action === 'dismiss' ? 'dismissed' : 'actioned';
        if (r && args.action === 'hide' && r.target_type === 'post') (db.tables.posts ?? []).filter((p) => p.id === r.target_id).forEach((p) => (p.hidden_at = new Date().toISOString()));
        return { data: null, error: null };
      }
      return { data: null, error: null };
    },
  };
}
