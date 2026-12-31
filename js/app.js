(function (global) {
  'use strict';

  const PL = global.PuppyLove;
  const DB = PL.DB;
  const CL = PL.Cloud;
  const FW = PL.Fireworks;

  const state = {
    activeTab: 'home',
    settings: { ...PL.DEFAULT_SETTINGS },
    memories: [],
    essays: [],
    wishes: [],
    memoryFilter: 'all',
    memoryView: 'timeline',
    essayAuthorFilter: 'all',
    draftPhotos: [],
    draftMood: '跨年',
    quoteIndex: 0,
    blessingIndex: -1,
    hasAutoCelebrated: false,
    fireworks: null,
    lastCloudStamp: '',
    isSyncing: false
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function pad2(n) {
    return String(Math.max(0, Math.floor(n))).padStart(2, '0');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function spawnHearts(originEl, count) {
    const layer = $('heartsLayer');
    const rect = originEl ? originEl.getBoundingClientRect() : null;
    const cx = rect ? rect.left + rect.width / 2 : global.innerWidth / 2;
    const cy = rect ? rect.top + rect.height / 2 : global.innerHeight * 0.6;
    const symbols = ['❤️', '💗', '🐾', '✨', '💛'];
    for (let i = 0; i < (count || 6); i++) {
      const span = document.createElement('span');
      span.className = 'floating-heart';
      span.textContent = symbols[Math.floor(Math.random() * symbols.length)];
      const dx = (Math.random() - 0.5) * 90;
      span.style.left = cx + (Math.random() - 0.5) * 32 + 'px';
      span.style.top = cy + 'px';
      span.style.setProperty('--dx', dx + 'px');
      span.style.animationDelay = i * 45 + 'ms';
      layer.appendChild(span);
      setTimeout(() => span.remove(), 1400);
    }
  }

  function openModal(id) {
    $(id).classList.remove('hidden');
  }

  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll('.tab-view').forEach((v) => {
      v.classList.toggle('active', v.dataset.tab === tab);
    });
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    const fab = $('btnFab');
    if (tab === 'memories' || tab === 'essays') {
      fab.classList.remove('hidden');
      fab.title = tab === 'memories' ? '新增回忆与照片' : '写一篇随笔';
    } else {
      fab.classList.add('hidden');
    }
    global.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function getPuppyQuotes() {
    const custom = Array.isArray(state.settings.puppyQuotes)
      ? state.settings.puppyQuotes.map((q) => String(q || '').trim()).filter(Boolean)
      : [];
    const base = custom.length ? custom : PL.PUPPY_QUOTES;
    return base.map((q) =>
      q.replace(/鸡毛/g, state.settings.hisName).replace(/小白/g, state.settings.herName)
    );
  }

  function renderBranding() {
    const s = state.settings;
    $('brandHis').textContent = s.hisName;
    $('brandHer').textContent = s.herName;
    $('labelHis').textContent = s.hisName;
    $('labelHer').textContent = s.herName;
    $('startDateChip').textContent = (s.startDate || '2026-04-01').replace(/-/g, '.');
    $('hugCount').textContent = s.hugCount || 520;
    const quotes = getPuppyQuotes();
    $('puppyQuote').textContent = quotes[state.quoteIndex % quotes.length];
    $('envelopeLabel').textContent = `${s.loveLetterTitle} · 跨年亲启`;
    document.title = `${s.hisName} & ${s.herName} · 2027 跨年小窝`;
    renderStats();
  }

  function renderStats() {
    $('statMemories').textContent = `已收藏 ${state.memories.length} 段经历`;
    $('statEssays').textContent = `已记录 ${state.essays.length} 篇心情`;
    $('statWishes').textContent = `${state.wishes.length} 个新年心愿`;
  }

  function updateTimers() {
    const now = new Date();
    const parts = (state.settings.startDate || '2026-04-01').split('-').map(Number);
    const start = new Date(parts[0], (parts[1] || 4) - 1, parts[2] || 1, 0, 0, 0);
    const diffMs = Math.max(0, now - start);
    const totalSec = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    $('loveDays').textContent = days;
    $('loveSubTimer').textContent = `${pad2(hours)} 时 ${pad2(mins)} 分 ${pad2(secs)} 秒`;

    // 下一周年倒计时
    let nextAnni = new Date(now.getFullYear(), (parts[1] || 4) - 1, parts[2] || 1, 0, 0, 0);
    if (nextAnni <= now) {
      nextAnni = new Date(now.getFullYear() + 1, (parts[1] || 4) - 1, parts[2] || 1, 0, 0, 0);
    }
    const anniDays = Math.ceil((nextAnni - now) / 86400000);
    const anniYears = nextAnni.getFullYear() - start.getFullYear();
    $('milestoneText').textContent = `下一站：${anniYears}周年纪念日 (${pad2(parts[1])}.${pad2(parts[2])})`;
    $('milestoneRemain').textContent = anniDays <= 0 ? '就是今天！🎉' : `还有 ${anniDays} 天`;

    // 2027 跨年倒计时
    const target2027 = new Date(2027, 0, 1, 0, 0, 0);
    const remainMs = target2027 - now;
    if (remainMs > 0) {
      const rSec = Math.floor(remainMs / 1000);
      $('countdownTitle').textContent = '距离 2027 年还有';
      $('cdHours').textContent = pad2(Math.floor(rSec / 3600));
      $('cdMinutes').textContent = pad2(Math.floor((rSec % 3600) / 60));
      $('cdSeconds').textContent = pad2(rSec % 60);
      $('countdownNote').textContent = `今晚零点，把第一个拥抱留给${state.settings.herName} 🎆`;
    } else {
      $('countdownTitle').textContent = '2027 新年快乐！';
      $('cdHours').textContent = '20';
      $('cdMinutes').textContent = '27';
      $('cdSeconds').textContent = '❤️';
      $('countdownNote').textContent = `欢迎来到 2027，${state.settings.hisName}和${state.settings.herName}继续相爱！`;
      if (!state.hasAutoCelebrated) {
        state.hasAutoCelebrated = true;
        openFireworks();
      }
    }
  }

  function openFireworks() {
    $('fireworksOverlay').classList.remove('hidden');
    document.querySelector('.fw-title').textContent = `${state.settings.herName}新年快乐！`;
    if (!state.fireworks) {
      state.fireworks = new FW.FireworksController($('fireworksCanvas'));
    }
    state.fireworks.start();
    FW.playCelebrationMelody();
  }

  function closeFireworks() {
    $('fireworksOverlay').classList.add('hidden');
    if (state.fireworks) state.fireworks.stop();
  }

  let hugPushTimer = null;
  async function handleHugPuppy() {
    state.settings.hugCount = (state.settings.hugCount || 520) + 1;
    $('hugCount').textContent = state.settings.hugCount;
    const quotes = getPuppyQuotes();
    state.quoteIndex = (state.quoteIndex + 1) % quotes.length;
    $('puppyQuote').textContent = quotes[state.quoteIndex];
    spawnHearts($('btnHugPuppy'), 7);
    FW.playGentleChime(659.25);
    await DB.saveSettings(state.settings);
    if (CL && CL.isConnected()) {
      clearTimeout(hugPushTimer);
      hugPushTimer = setTimeout(() => {
        CL.pushSettings(state.settings).catch(() => {});
      }, 500);
    }
  }

  PL.AppCore = {
    state,
    $,
    escapeHtml,
    todayISO,
    showToast,
    spawnHearts,
    openModal,
    closeModal,
    switchTab,
    getPuppyQuotes,
    renderBranding,
    renderStats,
    updateTimers,
    openFireworks,
    closeFireworks,
    handleHugPuppy
  };
})(window);

(function (global) {
  'use strict';

  const PL = global.PuppyLove;
  const DB = PL.DB;
  const CL = PL.Cloud;
  const FW = PL.Fireworks;
  const C = PL.AppCore;
  const { state, $, escapeHtml, todayISO, showToast, spawnHearts, openModal, closeModal, switchTab } = C;

  /* ===== 照片与经历 ===== */
  function renderMemoryFilters() {
    const box = $('memoryTagFilters');
    const tags = ['all', ...PL.MEMORY_TAGS];
    box.innerHTML = tags
      .map((t) => {
        const label = t === 'all' ? '全部回忆' : t;
        const active = state.memoryFilter === t ? 'active' : '';
        return `<button class="chip ${active}" type="button" data-tag="${escapeHtml(t)}">${escapeHtml(label)}</button>`;
      })
      .join('');
    box.querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.memoryFilter = btn.dataset.tag;
        renderMemoryFilters();
        renderMemories();
      });
    });

    const select = $('memTag');
    select.innerHTML = PL.MEMORY_TAGS.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
  }

  function renderMemories() {
    const container = $('memoriesContainer');
    const list =
      state.memoryFilter === 'all'
        ? state.memories
        : state.memories.filter((m) => m.tag === state.memoryFilter);

    if (!list.length) {
      container.className = 'memories-timeline';
      container.innerHTML = `<div class="empty-state">🐾 这里还没有回忆哦<br/>点右下角「＋」上传你们的第一张照片吧</div>`;
      return;
    }

    if (state.memoryView === 'grid') {
      container.className = 'memories-grid';
      const flat = [];
      list.forEach((m) => {
        (m.photos || []).forEach((src) => {
          flat.push({ src, title: m.title, date: m.date, id: m.id });
        });
      });
      if (!flat.length) {
        container.className = 'memories-timeline';
        container.innerHTML = `<div class="empty-state">这一分类还没有照片哦，点击「＋」上传吧~</div>`;
        return;
      }
      container.innerHTML = flat
        .map(
          (p) => `
          <div class="grid-photo-card" data-src="${escapeHtml(p.src)}" data-cap="${escapeHtml(p.title)} · ${escapeHtml(p.date)}">
            <img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.title)}" loading="lazy" />
            <div class="grid-photo-cap">${escapeHtml(p.title)}</div>
            <div class="grid-photo-date">${escapeHtml(p.date)}</div>
          </div>`
        )
        .join('');
      container.querySelectorAll('.grid-photo-card').forEach((card) => {
        card.addEventListener('click', () => openLightbox(card.dataset.src, card.dataset.cap));
      });
      return;
    }

    container.className = 'memories-timeline';
    container.innerHTML = list
      .map((m) => {
        const photos = m.photos || [];
        const cls = photos.length === 1 ? 'count-1' : photos.length === 2 ? 'count-2' : 'count-multi';
        const photosHtml = photos.length
          ? `<div class="memory-photos ${cls}">${photos
              .map(
                (src) =>
                  `<img class="memory-photo" src="${escapeHtml(src)}" alt="${escapeHtml(m.title)}" loading="lazy" data-src="${escapeHtml(src)}" data-cap="${escapeHtml(m.title)} · ${escapeHtml(m.date)}" />`
              )
              .join('')}</div>`
          : '';
        const locHtml = m.location ? `<div class="memory-loc">📍 ${escapeHtml(m.location)}</div>` : '';
        return `
          <article class="memory-polaroid">
            ${photosHtml}
            <div class="memory-meta">
              <span class="memory-date">${escapeHtml(m.date)}</span>
              <span class="memory-tag">${escapeHtml(m.tag || '日常')}</span>
            </div>
            <h3 class="memory-title">${escapeHtml(m.title)}</h3>
            ${locHtml}
            <p class="memory-content">${escapeHtml(m.content)}</p>
            <div class="memory-foot">
              <button class="text-btn" type="button" data-edit-mem="${escapeHtml(m.id)}">✏️ 编辑</button>
            </div>
          </article>`;
      })
      .join('');

    container.querySelectorAll('.memory-photo').forEach((img) => {
      img.addEventListener('click', () => openLightbox(img.dataset.src, img.dataset.cap));
    });
    container.querySelectorAll('[data-edit-mem]').forEach((btn) => {
      btn.addEventListener('click', () => openMemoryModal(btn.dataset.editMem));
    });
  }

  function renderPhotoPreviews() {
    const grid = $('memPhotoPreview');
    grid.innerHTML = state.draftPhotos
      .map(
        (src, i) => `
        <div class="preview-item">
          <img src="${escapeHtml(src)}" alt="预览" />
          <button class="preview-remove" type="button" data-rm="${i}" aria-label="移除">✕</button>
        </div>`
      )
      .join('');
    grid.querySelectorAll('.preview-remove').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.draftPhotos.splice(Number(btn.dataset.rm), 1);
        renderPhotoPreviews();
      });
    });
  }

  function openMemoryModal(id) {
    const item = id ? state.memories.find((m) => m.id === id) : null;
    $('modalMemoryTitle').textContent = item ? '✏️ 编辑这段回忆' : '📸 记录新回忆';
    $('memId').value = item ? item.id : '';
    $('memTitle').value = item ? item.title : '';
    $('memDate').value = item ? item.date : todayISO();
    $('memTag').value = item ? item.tag || '日常' : '日常';
    $('memLocation').value = item ? item.location || '' : '';
    $('memContent').value = item ? item.content || '' : '';
    state.draftPhotos = item ? [...(item.photos || [])] : [];
    renderPhotoPreviews();
    $('btnDeleteMemory').classList.toggle('hidden', !item);
    openModal('modalMemory');
  }

  function openLightbox(src, caption) {
    $('lightboxImg').src = src;
    $('lightboxCaption').textContent = caption || '';
    $('lightbox').classList.remove('hidden');
  }

  /* ===== 温馨随笔 ===== */
  function renderMoodPicker() {
    const box = $('essayMoodPicker');
    box.innerHTML = PL.MOOD_OPTIONS.map(
      (m) =>
        `<button class="mood-pill ${state.draftMood === m.key ? 'active' : ''}" type="button" data-mood="${escapeHtml(m.key)}">${m.icon} ${escapeHtml(m.key)}</button>`
    ).join('');
    box.querySelectorAll('.mood-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.draftMood = btn.dataset.mood;
        renderMoodPicker();
      });
    });
  }

  function renderEssays() {
    const container = $('essaysContainer');
    const list =
      state.essayAuthorFilter === 'all'
        ? state.essays
        : state.essays.filter((e) => e.author === state.essayAuthorFilter);

    if (!list.length) {
      container.innerHTML = `<div class="empty-state">✍️ 还没有随笔呢，点右下角「＋」写一句吧</div>`;
      return;
    }

    container.innerHTML = list
      .map((e) => {
        const isHis = e.author !== 'xiaobai';
        const authorName = isHis ? `🐶 ${state.settings.hisName}` : `🤍 ${state.settings.herName}`;
        const moodObj = PL.MOOD_OPTIONS.find((m) => m.key === e.mood);
        const moodText = moodObj ? `${moodObj.icon} ${moodObj.key}` : e.mood || '';
        return `
          <article class="essay-card ${e.pinned ? 'pinned' : ''}">
            <div class="essay-head">
              <span class="essay-author-pill ${isHis ? 'jimao' : 'xiaobai'}">${escapeHtml(authorName)}</span>
              <span class="essay-mood">${e.pinned ? '📌 置顶 · ' : ''}${escapeHtml(moodText)}</span>
            </div>
            ${e.title ? `<h3 class="essay-title">${escapeHtml(e.title)}</h3>` : ''}
            <p class="essay-body">${escapeHtml(e.content)}</p>
            <div class="essay-foot">
              <span>${escapeHtml(e.date)}</span>
              <button class="text-btn" type="button" data-edit-essay="${escapeHtml(e.id)}">✏️ 编辑</button>
            </div>
          </article>`;
      })
      .join('');

    container.querySelectorAll('[data-edit-essay]').forEach((btn) => {
      btn.addEventListener('click', () => openEssayModal(btn.dataset.editEssay));
    });
  }

  function openEssayModal(id) {
    const item = id ? state.essays.find((e) => e.id === id) : null;
    $('modalEssayTitle').textContent = item ? '✏️ 编辑随笔' : '✍️ 写一篇随笔';
    $('essayId').value = item ? item.id : '';
    $('essayTitle').value = item ? item.title || '' : '';
    $('essayDate').value = item ? item.date : todayISO();
    $('essayAuthor').value = item ? item.author || 'jimao' : 'jimao';
    $('essayAuthor').options[0].textContent = `🐶 ${state.settings.hisName}`;
    $('essayAuthor').options[1].textContent = `🤍 ${state.settings.herName}`;
    state.draftMood = item ? item.mood || '跨年' : '跨年';
    renderMoodPicker();
    $('essayContent').value = item ? item.content || '' : '';
    $('essayPinned').checked = Boolean(item && item.pinned);
    $('btnDeleteEssay').classList.toggle('hidden', !item);
    openModal('modalEssay');
  }

  /* ===== 爱与祝福 ===== */
  function renderLetter() {
    const s = state.settings;
    $('letterTitle').textContent = s.loveLetterTitle;
    $('letterBody').textContent = s.loveLetterBody;
    $('letterSign').textContent = s.loveLetterSign;
    $('letterDate').textContent = s.loveLetterDate;
    $('envelopeLabel').textContent = `${s.loveLetterTitle} · 跨年亲启`;
  }

  function drawBlessing() {
    const cards = PL.BLESSING_CARDS;
    let next = Math.floor(Math.random() * cards.length);
    if (cards.length > 1 && next === state.blessingIndex) {
      next = (next + 1) % cards.length;
    }
    state.blessingIndex = next;
    const card = cards[next];
    $('blessingTag').textContent = card.tag;
    $('blessingTitle').textContent = card.title;
    $('blessingText').textContent = card.text
      .replace(/鸡毛/g, state.settings.hisName)
      .replace(/小白/g, state.settings.herName);
    spawnHearts($('btnDrawBlessing'), 6);
    FW.playGentleChime(783.99);
  }

  function renderWishes() {
    const list = $('wishListContainer');
    const doneCount = state.wishes.filter((w) => w.done).length;
    $('wishProgress').textContent = `${doneCount} / ${state.wishes.length}`;

    if (!state.wishes.length) {
      list.innerHTML = `<li class="empty-state">写下第一个 2027 小心愿吧 🌟</li>`;
      return;
    }

    list.innerHTML = state.wishes
      .map(
        (w) => `
        <li class="wish-item ${w.done ? 'done' : ''}">
          <button class="wish-check" type="button" data-toggle-wish="${escapeHtml(w.id)}" aria-label="完成">${w.done ? '✓' : ''}</button>
          <span class="wish-text">${escapeHtml(w.text)}</span>
          <button class="wish-del" type="button" data-del-wish="${escapeHtml(w.id)}" aria-label="删除">✕</button>
        </li>`
      )
      .join('');

    list.querySelectorAll('[data-toggle-wish]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const w = state.wishes.find((item) => item.id === btn.dataset.toggleWish);
        if (!w) return;
        w.done = !w.done;
        if (w.done) {
          spawnHearts(btn, 5);
          showToast('又一起完成了一个心愿 ✨');
        }
        await DB.saveWish(w);
        state.wishes.sort((a, b) => (a.done === b.done ? a.createdAt - b.createdAt : a.done ? 1 : -1));
        renderWishes();
        if (CL && CL.isConnected()) CL.pushWish(w).catch(() => showToast('本地已保存，云端同步稍后重试'));
      });
    });

    list.querySelectorAll('[data-del-wish]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delWish;
        await DB.deleteWish(id);
        state.wishes = state.wishes.filter((w) => w.id !== id);
        renderWishes();
        C.renderStats();
        if (CL && CL.isConnected()) CL.deleteWish(id).catch(() => {});
      });
    });
  }

  function refreshAll() {
    C.renderBranding();
    renderMemoryFilters();
    renderMemories();
    renderEssays();
    renderLetter();
    renderWishes();
    C.updateTimers();
    updateCloudUI();
  }

  function updateCloudUI() {
    const room = CL && CL.getRoom();
    const quickBtn = $('btnCloudQuick');
    const statusText = $('cloudStatusText');
    const connectRow = $('cloudConnectRow');
    const actionsRow = $('cloudConnectedActions');
    if (room) {
      quickBtn.textContent = '🟢';
      quickBtn.title = '云同步已开启（点击查看）';
      statusText.textContent = `已连接双人云同步（当前口令：${room.label}）。你和小白在任意设备修改都会自动实时同步 ✨`;
      connectRow.classList.add('hidden');
      actionsRow.classList.remove('hidden');
    } else {
      quickBtn.textContent = '☁️';
      quickBtn.title = '开启双人云同步';
      statusText.textContent = '未开启。你和小白输入同一个专属口令（至少 4 位），以后照片、随笔、情书、气泡情话和贴贴次数都会自动双向同步！';
      connectRow.classList.remove('hidden');
      actionsRow.classList.add('hidden');
    }
  }

  async function applyCloudPayload(cloudData) {
    if (!cloudData) return;
    if (cloudData.settings) {
      state.settings = { ...PL.DEFAULT_SETTINGS, ...cloudData.settings };
    }
    state.memories = [...(cloudData.memories || [])].sort(
      (a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt
    );
    state.essays = [...(cloudData.essays || [])].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt;
    });
    state.wishes = [...(cloudData.wishes || [])].sort((a, b) =>
      a.done === b.done ? a.createdAt - b.createdAt : a.done ? 1 : -1
    );
    await DB.importAll({
      settings: state.settings,
      memories: state.memories,
      essays: state.essays,
      wishes: state.wishes
    });
    state.lastCloudStamp = cloudData.latestStamp || '';
    refreshAll();
  }

  async function pullFromCloudQuiet(showFeedback) {
    if (!CL || !CL.isConnected() || state.isSyncing) return;
    state.isSyncing = true;
    try {
      const cloudData = await CL.fetchAllFromCloud();
      if (cloudData && (showFeedback || cloudData.latestStamp !== state.lastCloudStamp)) {
        await applyCloudPayload(cloudData);
        if (showFeedback) showToast('已与云端同步到最新 ☁️✨');
      } else if (!cloudData) {
        await CL.pushAll({
          settings: state.settings,
          memories: state.memories,
          essays: state.essays,
          wishes: state.wishes
        });
        if (showFeedback) showToast('已把当前内容同步到云端 ☁️');
      } else if (showFeedback) {
        showToast('已经是最新内容啦 ✨');
      }
    } catch (err) {
      if (showFeedback) showToast(err.message || '同步失败，请检查网络');
    } finally {
      state.isSyncing = false;
    }
  }

  function bindEvents() {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    document.querySelectorAll('[data-goto]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.goto));
    });
    $('btnQuickBlessing').addEventListener('click', () => {
      switchTab('wishes');
      setTimeout(drawBlessing, 180);
    });

    $('btnLaunchFireworks').addEventListener('click', C.openFireworks);
    $('btnCardFireworks').addEventListener('click', C.openFireworks);
    $('btnLetterFireworks').addEventListener('click', C.openFireworks);
    $('btnCloseFireworks').addEventListener('click', C.closeFireworks);
    $('fireworksCanvas').addEventListener('click', (e) => {
      if (state.fireworks) state.fireworks.burst(e.clientX, e.clientY, Math.random() < 0.35);
      FW.playGentleChime(523.25 + Math.random() * 400);
    });

    $('btnHugPuppy').addEventListener('click', C.handleHugPuppy);
    $('btnFab').addEventListener('click', () => {
      if (state.activeTab === 'memories') openMemoryModal(null);
      if (state.activeTab === 'essays') openEssayModal(null);
    });

    $('btnViewTimeline').addEventListener('click', () => {
      state.memoryView = 'timeline';
      $('btnViewTimeline').classList.add('active');
      $('btnViewGrid').classList.remove('active');
      renderMemories();
    });
    $('btnViewGrid').addEventListener('click', () => {
      state.memoryView = 'grid';
      $('btnViewGrid').classList.add('active');
      $('btnViewTimeline').classList.remove('active');
      renderMemories();
    });

    // 关闭弹窗
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.classList.add('hidden');
      });
    });
    $('btnCloseLightbox').addEventListener('click', () => $('lightbox').classList.add('hidden'));
    $('lightbox').addEventListener('click', (e) => {
      if (e.target === $('lightbox')) $('lightbox').classList.add('hidden');
    });

    // 上传多张照片并压缩
    $('memPhotoInput').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      showToast('正在处理照片…');
      for (const file of files) {
        try {
          const dataUrl = await DB.compressImageFile(file, 1024, 0.72);
          state.draftPhotos.push(dataUrl);
        } catch (err) {
          showToast(err.message || '有照片读取失败');
        }
      }
      e.target.value = '';
      renderPhotoPreviews();
      showToast(`已添加 ${files.length} 张照片`);
    });

    // 保存回忆
    $('formMemory').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = $('memId').value || 'mem-' + Date.now();
      const existing = state.memories.find((m) => m.id === id);
      const record = {
        id,
        title: $('memTitle').value.trim(),
        date: $('memDate').value || todayISO(),
        tag: $('memTag').value || '日常',
        location: $('memLocation').value.trim(),
        content: $('memContent').value.trim(),
        photos: [...state.draftPhotos],
        createdAt: existing ? existing.createdAt : Date.now()
      };
      await DB.saveMemory(record);
      const idx = state.memories.findIndex((m) => m.id === id);
      if (idx >= 0) state.memories[idx] = record;
      else state.memories.push(record);
      state.memories.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt);
      closeModal('modalMemory');
      renderMemories();
      C.renderStats();
      showToast('回忆已保存 📸');
      if (CL && CL.isConnected()) CL.pushMemory(record).catch(() => showToast('云端上传失败，已保存在本地'));
    });

    $('btnDeleteMemory').addEventListener('click', async () => {
      const id = $('memId').value;
      if (!id || !confirm('确定删除这段回忆吗？')) return;
      await DB.deleteMemory(id);
      state.memories = state.memories.filter((m) => m.id !== id);
      closeModal('modalMemory');
      renderMemories();
      C.renderStats();
      showToast('已删除');
      if (CL && CL.isConnected()) CL.deleteMemory(id).catch(() => {});
    });

    // 随笔筛选与保存
    $('essayAuthorFilters').querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.essayAuthorFilter = btn.dataset.author;
        $('essayAuthorFilters').querySelectorAll('.chip').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderEssays();
      });
    });

    $('formEssay').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = $('essayId').value || 'essay-' + Date.now();
      const existing = state.essays.find((x) => x.id === id);
      const record = {
        id,
        title: $('essayTitle').value.trim(),
        date: $('essayDate').value || todayISO(),
        author: $('essayAuthor').value,
        mood: state.draftMood,
        content: $('essayContent').value.trim(),
        pinned: $('essayPinned').checked,
        createdAt: existing ? existing.createdAt : Date.now()
      };
      await DB.saveEssay(record);
      const idx = state.essays.findIndex((x) => x.id === id);
      if (idx >= 0) state.essays[idx] = record;
      else state.essays.push(record);
      state.essays.sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return (b.date || '').localeCompare(a.date || '') || b.createdAt - a.createdAt;
      });
      closeModal('modalEssay');
      renderEssays();
      C.renderStats();
      showToast('随笔已收进手账本 ✍️');
      if (CL && CL.isConnected()) CL.pushEssay(record).catch(() => showToast('云端上传失败，已保存在本地'));
    });

    $('btnDeleteEssay').addEventListener('click', async () => {
      const id = $('essayId').value;
      if (!id || !confirm('确定删除这篇随笔吗？')) return;
      await DB.deleteEssay(id);
      state.essays = state.essays.filter((x) => x.id !== id);
      closeModal('modalEssay');
      renderEssays();
      C.renderStats();
      showToast('已删除');
      if (CL && CL.isConnected()) CL.deleteEssay(id).catch(() => {});
    });

    // 情书信封
    $('btnOpenLetter').addEventListener('click', () => {
      $('envelopeSealed').classList.add('hidden');
      $('letterPaper').classList.remove('hidden');
      spawnHearts($('btnOpenLetter'), 9);
      FW.playGentleChime(587.33);
    });
    $('btnFoldLetter').addEventListener('click', () => {
      $('letterPaper').classList.add('hidden');
      $('envelopeSealed').classList.remove('hidden');
    });
    $('btnEditLetter').addEventListener('click', () => {
      $('inputLetterTitle').value = state.settings.loveLetterTitle;
      $('inputLetterBody').value = state.settings.loveLetterBody;
      $('inputLetterSign').value = state.settings.loveLetterSign;
      $('inputLetterDate').value = state.settings.loveLetterDate;
      openModal('modalLetter');
    });
    $('formLetter').addEventListener('submit', async (e) => {
      e.preventDefault();
      state.settings.loveLetterTitle = $('inputLetterTitle').value.trim();
      state.settings.loveLetterBody = $('inputLetterBody').value;
      state.settings.loveLetterSign = $('inputLetterSign').value.trim();
      state.settings.loveLetterDate = $('inputLetterDate').value.trim();
      await DB.saveSettings(state.settings);
      renderLetter();
      closeModal('modalLetter');
      showToast('跨年情书已更新 💌');
      if (CL && CL.isConnected()) CL.pushSettings(state.settings).catch(() => showToast('云端同步失败，已保存在本地'));
    });

    // 祝福签 & 2027清单
    $('btnDrawBlessing').addEventListener('click', drawBlessing);
    $('wishAddForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = $('wishInput').value.trim();
      if (!text) return;
      const w = { id: 'wish-' + Date.now(), text, done: false, createdAt: Date.now() };
      await DB.saveWish(w);
      state.wishes.unshift(w);
      $('wishInput').value = '';
      renderWishes();
      C.renderStats();
      showToast('已加入 2027 清单 🌟');
      if (CL && CL.isConnected()) CL.pushWish(w).catch(() => {});
    });

    // 设置与备份
    const openSettingsWithQuotes = (focusQuotes) => {
      $('setHisName').value = state.settings.hisName;
      $('setHerName').value = state.settings.herName;
      $('setStartDate').value = state.settings.startDate;
      const savedQuotes = Array.isArray(state.settings.puppyQuotes) && state.settings.puppyQuotes.length
        ? state.settings.puppyQuotes
        : PL.PUPPY_QUOTES;
      $('setPuppyQuotes').value = savedQuotes.join('\n');
      openModal('modalSettings');
      if (focusQuotes) {
        setTimeout(() => $('setPuppyQuotes').focus(), 220);
      }
    };
    $('btnOpenSettings').addEventListener('click', () => openSettingsWithQuotes(false));
    $('btnCloudQuick').addEventListener('click', () => openSettingsWithQuotes(false));
    $('puppyQuote').title = '点击修改小狗情话';
    $('puppyQuote').style.cursor = 'pointer';
    $('puppyQuote').addEventListener('click', () => openSettingsWithQuotes(true));
    $('btnCloudConnect').addEventListener('click', async () => {
      const passcode = $('inputCloudPasscode').value.trim();
      if (passcode.length < 4) {
        showToast('口令至少需要 4 位字符哦');
        return;
      }
      showToast('正在连接云端…');
      try {
        const res = await CL.connect(passcode, {
          settings: state.settings,
          memories: state.memories,
          essays: state.essays,
          wishes: state.wishes
        });
        $('inputCloudPasscode').value = '';
        if (res.mode === 'pulled') {
          await applyCloudPayload(res.data);
          showToast('已拉取对方的全部内容 ☁️❤️');
        } else {
          updateCloudUI();
          showToast('已创建专属云空间并上传当前内容 ✨');
        }
      } catch (err) {
        showToast(err.message || '连接失败，请检查网络');
      }
    });
    $('btnCloudSyncNow').addEventListener('click', () => pullFromCloudQuiet(true));
    $('btnCloudDisconnect').addEventListener('click', () => {
      if (!confirm('断开后将不再自动同步（云端和本地已有内容都会保留）。确定断开吗？')) return;
      CL.disconnect();
      state.lastCloudStamp = '';
      updateCloudUI();
      showToast('已断开云同步');
    });
    $('formSettings').addEventListener('submit', async (e) => {
      e.preventDefault();
      state.settings.hisName = $('setHisName').value.trim() || '鸡毛';
      state.settings.herName = $('setHerName').value.trim() || '小白';
      state.settings.startDate = $('setStartDate').value || '2026-04-01';
      const rawQuotes = $('setPuppyQuotes').value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      state.settings.puppyQuotes = rawQuotes;
      state.quoteIndex = 0;
      await DB.saveSettings(state.settings);
      closeModal('modalSettings');
      refreshAll();
      showToast('设置已保存 🐾');
      if (CL && CL.isConnected()) CL.pushSettings(state.settings).catch(() => showToast('云端同步失败，已保存在本地'));
    });
    $('btnExportBackup').addEventListener('click', async () => {
      const payload = await DB.exportAll();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `puppy-love-backup-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('备份文件已导出 💾');
    });
    $('inputImportBackup').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = await DB.importAll(JSON.parse(text));
        state.settings = data.settings;
        state.memories = data.memories;
        state.essays = data.essays;
        state.wishes = data.wishes;
        refreshAll();
        closeModal('modalSettings');
        showToast('备份恢复成功 ✨');
        if (CL && CL.isConnected()) {
          CL.pushAll(data).catch(() => {});
        }
      } catch (err) {
        showToast(err.message || '导入失败，请检查文件');
      }
      e.target.value = '';
    });
  }

  async function boot() {
    const data = await DB.initAndLoad();
    state.settings = data.settings;
    state.memories = data.memories;
    state.essays = data.essays;
    state.wishes = data.wishes;
    bindEvents();
    refreshAll();
    setInterval(C.updateTimers, 1000);

    if (CL && CL.isConnected()) {
      pullFromCloudQuiet(false);
    }
    setInterval(() => {
      if (!document.hidden && CL && CL.isConnected()) pullFromCloudQuiet(false);
    }, 8000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && CL && CL.isConnected()) pullFromCloudQuiet(false);
    });
    global.addEventListener('online', () => {
      if (CL && CL.isConnected()) pullFromCloudQuiet(false);
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
