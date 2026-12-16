/**
 * Minimal in-memory stand-in for a Mongoose model, supporting only the
 * operations the auth code uses: new/save/set, findOne, findById,
 * findOneAndUpdate ($inc/$set/$setOnInsert, upsert, new), updateOne/updateMany, create.
 * Filters support equality, _id, $lt and $or.
 */
let seq = 0;

type Doc = Record<string, any>;

function matches(doc: Doc, filter: Doc): boolean {
  return Object.entries(filter).every(([k, v]) => {
    if (k === '$or') return (v as Doc[]).some((f) => matches(doc, f));
    const actual = k === '_id' ? String(doc._id) : doc[k];
    if (v && typeof v === 'object' && !(v instanceof Date) && '$lt' in v) return actual < v.$lt;
    if (k === '_id') return actual === String(v);
    return actual === v;
  });
}

function query<T>(run: () => T) {
  const q: any = {
    sort: () => q,
    select: () => q,
    then: (res: (v: T) => unknown, rej: (e: unknown) => unknown) => Promise.resolve().then(run).then(res, rej),
  };
  return q;
}

export function makeFakeModel(defaults: Doc = {}) {
  const store = new Map<string, Doc>();

  class FakeDoc {
    [k: string]: any;
    constructor(init: Doc = {}) {
      Object.assign(this, structuredClone(defaults), { _id: (++seq).toString(16).padStart(24, "0"), createdAt: new Date(Date.now() + seq) }, init);
    }
    set(patch: Doc) {
      Object.assign(this, patch);
      return this;
    }
    async save() {
      store.set(String(this._id), { ...this });
      return this;
    }
  }

  const hydrate = (d?: Doc) => (d ? Object.assign(new FakeDoc(), d) : null);
  const newest = (filter: Doc) =>
    Array.from(store.values()).filter((d) => matches(d, filter)).sort((a, b) => b.createdAt - a.createdAt)[0];

  const Model: any = FakeDoc;
  Model.store = store;
  Model.findOne = (filter: Doc) => query(() => hydrate(newest(filter)));
  Model.findById = (id: string) => query(() => hydrate(store.get(String(id))));
  Model.create = async (init: Doc) => new FakeDoc(init).save();
  Model.findOneAndUpdate = (filter: Doc, update: Doc, opts: Doc = {}) =>
    query(() => {
      let d = newest(filter);
      const before = d ? { ...d } : null;
      if (!d) {
        if (!opts.upsert) return null;
        const eq = Object.fromEntries(Object.entries(filter).filter(([, v]) => typeof v !== 'object'));
        d = { ...new FakeDoc({ ...eq, ...(update.$setOnInsert || {}) }) };
      }
      for (const [k, n] of Object.entries(update.$inc || {})) d[k] = (d[k] || 0) + (n as number);
      Object.assign(d, update.$set || {});
      store.set(String(d._id), d);
      const returnAfter = opts.returnDocument ? opts.returnDocument === 'after' : !!opts.new;
      return hydrate(returnAfter ? d : before || d);
    });
  Model.updateOne = async (filter: Doc, update: Doc) => {
    await Model.findOneAndUpdate(filter, update);
    return { acknowledged: true };
  };
  Model.updateMany = async (filter: Doc, update: Doc) => {
    for (const d of Array.from(store.values())) {
      if (!matches(d, filter)) continue;
      for (const [k, n] of Object.entries(update.$inc || {})) d[k] = (d[k] || 0) + (n as number);
      Object.assign(d, update.$set || {});
    }
    return { acknowledged: true };
  };
  return Model;
}
