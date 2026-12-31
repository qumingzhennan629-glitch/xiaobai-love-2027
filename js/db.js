(function (global) {
  'use strict';

  const PuppyLove = (global.PuppyLove = global.PuppyLove || {});
  const DB_NAME = 'PuppyNewYearLoveDB_v1';
  const DB_VERSION = 1;
  const FALLBACK_KEY = 'puppy_newyear_love_fallback_v1';

  let dbInstance = null;
  let useLocalFallback = false;

  function loadFallbackStore() {
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {
      meta: { settings: { ...PuppyLove.DEFAULT_SETTINGS } },
      memories: [...PuppyLove.DEFAULT_MEMORIES],
      essays: [...PuppyLove.DEFAULT_ESSAYS],
      wishes: [...PuppyLove.DEFAULT_WISHES]
    };
  }

  function saveFallbackStore(store) {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(store));
    } catch (err) {
      console.warn('LocalStorage quota warning:', err);
    }
  }

  function openDB() {
    if (dbInstance) return Promise.resolve(dbInstance);
    if (useLocalFallback || !global.indexedDB) {
      useLocalFallback = true;
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains('meta')) {
            db.createObjectStore('meta', { keyPath: 'key' });
          }
          if (!db.objectStoreNames.contains('memories')) {
            db.createObjectStore('memories', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('essays')) {
            db.createObjectStore('essays', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('wishes')) {
            db.createObjectStore('wishes', { keyPath: 'id' });
          }
        };
        req.onsuccess = (event) => {
          dbInstance = event.target.result;
          resolve(dbInstance);
        };
        req.onerror = () => {
          useLocalFallback = true;
          resolve(null);
        };
      } catch (_) {
        useLocalFallback = true;
        resolve(null);
      }
    });
  }

  function idbGetAll(storeName) {
    return openDB().then((db) => {
      if (!db) {
        const fb = loadFallbackStore();
        return fb[storeName] || [];
      }
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
    });
  }

  function idbGet(storeName, key) {
    return openDB().then((db) => {
      if (!db) {
        const fb = loadFallbackStore();
        if (storeName === 'meta') return fb.meta[key] ? { key, value: fb.meta[key] } : null;
        return (fb[storeName] || []).find((item) => item.id === key) || null;
      }
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    });
  }

  function idbPut(storeName, value) {
    return openDB().then((db) => {
      if (!db) {
        const fb = loadFallbackStore();
        if (storeName === 'meta') {
          fb.meta[value.key] = value.value;
        } else {
          const list = fb[storeName] || [];
          const idx = list.findIndex((i) => i.id === value.id);
          if (idx >= 0) list[idx] = value;
          else list.push(value);
          fb[storeName] = list;
        }
        saveFallbackStore(fb);
        return value;
      }
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(value);
        tx.oncomplete = () => resolve(value);
        tx.onerror = () => reject(tx.error);
      });
    });
  }

  function idbDelete(storeName, key) {
    return openDB().then((db) => {
      if (!db) {
        const fb = loadFallbackStore();
        fb[storeName] = (fb[storeName] || []).filter((i) => i.id !== key);
        saveFallbackStore(fb);
        return;
      }
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    });
  }

  function idbClear(storeName) {
    return openDB().then((db) => {
      if (!db) {
        const fb = loadFallbackStore();
        if (storeName === 'meta') fb.meta = {};
        else fb[storeName] = [];
        saveFallbackStore(fb);
        return;
      }
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    });
  }

  async function initAndLoad() {
    const initialized = await idbGet('meta', 'initialized');
    if (!initialized) {
      await idbPut('meta', { key: 'settings', value: { ...PuppyLove.DEFAULT_SETTINGS } });
      for (const m of PuppyLove.DEFAULT_MEMORIES) {
        await idbPut('memories', m);
      }
      for (const e of PuppyLove.DEFAULT_ESSAYS) {
        await idbPut('essays', e);
      }
      for (const w of PuppyLove.DEFAULT_WISHES) {
        await idbPut('wishes', w);
      }
      await idbPut('meta', { key: 'initialized', value: true });
    }

    const [settingsRec, memories, essays, wishes] = await Promise.all([
      idbGet('meta', 'settings'),
      idbGetAll('memories'),
      idbGetAll('essays'),
      idbGetAll('wishes')
    ]);

    const settings = {
      ...PuppyLove.DEFAULT_SETTINGS,
      ...(settingsRec && settingsRec.value ? settingsRec.value : {})
    };

    memories.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);
    essays.sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt;
    });
    wishes.sort((a, b) => (a.done === b.done ? a.createdAt - b.createdAt : a.done ? 1 : -1));

    return { settings, memories, essays, wishes };
  }

  function compressImageFile(file, maxDim, quality) {
    maxDim = maxDim || 1400;
    quality = quality || 0.82;
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.onload = (e) => {
        const img = new Image();
        img.onerror = () => reject(new Error('图片格式不支持'));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function exportAll() {
    const data = await initAndLoad();
    return {
      app: 'PuppyNewYearLove',
      version: 1,
      exportedAt: new Date().toISOString(),
      ...data
    };
  }

  async function importAll(payload) {
    if (!payload || typeof payload !== 'object') {
      throw new Error('备份文件格式不正确');
    }
    await Promise.all([
      idbClear('memories'),
      idbClear('essays'),
      idbClear('wishes')
    ]);
    if (payload.settings) {
      await idbPut('meta', {
        key: 'settings',
        value: { ...PuppyLove.DEFAULT_SETTINGS, ...payload.settings }
      });
    }
    for (const m of payload.memories || []) {
      if (m && m.id) await idbPut('memories', m);
    }
    for (const e of payload.essays || []) {
      if (e && e.id) await idbPut('essays', e);
    }
    for (const w of payload.wishes || []) {
      if (w && w.id) await idbPut('wishes', w);
    }
    await idbPut('meta', { key: 'initialized', value: true });
    return initAndLoad();
  }

  PuppyLove.DB = {
    initAndLoad,
    saveSettings: (settings) => idbPut('meta', { key: 'settings', value: settings }),
    saveMemory: (memory) => idbPut('memories', memory),
    deleteMemory: (id) => idbDelete('memories', id),
    saveEssay: (essay) => idbPut('essays', essay),
    deleteEssay: (id) => idbDelete('essays', id),
    saveWish: (wish) => idbPut('wishes', wish),
    deleteWish: (id) => idbDelete('wishes', id),
    compressImageFile,
    exportAll,
    importAll
  };
})(window);
