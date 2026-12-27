let dbp;
const db = () => dbp ||= new Promise((res, rej) => {
  const q = indexedDB.open('lumina-jigsaw', 1);
  q.onupgradeneeded = () => q.result.createObjectStore('kv');
  q.onsuccess = () => res(q.result);
  q.onerror = () => rej(q.error);
});
const run = async (mode, fn) => {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction('kv', mode), q = fn(t.objectStore('kv'));
    t.oncomplete = () => res(q?.result);
    t.onerror = t.onabort = () => rej(t.error);
  });
};
export const get = (k) => run('readonly', (s) => s.get(k));
export const set = (k, v) => run('readwrite', (s) => s.put(v, k));
export const del = (...keys) => run('readwrite', (s) => keys.forEach((k) => s.delete(k)));
// несколько записей одной транзакцией: либо все, либо ничего
export const setMany = (pairs) => run('readwrite', (s) => pairs.forEach(([k, v]) => s.put(v, k)));
export const byPrefix = (p) => run('readonly', (s) => s.getAll(IDBKeyRange.bound(p, p + '\uffff')));
