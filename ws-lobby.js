/*! ws-lobby.js — v461 · wizard-survivor.html 에서 원본 순서 그대로 분리한 클래식 스크립트 (전역 스코프 공유 · 동작 무변경)
 *    소스 구간: wizard-survivor.html v460 원본 7717–11296행
 *    내용: 계정·로비: 통합 우편함·2027 신년 선물·닉네임 PIN 소유권·로그아웃/계정 전환 초기화·장비 뽑기/합성·자녀 츄르 상태/접촉 피해·런 종료 텔레메트리·카지노 픽셀 아이콘/사운드·하단 스펙바·이어하기·첫 로그인 게이트·게임 시작 전 스펙·자녀 츄르 선택·모드 선택 모달·파이브 다이스 로비 연결·시작/재시도/일시정지/종료 버튼 바인딩
 */
  // ============================================================
  // v448: 📬 통합 우편함 (수동 받기 / 모두 받기)
  // - 운영자 선물(/mail/{key}) · 일일 출석 3주사위 · 주간 랭킹 보상 · 공유 보상 → 전부 우편함으로 발송
  // - /mail 항목은 절대 자동 삭제/자동 지급하지 않는다. '받기'/'모두 받기' 클릭 시에만
  //   DELETE HTTP 200 확인 후 보상 지급 → saveMetaLocal() → pushMetaToCloud()
  // - PIN 계정: Firebase /mail/{safeNickKey(nick)}/{mailId}.json · 게스트: meta.localInbox
  // - 하위 호환: 기존 운영자 선물 {skinTickets: 19, msg: "..."} / {gold: 50000000, msg: "..."} 그대로 표시
  // ============================================================
  const FB_MAIL_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/mail";
  const MAIL_ICON_RULES = [
    { re: /일일|출석/, ico: "🎲" },
    { re: /주간|랭킹/, ico: "🏆" },
    { re: /공유/, ico: "📤" },
    { re: /운영자|선물/, ico: "🎁" },
  ];
  const MAIL_TITLE_EN = { "일일 출석 보상": "Daily Check-in Reward", "주간 랭킹 보상": "Weekly Ranking Reward", "공유 보상": "Share Reward", "운영자 선물": "Admin Gift" };
  let _mailCache = { owner: "", items: [], fetched: false };
  let _mailChecking = false;
  let _mailPostInFlight = 0;
  let _mailPrevCount = null;
  let _mailClaiming = false;
  let _mailSeq = 0;
  let _mailRetryTimer = 0;
  let _mailSuppressToastUntil = 0;
  const _mailSending = new Map();

  function mailDiceCompact(obj) {
    const out = {};
    if (obj && typeof obj === "object") {
      ["2", "3", "4", "5"].forEach(k => {
        const v = (obj[k] != null) ? obj[k] : obj[Number(k)];
        const n = Math.max(0, Math.min(9999, Math.floor(Number(v) || 0)));
        if (n > 0) out[k] = n;
      });
      // v531: 🐟 물고기 주사위(fish) — 구버전 "1" 우편도 수령 시 fish로 적립(손실 0)
      const legacy1 = (obj["1"] != null) ? obj["1"] : obj[1];
      const fish = Math.max(0, Math.min(9999, Math.floor((Number(obj.fish) || 0) + (Number(legacy1) || 0))));
      if (fish > 0) out.fish = fish;
      // v557: 🍽️ 오늘 뭐 먹지? 주사위(food)
      const food = Math.max(0, Math.min(9999, Math.floor(Number(obj.food) || 0)));
      if (food > 0) out.food = food;
      // v571: 🐾 고양이 주사위(cat)
      const cat = Math.max(0, Math.min(9999, Math.floor(Number(obj.cat) || 0)));
      if (cat > 0) out.cat = cat;
    }
    return out;
  }
  function mailNormEntry(raw, id) {
    if (!raw || typeof raw !== "object") return null;
    const gold = Math.max(0, Math.floor(Number(raw.gold) || 0));
    const skinTickets = Math.max(0, Math.floor(Number(raw.skinTickets) || 0));
    const diceTickets = mailDiceCompact(raw.diceTickets);
    const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 60) : "";
    const msg = typeof raw.msg === "string" ? raw.msg.trim().slice(0, 200) : "";
    const ts = Math.max(0, Math.floor(Number(raw.ts) || 0));
    const hasDice = Object.keys(diceTickets).length > 0;
    if (gold <= 0 && skinTickets <= 0 && !hasDice && !msg && !title) return null;
    return { id: String(id || ""), title, msg, gold, skinTickets, diceTickets, ts };
  }
  function normLocalInbox(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const raw of arr) {
      if (!raw || typeof raw !== "object") continue;
      const id = raw.id ? String(raw.id) : ("l" + out.length + "_" + Math.floor(Number(raw.ts) || 0));
      const e = mailNormEntry(raw, id);
      if (e && !out.some(x => x.id === e.id)) out.push(e);
    }
    return out.slice(0, 100);
  }
  function mailNickRaw() {
    return (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
  }
  function isCloudMailbox() {
    const nick = mailNickRaw();
    if (!nick || nick === "익명") return false;
    const pin = (typeof getPlayerPin === "function") ? getPlayerPin() : "";
    return pin.length === 4;
  }
  function mailOwnerKey() {
    if (!isCloudMailbox()) return "local";
    const nick = mailNickRaw();
    return nick ? safeNickKey(nick) : "local";
  }
  function mailSortDesc(a, b) {
    const d = (Number(b && b.ts) || 0) - (Number(a && a.ts) || 0);
    if (d !== 0) return d;
    const ai = String(a && a.id), bi = String(b && b.id);
    return ai < bi ? 1 : ai > bi ? -1 : 0;
  }
  function getMailList() {
    const owner = mailOwnerKey();
    const local = Array.isArray(meta.localInbox) ? meta.localInbox : [];
    const localOut = local.map(x => Object.assign({}, x, { _src: "local" }));
    if (owner === "local") return localOut.sort(mailSortDesc);
    const cloud = (_mailCache.owner === owner) ? _mailCache.items.map(x => Object.assign({}, x, { _src: "cloud" })) : [];
    const seen = new Set(cloud.map(x => String(x.id)));
    return cloud.concat(localOut.filter(x => !seen.has(String(x.id)))).sort(mailSortDesc);
  }
  function mailSeqId() { return String(++_mailSeq).padStart(4, "0"); }
  function isMailboxModalOpen() {
    const m = document.getElementById("mailboxModal");
    return !!(m && m.classList.contains("open"));
  }
  function mailBadgeText(n) { return n > 9 ? "9+" : String(n); }
  function updateMailboxBadge() {
    const list = getMailList();
    const n = list.length;
    const badge = document.getElementById("mailboxBadge");
    if (badge) { badge.textContent = n > 0 ? mailBadgeText(n) : ""; badge.style.display = n > 0 ? "flex" : "none"; }
    const btn = document.getElementById("mailboxBtn");
    if (btn) {
      btn.classList.toggle("has-mail", n > 0);
      const label = n > 0 ? T(`우편함 — 안 받은 우편 ${n}개`, `Mailbox — ${n} unclaimed`) : T("우편함", "Mailbox");
      btn.setAttribute("aria-label", label); btn.title = label;
    }
    const cnt = document.getElementById("mailboxCount");
    if (cnt) cnt.textContent = String(n);
    const allBtn = document.getElementById("mailboxClaimAllBtn");
    if (allBtn) { allBtn.disabled = n <= 0 || _mailClaiming; allBtn.classList.toggle("mail-btn-off", n <= 0 || _mailClaiming); }
    return n;
  }
  function mailIconForTitle(raw) {
    const t = String(raw || "").trim();
    if (!t) return "🎁";
    const cp = t.codePointAt(0);
    if (cp >= 0x1F000 || (cp >= 0x2600 && cp <= 0x27BF)) return String.fromCodePoint(cp);
    for (const r of MAIL_ICON_RULES) if (r.re.test(t)) return r.ico;
    return "🎁";
  }
  function mailTitleDisplay(m) {
    const raw = String((m && m.title) || "").trim();
    if (!raw) return { icon: "🎁", text: T("운영자 선물", "Admin Gift") };
    let icon = "🎁", text = raw;
    const cp = raw.codePointAt(0);
    if (cp >= 0x1F000 || (cp >= 0x2600 && cp <= 0x27BF)) {
      icon = String.fromCodePoint(cp);
      text = raw.slice(icon.length).trim() || T("운영자 선물", "Admin Gift");
    } else {
      icon = mailIconForTitle(raw);
      if (LANG === "en") text = MAIL_TITLE_EN[text] || text;
    }
    return { icon, text };
  }
  function mailMsgDisplay(msg) {
    const m = String(msg || "").trim();
    if (!m || LANG !== "en") return m;
    if (m === "오늘 첫접속 3개주사위 1개 지급!") return "First visit today: 1× 3-Dice!";
    const wk = m.match(/^지난 주 (.+) 랭킹 (\d+)위$/);
    if (wk) {
      const b = wk[1] === "일반" ? "Normal" : wk[1] === "랭크" ? "Ranked" : wk[1] === "집사" ? "Butler" : wk[1];
      return `Last week ${b} ranking #${wk[2]}`;
    }
    const sh = m.match(/^오늘의 공유 보상 \((\d+)\/3\)$/);
    if (sh) return `Today's share reward (${sh[1]}/3)`;
    return m;
  }
  function mailChipsHtml(m) {
    const chips = [];
    if (m.gold > 0) chips.push(`<span class="mail-chip mail-chip-gold">+${Math.floor(m.gold).toLocaleString()}G</span>`);
    if (m.skinTickets > 0) chips.push(`<span class="mail-chip mail-chip-ticket">${T("스킨권", "Skin Ticket")} +${m.skinTickets}${T("장", "")}</span>`);
    ["2", "3", "4", "5"].forEach(k => {
      const q = (m.diceTickets && m.diceTickets[k]) || 0;
      if (q > 0) chips.push(`<span class="mail-chip mail-chip-dice">${T(`${k}주사위`, `${k}-Dice`)} ×${q}</span>`);
    });
    const fq = (m.diceTickets && m.diceTickets.fish) || 0; // v531: 🐟 물고기 주사위
    if (fq > 0) chips.push(`<span class="mail-chip mail-chip-dice">${T("물고기 주사위", "Fish Dice")} ×${fq}</span>`);
    const foodq = (m.diceTickets && m.diceTickets.food) || 0; // v557: 🍽️ 오늘 뭐 먹지? 주사위
    if (foodq > 0) chips.push(`<span class="mail-chip mail-chip-dice">${T("오늘 뭐 먹지? 주사위", "Food Dice")} ×${foodq}</span>`);
    const catq = (m.diceTickets && m.diceTickets.cat) || 0; // v571: 🐾 고양이 주사위
    if (catq > 0) chips.push(`<span class="mail-chip mail-chip-dice">${T("고양이 주사위", "Cat Dice")} ×${catq}</span>`);
    return chips.join("");
  }
  function mailTsShort(ts) {
    const t = Number(ts) || 0;
    if (t <= 0) return "";
    const d = new Date(t + 9 * 3600 * 1000);
    if (isNaN(d.getTime())) return "";
    const p2 = n => String(n).padStart(2, "0");
    return `${p2(d.getUTCMonth() + 1)}.${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
  }
  function renderMailboxModal() {
    const listEl = document.getElementById("mailboxList");
    if (!listEl) return;
    const list = getMailList();
    const cnt = document.getElementById("mailboxCount");
    if (cnt) cnt.textContent = String(list.length);
    if (!list.length) {
      listEl.innerHTML = `<div class="mail-empty">${T("받은 우편이 없어요", "No mail yet")}</div>`;
    } else {
      listEl.innerHTML = list.map(m => {
        const td = mailTitleDisplay(m);
        const msg = mailMsgDisplay(m.msg);
        const chips = mailChipsHtml(m);
        const ts = mailTsShort(m.ts);
        return `<div class="mail-item" data-mail-id="${escHtml(m.id)}" data-mail-src="${escHtml(m._src)}">`
          + `<div class="mail-item-ico" aria-hidden="true">${td.icon}</div>`
          + `<div class="mail-item-body">`
          + `<div class="mail-item-title">${escHtml(td.text)}</div>`
          + (msg ? `<div class="mail-item-msg">${escHtml(msg)}</div>` : "")
          + (chips ? `<div class="mail-chips">${chips}</div>` : "")
          + `<div class="mail-item-foot"><span class="mail-item-ts">${escHtml(ts)}</span>`
          + `<button type="button" class="mail-claim-btn" data-mail-claim="${escHtml(m.id)}"${_mailClaiming ? " disabled" : ""}>${T("받기", "Claim")}</button></div>`
          + `</div></div>`;
      }).join("");
    }
    updateMailboxBadge();
  }
  function openMailboxModal() {
    const modal = document.getElementById("mailboxModal");
    if (modal) modal.classList.add("open");
    renderMailboxModal();
    if (isCloudMailbox()) checkAdminMail();
  }
  function closeMailboxModal() {
    const modal = document.getElementById("mailboxModal");
    if (modal) modal.classList.remove("open");
  }
  function mailboxEnqueue(raw) {
    const item = mailNormEntry(raw, "");
    if (!item) return Promise.resolve(null);
    const payload = { title: item.title, msg: item.msg, gold: item.gold, skinTickets: item.skinTickets, diceTickets: item.diceTickets, ts: item.ts || Date.now() };
    const owner = mailOwnerKey();
    const epoch = _accountEpoch; // v450: 계정 전환(로그아웃) 전에 시작된 우편 전송의 실패 폴백이 새 계정 localInbox를 오염시키지 않게
    _mailSuppressToastUntil = Date.now() + 2500;
    if (owner === "local") {
      if (!Array.isArray(meta.localInbox)) meta.localInbox = [];
      const id = "l" + Date.now() + "_" + mailSeqId();
      meta.localInbox.push(Object.assign({ id }, payload));
      saveMetaLocal();
      updateMailboxBadge();
      if (isMailboxModalOpen()) renderMailboxModal();
      return Promise.resolve(id);
    }
    if (_mailCache.owner !== owner) _mailCache = { owner, items: [], fetched: false };
    const tempId = "_sending_" + Date.now() + "_" + mailSeqId();
    _mailCache.items.unshift(Object.assign({ id: tempId }, payload));
    if (_mailPrevCount !== null) _mailPrevCount = _mailCache.items.length;
    updateMailboxBadge();
    if (isMailboxModalOpen()) renderMailboxModal();
    _mailPostInFlight++;
    const p = fetch(`${FB_MAIL_BASE}/${owner}.json`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      .then(res => { if (!res.ok) throw new Error("POST " + res.status); return res.json().catch(() => ({})); })
      .then(data => {
        const realId = (data && data.name) ? String(data.name).replace(/^\/+/, "") : null;
        if (_mailCache.owner === owner) {
          const it = _mailCache.items.find(x => x.id === tempId);
          if (it) { it.id = realId || tempId; it._saved = true; }
          else if (realId && !_mailCache.items.some(x => x.id === realId)) _mailCache.items.push(Object.assign({ id: realId, _saved: true }, payload));
        }
        return realId || tempId;
      })
      .catch(() => {
        if (epoch !== _accountEpoch) return null; // v450: 계정 전환 후 도착한 이전 계정 우편의 실패 폴백은 버린다
        // 네트워크 실패 시 보상 유실 방지 — 로컬 우편함으로 보존
        if (_mailCache.owner === owner) _mailCache.items = _mailCache.items.filter(x => x.id !== tempId);
        if (!Array.isArray(meta.localInbox)) meta.localInbox = [];
        const lid = "l" + Date.now() + "_" + mailSeqId();
        meta.localInbox.push(Object.assign({ id: lid }, payload));
        try { saveMetaLocal(); } catch (e) {}
        return lid;
      })
      .finally(() => {
        _mailPostInFlight = Math.max(0, _mailPostInFlight - 1);
        _mailSending.delete(tempId);
        updateMailboxBadge();
        if (isMailboxModalOpen()) renderMailboxModal();
      });
    _mailSending.set(tempId, p);
    return p;
  }
  function mailSumEmpty() { return { gold: 0, skinTickets: 0, dice: {} }; }
  function mailAddRewards(sum, m) {
    sum.gold += Math.max(0, Math.floor(Number(m.gold) || 0));
    sum.skinTickets += Math.max(0, Math.floor(Number(m.skinTickets) || 0));
    const d = mailDiceCompact(m.diceTickets);
    Object.keys(d).forEach(k => { sum.dice[k] = (sum.dice[k] || 0) + d[k]; });
  }
  function mailFmtSummary(sum) {
    const parts = [];
    if (sum.gold > 0) parts.push(`+${Math.floor(sum.gold).toLocaleString()}G`);
    if (sum.skinTickets > 0) parts.push(T(`스킨권 +${sum.skinTickets}장`, `Skin Tickets +${sum.skinTickets}`));
    ["2", "3", "4", "5"].forEach(k => {
      const q = (sum.dice && sum.dice[k]) || 0;
      if (q > 0) parts.push(T(`${k}주사위 +${q}개`, `${k}-Dice +${q}`));
    });
    const fq = (sum.dice && sum.dice.fish) || 0; // v531: 🐟 물고기 주사위
    if (fq > 0) parts.push(T(`물고기 주사위 +${fq}개`, `Fish Dice +${fq}`));
    const foodq = (sum.dice && sum.dice.food) || 0; // v557: 🍽️ 오늘 뭐 먹지? 주사위
    if (foodq > 0) parts.push(T(`오늘 뭐 먹지? 주사위 +${foodq}개`, `Food Dice +${foodq}`));
    const catq = (sum.dice && sum.dice.cat) || 0; // v571: 🐾 고양이 주사위
    if (catq > 0) parts.push(T(`고양이 주사위 +${catq}개`, `Cat Dice +${catq}`));
    return parts.join(" · ");
  }
  function mailCreditRewards(sum) {
    if (!sum) return false;
    const hasDice = Object.keys(sum.dice || {}).some(k => (sum.dice[k] || 0) > 0);
    if (sum.gold <= 0 && sum.skinTickets <= 0 && !hasDice) return false;
    if (sum.gold > 0) meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0)) + sum.gold;
    if (sum.skinTickets > 0) meta.skinTickets = Math.max(0, Math.floor(Number(meta.skinTickets) || 0)) + sum.skinTickets;
    if (hasDice) {
      meta.diceTickets = normDiceTickets(meta.diceTickets);
      Object.keys(sum.dice).forEach(k => { if (sum.dice[k] > 0) meta.diceTickets[k] = Math.min(9999, meta.diceTickets[k] + sum.dice[k]); });
    }
    saveMetaLocal();
    if (typeof pushMetaToCloud === "function") { try { pushMetaToCloud(); } catch (e) {} }
    try { syncMetaUI(); } catch (e) {}
    try { updateDiceFreeBadge(); } catch (e) {}
    try { updateDiceSelectUI(); } catch (e) {}
    return true;
  }
  function _mailFailToast() {
    if (typeof showToast === "function") showToast(T("⚠️ 우편 수령에 실패했어요. 다시 시도해 주세요.", "⚠️ Could not claim mail. Please try again."));
  }
  async function mailClaimOne(id) {
    if (_mailClaiming) return false;
    const owner = mailOwnerKey();
    let cid = String(id || "");
    let m = getMailList().find(x => String(x.id) === cid);
    if (!m) return false;
    _mailClaiming = true;
    updateMailboxBadge(); if (isMailboxModalOpen()) renderMailboxModal();
    try {
      if (m._src === "cloud") {
        if (cid.startsWith("_sending_")) {
          const p = _mailSending.get(cid);
          if (p) { const real = await p; if (real && !String(real).startsWith("_sending_")) cid = String(real); }
          const again = getMailList().find(x => String(x.id) === cid);
          if (!again || cid.startsWith("_sending_")) { _mailFailToast(); return false; }
          m = again;
        }
        const res = await fetch(`${FB_MAIL_BASE}/${owner}/${encodeURIComponent(cid)}.json`, { method: "DELETE", cache: "no-store" });
        if (!res.ok) { _mailFailToast(); return false; }
        if (_mailCache.owner === owner) _mailCache.items = _mailCache.items.filter(x => String(x.id) !== cid);
      } else {
        if (Array.isArray(meta.localInbox)) meta.localInbox = meta.localInbox.filter(x => String(x.id) !== cid);
      }
      const sum = mailSumEmpty();
      mailAddRewards(sum, m);
      mailCreditRewards(sum);
      const txt = mailFmtSummary(sum);
      if (typeof showToast === "function") showToast(txt ? T(`✅ 받기 완료! ${txt}`, `✅ Claimed! ${txt}`) : T("✅ 우편을 받았어요!", "✅ Mail claimed!"));
      return true;
    } catch (e) {
      _mailFailToast();
      return false;
    } finally {
      _mailClaiming = false;
      updateMailboxBadge();
      if (isMailboxModalOpen()) renderMailboxModal();
    }
  }
  async function mailClaimAll() {
    if (_mailClaiming) return false;
    const owner = mailOwnerKey();
    const items = getMailList();
    if (!items.length) { updateMailboxBadge(); return false; }
    _mailClaiming = true;
    updateMailboxBadge(); if (isMailboxModalOpen()) renderMailboxModal();
    const sum = mailSumEmpty();
    let claimed = 0;
    try {
      for (const raw of items) {
        let m = raw;
        let cid = String(m.id);
        if (m._src === "cloud") {
          if (cid.startsWith("_sending_")) {
            const p = _mailSending.get(cid);
            if (p) { const real = await p; if (real && !String(real).startsWith("_sending_")) { cid = String(real); m = Object.assign({}, m, { id: cid }); } }
            if (cid.startsWith("_sending_")) continue; // 아직 저장 중 — 다음에
          }
          try {
            const res = await fetch(`${FB_MAIL_BASE}/${owner}/${encodeURIComponent(cid)}.json`, { method: "DELETE", cache: "no-store" });
            if (!res.ok) continue;
          } catch (e) { continue; }
          if (_mailCache.owner === owner) _mailCache.items = _mailCache.items.filter(x => String(x.id) !== cid);
        } else {
          if (Array.isArray(meta.localInbox)) meta.localInbox = meta.localInbox.filter(x => String(x.id) !== cid);
        }
        mailAddRewards(sum, m);
        claimed++;
      }
      if (claimed > 0) {
        mailCreditRewards(sum);
        const txt = mailFmtSummary(sum);
        if (typeof showToast === "function") showToast(txt ? T(`✅ 모두 수령 완료! ${txt}`, `✅ All claimed! ${txt}`) : T("✅ 모두 수령 완료!", "✅ All claimed!"));
      } else {
        _mailFailToast();
      }
      return claimed > 0;
    } finally {
      _mailClaiming = false;
      updateMailboxBadge();
      if (isMailboxModalOpen()) renderMailboxModal();
    }
  }
  async function checkAdminMail() {
    const owner = mailOwnerKey();
    if (owner === "local") { updateMailboxBadge(); return; }
    if (_mailClaiming || _mailPostInFlight > 0) {
      if (!_mailRetryTimer) _mailRetryTimer = setTimeout(() => { _mailRetryTimer = 0; checkAdminMail(); }, 1200);
      return;
    }
    if (_mailRetryTimer) { clearTimeout(_mailRetryTimer); _mailRetryTimer = 0; }
    if (_mailChecking) return;
    _mailChecking = true;
    try {
      const res = await fetch(`${FB_MAIL_BASE}/${owner}.json`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const items = [];
      if (data && typeof data === "object") {
        for (const [id, entry] of Object.entries(data)) {
          const m = mailNormEntry(entry, id);
          if (m) items.push(m);
        }
      }
      const sameOwner = _mailCache.owner === owner;
      const sending = sameOwner ? _mailCache.items.filter(x => String(x.id).startsWith("_sending_")) : [];
      items.sort(mailSortDesc);
      _mailCache = { owner, items: items.concat(sending).sort(mailSortDesc), fetched: true };
      const prev = sameOwner ? _mailPrevCount : null;
      _mailPrevCount = _mailCache.items.length;
      updateMailboxBadge();
      if (isMailboxModalOpen()) renderMailboxModal();
      if (prev !== null && _mailCache.items.length > prev && Date.now() > _mailSuppressToastUntil) {
        if (typeof showToast === "function") showToast(T("📬 우편함에 새 우편이 도착했어요!", "📬 New mail has arrived!"));
      }
    } catch (e) {} finally {
      _mailChecking = false;
    }
  }
  (function bindMailboxV448() {
    if (typeof document === "undefined" || !document.addEventListener) return;
    const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
    on("mailboxBtn", "click", openMailboxModal);
    on("mailboxCloseBtn", "click", closeMailboxModal);
    on("mailboxCloseXBtn", "click", closeMailboxModal);
    on("mailboxClaimAllBtn", "click", () => { mailClaimAll(); });
    const modal = document.getElementById("mailboxModal");
    if (modal) modal.addEventListener("click", (e) => { if (e.target === modal) closeMailboxModal(); });
    const list = document.getElementById("mailboxList");
    if (list) list.addEventListener("click", (e) => {
      const btn = (e.target && e.target.closest) ? e.target.closest("[data-mail-claim]") : null;
      if (!btn) return;
      e.preventDefault();
      const mid = btn.getAttribute("data-mail-claim");
      if (mid) mailClaimOne(mid);
    });
  })();
  // ============================================================
  // v449: 🎊 2027 신년 감사 선물 1회 발송
  // - 기존 전체 유저(운영자 일괄 발송) + 2027-01-03 23:59:59 KST까지 신규/방문 유저가 로비에 들어오면 우편함으로 1통 발송
  // - 5주사위 1개 · 4주사위 1개 · 3주사위 1개 · 스킨권 10장 (골드 0)
  // - meta.newYearGift2027Sent = true 로 1회만 · 이미 같은 제목 우편이 있으면 중복 발송 안 함
  // - 로그인 게이트가 내려가고(PIN 계정은 loadMetaFromCloud 완료 후) 로비에 진입한 뒤에만 실행
  // ============================================================
  const NEW_YEAR_2027_GIFT_END_MS = Date.parse("2027-01-03T23:59:59+09:00");
  const NEW_YEAR_2027_GIFT_TITLE = "🎊 2027 신년 감사 선물";
  const NEW_YEAR_2027_GIFT_MSG = "새해 복 많이 받으세요! 플레이해 주셔서 감사합니다.";
  const NEW_YEAR_2027_GIFT_SKIN_TICKETS = 10;
  const NEW_YEAR_2027_GIFT_DICE = { "3": 1, "4": 1, "5": 1 };
  let _newYearGift2027Busy = false;
  function newYearGift2027Payload() {
    return {
      title: NEW_YEAR_2027_GIFT_TITLE,
      msg: NEW_YEAR_2027_GIFT_MSG,
      gold: 0,
      skinTickets: NEW_YEAR_2027_GIFT_SKIN_TICKETS,
      diceTickets: { "3": NEW_YEAR_2027_GIFT_DICE["3"], "4": NEW_YEAR_2027_GIFT_DICE["4"], "5": NEW_YEAR_2027_GIFT_DICE["5"] },
      ts: Date.now(),
    };
  }
  async function maybeGrantNewYearGift2027() {
    try {
      const gate = document.getElementById("loginGateScreen");
      if (gate && gate.classList.contains("open")) return false; // 로그인 게이트 위에서는 절대 발송 안 함
      const ts = document.getElementById("titleScreen");
      if (!ts || !ts.classList.contains("open")) return false; // 로비 진입 후에만
      if (!(Date.now() <= NEW_YEAR_2027_GIFT_END_MS)) return false; // 2027-01-04 00:00 KST 이후 종료
      if (meta.newYearGift2027Sent === true) return false; // 이미 1회 발송 완료
      if (_newYearGift2027Busy) return false;
      _newYearGift2027Busy = true;
      try {
        // 같은 제목의 우편이 이미 있으면(운영자 일괄 발송 등) 중복 발송하지 않고 완료 표시만
        if (isCloudMailbox()) {
          const owner = mailOwnerKey();
          try {
            const res = await fetch(`${FB_MAIL_BASE}/${owner}.json`, { cache: "no-store" });
            if (res.ok) {
              const data = await res.json();
              const dup = !!(data && typeof data === "object" && Object.values(data).some(e => e && typeof e === "object" && String(e.title || "").trim() === NEW_YEAR_2027_GIFT_TITLE));
              if (dup) {
                meta.newYearGift2027Sent = true;
                saveMetaLocal();
                try { pushMetaToCloud(); } catch (e) {}
                return false;
              }
            }
          } catch (e) {}
        } else if (Array.isArray(meta.localInbox) && meta.localInbox.some(x => String((x && x.title) || "").trim() === NEW_YEAR_2027_GIFT_TITLE)) {
          meta.newYearGift2027Sent = true;
          saveMetaLocal();
          return false;
        }
        if (meta.newYearGift2027Sent === true) return false; // 대기 중 다른 경로에서 처리됨
        meta.newYearGift2027Sent = true;
        saveMetaLocal();
        try { pushMetaToCloud(); } catch (e) {}
        await mailboxEnqueue(newYearGift2027Payload());
        updateMailboxBadge();
        try { checkAdminMail(); } catch (e) {}
        if (typeof showToast === "function") showToast(T("📬 2027 신년 감사 선물이 우편함에 도착했어요!", "📬 Your 2027 New Year gift has arrived in your mailbox!"));
        return true;
      } finally {
        _newYearGift2027Busy = false;
      }
    } catch (e) { return false; }
  }
  updateMailboxBadge();
  setTimeout(checkAdminMail, 1800);
  setTimeout(() => { if (typeof checkWeeklyRankingRewards === "function") checkWeeklyRankingRewards(); }, 2600);
  setInterval(() => { if (typeof mode === "undefined" || mode !== "play") checkAdminMail(); }, 25000);
  window.addEventListener("DOMContentLoaded", () => {
    const inp = document.getElementById("playerNameInput");
    if (inp) inp.addEventListener("blur", checkAdminMail);
  });
  async function hashPin(nick, pin) {
    const raw = `ws_pin_v1:${nick.trim().toLowerCase()}:${pin}`;
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
    }
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) { h ^= raw.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16);
  }
  // === v364: 닉네임 소유권(PIN) 확인 — 거래소 정산·등록·구매 / 랭킹·고양이방 덮어쓰기 방지 ===
  const NICK_OWNER_CACHE_MS = 5 * 60 * 1000;
  const NICK_OWNER_GUARD_TOAST = "이미 등록된 닉네임이에요! 본인 PIN 4자리를 입력해야 정산받을 수 있어요.";
  const _nickOwnershipCache = new Map(); // key: `${safeNickKey(nick)}|${pinHash || "*"}` -> { ok, hasCloudPin, exp }
  async function verifyNickOwnership(nick, opts) {
    const options = (opts && typeof opts === "object") ? opts : {};
    const strict = !!options.strict;
    const name = String(nick || "").trim();
    if (!name) return { ok: false, reason: "no_nick", hasCloudPin: false };
    const key = typeof safeNickKey === "function" ? safeNickKey(name) : encodeURIComponent(name.toLowerCase()).replace(/%/g, "_").slice(0, 48);
    const pin = (typeof getPlayerPin === "function") ? getPlayerPin() : "";
    const hasPin = pin.length === 4;
    const pinHash = hasPin ? await hashPin(name, pin) : "";
    const now = Date.now();
    // 1) 5분 캐시(성공만 저장) — key: 닉네임키|PIN해시, PIN 없이 통과한 닉네임은 닉네임키|*
    const cacheKeys = [`${key}|${pinHash || "*"}`];
    if (hasPin) cacheKeys.push(`${key}|*`);
    for (const ck of cacheKeys) {
      const hit = _nickOwnershipCache.get(ck);
      if (hit && hit.exp > now) return { ok: hit.ok, hasCloudPin: hit.hasCloudPin, cached: true };
    }
    if (_nickOwnershipCache.size > 60) {
      for (const [ck, v] of _nickOwnershipCache) { if (!v || v.exp <= now) _nickOwnershipCache.delete(ck); }
    }
    const remember = (ok, hasCloudPin, wildcard) => {
      const exp = Date.now() + NICK_OWNER_CACHE_MS;
      const entry = { ok, hasCloudPin, exp };
      if (wildcard) _nickOwnershipCache.set(`${key}|*`, entry);
      if (hasPin) _nickOwnershipCache.set(`${key}|${pinHash}`, entry);
    };
    try {
      const res = await fetch(`${FB_SAVES_BASE}/${key}.json`, { cache: "no-store" });
      if (!res || !res.ok) throw new Error("http " + (res ? res.status : "0"));
      const data = await res.json();
      // Case A: /saves/{key} 없음(또는 pinHash 없는 옛 저장) → PIN 잠금 없음 · 기존 캐주얼 플레이어 허용
      if (!data || typeof data !== "object" || !data.pinHash) {
        remember(true, false, true);
        return { ok: true, hasCloudPin: false };
      }
      // Case B: 클라우드 PIN 존재 → 로컬 PIN 4자리 해시 일치 확인
      if (!hasPin) return { ok: false, reason: "pin_required", hasCloudPin: true };
      if (data.pinHash !== pinHash) return { ok: false, reason: "pin_mismatch", hasCloudPin: true };
      remember(true, true, false);
      return { ok: true, hasCloudPin: true };
    } catch (e) {
      // 네트워크 실패: 거래소(strict)는 차단 · 백그라운드(랭킹·고양이방)는 조용히 스킵
      return { ok: false, reason: "network", networkError: true, silent: !strict, hasCloudPin: false };
    }
  }
  function showNickOwnerNotice(reason) {
    const el = document.getElementById("pinOwnerNotice");
    if (!el) return;
    const msg = reason === "pin_mismatch"
      ? "⚠️ 이 닉네임은 이미 다른 PIN으로 등록되어 있어요. 본인 PIN 4자리를 입력해 주세요."
      : reason === "pin_required"
      ? "⚠️ 이 닉네임은 PIN으로 보호 중이에요. 본인 PIN 4자리를 입력해 주세요."
      : reason === "network"
      ? "⚠️ 닉네임 확인에 실패했어요. 잠시 후 다시 시도해 주세요."
      : "⚠️ 닉네임 소유 확인이 필요해요.";
    el.textContent = msg;
    el.style.display = "block";
    try {
      const inp = document.getElementById("playerPinInput");
      if (inp && reason !== "network") inp.focus();
    } catch (e) {}
  }
  function hideNickOwnerNotice() {
    const el = document.getElementById("pinOwnerNotice");
    if (el) el.style.display = "none";
  }
  // === v525: 🛡️ 클라우드 저장 3중 안전장치 (① 로드 완료 전 저장 잠금 · ② 빈 값 덮어쓰기 차단 · ③ 하루 1회 자동 백업) ===
  //   2026-12-30 발생한 계정 부분 유실 사고(전체 PUT 덮어쓰기로 bless*·churu·스킨 소실) 재발 방지.
  const FB_SAVES_BACKUP_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/saves_backup";
  let _cloudLoadedKey = "";      // 이 세션에서 loadMetaFromCloud()로 실제 불러온 계정 key
  let _cloudLoadedPinHash = "";  // 그 때 검증을 통과한 PIN 해시
  const _v525Num = v => { const n = Number(v); return (isFinite(n) && n > 0) ? n : 0; };
  function blessTotal(o) {
    if (!o || typeof o !== "object") return 0;
    return _v525Num(o.blessLv) + _v525Num(o.blessFail) + _v525Num(o.blessJLv) + _v525Num(o.blessJFail) + _v525Num(o.blessILv) + _v525Num(o.blessIFail) + _v525Num(o.blessVLv) + _v525Num(o.blessVFail) + _v525Num(o.blessCLv) + _v525Num(o.blessCFail) + _v525Num(o.blessGLv) + _v525Num(o.blessGFail) + _v525Num(o.blessFLv) + _v525Num(o.blessFFail);
  }
  function skinTotal(o) {
    const sk = (o && typeof o === "object" && o.ownedSkins && typeof o.ownedSkins === "object") ? o.ownedSkins : null;
    if (!sk) return 0;
    let n = 0;
    for (const k of Object.keys(sk)) { const v = sk[k]; if (v === true || (typeof v === "number" && v > 0)) n++; }
    return n;
  }
  function eqTotal(o) {
    const eq = (o && typeof o === "object" && o.equipped && typeof o.equipped === "object") ? o.equipped : null;
    if (!eq) return 0;
    let n = 0;
    for (const k of Object.keys(eq)) { const v = eq[k]; if (typeof v === "number" && v > 0) n++; }
    return n;
  }
  // v530: 🐠 수족관 anti-wipe 가드 — 보유 물고기/장식 종류 수 · 수족관 레벨
  function fishTotal(o) {
    const fm = (o && typeof o === "object" && o.fish && typeof o.fish === "object") ? o.fish : null;
    if (!fm) return 0;
    let n = 0;
    for (const k of Object.keys(fm)) { const v = Math.floor(Number(fm[k]) || 0); if (v > 0 && Number(k) >= 1 && Number(k) <= 24) n++; }
    return n;
  }
  function aqItemTotal(o) {
    const am = (o && typeof o === "object" && o.aqItems && typeof o.aqItems === "object") ? o.aqItems : null;
    if (!am) return 0;
    let n = 0;
    for (const k of Object.keys(am)) { const v = Math.floor(Number(am[k]) || 0); if (v > 0 && Number(k) >= 1 && Number(k) <= 10) n++; }
    return n;
  }
  function aqLvOf(o) {
    return Math.max(1, Math.min(10, Math.floor(Number(o && o.aquariumLv) || 1)));
  }
  function cloudWipeReason(cur, payload) {
    if (!cur || !payload) return "";
    if (blessTotal(cur) >= 1 && blessTotal(payload) === 0) return `blessTotal ${blessTotal(cur)} → 0`;
    if (skinTotal(cur) >= 2 && skinTotal(payload) === 0) return `skinTotal ${skinTotal(cur)} → 0`;
    if (eqTotal(cur) >= 3 && eqTotal(payload) === 0) return `eqTotal ${eqTotal(cur)} → 0`;
    // v530: 🐠 수족관 데이터도 빈 상태로 기존 클라우드를 덮어쓰지 못하게 차단 (v525 ② 확장)
    if (fishTotal(cur) >= 1 && fishTotal(payload) === 0) return `fishTotal ${fishTotal(cur)} → 0`;
    if (aqItemTotal(cur) >= 1 && aqItemTotal(payload) === 0) return `aqItemTotal ${aqItemTotal(cur)} → 0`;
    if (aqLvOf(cur) >= 2 && aqLvOf(payload) <= 1) return `aquariumLv ${aqLvOf(cur)} → ${aqLvOf(payload)}`;
    return "";
  }
  function kstDateString() { return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10); }
  function backupCloudSaveOnce(key, cur) {
    // 하루 1회 자동 백업 — 메인 PUT을 막지 않도록 fire-and-forget · 성공 시 날짜 플래그 저장 · 실패는 조용히 무시
    try {
      if (!key || !cur) return;
      const kstDate = kstDateString();
      const bkKey = "ws_backup_date_" + key;
      let done = "";
      try { done = localStorage.getItem(bkKey) || ""; } catch (e) {}
      if (done === kstDate) return;
      fetch(`${FB_SAVES_BACKUP_BASE}/${key}/${kstDate}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({}, cur, { backupAt: Date.now() })),
      }).then(res => {
        if (res && res.ok) { try { localStorage.setItem(bkKey, kstDate); } catch (e) {} }
      }).catch(() => {});
    } catch (e) {}
  }
  async function pushMetaToCloud() {
    if (typeof syncShelterSnapshot === "function") syncShelterSnapshot();
    if (typeof pushAquariumSnapshot === "function") pushAquariumSnapshot(); // v530: 🐠 수족관 공개 스냅샷(/aquariums/{key}.json)
    const nick = (document.getElementById("playerNameInput")?.value || "").trim();
    const pin = getPlayerPin();
    if (!nick || pin.length !== 4) return;
    try {
      const key = safeNickKey(nick);
      const pinHash = await hashPin(nick, pin);
      const curRes = await fetch(`${FB_SAVES_BASE}/${key}.json`, { cache: "no-store" });
      let cur = null;
      if (curRes.ok) {
        cur = await curRes.json();
        if (cur && cur.pinHash && cur.pinHash !== pinHash) {
          const st = document.getElementById("treeSaveState");
          if (st) st.textContent = "PIN 불일치 — 클라우드 저장 생략됨";
          return;
        }
      }
      // v525 ① 로드 완료 전 저장 잠금 — 기존 클라우드 데이터와 같은 PIN인데 이 세션에서 loadMetaFromCloud()를 통과하지 않았으면 덮어쓰지 않는다
      if (cur && cur.pinHash === pinHash && (_cloudLoadedKey !== key || _cloudLoadedPinHash !== pinHash)) {
        const st = document.getElementById("treeSaveState");
        if (st) st.textContent = "클라우드 동기화 대기 중 (불러오기 후 저장)";
        return;
      }
      const payload = { nick, pinHash, gold: meta.gold, nodes: meta.nodes, inv: meta.inv, equipped: meta.equipped, skinTickets: Math.max(0, Math.floor(Number(meta.skinTickets) || 0)), ownedSkins: meta.ownedSkins || {}, equippedSkins: meta.equippedSkins || {}, shareRewardDate: (typeof meta.shareRewardDate === "string" ? meta.shareRewardDate : ""), shareRewardCount: Math.max(0, Math.min(3, Math.floor(Number(meta.shareRewardCount) || 0))), claimedWeeklyRewards: (meta.claimedWeeklyRewards && typeof meta.claimedWeeklyRewards === "object") ? meta.claimedWeeklyRewards : {}, ...(Array.isArray(meta.jigsawOrder) ? { jigsawOrder: meta.jigsawOrder } : {}), ...(Array.isArray(meta.jigsawCleared) ? { jigsawCleared: meta.jigsawCleared } : {}), blessLv: Math.max(0, Math.min(10, Math.floor(Number(meta.blessLv) || 0))), blessFail: Math.max(0, Math.floor(Number(meta.blessFail) || 0)), blessJLv: Math.max(0, Math.min(10, Math.floor(Number(meta.blessJLv) || 0))), blessJFail: Math.max(0, Math.floor(Number(meta.blessJFail) || 0)), blessILv: Math.max(0, Math.min(10, Math.floor(Number(meta.blessILv) || 0))), blessIFail: Math.max(0, Math.floor(Number(meta.blessIFail) || 0)), blessVLv: Math.max(0, Math.min(10, Math.floor(Number(meta.blessVLv) || 0))), blessVFail: Math.max(0, Math.floor(Number(meta.blessVFail) || 0)), blessCLv: Math.max(0, Math.min(10, Math.floor(Number(meta.blessCLv) || 0))), blessCFail: Math.max(0, Math.floor(Number(meta.blessCFail) || 0)), blessGLv: Math.max(0, Math.min(10, Math.floor(Number(meta.blessGLv) || 0))), blessGFail: Math.max(0, Math.floor(Number(meta.blessGFail) || 0)), blessFLv: Math.max(0, Math.min(10, Math.floor(Number(meta.blessFLv) || 0))), blessFFail: Math.max(0, Math.floor(Number(meta.blessFFail) || 0)), ...(meta.godHp ? { godHp: true } : {}), cats: normCatCountMap(meta.cats, 24), catItems: normCatCountMap(meta.catItems, 10), ...(function () { const slv = Math.max(1, Math.min(10, Math.floor(Number(meta.shelterLv) || 1))); return { shelterLv: slv, shelterRoomView: Math.max(1, Math.min(slv, Math.floor(Number(meta.shelterRoomView) || slv))) }; })(), fish: normCatCountMap(meta.fish, AQ_FISH_MAX), aqItems: normCatCountMap(meta.aqItems, AQ_ITEM_MAX), ...(function () { const alv = Math.max(1, Math.min(10, Math.floor(Number(meta.aquariumLv) || 1))); return { aquariumLv: alv, aquariumRoomView: Math.max(1, Math.min(alv, Math.floor(Number(meta.aquariumRoomView) || alv))) }; })(), churu: Math.max(0, Math.floor(Number(meta.churu) || 0)), shoutTickets: Math.max(0, Math.floor(Number(meta.shoutTickets) || 0)), shoutDailyDate: (typeof meta.shoutDailyDate === "string" ? meta.shoutDailyDate : ""), shoutDailyCount: Math.max(0, Math.min(3, Math.floor(Number(meta.shoutDailyCount) || 0))), zerobackBestMs: Math.max(0, Math.round(Number(meta.zerobackBestMs) || 0)), diceDate: (typeof meta.diceDate === "string" ? meta.diceDate : ""), diceTickets: normDiceTickets(meta.diceTickets), localInbox: normLocalInbox(meta.localInbox), newYearGift2027Sent: meta.newYearGift2027Sent === true, unlockedChars: (meta.unlockedChars && typeof meta.unlockedChars === "object") ? meta.unlockedChars : {}, normalCleared: meta.normalCleared === true, hardCleared: meta.hardCleared === true, updatedAt: Date.now() };
      // v525 ② 빈 값 덮어쓰기 차단 — cur에는 있었는데 payload에서 통째로 0이 된 경우 PUT 금지 + 오늘 백업
      if (cur) {
        const wipeReason = cloudWipeReason(cur, payload);
        if (wipeReason) {
          console.warn("[v525 anti-wipe]", wipeReason);
          backupCloudSaveOnce(key, cur);
          const st = document.getElementById("treeSaveState");
          if (st) st.textContent = "⚠️ 데이터 보호: 빈 값 덮어쓰기 차단됨";
          try { if (typeof showToast === "function") showToast("⚠️ 데이터 보호: 빈 값 저장을 차단했어요. 새로고침 후 다시 확인해 주세요."); } catch (e) {}
          return;
        }
        // v525 ③ 하루 1회 자동 백업 (KST 날짜 · fire-and-forget · 메인 PUT 진행)
        backupCloudSaveOnce(key, cur);
      }
      await fetch(`${FB_SAVES_BASE}/${key}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const st = document.getElementById("treeSaveState");
      if (st) st.textContent = `클라우드 저장 완료 (${nick})`;
    } catch (e) {}
  }
  async function loadMetaFromCloud(notify = true, quietSuccess = false) { // v426: return boolean + quietSuccess (gate uses silent success popup suppression)
    const nick = (document.getElementById("playerNameInput")?.value || "").trim();
    const pin = getPlayerPin();
    if (!nick) { if (notify) openSynthPopup("닉네임 확인", `<span style="font-size:12px;font-weight:800;color:#fca5a5;">닉네임을 먼저 입력해 주세요!</span>`, "☁️ 불러오기"); return false; }
    if (pin.length !== 4) { if (notify) openSynthPopup("PIN 확인", `<span style="font-size:12px;font-weight:800;color:#fca5a5;">4자리 숫자 PIN을 입력해 주세요!</span>`, "☁️ 불러오기"); return false; }
    try { localStorage.setItem(PIN_KEY, pin); } catch (e) {}
    try {
      const key = safeNickKey(nick);
      const pinHash = await hashPin(nick, pin);
      const res = await fetch(`${FB_SAVES_BASE}/${key}.json`, { cache: "no-store" });
      if (!res.ok) throw new Error("fetch");
      const data = await res.json();
      const prevOwner = (localStorage.getItem(META_OWNER_KEY) || "").trim();
      if (!data) {
        if (notify && !confirm(`[${nick}] 계정이 클라우드에 없어요.\n지금 폰에 있는 데이터로 새 계정을 만들까요?\n\n(취소하면 아무것도 저장되지 않아요)`)) {
          const st = document.getElementById("treeSaveState");
          if (st) st.textContent = "새 계정 생성 취소됨";
          return false;
        }
        try { localStorage.setItem(META_OWNER_KEY, nick); } catch (e) {}
        _cloudLoadedKey = key; _cloudLoadedPinHash = pinHash; // v525 ①: 새 계정 생성 승인 직후 로드 완료로 표시
        await pushMetaToCloud();
        if (notify && !quietSuccess) openSynthPopup(`새 계정 생성 완료!`, `<div style="font-size:12px;font-weight:800;color:#bae6fd;text-align:center;line-height:1.5;">닉네임: <b style="color:#fde047;">${escHtml(nick)}</b><br/>보유 골드: <b style="color:#facc15;">${meta.gold.toLocaleString()}G</b></div>`, "☁️ 저장 생성");
        return true;
      }
      if (data.pinHash !== pinHash) {
        if (notify) openSynthPopup("불러오기 실패", `<span style="font-size:12px;font-weight:800;color:#fca5a5;">PIN이 일치하지 않아요!<br/>닉네임과 4자리 PIN을 다시 확인해 주세요.</span>`, "☁️ 불러오기");
        const st = document.getElementById("treeSaveState");
        if (st) st.textContent = "PIN 불일치 — 다른 닉네임 또는 PIN 확인";
        return false;
      }
      const _shelterLvCloud = Math.max(1, Math.min(10, Math.floor(Number(data.shelterLv) || 1)));
      const _shelterViewCloud = Math.max(1, Math.min(_shelterLvCloud, Math.floor(Number(data.shelterRoomView) || _shelterLvCloud))); // v462: 적용 중인 집 (저장값 없는 구버전 클라우드는 보유 최고 레벨로)
      const _aqLvCloud = Math.max(1, Math.min(10, Math.floor(Number(data.aquariumLv) || 1))); // v530: 🐠 수족관 레벨
      const _aqViewCloud = Math.max(1, Math.min(_aqLvCloud, Math.floor(Number(data.aquariumRoomView) || _aqLvCloud)));
      meta = {
        gold: Math.max(0, Math.floor(Number(data.gold) || 0)),
        nodes: (data.nodes && typeof data.nodes === "object") ? data.nodes : {},
        inv: (data.inv && typeof data.inv === "object") ? data.inv : {},
        equipped: (data.equipped && typeof data.equipped === "object") ? data.equipped : {},
        skinTickets: Math.max(0, Math.floor(Number(data.skinTickets) || 0)),
        ownedSkins: (data.ownedSkins && typeof data.ownedSkins === "object") ? data.ownedSkins : {},
        equippedSkins: normalizeHiddenEquippedSkins((data.equippedSkins && typeof data.equippedSkins === "object") ? data.equippedSkins : {}), // v482: 숨김 스킨(꿀밍 고양이 집사) 착용 시 기본 스킨으로 폴백 · ownedSkins 보존
        shareRewardDate: typeof data.shareRewardDate === "string" ? data.shareRewardDate : "",
        shareRewardCount: Math.max(0, Math.min(3, Math.floor(Number(data.shareRewardCount) || 0))),
        claimedWeeklyRewards: (() => {
          const cloudCl = (data.claimedWeeklyRewards && typeof data.claimedWeeklyRewards === "object") ? data.claimedWeeklyRewards : {};
          const localCl = (meta && meta.claimedWeeklyRewards && typeof meta.claimedWeeklyRewards === "object") ? meta.claimedWeeklyRewards : {};
          return Object.assign({}, cloudCl, localCl);
        })(),
        jigsawOrder: (typeof normalizeJigsawOrder === "function" ? normalizeJigsawOrder(data.jigsawOrder) : null) || undefined, // v520: 구버전(26장) 순서 유지 + 새 엽서만 뒤에 append
        jigsawCleared: (() => {
          const cloudClr = Array.isArray(data.jigsawCleared) ? data.jigsawCleared : [];
          if (prevOwner === nick && Array.isArray(meta.jigsawCleared)) {
            return Array.from(new Set([...cloudClr, ...meta.jigsawCleared])).sort((a, b) => a - b);
          }
          return cloudClr;
        })(),
        blessLv: Math.max(0, Math.min(10, Math.floor(Number(data.blessLv) || 0))),
        blessFail: Math.max(0, Math.floor(Number(data.blessFail) || 0)),
        blessJLv: Math.max(0, Math.min(10, Math.floor(Number(data.blessJLv) || 0))),
        blessJFail: Math.max(0, Math.floor(Number(data.blessJFail) || 0)),
        blessILv: Math.max(0, Math.min(10, Math.floor(Number(data.blessILv) || 0))),
        blessIFail: Math.max(0, Math.floor(Number(data.blessIFail) || 0)),
        blessVLv: Math.max(0, Math.min(10, Math.floor(Number(data.blessVLv) || 0))),
        blessVFail: Math.max(0, Math.floor(Number(data.blessVFail) || 0)),
        blessCLv: Math.max(0, Math.min(10, Math.floor(Number(data.blessCLv) || 0))),
        blessCFail: Math.max(0, Math.floor(Number(data.blessCFail) || 0)),
        blessGLv: Math.max(0, Math.min(10, Math.floor(Number(data.blessGLv) || 0))),
        blessGFail: Math.max(0, Math.floor(Number(data.blessGFail) || 0)),
        blessFLv: Math.max(0, Math.min(10, Math.floor(Number(data.blessFLv) || 0))),
        blessFFail: Math.max(0, Math.floor(Number(data.blessFFail) || 0)),
        cats: normCatCountMap(data.cats, 24),
        catItems: normCatCountMap(data.catItems, 10),
        shelterLv: _shelterLvCloud,
        shelterRoomView: _shelterViewCloud,
        fish: normCatCountMap(data.fish, AQ_FISH_MAX), // v530: 🐠 수족관 물고기 24종
        aqItems: normCatCountMap(data.aqItems, AQ_ITEM_MAX), // v530: 🐠 수족관 장식 10종
        aquariumLv: _aqLvCloud,
        aquariumRoomView: _aqViewCloud,
        churu: Math.max(0, Math.floor(Number(data.churu) || 0)),
        shoutTickets: Math.max(0, Math.floor(Number(data.shoutTickets) || 0)),
        shoutDailyDate: typeof data.shoutDailyDate === "string" ? data.shoutDailyDate : "", // v422: 확성기권 일일 획득 카운터(KST YYYY-MM-DD)
        shoutDailyCount: Math.max(0, Math.min(3, Math.floor(Number(data.shoutDailyCount) || 0))),
        zerobackBestMs: Math.max(0, Math.round(Number(data.zerobackBestMs) || 0)),
        diceDate: typeof data.diceDate === "string" ? data.diceDate : "", // v445: 🎲 무료 주사위 사용일(KST)
        diceTickets: normDiceTickets(data.diceTickets), // v445: 🎲 보유 주사위 티켓(3·4·5개)
        localInbox: (() => {
          const cloudIn = normLocalInbox(data.localInbox);
          if (prevOwner !== nick) return cloudIn;
          const seenIn = new Set(cloudIn.map(x => String(x.id)));
          return cloudIn.concat(normLocalInbox(meta.localInbox).filter(x => !seenIn.has(String(x.id))));
        })(), // v448: 📬 로컬 우편함 (같은 닉네임 로컬과 병합 · id 중복 제거)
        newYearGift2027Sent: (data.newYearGift2027Sent === true) || (prevOwner === nick && meta.newYearGift2027Sent === true), // v449: 🎊 2027 신년 감사 선물 1회 발송 완료 (클라우드 값 · 같은 닉네임 로컬 값 보존)
        unlockedChars: (data.unlockedChars && typeof data.unlockedChars === "object") ? data.unlockedChars : {}, // v472: 🛡️ 꿀밍 영구 해금
        normalCleared: (data.normalCleared === true) || (prevOwner === nick && meta.normalCleared === true), // v472: 일반 1회 클리어(하드 해금 근거)
        hardCleared: (data.hardCleared === true) || (prevOwner === nick && meta.hardCleared === true), // v472: 🔥 하드 클리어 기록
        ...(data.godHp ? { godHp: true } : {}),
      };
      try { localStorage.setItem(META_OWNER_KEY, nick); } catch (e) {}
      _cloudLoadedKey = key; _cloudLoadedPinHash = pinHash; // v525 ①: 기존 계정 불러오기(PIN 일치·meta 채움) 완료
      saveMetaLocal();
      try { if (typeof refundLegacyDice2 === "function") refundLegacyDice2(); } catch (e) {} // v556: 구버전 "2개 주사위" 티켓 자동 환불 (14만G×N · 1회)
      updateShareRecordBtnLabel();
      if (typeof checkWeeklyRankingRewards === "function") checkWeeklyRankingRewards();
      if (typeof renderCharGrid === "function") renderCharGrid();
      renderSkillTree();
      renderEquipModal();
      const st = document.getElementById("treeSaveState");
      if (st) st.textContent = `불러오기 완료! (${nick} · ${meta.gold.toLocaleString()}G)`;
      if (notify && !quietSuccess) {
        sfx.taliOk();
        const eqCnt = Object.keys(meta.equipped || {}).length;
        const treeLv = Object.values(meta.nodes || {}).reduce((a, b) => a + (Number(b) || 0), 0);
        openSynthPopup("불러오기 완료!", `<div style="font-size:12.5px;font-weight:800;color:#e2e8f0;text-align:center;line-height:1.65;">계정: <b style="color:#7dd3fc;">${escHtml(nick)}</b><br/>보유 골드: <b style="color:#facc15;">${meta.gold.toLocaleString()}G</b><br/>착용 장비: <b style="color:#4ade80;">${eqCnt} / 10부위</b> · 스킬트리: <b style="color:#c084fc;">Lv.${treeLv}</b></div>`, "☁️ 불러오기 완료");
      }
      return true;
    } catch (e) {
      if (notify) openSynthPopup("연결 오류", `<span style="font-size:12px;font-weight:800;color:#fca5a5;">클라우드 연결에 실패했어요.<br/>(현재 기기 로컬 저장 사용 중)</span>`, "☁️ 불러오기");
      return false;
    }
  }
  // === v450: 로그아웃·계정 전환 시 이전 계정 meta 완전 초기화 (계정 복사 버그 영구 수정) ===
  // - 이전 계정의 인메모리 meta · localStorage(ws_meta_v1 / owner / pin / nick / resume) · 예약된 저장 타이머 · 각종 캐시를 한 번에 비운다.
  // - 절대 saveMetaLocal()/pushMetaToCloud() 를 부르지 않는다 (네트워크로 이전/새 기본값을 흘려보내지 않음).
  function getActiveAccountNick() {
    if (_activeAccountNick !== null) return _activeAccountNick;
    try {
      const raw = localStorage.getItem(ACTIVE_ACCOUNT_KEY);
      if (raw !== null) { _activeAccountNick = String(raw).trim().toLowerCase(); return _activeAccountNick; }
    } catch (e) {}
    // v450 첫 실행(키 없음) 호환: 기존 클라우드 소유자 닉네임 → 저장된 닉네임 순으로 추정 (새로고침한 기존 유저의 로컬 meta 보호)
    let guess = "";
    try {
      guess = String(localStorage.getItem(META_OWNER_KEY) || "").trim();
      if (!guess) guess = String(localStorage.getItem(NICK_KEY) || "").trim();
    } catch (e) {}
    _activeAccountNick = guess.toLowerCase();
    return _activeAccountNick;
  }
  function setActiveAccountNick(nick) {
    _activeAccountNick = String(nick || "").trim().toLowerCase();
    try { localStorage.setItem(ACTIVE_ACCOUNT_KEY, _activeAccountNick); } catch (e) {}
  }
  function resetMetaToDefault() {
    _accountEpoch++;
    // 1) 예약된 클라우드 저장/조회 타이머·캐시 취소 — 이전 계정 데이터가 새 계정으로 넘어가지 않게
    try { if (_shelterSnapTimer) { clearTimeout(_shelterSnapTimer); _shelterSnapTimer = 0; } } catch (e) {}
    try { _shelterSnapSeq++; } catch (e) {}
    try { _lastShelterSnapSig = ""; _lastShelterSnapAt = 0; } catch (e) {}
    try { if (_mailRetryTimer) { clearTimeout(_mailRetryTimer); _mailRetryTimer = 0; } } catch (e) {}
    try { _mailCache = { owner: "", items: [], fetched: false }; } catch (e) {}
    try { _mailPrevCount = null; _mailSuppressToastUntil = 0; } catch (e) {}
    try { _lastColRankSig = ""; } catch (e) {}
    try { _nickOwnershipCache.clear(); } catch (e) {}
    try { window._marketPayouts = {}; } catch (e) {} // v455: 거래소 정산대금 캐시도 새 계정 기준으로 초기화 (레드닷 잔상 방지)
    try { _diceNoticeShownDate = ""; } catch (e) {} // 세션 내 일일 출석 알림 1회 제한도 새 계정 기준으로 초기화
    // 2) 인메모리 meta → 완전 새 기본 객체 (이전 계정의 골드/스킨/고양이/장비/스킬트리/가호 참조 없음)
    meta = createDefaultMeta();
    // 3) 계정 없음 상태로 표시 (로그아웃 직후 — 다음 gateSubmit에서 계정 비교 가능)
    _activeAccountNick = "";
    try { localStorage.setItem(ACTIVE_ACCOUNT_KEY, ""); } catch (e) {}
    // 4) UI만 새 기본값으로 동기화 (순수 렌더 · 네트워크 전송 없음)
    try { syncMetaUI(); } catch (e) {}
    try { updateShareRecordBtnLabel(); } catch (e) {}
    try { if (typeof renderSkillTree === "function") renderSkillTree(); } catch (e) {}
    try { if (typeof renderEquipModal === "function") renderEquipModal(); } catch (e) {}
    try { updateMailboxBadge(); } catch (e) {}
    try { updateMarketBadges(); } catch (e) {} // v455: 정산대금 레드닷 즉시 숨김
    try { if (typeof updateDiceFreeBadge === "function") updateDiceFreeBadge(); } catch (e) {}
    try { if (typeof refreshChuruUI === "function") refreshChuruUI(); } catch (e) {}
    // 5) 로컬 저장소의 이전 계정 데이터·캐시 제거 — UI 동기화(내부 getPlayerName 등)가 NICK_KEY를 다시 쓰므로 그 뒤에 삭제
    try {
      localStorage.removeItem(META_KEY);
      localStorage.removeItem(META_OWNER_KEY);
      _cloudLoadedKey = ""; _cloudLoadedPinHash = ""; // v525 ①: 로그아웃/계정 전환 시 로드 잠금 해제
      localStorage.removeItem(PIN_KEY);
      localStorage.removeItem(NICK_KEY);
      localStorage.removeItem("ws_resume_v1"); // 이전 계정의 이어하기 저장
    } catch (e) {}
    try { const rb = document.getElementById("resumeBar"); if (rb) rb.style.display = "none"; } catch (e) {}
    return meta;
  }
  function renderSkillTree() {
    syncMetaUI();
    const tBar = document.getElementById("treeStatBar");
    if (tBar) {
      const p = [];
      if (pmLv("tu_acc") > 0) p.push(`<span style="color:#c084fc;">즉사율 +${pmLv("tu_acc") * 2}%</span>`);
      if (pmLv("tu_spd") > 0) p.push(`<span style="color:#c084fc;">시속 +${pmLv("tu_spd") * 3}%</span>`);
      if (pmLv("tu_chain") > 0) p.push(`<span style="color:#c084fc;">체인 +${pmLv("tu_chain")}%</span>`);
      if (pmLv("ks_magic") > 0) p.push(`<span style="color:#fde047;">★체인 +10%</span>`);
      if (pmLv("sv_hp") > 0) p.push(`<span style="color:#4ade80;">체력 +${pmLv("sv_hp")}</span>`);
      if (pmLv("sv_evade") > 0) p.push(`<span style="color:#4ade80;">회피 +${pmLv("sv_evade") * 2}%</span>`);
      if (pmLv("sv_block") > 0) p.push(`<span style="color:#4ade80;">무효 +${pmLv("sv_block") * 2}%</span>`);
      if (pmLv("ks_revive") > 0) p.push(`<span style="color:#fde047;">★1회 부활</span>`);
      if (pmLv("wl_gold") > 0) p.push(`<span style="color:#facc15;">골드 +${pmLv("wl_gold") * 10}%</span>`);
      if (pmLv("wl_exp") > 0) p.push(`<span style="color:#facc15;">경험치 +${pmLv("wl_exp") * 6}%</span>`);
      if (pmLv("wl_move") > 0) p.push(`<span style="color:#facc15;">이속 +${pmLv("wl_move") * 3}%</span>`);
      if (pmLv("ks_frag") > 0) p.push(`<span style="color:#fde047;">★시작조각 +1,000</span>`);
      tBar.innerHTML = p.length ? p.join(" · ") : `<span style="color:#94a3b8;">적용 중인 스킬트리 효과 없음</span>`;
    }
    const nick = (document.getElementById("playerNameInput")?.value || "").trim();
    const pin = getPlayerPin();
    const st = document.getElementById("treeSaveState");
    if (st && !st.textContent) {
      st.textContent = (nick && pin.length === 4) ? `연동 계정: ${nick} (PIN 설정됨)` : "닉네임 + 4자리 PIN 입력 시 폰↔PC 자동 연동";
    }
    const cols = document.getElementById("treeCols");
    if (!cols) return;
    cols.innerHTML = TREE_BRANCHES.map(b => {
      const nodesHtml = b.nodes.map((n, idx) => {
        const cur = pmLv(n.id);
        const isMax = cur >= n.maxLv;
        const reqOk = !n.req || pmLv(n.req) >= n.reqLv;
        const cost = nodeCost(n, cur);
        const canBuy = !isMax && reqOk && meta.gold >= cost;
        const linkHtml = idx > 0 ? `<div class="tree-link ${reqOk ? "on" : ""}"></div>` : "";
        const cls = ["tree-node", n.keystone ? "keystone" : "", isMax ? "maxed" : (canBuy ? "active" : "")].filter(Boolean).join(" ");
        const reqTxt = !reqOk ? `선행 필요` : isMax ? `MAX` : `${cost.toLocaleString()}G`;
        return `${linkHtml}<button class="${cls}" type="button" data-nid="${n.id}" ${canBuy ? "" : "disabled"}>
          <div class="tn-name" style="color:${n.keystone ? "#fde047" : b.color};">${n.name}</div>
          <div class="tn-lv">${cur} / ${n.maxLv}</div>
          <div class="tn-sub">${n.sub}</div>
          <div class="tn-cost">${reqTxt}</div>
        </button>`;
      }).join("");
      return `<div class="tree-col"><div class="tree-col-head" style="color:${b.color};border-color:${b.color}55;">${b.title}</div>${nodesHtml}</div>`;
    }).join("");
    cols.querySelectorAll(".tree-node").forEach(btn => {
      btn.addEventListener("click", () => {
        const n = ALL_TREE_NODES.find(x => x.id === btn.dataset.nid);
        if (!n) return;
        const cur = pmLv(n.id);
        const reqOk = !n.req || pmLv(n.req) >= n.reqLv;
        const cost = nodeCost(n, cur);
        if (cur >= n.maxLv || !reqOk || meta.gold < cost) return;
        meta.gold -= cost;
        meta.nodes[n.id] = cur + 1;
        sfx.taliOk();
        saveMetaLocal();
        pushMetaToCloud();
        renderSkillTree();
      });
    });
  }
  function calcRefundGold() {
    let sum = 0;
    for (const n of ALL_TREE_NODES) {
      const cur = pmLv(n.id);
      for (let i = 0; i < cur; i++) sum += nodeCost(n, i);
    }
    return sum;
  }
  function handleFatalHit() {
    if (pmLv("ks_revive") > 0 && !revivedUsed) {
      revivedUsed = true;
      hp = Math.max(1, Math.ceil(maxHp * 0.5));
      invuln = isKidsModeActive() ? 0 : 2.0; // v412: 자녀 모드는 무적 판정 없음
      shake = 12;
      sfx.lvup();
      pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 130, life: 0.65, maxLife: 0.65, color: "#fde047" });
      texts.push({ x: player.x, y: player.y - 58, txt: "불사조 부활!", color: "#fde047", life: 1.3, maxLife: 1.3, size: 22 });
      showToast("불사조의 가호 발동! (체력 50% 부활)");
      syncHUD();
      return false;
    }
    // 1) Show fallen hero in-game for 2.0s -> 2) dark GAME OVER artwork splash -> 3) result screen!
    mode = "dying";
    dyingTimer = 2.0;
    joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
    shake = 14;
    sfx.hurt();
    return true;
  }
  document.getElementById("playerPinInput")?.addEventListener("input", e => {
    e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4);
    try { localStorage.setItem(PIN_KEY, e.target.value); } catch (err) {}
  });
  document.getElementById("loadSaveBtn")?.addEventListener("click", () => loadMetaFromCloud(true));
  document.getElementById("openTreeBtn")?.addEventListener("click", () => {
    const st = document.getElementById("treeSaveState");
    if (st) st.textContent = "";
    renderSkillTree();
    document.getElementById("treeScreen").classList.add("open");
  });
  document.getElementById("closeTreeBtn")?.addEventListener("click", () => {
    document.getElementById("treeScreen").classList.remove("open");
  });
  document.getElementById("treeResetBtn")?.addEventListener("click", () => {
    const refund = calcRefundGold();
    if (refund <= 0) { showToast("초기화할 강화가 없어요!"); return; }
    meta.gold += refund;
    meta.nodes = {};
    sfx.taliOk();
    saveMetaLocal();
    pushMetaToCloud();
    renderSkillTree();
    showToast(`초기화 완료! +${refund.toLocaleString()}G 환급`);
  });

  // === Equipment Gacha / Stacking Inventory / Synthesis (2 -> 10%) ===
  function rollEquipTier() {
    const r = Math.random();
    if (r < 0.65) return 0; // 일반 65%
    if (r < 0.90) return 1; // 고급 25%
    if (r < 0.99) return 2; // 희귀 9%
    return 3;               // 영웅 1%
  }
  function addInv(slotId, tier, n = 1) {
    const k = `${slotId}_${tier}`;
    meta.inv[k] = (meta.inv[k] || 0) + n;
  }
  function renderEquipModal(logHtml = null) {
    syncMetaUI();
    const statBar = document.getElementById("equipStatBar");
    if (statBar) {
      const parts = [];
      for (const s of EQUIP_SLOTS) {
        const v = eqVal(s.id);
        if (v > 0) parts.push(`<span style="color:${TU_TIERS[eqTier(s.id)].color};">${s.statLabel} ${s.id === "necklace" ? "-" : "+"}${v}${s.unit}</span>`);
      }
      statBar.innerHTML = parts.length ? parts.join(" · ") : `<span style="color:#94a3b8;">착용 중인 장비 없음</span>`;
    }
    const sGrid = document.getElementById("eqSlotsGrid");
    if (sGrid) {
      sGrid.innerHTML = EQUIP_SLOTS.map(s => {
        const t = eqTier(s.id);
        const tierObj = t >= 0 ? TU_TIERS[t] : null;
        const bc = tierObj ? tierObj.color : "rgba(100,116,139,0.5)";
        const tName = tierObj ? tierObj.name : "미착용";
        const valTxt = tierObj ? `+${s.vals[t]}${s.unit}` : "";
        return `<button class="eq-slot" type="button" data-slot="${s.id}" style="border-color:${bc};">
          <div class="eq-slot-ico">${s.ico}</div>
          <div>${s.name}</div>
          <div class="eq-slot-tier" style="color:${tierObj ? tierObj.color : "#64748b"};">${tName}${valTxt ? " " + valTxt : ""}</div>
        </button>`;
      }).join("");
      sGrid.querySelectorAll(".eq-slot").forEach(btn => {
        btn.addEventListener("click", () => {
          const sid = btn.dataset.slot;
          const t = eqTier(sid);
          if (t < 0) return;
          delete meta.equipped[sid];
          addInv(sid, t, 1);
          sfx.taliFail();
          saveMetaLocal();
          pushMetaToCloud();
          renderEquipModal(`<span style="color:#cbd5e1;">장비 해제 완료 (인벤토리로 이동)</span>`);
        });
      });
    }
    const p1 = document.getElementById("pull1Btn");
    const p11 = document.getElementById("pull11Btn");
    const p1k = document.getElementById("pull1000Btn");
    if (p1) p1.disabled = meta.gold < 10000;
    if (p11) p11.disabled = meta.gold < 100000;
    if (p1k) p1k.disabled = meta.gold < 1000000;
    if (logHtml !== null) {
      const lg = document.getElementById("eqPullLog");
      if (lg) lg.innerHTML = logHtml;
    }
    const entries = Object.entries(meta.inv || {})
      .filter(([, cnt]) => cnt > 0)
      .map(([key, cnt]) => {
        const [sid, tStr] = key.split("_");
        const tier = parseInt(tStr, 10);
        const sIdx = EQUIP_SLOTS.findIndex(x => x.id === sid);
        return { key, sid, tier, cnt, sIdx, slot: EQUIP_SLOTS[sIdx], tierObj: TU_TIERS[tier] };
      })
      .filter(e => e.slot && e.tierObj)
      .sort((a, b) => (b.tier - a.tier) || (a.sIdx - b.sIdx));

    const iGrid = document.getElementById("eqInvGrid");
    if (iGrid) {
      iGrid.innerHTML = entries.length
        ? entries.map(e => `<button class="eq-item ${selInvKey === e.key ? "sel" : ""}" type="button" data-ikey="${e.key}" title="[${e.tierObj.name}] ${e.slot.name}" style="border-color:${e.tierObj.color};">
            ${e.slot.ico}
            <span class="eq-qty">${e.cnt}</span>
          </button>`).join("")
        : `<div style="grid-column:1/-1;text-align:center;color:#94a3b8;font-size:11px;padding:18px 0;">인벤토리가 비어 있어요. 뽑기를 돌려 보세요!</div>`;
      iGrid.querySelectorAll(".eq-item").forEach(btn => {
        btn.addEventListener("click", () => {
          selInvKey = btn.dataset.ikey;
          renderEquipModal();
        });
      });
    }
    const det = document.getElementById("eqDetail");
    if (det) {
      const sel = entries.find(e => e.key === selInvKey);
      if (!sel) {
        det.innerHTML = `<span style="color:#94a3b8;">인벤토리 장비를 선택하세요</span>`;
      } else {
        const canSynth = sel.cnt >= 2 && sel.tier < 7;
        const optTxt = `${sel.slot.statLabel} +${sel.slot.vals[sel.tier]}${sel.slot.unit}`;
        det.innerHTML = `<div style="min-width:0;">
            <div style="color:${sel.tierObj.color};">[${sel.tierObj.name}] ${sel.slot.name} (x${sel.cnt})</div>
            <div style="font-size:9.5px;color:#cbd5e1;">${optTxt}</div>
          </div>
          <div class="eq-act-btns">
            <button class="eq-act-btn" id="eqEquipBtn" type="button">착용</button>
            <button class="eq-act-btn synth" id="eqSynthBtn" type="button" ${canSynth ? "" : "disabled"}>${sel.tier >= 7 ? "MAX" : "합성 (2·10%)"}</button>
          </div>`;
        document.getElementById("eqEquipBtn")?.addEventListener("click", () => {
          const prev = eqTier(sel.sid);
          meta.inv[sel.key] -= 1;
          if (meta.inv[sel.key] <= 0) { delete meta.inv[sel.key]; selInvKey = null; }
          if (prev >= 0) addInv(sel.sid, prev, 1);
          meta.equipped[sel.sid] = sel.tier;
          sfx.taliOk();
          saveMetaLocal();
          pushMetaToCloud();
          renderEquipModal(`<span style="color:${sel.tierObj.color};">[${sel.tierObj.name}] ${sel.slot.name} 착용 완료!</span>`);
        });
        document.getElementById("eqSynthBtn")?.addEventListener("click", () => {
          if ((meta.inv[sel.key] || 0) < 2 || sel.tier >= 7) return;
          const ok = Math.random() < 0.10;
          if (ok) {
            meta.inv[sel.key] -= 2;
            if (meta.inv[sel.key] <= 0) { delete meta.inv[sel.key]; selInvKey = null; }
            addInv(sel.sid, sel.tier + 1, 1);
            const nextT = TU_TIERS[sel.tier + 1];
            if (typeof recordLootRank === "function") recordLootRank(sel.slot.name, sel.tier + 1, "합성"); // v375: 합성 성공 출처 기록
            sfx.lvup();
            saveMetaLocal();
            pushMetaToCloud();
            renderEquipModal(`<span style="color:${nextT.color};font-size:11px;">🎉 합성 대성공!! [${nextT.name}] ${sel.slot.name} 획득!</span>`);
            openSynthPopup(`합성 성공!! (1 / 1)`, `<span style="padding:5px 8px;border-radius:8px;border:1.5px solid ${nextT.color};background:rgba(15,23,42,0.95);font-size:12px;font-weight:900;color:${nextT.color};">${sel.slot.ico} [${nextT.name}] ${sel.slot.name}</span>`);
            triggerJuice(sel.tier + 1 >= 4 ? "bigwin" : "success", document.querySelector("#synthResScreen .res-card"));
          } else {
            meta.inv[sel.key] -= 1;
            sfx.taliFail();
            saveMetaLocal();
            pushMetaToCloud();
            renderEquipModal(`<span style="color:#fca5a5;">💥 합성 실패 (1개 소모 · ${meta.inv[sel.key]}개 유지)</span>`);
            openSynthPopup(`합성 실패 (0 / 1)`, `<span style="font-size:12px;font-weight:800;color:#fca5a5;">1개 소모 · ${meta.inv[sel.key]}개 유지</span>`);
            triggerJuice("fail", document.querySelector("#synthResScreen .res-card"));
          }
        });
      }
    }
  }
  function doEquipPull(count, cost) {
    if (meta.gold < cost) return;
    meta.gold -= cost;
    const pulled = [];
    for (let i = 0; i < count; i++) {
      const slot = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
      const tier = rollEquipTier();
      addInv(slot.id, tier, 1);
      pulled.push({ slot, tierObj: TU_TIERS[tier], tier });
    }
    const maxT = Math.max(...pulled.map(p => p.tier));
    if (maxT >= 3) sfx.lvup(); else if (maxT >= 2) sfx.taliOk(); else sfx.taliFail();
    saveMetaLocal();
    pushMetaToCloud();
    const grouped = {};
    for (const p of pulled) {
      const k = `${p.slot.id}_${p.tier}`;
      if (!grouped[k]) grouped[k] = { ...p, cnt: 0 };
      grouped[k].cnt++;
    }
    const gArr = Object.values(grouped).sort((a, b) => b.tier - a.tier);
    const html = gArr.map(p => `<span style="color:${p.tierObj.color};">${p.tierObj.name} ${p.slot.name}×${p.cnt}</span>`).join(" · ");
    renderEquipModal(html);
    const popHtml = gArr
      .map(p => `<div style="position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;width:62px;padding:6px 3px;border-radius:8px;border:1.5px solid ${p.tierObj.color};background:rgba(15,23,42,0.95);font-size:9px;font-weight:900;color:${p.tierObj.color};"><span style="position:absolute;top:2px;right:4px;font-size:9px;color:#fff;">×${p.cnt}</span>${p.slot.ico}<span>${p.tierObj.name}</span><span style="color:#f8fafc;">${p.slot.name}</span></div>`)
      .join("");
    openSynthPopup(`${count}회 뽑기 완료!`, popHtml, "✨ 뽑기 결과");
  }
  document.getElementById("openEquipBtn")?.addEventListener("click", () => {
    renderEquipModal();
    document.getElementById("equipScreen").classList.add("open");
  });
  document.getElementById("closeEquipBtn")?.addEventListener("click", () => {
    document.getElementById("equipScreen").classList.remove("open");
  });
  function openSynthPopup(summaryTxt, listHtml, titleTxt = "🔮 합성 결과") {
    const tEl = document.querySelector("#synthResScreen .res-title");
    if (tEl) tEl.textContent = titleTxt;
    const sEl = document.getElementById("synthResSummary");
    const lEl = document.getElementById("synthResList");
    if (sEl) sEl.textContent = summaryTxt;
    if (lEl) lEl.innerHTML = listHtml;
    document.getElementById("synthResScreen")?.classList.add("open");
  }
  document.getElementById("closeSynthResBtn")?.addEventListener("click", () => {
    document.getElementById("synthResScreen")?.classList.remove("open");
  });
  document.getElementById("pull1Btn")?.addEventListener("click", () => doEquipPull(10, 10000));
  document.getElementById("pull11Btn")?.addEventListener("click", () => doEquipPull(100, 100000));
  document.getElementById("pull1000Btn")?.addEventListener("click", () => doEquipPull(1000, 1000000));
  document.getElementById("autoEquipBtn")?.addEventListener("click", () => {
    let changed = 0;
    for (const s of EQUIP_SLOTS) {
      let best = eqTier(s.id);
      for (let t = 7; t > best; t--) {
        if ((meta.inv[`${s.id}_${t}`] || 0) > 0) { best = t; break; }
      }
      const cur = eqTier(s.id);
      if (best > cur) {
        const bk = `${s.id}_${best}`;
        meta.inv[bk] -= 1;
        if (meta.inv[bk] <= 0) delete meta.inv[bk];
        if (cur >= 0) addInv(s.id, cur, 1);
        meta.equipped[s.id] = best;
        changed++;
      }
    }
    if (changed > 0) {
      selInvKey = null;
      sfx.taliOk();
      saveMetaLocal();
      pushMetaToCloud();
      renderEquipModal(`<span style="color:#7dd3fc;">✨ 최고 등급 장비 ${changed}부위 자동 장착 완료!</span>`);
    } else {
      renderEquipModal(`<span style="color:#94a3b8;">더 높은 등급의 장비가 없어요</span>`);
    }
  });
  document.getElementById("synthAllBtn")?.addEventListener("click", () => {
    let tries = 0, wins = 0;
    const gained = {};
    for (let t = 0; t <= 6; t++) {
      for (const s of EQUIP_SLOTS) {
        const k = `${s.id}_${t}`;
        while ((meta.inv[k] || 0) >= 2) {
          tries++;
          if (Math.random() < 0.10) {
            wins++;
            meta.inv[k] -= 2;
            if (meta.inv[k] <= 0) delete meta.inv[k];
            addInv(s.id, t + 1, 1);
            const gk = `${s.id}_${t + 1}`;
            gained[gk] = (gained[gk] || 0) + 1;
          } else {
            meta.inv[k] -= 1;
          }
        }
      }
    }
    if (tries === 0) {
      renderEquipModal(`<span style="color:#94a3b8;">합성할 중복 장비(2개 이상)가 없어요</span>`);
      return;
    }
    selInvKey = null;
    if (wins > 0) sfx.lvup(); else sfx.taliFail();
    saveMetaLocal();
    pushMetaToCloud();
    const gList = Object.entries(gained)
      .map(([gk, cnt]) => {
        const [sid, ts] = gk.split("_");
        const tier = parseInt(ts, 10);
        const s = EQUIP_SLOTS.find(x => x.id === sid);
        return { tier, html: `<span style="color:${TU_TIERS[tier].color};">${s.ico}${TU_TIERS[tier].name}×${cnt}</span>`, badge: `<span style="padding:5px 8px;border-radius:8px;border:1.5px solid ${TU_TIERS[tier].color};background:rgba(15,23,42,0.95);font-size:11.5px;font-weight:900;color:${TU_TIERS[tier].color};">${s.ico} ${TU_TIERS[tier].name} ${s.name} ×${cnt}</span>` };
      })
      .sort((a, b) => b.tier - a.tier);
    const msg = wins > 0
      ? `<span style="color:#fde047;">합성 ${tries}회 → 성공 ${wins}회!</span> ${gList.map(x => x.html).join(" ")}`
      : `<span style="color:#fca5a5;">합성 ${tries}회 모두 실패 ㅠㅠ</span>`;
    renderEquipModal(msg);
    const popSummary = wins > 0 ? `총 ${tries}회 도전 · 성공 ${wins}회!` : `총 ${tries}회 도전 · 모두 실패`;
    const popHtml = wins > 0
      ? gList.map(x => x.badge).join("")
      : `<span style="font-size:12px;font-weight:800;color:#fca5a5;">아쉽지만 다음 기회에!</span>`;
    openSynthPopup(popSummary, popHtml);
    const maxGainedTier = gList.length ? gList[0].tier : -1;
    triggerJuice(wins > 0 ? (maxGainedTier >= 4 ? "bigwin" : "success") : "fail", document.querySelector("#synthResScreen .res-card"));
  });
  loadMetaLocal();
  let invuln = 0;
  let _prevPlayMode = "title"; // v611: 🛡️ 직전 프레임 mode — 모달/일시정지 → play 복귀 감지 (loop 중앙 1곳)
  let _resumeGraceT = 0; // v611: 🛡️ 복귀 1.0초 화면 정지 그레이스 (실시간 dt 감소 · gameSpeed 미적용)
  let _lastPauseGraceAt = -1e9; // v611: 🛡️ 일시정지 복귀 그레이스 마지막 지급 시각 (now ms · 5초 연타 방지)
  let castCd = 0;
  let spawnTimer = 0.2;
  let nextPatternAt = 75;
  let bossIdx = 0;
  let finalBannerTimer = 0;
  let finalBannerText = "";
  let pendingLevelUps = 0;
  let lvDelayTimer = 0; // 1.4s celebratory delay showing big "LEVEL UP!" before modal opens
  let pendingSkillBooks = 0;
  let pendingChests = 0;
  let pendingBossRewards = 0;
  let chestDelayTimer = 0;
  let bossDelayTimer = 0;
  let gearDelayQueue = [];
  let toastTimer = null;

  const upgLv = {};
  const player = { x: 0, y: 0, facing: 1, castAnim: 0, walkBob: 0, hurtFlash: 0, blockGlow: 0 };
  let mobs = [];
  let whips = [];   // "휘리릭~ 팡!" golden swirling lines
  let hardHazards = []; // v472: 🔥 하드(불지옥) 전용 위험지대 — 용암 장판(lava)·지옥 메테오(meteor) 경고/지속 피해
  let hardTitanPillars = []; // v472: 🛡️ 꿀밍 — 디바인 저지먼트 심판의 빛기둥 연출 배열
  let pops = [];    // crisp pixel pop bursts
  let potions = []; // dropped Clear White Potions (1% drop, heals +1 HP)
  let drops = [];   // ground drops: Talisman Fragment (green) & Skill Book (red)
  function trimDrops(max) {
    while (drops.length >= max) {
      const idx = drops.findIndex(d => d && (d.type === "gold" || d.type === "frag"));
      if (idx >= 0) drops.splice(idx, 1);
      else break; // Never evict book, chest, or gear drops!
    }
  }
  let ebolts = [];  // ranged Skeleton Mage dark-purple magic orbs
  let nextMageAt = 12;
  let lasers = [];  // wall-piercing straight laser telegraphs & beams
  let nextLaserAt = 360; // starts at 6:00 (360s)
  let blackHoles = []; // 안식의 블랙홀 (unlocked after Lv.30!)
  let blackHoleCd = 0.6;
  let blackHoleMaxCd = 0.6;
  let nextGoblinCheck = 60;
  let kingTuCd = 0; // map-wide ultimate Turn Undead
  let sigSpellCd = 0; // character signature spell cooldown (base per character: v561 lib 60s / kwon 40s / ae 80s)
  let stopTimer = 0;  // 권진아: 7s time stop
  let barrierTimer = 0; // v619: 애: 7s absolute barrier invulnerability (5→7초)
  let mirrorTimer = 0;  // 분주한도서관: 7s 3-clone mirror image
  let autoSig = localStorage.getItem("ws_auto_sig") === "1";
  let autoKing = localStorage.getItem("ws_auto_king") === "1";
  let autoRedSea = localStorage.getItem("ws_auto_redsea") === "1";
  let autoTitan = localStorage.getItem("ws_auto_titan") === "1";
  let redSeaCd = 0;
  let redSeaTimer = 0;
  let redSeaCross = null;
  let titanCd = 0;
  let titanTimer = 0;
  const TITAN_DUR = 5.0;
  // === v474: 🛡️ 꿀밍(성기사) 전용 리워크 상태 — 다른 캐릭·집사 모드에서는 항상 비활성 ===
  let palRepelTickCd = 0;      // Lv.40 '성광의 반발' 0.5초 틱 타이머
  let palCrossTickCd = 0;      // v480: 홀리 크로스 0.5초 틱 타이머 (첫 프레임 즉시 1틱 후 6회)
  let palRepelFlash = 0;       // 반발 발동 순간 결계 금빛 충격파 플래시
  let palBarrierTimers = [];   // Lv.50 '성광의 장벽' 깨진 스택별 복구 남은 시간 (PALADIN_BARRIER_RECHARGE 3.0 → 0)
  let palBarrierFlash = 0;     // 장벽이 탄막을 소멸시킨 순간 결계 테두리 반짝임
  let palPhantomTimer = 0;     // Lv.70 '빛의 환영' 지속 시간 (8.0 → 0)
  let palPhantomEmit = 0;      // 잔상 스폰 간격 타이머
  let palPhantomTrail = [];    // 빛의 환영 황금 잔상(애프터이미지) 배열
  let palRepelTrails = [];     // v572: 성광의 반발 — 날아간 몹 궤적(금빛·백색 발광 잔상·꼬리) 배열
  // === v583: 🪶 신캐 '녹(nok)' 전용 상태 — 다른 캐릭터에서는 항상 비활성 ===
  let nokFeathers = [];        // v588: 부채 깃털 투사체 (3 ~ (2+Lv)발 랜덤 · 최대 10발)
  let nokDashT = 0;            // '깃털 스텝' 대쉬 ease-out 잔여 시간
  let nokDashDur = NOK_DASH_DUR; // 대쉬 지속(초)
  let nokDashVx = 1, nokDashVy = 0; // 대쉬 단위 방향
  let nokDashInvuln = 0;       // 대쉬 무적 잔여 시간 (0.6초)
  let nokDashTrail = [];       // 대쉬 잔상(시안-화이트·골드 깃털) 배열
  let nokDashTrailEmit = 0;    // 잔상 방출 간격 타이머
  let nokEvapFlash = 0;        // 5스택 증발 순간 시안-화이트 플래시(연출)
  let nokPoseIdx = 2;          // v585: 🪶 녹 부채춤 3포즈 인덱스 (0=cast1 · 1=cast2 · 2=cast3) — 초기 2 → 첫 발사에 +1 되어 cast1 부터
  let charPoseIdx = 2;         // v632: ⚔️ 기본 캐릭터 4인 3포즈 인덱스 (0=cast1 · 1=cast2 · 2=cast3) — 초기 2 → 첫 공격에 +1 되어 cast1 부터 (녹은 기존 nokPoseIdx 그대로)
  // === v586: 🪶 녹 전용 스킬 8종 상태 (다른 캐릭터에서는 항상 비활성) ===
  let nokStormFx = [];         // 깃털 폭풍 — 화면 전체를 쏟아지는 시안 깃털 비
  let nokRecallCd = 0;         // 깃털 거두기 쿨타임 (기본 50초 · 쿨감 적용)
  let nokRecallFx = [];        // 깃털 거두기 — 몹에게서 녹에게 곱선으로 빨려드는 민트빛 깃털들
  let nokHealFlash = 0;        // 깃털 거두기 — 녹 주위 민트 힐 링 플래시(연출)
  let nokSnareCd = 0;          // 날개 올가미 쿨타임 (기본 50초 · 쿨감 적용)
  let nokSnareWave = null;     // 날개 올가미 — 몸에서 퍼져나가는 깃털 실 파동 {x,y,r,maxR,t,dur,snareDur,hitIds,fade}
  let nokGaleTimer = 0;        // 바람의 질주 지속 시간 (3초 무적 + 이동 2배)
  let nokGaleTrail = [];       // 바람의 질주 — 이동 잔상(고스트 실루엣) 배열
  let nokGaleTrailEmit = 0;    // 바람의 질주 — 잔상 방출 간격 타이머
  let nokPlumeTimer = 0;       // 시조의 깃 지속 시간 (10초 거대 깃털)
  let nokPlumeHitFlash = 0;    // 시조의 깃 — 적중 순간 황금-백색 플래시(연출)
  let dyingTimer = 0;
  let clearingTimer = 0;
  const TEST_SKILL_MODE = new URLSearchParams(location.search).get("testskill") === "1";
  const TEST_VID_MODE = new URLSearchParams(location.search).get("testvid") === "1";
  const TEST_END_MODE = new URLSearchParams(location.search).get("testend") || "";
  const TEST_CHEST_MODE = new URLSearchParams(location.search).get("testchest") === "1";
  const TEST_DEVIL_MODE = new URLSearchParams(location.search).get("testdevil") || "";
  let kingFlash = 0;
  let texts = [];   // floating text
  let nextId = 1;

  // Input (touch joystick anywhere + keyboard)
  const keys = {};
  const joy = { active: false, id: null, sx: 0, sy: 0, cx: 0, cy: 0, dx: 0, dy: 0 };
  window.addEventListener("keydown", e => { keys[e.key.toLowerCase()] = true; });
  window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });

  canvas.addEventListener("pointerdown", e => {
    if (mode !== "play") return;
    // Reset any stale pointer left over when a skill/talisman modal interrupted a touch drag!
    joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
    ensureAudio();
    const r = canvas.getBoundingClientRect();
    joy.active = true;
    joy.id = e.pointerId;
    joy.sx = joy.cx = e.clientX - r.left;
    joy.sy = joy.cy = e.clientY - r.top;
    joy.dx = 0; joy.dy = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  });
  canvas.addEventListener("pointermove", e => {
    if (!joy.active || e.pointerId !== joy.id) return;
    const r = canvas.getBoundingClientRect();
    joy.cx = e.clientX - r.left;
    joy.cy = e.clientY - r.top;
    const vx = joy.cx - joy.sx;
    const vy = joy.cy - joy.sy;
    const d = Math.hypot(vx, vy);
    const maxR = 46;
    if (d > 4) {
      joy.dx = (vx / d) * Math.min(1, d / maxR);
      joy.dy = (vy / d) * Math.min(1, d / maxR);
    } else {
      joy.dx = 0; joy.dy = 0;
    }
  });
  function endJoy(e) {
    if (e.pointerId !== joy.id) return;
    joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
  }
  window.addEventListener("blur", () => { joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0; });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0; } });
  canvas.addEventListener("pointerup", endJoy);
  canvas.addEventListener("pointercancel", endJoy);

  // 4 Talisman Enhancement stats (each 0 -> 10단, +1% per stage under the hood!)
  const TALISMANS = [
    { id: "acc",   name: "마법 명중", sub: "즉사 성공률 상승" },
    { id: "spd",   name: "시전 속도", sub: "시전 속도 상승" },
    { id: "move",  name: "이동 속도", sub: "이동 속도 상승" },
    { id: "evade", name: "회피 확률", sub: "회피 확률 상승" },
  ];
  const taliLv = { acc: 0, spd: 0, move: 0, evade: 0 };
  const taliFail = { acc: 0, spd: 0, move: 0, evade: 0 };
  const tLv = id => isKidsModeActive() ? 0 : (taliLv[id] || 0); // v402: 자녀 모드는 탈리스만 강화 미적용
  const tFail = id => taliFail[id] || 0;
  const tCost = curLv => (curLv + 1) * 10;
  const tSuccessRate = curLv => [1.00, 0.90, 0.80, 0.70, 0.60, 0.50, 0.45, 0.40, 0.35, 0.30, 0.26, 0.23, 0.20, 0.18, 0.16, 0.14, 0.13, 0.12, 0.11, 0.10][curLv] || 0.10;
  const tFinalRate = (id, curLv) => Math.min(1.0, tSuccessRate(curLv) + tFail(id) * 0.01);

  let selectedBoot = null;
  const bootAcc   = () => 0;
  const bootSpd   = () => 0;
  const bootMove  = () => 0;
  const bootEvade = () => 0;
  const bootCdr   = () => selectedBoot === "cdr"   ? 0.70 : 1.0; // v533: 아이오니아 장화 쿨감 -35% → -30% (5% 너프 · 치즈 츄르 0.65 · 전동 낚싯대 0.65 는 그대로)
  // v405: 🍢 자녀 모드 전용 츄르 선택 상태 — 종료/모드 전환 시 초기화, 이어하기 스냅샷에 저장
  let selectedChuru = null;
  const kidsChuruCdr = () => (isKidsModeActive() && selectedChuru === "cheese") ? 0.65 : 1.0; // 치즈 츄르: 대왕 츄르 파티 쿨 -35% (자녀 모드 전용)

  // Derived stats (EXACT user spec + Boots + Turn Undead tier +3%/+3% + Talisman 1~20단!)
  const gLv = id => upgLv[id] || 0;
  // v589: 🪶 녹 '깃털 부채'도 다른 캐릭·자녀 모드와 동일하게 시속 +10%/단 (Lv.1=+0%, Lv.8=+70%) 복구
  const turnTierSpdBonus = () => Math.max(0, gLv("turn_undead") - 1) * 0.10; // Lv.1=+0%, Lv.8 유일=+70% cast speed!
  const nokFanLv = () => Math.max(1, Math.min(8, Number(upgLv.turn_undead) || 1)); // v588: 🪶 깃털 부채 레벨 (1~8)
  const nokFanShots = () => NOK_MIN_SHOTS; // v589: 🪶 깃털 부채 3발 고정 (Lv.1~8 랜덤 없음)
  const turnChance = () => Math.min(1.0, 0.30 + ((!isKidsModeActive() && isPaladinChar()) ? 0.15 : 0) + gLv("blood_ring") * 0.05 + gLv("enchant_acc") * 0.03 + tLv("acc") * 0.01 + bootAcc() + pmLv("tu_acc") * 0.02 + eqVal("staff") / 100 + blessJLv() * 0.01); // v525: 꿀밍 기본 명중률 내부 보너스 (내부 수치만 조정 · UI/패치노트 미표기)
  const maxStaffTargets = () => 1 + gLv("angel_staff"); // Lv.0=1, Lv.1=1~2, ..., Lv.5=1~6
  const evadeChance = () => {
    const base = Math.min(0.60, tLv("evade") * 0.01 + bootEvade() + pmLv("sv_evade") * 0.02 + eqVal("gaiters") / 100 + blessILv() * 0.01);
    // v474: 🛡️ 꿀밍 Lv.70 '빛의 환영' — 지속 중 회피율 +50% (상한 85%) · 비활성/다른 캐릭은 기존 상한 60% 그대로
    if (!isKidsModeActive() && isPaladinChar() && palPhantomTimer > 0) return Math.min(PALADIN_PHANTOM_EVADE_CAP, base + PALADIN_PHANTOM_EVADE);
    return base;
  };
  const blockChance = () => Math.min(0.40, gLv("rec_barrier") * 0.02 + pmLv("sv_block") * 0.02 + eqVal("armor") / 100);
  const dmgReduce = () => Math.min(0.30, gLv("immune_harm") * 0.02 + blessILv() * 0.01);
  const hitDmg = (base = 1) => Math.max(0.05, Math.round(base * (isHardModeActive() ? (curStage().dmgMul || 1) : 1) * (isPaladinChar() ? PALADIN_DMG_TAKEN_MUL : 1) * ((!isKidsModeActive() && isNokChar()) ? NOK_DMG_TAKEN_MUL : 1) * ((!isKidsModeActive() && isLibChar()) ? LIB_DMG_TAKEN_MUL : 1) * ((!isKidsModeActive() && isAeChar()) ? AE_DMG_TAKEN_MUL : 1) * ((!isKidsModeActive() && isKwonChar()) ? KWON_DMG_TAKEN_MUL : 1) * (1 - dmgReduce()) * 100) / 100); // v568: 하드 단계별 데미지 배수 · v624: 꿀밍 0.70 · 권진아 0.90 · 애 0.90 · 도서관 1.2 · 녹 1.5 (권진아·녹·도서관·애는 자녀 모드 제외) · 일반·랭크·집사는 기존 그대로
  // v412: 🐾 자녀 모드 접촉 지속 피해 — 접촉한 고양이 1마리당 1.0 HP/s · 고양이보호갑옷(감뎀)·고양이흘리기(무효)는 확률 기대값으로 매끄럽게 경감 (무적·넉백 없음)
  const KIDS_CONTACT_DPS = 1.0;
  const kidsContactDps = () => KIDS_CONTACT_DPS * (1 - dmgReduce()) * (1 - blockChance());
  const chainChance = () => {
    const lv = gLv("chain_turn");
    if (lv <= 0) return 0; // Require learning 체인 턴 (Lv.20+) before tree/equip chain bonuses activate!
    return 0.30 + ((lv - 1) / 49) * 0.40 + pmLv("tu_chain") * 0.01 + (pmLv("ks_magic") > 0 ? 0.10 : 0) + eqVal("book") / 100 + blessJLv() * 0.005;
  };
  const castInterval = () => 0.50 / (1 + gLv("adv_spirit") * 0.10 + tLv("spd") * 0.01 + turnTierSpdBonus() + bossSpdBonus + bootSpd() + pmLv("tu_spd") * 0.03 + eqVal("gloves") / 100) * ((!isKidsModeActive() && isPaladinChar()) ? PALADIN_CAST_INTERVAL_MUL : (!isKidsModeActive() && isNokChar()) ? (1 / NOK_ASPD_MUL) : 1); // v568: 🛡️ 꿀밍 시전 속도 -35% (공격 간격 ×1.5385) · v593: 🪶 녹 기본 공격 속도 +60% (공격 간격 ÷1.60) · 마법사 3캐릭·집사 모드 1
  const GLOBAL_PACE = 0.80;
  const EBOLT_PACE = 0.80;
  const KIDS_PACE = 0.8; // v402: 🐾 자녀 모드 — 플레이어·몹·탄막 모두 일반 대비 0.8× 완만한 속도
  const kidsPace = () => isKidsModeActive() ? KIDS_PACE : 1;
  const moveSpeed = () => 119 * GLOBAL_PACE * kidsPace() * (1 + gLv("holy_walk") * 0.10 + tLv("move") * 0.01 + bossMoveBonus + bootMove() + pmLv("wl_move") * 0.03 + eqVal("boots") / 100) * ((!isKidsModeActive() && isPaladinChar()) ? PALADIN_MOVE_MUL : (!isKidsModeActive() && isNokChar()) ? NOK_MOVE_MUL : 1); // v568: 🛡️ 꿀밍 이동속도 -40%(×0.60) — holy_walk·신발·스킬트리 배수 후 마지막에 곱 · v593: 🪶 녹 이동속도 +20% → 0%(×1.00 · 기본과 동일)
  const expNeed = level => level <= 20
    ? Math.floor(3.5 + (level - 1) * 1.9 + Math.pow(level - 1, 1.12) * 0.40)
    : Math.floor(48 + (level - 20) * 4.5 + Math.pow(level - 20, 1.34) * 0.95);

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function applyKidsChuruStart() {
    // v405: 🍢 자녀 모드 — 기본 츄르투척 Lv.1 + 선택한 츄르(6종) 시작 효과
    upgLv.turn_undead = Math.max(1, upgLv.turn_undead || 0);
    if (selectedChuru === "strawberry") upgLv.enchant_acc = Math.max(upgLv.enchant_acc || 0, 10); // 츄르 성공률 Lv.10
    else if (selectedChuru === "tuna") upgLv.adv_spirit = Math.max(upgLv.adv_spirit || 0, 10);       // 츄르투척 속도 Lv.10
    else if (selectedChuru === "chicken") { maxHp += 2; hp = maxHp; }                                 // 체력 +2 (5 → 7)
    else if (selectedChuru === "shrimp") upgLv.holy_walk = Math.max(upgLv.holy_walk || 0, 10);       // 이동속도 Lv.10
    // cheese: kidsChuruCdr() = 0.65 → kingMaxCd()에서 -35% 적용 (자녀 모드 전용)
  }
  function resetGame() {
    // v406: 결과 화면 배경 클래스 초기화 (새 판 시작 · 일반/랭크 복귀 시 자녀 아트웍 잔류 방지)
    const _rsBgEl = document.getElementById("resultScreen");
    if (_rsBgEl && _rsBgEl.classList) _rsBgEl.classList.remove("kids-result-lose", "kids-result-clear");
    rollRunWeather(); // v340: purely visual random weather per run (zero gameplay impact) · v402 자녀 모드는 항상 맑음
    const _kidsReset = isKidsModeActive();
    // v476: 🛡️ 꿀밍(성기사) — 기본 최대 체력 10 (법사 3 + 보너스 7)
    const _palHpBonus = (!_kidsReset && isPaladinChar()) ? PALADIN_BASE_HP_BONUS : 0;
    const _nokHpBonus = (!_kidsReset && isNokChar()) ? NOK_BASE_HP_BONUS : 0; // v593: 🪶 녹 — 초기 체력 2 → 3 (보너스 0 · 장비·판금 장화 보너스는 그대로 가산)
    elapsed = 0; maxHp = _kidsReset ? (5 + pmLv("sv_hp") + eqVal("helm")) : ((meta.godHp ? 999999 : (3 + pmLv("sv_hp") + eqVal("helm"))) + _palHpBonus + _nokHpBonus); hp = maxHp; selectedBoot = null; bossSpdBonus = 0; bossMoveBonus = 0; lv = 1; exp = 0; kills = 0; talismanFrags = pmLv("ks_frag") > 0 ? 1000 : 0; runGold = 0; revivedUsed = false;
    TALISMANS.forEach(t => { taliLv[t.id] = 0; taliFail[t.id] = 0; });
    runHitsTaken = 0; runMisses = 0; runBlocks = 0; runSlotSpins = 0; runSlotWins = 0; runSlotHits = {}; lastDamageSource = ""; runLogSent = false;
    invuln = 0; castCd = 0.15; spawnTimer = 0.1; nextPatternAt = 75; bossIdx = 0; bossKills = 0; lastBossTime = 0; pendingLevelUps = 0; pendingSkillBooks = 0;
    _prevPlayMode = "title"; _resumeGraceT = 0; _lastPauseGraceAt = -1e9; // v611: 🛡️ 복귀 그레이스 상태 초기화 (새 판 시작은 그레이스 없음)
    UPGRADES.forEach(u => { upgLv[u.id] = 0; });
    player.x = 0; player.y = 0; player.facing = 1; player.castAnim = 0; player.hurtFlash = 0; player.blockGlow = 0; playerKbVx = 0; playerKbVy = 0; playerKbT = 0;
    mobs = []; whips = []; pops = []; texts = []; potions = []; drops = []; strayCat = null; rareItem = null; ebolts = []; lasers = []; blackHoles = []; hardHazards = []; hardTitanPillars = []; nextMageAt = 12; nextLaserAt = 360; blackHoleCd = 0.6; blackHoleMaxCd = 0.6; nextGoblinCheck = 60; kingTuCd = 0; sigSpellCd = 0; stopTimer = 0; barrierTimer = 0; mirrorTimer = 0; kingFlash = 0; finalBannerTimer = 0; window._slowOn = false; window._slowCd = 0; lvDelayTimer = 0; pendingChests = 0; pendingBossRewards = 0; chestDelayTimer = 0; bossDelayTimer = 0; gearDelayQueue = []; lastStageIdx = -1;
    redSeaCd = 0; redSeaTimer = 0; redSeaCross = null; titanCd = 0; titanTimer = 0; dyingTimer = 0; clearingTimer = 0;
    palRepelTickCd = 0; palCrossTickCd = 0; palRepelFlash = 0; palBarrierTimers = []; palBarrierFlash = 0; palPhantomTimer = 0; palPhantomEmit = 0; palPhantomTrail = []; palRepelTrails = []; // v474: 꿀밍 전용 상태 초기화 (+ v572 반발 궤적 잔상 초기화)
    nokFeathers = []; nokDashT = 0; nokDashDur = NOK_DASH_DUR; nokDashVx = 1; nokDashVy = 0; nokDashInvuln = 0; nokDashTrail = []; nokDashTrailEmit = 0; nokEvapFlash = 0; nokPoseIdx = 2; charPoseIdx = 2; // v583: 🪶 녹 전용 상태 초기화 · v585: 부채춤 포즈 인덱스 초기화(첫 발사 cast1) · v632: 기본 캐릭터 4인 공격 포즈 인덱스 초기화(첫 공격 cast1)
    nokStormFx = []; nokRecallCd = 0; nokRecallFx = []; nokHealFlash = 0; nokSnareCd = 0; nokSnareWave = null; nokGaleTimer = 0; nokGaleTrail = []; nokGaleTrailEmit = 0; nokPlumeTimer = 0; nokPlumeHitFlash = 0; // v586: 🪶 녹 전용 스킬 8종 상태 초기화
    resetFabCdBars(); // v602: ⏳ 스킬 버튼 쿨타임 게이지 초기화 (새 판)
    if (TEST_DEVIL_MODE) {
      lv = 90;
      UPGRADES.forEach(u => { upgLv[u.id] = gMaxLv(u); });
      maxHp = 100; hp = 100;
      if (TEST_DEVIL_MODE === "2") {
        elapsed = 1257; bossIdx = 6; bossKills = 6; // 20:57 -> 3s to 최종보스 데빌로드!
        nextLaserAt = 1265; nextGoblinCheck = 1320;
      } else {
        elapsed = 1080; bossIdx = 5; bossKills = 5; // 18:00 -> 악마의 사원 진입 + 좀비드래곤킹!
        nextLaserAt = 1088; nextGoblinCheck = 1140;
      }
      lastStageIdx = -1;
    } else if (TEST_SKILL_MODE || TEST_VID_MODE) {
      lv = TEST_VID_MODE ? 60 : 70;
      upgLv.turn_undead = 8; upgLv.king_cd = 10; upgLv.telekinesis = 5;
      upgLv.chain_turn = 10; upgLv.black_hole = 5; upgLv.angel_wing = 10;
      upgLv.time_slow = 5; upgLv.red_sea = 1; upgLv.titan = 1;
      maxHp = Math.max(maxHp, TEST_VID_MODE ? 12 : 10); hp = maxHp;
      if (TEST_VID_MODE) {
        // Full authentic Lv.60 endgame build so recording looks insanely satisfying!
        upgLv.turn_undead = 8;
        upgLv.enchant_acc = 10;
        upgLv.adv_spirit = 20;
        upgLv.holy_walk = 10;
        upgLv.immune_harm = 10;
        upgLv.rec_barrier = 10;
        upgLv.king_cd = 30;
        upgLv.telekinesis = 10;
        upgLv.chain_turn = 35;
        upgLv.black_hole = 20;
        upgLv.angel_wing = 15;
        upgLv.time_slow = 8;
        upgLv.red_sea = 1;
        upgLv.titan = 1;
        elapsed = 900; // 15:00 intense late-game start for video recording!
        nextPatternAt = 902;
        nextMageAt = 901;
        nextLaserAt = 903;
        nextGoblinCheck = 920;
        bossIdx = 3; bossKills = 4;
      }
    }
    joy.active = false; joy.dx = 0; joy.dy = 0;
    // Initial ring of undead (massive swarm in ?testvid=1 for instant cinematic recording!)
    const initCnt = TEST_VID_MODE ? 55 : 6;
    for (let i = 0; i < initCnt; i++) spawnRegular();
    syncHUD();
  }

  // v590: 게임 배속 초기화 — 전 모드 3× 제거 · 랭크(공정 모드)는 1.5× · 2×만 선택 가능(1× 차단) · 일반/하드/집사·낚시는 1× · 1.5× · 2×
  //   저장값 보정(normalizeGameSpeed): 2× 초과(3× 등)는 2×로 · 랭크에서 1×·미설정은 1.5×로 클램프 (이어하기 · 시작 시 동일)
  function initRunSpeed() {
    rankedSpeedOnly = isRankedRun();
    let sp = 0;
    try { sp = Number(localStorage.getItem("ws_speed_v1")); } catch (e) { sp = 0; }
    gameSpeed = normalizeGameSpeed(sp, rankedSpeedOnly);
    return gameSpeed;
  }
  function startGame() {
    try { markFirstVisitDone(); } catch (e) {} // v618: 첫 방문자 스포트라이트 — 게임 진입 즉시 영구 해제
    // v402: 자녀 모드는 관리자(요로시쿠)만 진입 가능 — 콘솔/이어하기 우회 차단
    if (runMode === "kids" && !isKidsModeAllowed()) runMode = "normal";
    // v472: 🔥 하드(불지옥) — 스위치/해금 조건 미충족 시 우회 차단 (일반으로 안전 폴백)
    if (runMode === "hard" && !isHardModeAllowed()) runMode = "normal";
    // v472: 🛡️ 꿀밍(성기사) — 잠긴 상태로 콘솔/이어하기 우회 선택 방지
    if (selectedCharId === "paladin" && !isPaladinSelectable()) selectedCharId = "lib";
    if (selectedCharId === "nok" && !isNokSelectable()) selectedCharId = "paladin"; // v500→v583: 출시 예정 캐릭터(녹) 우회 선택 방지 (베타 관리자만 통과) · v599: 폴백 기본 캐릭터 꿀밍
    // v336: apply run-mode ruleset (ranked: speed lock · board = 랭크; normal: saved speed · board = 일반; kids: board = 자녀 모드)
    // v590: 랭크 = 1.5× · 2× 선택(1×·3× 차단) · 일반/하드/집사 = 1× · 1.5× · 2× (3× 제거 · 3× 저장값은 2×로 보정 · initRunSpeed)
    rankedRulesActive = isRankedRun();
    initRunSpeed();
    syncSpeedBtn();
    updateRunModeBadge();
    window._rankBoard = normRankBoard(isRankedRun() ? "ranked" : isKidsModeActive() ? "kids" : isHardModeActive() ? "hard" : "normal");
    const _activeBoard = rankDisplayBoard(window._rankBoard); // v519: 일반 8-14(hard) → 일반 통합 랭킹 탭
    window._lastRanks = (window._weeklyRanks && window._weeklyRanks[_activeBoard] && window._weeklyRanks[_activeBoard].length) ? window._weeklyRanks[_activeBoard] : loadRanks(_activeBoard);
    syncGlobalRanks(["rankList", "resRankList"], _activeBoard);
    // v510: 🎯 캐릭터 픽률 집계 — 실제 판 시작 시 1회 (관리자·요로시쿠 제외 · non-blocking · silent fail)
    try {
      const _pickNick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()) : "";
      if (!isRankExcludedNick(_pickNick) && !TEST_END_MODE && !TEST_SKILL_MODE && !TEST_VID_MODE && !TEST_DEVIL_MODE) {
        logCharPick(window._rankBoard, selectedCharId || "lib");
      }
    } catch (e) {}
    if (!TEST_END_MODE && !TEST_DEVIL_MODE) bumpPlayCount();
    if (TEST_END_MODE === "die") {
      setTimeout(() => {
        document.getElementById("levelScreen").classList.remove("open");
        mode = "dying";
        dyingTimer = 2.0;
        joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
        shake = 14;
        sfx.hurt();
      }, 600);
    } else if (TEST_END_MODE === "clear") {
      setTimeout(() => {
        document.getElementById("levelScreen").classList.remove("open");
        mode = "clearing";
        clearingTimer = 2.0;
        joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
        shake = 12;
        sfx.clear();
        texts.push({ x: player.x, y: player.y - 52, txt: "CLEAR!", color: "#fef08a", life: 2.0, maxLife: 2.0, size: 28 });
      }, 600);
    }
    ensureAudio();
    resetGame();
    mode = "play";
    leaveLobbyPresence();
    document.getElementById("titleScreen").classList.remove("open");
    document.getElementById("resultScreen").classList.remove("open");
    document.getElementById("levelScreen").classList.remove("open");
    document.getElementById("pauseScreen").classList.remove("open");
    document.getElementById("taliScreen").classList.remove("open");
    document.getElementById("specScreen").classList.remove("open");
    document.getElementById("hud").style.display = "flex";
    document.getElementById("fabStack").classList.add("show");
    document.getElementById("specBar").classList.add("show");
    // Opening flow: skip boot modal in ?testend=... preview mode so 3-beat ending plays unobstructed!
    // v402: 🐾 자녀 모드는 신발 선택 없이 바로 시작 + 기본 스킬(츄르투척 Lv.1) 자동 습득 → 시작 체력 5(+ v430: 장비·스킬트리 체력 보너스 합산)
    if (isKidsModeActive()) {
      applyKidsChuruStart(); // v405: 선택한 츄르 6종 효과 + 츄르투척 Lv.1 자동 습득
      mode = "play";
      syncHUD();
      try { syncBgm(); } catch (e) {}
    } else if (!TEST_END_MODE) {
      showBootSelectModal();
    }
  }

  function showBootSelectModal() {
    mode = "level";
    sfx.lvup();
    document.getElementById("lvHeading").textContent = T("신발을 선택해 주세요", "Pick Your Boots");
    const wrap = document.getElementById("choicesWrap");
    resetChoicesWrap(wrap);
    wrap.innerHTML = buildBootCardsHtml();
    wrap.querySelectorAll(".choice-card").forEach(btn => {
      btn.addEventListener("click", () => {
        const boot = BOOT_LIST.find(b => b.id === btn.dataset.boot);
        if (boot && boot.easter) {
          trackBtnClick("coupang_boots");
          trackBtnClick("coupang");
          window.open(boot.url, "_blank", "noopener,noreferrer");
          mode = "title";
          rankedRulesActive = false;
          document.getElementById("levelScreen").classList.remove("open");
          document.getElementById("hud").style.display = "none";
          document.getElementById("fabStack").classList.remove("show");
          document.getElementById("specBar").classList.remove("show");
          document.getElementById("titleScreen").classList.add("open");
          lobbyHeartbeat();
          return;
        }
        selectedBoot = btn.dataset.boot;
        if (selectedBoot === "tank") { maxHp += 3; hp = maxHp; }
        if (selectedBoot === "acc") upgLv.enchant_acc = 10;
        if (selectedBoot === "spd") upgLv.adv_spirit = 10;
        if (selectedBoot === "move") upgLv.holy_walk = 10;
        if (selectedBoot === "evade") upgLv.immune_harm = 10;
        if (selectedBoot === "magnet") upgLv.telekinesis = 10;
        syncHUD();
        showStarterTurnUndeadModal();
      });
    });
    document.getElementById("levelScreen").classList.add("open");
  }

  function showStarterTurnUndeadModal() {
    mode = "level";
    sfx.lvup();
    const t = TU_TIERS[0];
    const _stKids = isKidsModeActive();
    const _stPal = isPaladinChar() && !_stKids; // v472: 🛡️ 꿀밍 — 첫 스킬 '홀리 스피어'
    const _stNok = isNokChar() && !_stKids; // v586: 🪶 녹 — 첫 스킬 '깃털 부채'
    document.getElementById("lvHeading").textContent = _stKids ? T("시작 기술 습득", "Starter Skill") : T("시작 스킬 습득", "Starter Skill");
    const wrap = document.getElementById("choicesWrap");
    resetChoicesWrap(wrap);
    wrap.innerHTML = `<button class="choice-card skill" type="button" id="starterTuBtn" style="border-color:${t.color};">
      <div class="c-badge"><span>${T("스킬", "Skill")}</span><span style="font-size:12px;color:${t.color};font-weight:900;">${_stKids ? T("츄르", "Churu") : _stPal ? T("성창", "Spear") : _stNok ? T("부채", "Fan") : T("턴", "TU")}</span></div>
      <div class="c-body">
        <div class="c-title"><span style="color:${t.color};">[${tuTierDisp(0)}] ${_stKids ? T("츄르투척", "Churu Throw") : _stPal ? T("홀리 스피어", "Holy Spear") : _stNok ? T("깃털 부채", "Feather Fan") : T("턴 언데드", "Turn Undead")}</span><span class="c-lv">${T("필수", "Required")}</span></div>
        <div class="c-desc">${_stKids ? T("고양이들에게 츄르를 던지는 기본 기술!", "Basic skill: toss Churu to the cats!") : _stPal ? T("황금 성창을 내리꽂는 기본 기술", "Basic skill: strike with a golden spear of light") : _stNok ? T("부채에서 빛나는 깃털을 날리는 기본 기술", "Basic skill: fling radiant feathers from the fan") : T("언데드를 성불시키는 기본 주문", "Basic spell that puts the undead to rest")}</div>
      </div>
    </button>`;
    document.getElementById("starterTuBtn").addEventListener("click", () => {
      upgLv.turn_undead = 1;
      document.getElementById("levelScreen").classList.remove("open");
      syncHUD();
      mode = "play";
    });
    document.getElementById("levelScreen").classList.add("open");
  }

  // === v332: End-of-run telemetry (100% invisible · fire-and-forget — never touches UI, gameplay or game-over) ===
  const FB_RUN_LOGS_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/run_logs";
  function buildRunLog(isClear) {
    const r2 = v => Math.round(v * 100) / 100;
    const r3 = v => Math.round(v * 1000) / 1000;
    const upg = {};
    for (const k in upgLv) if (upgLv[k] > 0) upg[k] = upgLv[k];
    const eq = {};
    if (!isRankedRulesActive() && meta.equipped && typeof meta.equipped === "object") {
      for (const k in meta.equipped) if (typeof meta.equipped[k] === "number" && meta.equipped[k] >= 0) eq[k] = meta.equipped[k];
    }
    return {
      ts: Date.now(),
      ver: APP_VER,
      runMode: isRankedRun() ? "ranked" : isKidsModeActive() ? "kids" : isHardModeActive() ? "hard" : "normal",
      nick: getPlayerName() || "Guest",
      clear: isClear ? 1 : 0,
      time: Math.round(elapsed * 10) / 10,
      lv,
      kills,
      bossKills,
      lastBossTime,
      stage: curStageIdx(),
      bootId: selectedBoot || "",
      charId: selectedCharId || "",
      goldEarned: Math.round(runGold),
      deathBy: isClear ? "CLEAR" : (lastDamageSource || "unknown"),
      hits: runHitsTaken,
      misses: runMisses,
      blocks: runBlocks,
      slotSpins: runSlotSpins,
      slotWins: runSlotWins,
      slotHits: Object.assign({}, runSlotHits),
      bless: { p: blessLv(), j: blessJLv(), i: blessILv(), v: blessVLv(), c: blessCLv(), g: blessGLv(), f: blessFLv() },
      stats: {
        maxHp: r2(maxHp),
        turn: r3(turnChance()),
        chain: r3(chainChance()),
        castSpd: r2(0.50 / castInterval()),
        moveSpd: r2(moveSpeed() / (119 * GLOBAL_PACE)),
        evade: r3(evadeChance()),
        block: r3(blockChance()),
        dmgReduce: r3(dmgReduce()),
      },
      tali: Object.assign({}, taliLv),
      upg,
      eq,
    };
  }
  // === v563: 🔍 랭킹 그 판 정보 구경하기 — 새 랭킹 기록에만 붙는 경량 스냅샷 (기존 랭킹 필드는 100% 그대로 · 약 300~600바이트) ===
  //   upg: 0이 아닌 스킬만 { id: lv } · tali: 0이 아닌 탈리스만만 { id: lv } · bless: 0이 아닌 가호만 (랭크는 자동 0)
  //   stats: 최종 스탯 % (buildRunLog 와 같은 헬퍼 · 소수 1자리 반올림) · gold · hits/blk: 피격·무효 횟수
  function buildRankSnap() {
    try {
      const r1 = v => Math.round(v * 10) / 10;
      const upg = {};
      for (const k in upgLv) if (upgLv[k] > 0) upg[k] = upgLv[k];
      const tali = {};
      for (const k in taliLv) if (taliLv[k] > 0) tali[k] = taliLv[k];
      const bl = { d: blessLv(), j: blessJLv(), i: blessILv(), v: blessVLv(), c: blessCLv(), g: blessGLv() };
      const bless = {};
      for (const k in bl) if (bl[k] > 0) bless[k] = bl[k];
      return {
        v: 1,
        upg,
        tali,
        stats: {
          maxHp: r1(maxHp),
          ohko: r1(turnChance() * 100),
          cast: r1((0.50 / castInterval()) * 100),
          move: r1((moveSpeed() / (119 * GLOBAL_PACE)) * 100),
          evade: r1(evadeChance() * 100),
          block: r1(blockChance() * 100),
          dr: r1(dmgReduce() * 100),
        },
        gold: Math.max(0, Math.round(Number(runGold) || 0)),
        bless,
        hits: Math.max(0, Math.floor(Number(runHitsTaken) || 0)),
        blk: Math.max(0, Math.floor(Number(runBlocks) || 0)),
      };
    } catch (e) { return null; }
  }
  function sendRunLog(isClear) {
    try {
      if (TEST_SKILL_MODE || TEST_VID_MODE || TEST_END_MODE || TEST_CHEST_MODE || TEST_DEVIL_MODE) return; // test modes: keep telemetry clean
      if (meta.godHp) return; // 테스트맨 무적(godHp) 계정 제외
      if (runLogSent) return; // exactly once per run
      runLogSent = true;
      const payload = JSON.stringify(buildRunLog(isClear));
      fetch(`${FB_RUN_LOGS_BASE}/${kstDateKey()}.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      }).catch(() => {});
    } catch (e) {}
  }

  function finishGame(isClear) {
    mode = "result";
    // v406: ⏩ 속도 버튼은 플레이 중에만 표시 — 결과 화면(클리어 포함) 위로 떠 있지 않게 숨김
    const _spEndBtn = document.getElementById("speedBtn");
    if (_spEndBtn) _spEndBtn.style.display = "none";
    if (isClear) sfx.clear(); else sfx.hurt();
    sendRunLog(isClear);
    const bObj = BOOT_LIST.find(b => b.id === selectedBoot);
    const runBoard = normRankBoard(isRankedRun() ? "ranked" : isKidsModeActive() ? "kids" : isHardModeActive() ? "hard" : "normal");
    window._rankBoard = runBoard;
    // v472: 일반 1회 클리어 → meta.normalCleared (+ 하드 클리어 → meta.hardCleared) 자동 기록
    if (isClear) {
      if (runBoard === "normal" && !meta.normalCleared) meta.normalCleared = true;
      if (runBoard === "hard" && !meta.hardCleared) meta.hardCleared = true;
    }
    const _kChuruObj = isKidsModeActive() ? kidsChuruDef(selectedChuru) : null; // v405: 자녀 모드 랭킹에는 고른 츄르를 표시
    const _kChuruDisp = _kChuruObj ? churuDisp(_kChuruObj) : null;
    const _rankEntry = { time: elapsed, kills, lv, clear: isClear ? 1 : 0, bossKills, lastBossTime, charName: curChar().sigName, charId: selectedCharId || "lib", skinId: (typeof getEquippedSkinId === "function" ? getEquippedSkinId(selectedCharId || "lib") : "default"), playerName: getPlayerName(), bootId: selectedBoot || (_kChuruObj ? _kChuruObj.id : ""), bootName: bObj ? bObj.name : (_kChuruDisp ? _kChuruDisp.name : ""), runMode: runBoard };
    const _rankSnap = buildRankSnap(); // v563: 🔍 그 판 정보 구경하기용 스냅샷 (신규 기록에만 첨부 · 실패해도 기존 기록은 그대로 저장)
    if (_rankSnap) _rankEntry.snap = _rankSnap;
    const top = (TEST_SKILL_MODE || TEST_VID_MODE || TEST_END_MODE || TEST_DEVIL_MODE) ? loadRanks(runBoard) : saveRank(_rankEntry);
    const rt = document.getElementById("resTitle");
    rt.textContent = isClear ? "CLEAR!" : "GAME OVER";
    rt.className = `res-title ${isClear ? "win" : "lose"}`;
    document.getElementById("resTime").textContent = fmtTime(elapsed);
    document.getElementById("resKills").textContent = kills;
    const _resKillsLbl = document.getElementById("resKillsLbl");
    if (_resKillsLbl) _resKillsLbl.textContent = isKidsModeActive() ? T("배부른 고양이", "Fed") : T("처치 수", "Kills"); // v407: 자녀 모드 결과 라벨 개편
    meta.gold += runGold;
    const earnedTickets = Math.floor(Math.max(0, elapsed) / 300);
    if (earnedTickets > 0) meta.skinTickets = Math.max(0, Math.floor(Number(meta.skinTickets) || 0)) + earnedTickets;
    if (!TEST_END_MODE) {
      saveMetaLocal();
      pushMetaToCloud();
      bumpPlayRp(getPlayerName(), Math.floor(Math.max(0, elapsed)));
    }
    document.getElementById("resLv").textContent = `LV.${lv}`;
    const rg = document.getElementById("resGold");
    if (rg) rg.textContent = `+${runGold.toLocaleString()}G`; // v367: ranked also drops gold (same 1x gold as normal)
    updateRunModeBadge();
    const rtEl = document.getElementById("resTickets");
    if (rtEl) rtEl.textContent = earnedTickets > 0 ? T(`+${earnedTickets}장 (보유 ${meta.skinTickets}장)`, `+${earnedTickets} (owned ${meta.skinTickets})`) : T(`0장 (보유 ${Math.max(0, Math.floor(Number(meta.skinTickets) || 0))}장)`, `0 (owned ${Math.max(0, Math.floor(Number(meta.skinTickets) || 0))})`);
    // v534: 서브탭별 표시 목록(일반 1-7 = 1-7 기록만 · 일반 8-14 = 8-14 기록만)으로 결과창·로비 랭킹 갱신
    const _dispTop = (typeof rankDisplayListForBoard === "function") ? rankDisplayListForBoard(runBoard) : top;
    renderRankList("resRankList", _dispTop);
    renderRankList("rankList", _dispTop);
    if (typeof clearResumeRun === "function") clearResumeRun();
    const goScr = document.getElementById("gameOverSplash");
    const goImg = document.getElementById("gameOverSplashImg");
    const clScr = document.getElementById("clearSplash");
    const clImg = document.getElementById("clearSplashImg");
    const resScr = document.getElementById("resultScreen");
    // v407: 🐾 자녀 모드 — 결과 스플래시 <img> 2종도 고양이동산 아트(gameover=노을 낮잠 · clear=무지개 승리)로 교체 · 일반·랭크는 기존 keyart 복원
    if (goImg) {
      if (isKidsModeActive()) {
        goImg.src = "./assets/ws/kids_art_gameover.jpg?v=406";
        goImg.alt = T("고양이동산 낮잠", "Cat Hill Nap");
        goImg.style.objectPosition = "center 26%";
      } else {
        goImg.src = "./assets/ws/gameover_keyart.jpg?v=231";
        goImg.alt = "GAME OVER";
        goImg.style.objectPosition = "center 40%";
      }
    }
    if (clImg) {
      if (isKidsModeActive()) {
        clImg.src = "./assets/ws/kids_art_clear.jpg?v=406";
        clImg.alt = T("고양이동산 무지개 승리", "Cat Hill Rainbow Win");
        clImg.style.objectPosition = "center 24%";
      } else {
        clImg.src = "./assets/ws/clear_keyart.jpg?v=269";
        clImg.alt = "CLEAR!";
        clImg.style.objectPosition = "center 40%";
      }
    }
    // v406: 🎨 자녀 모드 결과 화면 배경 — 클리어 = 무지개 승리, 실패 = 노을 낮잠 (일반·랭크는 기존 gameover_keyart 배경 그대로)
    if (resScr && resScr.classList) {
      resScr.classList.remove("kids-result-lose", "kids-result-clear");
      if (isKidsModeActive()) resScr.classList.add(isClear ? "kids-result-clear" : "kids-result-lose");
    }
    if (isClear && clScr) {
      let done = false;
      const shownAt = Date.now();
      let tm = null;
      const showRes = () => {
        if (done) return;
        done = true;
        if (tm) { clearTimeout(tm); tm = null; }
        clScr.removeEventListener("click", onTap);
        updateShareRecordBtnLabel();
        resScr.scrollTop = 0;
        resScr.classList.add("open");
        clScr.style.opacity = "0";
        setTimeout(() => { clScr.style.display = "none"; }, 310);
      };
      const onTap = () => { if (Date.now() - shownAt > 400) showRes(); };
      clScr.style.display = "flex";
      clScr.style.opacity = "0";
      if (clImg) { clImg.style.transition = "none"; clImg.style.transform = "scale(1)"; }
      void clScr.offsetWidth;
      clScr.style.opacity = "1";
      if (clImg) { clImg.style.transition = "transform 2.2s ease-out"; clImg.style.transform = "scale(1.06)"; }
      clScr.addEventListener("click", onTap);
      tm = setTimeout(showRes, 2200);
    } else if (!isClear && goScr) {
      let done = false;
      const shownAt = Date.now();
      let tm = null;
      const showRes = () => {
        if (done) return;
        done = true;
        if (tm) { clearTimeout(tm); tm = null; }
        goScr.removeEventListener("click", onTap);
        updateShareRecordBtnLabel();
        resScr.scrollTop = 0;
        resScr.classList.add("open");
        goScr.style.opacity = "0";
        setTimeout(() => { goScr.style.display = "none"; }, 310);
      };
      const onTap = () => { if (Date.now() - shownAt > 400) showRes(); };
      goScr.style.display = "flex";
      goScr.style.opacity = "0";
      if (goImg) { goImg.style.transition = "none"; goImg.style.transform = "scale(1)"; }
      void goScr.offsetWidth;
      goScr.style.opacity = "1";
      if (goImg) { goImg.style.transition = "transform 2.2s ease-out"; goImg.style.transform = "scale(1.06)"; }
      goScr.addEventListener("click", onTap);
      tm = setTimeout(showRes, 2200);
    } else {
      updateShareRecordBtnLabel();
      resScr.scrollTop = 0;
      resScr.classList.add("open");
    }
  }

  function spawnMobAt(x, y) {
    const mins = elapsed / 60;
    const st = curStage();
    const isKids = isKidsModeActive(); // v402: 🐾 자녀 모드 — 집고양이 20종(순한 일반 몹)만 등장
    const isEarly = mins < 3;
    const baseSpd = (isEarly ? 62 : (isKids || st.mob !== "zombie") ? 86 : 72) * GLOBAL_PACE;
    const isDevilStage = mins >= 18;
    let isCharger = false, isShield = false;
    const chProb = isDevilStage ? 0.12 : Math.min(0.045, 0.022 + (mins - 3) * 0.0018);
    const shProb = isDevilStage ? 0.14 : Math.min(0.05, 0.022 + (mins - 6) * 0.0024);
    if (!isKids && mins >= 3 && Math.random() < chProb) {
      const chCap = isDevilStage ? 12 : Math.min(6, 1 + Math.floor((mins - 3) / 3));
      let chCnt = 0;
      for (let i = 0; i < mobs.length; i++) if (mobs[i].isCharger) chCnt++;
      if (chCnt < chCap) isCharger = true;
    } else if (!isKids && mins >= 6 && Math.random() < shProb) {
      const shCap = isDevilStage ? 14 : Math.min(8, 1 + Math.floor((mins - 6) / 2));
      let shCnt = 0;
      for (let i = 0; i < mobs.length; i++) if (mobs[i].isShield) shCnt++;
      if (shCnt < shCap) isShield = true;
    }
    // v474: 🔥 하드 일반 몹 랜덤 HP — curStage().hpRange 정수 랜덤 (1방 적중 시 HP -1 · 일반·랭크·집사는 기존 1 그대로)
    const _hardHpR = (isHardModeActive() && !isKids) ? (st.hpRange || [1, 1]) : null;
    const maxHp = isShield ? 20 : (_hardHpR ? (_hardHpR[0] + Math.floor(Math.random() * (_hardHpR[1] - _hardHpR[0] + 1))) : 1);
    mobs.push({
      id: nextId++,
      kind: isKids ? "kidsCat" : st.mob,
      species: isKids ? "kidsCat" : st.mob,
      catId: isKids ? (1 + Math.floor(Math.random() * 20)) : 0, // v402: 집고양이 20종(s_01~s_20) 중 랜덤
      isBoss: false,
      isCharger,
      isShield,
      chargeState: "walk",
      chargeCd: 1.6 + Math.random() * 1.4,
      chargeT: 0,
      chargeDx: 0,
      chargeDy: 0,
      x,
      y,
      speed: (baseSpd + Math.min(44, mins * 2.8) + (Math.random() - 0.5) * 10) * curDiff().mobSpdMul * 0.85 * (isShield ? 0.92 : 1) * kidsPace() * (isHardModeActive() ? (st.spdMul || 1) : 1), // v474: 하드 = 단계별 이속 배수 (×1.20~1.45)
      radius: isShield ? 19 : 17,
      hp: maxHp,
      maxHp,
      exp: isShield ? 3 : (isCharger ? 2 : 1),
      hitFlash: 0,
      bobOff: Math.random() * Math.PI * 2,
    });
  }
  function spawnWavePattern() {
    // v348: 초반(0~3분) 포위 패턴 스킵 · 초중반(3~6분) 밀도 50~60% 하향 · 6분+ 기존 스케일 유지
    if (elapsed < 180) return;
    const mins = elapsed / 60;
    const early = elapsed < 360; // 3~6분: 탈출 틈을 남기는 완화된 밀도
    const baseR = Math.max(VW, VH) * 0.58 + 55;
    const pat = Math.floor(Math.random() * 4);
    if (pat === 0) {
      // 원형 포위진 (Circle ring — dense & silent!)
      const cnt = early ? Math.floor(18 + (mins - 3) * 2) : Math.min(72, Math.floor(38 + mins * 2.6));
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2;
        spawnMobAt(player.x + Math.cos(a) * baseR, player.y + Math.sin(a) * baseR);
      }
    } else if (pat === 1) {
      // 네모 감옥 (Square perimeter — dense & silent!)
      const side = early ? Math.floor(6 + (mins - 3) * 0.67) : Math.min(20, Math.floor(11 + mins * 0.7));
      for (let i = 0; i < side; i++) {
        const t = -baseR + (i / (side - 1)) * baseR * 2;
        spawnMobAt(player.x + t, player.y - baseR);
        spawnMobAt(player.x + t, player.y + baseR);
        if (i > 0 && i < side - 1) {
          spawnMobAt(player.x - baseR, player.y + t);
          spawnMobAt(player.x + baseR, player.y + t);
        }
      }
    } else if (pat === 2) {
      // 십자 돌격 (4-direction pincer squads — dense & silent!)
      const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
      const per = early ? Math.floor(6 + (mins - 3) * 0.67) : Math.min(18, Math.floor(10 + mins * 0.6));
      for (const [dx, dy] of dirs) {
        for (let i = 0; i < per; i++) {
          const jitter = (i - (per - 1) / 2) * 24;
          spawnMobAt(player.x + dx * baseR + dy * jitter, player.y + dy * baseR + dx * jitter);
        }
      }
    } else {
      // 양면 협공 (Dual marching walls — dense & silent!)
      const horiz = Math.random() < 0.5;
      const per = early ? Math.floor(10 + (mins - 3) * 1.0) : Math.min(34, Math.floor(18 + mins * 1.1));
      for (let i = 0; i < per; i++) {
        const off = (i - (per - 1) / 2) * 28;
        if (horiz) {
          spawnMobAt(player.x - baseR, player.y + off);
          spawnMobAt(player.x + baseR, player.y + off);
        } else {
          spawnMobAt(player.x + off, player.y - baseR);
          spawnMobAt(player.x + off, player.y + baseR);
        }
      }
    }
    if (isKidsModeActive()) playSfxWav("pop"); else sfx.boss(); // v402: 자녀 모드는 무서운 보스음 대신 가벼운 소리
  }
  function spawnRegular() {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.max(VW, VH) * 0.56 + 34 + Math.random() * 42;
    spawnMobAt(player.x + Math.cos(ang) * dist, player.y + Math.sin(ang) * dist);
  }

  function spawnSkelMage() {
    if (isKidsModeActive() || isHardModeActive()) return; // v402: 자녀 모드에는 원거리 몹 없음 (집고양이 20종만) · v472: 하드는 지옥 몹만
    const mins = elapsed / 60;
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.max(VW, VH) * 0.56 + 40;
    mobs.push({
      id: nextId++,
      kind: "skel",
      isBoss: false,
      isMage: true,
      shootCd: 1.6,
      x: player.x + Math.cos(ang) * dist,
      y: player.y + Math.sin(ang) * dist,
      speed: (66 + Math.min(46, mins * 2.5)) * GLOBAL_PACE,
      radius: 17,
      hp: 1,
      maxHp: 1,
      exp: 2,
      hitFlash: 0,
      bobOff: Math.random() * Math.PI * 2,
    });
  }
  function spawnLaserMob() {
    if (isKidsModeActive() || isHardModeActive()) return; // v402: 자녀 모드에는 레이저 몹 없음 · v472: 하드는 지옥 몹만
    const mins = elapsed / 60;
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.max(VW, VH) * 0.56 + 44;
    mobs.push({
      id: nextId++,
      kind: "skel",
      isBoss: false,
      isLaser: true,
      laserCd: 2.2,
      x: player.x + Math.cos(ang) * dist,
      y: player.y + Math.sin(ang) * dist,
      speed: (58 + Math.min(36, mins * 1.8)) * GLOBAL_PACE,
      radius: 19,
      hp: 1,
      maxHp: 1,
      exp: 4,
      hitFlash: 0,
      bobOff: Math.random() * Math.PI * 2,
    });
  }
  function spawnGoldGoblin() {
    if (isKidsModeActive()) return; // v402: 자녀 모드에는 황금 고블린 없음 (탈리스만 조각 드랍 없음)
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.max(VW, VH) * 0.42;
    const gx = player.x + Math.cos(ang) * dist;
    const gy = player.y + Math.sin(ang) * dist;
    mobs.push({
      id: nextId++,
      kind: "goldGoblin",
      isBoss: false,
      isGoblin: true,
      despawnT: 25,
      x: gx, y: gy,
      speed: 118 * GLOBAL_PACE,
      radius: 19,
      hp: 3,
      maxHp: 3,
      exp: 6,
      hitFlash: 0,
      bobOff: Math.random() * Math.PI * 2,
    });
    pops.push({ ring: true, x: gx, y: gy - 16, r: 10, maxR: 62, life: 0.48, maxLife: 0.48, color: "#fde047" });
    sfx.lvup();
    showToast(T("💰 황금 고블린 출현!! (25초)", "💰 Golden Goblin appeared!! (25s)"));
  }
  function spawnBoss(cfg) {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.max(VW, VH) * 0.54 + 45;
    if (isKidsModeActive()) {
      // v402: 🐾 자녀 모드 보스 — 아기 맹수 4종(3/6/9/12분) + 시조의 고양이(15분)
      if (cfg.final) {
        finalBannerTimer = 3.2;
        finalBannerText = T("시조의 고양이 등장!", "The Ancestor Cat appears!");
        shake = Math.max(shake, 16);
      }
      const kScale = cfg.kidsScale || 2.6;
      mobs.push({
        id: nextId++,
        kind: "kidsBoss",
        name: cfg.name,
        isBoss: true,
        isKidsBoss: true,
        isFinal: !!cfg.final,
        catId: (cfg.catId != null) ? cfg.catId : 21,
        kidsScale: kScale,
        kidsH: Math.round(52 * kScale),
        stageTheme: 0,
        bossAge: 0,
        rageStage: 0,
        summonCd: 999,
        patCd: 2.4,
        bossBoltCd: cfg.final ? 2.2 : 3.0,
        bossDashCd: 5.5,
        chargeState: "none",
        chargeT: 0,
        chargeDx: 0,
        chargeDy: 0,
        x: player.x + Math.cos(ang) * dist,
        y: player.y + Math.sin(ang) * dist,
        speed: (cfg.final ? 112 : 88 + bossIdx * 12) * curDiff().bossSpdMul * GLOBAL_PACE * kidsPace(),
        radius: cfg.final ? 52 : Math.round(12 * kScale + 4),
        hp: cfg.hp,
        maxHp: cfg.hp,
        exp: cfg.final ? 0 : 8,
        hitFlash: 0,
        bobOff: 0,
      });
      sfx.lvup();
      showToast(LANG === "en" ? `${cfg.final ? "Final Boss" : "Mini Boss"} [${bossNameDisp(cfg.name)}] appeared!` : `${cfg.final ? "최종보스" : "미니보스"} [${cfg.name}] 출현!`);
      return;
    }
    if (cfg.final) {
      finalBannerTimer = 3.2;
      finalBannerText = T(`최종보스 ${cfg.name} 등장!`, `Final Boss ${bossNameDisp(cfg.name)} appears!`);
      shake = Math.max(shake, 22);
      sfx.boss();
    }
    const _hardBoss = isHardModeActive(); // v472: 🔥 하드 보스 — 단계별 지옥 몹 스프라이트를 크게 + 단계별 이속 배수
    const _hardSt = _hardBoss ? (HARD_STAGES[cfg.stage] || HARD_STAGES[0]) : null;
    mobs.push({
      id: nextId++,
      kind: _hardBoss ? _hardSt.mob : "boss",
      hardBoss: _hardBoss,
      hardStage: _hardBoss ? (cfg.stage || 0) : -1,
      hardSpdMul: _hardBoss ? (_hardSt.spdMul || 1) : 1,
      name: cfg.name,
      isBoss: true,
      isFinal: cfg.final,
      stageTheme: cfg.stage ?? curStageIdx(),
      bossAge: 0,
      rageStage: 0,
      summonCd: cfg.final ? 45 : 999,
      patCd: cfg.final ? 2.4 : 2.2,
      chargeState: "none",
      chargeT: 0,
      chargeDx: 0,
      chargeDy: 0,
      x: player.x + Math.cos(ang) * dist,
      y: player.y + Math.sin(ang) * dist,
      speed: (cfg.final ? 148 : 108 + bossIdx * 22) * curDiff().bossSpdMul * GLOBAL_PACE * (_hardBoss ? (_hardSt.spdMul || 1) : 1),
      radius: cfg.final ? 44 : 32,
      hp: cfg.hp,
      maxHp: cfg.hp,
      exp: cfg.final ? 0 : 8,
      hitFlash: 0,
      bobOff: 0,
    });
    sfx.boss();
    showToast(LANG === "en" ? `${cfg.final ? "Final Boss" : "Mini Boss"} [${bossNameDisp(cfg.name)}] appeared!` : `${cfg.final ? "최종보스" : "미니보스"} [${cfg.name}] 출현!`);
  }

  const UPGRADE_SVG = {
    turn_undead: (c = "#f8fafc") => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none"><path d="M12 2v20M5 9h14" stroke="${c}" stroke-width="3.5" stroke-linecap="square"/><circle cx="12" cy="9" r="3.2" fill="${c}" opacity="0.55"/></svg>`,
    angel_staff: () => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none"><path d="M12 22V8" stroke="#fde68a" stroke-width="2.8"/><path d="M12 7L5 4l2 5 5 1 5-1 2-5-7 3z" fill="#fef08a"/><circle cx="12" cy="6" r="2.6" fill="#67e8f9"/></svg>`,
    wizard_robe: () => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none"><path d="M8 4h8l3 5-2 2v10H7V11L5 9l3-5z" fill="#16a34a" stroke="#bbf7d0" stroke-width="1.6"/><path d="M12 8v13" stroke="#fde047" stroke-width="2"/></svg>`,
    blood_ring: () => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none"><circle cx="12" cy="14" r="6" stroke="#fde047" stroke-width="2.8"/><path d="M12 3l3.5 4.5L12 10 8.5 7.5 12 3z" fill="#ef4444" stroke="#fca5a5" stroke-width="1"/></svg>`,
    chain_turn: () => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none"><path d="M13 2L4 13h6l-1 9 9-11h-6l1-9z" fill="#fde047" stroke="#fef9c3" stroke-width="1.2"/></svg>`,
    enc_acc: () => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none"><circle cx="12" cy="12" r="7" stroke="#67e8f9" stroke-width="2.4"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="#67e8f9" stroke-width="2.4"/><circle cx="12" cy="12" r="2.6" fill="#fde047"/></svg>`,
    adv_spirit: () => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none"><path d="M4 9c3-4 13-4 16 0" stroke="#fde047" stroke-width="2.5" stroke-linecap="round"/><path d="M4 15c3 4 13 4 16 0" stroke="#67e8f9" stroke-width="2.5" stroke-linecap="round"/><path d="M13 7l4 4-4 4" stroke="#fff" stroke-width="2.4" fill="none"/></svg>`,
    holy_walk: () => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none"><path d="M6 15l3-8h5l-1 5 5 2 1 4H5l1-3z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.5"/><path d="M15 6l4-2-2 5" stroke="#fde047" stroke-width="2"/></svg>`,
    immune: () => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" fill="#1e3a8a" stroke="#93c5fd" stroke-width="2.2"/><path d="M12 7v10M8 11h8" stroke="#fde047" stroke-width="2.2"/></svg>`,
    rec_barrier: () => `<svg viewBox="0 0 24 24" width="30" height="30" fill="none"><polygon points="12,2 20,7 20,17 12,22 4,17 4,7" fill="rgba(34,211,238,0.28)" stroke="#67e8f9" stroke-width="2.4"/><circle cx="12" cy="12" r="3.2" fill="#e0f2fe"/></svg>`,
  };
  const SKILL_BOOK_SVG = `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" style="image-rendering:pixelated;"><path d="M5 2h14v20H5V2z" fill="#7f1d1d"/><path d="M7 4h10v13H7V4z" fill="#ef4444"/><path d="M7 4h2.5v13H7V4z" fill="#fca5a5"/><path d="M11 7h5v2h-5V7zm0 3.5h5v2h-5v-2z" fill="#fef08a"/><path d="M7 17h12v3H7v-3z" fill="#fef2f2"/><path d="M7 19h12v1H7v-1z" fill="#cbd5e1"/></svg>`;
  function upgradeIconHtml(u) {
    if (u.kind === "skill") return SKILL_BOOK_SVG;
    const fn = UPGRADE_SVG[u.id];
    return fn ? fn() : SKILL_BOOK_SVG;
  }
  // === v465: 🎲 레벨업 희귀 보너스 — 황금 주사위 티켓 카드 ===
  //   한 번의 r = Math.random() 으로 상호배타 누적 구간 판정(희귀한 순):
  //   r < 0.001 (0.1%) → 5개 주사위 +1 · r < 0.004 (0.3%) → 4개 주사위 +1 · r < 0.014 (1.0%) → 3개 주사위 +1
  const DICE_BONUS_TIERS = [
    { id: "dice5_bonus", count: 5, rate: 0.001, titleKo: "5개 주사위 +1", titleEn: "5-Dice Ticket +1", descKo: "황금 주사위(5개) 티켓을 1개 획득합니다", descEn: "Gain 1 Golden 5-Dice Ticket", badgeKo: "전설 보너스", badgeEn: "LEGENDARY", color: "#fef08a", border: "#f59e0b", glow: "rgba(245,158,11,0.88)", inner: "rgba(232,121,249,0.30)", bg: "linear-gradient(135deg,#4a1d06 0%,#5b1238 48%,#3b1404 100%)" },
    { id: "dice4_bonus", count: 4, rate: 0.004, titleKo: "4개 주사위 +1", titleEn: "4-Dice Ticket +1", descKo: "황금 주사위(4개) 티켓을 1개 획득합니다", descEn: "Gain 1 Golden 4-Dice Ticket", badgeKo: "초희귀 보너스", badgeEn: "EPIC BONUS", color: "#fde047", border: "#fb923c", glow: "rgba(251,146,60,0.74)", inner: "rgba(253,224,71,0.22)", bg: "linear-gradient(135deg,#452a06 0%,#3a2204 55%,#231604 100%)" },
    { id: "dice3_bonus", count: 3, rate: 0.014, titleKo: "3개 주사위 +1", titleEn: "3-Dice Ticket +1", descKo: "황금 주사위(3개) 티켓을 1개 획득합니다", descEn: "Gain 1 Golden 3-Dice Ticket", badgeKo: "희귀 보너스", badgeEn: "RARE BONUS", color: "#fde047", border: "#facc15", glow: "rgba(250,204,21,0.66)", inner: "rgba(253,224,71,0.16)", bg: "linear-gradient(135deg,#3b2f08 0%,#262010 60%,#1a1710 100%)" },
  ];
  function rollDiceBonusTier() {
    const r = Math.random();
    if (r < 0.001) return DICE_BONUS_TIERS[0]; // 0.1% · 5개 주사위 +1
    if (r < 0.004) return DICE_BONUS_TIERS[1]; // 0.3% · 4개 주사위 +1
    if (r < 0.014) return DICE_BONUS_TIERS[2]; // 1.0% · 3개 주사위 +1
    return null;
  }
  function diceBonusTierById(id) { return DICE_BONUS_TIERS.find(t => t.id === id) || null; }
  function claimDiceBonusCard(tier) {
    if (!tier) return 0;
    const diceCount = Math.max(1, Math.min(5, Math.floor(Number(tier.count) || 3)));
    meta.diceTickets = normDiceTickets(meta.diceTickets);
    meta.diceTickets[String(diceCount)] = Math.min(9999, meta.diceTickets[String(diceCount)] + 1);
    saveMetaLocal();
    try { pushMetaToCloud(); } catch (e) {}
    try { updateDiceFreeBadge(); } catch (e) {}
    showToast(T(`🎲 ${diceCount}개 주사위 +1 획득!`, `🎲 +1 Golden ${diceCount}-Dice Ticket!`));
    return meta.diceTickets[String(diceCount)];
  }
  function triggerUpgradeModal(onlySkills = false) {
    const pool = UPGRADES.filter(u => {
      if (onlySkills && u.kind !== "skill") return false;
      if (gLv(u.id) >= gMaxLv(u)) return false;
      // Gate [턴 언데드] tier upgrades strictly by every 10 character levels (Lv.10=고급, 20=희귀, ..., 70=유일!)
      if (u.id === "turn_undead" && lv < gLv("turn_undead") * 10) return false;
      // 10-level skill unlock ladder (일반~유일)
      if (u.id === "meditation"  && lv < 10) return false;
      if (u.id === "chain_turn"  && lv < 20) return false;
      if (u.id === "black_hole"  && lv < 30) return false;
      if (u.id === "angel_wing"  && lv < 40) return false;
      if (u.id === "time_slow"   && lv < 50) return false;
      if (u.id === "red_sea"     && lv < 60) return false;
      if (u.id === "titan"       && lv < 70) return false;
      return true;
    });
    if (!pool.length) {
      if (mode === "level") mode = "play";
      if (onlySkills) {
        const bonusG = Math.round(5000 * goldMul()); // v367: ranked also grants gold bonus (goldMul()=1 in ranked)
        runGold += bonusG;
        talismanFrags += 50;
        texts.push({ x: player.x, y: player.y - 44, txt: bonusG > 0 ? `MAX! +${bonusG.toLocaleString()}G · 조각+50` : "MAX! 조각+50", color: "#fde047", life: 1.0, maxLife: 1.0, size: 13.5 });
      } else {
        texts.push({ x: player.x, y: player.y - 44, txt: "ALL MAX!", color: "#fde047", life: 0.9, maxLife: 0.9, size: 15 });
      }
      syncHUD();
      return;
    }
    mode = "level";
    sfx.lvup();
    // Weighted shuffle: give [턴 언데드] upgrade noticeably higher appearance rate (55% guaranteed slot!)
    let picks = [];
    const tuMeta = pool.find(u => u.id === "turn_undead");
    const others = pool.filter(u => u.id !== "turn_undead");
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }
    if (tuMeta) {
      picks = [tuMeta, ...others.slice(0, 3)];
      for (let i = picks.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [picks[i], picks[j]] = [picks[j], picks[i]];
      }
    } else {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      picks = pool.slice(0, 4);
    }
    // v465: 레벨업 선택지(onlySkills=false)일 때만 희귀 황금 주사위 보너스 카드 판정 — 턴 언데드 자리(보장 슬롯)는 건드리지 않고 다른 슬롯 1개를 교체
    let diceBonus = null;
    if (!onlySkills) {
      diceBonus = rollDiceBonusTier();
      if (diceBonus && picks.length) {
        let repIdx = picks.length - 1;
        for (let i = picks.length - 1; i >= 0; i--) {
          if (picks[i] && picks[i].id !== "turn_undead") { repIdx = i; break; }
        }
        picks[repIdx] = { id: diceBonus.id, kind: "bonus", _diceBonus: diceBonus };
      }
    }
    document.getElementById("lvHeading").textContent = onlySkills ? T("스킬북 획득!", "Skill Book!") : `LEVEL ${lv}!`;
    const wrap = document.getElementById("choicesWrap");
    resetChoicesWrap(wrap);
    const _tierOverview = isKidsModeActive() ? [
      { id: "turn_undead", label: T("츄르투척", "Churu"), req: 1,  col: "#f8fafc" },
      { id: "meditation",  label: T("자동회복", "Regen"), req: 10, col: "#4ade80" },
      { id: "chain_turn",  label: T("줄줄이", "Chain"), req: 20, col: "#38bdf8" },
      { id: "black_hole",  label: T("보호소", "Shelter"), req: 30, col: "#f87171" },
      { id: "angel_wing",  label: T("왕 회복", "Royal"), req: 40, col: "#c084fc" },
      { id: "time_slow",   label: T("간식타임", "Snack"), req: 50, col: "#fde047" },
      { id: "red_sea",     label: T("조금만", "StepBack"), req: 60, col: "#f472b6" },
      { id: "titan",       label: T("급식모드", "Feeding"), req: 70, col: "#2dd4bf" },
    ] : isNokChar() ? [
      // v586: 🪶 녹(nok) 전용 스킬 트리 요약 (15종 개편 명칭)
      { id: "turn_undead", label: T("일반·부채", "Common·Fan"), req: 1,  col: "#f8fafc" },
      { id: "meditation",  label: T("고급·자세", "Uncommon·Stance"), req: 10, col: "#4ade80" },
      { id: "chain_turn",  label: T("희귀·흩날", "Rare·Scatter"), req: 20, col: "#38bdf8" },
      { id: "black_hole",  label: T("영웅·가시", "Epic·Thorn"), req: 30, col: "#f87171" },
      { id: "angel_wing",  label: T("전설·거두기", "Legend·Recall"), req: 40, col: "#c084fc" },
      { id: "time_slow",   label: T("신화·올가미", "Mythic·Snare"), req: 50, col: "#fde047" },
      { id: "red_sea",     label: T("초월·질주", "Transcend·Gale"), req: 60, col: "#f472b6" },
      { id: "titan",       label: T("유일·시조", "Unique·Plume"), req: 70, col: "#2dd4bf" },
    ] : [
      { id: "turn_undead", label: isPaladinChar() ? T("일반·창", "Common·Spear") : T("일반·턴", "Common·TU"), req: 1,  col: "#f8fafc" },
      { id: "meditation",  label: T("고급·메", "Uncommon·Med"), req: 10, col: "#4ade80" },
      { id: "chain_turn",  label: isPaladinChar() ? T("희귀·연쇄", "Rare·Chain") : T("희귀·체", "Rare·Chain"), req: 20, col: "#38bdf8" },
      { id: "black_hole",  label: isPaladinChar() ? T("영웅·성광", "Epic·Vortex") : T("영웅·블", "Epic·Void"), req: 30, col: "#f87171" },
      { id: "angel_wing",  label: isPaladinChar() ? T("전설·반발", "Legend·Repel") : T("전설·날", "Legend·Wing"), req: 40, col: "#c084fc" }, // v474: 꿀밍 = 성광의 반발
      { id: "time_slow",   label: isPaladinChar() ? T("신화·장벽", "Mythic·Barrier") : T("신화·슬", "Mythic·Slow"), req: 50, col: "#fde047" }, // v474: 꿀밍 = 성광의 장벽
      { id: "red_sea",     label: isPaladinChar() ? T("초월·십자", "Transcend·Cross") : T("초월·십", "Transcend·Cross"), req: 60, col: "#f472b6" },
      { id: "titan",       label: isPaladinChar() ? T("유일·환영", "Unique·Phantom") : T("유일·거", "Unique·Titan"), req: 70, col: "#2dd4bf" }, // v474: 꿀밍 = 빛의 환영
    ];
    let _ovEl = document.getElementById("tierOverviewBar");
    if (!_ovEl && wrap && wrap.parentElement) {
      _ovEl = document.createElement("div");
      _ovEl.id = "tierOverviewBar";
      _ovEl.style.cssText = "display:grid;grid-template-columns:repeat(4,1fr);gap:3px;width:100%;margin:0 0 8px;";
      wrap.parentElement.insertBefore(_ovEl, wrap);
    }
    if (_ovEl) {
      _ovEl.innerHTML = _tierOverview.map(t => {
        const curL = gLv(t.id);
        const locked = lv < t.req;
        const txt = locked ? `Lv.${t.req}` : (curL > 0 ? `Lv.${curL}` : T("미습득", "Locked"));
        return `<div style="border:1px solid ${locked ? "#334155" : t.col};background:${locked ? "rgba(15,23,42,0.72)" : "rgba(19,27,44,0.95)"};border-radius:6px;padding:2px 3px;text-align:center;line-height:1.18;opacity:${locked ? "0.62" : "1"};"><div style="font-size:8.5px;font-weight:900;color:${locked ? "#94a3b8" : t.col};white-space:nowrap;">${t.label}</div><div style="font-size:8.5px;font-weight:800;color:${locked ? "#64748b" : "#f8fafc"};">${txt}</div></div>`;
      }).join("");
    }
    wrap.innerHTML = picks.map(u => {
      if (u && u._diceBonus) {
        const b = u._diceBonus;
        return `<button class="choice-card dice-bonus" type="button" data-id="${b.id}" data-dice-bonus="${b.count}" style="--bdg-glow:${b.glow};--bdg-inner:${b.inner};border-color:${b.border};background:${b.bg};">
          <div class="c-badge" style="border-color:${b.border};color:${b.color};"><img src="./assets/ws/dice/face_${b.count}.png?v=445" alt="" draggable="false" /></div>
          <div class="c-body">
            <div class="c-title"><span style="color:${b.color};text-shadow:0 0 8px ${b.glow};">${LANG === "en" ? b.titleEn : b.titleKo}</span><span class="c-bonus-tag" style="color:${b.color};border-color:${b.border};">${LANG === "en" ? b.badgeEn : b.badgeKo}</span></div>
            <div class="c-desc" style="color:#fef3c7;font-weight:800;">${LANG === "en" ? b.descEn : b.descKo}</div>
          </div>
        </button>`;
      }
      const cur = gLv(u.id);
      const next = cur + 1;
      const mx = gMaxLv(u);
      let titleHtml = upgName(u);
      let lvLabel = cur === 0 ? "NEW → Lv.1" : `Lv.${cur} → Lv.${next}${next === mx ? " (MAX)" : ""}`;
      let extraStyle = "";
      let iconColor = "#f8fafc";
      const SKILL_META = {
        turn_undead: { tag: "공격", col: null },
        black_hole:  { tag: "공격", col: "#f87171" },
        chain_turn:  { tag: "강화", col: "#38bdf8" },
        king_cd:     { tag: "패시브", col: "#fde047" },
        telekinesis: { tag: "패시브", col: "#f8fafc" },
        meditation:  { tag: "고급", col: "#4ade80" },
        angel_wing:  { tag: "전설", col: "#c084fc" },
        time_slow:   { tag: "신화", col: "#fde047" },
        red_sea:     { tag: "초월", col: "#f472b6" },
        titan:       { tag: "유일", col: "#2dd4bf" },
        enchant_acc: { tag: "패시브", col: "#f8fafc" },
        adv_spirit:  { tag: "패시브", col: "#f8fafc" },
        holy_walk:   { tag: "패시브", col: "#f8fafc" },
        immune_harm: { tag: "패시브", col: "#f8fafc" },
        rec_barrier: { tag: "패시브", col: "#f8fafc" },
      };
      const sm = SKILL_META[u.id] || { tag: "패시브", col: "#f8fafc" };
      if (u.id === "turn_undead") {
        const curT = TU_TIERS[Math.max(0, cur - 1)];
        const nxtT = TU_TIERS[Math.max(0, Math.min(7, next - 1))];
        iconColor = nxtT.color;
        titleHtml = `<span style="color:${nxtT.color};">${isKidsModeActive() ? T("[츄르]", "[Churu]") : T("[공격]", "[Attack]")} [${tuTierDisp(next - 1)}] ${(isKidsModeActive() || isPaladinChar() || isNokChar()) ? upgName(u) : T("턴 언데드", "Turn Undead")}</span>`;
        lvLabel = `[${tuTierDisp(cur - 1)}] → [${tuTierDisp(next - 1)}]${next === 8 ? " (MAX)" : ""}`;
        extraStyle = ` style="border-color:${nxtT.color};"`;
      } else {
        const col = sm.col || "#f8fafc";
        iconColor = col;
        titleHtml = `<span style="color:${col};">[${skillTagDisp(sm.tag)}] ${upgName(u)}</span>`;
        extraStyle = ` style="border-color:${col};"`;
      }
      return `<button class="choice-card ${u.kind}" type="button" data-id="${u.id}"${extraStyle}>
        <div class="c-badge">${upgradeIconHtml(u, iconColor)}</div>
        <div class="c-body">
          <div class="c-title"><span>${titleHtml}</span><span class="c-lv">${lvLabel}</span></div>
          <div class="c-desc">${upgDesc(u, next)}</div>
        </div>
      </button>`;
    }).join("");
    wrap.querySelectorAll(".choice-card").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        if (btn.dataset.diceBonus) {
          claimDiceBonusCard(diceBonusTierById(id));
        } else {
          const meta = UPGRADES.find(x => x.id === id);
          upgLv[id] = Math.min(gMaxLv(meta), gLv(id) + 1);
        }
        document.getElementById("levelScreen").classList.remove("open");
        syncHUD();
        if (pendingSkillBooks > 0) {
          pendingSkillBooks--;
          triggerUpgradeModal(true);
        } else if (pendingLevelUps > 0) {
          pendingLevelUps--;
          triggerUpgradeModal(false);
        } else {
          mode = "play";
        }
      });
    });
    document.getElementById("levelScreen").classList.add("open");
  }

  function triggerLevelUp() { triggerUpgradeModal(false); }

  // === v283: Heavy Metallic Dark-Gold Pixel-Style Casino Icons + WebAudio Casino Chimes ===
  function _casinoAudioCtx() {
    if (!window._casinoAC) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) window._casinoAC = new AC();
    }
    if (window._casinoAC && window._casinoAC.state === "suspended") {
      window._casinoAC.resume().catch(() => {});
    }
    return window._casinoAC;
  }
  function _tone(freq, dur, type = "triangle", vol = 0.08, delay = 0, slideTo = null) {
    if (!soundOn) return; // v325: casino/reward blips now respect the mute toggle
    const ac = _casinoAudioCtx();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    const lp = ac.createBiquadFilter(); // v325: gentle lowpass rounds brittle highs (keeps bells bright, removes harsh edge)
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(Math.min(4200, Math.max(1100, freq * 4.2)), t0);
    lp.Q.setValueAtTime(0.6, t0);
    osc.connect(lp); lp.connect(g); g.connect(ac.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  // === v610: 🔊 카지노 합성음(_tone) iOS HTMLAudio 경로 — iOS(_isIosAudio) 에서만 정적 WAV 재생 · 비 iOS 는 기존 _tone 합성 그대로 ===
  function _casinoIosPlay(name) {
    if (typeof _isIosAudio === "undefined" || !_isIosAudio || typeof _playIosHtmlSfx !== "function") return false;
    if (!soundOn) return true; // 음소거 — 원래 _tone 처럼 무음
    const cfg = (typeof UI_SFX_DEF !== "undefined" && UI_SFX_DEF[name]) || { vol: 1.0, gap: 0 };
    _playIosHtmlSfx(name, cfg);
    return true;
  }
  const casinoSfx = {
    spinStep(i) {
      const _spinKey = [0, 1, 2, 3, 2, 1][((i % 6) + 6) % 6]; // notes 와 동일한 피치 순환 (C5·E5·G5·C6·G5·E5)
      if (_casinoIosPlay("casinoSpin" + _spinKey)) return; // v610: iOS Safari — HTMLAudio 경로
      // Bright classic "띠로롱!" casino arpeggio bell notes (never harsh whip noise!)
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25];
      const f = notes[i % notes.length];
      _tone(f, 0.11, "triangle", 0.065, 0);
      _tone(f * 2, 0.08, "sine", 0.025, 0.01);
    },
    stop(idx) {
      if (_casinoIosPlay("casinoStop" + ((idx === 1 || idx === 2) ? idx : 0))) return; // v610: iOS Safari — HTMLAudio 경로 (392·493.88·587.33Hz)
      // Crisp weighted mechanical reel lock chime
      const base = [392.0, 493.88, 587.33][idx] || 440;
      _tone(base, 0.14, "triangle", 0.09, 0);
      _tone(base * 1.5, 0.10, "sine", 0.04, 0.02);
      _tone(120, 0.06, "square", 0.04, 0, 70);
    },
    reach() {
      if (_casinoIosPlay("casinoReach")) return; // v610: iOS Safari — HTMLAudio 경로
      // Exciting ascending casino "띠리링~!" tension bell
      [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => _tone(f, 0.18, "triangle", 0.075, k * 0.065));
    },
    miss() {
      if (_casinoIosPlay("casinoMiss")) return; // v610: iOS Safari — HTMLAudio 경로
      _tone(330, 0.18, "triangle", 0.07, 0, 196);
      _tone(246.9, 0.24, "sine", 0.055, 0.10, 146.8);
    },
    win() {
      if (_casinoIosPlay("casinoWin")) return; // v610: iOS Safari — HTMLAudio 경로
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, k) => {
        _tone(f, 0.24, "triangle", 0.085, k * 0.06);
        _tone(f * 1.5, 0.16, "sine", 0.03, k * 0.06 + 0.02);
      });
    },
    fakeRev() {
      if (_casinoIosPlay("casinoRev")) return; // v610: iOS Safari — HTMLAudio 경로
      // Dramatic reversal riser "띠로롱~ 팡!!"
      _tone(293.66, 0.45, "sawtooth", 0.045, 0, 880);
      [587.33, 739.99, 880, 1174.66].forEach((f, k) => _tone(f, 0.15, "triangle", 0.06, 0.08 + k * 0.07));
    },
    jackpot() {
      if (_casinoIosPlay("casinoJackpot")) return; // v610: iOS Safari — HTMLAudio 경로
      // Huge glittering casino coin-shower fanfare!
      const seq = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5, 1567.98];
      seq.forEach((f, k) => {
        _tone(f, 0.30, "triangle", 0.095, k * 0.075);
        _tone(f * 2, 0.20, "sine", 0.04, k * 0.075 + 0.015);
      });
    },
  };

  // Heavy dark-metallic rim + rich deep jewel SVG icons (pixel-crisp feel!)
  const SLOT_SYMS = {
    book3: {
      id: "book3", name: "스킬북", full: "스킬북 +3", prob: 30.00, col: "#60a5fa",
      img: "./assets/ws/slot/book3.jpg?v=325"
    },
    gbook5: {
      id: "gbook5", name: "황금북", full: "황금북 +5", prob: 10.00, col: "#fde047",
      img: "./assets/ws/slot/gbook5.jpg?v=325"
    },
    pot3: {
      id: "pot3", name: "하얀물약", full: "체력 +3", prob: 10.00, col: "#f1f5f9",
      img: "./assets/ws/slot/pot3.jpg?v=325"
    },
    skin3: {
      id: "skin3", name: "스킨권", full: "스킨권 +3", prob: 10.00, col: "#f472b6",
      img: "./assets/ws/slot/skin3.jpg?v=325"
    },
    hero: {
      id: "hero", name: "영웅템", full: "영웅 장비", prob: 4.00, col: "#f87171",
      img: "./assets/ws/slot/hero.jpg?v=325"
    },
    leg: {
      id: "leg", name: "전설템", full: "전설 장비", prob: 0.40, col: "#c084fc",
      img: "./assets/ws/slot/leg.jpg?v=325"
    },
    myth: {
      id: "myth", name: "신화템", full: "신화 장비", prob: 0.05, col: "#fde047",
      img: "./assets/ws/slot/myth.jpg?v=325"
    },
    jackpot: {
      id: "jackpot", name: "777", full: "1,000,000G!", prob: 1.00, col: "#facc15",
      img: "./assets/ws/slot/jackpot.jpg?v=325"
    },
    gold50: {
      id: "gold50", name: "50만G", full: "500,000G 당첨!", prob: 1.00, col: "#facc15",
      img: "./assets/ws/slot/kakao.jpg?v=325"
    },
    diamond: {
      id: "diamond", name: "다이아", full: "1,000만G!", prob: 0.10, col: "#38bdf8",
      img: "./assets/ws/slot/diamond.jpg?v=331"
    },
  };
  const SLOT_KEYS = Object.keys(SLOT_SYMS);
  const SLOT_TABLE = [
    { id: "miss",    prob: 33.45 },
    { id: "book3",   prob: 30.00 },
    { id: "gbook5",  prob: 10.00 },
    { id: "pot3",    prob: 10.00 },
    { id: "skin3",   prob: 10.00 },
    { id: "hero",    prob: 4.00  },
    { id: "leg",     prob: 0.40  },
    { id: "myth",    prob: 0.05  },
    { id: "jackpot", prob: 1.00  },
    { id: "gold50",  prob: 1.00  },
    { id: "diamond", prob: 0.10  },
  ];
  function rollSlotOutcome() {
    let r = Math.random() * 100;
    for (const row of SLOT_TABLE) {
      r -= row.prob;
      if (r <= 0) return row.id;
    }
    return "miss";
  }
  function drumHtml(centerId) {
    const idx = Math.max(0, SLOT_KEYS.indexOf(centerId));
    const topId = SLOT_KEYS[(idx - 1 + SLOT_KEYS.length) % SLOT_KEYS.length];
    const botId = SLOT_KEYS[(idx + 1) % SLOT_KEYS.length];
    const cell = (id, pos) => {
      const o = SLOT_SYMS[id] || SLOT_SYMS.book3;
      return `<div class="slot-cell ${pos}"><img class="slot-ico" src="${o.img}" alt="${o.name}" style="border-color:${o.col};" />${pos === "mid" ? `<span class="slot-lbl" style="border:1px solid ${o.col};color:${o.col};">${o.name}</span>` : ""}</div>`;
    };
    return `<div class="slot-drum">${cell(topId, "top")}${cell(centerId, "mid")}${cell(botId, "bot")}</div>`;
  }
  function grantRandomSlotGear(tier) {
    const sl = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
    const k = `${sl.id}_${tier}`;
    meta.inv = meta.inv && typeof meta.inv === "object" ? meta.inv : {};
    meta.inv[k] = (meta.inv[k] || 0) + 1;
    const tObj = TU_TIERS[tier] || TU_TIERS[3];
    return `${tObj.name} ${sl.name}`;
  }
  window._slotTestStats = { spins: 0, wins: 0, hist: [] };

  function openTreasureChest(forceId = null, forceFake = false) {
    mode = "level";
    const outcome = forceId || rollSlotOutcome();
    const isWin = outcome !== "miss";
    const isBigWin = ["hero", "leg", "myth", "jackpot", "gold50", "diamond"].includes(outcome);
    const doFakeout = isWin && (forceFake || (isBigWin && Math.random() < 0.65));
    let r1, r2, r3, fakeR3 = null;
    if (isWin) {
      r1 = r2 = r3 = outcome;
      if (doFakeout) {
        const idx = SLOT_KEYS.indexOf(outcome);
        fakeR3 = SLOT_KEYS[(idx + 1) % SLOT_KEYS.length]; // 1 slot off!
      }
    } else {
      const isReachMiss = Math.random() < 0.55;
      r1 = SLOT_KEYS[Math.floor(Math.random() * SLOT_KEYS.length)];
      if (isReachMiss) {
        r2 = r1;
        const others = SLOT_KEYS.filter(k => k !== r1);
        r3 = others[Math.floor(Math.random() * others.length)];
      } else {
        const others = SLOT_KEYS.filter(k => k !== r1);
        r2 = others[Math.floor(Math.random() * others.length)];
        r3 = SLOT_KEYS[Math.floor(Math.random() * SLOT_KEYS.length)];
      }
    }
    const isReach = (r1 === r2);

    const lvScreen = document.getElementById("levelScreen");
    const heading = document.getElementById("lvHeading");
    const wrap = document.getElementById("choicesWrap");
    heading.textContent = TEST_CHEST_MODE ? `🎰 슬롯 (${window._slotTestStats.spins + 1})` : "🎰 보물상자";
    resetChoicesWrap(wrap);
    wrap.innerHTML = `
      <div class="slot-cab" id="slotCab">
        <div class="slot-bulbs">${'<span class="slot-bulb"></span>'.repeat(11)}</div>
        <div style="text-align:center;"><span class="slot-banner" id="slotBanner" style="background:rgba(250,204,21,0.18);color:#fde047;border:1px solid rgba(253,224,71,0.45);">SPIN</span></div>
        <div class="slot-reels">
          <div class="slot-payline"></div>
          <div class="slot-reel spinning" id="sReel0">${drumHtml(SLOT_KEYS[0])}</div>
          <div class="slot-reel spinning" id="sReel1">${drumHtml(SLOT_KEYS[3])}</div>
          <div class="slot-reel spinning" id="sReel2">${drumHtml(SLOT_KEYS[6])}</div>
        </div>
        <div class="slot-status" id="slotStatus">♪ 띠로롱~</div>
        <div id="slotActions" style="margin-top:8px;"></div>
        ${TEST_CHEST_MODE ? `<div class="slot-hist" id="slotHist"></div>` : ""}
      </div>
    `;
    lvScreen.classList.add("open");

    const renderHist = () => {
      const hEl = document.getElementById("slotHist");
      if (!hEl) return;
      hEl.innerHTML = window._slotTestStats.hist.slice(0, 8).map(h =>
        `<span class="slot-chip" style="border-color:${h.col}55;color:${h.col};">${h.txt}</span>`
      ).join("");
    };
    renderHist();

    const reels = [0, 1, 2].map(i => document.getElementById(`sReel${i}`));
    const cab = document.getElementById("slotCab");
    const banner = document.getElementById("slotBanner");
    const status = document.getElementById("slotStatus");
    const stopped = [false, false, false];
    let tickIdx = 0;

    const spinTimer = setInterval(() => {
      tickIdx++;
      for (let i = 0; i < 3; i++) {
        if (!stopped[i] && reels[i]) {
          const rk = SLOT_KEYS[(tickIdx + i * 3) % SLOT_KEYS.length];
          reels[i].innerHTML = drumHtml(rk);
        }
      }
      casinoSfx.spinStep(tickIdx);
    }, 88);

    const finishReveal = () => {
      clearInterval(spinTimer);
      let resTitle = "", resCol = "#94a3b8", chipTxt = "꽝";
      if (!isWin) {
        cab?.classList.remove("reach");
        reels.forEach(el => el?.classList.add("miss-dim"));
        if (banner) { banner.textContent = "MISS"; banner.style.color = "#cbd5e1"; banner.style.background = "rgba(100,116,139,0.28)"; banner.style.borderColor = "rgba(148,163,184,0.4)"; }
        resTitle = isReach ? "아깝다! 꽝" : "꽝";
        resCol = "#94a3b8";
        chipTxt = "꽝";
        casinoSfx.miss();
        triggerJuice("fail", cab || document.querySelector("#slotCab"));
      } else {
        const sym = SLOT_SYMS[outcome];
        resCol = sym.col;
        chipTxt = sym.name;
        cab?.classList.add("jackpot");
        reels.forEach(el => { el?.classList.remove("reach-glow"); el?.classList.add("win-glow"); });
        if (banner) {
          banner.textContent = outcome === "jackpot" ? "777 JACKPOT" : outcome === "myth" ? "MYTHIC" : outcome === "gold50" ? "500,000G" : outcome === "diamond" ? "DIAMOND!" : (doFakeout ? "역전!" : "WIN");
          banner.style.color = "#0f172a"; banner.style.background = sym.col; banner.style.borderColor = "#fff";
        }
        if (outcome === "book3") {
          if (!TEST_CHEST_MODE) pendingSkillBooks += 3;
          resTitle = "스킬북 +3";
          casinoSfx.win();
        } else if (outcome === "gbook5") {
          if (!TEST_CHEST_MODE) pendingSkillBooks += 5;
          resTitle = "황금 스킬북 +5";
          casinoSfx.jackpot(); shake = Math.max(shake, 14);
        } else if (outcome === "pot3") {
          if (!TEST_CHEST_MODE) hp = Math.min(maxHp, hp + 3);
          resTitle = "체력 +3";
          casinoSfx.win();
        } else if (outcome === "skin3") {
          if (!TEST_CHEST_MODE) {
            meta.skinTickets = Math.max(0, Math.floor(Number(meta.skinTickets) || 0)) + 3;
            saveMetaLocal(); pushMetaToCloud();
          }
          resTitle = "스킨권 +3";
          casinoSfx.win();
        } else if (outcome === "hero" || outcome === "leg" || outcome === "myth") {
          const tierNum = outcome === "hero" ? 3 : outcome === "leg" ? 4 : 5;
          const gotName = TEST_CHEST_MODE ? `${TU_TIERS[tierNum].name} 장비` : grantRandomSlotGear(tierNum);
          if (!TEST_CHEST_MODE) { saveMetaLocal(); pushMetaToCloud(); }
          resTitle = `${gotName}`;
          casinoSfx.jackpot(); shake = Math.max(shake, tierNum === 5 ? 18 : 12);
        } else if (outcome === "jackpot") {
          if (!TEST_CHEST_MODE) {
            meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0)) + 1000000;
            saveMetaLocal(); pushMetaToCloud();
          }
          resTitle = "777 +1,000,000G";
          casinoSfx.jackpot(); shake = Math.max(shake, 22);
        } else if (outcome === "gold50") {
          if (!TEST_CHEST_MODE) {
            meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0)) + 500000;
            saveMetaLocal(); pushMetaToCloud();
          }
          resTitle = "500,000G 당첨!";
          casinoSfx.jackpot(); shake = Math.max(shake, 16);
        } else if (outcome === "diamond") {
          if (!TEST_CHEST_MODE) {
            meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0)) + 10000000;
            saveMetaLocal(); pushMetaToCloud();
            if (typeof recordLootRank === "function") recordLootRank("💎 1,000만 골드", 5, "보물상자");
          }
          resTitle = "💎 다이아 +10,000,000G!";
          casinoSfx.jackpot(); shake = Math.max(shake, 26);
        }
        triggerJuice(["leg", "myth", "jackpot", "gold50", "diamond"].includes(outcome) ? "bigwin" : "success", cab || document.querySelector("#slotCab"));
      }

      if (TEST_CHEST_MODE) {
        window._slotTestStats.spins++;
        if (isWin) window._slotTestStats.wins++;
        window._slotTestStats.hist.unshift({ txt: doFakeout ? `반전·${chipTxt}` : chipTxt, col: isWin ? resCol : "#94a3b8" });
        if (window._slotTestStats.hist.length > 10) window._slotTestStats.hist.pop();
        renderHist();
      } else {
        runSlotSpins++;
        if (isWin) runSlotWins++;
        runSlotHits[outcome] = (runSlotHits[outcome] || 0) + 1;
      }
      heading.textContent = TEST_CHEST_MODE
        ? `🎰 ${window._slotTestStats.spins}회 · 당첨 ${window._slotTestStats.wins}`
        : (isWin ? `🎰 ${SLOT_SYMS[outcome].name}` : "🎰 꽝");

      if (status) {
        status.innerHTML = `<span style="color:${resCol};">${resTitle}</span>`;
      }
      syncHUD();

      const act = document.getElementById("slotActions");
      if (!act) return;
      if (TEST_CHEST_MODE) {
        act.innerHTML = `
          <button class="play-btn" id="slotSpinAgainBtn" type="button" style="width:100%;margin-bottom:6px;">🔁 다시 돌리기</button>
          <div style="display:flex;gap:6px;">
            <button class="ghost-btn" id="slotFakeTestBtn" type="button" style="flex:1;padding:7px 4px;font-size:10.5px;">⚡ 반전 보기</button>
            <button class="ghost-btn" id="slotBackBtn" type="button" style="flex:1;padding:7px 4px;font-size:10.5px;">← 본게임</button>
          </div>
        `;
        document.getElementById("slotSpinAgainBtn")?.addEventListener("click", () => openTreasureChest());
        document.getElementById("slotFakeTestBtn")?.addEventListener("click", () => {
          const picks = ["jackpot", "myth", "leg", "gold50", "diamond"];
          openTreasureChest(picks[Math.floor(Math.random() * picks.length)], true);
        });
        document.getElementById("slotBackBtn")?.addEventListener("click", () => {
          location.href = location.pathname;
        });
        return;
      }

      act.innerHTML = `<button class="play-btn" id="chestOkBtn" type="button" style="width:100%;">확인</button>`;
      document.getElementById("chestOkBtn")?.addEventListener("click", () => {
        lvScreen.classList.remove("open");
        mode = "play"; syncHUD();
        if (pendingSkillBooks > 0) { pendingSkillBooks--; triggerUpgradeModal(true); }
        else if (pendingLevelUps > 0) { pendingLevelUps--; triggerUpgradeModal(false); }
      });
    };

    const stopReel = (idx, symId) => {
      stopped[idx] = true;
      if (reels[idx]) {
        reels[idx].classList.remove("spinning");
        reels[idx].classList.remove("stopped");
        void reels[idx].offsetWidth;
        reels[idx].classList.add("stopped");
        reels[idx].innerHTML = drumHtml(symId);
      }
      casinoSfx.stop(idx);
    };

    setTimeout(() => stopReel(0, r1), 680);
    setTimeout(() => {
      stopReel(1, r2);
      if (isReach) {
        cab?.classList.add("reach");
        reels[2]?.classList.add("reach-glow");
        if (banner) { banner.textContent = "REACH!"; banner.style.color = "#0f172a"; banner.style.background = "#fde047"; }
        if (status) status.innerHTML = `<span style="color:#fde047;">리치!</span>`;
        casinoSfx.reach();
      }
    }, 1300);

    const r3StopAt = isReach ? 2380 : 1850;
    setTimeout(() => {
      if (doFakeout) {
        stopReel(2, fakeR3);
        cab?.classList.remove("reach");
        reels[2]?.classList.remove("reach-glow");
        reels[2]?.classList.add("miss-dim");
        if (banner) { banner.textContent = "MISS...?"; banner.style.color = "#cbd5e1"; banner.style.background = "rgba(100,116,139,0.28)"; }
        if (status) status.innerHTML = `<span style="color:#94a3b8;">꽝...?</span>`;
        casinoSfx.miss();
        setTimeout(() => {
          if (banner) { banner.textContent = "한 칸 더!"; banner.style.color = "#0f172a"; banner.style.background = "#fb7185"; }
          if (status) status.innerHTML = `<span style="color:#fde047;">잠깐!!</span>`;
          cab?.classList.add("fakeout");
          cab?.classList.add("reach");
          reels[2]?.classList.remove("miss-dim");
          reels[2]?.classList.add("reach-glow");
          reels[2]?.classList.add("spinning");
          stopped[2] = false;
          casinoSfx.fakeRev();
          setTimeout(() => {
            stopReel(2, r3);
            finishReveal();
          }, 920);
        }, 760);
      } else {
        stopReel(2, r3);
        finishReveal();
      }
    }, r3StopAt);
  }
  function showBossRewardModal() {
    mode = "level";
    sfx.lvup();
    // v407: 🐾 자녀 모드 중간보스 보상 문구 (제목·4종 카드 이름/설명) — 일반·랭크 문구는 100% 그대로
    const _bossKids = isKidsModeActive();
    document.getElementById("lvHeading").textContent = _bossKids ? T("아기 맹수 배불리기 완료! 선물 고르기", "Baby Wildcat Full! Pick a Gift") : T("보스 격파! 확정 스펙업", "Boss Defeated! Guaranteed Upgrade");
    const rewards = [
      { id: "hp",     name: _bossKids ? T("하트 +1 & 가득 충전", "Heart +1 & Full Refill") : T("최대 체력 +1 & 전체 회복", "Max HP +1 & Full Heal"), desc: _bossKids ? T("최대 하트가 늘어나고 전부 채워져요!", "Increase max hearts and fill them all!") : T("최대 하트 증가 및 모든 체력 회복", "Increase max hearts and heal to full"), icon: "♥", col: "#f87171" },
      { id: "spd",    name: _bossKids ? T("츄르투척 더 빠르게!", "Faster Churu Throws!") : T("시전 속도 대폭 상승", "Cast Speed Up (Large)"),      desc: _bossKids ? T("이번 판 동안 츄르를 더 빠르게 팡팡!", "Throw Churu much faster this run!") : isPaladinChar() ? T("홀리 스피어 시전 속도 영구 대폭 상승", "Permanently boosts Holy Spear cast speed") : T("턴 언데드 시전 속도 영구 대폭 상승", "Permanently boosts Turn Undead cast speed"), icon: "⚡", col: "#fde047" },
      { id: "move",   name: _bossKids ? T("발걸음 더 가볍게!", "Lighter Footsteps!") : T("이동 속도 대폭 상승", "Move Speed Up (Large)"),      desc: _bossKids ? T("이번 판 동안 더 빠르게 총총!", "Move much faster this run!") : T("캐릭터 이동 속도 영구 대폭 상승", "Permanently boosts character move speed"), icon: "👟", col: "#4ade80" },
      { id: "books3", name: _bossKids ? T("간식 선물상자 3개!", "3 Treat Gift Boxes!") : T("스킬북 3개 획득", "Gain 3 Skill Books"),          desc: _bossKids ? T("스킬 고르기 창이 연속 3번 열려요!", "3 skill picks in a row!") : T("스킬 선택창 연속 3회 획득", "3 skill selections in a row"), icon: "📘", col: "#60a5fa" },
    ];
    const wrap = document.getElementById("choicesWrap");
    resetChoicesWrap(wrap);
    wrap.innerHTML = rewards.map(r => `
      <button class="choice-card skill" type="button" data-rid="${r.id}" style="border-color:${r.col};">
        <div class="c-badge"><span>${T("보상", "Reward")}</span><span style="font-size:14px;color:${r.col};">${r.icon}</span></div>
        <div class="c-body">
          <div class="c-title"><span style="color:${r.col};">${r.name}</span><span class="c-lv">${T("확정", "Guaranteed")}</span></div>
          <div class="c-desc">${r.desc}</div>
        </div>
      </button>
    `).join("");
    wrap.querySelectorAll(".choice-card").forEach(btn => {
      btn.addEventListener("click", () => {
        const rid = btn.dataset.rid;
        if (rid === "hp") { maxHp++; hp = maxHp; }
        else if (rid === "spd") { bossSpdBonus += 0.20; }
        else if (rid === "move") { bossMoveBonus += 0.20; }
        else if (rid === "books3") {
          pendingSkillBooks += 3;
          texts.push({ x: player.x, y: player.y - 44, txt: "스킬북 +3", color: "#fca5a5", life: 0.9, maxLife: 0.9, size: 15 });
        }
        document.getElementById("levelScreen").classList.remove("open");
        syncHUD();
        if (pendingSkillBooks > 0) {
          pendingSkillBooks--;
          triggerUpgradeModal(true);
        } else if (pendingLevelUps > 0) {
          pendingLevelUps--;
          triggerUpgradeModal(false);
        } else {
          mode = "play";
        }
      });
    });
    document.getElementById("levelScreen").classList.add("open");
  }

  const kingMaxCd = () => { const _palCdMul = (!isKidsModeActive() && isPaladinChar()) ? 2 : 1; if (!isKidsModeActive() && isNokChar()) return nokStormCdAt(gLv("king_cd") || 1); return Math.max(1, Math.round((55 - Math.max(0, Math.min(45, gLv("king_cd")) - 1)) * _palCdMul * bootCdr() * eqCdr() * skinCdr() * kidsChuruCdr() * 10) / 10); }; // v479: 🛡️ 꿀밍 전용 '디바인 저지먼트' 쿨 ×2 (Lv.1 110초 → Lv.45 22초 · 기존 쿨감 배수 유지 · 마법사 3캐릭·집사 모드 무변경 · v405 kidsChuruCdr() 자녀 모드 치즈 츄르만 0.65) · v586: 🪶 녹 '깃털 폭풍' 30초 → 10초 (레벨당 -1초 · 최소 10초 · 쿨감 적용)
  // === v586: 🪶 녹 전용 스킬 쿨타임 헬퍼 (전부 쿨감 신발·장비·스킨 적용) ===
  const nokCdCalc = (base) => Math.round(base * bootCdr() * eqCdr() * skinCdr() * 10) / 10;
  const nokStormCdAt = (lv) => Math.round(Math.max(NOK_STORM_CD_MIN, NOK_STORM_CD_MAX - (Math.max(1, Math.min(NOK_STORM_MAX_LV, lv)) - 1)) * bootCdr() * eqCdr() * skinCdr() * 10) / 10; // 깃털 폭풍: Lv.1 30초 → Lv.21 10초
  const nokRecallMaxCd = () => nokCdCalc(NOK_RECALL_CD); // 깃털 거두기 50초
  const nokSnareMaxCd = () => nokCdCalc(NOK_SNARE_CD);   // 날개 올가미 50초
  const nokGaleMaxCd = () => nokCdCalc(NOK_GALE_CD);     // 바람의 질주 60초 (v636: 50 → 60)
  const nokPlumeMaxCd = () => nokCdCalc(NOK_PLUME_CD);   // 시조의 깃 80초 (v636: 60 → 80)
  const fmtCd = v => (Math.round(Number(v) * 10) / 10).toFixed(1).replace(/\.0$/, "");
  const sigMaxCd  = () => { const _sid = curChar().id; const _base = _sid === "lib" ? 60 : _sid === "kwon" ? 40 : _sid === "nok" ? NOK_SIG_BASE_CD : 80; return Math.round(_base * bootCdr() * eqCdr() * skinCdr()); }; // v561: 시그니처 기본 쿨 — 도서관(미러 이미지) 60초 · 권진아(스톱) 40초 · 애(앱솔루트 배리어) 80초 (기존 50/50/100) · v583: 녹(깃털 스텝 대쉬) · v604: 8초 (아이오니아 ×0.70 → 5.6 → 반올림 6초) · v636: 10초 (아이오니아 ×0.70 → 7초)
  const pickupRadius = () => 44 + gLv("telekinesis") * 42; // Lv.0=44 -> Lv.10=464px!
  function addExp(amt) {
    const testExp = (typeof meta === "object" && meta && meta.godExp) ? 1000 : 1;
    exp += amt * expMul() * testExp;
    while (exp >= expNeed(lv)) {
      exp -= expNeed(lv);
      lv++;
      pendingLevelUps++;
      if (lvDelayTimer <= 0 && mode === "play") {
        lvDelayTimer = 1.4;
        sfx.lvup();
        texts.push({ x: player.x, y: player.y - 62, txt: "LEVEL UP!", color: "#fef08a", life: 1.45, maxLife: 1.45, size: 28 });
        pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 86, life: 0.55, maxLife: 0.55, color: "#fef08a" });
      }
    }
  }

  // Cast single Turn Undead whip ("휘리릭~ 팡!" golden line)
  function castOneTurn(excludeId = null) {
    if (!mobs.length) return false;
    // v474: 🛡️ 꿀밍(성기사)은 기본 사거리 120px (v497: 마법사 3캐릭 기본 사거리 340px → 320px) · v583: 법사 3인 320 → 310px · 🪶 녹 350px (원거리)
    const _castRange = isPaladinChar() ? PALADIN_BASE_RANGE : isNokChar() ? NOK_BASE_RANGE : WIZARD_BASE_RANGE;
    // Choose nearest enemy in range (generous so it always feels active!)
    let best = null, bestD = _castRange;
    for (const m of mobs) {
      if (excludeId != null && m.id === excludeId && mobs.length > 1) continue;
      const d = Math.hypot(m.x - player.x, m.y - player.y);
      if (d < bestD) { bestD = d; best = m; }
    }
    if (!best) return false;

    player.facing = best.x >= player.x ? 1 : -1;
    player.castAnim = 0.22;
    if (excludeId === null) charPoseIdx = (charPoseIdx + 1) % 3; // v632: ⚔️ 기본 캐릭터 4인 3포즈 공격 모션 순환 — 자동 공격 1회마다 +1 (cast1 → cast2 → cast3 … · 초기 2 = idle, 첫 공격 cast1 · 분신·다중 타깃 추가 시전은 같은 포즈 유지)
    const hit = Math.random() < turnChance();
    sfx.basicAttack(curChar().id); // v639: 🎆 캐릭터별 기본 공격 사운드 (꿀밍 금속 성광 · 권진아 황금 시계 · 애 크리스탈 · 도서관 비전 · 녹 바람; 집사 모드는 기존 츄르 투척 유지)

    // v518: 🛡️ 꿀밍 홀리 스피어 레벨별(Lv.1~8) 성광 이펙트 — 현재 턴 언데드(=홀리 스피어) 레벨을 함께 전달
    const palLv = Math.max(1, Math.min(8, Number(upgLv.turn_undead) || 1));
    // Whip directly wraps the monster's body:
    // 0 ~ 0.16s "휘리릭" spiral climb, 0.16 ~ 0.30s suspense beat, 0.30s "팡!" burst
    whips.push({
      tx: best.x, ty: best.y - 14,
      targetId: best.id,
      hit,
      t: 0,
      wrapDur: 0.16,
      holdEnd: 0.30,
      dur: 0.42,
      resolved: false,
      isChain: false,
      seed: Math.random() * Math.PI * 2,
      // v472: 🛡️ 꿀밍 — 황금 성창(Holy Spear) 연출 플래그 (다른 캐릭은 미포함 → 기존 연출 100% 동일)
      ...(isPaladinChar() ? { pal: true, spear: true, palLv, sx: player.x, sy: player.y - 24 } : {}),
      // v404: 자녀 모드 전용 — 빙글빙글 츄르 투척의 출발점(시전자) (일반·랭크에는 미포함 → 기존 로직 100% 동일)
      ...(isKidsModeActive() ? { ox: player.x, oy: player.y - 24, kidsSpin: 1 } : {}),
    });
    // v487: 🛡️ 꿀밍 홀리 스피어 — 사거리(120px) 끝까지 휙! 뻗는 황금 성창 궤적 (마법사 3캐릭·집사 모드 100% 무변경)
    if (!isKidsModeActive() && isPaladinChar()) {
      const _sx = player.x, _sy = player.y - 12;
      pops.push({ spearArc: true, x: _sx, y: _sy, ang: Math.atan2((best.y - 14) - _sy, best.x - _sx), r: PALADIN_BASE_RANGE, palLv, life: 0.25, maxLife: 0.25 });
    }
    // v639: 🎆 캐릭터별 기본 공격 궤적 업그레이드 — 꿀밍 금빛+백색 코어 스파크 · 권진아 황금 시간 투사체 · 애 청록 크리스탈 · 도서관 오렌지 비전 불꽃 (판정·밸런스 무변경 · 연출 팝만 추가)
    if (!isKidsModeActive()) {
      const _fxCid = curChar().id;
      const _fsx = player.x + (player.facing || 1) * 10, _fsy = player.y - 22;
      if (_fxCid === "paladin") {
        const _ang = Math.atan2((best.y - 14) - _fsy, best.x - _fsx);
        for (let i = 0; i < 3; i++) {
          pops.push({ kind: "starDust", x: _fsx + Math.cos(_ang) * (8 + i * 10) + (Math.random() - 0.5) * 6, y: _fsy + Math.sin(_ang) * (8 + i * 10) + (Math.random() - 0.5) * 6, vx: Math.cos(_ang + (Math.random() - 0.5) * 1.2) * (110 + i * 30), vy: Math.sin(_ang + (Math.random() - 0.5) * 1.2) * (110 + i * 30), size: 2.6 + i * 0.5, color: i === 0 ? "#fffbeb" : "#fde68a", life: 0.22 + i * 0.03, maxLife: 0.3 });
        }
        pops.push({ kind: "crossSpark", x: _fsx + Math.cos(_ang) * 24, y: _fsy + Math.sin(_ang) * 24, size: 11, color: "#fffbeb", glow: "holyWhite32", rot: _ang, spin: 3, life: 0.2, maxLife: 0.2 });
      } else {
        emitCharCastProjectile(_fxCid, _fsx, _fsy, best.x, best.y - 14);
      }
    }
    return best.id;
  }

  function triggerChainTurn(ox, oy, excludeId) {
    if (gLv("chain_turn") <= 0) return;
    // Pick min~max closest enemies near the popped mob (Lv.1: 2~4 -> Lv.50: 8~40!)
    const clv = Math.max(1, gLv("chain_turn"));
    const minChain = 2 + Math.floor(((clv - 1) / 49) * 1);
    const maxChain = 4 + Math.round(((clv - 1) / 49) * 29);
    const chainCnt = minChain + Math.floor(Math.random() * (maxChain - minChain + 1));
    const cands = mobs
      .filter(m => m.id !== excludeId)
      .map(m => ({ m, d: Math.hypot(m.x - ox, m.y - oy) }))
      .filter(x => x.d < ((!isKidsModeActive() && isPaladinChar()) ? PALADIN_CHAIN_RANGE : 270)) // v481: 🛡️ 꿀밍 체인 사거리 135px · 마법사 3캐릭·집사 모드 270px
      .sort((a, b) => a.d - b.d)
      .slice(0, chainCnt);
    if (cands.length > 0) {
      texts.push({ x: ox, y: oy - 38, txt: `CHAIN x${cands.length}!`, color: "#fde047", life: 0.65, maxLife: 0.65, size: 15 });
    }
    const _kidsChain = isKidsModeActive(); // v404: 자녀 모드 — 번개줄 대신 행복한 고양이 → 다음 고양이로 츄르가 줄줄이 날아간다
    const _palChainLv = Math.max(1, Math.min(8, Number(upgLv.turn_undead) || 1)); // v518: 체인 성창도 현재 홀리 스피어 레벨 반영
    for (const { m } of cands) {
      const hit = Math.random() < turnChance();
      // Longer, clearer tier-colored bolt flash from popped mob to chained target
      if (!_kidsChain) pops.push({ bolt: true, x1: ox, y1: oy - 14, x2: m.x, y2: m.y - 14, life: 0.32, maxLife: 0.32, color: isPaladinChar() ? "#fde047" : curTuTier().color });
      whips.push({
        tx: m.x, ty: m.y - 14,
        targetId: m.id,
        hit,
        t: 0,
        wrapDur: 0.14,
        holdEnd: 0.25,
        dur: 0.36,
        resolved: false,
        isChain: true,
        seed: Math.random() * Math.PI * 2,
        ...(isPaladinChar() ? { pal: true, spear: true, palLv: _palChainLv, sx: ox, sy: oy - 14 } : {}),
        ...(_kidsChain ? { ox: ox, oy: oy - 14, kidsSpin: 1 } : {}),
      });
    }
  }

  function resolveWhip(w) {
    const idx = mobs.findIndex(m => m.id === w.targetId);
    if (idx === -1) return;
    const m = mobs[idx];
    if (w.hit) {
      const tier = curTuTier();
      const sc = tier.scale;
      // v471: 🐾 집사 모드 대왕 츄르 파티 — 즉사 대신 피통 기반 데미지(일반 츄르의 2배). 일반·랭크는 기존 즉사 경로 그대로!
      const _kKingWhip = isKidsModeActive() && !!w.isKing;
      // v405: 🍢 자녀 모드 일반 고양이 — 한 방에 사라지지 않고 만족도 게이지(0→100%)가 차오른다 (보스는 기존 보스 HP 바)
      const _kCat = isKidsModeActive() && !m.isBoss && !m.isFinal && !_kKingWhip; // v471: 대왕 츄르 파티는 만족도 즉사 대신 피통 데미지
      if (_kCat) {
        const _kMax = kidsChuruMaxHits();
        m.churuMax = _kMax;
        m.churuFill = w.isKing ? _kMax : Math.min(_kMax, (m.churuFill || 0) + 1); // 대왕 츄르 파티는 한 방에 100%!
        m.hitFlash = 0.16;
        m.churuBump = 0.28;
        if (m.churuFill < _kMax) {
          kidsChuruFillPop(m.x, m.y - 30);
          try { playSfxWav("pop"); } catch (e) {}
          texts.push({ x: m.x, y: m.y - 32, txt: "냠!", color: "#fef08a", life: 0.45, maxLife: 0.45, size: 12 });
          syncHUD();
          if (!w.isChain && Math.random() < chainChance()) {
            triggerChainTurn(m.x, m.y, m.id);
          }
          return;
        }
        // 만족 100%! — 하트 퐁 + churu_happy + 행복하게 사라짐 (+ 골드 드랍 확률 · 마리 +1)
        sfxTuKill();
        kidsHeartBurst(m.x, m.y - 16, w.isKing ? 9 : 6, sc, !!w.isKing);
        m.hp = 0;
      } else if (!_kKingWhip) {
      sfxTuKill();
      if (isKidsModeActive()) {
        // v404: 자녀 모드 보스 — 하트·반짝이 퐁! (일반·랭크의 사각 파편 버스트는 아래에서 그대로)
        kidsHeartBurst(m.x, m.y - 16, (m.isBoss || w.isKing) ? 9 : 6, sc, !!w.isKing);
      } else {
      // Crisp pixel burst scaled & colored by Turn Undead tier!
      // v473: 🛡️ 꿀밍(성기사) — 홀리 스피어 Lv.1~8 전 단계 황금·순백 파편/성광 링으로 통일 (마법사 턴 언데드 등급색 섞임 제거)
      const _palFx = isPaladinChar() || !!w.pal;
      const bodyCol = _palFx ? "#fffbeb" : (m.kind === "zombie" ? "#86efac" : m.isBoss ? "#fca5a5" : "#e5e7eb");
      const burstCnt = Math.round((m.isBoss ? 14 : 11) * (0.85 + sc * 0.25));
      for (let i = 0; i < burstCnt; i++) {
        const ang = (Math.PI * 2 * i) / burstCnt + Math.random() * 0.3;
        const sp = (68 + Math.random() * 78) * (0.85 + sc * 0.22);
        pops.push({
          x: m.x, y: m.y - 16,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          size: Math.round((i % 3 === 0 ? 6 : i % 3 === 1 ? 5 : 4) * (0.8 + sc * 0.22)),
          color: _palFx ? (i % 3 === 0 ? "#fde047" : i % 3 === 1 ? "#fffbeb" : "#facc15") : (i % 3 === 0 ? tier.color : i % 3 === 1 ? "#ffffff" : bodyCol),
          life: 0.28 + Math.random() * 0.1, maxLife: 0.38,
        });
      }
      pops.push({ ring: true, x: m.x, y: m.y - 16, r: 8 * sc, maxR: (m.isBoss ? 48 : 34) * sc, life: 0.22, maxLife: 0.22, color: _palFx ? "#fde047" : tier.color });
      // v639: 🎆 캐릭터별 기본 공격 적중 임팩트 (꿀밍 십자 성광 히트 팝 · 권진아 시계 눈금 · 애 크리스탈 파편 · 도서관 별가루) — 연출 팝만 추가
      emitCharHitImpact(curChar().id, m.x, m.y - 16);
      }
      }

      let dmg;
      if (_kKingWhip) {
        // v471: 🐾 집사 모드 대왕 츄르 파티 — 즉사 없이 피통 기반 데미지 (기존 일반 턴언데드 데미지의 2배 · 보스 포함)
        dmg = +(curTuTier().lv * blessDmgMul() * 2).toFixed(1);
        m.hp -= dmg;
        m.hitFlash = 0.14;
        texts.push({ x: m.x + (Math.random() - 0.5) * 18, y: m.y - (m.isBoss ? 42 : 32), txt: `-${dmg}`, color: m.isBoss ? "#fde047" : "#f9a8d4", life: 0.55, maxLife: 0.55, size: m.isBoss ? 15 : 13 });
        kidsHeartBurst(m.x, m.y - 16, 9, sc, true); // 기존 츄르 하트 퐁
        if (m.hp > 0) {
          // 생존 — 기존 츄르 하트·살짝 연출만 남기고 유지
          m.churuBump = 0.28;
          kidsChuruFillPop(m.x, m.y - 30);
          try { playSfxWav("pop"); } catch (e) {}
          syncHUD();
          if (!w.isChain && Math.random() < chainChance()) {
            triggerChainTurn(m.x, m.y, m.id);
          }
          return;
        }
        sfxTuKill(); // m.hp <= 0일 때만 처치 — 아래 기존 킬 처리(경험치·드랍·보스 격파)를 그대로 재사용
      } else {
      dmg = m.isBoss ? tier.lv : 1;
      if (titanTimer > 0 && (m.isBoss || m.isShield)) {
        dmg = Math.max(dmg + 1, Math.round(dmg * 1.5));
      }
      if (m.isBoss && blessLv() > 0) {
        dmg = Math.max(dmg, +(dmg * blessDmgMul()).toFixed(1));
      }
      m.hp -= dmg;
      if (m.isBoss) {
        texts.push({ x: m.x + (Math.random() - 0.5) * 18, y: m.y - 36, txt: `-${dmg}`, color: isPaladinChar() ? "#fde047" : tier.color, life: 0.55, maxLife: 0.55, size: 14 + tier.lv });
      } else if (m.isShield && m.hp > 0) {
        texts.push({ x: m.x, y: m.y - 34, txt: `방어 ${m.hp}/${m.maxHp}`, color: "#67e8f9", life: 0.45, maxLife: 0.45, size: 11 });
      }
      m.hitFlash = 0.16;
      }
      if (m.hp <= 0) {
        const mx = m.x, my = m.y, mid = m.id;
        mobs.splice(idx, 1);
        kills++;
        try { kidsRandomCatCapture(mx, my); } catch (e) {} // v534: 🐾 집사 모드 랜덤 고양이 포획 (1/5,000 · 집사 전용 가드)
        if (m.isGoblin) {
          // Instant unmissable jackpot explosion!
          sfx.clear();
          shake = Math.max(shake, 11);
          pops.push({ ring: true, x: mx, y: my - 18, r: 10, maxR: 110, life: 0.58, maxLife: 0.58, color: "#fde047" });
          const totalFrags = 50 + Math.floor(Math.random() * 51); // 50~100 fragments!
          talismanFrags += totalFrags;
          const books = Math.random() < 0.15 ? 3 : (Math.random() < 0.5 ? 2 : 1); // 1~2 (15% jackpot 3!)
          pendingSkillBooks += books;
          const gotPotion = Math.random() < 0.50;
          if (gotPotion) {
            if (potions.length >= 16) potions.shift();
            potions.push({ x: mx, y: my, bob: Math.random() * 6.28 });
          }
          addExp(m.exp);
          syncHUD();
          showToast(`🎉 황금 고블린 대박! 조각 +${totalFrags} · 스킬북 +${books}${gotPotion ? " · 물약!" : ""}`);
          texts.push({ x: mx, y: my - 42, txt: `조각 +${totalFrags}!`, color: "#fde047", life: 1.4, maxLife: 1.4, size: 18 });
          texts.push({ x: mx, y: my - 64, txt: `스킬북 +${books}!`, color: "#fca5a5", life: 1.4, maxLife: 1.4, size: 16 });
          // Celebratory 1.1s delay before opening skill book modal (no accidental tap!)
          if (mode === "play" && pendingSkillBooks > 0) {
            lvDelayTimer = Math.max(lvDelayTimer, 1.1);
          }
        } else if (m.isBoss) {
          texts.push({ x: mx, y: my - 34, txt: m.isFinal ? "CLEAR!" : "보스 격파!", color: "#fef08a", life: 1.0, maxLife: 1.0, size: 17 });
          // Every boss (3~18m): 0.1% Mythic, 1% Legend, 10% Heroic (total 11.1%)
          const bRoll = Math.random();
          if (!isKidsModeActive() && bRoll < 0.111) { // v402: 자녀 모드에서는 장비 드랍 없음
            const sl = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
            const tr = bRoll < 0.001 ? 5 : (bRoll < 0.011 ? 4 : 3);
            const tObj = TU_TIERS[tr] || TU_TIERS[3];
            if (m.isFinal) {
              // Auto-loot final boss gear so finishGame(true) never skips it!
              addInv(sl.id, tr, 1);
              saveMetaLocal();
              if (typeof pushCloudMeta === "function") pushCloudMeta();
              if (typeof recordLootRank === "function") recordLootRank(sl.name, tr, "최종보스");
              texts.push({ x: mx, y: my - 56, txt: `🎁 [${tObj.name}] ${sl.name}!`, color: tObj.color, life: 2.0, maxLife: 2.0, size: 15 });
            } else {
              drops.push({ type: "gear", slotId: sl.id, slotName: sl.name, tier: tr, src: "보스드랍", x: mx, y: my + 8, bob: Math.random() * 6.28 });
              texts.push({ x: mx, y: my - 54, txt: `✨ [${tObj.name}] ${sl.name} 드랍!`, color: tObj.color, life: 1.6, maxLife: 1.6, size: 14 });
            }
          }
          if (m.isFinal) {
            mode = "clearing";
            clearingTimer = 2.0;
            joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
            shake = 12;
            sfx.clear();
            texts.push({ x: player.x, y: player.y - 52, txt: "CLEAR!", color: "#fef08a", life: 2.0, maxLife: 2.0, size: 28 });
            return;
          }
          addExp(m.exp);
          if (!m.isFinal) {
            bossKills = Math.min(6, bossKills + 1);
            lastBossTime = Math.round(elapsed * 10) / 10; // v361: 중간보스 처치 시각 기록
            pendingBossRewards++;
            if (bossDelayTimer <= 0) bossDelayTimer = 1.1;
            sfx.lvup();
            texts.push({ x: player.x, y: player.y - 60, txt: "BOSS CLEAR!", color: "#fde047", life: 1.2, maxLife: 1.2, size: 22 });
            pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 88, life: 0.55, maxLife: 0.55, color: "#fde047" });
          }
        } else {
          addExp(m.exp);
          // Regular mob lottery gear drop (Heroic+ only): 1/10,000 Heroic, 1/100,000 Legend, 1/1,000,000 Mythic!
          const gr = Math.random();
          if (!isKidsModeActive() && gr < 0.000111) { // v402: 자녀 모드에서는 장비 드랍 없음
            const tr = gr < 0.000001 ? 5 : (gr < 0.000011 ? 4 : 3);
            const sl = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
            const tObj = TU_TIERS[tr] || TU_TIERS[3];
            drops.push({ type: "gear", slotId: sl.id, slotName: sl.name, tier: tr, x: mx, y: my + 6, bob: Math.random() * 6.28 });
            texts.push({ x: mx, y: my - 48, txt: `✨ [${tObj.name}] ${sl.name}!`, color: tObj.color, life: 1.6, maxLife: 1.6, size: 14 });
          }
          // 5% chance to drop Gold Coins (~100,000G total per 18-min clear!) — v367: ranked drops gold too (same 1x as normal)
          if (Math.random() < (isKidsModeActive() ? 0.10 : 0.05)) { // v408: kids 2x drop chance
            const gSt = Math.min(5, curStageIdx());
            const gRanges = [[140, 280], [252, 420], [350, 560], [448, 700], [560, 910], [700, 1120]];
            const [glo, ghi] = gRanges[gSt];
            const gamt = Math.round((glo + Math.random() * (ghi - glo)) * goldMul());
            if (Math.random() < 0.001) {
              trimDrops(62);
              for (let gi = 0; gi < 30; gi++) {
                const ga = (gi / 30) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
                const gd = 18 + Math.random() * 68;
                drops.push({ type: "gold", amt: Math.round((glo + Math.random() * (ghi - glo)) * goldMul()), x: mx + Math.cos(ga) * gd, y: my + Math.sin(ga) * gd * 0.78, bob: Math.random() * 6.28 });
              }
              pops.push({ ring: true, x: mx, y: my, r: 10, maxR: 86, life: 0.55, maxLife: 0.55, color: "#fde047" });
              texts.push({ x: mx, y: my - 46, txt: "💰 골드 폭발 ×30!!", color: "#fde047", life: 1.5, maxLife: 1.5, size: 17 });
              if (sfx.lvup) sfx.lvup();
            } else {
              trimDrops(56);
              drops.push({ type: "gold", amt: gamt, x: mx + (Math.random() - 0.5) * 18, y: my + (Math.random() - 0.5) * 12, bob: Math.random() * 6.28 });
            }
          }
          // 22% chance to drop green stone Talisman Fragments (scales up by dungeon stage!)
          if (!isKidsModeActive() && Math.random() < 0.04) { // v402: 자녀 모드 탈리스만 조각 드랍 없음
            const stIdx = Math.min(5, curStageIdx());
            const ranges = [[16, 33], [23, 39], [28, 49], [33, 61], [39, 67], [49, 77]];
            const [lo, hi] = ranges[stIdx];
            const amt = lo + Math.floor(Math.random() * (hi - lo + 1));
            trimDrops(45);
            drops.push({ type: "frag", amt, x: mx + (Math.random() - 0.5) * 14, y: my + (Math.random() - 0.5) * 10, bob: Math.random() * 6.28 });
          }
          // 0.25% chance to drop a red Skill Book on ground (tightened so books stay exciting!)
          if (Math.random() < 0.0025) {
            drops.push({ type: "book", x: mx + (Math.random() - 0.5) * 16, y: my + (Math.random() - 0.5) * 12, bob: Math.random() * 6.28 });
            texts.push({ x: mx, y: my - 32, txt: "스킬북 드랍!", color: "#fca5a5", life: 0.9, maxLife: 0.9, size: 13 });
          }
          // 0.2% chance to drop a Clear White Potion on ground (heals +1 HP on pickup!)
          if (Math.random() < 0.002) {
            if (potions.length >= 14) potions.shift();
            potions.push({ x: mx, y: my, bob: Math.random() * 6.28 });
            texts.push({ x: mx, y: my - 46, txt: "하얀 물약!", color: "#f8fafc", life: 0.85, maxLife: 0.85, size: 13 });
          }
          // 0.1% ultra-rare Treasure Chest drop! (50/35/15 jackpot roulette!)
          if (Math.random() < 0.001) { // v433: 자녀 모드에서도 보물상자 드랍 허용
            drops.push({ type: "chest", x: mx + (Math.random() - 0.5) * 16, y: my + (Math.random() - 0.5) * 12, bob: Math.random() * 6.28 });
            pops.push({ ring: true, x: mx, y: my - 14, r: 8, maxR: 58, life: 0.45, maxLife: 0.45, color: "#fde047" });
            showToast("📦 보물상자 드랍!!");
            sfx.lvup();
          }
        }
        // 체인 턴 언데드: chance to chain to 2 nearby enemies on success!
        if (!w.isChain && Math.random() < chainChance()) {
          triggerChainTurn(mx, my, mid);
        }
      } else {
        texts.push({ x: m.x, y: m.y - 32, txt: isKidsModeActive() ? "냠!" : `TURN!`, color: "#fef08a", life: 0.45, maxLife: 0.45, size: 12 });
        if (!w.isChain && Math.random() < chainChance()) {
          triggerChainTurn(m.x, m.y, m.id);
        }
      }
    } else {
      sfx.resist();
      m.hitFlash = 0.08;
      texts.push({ x: m.x, y: m.y - 30, txt: isKidsModeActive() ? T("냥!", "Meow!") : "삑", color: isKidsModeActive() ? "#fb923c" : "#ff4d4d", life: 0.56, maxLife: 0.56, size: 17 }); // v405: 자녀 모드 실패 문구 냥!
    }
  }

  // v405: 하단 스펙바 HTML — 자녀 모드는 귀여운 츄르 용어, 일반·랭크는 기존 그대로
  function buildSpecBarHtml() {
    const pct = v => `${Math.round(v * 100)}%`;
    const castSpdPct = Math.round((0.50 / castInterval()) * 100);
    const moveSpdPct = Math.round((moveSpeed() / 132) * 100);
    if (isKidsModeActive()) {
      const cDef = kidsChuruDef(selectedChuru);
      const cDisp = cDef ? churuDisp(cDef) : null;
      const cIcon = cDef ? getChuruIconUrl(cDef.sprite) : "";
      const cHtml = cDisp
        ? `<span style="display:inline-flex;align-items:center;gap:3px;color:${cDef.col};font-weight:900;margin-right:3px;">${cIcon ? `<img src="${cIcon}" alt="" style="width:24px;height:12px;image-rendering:pixelated;display:inline-block;" />` : ""}${cDisp.name}</span>`
        : "";
      return `${cHtml}<span>${T("츄르 성공률", "Churu Hit")} <b>${pct(turnChance())}</b></span><span>${T("투척속도", "Throw")} <b>${castSpdPct}%</b></span><span>${T("이속", "Move")} <b>${moveSpdPct}%</b></span><span>${T("냥발", "Dodge")} <b>${pct(evadeChance())}</b></span><span>${T("흘리기", "Shed")} <b>${pct(blockChance())}</b></span><span style="color:#c084fc;">${T("갑옷", "Armor")} <b>-${Math.round(dmgReduce() * 1000) / 10}%</b></span>`;
    }
    const bObj = BOOT_LIST.find(b => b.id === selectedBoot);
    const bHtml = bObj
      ? `<span style="display:inline-flex;align-items:center;gap:3px;color:${bObj.col};font-weight:900;margin-right:3px;"><img src="${bObj.img}" alt="" style="width:16px;height:16px;border-radius:4px;object-fit:cover;image-rendering:pixelated;display:inline-block;" />${bootNameDisp(bObj)}</span>`
      : "";
    return `${bHtml}<span>${isNokChar() ? T("명중률", "Accuracy") : T("즉사율", "OHKO")} <b>${pct(turnChance())}</b></span><span>${T("시속", "Cast")} <b>${castSpdPct}%</b></span><span>${T("이속", "Move")} <b>${moveSpdPct}%</b></span><span>${T("회피", "Evade")} <b>${pct(evadeChance())}</b></span><span>${T("무효", "Block")} <b>${pct(blockChance())}</b></span>${dmgReduce() > 0 ? `<span style="color:#c084fc;">${T("감뎀", "DR")} <b>-${Math.round(dmgReduce() * 1000) / 10}%</b></span>` : ""}`;
  }
  function killCountLabel(k) {
    // v405: 자녀 모드는 "N마리" (EN: N fed), 일반·랭크는 "N킬"
    return isKidsModeActive() ? T(`${k}마리`, `${k} fed`) : T(`${k}킬`, `${k} kills`);
  }
  // === v602: ⏳ 액티브 스킬 버튼 왼쪽→오른쪽 쿨타임 게이지 ===
  //   --cd-pct(0% → 100%) 를 버튼에 세팅하면 ::before 가 왼쪽부터 차오른다 (크기·글자·레이아웃 변화 0).
  //   rem(남은 초)이 0 이 되면 cd-active 제거 + --cd-pct 삭제 → 준비 상태 외형·ready 펄스 그대로.
  //   total(최대 쿨)은 쿨감 신발(아이오니아)·장비·스킬 레벨을 반영한 실제 최대값을 넘기고,
  //   도중에 최대값이 줄어도 게이지가 뒤로 가지 않도록 버튼별 직전 최대값을 기억한다.
  const _fabCdMax = {};
  function setFabCdBar(btn, rem, total) {
    if (!btn) return 0;
    const r = Math.max(0, Number(rem) || 0);
    if (r <= 0) {
      delete _fabCdMax[btn.id];
      btn.classList.remove("cd-active");
      if (btn.style && btn.style.removeProperty) btn.style.removeProperty("--cd-pct");
      return 0;
    }
    let t = Math.max(r, Number(total) || 0);
    const prev = Number(_fabCdMax[btn.id]) || 0;
    if (prev > t) t = prev; // 최대 쿨이 도중에 줄어도 게이지 후퇴 없음
    _fabCdMax[btn.id] = t;
    const pct = Math.max(0, Math.min(100, (1 - r / t) * 100)); // rem=total → 0% · rem→0 → 100%
    btn.classList.add("cd-active");
    if (btn.style && btn.style.setProperty) btn.style.setProperty("--cd-pct", pct.toFixed(1) + "%");
    return pct;
  }
  function resetFabCdBars() {
    Object.keys(_fabCdMax).forEach(k => { delete _fabCdMax[k]; });
    ["slowToggleBtn", "kingFab", "redSeaFab", "titanFab", "sigFab", "nokRecallFab", "nokSnareFab"].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.remove("cd-active");
      if (el.style && el.style.removeProperty) el.style.removeProperty("--cd-pct");
    });
  }
  function syncHUD() {
    const need = expNeed(lv);
    const pct = Math.min(100, Math.floor((exp / need) * 100));
    document.getElementById("expFill").style.width = `${pct}%`;
    document.getElementById("expTxt").textContent = `LV.${lv}`;
    const hpPct = maxHp > 0 ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 0;
    const hpDisp = Number.isInteger(hp) ? hp : hp.toFixed(1);
    document.getElementById("hearts").innerHTML =
      `<div style="position:relative;width:100%;height:22px;border-radius:7px;background:rgba(15,23,42,0.92);border:1.5px solid rgba(248,113,113,0.78);overflow:hidden;box-shadow:inset 0 1px 4px rgba(0,0,0,0.8), 0 2px 6px rgba(0,0,0,0.45);">
        <div style="height:100%;width:${hpPct}%;background:linear-gradient(90deg,#991b1b,#ef4444,#f87171);transition:width 0.14s;"></div>
        <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11.5px;font-weight:900;color:#fff;text-shadow:0 1px 3px #000;letter-spacing:0.4px;">HP ${hpDisp} / ${maxHp}</div>
      </div>`;
    const _kidsHud = isKidsModeActive();
    const sIdx = _kidsHud ? 0 : curStageIdx();
    if (sIdx !== lastStageIdx) {
      lastStageIdx = sIdx;
      if (!_kidsHud) showToast(LANG === "en" ? `Entering ${stageNameDisp(sIdx, curStageList()[sIdx].name)}!` : `${curStageList()[sIdx].name} 진입!`);
    }
    document.getElementById("timerTxt").textContent = `${_kidsHud ? T("🐾 고양이동산", "🐾 Cat Hill") : stageNameDisp(sIdx, curStage().name)} · ${fmtTime(elapsed)}`;
    document.getElementById("goldNum").textContent = `${runGold.toLocaleString()}`;
    document.getElementById("fragNum").textContent = `${talismanFrags}`;
    document.getElementById("bookNum").textContent = `${pendingSkillBooks}`;
    // v402: 자녀 모드에서는 탈리스만 조각 HUD·강화 FAB 숨김
    const _fragPill = document.getElementById("fragTxt");
    if (_fragPill) _fragPill.style.display = _kidsHud ? "none" : "";
    const skFab = document.getElementById("skillFab");
    const skTxt = document.getElementById("skillFabTxt");
    if (skTxt) skTxt.textContent = `스킬배우기 (${pendingSkillBooks})`;
    if (skFab) skFab.disabled = pendingSkillBooks <= 0;
    const tf = document.getElementById("taliFab");
    const _taliRow = tf && tf.parentElement;
    if (tf) {
      tf.style.display = _kidsHud ? "none" : "";
      if (_taliRow) _taliRow.style.display = _kidsHud ? "none" : "";
      if (!_kidsHud) {
        const canEnhance = TALISMANS.some(t => tLv(t.id) < 20 && talismanFrags >= tCost(tLv(t.id)));
        tf.classList.toggle("ready", canEnhance);
      } else {
        tf.classList.remove("ready");
      }
    }
    const sf = document.getElementById("sigFab");
    const st = document.getElementById("sigFabTxt");
    // v405: 🐾 자녀 모드 — 특수 스킬 없음 → 특수 스킬 줄(#sigRow) 완전 숨김 (일반·랭크는 그대로)
    // v473: 🛡️ 꿀밍(성기사) — #sigRow 유지 · '신성한 결계 (상시 ON)' 황금 활성 버튼 표시 (AUTO 토글 숨김 · 누르면 안내 토스트만)
    const _palUi = !_kidsHud && isPaladinChar();
    const _nokUi = !_kidsHud && isNokChar(); // v586: 🪶 녹 전용 FAB UI (폭풍 · 거두기 · 올가미 · 질주 · 시조)
    const _sigRow = document.getElementById("sigRow");
    if (_sigRow) _sigRow.style.display = _kidsHud ? "none" : "";
    if (sf) {
      sf.style.display = _kidsHud ? "none" : "";
      sf.classList.toggle("ward-fab", _palUi);
      sf.classList.toggle("ward-on", _palUi);
      if (_palUi) {
        sf.disabled = false;
        sf.classList.remove("ready");
        if (st) st.textContent = T("✨ 신성한 결계", "✨ Sacred Ward");
        sf.title = T("신성한 결계 · 반경 190px · 적 몹·탄막 65% 슬로우 · 상시 발동", "Sacred Ward · 190px radius · 65% slow to enemies & bullets · Always on");
      } else if (sf.title) {
        sf.removeAttribute("title");
      }
    }
    const _wardBadge = document.getElementById("palWardBadge");
    if (_wardBadge) _wardBadge.style.display = _palUi ? "inline-flex" : "none";
    // v474: 🛡️ 꿀밍 Lv.50 '성광의 장벽' — #slowRow 대체 배지 (충전 🛡️ N/MAX · 0개면 최소 복구 시간 표시)
    const _palBarRow = document.getElementById("palBarrierRow");
    const _palBarBadge = document.getElementById("palBarrierBadge");
    const _palBarOn = _palUi && gLv("time_slow") > 0;
    if (_palBarRow) _palBarRow.style.display = _palBarOn ? "flex" : "none";
    if (_palBarBadge && _palBarOn) {
      const _bMax = 1 + gLv("time_slow");
      const _bCur = Math.max(0, _bMax - palBarrierTimers.length);
      if (_bCur > 0) {
        _palBarBadge.textContent = `🛡️ ${_bCur}/${_bMax}`;
      } else {
        const _minT = palBarrierTimers.length ? Math.min.apply(null, palBarrierTimers) : 0;
        _palBarBadge.textContent = `🛡️ 0/${_bMax} (${Math.max(0, _minT).toFixed(1)}s)`;
      }
    }
    if (sf && st && !_palUi && !_kidsHud) {
      const ch = curChar();
      if (isNokChar()) {
        // v583: 🪶 녹 — 특수 버튼 자리에 '깃털 스텝'(회피 대쉬). AUTO 토글은 숨김(수동 터치 전용)
        sf.title = T("깃털 스텝 · 회피 대쉬 (180px · 무적 0.6초 · 기본 쿨 10초)", "Feather Step · Dodge dash (180px · 0.6s invulnerable · 10s CD)"); // v636: 기본 쿨 8초 → 10초
        if (sigSpellCd > 0) {
          sf.disabled = true;
          sf.classList.remove("ready");
          st.textContent = T(`🪶 깃털 스텝 (${Math.ceil(sigSpellCd)}초)`, `🪶 Feather Step (${Math.ceil(sigSpellCd)}s)`);
        } else {
          sf.disabled = false;
          sf.classList.add("ready");
          st.textContent = T("🪶 깃털 스텝", "🪶 Feather Step");
        }
      } else if (sigSpellCd > 0) {
        sf.disabled = true;
        sf.classList.remove("ready");
        st.textContent = T(`${ch.sigIcon} 특수 (${Math.ceil(sigSpellCd)}초)`, `${ch.sigIcon} Special (${Math.ceil(sigSpellCd)}s)`);
      } else {
        sf.disabled = false;
        sf.classList.add("ready");
        st.textContent = T(`${ch.sigIcon} 특수`, `${ch.sigIcon} Special`);
      }
    }
    if (sf) setFabCdBar(sf, (_palUi || _kidsHud || sigSpellCd <= 0) ? 0 : sigSpellCd, sigMaxCd()); // v602: ⏳ 특수 스킬 버튼 쿨타임 게이지 (상시 결계·자녀 모드·준비 상태는 게이지 없음)
    const sa = document.getElementById("sigAutoBtn");
    if (sa) { sa.style.display = (_palUi || isNokChar()) ? "none" : ""; sa.disabled = isNokChar(); sa.classList.toggle("on", autoSig); sa.textContent = autoSig ? "AUTO ON" : "AUTO"; } // v583: 🪶 녹은 AUTO 토글 숨김·비활성 (수동 터치 전용)
    const ka = document.getElementById("kingAutoBtn");
    if (ka) { ka.classList.toggle("on", autoKing); ka.textContent = autoKing ? "AUTO ON" : "AUTO"; }
    const kf = document.getElementById("kingFab");
    const kt = document.getElementById("kingFabTxt");
    if (kf && kt) {
      // v402: 자녀 모드 FAB 라벨 — '대왕 츄르' (92px 버튼에 맞게 짧게) · v472: 꿀밍 = '디바인' · v586: 🪶 녹 = '폭풍'
      const _kingName = _kidsHud ? T("대왕 츄르", "King Churu") : _palUi ? T("디바인", "Divine") : _nokUi ? T("폭풍", "Storm") : T("왕턴", "King Turn");
      if (gLv("king_cd") <= 0) {
        kf.disabled = true;
        kf.classList.remove("ready");
        kt.textContent = _kidsHud ? T("🔒 대왕 츄르", "🔒 King Churu") : _palUi ? T("🔒 디바인", "🔒 Divine") : _nokUi ? T("🔒 폭풍", "🔒 Storm") : T("🔒 왕턴", "🔒 King Turn");
      } else if (kingTuCd > 0) {
        kf.disabled = true;
        kf.classList.remove("ready");
        kt.textContent = _kidsHud ? T(`${_kingName} ${Math.ceil(kingTuCd)}초`, `${_kingName} ${Math.ceil(kingTuCd)}s`) : _palUi ? T(`⚡ 디바인 (${Math.ceil(kingTuCd)}초)`, `⚡ Divine (${Math.ceil(kingTuCd)}s)`) : _nokUi ? T(`🪶 폭풍 (${Math.ceil(kingTuCd)}초)`, `🪶 Storm (${Math.ceil(kingTuCd)}s)`) : T(`⚡ 왕턴 (${Math.ceil(kingTuCd)}초)`, `⚡ King Turn (${Math.ceil(kingTuCd)}s)`);
      } else {
        kf.disabled = false;
        kf.classList.add("ready");
        kt.textContent = _kidsHud ? _kingName : _palUi ? T("⚡ 디바인", "⚡ Divine") : _nokUi ? T("🪶 폭풍", "🪶 Storm") : T("⚡ 왕턴", "⚡ King Turn");
      }
    }
    if (kf) {
      // v405: 🍢 자녀 모드 — 대왕 츄르 버튼을 큼직한 츄르 스틱으로 (일반·랭크는 기존 스타일 그대로)
      kf.classList.toggle("kids-churu-stick", _kidsHud);
      kf.classList.toggle("cooling", _kidsHud && gLv("king_cd") > 0 && kingTuCd > 0);
      kf.classList.toggle("locked", _kidsHud && gLv("king_cd") <= 0);
    }
    if (kf) setFabCdBar(kf, (_kidsHud || gLv("king_cd") <= 0 || kingTuCd <= 0) ? 0 : kingTuCd, kingMaxCd()); // v602: ⏳ 왕턴/디바인/폭풍 버튼 쿨타임 게이지 (자녀 모드 츄르 스틱·잠금은 기존 외형 유지)
    const rsRow = document.getElementById("redSeaRow");
    const rsA = document.getElementById("redSeaAutoBtn");
    const rsF = document.getElementById("redSeaFab");
    const rsT = document.getElementById("redSeaFabTxt");
    if (rsRow) rsRow.style.display = gLv("red_sea") > 0 ? "flex" : "none";
    if (rsA) { rsA.classList.toggle("on", autoRedSea); rsA.textContent = autoRedSea ? "AUTO ON" : "AUTO"; }
    if (rsF && rsT && gLv("red_sea") > 0) {
      // v402: 자녀 모드 FAB 라벨 — '조금만' · v472: 꿀밍 = '홀리크로스' · v586: 🪶 녹 = '질주'
      const _rsName = _kidsHud ? T("조금만", "Step Back") : _palUi ? T("홀리크로스", "Holy Cross") : _nokUi ? T("질주", "Gale") : T("홍해", "Red Sea");
      if (_nokUi && nokGaleTimer > 0) { rsF.disabled = true; rsF.classList.add("ready"); rsT.textContent = T(`💨 질주 중 (${Math.ceil(nokGaleTimer)}초)`, `💨 Gale ${Math.ceil(nokGaleTimer)}s`); }
      else if (redSeaCd > 0) { rsF.disabled = true; rsF.classList.remove("ready"); rsT.textContent = _nokUi ? T(`💨 질주 (${Math.ceil(redSeaCd)}초)`, `💨 Gale (${Math.ceil(redSeaCd)}s)`) : _kidsHud || _palUi ? T(`${_rsName} ${Math.ceil(redSeaCd)}초`, `${_rsName} ${Math.ceil(redSeaCd)}s`) : T(`✝️ 홍해 (${Math.ceil(redSeaCd)}초)`, `✝️ Red Sea (${Math.ceil(redSeaCd)}s)`); }
      else { rsF.disabled = false; rsF.classList.add("ready"); rsT.textContent = _nokUi ? T("💨 질주", "💨 Gale") : _kidsHud ? _rsName : _palUi ? T("✝️ 홀리크로스", "✝️ Holy Cross") : T("✝️ 홍해", "✝️ Red Sea"); }
    }
    if (rsF) setFabCdBar(rsF, (gLv("red_sea") > 0 && redSeaCd > 0) ? redSeaCd : 0, _nokUi ? nokGaleMaxCd() : redSeaMaxCd()); // v602: ⏳ 홍해/홀리크로스/질주 버튼 쿨타임 게이지
    const tiRow = document.getElementById("titanRow");
    const tiA = document.getElementById("titanAutoBtn");
    const tiF = document.getElementById("titanFab");
    const tiT = document.getElementById("titanFabTxt");
    if (tiRow) tiRow.style.display = gLv("titan") > 0 ? "flex" : "none";
    if (tiA) { tiA.classList.toggle("on", autoTitan); tiA.textContent = autoTitan ? "AUTO ON" : "AUTO"; }
    if (tiF && tiT && gLv("titan") > 0) {
      // v402: 자녀 모드 FAB 라벨 — '급식모드' · v474: 꿀밍 = '빛의환영' (Lv.70 빛의 환영) · v586: 🪶 녹 = '시조' (시조의 깃)
      const _tiName = _kidsHud ? T("급식모드", "Feeding") : _palUi ? T("빛의환영", "Phantom") : _nokUi ? T("시조", "Plume") : T("거신", "Titan");
      const _tiLeft = _palUi ? palPhantomTimer : _nokUi ? nokPlumeTimer : titanTimer; // v474: 꿀밍은 palPhantomTimer(8초) · v586: 녹은 nokPlumeTimer(10초) 기준
      if (_tiLeft > 0) { tiF.disabled = true; tiF.classList.add("ready"); tiT.textContent = _nokUi ? T(`🪶 시조 중 (${Math.ceil(nokPlumeTimer)}초)`, `🪶 Plume ${Math.ceil(nokPlumeTimer)}s`) : _kidsHud || _palUi ? T(`${_tiName} 중 ${Math.ceil(_tiLeft)}초`, `${_tiName} ${Math.ceil(_tiLeft)}s`) : T(`✨ 거신 중 (${Math.ceil(titanTimer)}초)`, `✨ Titan (${Math.ceil(titanTimer)}s)`); }
      else if (titanCd > 0) { tiF.disabled = true; tiF.classList.remove("ready"); tiT.textContent = _nokUi ? T(`🪶 시조 (${Math.ceil(titanCd)}초)`, `🪶 Plume (${Math.ceil(titanCd)}s)`) : _kidsHud ? T(`${_tiName} ${Math.ceil(titanCd)}초`, `${_tiName} ${Math.ceil(titanCd)}s`) : _palUi ? T(`✨ 빛의환영 (${Math.ceil(titanCd)}초)`, `✨ Phantom (${Math.ceil(titanCd)}s)`) : T(`✨ 거신 (${Math.ceil(titanCd)}초)`, `✨ Titan (${Math.ceil(titanCd)}s)`); }
      else { tiF.disabled = false; tiF.classList.add("ready"); tiT.textContent = _nokUi ? T("🪶 시조", "🪶 Plume") : _kidsHud ? _tiName : _palUi ? T("✨ 빛의환영", "✨ Phantom") : T("✨ 거신", "✨ Titan"); }
    }
    if (tiF) setFabCdBar(tiF, (gLv("titan") > 0 && titanCd > 0) ? titanCd : 0, _nokUi ? nokPlumeMaxCd() : titanMaxCd()); // v602: ⏳ 거신/빛의환영/시조 버튼 쿨타임 게이지
    // v586: 🪶 녹 전용 액티브 FAB — 깃털 거두기(수동 전용 · AUTO 없음) · 날개 올가미
    const _nokRecRow = document.getElementById("nokRecallRow");
    const _nokRecF = document.getElementById("nokRecallFab");
    const _nokRecT = document.getElementById("nokRecallFabTxt");
    const _nokRecOn = _nokUi && gLv("angel_wing") > 0;
    if (_nokRecRow) _nokRecRow.style.display = _nokRecOn ? "flex" : "none";
    if (_nokRecF && _nokRecT && _nokRecOn) {
      _nokRecF.title = T("깃털 거두기 · 수동 전용 (AUTO 불가) · 박힌 깃털 전부 회수해 체력 회복 · 쿨 50초", "Feather Recall · manual only · recall all stuck feathers to heal · 50s CD");
      if (nokRecallCd > 0) { _nokRecF.disabled = true; _nokRecF.classList.remove("ready"); _nokRecT.textContent = T(`🪶 거두기 (${Math.ceil(nokRecallCd)}초)`, `🪶 Recall (${Math.ceil(nokRecallCd)}s)`); }
      else { _nokRecF.disabled = false; _nokRecF.classList.add("ready"); _nokRecT.textContent = T("🪶 거두기", "🪶 Recall"); }
    }
    if (_nokRecF) setFabCdBar(_nokRecF, (_nokRecOn && nokRecallCd > 0) ? nokRecallCd : 0, nokRecallMaxCd()); // v602: ⏳ 깃털 거두기 버튼 쿨타임 게이지
    const _nokSnRow = document.getElementById("nokSnareRow");
    const _nokSnF = document.getElementById("nokSnareFab");
    const _nokSnT = document.getElementById("nokSnareFabTxt");
    const _nokSnOn = _nokUi && gLv("time_slow") > 0;
    if (_nokSnRow) _nokSnRow.style.display = _nokSnOn ? "flex" : "none";
    if (_nokSnF && _nokSnT && _nokSnOn) {
      _nokSnF.title = T("날개 올가미 · 깃털 실이 퍼지며 닿은 적 속박 · 쿨 50초 (HP 소모 없음)", "Wing Snare · feather threads snare touched foes · 50s CD (no HP cost)");
      if (nokSnareCd > 0) { _nokSnF.disabled = true; _nokSnF.classList.remove("ready"); _nokSnT.textContent = T(`🪶 올가미 (${Math.ceil(nokSnareCd)}초)`, `🪶 Snare (${Math.ceil(nokSnareCd)}s)`); }
      else { _nokSnF.disabled = false; _nokSnF.classList.add("ready"); _nokSnT.textContent = T("🪶 올가미", "🪶 Snare"); }
    }
    if (_nokSnF) setFabCdBar(_nokSnF, (_nokSnOn && nokSnareCd > 0) ? nokSnareCd : 0, nokSnareMaxCd()); // v602: ⏳ 날개 올가미 버튼 쿨타임 게이지
    const _spVis = document.getElementById("speedBtn");
    if (_spVis && mode !== "play" && mode !== "pause") _spVis.style.display = "none";
    const sb = document.getElementById("specBar");
    if (sb) sb.innerHTML = buildSpecBarHtml(); // v405: 자녀 모드는 츄르 용어 스펙바
    document.getElementById("killTxt").textContent = killCountLabel(kills); // v405: 자녀 모드는 "N마리"
    document.getElementById("soundBtn").textContent = soundOn ? "🔊" : "🔇";

    const _bs = document.getElementById("buildStrip");
    if (_bs) { _bs.innerHTML = ""; _bs.style.display = "none"; }

    const activeBoss = mobs.find(m => m.isBoss);
    const bb = document.getElementById("bossBar");
    if (activeBoss) {
      bb.classList.add("show");
      document.getElementById("bossName").textContent = bossNameDisp(activeBoss.name);
      document.getElementById("bossHpTxt").textContent = "";
      document.getElementById("bossFill").style.width = `${Math.max(0, activeBoss.hp / activeBoss.maxHp * 100)}%`;
    } else {
      bb.classList.remove("show");
    }
  }

  // Controls
  let _enterLoadingTimer = null;
  let _enterLoadingActive = false;
  function _finishEnterLoading() {
    if (!_enterLoadingActive) return;
    _enterLoadingActive = false;
    if (_enterLoadingTimer) { clearTimeout(_enterLoadingTimer); _enterLoadingTimer = null; }
    const scr = document.getElementById("enterLoadingScreen");
    startGame();
    if (scr) {
      scr.style.opacity = "0";
      setTimeout(() => { if (!_enterLoadingActive) scr.style.display = "none"; }, 290);
    }
  }
  function startGameWithLoading() {
    if (_enterLoadingActive) return;
    leaveLobbyPresence();
    // v592: 🔊 게임 시작 클릭 핸들러 안에서 오디오 동기 재언락 (iOS Safari 는 제스처 안에서만 풀림)
    try { unlockAudioGesture(); } catch (e) {}
    try { ensureAudio(); } catch (e) {}
    try { _setTxt("enterLoadingTitle", isKidsModeActive() ? T("고양이동산으로 출발!", "Heading to Cat Hill!") : T("던전에 진입 중...", "Entering dungeon...")); } catch (e) {}
    const scr = document.getElementById("enterLoadingScreen");
    const bar = document.getElementById("enterLoadingBar");
    const img = document.getElementById("enterLoadingImg");
    if (!scr) { startGame(); return; }
    // v407: 🐾 자녀 모드 — 시작 스플래시 <img>도 고양이동산 아트(start)로 교체 · 일반·랭크는 던전 keyart 복원
    if (img) {
      if (isKidsModeActive()) {
        img.src = "./assets/ws/kids_art_start.jpg?v=406";
        img.alt = T("고양이동산으로 출발!", "Heading to Cat Hill!");
        img.style.objectPosition = "center 42%";
        // v407: 결과 스플래시 아트 2종도 미리 받아 둬서(같은 ?v=406 캐시) 스플래시가 빈 배경으로 보이지 않게
        try { ["./assets/ws/kids_art_gameover.jpg?v=406", "./assets/ws/kids_art_clear.jpg?v=406"].forEach(u => { const pre = new Image(); pre.src = u; }); } catch (e) {}
      } else {
        img.src = "./assets/ws/loading_keyart.jpg?v=229";
        img.alt = "던전 진입";
        img.style.objectPosition = "center 38%";
      }
    }
    _enterLoadingActive = true;
    scr.style.display = "flex";
    scr.style.opacity = "0";
    if (bar) { bar.style.transition = "none"; bar.style.width = "0%"; }
    if (img) { img.style.transition = "none"; img.style.transform = "scale(1)"; }
    void scr.offsetWidth;
    scr.style.opacity = "1";
    if (bar) { bar.style.transition = "width 2.45s cubic-bezier(0.22,0.61,0.36,1)"; bar.style.width = "100%"; }
    if (img) { img.style.transition = "transform 2.6s ease-out"; img.style.transform = "scale(1.06)"; }
    _enterLoadingTimer = setTimeout(_finishEnterLoading, 2600);
  }
  const _elScr = document.getElementById("enterLoadingScreen");
  if (_elScr) {
    let _elShownAt = 0;
    const _origStart = startGameWithLoading;
    startGameWithLoading = function () { _elShownAt = Date.now(); _origStart(); };
    _elScr.addEventListener("click", () => { if (Date.now() - _elShownAt > 450) _finishEnterLoading(); });
  }
  // Lightweight auto-save resume (every 10s during play + visibilitychange/pagehide/pause)
  const RESUME_KEY = "ws_resume_v1";
  function saveResumeRun() {
    try {
      if (mode !== "play" && mode !== "pause") return;
      if (elapsed < 5) return;
      const snap = {
        ts: Date.now(),
        runMode,
        runWeather,
        elapsed, hp, maxHp, lv, exp, kills, runGold, talismanFrags,
        selectedCharId, selectedBoot, selectedChuru, bossSpdBonus, bossMoveBonus, revivedUsed,
        bossIdx, bossKills, lastBossTime, nextPatternAt, nextGoblinCheck, nextLaserAt, nextMageAt, lastStageIdx,
        px: Math.round(player.x || 0), py: Math.round(player.y || 0),
        pendingLevelUps, pendingSkillBooks, sigSpellCd, kingTuCd,
        upgLv: Object.assign({}, upgLv),
        taliLv: Object.assign({}, taliLv),
        taliFail: Object.assign({}, taliFail),
        runHitsTaken, runMisses, runBlocks, runSlotSpins, runSlotWins, lastDamageSource,
        slotHits: Object.assign({}, runSlotHits),
      };
      localStorage.setItem(RESUME_KEY, JSON.stringify(snap));
    } catch (e) {}
  }
  function clearResumeRun() {
    try { localStorage.removeItem(RESUME_KEY); } catch (e) {}
    const bar = document.getElementById("resumeBar");
    if (bar) bar.style.display = "none";
  }
  function loadResumeRun() {
    try {
      const raw = localStorage.getItem(RESUME_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || !s.ts || (Date.now() - s.ts) > 2 * 60 * 60 * 1000) return null;
      if ((Number(s.elapsed) || 0) < 5) return null;
      if (s.runMode === "kids" && !isKidsModeAllowed()) return null; // v402: 자녀 모드 이어하기는 권한자만
      return s;
    } catch (e) { return null; }
  }
  function refreshResumeBar() {
    const bar = document.getElementById("resumeBar");
    const btn = document.getElementById("resumeRunBtn");
    if (!bar || !btn) return;
    const s = loadResumeRun();
    if (!s) { bar.style.display = "none"; return; }
    btn.textContent = `🔄 이어하기 ${s.runMode === "ranked" ? "[랭크] " : s.runMode === "kids" ? "[집사] " : s.runMode === "hard" ? "[하드] " : ""}(${fmtTime(s.elapsed)} · LV.${s.lv || 1} · ${s.kills || 0}${s.runMode === "kids" ? "마리" : "킬"})`;
    bar.style.display = "flex";
  }
  function applyResumeRun() {
    const s = loadResumeRun();
    if (!s) { refreshResumeBar(); return; }
    try { markFirstVisitDone(); } catch (e) {} // v618: 이어하기(플레이 복귀) 즉시 첫 방문자 스포트라이트 영구 해제
    try { ensureAudio(); } catch (e) {}
    if (s.selectedCharId && CHARS.some(c => c.id === s.selectedCharId && !isCharComingSoon(c)) && (s.selectedCharId !== "paladin" || isPaladinSelectable())) selectedCharId = s.selectedCharId; // v583: 녹은 베타 관리자만 이어하기 복원
    runMode = s.runMode === "ranked" ? "ranked" : (s.runMode === "kids" && isKidsModeAllowed()) ? "kids" : (s.runMode === "hard" && isHardModeAllowed()) ? "hard" : "normal";
    rankedRulesActive = isRankedRun();
    initRunSpeed(); // v590: 랭크 1.5× · 2× 선택(1×·3× 차단) · 그 외 1× · 1.5× · 2× (3× 저장값은 2× 보정)
    syncSpeedBtn();
    updateRunModeBadge();
    window._rankBoard = normRankBoard(isRankedRun() ? "ranked" : isKidsModeActive() ? "kids" : isHardModeActive() ? "hard" : "normal");
    const _resumeDisp = rankDisplayBoard(window._rankBoard);
    window._lastRanks = (window._weeklyRanks && window._weeklyRanks[_resumeDisp] && window._weeklyRanks[_resumeDisp].length) ? window._weeklyRanks[_resumeDisp] : loadRanks(_resumeDisp);
    resetGame();
    if (s.runWeather && WEATHERS[s.runWeather]) setRunWeather(s.runWeather); // v340: restore saved weather; else keep the freshly rolled one
    elapsed = Number(s.elapsed) || 0;
    maxHp = Number(s.maxHp) || maxHp;
    hp = Math.max(1, Math.min(maxHp, Number(s.hp) || maxHp));
    lv = Number(s.lv) || 1;
    exp = Number(s.exp) || 0;
    kills = Number(s.kills) || 0;
    runGold = Number(s.runGold) || 0;
    talismanFrags = Number(s.talismanFrags) || 0;
    selectedBoot = s.selectedBoot || null;
    selectedChuru = (runMode === "kids" && typeof s.selectedChuru === "string" && kidsChuruDef(s.selectedChuru)) ? s.selectedChuru : null; // v405: 자녀 모드 츄르 선택 복원
    bossSpdBonus = Number(s.bossSpdBonus) || 0;
    bossMoveBonus = Number(s.bossMoveBonus) || 0;
    revivedUsed = !!s.revivedUsed;
    bossIdx = Number(s.bossIdx) || 0;
    bossKills = Number(s.bossKills) || Math.min(6, Math.max(0, lastStageIdx));
    lastBossTime = Number(s.lastBossTime) || 0;
    nextPatternAt = Number(s.nextPatternAt) || 75;
    nextGoblinCheck = Number(s.nextGoblinCheck) || 60;
    nextLaserAt = Number(s.nextLaserAt) || 360;
    nextMageAt = Number(s.nextMageAt) || 12;
    lastStageIdx = (typeof s.lastStageIdx === "number") ? s.lastStageIdx : -1;
    player.x = Number(s.px) || 0;
    player.y = Number(s.py) || 0;
    pendingLevelUps = Number(s.pendingLevelUps) || 0;
    pendingSkillBooks = Number(s.pendingSkillBooks) || 0;
    sigSpellCd = Number(s.sigSpellCd) || 0;
    kingTuCd = Number(s.kingTuCd) || 0;
    if (s.upgLv && typeof s.upgLv === "object") Object.keys(s.upgLv).forEach(k => { upgLv[k] = Number(s.upgLv[k]) || 0; });
    if (s.taliLv && typeof s.taliLv === "object") Object.keys(s.taliLv).forEach(k => { taliLv[k] = Number(s.taliLv[k]) || 0; });
    if (s.taliFail && typeof s.taliFail === "object") Object.keys(s.taliFail).forEach(k => { taliFail[k] = Number(s.taliFail[k]) || 0; });
    runHitsTaken = Number(s.runHitsTaken) || 0;
    runMisses = Number(s.runMisses) || 0;
    runBlocks = Number(s.runBlocks) || 0;
    runSlotSpins = Number(s.runSlotSpins) || 0;
    runSlotWins = Number(s.runSlotWins) || 0;
    runSlotHits = (s.slotHits && typeof s.slotHits === "object") ? Object.assign({}, s.slotHits) : {};
    lastDamageSource = typeof s.lastDamageSource === "string" ? s.lastDamageSource : "";
    invuln = isKidsModeActive() ? 0 : 2.0; // v412: 자녀 모드는 이어하기 직후에도 무적 없음
    leaveLobbyPresence();
    document.getElementById("titleScreen").classList.remove("open");
    document.getElementById("resultScreen").classList.remove("open");
    document.getElementById("hud").style.display = "flex";
    document.getElementById("fabStack").classList.add("show");
    syncHUD();
    mode = "pause";
    document.getElementById("pauseScreen").classList.add("open");
    showToast("이전 판을 불러왔어요! 준비되면 계속하기를 눌러주세요");
  }
  const _resumeRunBtn = document.getElementById("resumeRunBtn");
  const _discardResumeBtn = document.getElementById("discardResumeBtn");
  if (_resumeRunBtn) _resumeRunBtn.addEventListener("click", applyResumeRun);
  if (_discardResumeBtn) _discardResumeBtn.addEventListener("click", () => { clearResumeRun(); showToast("이전 판 기록을 지웠어요"); });
  setInterval(() => { if (mode === "play") saveResumeRun(); }, 10000);
  document.addEventListener("visibilitychange", () => { if (document.hidden && (mode === "play" || mode === "pause")) saveResumeRun(); });
  window.addEventListener("pagehide", () => { if (mode === "play" || mode === "pause") saveResumeRun(); });
  refreshResumeBar();

  // === v426: ✨ First Gate (login screen) + lobby topbar ↔ gate transition ===
  let _gateLeaveTimer = 0;
  function openLoginGate(opts) {
    const o = (opts && typeof opts === "object") ? opts : {};
    const gate = document.getElementById("loginGateScreen");
    const ts = document.getElementById("titleScreen");
    if (ts) ts.classList.remove("open");
    if (gate) {
      clearTimeout(_gateLeaveTimer);
      gate.classList.remove("gate-leaving");
      gate.classList.add("open");
    }
    const gm = document.getElementById("gateMsg");
    if (gm) { gm.textContent = ""; gm.style.display = "none"; }
    try { hideNickOwnerNotice(); } catch (e) {}
    if (o.switchAccount) {
      // v426: 계정 전환 — 닉네임은 유지하고 PIN 입력칸만 비워 새 계정/PIN을 바로 입력하게 함
      const pinInp = document.getElementById("playerPinInput");
      if (pinInp) pinInp.value = "";
    }
    try { lobbyHeartbeat(); } catch (e) {}
  }
  function enterLobbyFromGate() {
    const gate = document.getElementById("loginGateScreen");
    if (gate) {
      gate.classList.add("gate-leaving");
      clearTimeout(_gateLeaveTimer);
      _gateLeaveTimer = setTimeout(() => { gate.classList.remove("open", "gate-leaving"); }, 230);
    }
    const ts = document.getElementById("titleScreen");
    if (ts) ts.classList.add("open");
    mode = "title";
    try { refreshFirstVisitGuide(); } catch (e) {} // v618: ✨ 첫 방문자(게스트·전적 0)에게만 '게임 시작' 황금 펄스 안내
    try { renderCharGrid(); } catch (e) {}
    try { refreshJigsawBtn(); } catch (e) {}
    try { refreshResumeBar(); } catch (e) {}
    try { renderMyWeeklyBar(); } catch (e) {} // v426: also refreshes lobby topbar (nick + tier)
    try { if (typeof refundLegacyDice2 === "function") refundLegacyDice2(); } catch (e) {} // v556: 로비 진입 시 구버전 "2개 주사위" 티켓 자동 환불 (14만G×N · 중복 환불 없음)
    try { renderLivePlayersBox(); } catch (e) {}
    try { refreshKidsModeAccessUI(); } catch (e) {}
    try { refreshZerobackAccessUI(); } catch (e) {}
    try { syncNormalClearedFlag(); refreshV472AccessUI(); } catch (e) {} // v472: 일반 클리어 기록 소급 캐싱 + 하드 버튼 상태
    try { refreshMarketPayouts(); } catch (e) {} // v455: 로비 진입 즉시 거래소 정산대금 레드닷 갱신
    try { if (typeof updatePatchUnreadDot === "function") updatePatchUnreadDot(); } catch (e) {} // v571: 패치노트 미확인 레드닷 갱신
    try { lobbyHeartbeat(); } catch (e) {}
    try { syncBgm(); } catch (e) {}
    // v544: 플로팅 실시간 채팅은 기본 접힘 상태로 시작 (로비 진입 시 자동 열림 제거 · 상단 💬 채팅 버튼으로 열기) + 위치/티어/실시간 카운터 동기화
    try { const _cf = document.getElementById("lobbyChatFloat"); if (_cf) _cf.classList.remove("open"); } catch (e) {}
    try { layoutLobbyChatFloat(); } catch (e) {}
    try { updateLobbyChatLive(); } catch (e) {}
    try { renderChatList(); } catch (e) {}
    try { syncGlobalChat(); } catch (e) {}
    // v437: 티커·대기실 카운트·웹폰트 로딩으로 로비 높이가 바뀌면 채팅 패널 위치 재보정
    setTimeout(() => { try { layoutLobbyChatFloat(); } catch (e) {} }, 300);
    setTimeout(() => { try { layoutLobbyChatFloat(); } catch (e) {} }, 1200);
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { try { layoutLobbyChatFloat(); } catch (e) {} }); } catch (e) {}
    // v445: 🎲 당일 첫 접속 알림(오늘 첫접속 3개주사위 1개 지급!) — 게이트가 내려가고 클라우드 메타 로드가 끝난 뒤 1회
    setTimeout(() => { try { updateDiceFreeBadge(); maybeAutoShowDice(); } catch (e) {} try { maybeGrantNewYearGift2027(); } catch (e) {} try { updateMailboxBadge(); checkAdminMail(); } catch (e) {} }, 320);
  }
  async function gateSubmit() {
    const nickInp = document.getElementById("playerNameInput");
    const pinInp = document.getElementById("playerPinInput");
    const gateBtn = document.getElementById("gateStartBtn");
    const msgEl = document.getElementById("gateMsg");
    const setMsg = (txt) => { if (msgEl) { msgEl.textContent = txt || ""; msgEl.style.display = txt ? "block" : "none"; } };
    if (gateBtn && gateBtn.disabled) return false;
    const nick = (nickInp ? String(nickInp.value || "") : "").trim().slice(0, 10);
    const pin = pinInp ? String(pinInp.value || "").replace(/\D/g, "").slice(0, 4) : "";
    if (!nick) {
      setMsg(T("닉네임을 입력해 주세요", "Please enter a nickname"));
      try { if (nickInp) nickInp.focus(); } catch (e) {}
      return false;
    }
    if (pin && pin.length !== 4) {
      setMsg(T("PIN은 4자리 숫자로 입력해 주세요", "PIN must be 4 digits"));
      try { if (pinInp) pinInp.focus(); } catch (e) {}
      return false;
    }
    if (nickInp && nickInp.value !== nick) nickInp.value = nick;
    if (pinInp) pinInp.value = pin;
    // v450: 이전 계정과 다른 닉네임(또는 Guest)으로 진입하면 — loadMetaFromCloud()/pushMetaToCloud() 전에
    //       이전 계정 meta를 완전 초기화한다 (계정 복사 버그 영구 수정).
    //       같은 닉네임으로 새로고침·재진입하는 기존 유저의 로컬 meta는 절대 지우지 않는다.
    const nickKey = nick.toLowerCase();
    const prevAccountNick = getActiveAccountNick();
    if (prevAccountNick !== nickKey) {
      resetMetaToDefault();
    }
    // v618: 닉네임·PIN 계정은 첫 방문자 스포트라이트 대상 아님 — 닉네임 저장 시점에 영구 해제
    if (!isGuestOrAnonNick(nick) || pin.length === 4) { try { markFirstVisitDone(); } catch (e) {} }
    try { localStorage.setItem(NICK_KEY, nick); } catch (e) {}
    setMsg("");
    try { hideNickOwnerNotice(); } catch (e) {}
    if (gateBtn) gateBtn.disabled = true;
    let ok = true;
    try {
      if (pin.length === 4) ok = await loadMetaFromCloud(true, true); // v426: 기존 불러오기 로직 그대로 · 성공 팝업만 생략
    } catch (e) { ok = false; }
    if (gateBtn) gateBtn.disabled = false;
    if (!ok) return false; // PIN 불일치 · 계정 생성 취소 · 연결 오류 → 게이트에 머무름 (기존 팝업/확인 절차 유지)
    setActiveAccountNick(nick); // v450: 이 로비의 주인 = 현재 meta 소유 계정
    enterLobbyFromGate();
    return true;
  }
  function logoutToGate() {
    // v450: 로그아웃 — 이전 계정의 인메모리/로컬 meta·캐시·이어하기 상태를 전부 초기화한 뒤 게이트로 복귀
    try { resetMetaToDefault(); } catch (e) {}
    openLoginGate({ switchAccount: true });
  }
  function gateGuestStart() {
    // v435: 게스트로 바로 시작 — 입력칸을 Guest로 채우고 기존 gateSubmit() 경로 그대로 재사용
    // (NICK_KEY="Guest" 저장 · PIN 비움 → loadMetaFromCloud 생략 · 소유자 안내 숨김 · enterLobbyFromGate())
    const nickInp = document.getElementById("playerNameInput");
    const pinInp = document.getElementById("playerPinInput");
    if (nickInp) nickInp.value = "Guest";
    if (pinInp) pinInp.value = "";
    try { hideNickOwnerNotice(); } catch (e) {}
    return gateSubmit();
  }
  // v550: ⚠️ 게스트로 바로 시작 클릭 시 — 곧바로 진입하지 않고 미저장 안내 확인 모달을 먼저 띄운다.
  //       취소 → 모달만 닫고 로그인 화면 유지 · 그래도 시작 → 기존 gateGuestStart() 경로 그대로 진입.
  function openGuestConfirmModal() {
    const m = document.getElementById("guestConfirmModal");
    if (!m) return gateGuestStart(); // 모달 마크업이 없는 경우 기존 동작 폴백
    m.classList.add("open");
    return false;
  }
  function closeGuestConfirmModal() {
    const m = document.getElementById("guestConfirmModal");
    if (m) m.classList.remove("open");
  }
  function confirmGuestStart() {
    closeGuestConfirmModal();
    return gateGuestStart();
  }
  (function bindGateV426() {
    if (typeof document === "undefined" || !document.addEventListener) return;
    const gateBtn = document.getElementById("gateStartBtn");
    if (gateBtn) gateBtn.addEventListener("click", () => { gateSubmit(); });
    const guestBtn = document.getElementById("gateGuestBtn");
    if (guestBtn) guestBtn.addEventListener("click", () => { openGuestConfirmModal(); });
    const guestCancelBtn = document.getElementById("guestConfirmCancelBtn");
    if (guestCancelBtn) guestCancelBtn.addEventListener("click", () => { closeGuestConfirmModal(); });
    const guestOkBtn = document.getElementById("guestConfirmOkBtn");
    if (guestOkBtn) guestOkBtn.addEventListener("click", () => { confirmGuestStart(); });
    const guestModal = document.getElementById("guestConfirmModal");
    if (guestModal) guestModal.addEventListener("click", (e) => { if (e.target === e.currentTarget) closeGuestConfirmModal(); });
    ["playerNameInput", "playerPinInput"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("keydown", (e) => { if (e && e.key === "Enter") { e.preventDefault(); gateSubmit(); } });
    });
    const changeBtn = document.getElementById("changeAccountBtn");
    if (changeBtn) changeBtn.addEventListener("click", () => { logoutToGate(); });
    // v437: 구 #chatScreen 드로어 제거 — 플로팅 채팅(#lobbyChatFloat)은 #openChatBtn 토글로 직접 열고 닫힌다
  })();
  window.__ws426 = {
    openLoginGate, enterLobbyFromGate, gateSubmit, gateGuestStart, openGuestConfirmModal, closeGuestConfirmModal, confirmGuestStart, refreshLobbyTopbar,
    getState: () => {
      const gate = document.getElementById("loginGateScreen");
      const ts = document.getElementById("titleScreen");
      const guestConfirm = document.getElementById("guestConfirmModal");
      return {
        gateOpen: !!(gate && gate.classList.contains("open")),
        guestConfirmOpen: !!(guestConfirm && guestConfirm.classList.contains("open")),
        gateLeaving: !!(gate && gate.classList.contains("gate-leaving")),
        lobbyOpen: !!(ts && ts.classList.contains("open")),
        lobbyNick: (document.getElementById("lobbyNick") || {}).textContent || "",
        lobbyTier: (document.getElementById("lobbyTier") || {}).textContent || "",
        nickValue: (document.getElementById("playerNameInput") || {}).value || "",
        pinValue: (document.getElementById("playerPinInput") || {}).value || "",
        gateMsg: (document.getElementById("gateMsg") || {}).textContent || "",
        chatOpen: !!(document.getElementById("lobbyChatFloat") && document.getElementById("lobbyChatFloat").classList.contains("open") && document.getElementById("titleScreen") && document.getElementById("titleScreen").classList.contains("open")),
        lang: LANG,
      };
    },
  };
  // v465: 🎲 레벨업 희귀 보너스(황금 주사위 티켓 카드) 검증 훅 (게임플레이 영향 없음)
  window.__ws465 = {
    DICE_BONUS_TIERS, rollDiceBonusTier, diceBonusTierById, claimDiceBonusCard, triggerUpgradeModal,
    getState: () => {
      const t = normDiceTickets(meta.diceTickets);
      return {
        mode, lv, runMode,
        tickets: t, ticketTotal: diceTicketTotal(),
        badge: (document.getElementById("diceTicketBadge") || {}).textContent || "",
        toast: (document.getElementById("toast") || {}).textContent || "",
        toastShown: !!(document.getElementById("toast") && document.getElementById("toast").classList.contains("show")),
        levelOpen: !!(document.getElementById("levelScreen") && document.getElementById("levelScreen").classList.contains("open")),
        heading: (document.getElementById("lvHeading") || {}).textContent || "",
      };
    },
  };

  // v590: ⏩ 배속 선택(일반/하드/집사 1× · 1.5× · 2× · 랭크 1.5× · 2× — 3× 제거) 검증 훅 (게임플레이 영향 없음 · v581 훅 이름 유지)
  window.__ws581 = {
    initRunSpeed,
    getSpeedState: () => ({ gameSpeed, rankedSpeedOnly, runMode, btn: speedBtnEl ? speedBtnEl.textContent : "" }),
    setRunModeForTest: (m) => { runMode = m; rankedRulesActive = m === "ranked"; initRunSpeed(); syncSpeedBtn(); return { gameSpeed, rankedSpeedOnly, runMode, btn: speedBtnEl ? speedBtnEl.textContent : "" }; },
  };

  // v391: 게임 시작 클릭 시 시작 전 스펙 요약 모달을 먼저 연다 (게임 시작 → startGameWithLoading / 취소 → 타이틀 유지). 다시 시작은 그대로 통과 · v429: 일반·랭크·자녀 3모드 모두 시작 전 스펙 안내
  document.getElementById("startBtn").addEventListener("click", () => { runMode = "normal"; rankedRulesActive = false; selectedChuru = null; openPreRunSpec(); }); // v402: 일반 게임 스펙 요약은 항상 일반 기준으로 표시 · v405: 자녀 츄르 선택 초기화
  document.getElementById("rankedStartBtn").addEventListener("click", () => { openPreRunSpec("ranked"); }); // v429: 랭크도 시작 전 스펙(공정 모드) 안내 후 시작 — 확인하면 기존 랭크 시작과 동일하게 runMode="ranked" · selectedChuru=null · startGameWithLoading()
  // v472: 🔥 하드(불지옥) 버튼 — 관리자 테섭/해금 전엔 토스트만 (모달 유지), 허용 시 스펙 안내 후 시작
  document.getElementById("hardStartBtn")?.addEventListener("click", (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    // v488: 🔧 하드(불지옥) 점검 중 — 전원(관리자 포함) 입장 차단 + 토스트만
    if (HARD_MODE_MAINTENANCE) {
      showToast(T("🔧 하드 모드는 잠시 점검 중입니다.", "🔧 Hard mode is temporarily under maintenance."));
      return;
    }
    if (!isHardModeAllowed()) {
      showToast(isHardModeSoonLock() ? T("출시 예정인 모드예요!", "This mode is coming soon!") : T("일반 모드 1회 클리어 후 해금됩니다!", "Clear Normal once to unlock!"));
      return;
    }
    runMode = "hard";
    rankedRulesActive = false;
    selectedChuru = null;
    selectedBoot = null;
    closeModeSelectModal();
    openPreRunSpec("hard");
  });
  // === v405: 🍢 자녀 모드(고양이동산) 전용 — 츄르 선택 6종 모달 (기존 신발 선택 대체) ===
  function showChuruSelectModal() {
    mode = "level";
    try { sfx.lvup(); } catch (e) {}
    _setTxt("lvHeading", T("🍢 츄르를 골라 주세요!", "🍢 Pick Your Churu!"));
    const wrap = document.getElementById("choicesWrap");
    if (wrap) {
      resetChoicesWrap(wrap);
      _setTxt("lvSubTxt", T("고양이들이 제일 좋아하는 간식을 골라 봐요", "Choose your cat's favorite treat"));
      if (wrap.classList) wrap.classList.add("churu-grid");
      wrap.style.display = "grid";
      wrap.style.gridTemplateColumns = "repeat(2, minmax(0, 1fr))";
      wrap.style.gap = "8px";
      wrap.innerHTML = buildChuruCardsHtml();
      wrap.querySelectorAll(".choice-card[data-churu]").forEach(btn => {
        btn.addEventListener("click", () => { onPickChuru(btn.dataset.churu); });
      });
    }
    document.getElementById("titleScreen").classList.remove("open");
    document.getElementById("levelScreen").classList.add("open");
    // v406: 🎨 츄르 선택 모달 배경 — 자녀 모드 시작 아트웍 (kids_art_start.jpg)
    const _lvScrC = document.getElementById("levelScreen");
    if (_lvScrC && _lvScrC.classList) _lvScrC.classList.add("kids-churu");
  }
  function onPickChuru(id) {
    const cDef = kidsChuruDef(id);
    if (!cDef || !isKidsModeAllowed() || !isKidsModeActive()) return false;
    if (cDef.easter) {
      // 🛒 쿠팡 츄르: 실제 츄르 사러 가기 — 클릭 집계 후 게임을 시작하지 않고 타이틀로 깔끔 복귀
      try { trackBtnClick("coupang_churu"); trackBtnClick("coupang"); } catch (e) {}
      try { window.open(cDef.url, "_blank", "noopener,noreferrer"); } catch (e) {}
      selectedChuru = null;
      runMode = "normal";
      rankedRulesActive = false;
      mode = "title";
      document.getElementById("levelScreen").classList.remove("open");
      resetChoicesWrap(document.getElementById("choicesWrap"));
      document.getElementById("hud").style.display = "none";
      document.getElementById("fabStack").classList.remove("show");
      document.getElementById("specBar").classList.remove("show");
      document.getElementById("titleScreen").classList.add("open");
      try { lobbyHeartbeat(); } catch (e) {}
      try { syncBgm(); } catch (e) {}
      return false;
    }
    selectedChuru = cDef.id;
    document.getElementById("levelScreen").classList.remove("open");
    resetChoicesWrap(document.getElementById("choicesWrap"));
    startGameWithLoading();
    return true;
  }
  // v405: 🐾 자녀 모드 시작 — 고양이 집사 스킨 착용 시 해금 · v429: 시작 전 스펙 안내 먼저 → 확인 시 unlockKidsBgmGesture() + 츄르 선택 6종 모달 표시
  function startKidsGame() {
    if (!isKidsModeAllowed()) {
      if (!KIDS_MODE_ADMIN_ONLY) showToast(KIDS_MODE_UNLOCK_TOAST);
      return false;
    }
    runMode = "kids";
    rankedRulesActive = false;
    selectedChuru = null; // 새 판: 이전 츄르 선택 초기화
    selectedBoot = null;
    openPreRunSpec("kids"); // v429: 자녀 스펙 안내(장비·스킬트리·가호·컬렉션 적용 · 골드 드랍 2배 · 경험치 2배) → 확인 시 confirmPreRunSpec이 츄르 선택으로 연결
    return true;
  }
  document.getElementById("kidsStartBtn")?.addEventListener("click", () => { startKidsGame(); });
  document.getElementById("playerNameInput")?.addEventListener("input", () => { refreshKidsModeAccessUI(); refreshZerobackAccessUI(); try { refreshNokAccessUI(); } catch (e) {} });
  document.getElementById("playerNameInput")?.addEventListener("change", () => { refreshKidsModeAccessUI(); refreshZerobackAccessUI(); try { refreshNokAccessUI(); } catch (e) {} });
  document.getElementById("playerNameInput")?.addEventListener("blur", () => { refreshKidsModeAccessUI(); refreshZerobackAccessUI(); try { refreshNokAccessUI(); } catch (e) {} });
  // === v618: ✨ 첫 방문자 스포트라이트 — '게임 시작' 버튼만 빛남 (텍스트/팝업 0 · 전적 0 게스트에게만 · 1회성 영구 해제) ===
  const FIRST_VISIT_DONE_KEY = "ws_first_visit_done";
  function firstVisitDone() {
    try { return localStorage.getItem(FIRST_VISIT_DONE_KEY) === "1"; } catch (e) { return false; }
  }
  function isGuestVisitor() {
    let nick = "";
    try { nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : ""; } catch (e) {}
    if (typeof isGuestOrAnonNick === "function" ? !isGuestOrAnonNick(nick) : !!(nick && nick.toLowerCase() !== "guest")) return false; // 닉네임 있는 유저 제외
    try { if (typeof getPlayerPin === "function" && String(getPlayerPin()).length === 4) return false; } catch (e) {} // PIN 로그인 계정 제외
    return true;
  }
  function firstVisitMetaHasProgress(m) {
    if (!m || typeof m !== "object") return false;
    if (Math.max(0, Number(m.gold) || 0) > 0) return true;
    if (Math.max(0, Number(m.skinTickets) || 0) > 0) return true;
    if (Math.max(0, Number(m.churu) || 0) > 0) return true;
    if (Math.max(0, Number(m.zerobackBestMs) || 0) > 0) return true;
    if (m.normalCleared === true || m.hardCleared === true) return true;
    for (const k of ["nodes", "inv", "equipped", "ownedSkins", "puzzleCleared", "cats", "catItems", "fish", "aqItems", "unlockedChars"]) {
      const o = m[k];
      if (!o || typeof o !== "object") continue;
      for (const kk of Object.keys(o)) {
        const v = o[kk];
        if (typeof v === "boolean") { if (v) return true; }
        else if (k === "equipped") { if (v !== null && v !== undefined && isFinite(Number(v)) && Number(v) >= 0) return true; }
        else if (Number(v) > 0) return true;
      }
    }
    if (Array.isArray(m.jigsawCleared) && m.jigsawCleared.length > 0) return true;
    return false;
  }
  function firstVisitHasPlayed() {
    try { if (localStorage.getItem(RESUME_KEY)) return true; } catch (e) {} // 이어하기 저장 = 이미 판 진행
    try { if (localStorage.getItem("ws_speed_v1") !== null) return true; } catch (e) {} // 인게임 속도 조절 흔적
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw && raw !== "null") { if (firstVisitMetaHasProgress(JSON.parse(raw))) return true; }
    } catch (e) {}
    try { if (typeof meta !== "undefined" && firstVisitMetaHasProgress(meta)) return true; } catch (e) {}
    return false;
  }
  function refreshFirstVisitGuide() {
    const ts = document.getElementById("titleScreen");
    if (!ts || !ts.classList) return false;
    let show = false;
    try { show = ts.classList.contains("open") && !firstVisitDone() && isGuestVisitor() && !firstVisitHasPlayed(); } catch (e) { show = false; }
    try { ts.classList.toggle("first-visit-guide", !!show); } catch (e) {}
    return !!show;
  }
  function markFirstVisitDone() {
    try { localStorage.setItem(FIRST_VISIT_DONE_KEY, "1"); } catch (e) {}
    try { const ts = document.getElementById("titleScreen"); if (ts && ts.classList) ts.classList.remove("first-visit-guide"); } catch (e) {}
  }
  // === v437: 🏆 로비 단일 로열 골드 '게임 시작' 버튼 → 모드 선택 모달 (#modeSelectModal) ===
  // 기존 6버튼(#startBtn·#rankedStartBtn·#kidsStartBtn·#openJigsawBtn·#openCardFlipBtn·#openZerobackBtn)은 모달 안으로 이동만 함 —
  // 각 버튼의 기존 리스너·가드·스펙 모달·층르 선택·프레즌스 트리거·applyLang 은 전부 그대로 유지된다.
  function openModeSelectModal() {
    try { refreshV472AccessUI(); } catch (e) {} // v472: 하드 버튼 출시 예정/해금 배지 최신화
    const m = document.getElementById("modeSelectModal");
    if (m && m.classList) m.classList.add("open");
    try { startPvpModalRefresh(); refreshPvpQueue(false); } catch (e) {} // v455: 대기 N명 배지 최신화
  }
  function closeModeSelectModal() {
    const m = document.getElementById("modeSelectModal");
    if (m && m.classList) m.classList.remove("open");
    try { stopPvpModalRefreshIfIdle(); } catch (e) {}
  }
  document.getElementById("lobbyStartOpenBtn")?.addEventListener("click", () => { try { markFirstVisitDone(); } catch (e) {} openModeSelectModal(); }); // v618: '게임 시작' 탭 즉시 첫 방문자 스포트라이트 영구 해제
  document.getElementById("modeSelectCloseBtn")?.addEventListener("click", () => { closeModeSelectModal(); });
  document.getElementById("modeSelectModal")?.addEventListener("click", (e) => {
    if (e && e.target === document.getElementById("modeSelectModal")) closeModeSelectModal();
  });
  // 6개 모드 버튼 중 하나를 탭하면 모달 즉시 닫힘 (기존 리스너는 그대로 실행됨)
  ["startBtn", "rankedStartBtn", "kidsStartBtn", "openJigsawBtn", "openCardFlipBtn", "openZerobackBtn"].forEach((id) => {
    document.getElementById(id)?.addEventListener("click", () => { try { markFirstVisitDone(); } catch (e) {} closeModeSelectModal(); }); // v618: 모드 진입 즉시 첫 방문자 스포트라이트 영구 해제
  });
  // === v451: ⚔️ 1:1 실시간 대전 3종 (오목 · 파이브 다이스 · 1~5 카드) — 출시예정 버튼 ===
  // 탭하면 토스트 안내만 표시: 모드 선택 모달은 그대로 열려 있고 게임은 시작하지 않는다.
  const PVP_SOON_GAMES = [
    { id: "pvpOmokBtn", ko: "오목", en: "Omok" },
    { id: "pvpCard15Btn", ko: "1~5 카드", en: "1~5 Card" },
  ];
  PVP_SOON_GAMES.forEach((g) => {
    document.getElementById(g.id)?.addEventListener("click", (e) => {
      if (e && e.preventDefault) e.preventDefault();
      if (e && e.stopPropagation) e.stopPropagation();
      showToast(T(`⚔️ [${g.ko}] 실시간 1:1 대전 출시 예정이에요!`, `⚔️ [${g.en}] 1v1 PvP Arena coming soon!`));
    });
  });
  // === v521: 🎣 서브게임 '낚시' — v533 정식 출시(LIVE · 꿀밍 + 낚시꾼 스킨 착용 시 입장) → 모드 선택 모달 닫고 낚싯대 선택 화면 ===
  document.getElementById("fishingSoonBtn")?.addEventListener("click", (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    if (typeof openFishingEntry === "function") {
      try { markFirstVisitDone(); } catch (err) {} // v618: 낚시 진입 즉시 첫 방문자 스포트라이트 영구 해제
      closeModeSelectModal();
      openFishingEntry();
      return;
    }
    showToast(T("🎣 낚시 모드는 곧 출시될 예정이에요!", "🎣 Fishing mode is coming soon!"));
  });
  // === v522: 📚 서브게임 '독서' (출시예정) — 탭하면 토스트 안내만 표시 (모달 유지 · 게임 시작 안 함) ===
  document.getElementById("readingSoonBtn")?.addEventListener("click", (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    showToast(T("📚 독서 모드는 곧 출시될 예정이에요!", "📚 Reading mode is coming soon!"));
  });
  // v453: 🎲 파이브 다이스 정식 출시 — 모드 선택 모달을 닫고 1:1 대전 로비(#pvpLobbyModal)를 연다
  document.getElementById("pvpFiveDiceBtn")?.addEventListener("click", (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    try { markFirstVisitDone(); } catch (err) {} // v618: 대전 진입 즉시 첫 방문자 스포트라이트 영구 해제
    closeModeSelectModal();
    openPvpLobby();
  });
  document.getElementById("retryBtn").addEventListener("click", startGame);
  document.getElementById("toTitleBtn").addEventListener("click", () => {
    mode = "title";
    rankedRulesActive = false;
    runMode = "normal"; // v402: 결과 → 타이틀 복귀 시 항상 일반 모드로 리셋 (자녀 모드 BGM/규칙 잔류 방지)
    selectedChuru = null; // v405: 자녀 츄르 선택 초기화
    document.getElementById("resultScreen").classList.remove("open");
    document.getElementById("resultScreen").classList.remove("kids-result-lose", "kids-result-clear"); // v406: 자녀 결과 배경 원복
    document.getElementById("speedBtn").style.display = "none"; // v406: 타이틀 위로 속도 버튼이 남지 않게
    document.getElementById("hud").style.display = "none";
    document.getElementById("fabStack").classList.remove("show");
    document.getElementById("specBar").classList.remove("show");
    document.getElementById("taliScreen").classList.remove("open");
    document.getElementById("specScreen").classList.remove("open");
    document.getElementById("titleScreen").classList.add("open");
    lobbyHeartbeat();
  });
  document.getElementById("soundBtn").addEventListener("click", () => {
    soundOn = !soundOn;
    if (soundOn) ensureAudio();
    else { bgm.pause(); kidsBgm.pause(); }
    try { syncBgm(); } catch (e) {}
    try { if (typeof syncFishingBgm === "function") syncFishingBgm(); } catch (e) {} // v553: 🎵 낚시 전용 BGM도 즉시 음소거/해제
    syncHUD();
  });
  // v621: 🎚️ 복귀 1초 멈춤 ON/OFF 토글 — 일시정지 모달 · 레벨업/스킬 선택창(#levelScreen) 양쪽 버튼 동기화 (기본 OFF)
  ["pauseGraceToggleBtn", "levelGraceToggleBtn"].forEach((_graceId) => {
    const _graceBtn = document.getElementById(_graceId);
    if (_graceBtn) _graceBtn.addEventListener("click", () => { try { toggleResumeGrace(); } catch (e) {} });
  });
  document.getElementById("pauseBtn").addEventListener("click", () => {
    if (mode !== "play") return;
    if (typeof saveResumeRun === "function") saveResumeRun();
    mode = "pause";
    document.getElementById("pauseScreen").classList.add("open");
  });
  document.getElementById("resumeBtn").addEventListener("click", () => {
    mode = "play";
    document.getElementById("pauseScreen").classList.remove("open");
  });
  document.getElementById("quitBtn").addEventListener("click", () => {
    if (typeof clearResumeRun === "function") clearResumeRun();
    mode = "title";
    rankedRulesActive = false;
    runMode = "normal"; // v402: 일시정지 → 타이틀 복귀 시 일반 모드로 리셋
    selectedChuru = null; // v405: 자녀 츄르 선택 초기화
    document.getElementById("pauseScreen").classList.remove("open");
    document.getElementById("speedBtn").style.display = "none"; // v406: 타이틀 위로 속도 버튼이 남지 않게
    document.getElementById("hud").style.display = "none";
    document.getElementById("fabStack").classList.remove("show");
    if (typeof refreshResumeBar === "function") refreshResumeBar();
    document.getElementById("specBar").classList.remove("show");
    document.getElementById("taliScreen").classList.remove("open");
    document.getElementById("specScreen").classList.remove("open");
    document.getElementById("titleScreen").classList.add("open");
    lobbyHeartbeat();
  });
