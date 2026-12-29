'use strict';
(() => {
  const STORE_KEY = 'mewCandyLog.v1';
  const SPRITE = (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/${id}.png`;
  const SPRITE_FALLBACK = (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
  const CANDY_SVG = `<svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true"><path d="M14 22 L2 14 L6 32 L2 50 L14 42 Z" fill="#f3b6d4"/><path d="M50 22 L62 14 L58 32 L62 50 L50 42 Z" fill="#f3b6d4"/><circle cx="32" cy="32" r="19" fill="#e872b0"/><path d="M20 26 Q32 18 44 26" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/></svg>`;

  // スキルLv8: 成功でアメ1個、大成功(ときどき)でアメ4個
  const AMOUNT = { s: 1, g: 4 };

  // ---------- 状態 ----------
  const defaults = () => ({ v: 1, records: [], recent: [], custom: [] });
  let state = load();
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaults();
      return Object.assign(defaults(), JSON.parse(raw));
    } catch (e) { return defaults(); }
  }
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // ---------- アメ一覧 ----------
  const toKata = (s) => s.replace(/[\u3041-\u3096]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));
  const norm = (s) => toKata(String(s).normalize('NFKC').toLowerCase()).replace(/[\s()（）・]/g, '');
  function allCandies() {
    const base = window.CANDIES.map((c) => ({ ...c, key: norm([c.name, ...c.members].join(' ')) }));
    const custom = state.custom.map((c) => ({ id: c.id, dex: 9999, name: c.name, sprite: null, members: [], key: norm(c.name) }));
    return base.concat(custom);
  }
  let CANDY = allCandies();
  let CMAP = new Map(CANDY.map((c) => [c.id, c]));
  function refreshCandies() { CANDY = allCandies(); CMAP = new Map(CANDY.map((c) => [c.id, c])); }
  const candyName = (id) => (CMAP.get(id) || { name: '(削除されたアメ)' }).name;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function iconHtml(id, cls = '') {
    const c = CMAP.get(id);
    if (!c || !c.sprite) return `<span class="noimg ${cls}">${CANDY_SVG}</span>`;
    return `<img class="${cls}" loading="lazy" alt="" src="${SPRITE(c.sprite)}" data-fb="${SPRITE_FALLBACK(c.sprite)}">`;
  }
  // 画像が読めないとき: 別の画像 → それもダメならアメの絵
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (img.dataset.fb) { img.src = img.dataset.fb; img.dataset.fb = ''; return; }
    const span = document.createElement('span');
    span.className = 'noimg'; span.innerHTML = CANDY_SVG;
    img.replaceWith(span);
  }, true);

  // ---------- 日付ユーティリティ ----------
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const startOfWeek = (d) => { const s = startOfDay(d); const wd = (s.getDay() + 6) % 7; s.setDate(s.getDate() - wd); return s; }; // 月曜始まり
  const WD = ['日', '月', '火', '水', '木', '金', '土'];

  // ---------- タブ ----------
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  let currentView = 'record';
  function show(view) {
    currentView = view;
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + view));
    $$('.tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
    window.scrollTo(0, 0);
    render();
  }
  $$('.tabbar button').forEach((b) => b.addEventListener('click', () => show(b.dataset.view)));
  function render() {
    if (currentView === 'record') renderRecord();
    else if (currentView === 'stats') renderStats();
    else if (currentView === 'history') renderHistory();
    else renderSettings();
  }

  // ---------- 記録画面 ----------

  const searchEl = $('#search');
  searchEl.addEventListener('input', () => { $('#searchClear').hidden = !searchEl.value; renderList(); });
  $('#searchClear').addEventListener('click', () => { searchEl.value = ''; $('#searchClear').hidden = true; renderList(); searchEl.focus(); });

  function countsByCandy() {
    const m = new Map();
    for (const r of state.records) m.set(r.cid, (m.get(r.cid) || 0) + 1);
    return m;
  }
  function tileHtml(c, counts) {
    const n = counts.get(c.id);
    const sub = c.members.filter((x) => !x.includes('(')).join('・');
    return `<button class="tile" data-cid="${esc(c.id)}">${n ? `<span class="cnt">×${n}</span>` : ''}${iconHtml(c.id)}<span class="nm">${esc(c.name)}</span>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</button>`;
  }
  function renderRecord() {
    const today = dayKey(Date.now());
    const tr = state.records.filter((r) => dayKey(r.t) === today);
    const total = state.records.reduce((a, r) => a + r.n, 0);
    $('#todaySummary').innerHTML = `<span>今日 <b>${tr.length}</b> 回・<b>+${tr.reduce((a, r) => a + r.n, 0)}</b> 個</span><span>累計 <b>${total.toLocaleString()}</b> 個</span>`;
    renderList();
  }
  function renderList() {
    const counts = countsByCandy();
    const q = norm(searchEl.value.trim()).replace(/ノアメ$|アメ$/, '');
    const recentIdx = new Map(state.recent.map((id, i) => [id, i]));
    const order = (a, b) => {
      const ra = recentIdx.has(a.id) ? recentIdx.get(a.id) : 1e9, rb = recentIdx.has(b.id) ? recentIdx.get(b.id) : 1e9;
      return ra - rb || a.dex - b.dex || a.name.localeCompare(b.name, 'ja');
    };
    let html = '';
    if (q) {
      const hits = CANDY.filter((c) => c.key.includes(q)).sort(order);
      html = hits.length ? `<div class="grid">${hits.map((c) => tileHtml(c, counts)).join('')}</div>` : `<div class="empty">「${esc(searchEl.value)}」に一致するアメはありません</div>`;
    } else {
      const recent = state.recent.map((id) => CMAP.get(id)).filter(Boolean);
      const rest = CANDY.filter((c) => !recentIdx.has(c.id)).sort(order);
      if (recent.length) html += `<div class="sec-title">最近記録したアメ</div><div class="grid">${recent.map((c) => tileHtml(c, counts)).join('')}</div>`;
      html += `<div class="sec-title">すべてのアメ</div><div class="grid">${rest.map((c) => tileHtml(c, counts)).join('')}</div>`;
    }
    $('#candyList').innerHTML = html;
  }
  $('#candyList').addEventListener('click', (e) => {
    const t = e.target.closest('.tile');
    if (t) openPick(t.dataset.cid);
  });

  // アメをタップ → 成功 / 大成功 を選ぶ画面
  const pickDlg = $('#pickDlg');
  let pickCid = null;
  function openPick(cid) {
    pickCid = cid;
    $('#pickIcon').innerHTML = iconHtml(cid);
    $('#pickName').textContent = `${candyName(cid)}のアメ`;
    pickDlg.showModal();
  }
  pickDlg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-kind]');
    if (b) {
      const cid = pickCid;
      pickDlg.close();
      if (b.dataset.kind && cid) addRecord(cid, b.dataset.kind);
    } else if (e.target === pickDlg) pickDlg.close(); // 外側タップで閉じる
  });

  let lastUndo = null;
  function addRecord(cid, kind) {
    const n = AMOUNT[kind];
    const rec = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: Date.now(), cid, kind, n };
    const prevRecent = state.recent.slice();
    state.records.push(rec);
    state.recent = [cid, ...state.recent.filter((x) => x !== cid)];
    save();
    lastUndo = { id: rec.id, prevRecent };
    if (navigator.vibrate) navigator.vibrate(15);
    toast(`${candyName(cid)}のアメ +${n}（${kind === 'g' ? '大成功' : '成功'}）`);
    searchEl.value = ''; $('#searchClear').hidden = true; searchEl.blur();
    renderRecord();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const tile = document.querySelector(`.tile[data-cid="${CSS.escape(cid)}"]`);
    if (tile) tile.classList.add('flash');
  }

  let toastTimer = 0;
  function toast(msg, undo = true) {
    $('#toastMsg').textContent = msg;
    $('#toastUndo').hidden = !undo;
    $('#toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('#toast').hidden = true; lastUndo = null; }, 5000);
  }
  $('#toastUndo').addEventListener('click', () => {
    if (!lastUndo) return;
    state.records = state.records.filter((r) => r.id !== lastUndo.id);
    state.recent = lastUndo.prevRecent;
    save(); lastUndo = null;
    $('#toast').hidden = true;
    render();
  });

  // ---------- 集計画面 ----------
  let period = 'day', page = 0, selIdx = -1, showTable = false;
  let metric = 'count';            // 'count' = 発動回数, 'candy' = アメの個数
  let dotSel = null; // 過去24時間の図で選んだ記録のid
  const vs = (b) => metric === 'candy' ? b.ns : b.cs; // 成功ぶんの値
  const vg = (b) => metric === 'candy' ? b.ng : b.cg; // 大成功ぶんの値
  const unit = () => metric === 'candy' ? '個' : '回';
  $$('#metricSeg button').forEach((b) => b.addEventListener('click', () => {
    metric = b.dataset.m;
    $$('#metricSeg button').forEach((x) => x.classList.toggle('on', x === b));
    renderStats();
  }));

  const WIN = { day: 14, week: 12, month: 12, year: 6 };
  $$('#periodSeg button').forEach((b) => b.addEventListener('click', () => {
    period = b.dataset.p; page = 0; selIdx = -1;
    $$('#periodSeg button').forEach((x) => x.classList.toggle('on', x === b));
    renderStats();
  }));
  $('#chartPrev').addEventListener('click', () => { page++; selIdx = -1; renderStats(); });
  $('#chartNext').addEventListener('click', () => { if (page > 0) { page--; selIdx = -1; renderStats(); } });
  $('#tableToggle').addEventListener('click', () => { showTable = !showTable; renderStats(); });

  function buckets() {
    const n = WIN[period], now = new Date(), out = [];
    for (let i = n - 1; i >= 0; i--) {
      const k = i + page * n;
      let s, e, label, full;
      if (period === 'day') {
        s = startOfDay(now); s.setDate(s.getDate() - k); e = new Date(s); e.setDate(e.getDate() + 1);
        label = s.getDate() === 1 || i === n - 1 ? `${s.getMonth() + 1}/${s.getDate()}` : String(s.getDate());
        full = `${s.getFullYear()}/${s.getMonth() + 1}/${s.getDate()}（${WD[s.getDay()]}）`;
      } else if (period === 'week') {
        s = startOfWeek(now); s.setDate(s.getDate() - 7 * k); e = new Date(s); e.setDate(e.getDate() + 7);
        const l = new Date(e); l.setDate(l.getDate() - 1);
        label = `${s.getMonth() + 1}/${s.getDate()}`;
        full = `${s.getFullYear()}/${s.getMonth() + 1}/${s.getDate()}〜${l.getMonth() + 1}/${l.getDate()}`;
      } else if (period === 'month') {
        s = new Date(now.getFullYear(), now.getMonth() - k, 1); e = new Date(s.getFullYear(), s.getMonth() + 1, 1);
        label = s.getMonth() === 0 || i === n - 1 ? `${String(s.getFullYear()).slice(2)}/${s.getMonth() + 1}` : `${s.getMonth() + 1}月`;
        full = `${s.getFullYear()}年${s.getMonth() + 1}月`;
      } else {
        s = new Date(now.getFullYear() - k, 0, 1); e = new Date(s.getFullYear() + 1, 0, 1);
        label = String(s.getFullYear()); full = `${s.getFullYear()}年`;
      }
      out.push({ s: +s, e: +e, label, full, cs: 0, cg: 0, ns: 0, ng: 0, candy: 0, days: new Set() });
    }
    for (const r of state.records) {
      for (const b of out) if (r.t >= b.s && r.t < b.e) {
        if (r.kind === 'g') { b.cg++; b.ng += r.n; } else { b.cs++; b.ns += r.n; }
        b.candy += r.n; b.days.add(dayKey(r.t)); break;
      }
    }
    return out;
  }

  function niceMax(v) {
    if (v <= 4) return 4;
    const step = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * step >= v) return m * step;
    return 10 * step;
  }
  function chartSvg(bs, sel, every, aria) {
    const W = 340, H = 170, L = 26, R = 6, T = 8, B = 22;
    const pw = W - L - R, ph = H - T - B;
    const max = niceMax(Math.max(1, ...bs.map((b) => vs(b) + vg(b))));
    const y = (v) => T + ph - (v / max) * ph;
    const slot = pw / bs.length, bw = Math.min(26, slot * 0.62);
    let g = '';
    for (let i = 0; i <= 4; i++) {
      const v = (max / 4) * i, yy = y(v);
      g += `<line class="${i === 0 ? 'base' : 'grid-line'}" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/>`;
      if (Number.isInteger(v)) g += `<text x="${L - 5}" y="${yy + 3}" text-anchor="end">${v}</text>`;
    }
    const topRound = (x, y0, w, h, r) => {
      r = Math.min(r, h, w / 2);
      return `M${x},${y0 + h}V${y0 + r}Q${x},${y0} ${x + r},${y0}H${x + w - r}Q${x + w},${y0} ${x + w},${y0 + r}V${y0 + h}Z`;
    };
    bs.forEach((b, i) => {
      const cx = L + slot * i + slot / 2, x = cx - bw / 2, base = y(0);
      if (i === sel) g += `<rect class="sel" x="${L + slot * i}" y="${T}" width="${slot}" height="${ph}" rx="4"/>`;
      const hs = base - y(vs(b)), hg = base - y(vg(b));
      if (vs(b)) g += vg(b) ? `<rect class="bs" x="${x}" y="${base - hs}" width="${bw}" height="${hs}"/>` : `<path class="bs" d="${topRound(x, base - hs, bw, hs, 4)}"/>`;
      if (vg(b)) { const yy = base - hs - (vs(b) ? 2 : 0) - hg; g += `<path class="bg" d="${topRound(x, yy, bw, hg, 4)}"/>`; }
      if (b.label !== '' && (bs.length - 1 - i) % every === 0) g += `<text x="${cx}" y="${H - 7}" text-anchor="middle">${b.label}</text>`;
      g += `<rect class="hit" data-i="${i}" x="${L + slot * i}" y="0" width="${slot}" height="${H}"/>`;
    });
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${aria}">${g}</svg>`;
  }
  $('#chart').addEventListener('click', (e) => {
    const h = e.target.closest('.hit');
    if (!h) return;
    const i = +h.dataset.i;
    selIdx = selIdx === i ? -1 : i;
    renderStats();
  });

  // ---------- 過去24時間の発動タイムライン ----------
  $('#dayline').addEventListener('click', (e) => {
    const h = e.target.closest('[data-id]');
    if (!h) return;
    dotSel = dotSel === h.dataset.id ? null : h.dataset.id;
    renderDayline();
  });
  function renderDayline() {
    const now = Date.now(), from = now - 24 * 3600e3;
    const recs = state.records.filter((r) => r.t > from && r.t <= now).sort((a, b) => a.t - b.t);
    const W = 340, L = 10, R = 14, pw = W - L - R, RAD = 6, ROW = 15;
    const x = (t) => L + ((t - from) / (24 * 3600e3)) * pw;
    // 近い点は上に積む（重なり防止）
    const lastX = [];
    const pts = recs.map((r) => {
      const px = x(r.t);
      let row = 0;
      while (lastX[row] !== undefined && px - lastX[row] < RAD * 2 + 2) row++;
      lastX[row] = px;
      return { r, px, row };
    });
    const rows = Math.max(1, lastX.length);
    const T = 10, baseY = T + rows * ROW, H = baseY + 34;
    let g = `<line class="base" x1="${L}" x2="${W - R}" y1="${baseY}" y2="${baseY}"/>`;
    // 目盛り: 3時間ごとの時刻、日付の変わり目に縦線
    const t0 = new Date(from); t0.setMinutes(0, 0, 0);
    for (let t = +t0 + 3600e3; t <= now; t += 3600e3) {
      const d = new Date(t), h = d.getHours(), xx = x(t);
      if (h === 0) {
        g += `<line class="grid-line" x1="${xx}" x2="${xx}" y1="${T - 6}" y2="${baseY}" stroke-dasharray="3 3"/>`;
        g += `<text x="${xx + 3}" y="${T}" class="day-label">${d.getMonth() + 1}/${d.getDate()}</text>`;
      }
      if (h % 3 === 0) {
        g += `<line class="base" x1="${xx}" x2="${xx}" y1="${baseY}" y2="${baseY + 4}"/>`;
        g += `<text x="${xx}" y="${baseY + 16}" text-anchor="middle">${h}時</text>`;
      }
    }
    g += `<text x="${W - R}" y="${baseY + 30}" text-anchor="end">今</text><text x="${L}" y="${baseY + 30}">24時間前</text>`;
    for (const { r, px, row } of pts) {
      const cy = baseY - ROW / 2 - row * ROW, sel = r.id === dotSel ? ' on' : '';
      g += r.kind === 'g'
        ? `<path class="dot-g${sel}" d="M${px},${cy - RAD - 1}L${px + RAD + 1},${cy}L${px},${cy + RAD + 1}L${px - RAD - 1},${cy}Z"/>`
        : `<circle class="dot-s${sel}" cx="${px}" cy="${cy}" r="${RAD - 1}"/>`;
      g += `<circle class="hit" data-id="${r.id}" cx="${px}" cy="${cy}" r="${ROW}"/>`;
    }
    $('#dayline').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="過去24時間の発動">${g}</svg>`;
    const cs = recs.filter((r) => r.kind !== 'g').length, cg = recs.length - cs;
    const last = state.records.reduce((m, r) => Math.max(m, r.t), 0);
    const ago = last ? Math.floor((now - last) / 60000) : null;
    const agoTxt = ago === null ? '' : ago < 60 ? `${ago}分前` : ago < 1440 ? `${Math.floor(ago / 60)}時間前` : `${Math.floor(ago / 1440)}日前`;
    const sr = state.records.find((r) => r.id === dotSel);
    if (sr) {
      const d = new Date(sr.t);
      $('#daylineTip').innerHTML = `<b>${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}</b>　${esc(candyName(sr.cid))}のアメ・<b>${sr.kind === 'g' ? '大成功' : '成功'}</b>`;
    } else {
      $('#daylineTip').innerHTML = `成功 <b>${cs}</b>・大成功 <b>${cg}</b>（計${recs.length}回）${agoTxt ? `　最後の発動: <b>${agoTxt}</b>` : ''}`;
    }
  }

  function renderStats() {
    const recs = state.records;
    const total = recs.reduce((a, r) => a + r.n, 0);
    const cs = recs.filter((r) => r.kind !== 'g').length, cg = recs.length - cs;
    const ns = recs.filter((r) => r.kind !== 'g').reduce((a, r) => a + r.n, 0), ng = total - ns;
    const days = new Set(recs.map((r) => dayKey(r.t))).size;
    const first = recs.length ? Math.min(...recs.map((r) => r.t)) : null;
    $('#tiles').innerHTML = `
      <div class="stat"><div class="lb">累計アメ</div><div class="val">${total.toLocaleString()}<small>個</small></div><div class="ex">成功 ${ns} ・ 大成功 ${ng}</div></div>
      <div class="stat"><div class="lb">スキル発動</div><div class="val">${recs.length.toLocaleString()}<small>回</small></div><div class="ex">成功 ${cs} ・ 大成功 ${cg}${recs.length ? `（${Math.round((cg / recs.length) * 100)}%）` : ''}</div></div>
      <div class="stat"><div class="lb">ミュウ編成日数</div><div class="val">${days.toLocaleString()}<small>日</small></div><div class="ex">${first ? `${new Date(first).toLocaleDateString('ja-JP')}〜` : '記録がある日を数えます'}</div></div>
      <div class="stat"><div class="lb">1日あたり</div><div class="val">${days ? (recs.length / days).toFixed(1) : '0'}<small>回</small></div><div class="ex">アメ ${days ? (total / days).toFixed(1) : '0'} 個（編成日あたり）</div></div>`;

    const bs = buckets();
    const sum = bs.reduce((a, b) => ({ c: a.c + b.cs + b.cg, n: a.n + b.candy }), { c: 0, n: 0 });
    $('#chartRange').textContent = `${bs[0].full.replace(/〜.*/, '')} 〜 ${bs[bs.length - 1].full.replace(/^.*〜/, '')}：${sum.c}回・+${sum.n}個`;
    $('#chartNext').disabled = page === 0;
    $('#chartPrev').disabled = first === null || bs[0].s <= first;
    $('#chart').innerHTML = chartSvg(bs, selIdx, bs.length > 12 ? 2 : 1, metric === 'candy' ? 'アメの個数のグラフ' : '発動回数のグラフ');
    renderDayline();
    const sb = bs[selIdx];
    $('#chartTip').innerHTML = sb
      ? (metric === 'candy'
        ? `<b>${sb.full}</b>　アメ <b>+${sb.candy}</b>（成功 +${sb.ns}・大成功 +${sb.ng}${period !== 'day' ? `・${sb.days.size}日` : ''}）`
        : `<b>${sb.full}</b>　成功 <b>${sb.cs}</b>・大成功 <b>${sb.cg}</b>（アメ +${sb.candy}${period !== 'day' ? `・${sb.days.size}日` : ''}）`)
      : 'バーをタップすると詳細を表示';
    $('#tableToggle').textContent = showTable ? '表を閉じる' : '表で見る';
    $('#chartTable').hidden = !showTable;
    if (showTable) {
      $('#chartTable').innerHTML = `<table><thead><tr><th>期間</th><th>成功</th><th>大成功</th><th>回数</th><th>アメ</th>${period !== 'day' ? '<th>日数</th>' : ''}</tr></thead><tbody>${
        bs.slice().reverse().map((b) => `<tr><td>${b.full}</td><td>${b.cs}</td><td>${b.cg}</td><td>${b.cs + b.cg}</td><td>${b.candy}</td>${period !== 'day' ? `<td>${b.days.size}</td>` : ''}</tr>`).join('')}</tbody></table>`;
    }

    const by = new Map();
    for (const r of recs) {
      const o = by.get(r.cid) || { n: 0, s: 0, g: 0 };
      o.n += r.n; if (r.kind === 'g') o.g++; else o.s++;
      by.set(r.cid, o);
    }
    const rows = [...by.entries()].sort((a, b) => b[1].n - a[1].n);
    const top = rows.length ? rows[0][1].n : 1;
    $('#byCandy').innerHTML = rows.length
      ? rows.map(([cid, o]) => `<div class="bc-row">${iconHtml(cid)}<div class="nm">${esc(candyName(cid))}<div class="bar" style="width:${Math.max(4, (o.n / top) * 100)}%"></div></div><div class="v">+${o.n}<small>成功${o.s}・大成功${o.g}</small></div></div>`).join('')
      : '<div class="empty">まだ記録がありません</div>';
  }

  // ---------- 履歴画面 ----------
  function renderHistory() {
    const recs = state.records.slice().sort((a, b) => b.t - a.t);
    if (!recs.length) { $('#history').innerHTML = '<div class="empty">まだ記録がありません<br>「記録」タブからアメをタップしてください</div>'; return; }
    const groups = new Map();
    for (const r of recs) { const k = dayKey(r.t); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
    let html = '<p class="hint">記録をタップすると日時の修正・削除ができます</p>';
    for (const [k, list] of groups) {
      const d = new Date(list[0].t);
      html += `<div class="day-h"><span>${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}（${WD[d.getDay()]}）</span><span>${list.length}回・+${list.reduce((a, r) => a + r.n, 0)}個</span></div><div class="day-box">`;
      for (const r of list) {
        const t = new Date(r.t);
        html += `<button class="rec" data-id="${r.id}"><span class="tm">${pad(t.getHours())}:${pad(t.getMinutes())}</span>${iconHtml(r.cid)}<span class="nm">${esc(candyName(r.cid))}</span><span class="badge ${r.kind === 'g' ? 'g' : 's'}">${r.kind === 'g' ? '大成功' : '成功'}</span><span class="n">+${r.n}</span></button>`;
      }
      html += '</div>';
    }
    $('#history').innerHTML = html;
  }
  let editing = null;
  $('#history').addEventListener('click', (e) => {
    const b = e.target.closest('.rec');
    if (!b) return;
    editing = state.records.find((r) => r.id === b.dataset.id);
    if (!editing) return;
    const t = new Date(editing.t);
    $('#editTitle').textContent = `${candyName(editing.cid)}のアメ`;
    $('#editTime').value = `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}T${pad(t.getHours())}:${pad(t.getMinutes())}`;
    $$('input[name=editKind]').forEach((x) => { x.checked = x.value === (editing.kind === 'g' ? 'g' : 's'); });
    $('#editDlg').showModal();
  });
  $('#editDlg').addEventListener('close', () => {
    const v = $('#editDlg').returnValue;
    if (!editing) return;
    if (v === 'delete') {
      if (confirm('この記録を削除しますか？')) state.records = state.records.filter((r) => r !== editing);
    } else if (v === 'save') {
      const t = new Date($('#editTime').value);
      if (!isNaN(t)) editing.t = +t;
      editing.kind = ($$('input[name=editKind]').find((x) => x.checked) || {}).value || editing.kind;
      editing.n = AMOUNT[editing.kind];
    }
    save(); editing = null; render();
  });

  // ---------- 設定画面 ----------
  function renderSettings() {
    $('#customList').innerHTML = state.custom.map((c) => `<div class="custom-item"><span>${esc(c.name)}</span><button data-id="${esc(c.id)}">削除</button></div>`).join('');
    $('#storageInfo').textContent = `記録 ${state.records.length} 件`;
    if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then((p) => {
      $('#storageInfo').textContent = `記録 ${state.records.length} 件` + (p ? '・保存領域は保護されています' : '');
    }).catch(() => {});
  }

  $('#customAdd').addEventListener('click', () => {
    const name = $('#customName').value.trim().replace(/のアメ$/, '');
    if (!name) return;
    state.custom.push({ id: 'c' + Date.now().toString(36), name });
    save(); refreshCandies(); $('#customName').value = ''; renderSettings();
    toast(`「${name}」を追加しました`, false);
  });
  $('#customList').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-id]');
    if (!b) return;
    const used = state.records.some((r) => r.cid === b.dataset.id);
    if (!confirm(used ? 'このアメには記録があります。一覧から削除しますか？（記録は残ります）' : 'このアメを削除しますか？')) return;
    state.custom = state.custom.filter((c) => c.id !== b.dataset.id);
    state.recent = state.recent.filter((x) => x !== b.dataset.id);
    save(); refreshCandies(); renderSettings();
  });

  $('#exportBtn').addEventListener('click', async () => {
    const d = new Date();
    const name = `mew-candy-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.json`;
    const blob = new Blob([JSON.stringify({ app: 'mew-candy-log', exportedAt: d.toISOString(), data: state }, null, 1)], { type: 'application/json' });
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  $('#importFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      const d = j.data || j;
      if (!Array.isArray(d.records)) throw new Error('形式が違います');
      if (!confirm(`${d.records.length} 件の記録を読み込みます。今のデータは置き換えられます。よろしいですか？`)) return;
      state = Object.assign(defaults(), d);
      save(); refreshCandies(); render();
      toast('読み込みました', false);
    } catch (err) { alert('読み込めませんでした: ' + err.message); }
  });
  $('#wipeBtn').addEventListener('click', () => {
    if (!confirm('すべての記録を削除します。元に戻せません。よろしいですか？')) return;
    if (!confirm('本当に削除しますか？（バックアップを書き出しておくことをおすすめします）')) return;
    state = defaults(); save(); refreshCandies(); render();
  });

  // ---------- 起動 ----------
  window.addEventListener('pageshow', render);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  const initial = location.hash.slice(1);
  if (['stats', 'history', 'settings'].includes(initial)) show(initial); else render();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
