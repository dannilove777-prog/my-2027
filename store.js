// Версия для телефона: записи лежат в базе браузера на самом устройстве.
window.Store = (() => {
  let dbp;
  const open = () => dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open('my-2027', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  return {
    preview: false,
    async load() {
      const db = await open();
      return new Promise((ok, no) => {
        const r = db.transaction('kv').objectStore('kv').get('state');
        r.onsuccess = () => ok(r.result || null); r.onerror = () => no(r.error);
      });
    },
    async save(state) {
      const db = await open();
      return new Promise((ok, no) => {
        const t = db.transaction('kv', 'readwrite');
        t.objectStore('kv').put(JSON.parse(JSON.stringify(state)), 'state');
        t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error);
      });
    },
    async persist() { try { return await navigator.storage.persist(); } catch { return false; } }
  };
})();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
