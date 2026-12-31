(function (global) {
  'use strict';

  const PuppyLove = (global.PuppyLove = global.PuppyLove || {});

  const SUPABASE_URL = 'https://mroxdsneadrpoqrqpxrp.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_m1QX2Bcnr9QjzKPxkWGgfg_M5QNC6vF';
  const STORAGE_KEY = 'puppy_love_cloud_room_v1';

  // Pure-JS UTF-8 SHA-256 fallback so non-HTTPS or older WebViews also work cleanly
  function sha256HexFallback(ascii) {
    function rightRotate(v, amt) { return (v >>> amt) | (v << (32 - amt)); }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = '';
    const words = [];
    const bytes = new TextEncoder().encode(ascii);
    const bitLen = bytes.length * 8;
    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};
    for (let cand = 2; primeCounter < 64; cand++) {
      if (!isComposite[cand]) {
        for (let i = 0; i < 313; i += cand) isComposite[i] = cand;
        hash[primeCounter] = (mathPow(cand, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(cand, 1 / 3) * maxWord) | 0;
      }
    }
    const padded = Array.from(bytes);
    padded.push(0x80);
    while ((padded.length % 64) !== 56) padded.push(0);
    for (let i = 0; i < padded.length; i++) {
      words[i >> 2] |= padded[i] << ((3 - (i % 4)) * 8);
    }
    words[words.length] = (bitLen / maxWord) | 0;
    words[words.length] = bitLen | 0;
    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const temp1 = hash[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & hash[5]) ^ (~e & hash[6]))
          + k[i]
          + (w[i] = i < 16 ? (w[i] | 0) : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  async function sha256Hex(str) {
    if (global.crypto && global.crypto.subtle) {
      const data = new TextEncoder().encode(str);
      const buf = await global.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return sha256HexFallback(str);
  }

  async function deriveRoomCredentials(passcode) {
    const clean = String(passcode || '').trim();
    if (clean.length < 4) throw new Error('口令至少需要 4 位字符哦');
    const headerKey = await sha256Hex('puppy-love-2027::' + clean);
    const roomId = await sha256Hex(headerKey);
    return { headerKey, roomId, label: clean };
  }

  let activeRoom = null;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) activeRoom = JSON.parse(saved);
  } catch (_) {}

  function getRoom() {
    return activeRoom && activeRoom.headerKey && activeRoom.roomId ? activeRoom : null;
  }

  function saveRoom(room) {
    activeRoom = room;
    try {
      if (room) localStorage.setItem(STORAGE_KEY, JSON.stringify(room));
      else localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  }

  async function rest(path, options) {
    const room = getRoom();
    if (!room) throw new Error('未开启云同步');
    const opts = options || {};
    const headers = {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      'x-room-key': room.headerKey,
      ...(opts.headers || {})
    };
    const res = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`云同步失败 (${res.status}) ${txt.slice(0, 80)}`);
    }
    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async function fetchAllFromCloud() {
    const [settingsRows, memRows, essayRows, wishRows] = await Promise.all([
      rest('couple_settings?select=data,updated_at'),
      rest('couple_memories?select=id,data,updated_at'),
      rest('couple_essays?select=id,data,updated_at'),
      rest('couple_wishes?select=id,data,updated_at')
    ]);

    const hasData =
      (settingsRows && settingsRows.length > 0) ||
      (memRows && memRows.length > 0) ||
      (essayRows && essayRows.length > 0) ||
      (wishRows && wishRows.length > 0);

    if (!hasData) return null;

    const latestStamp = [
      ...(settingsRows || []),
      ...(memRows || []),
      ...(essayRows || []),
      ...(wishRows || [])
    ]
      .map((r) => r.updated_at || '')
      .sort()
      .pop() || '';

    return {
      settings: settingsRows && settingsRows[0] ? settingsRows[0].data : null,
      memories: (memRows || []).map((r) => r.data).filter(Boolean),
      essays: (essayRows || []).map((r) => r.data).filter(Boolean),
      wishes: (wishRows || []).map((r) => r.data).filter(Boolean),
      latestStamp
    };
  }

  async function pushSettings(settings) {
    const room = getRoom();
    if (!room) return;
    await rest('couple_settings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates'
      },
      body: JSON.stringify({
        room_id: room.roomId,
        data: settings,
        updated_at: new Date().toISOString()
      })
    });
  }

  async function pushItem(table, item) {
    const room = getRoom();
    if (!room || !item || !item.id) return;
    await rest(table, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates'
      },
      body: JSON.stringify({
        room_id: room.roomId,
        id: String(item.id),
        data: item,
        updated_at: new Date().toISOString()
      })
    });
  }

  async function deleteItem(table, id) {
    const room = getRoom();
    if (!room || !id) return;
    await rest(`${table}?room_id=eq.${encodeURIComponent(room.roomId)}&id=eq.${encodeURIComponent(String(id))}`, {
      method: 'DELETE'
    });
  }

  async function pushAll(localData) {
    const room = getRoom();
    if (!room) return;
    await pushSettings(localData.settings);
    for (const m of localData.memories || []) await pushItem('couple_memories', m);
    for (const e of localData.essays || []) await pushItem('couple_essays', e);
    for (const w of localData.wishes || []) await pushItem('couple_wishes', w);
  }

  async function connect(passcode, localData) {
    const creds = await deriveRoomCredentials(passcode);
    const prev = activeRoom;
    activeRoom = creds;
    try {
      const cloudData = await fetchAllFromCloud();
      saveRoom(creds);
      if (cloudData) {
        return { mode: 'pulled', data: cloudData, room: creds };
      } else {
        await pushAll(localData);
        return { mode: 'seeded', data: null, room: creds };
      }
    } catch (err) {
      activeRoom = prev;
      throw err;
    }
  }

  function disconnect() {
    saveRoom(null);
  }

  PuppyLove.Cloud = {
    getRoom,
    isConnected: () => Boolean(getRoom()),
    connect,
    disconnect,
    fetchAllFromCloud,
    pushSettings,
    pushMemory: (m) => pushItem('couple_memories', m),
    deleteMemory: (id) => deleteItem('couple_memories', id),
    pushEssay: (e) => pushItem('couple_essays', e),
    deleteEssay: (id) => deleteItem('couple_essays', id),
    pushWish: (w) => pushItem('couple_wishes', w),
    deleteWish: (id) => deleteItem('couple_wishes', id),
    pushAll
  };
})(window);
