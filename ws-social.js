/*! ws-social.js — v461 · wizard-survivor.html 에서 원본 순서 그대로 분리한 클래식 스크립트 (전역 스코프 공유 · 동작 무변경)
 *    소스 구간: wizard-survivor.html v460 원본 15014–20036행
 *    내용: 소셜·수집·미니게임 UI: 핀치줌 차단·한줄평 게시판·미니게임 랭킹 서브탭·플로팅/대전 로비 전체 채팅·골드 전광판(마퀴 티커)·제작일지·게임 시작 전 스펙 모달·고양이 임시보호소/거래소/컬렉션 랭킹·엽서 짝맞추기·제로백측정·확성기권·미니게임 랭킹·UI 이벤트 바인딩·v437 로비 검증 훅
 */
  // v353: Block iOS Safari pinch-zoom & double-tap zoom completely (buttons/inputs keep fast-tap clicks)
  document.addEventListener("dblclick", e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  ["gesturestart", "gesturechange", "gestureend"].forEach(ev => {
    document.addEventListener(ev, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  });
  document.addEventListener("touchstart", e => {
    if (e.touches && e.touches.length > 1 && e.cancelable) e.preventDefault();
  }, { passive: false });
  let _lastTouchEnd = 0;
  const _ZOOM_GUARD_SKIP = "button, a, input, select, textarea, label, [role='button'], [onclick], [data-visit-nick]";
  document.addEventListener("touchend", e => {
    const now = Date.now();
    const t = e.target;
    const skip = (t && t.closest && t.closest(_ZOOM_GUARD_SKIP)) || (e.changedTouches && e.changedTouches.length > 1);
    if (now - _lastTouchEnd <= 320 && !skip && e.cancelable) {
      e.preventDefault();
    }
    _lastTouchEnd = now;
  }, { passive: false });

  // --- Feedback / One-line Review Board (Firebase /feedback.json + 👍/👎 votes) ---
  const FB_BOARD_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/feedback";
  const FB_VOTE_KEY = "ws_fb_votes_v1";
  const FB_LAST_POST_KEY = "ws_fb_last_ts_v1";
  let fbSortMode = "best"; // "best" (up-down) | "new" (ts)
  const getFbVotes = () => { try { return JSON.parse(localStorage.getItem(FB_VOTE_KEY) || "{}") || {}; } catch (e) { return {}; } };
  const setFbVotes = v => { try { localStorage.setItem(FB_VOTE_KEY, JSON.stringify(v)); } catch (e) {} };
  const fmtFbTime = ts => {
    if (!ts) return "";
    const d = new Date(ts);
    return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  async function loadFbBoard() {
    const listEl = document.getElementById("fbList");
    const sumEl = document.getElementById("fbSummary");
    const stEl = document.getElementById("fbState");
    if (!listEl) return;
    if (stEl) stEl.textContent = "불러오는 중...";
    try {
      const res = await fetch(`${FB_BOARD_BASE}.json`, { cache: "no-store" });
      const data = res.ok ? await res.json() : null;
      const rows = [];
      let totalUp = 0, totalDown = 0;
      if (data && typeof data === "object") {
        for (const [id, r] of Object.entries(data)) {
          if (!r || typeof r !== "object" || !r.msg) continue;
          const up = Math.max(0, Math.floor(Number(r.up) || 0));
          const down = Math.max(0, Math.floor(Number(r.down) || 0));
          totalUp += up;
          totalDown += down;
          rows.push({ id, nick: String(r.nick || "익명"), msg: String(r.msg), up, down, ts: Number(r.ts) || 0 });
        }
      }
      if (fbSortMode === "best") {
        rows.sort((a, b) => ((b.up - b.down) - (a.up - a.down)) || (b.up - a.up) || (b.ts - a.ts));
      } else {
        rows.sort((a, b) => b.ts - a.ts);
      }
      if (sumEl) {
        sumEl.innerHTML = `<span style="color:#4ade80;">👍 추천 ${totalUp}</span><span style="color:#475569;">|</span><span style="color:#f87171;">👎 비추천 ${totalDown}</span><span style="color:#475569;">|</span><span style="color:#94a3b8;">글 ${rows.length}개</span>`;
      }
      if (stEl) stEl.textContent = "";
      if (!rows.length) {
        listEl.innerHTML = `<div style="padding:20px 8px;text-align:center;color:#64748b;font-size:12.5px;font-weight:700;">아직 첫 한줄평이 없어요! 첫 리뷰를 남겨 보세요!</div>`;
        return;
      }
      const votes = getFbVotes();
      listEl.innerHTML = rows.slice(0, 50).map(r => {
        const my = votes[r.id] || "";
        const upActive = my === "up" ? "border-color:#4ade80;background:rgba(20,83,45,0.85);color:#bbf7d0;" : "border-color:#334155;background:#1e293b;color:#cbd5e1;";
        const dnActive = my === "down" ? "border-color:#f87171;background:rgba(127,29,29,0.85);color:#fecaca;" : "border-color:#334155;background:#1e293b;color:#cbd5e1;";
        return `
          <div style="background:rgba(15,23,42,0.88);border:1px solid #334155;border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:5px;">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;">
              <b style="color:#7dd3fc;">${escHtml(r.nick)}</b>
              <span style="color:#64748b;">${fmtFbTime(r.ts)}</span>
            </div>
            <div style="font-size:12.5px;color:#f1f5f9;font-weight:700;line-height:1.4;word-break:break-word;">${escHtml(r.msg)}</div>
            <div style="display:flex;gap:6px;justify-content:flex-end;">
              <button type="button" data-fb-vote="up" data-fb-id="${escHtml(r.id)}" style="font:inherit;padding:3px 9px;border-radius:999px;border:1px solid;font-size:11px;font-weight:800;cursor:pointer;${upActive}">👍 ${r.up}</button>
              <button type="button" data-fb-vote="down" data-fb-id="${escHtml(r.id)}" style="font:inherit;padding:3px 9px;border-radius:999px;border:1px solid;font-size:11px;font-weight:800;cursor:pointer;${dnActive}">👎 ${r.down}</button>
            </div>
          </div>`;
      }).join("");
      listEl.querySelectorAll("[data-fb-vote]").forEach(btn => {
        btn.onclick = async () => {
          const id = btn.getAttribute("data-fb-id");
          const kind = btn.getAttribute("data-fb-vote");
          const v = getFbVotes();
          if (v[id]) {
            if (stEl) stEl.textContent = "이미 투표한 글이에요!";
            return;
          }
          try {
            const curRes = await fetch(`${FB_BOARD_BASE}/${id}.json`, { cache: "no-store" });
            const cur = curRes.ok ? await curRes.json() : null;
            if (!cur) return;
            const nextVal = Math.max(0, Math.floor(Number(cur[kind]) || 0)) + 1;
            await fetch(`${FB_BOARD_BASE}/${id}.json`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ [kind]: nextVal }),
            });
            v[id] = kind;
            setFbVotes(v);
            loadFbBoard();
          } catch (e) {
            if (stEl) stEl.textContent = "투표 중 오류가 났어요.";
          }
        };
      });
    } catch (e) {
      if (stEl) stEl.textContent = "게시판을 불러오지 못했어요.";
    }
  }
  document.getElementById("shareRecordBtn")?.addEventListener("click", async () => {
    try { trackBtnClick("share_record"); } catch (e) {} // v415: 클릭 즉시 집계
    const tStr = document.getElementById("resTime")?.textContent || "00:00";
    const lvStr = document.getElementById("resLv")?.textContent || String(lv || 1);
    const kStr = document.getElementById("resKills")?.textContent || String(kills || 0);
    const isClr = (document.getElementById("resTitle")?.textContent || "").includes("CLEAR");
    const url = "https://kimtaejin87-pixel.github.io/lineage-ev/wizard-survivor.html";
    const _shKids = (typeof isKidsModeActive === "function") && isKidsModeActive(); // v405: 자녀 모드 공유 문구 "마리"
    const _shHard = (typeof isHardModeActive === "function") && isHardModeActive(); // v472: 🔥 하드 모드 공유 문구 [하드] / [H]
    const _shHardTag = _shHard ? T("[하드] ", "[Hard] ") : ""; // v535: 표시 이름 통일
    const _shKuKo = _shKids ? "마리" : "킬";
    const _shKuEn = _shKids ? " fed" : " kills";
    const headline = isClr
      ? T(`${_shHardTag}마법사 서바이버 클리어 ${tStr} (Lv.${lvStr} · ${kStr}${_shKuKo})`, `${_shHardTag}Wizard Survivor CLEAR ${tStr} (Lv.${lvStr} · ${kStr}${_shKuEn})`)
      : T(`${_shHardTag}마법사 서바이버 ${tStr} (Lv.${lvStr} · ${kStr}${_shKuKo})`, `${_shHardTag}Wizard Survivor ${tStr} (Lv.${lvStr} · ${kStr}${_shKuEn})`);
    const shareText = `${headline}\n${url}`;
    const btn = document.getElementById("shareRecordBtn");
    let shared = false;
    let method = "";
    try {
      if (navigator.share) {
        await navigator.share({ title: T("마법사 서바이버", "Wizard Survivor"), text: shareText });
        shared = true;
        method = "share";
      }
    } catch (e) {
      if (e && e.name === "AbortError") return; // 사용자가 공유 취소 → 보상 없음
    }
    if (!shared) {
      try {
        await navigator.clipboard.writeText(shareText);
        shared = true;
        method = "clipboard";
      } catch (e) {
        prompt(T("아래 내용을 복사해서 공유해 주세요!", "Copy the text below to share!"), shareText);
        return;
      }
    }
    if (!shared) return;
    const st = getShareRewardState();
    if (st.rem > 0) {
      grantShareReward(btn);
    } else {
      showShareBtnTempLabel(method === "share" ? "✅ 공유 완료!" : "✅ 기록 + 링크 복사 완료!", 1800);
    }
  });

  function selectRankBoard(board, refetch = true) {
    try { resetRankListCollapse(); } catch (e) {} // v594: 탭/모드 전환 시 상위 3위 기본(접힘)으로 초기화
    let b = rankDisplayBoard(board); // v534: normal(일반 1-7) | hard(일반 8-14) | ranked | kids | fishing
    if (b === "kids" && !isKidsModeButtonVisible()) b = "normal"; // v402: 관리자 전용 베타 — 권한 없으면 자녀 모드 랭킹 접근 차단
    window._rankBoard = b;
    const cached = rankDisplayListForBoard(b); // v534: 서브탭별 표시 목록 (일반 1-7 / 일반 8-14 분리 · 집사 · 낚시)
    window._lastRanks = cached;
    renderRankList("rankList", cached);
    renderRankList("resRankList", cached);
    if (refetch) syncGlobalRanks(["rankList", "resRankList"], b);
  }
  document.querySelectorAll("[data-rank-board-tabs] button[data-rb]").forEach(btn => {
    btn.addEventListener("click", () => { // v534: 메인 서브탭 — 일반 1-7 · 일반 8-14 · 랭크
      window._rankMode = "main";
      selectRankBoard(btn.getAttribute("data-rb"));
    });
  });
  document.querySelectorAll("[data-sub-rank-tabs] button[data-rsb]").forEach(btn => {
    btn.addEventListener("click", () => { // v534: 서브 서브탭 — 집사 · 낚시
      window._rankMode = "sub";
      selectRankBoard(btn.getAttribute("data-rsb"));
    });
  });
  document.querySelectorAll("[data-rank-tabs] button[data-rm]").forEach(btn => {
    btn.addEventListener("click", () => {
      try { resetRankListCollapse(); } catch (e) {} // v594: 랭킹 탭 전환 시 접힘 초기화
      window._rankMode = btn.getAttribute("data-rm") || "main";
      if (window._rankMode === "main") { // v534: 메인 탭 — 일반 1-7 · 일반 8-14 · 랭크 서브탭 유지
        const cur = (window._rankBoard === "normal" || window._rankBoard === "hard" || window._rankBoard === "ranked") ? window._rankBoard : "normal";
        selectRankBoard(cur);
        return;
      }
      if (window._rankMode === "sub") { // v534: 서브 탭 — 집사 · 낚시 서브탭
        const cur = (window._rankBoard === "kids" || window._rankBoard === "fishing") ? window._rankBoard : "kids";
        selectRankBoard(cur);
        return;
      }
      if (window._rankMode === "fishing") { // v533 호환: 🎣 낚시 랭킹 단독 모드
        window._fishingRanks = sortFishingRanks(readRankKey(RANK_KEY_FISHING));
        renderRankList("rankList", window._fishingRanks);
        renderRankList("resRankList", window._fishingRanks);
        try { syncFishingRankList(["rankList"]); } catch (e) {}
        return;
      }
      renderRankList("rankList", window._lastRanks || []);
      renderRankList("resRankList", window._lastRanks || []);
      if (window._rankMode === "loot" || window._rankMode === "gear" || window._rankMode === "skin" || window._rankMode === "rp") {
        fetchSideRanks(window._rankMode);
      }
    });
  });
  // v418: 🏆 미니게임 랭킹 서브탭 (퍼즐 / 카드 / 제로백) — 제로백은 관리자만
  document.addEventListener("click", (e) => {
    const tbtn = (e && e.target && typeof e.target.closest === "function") ? e.target.closest("[data-mrt]") : null;
    if (!tbtn) return;
    const tab = tbtn.getAttribute("data-mrt") || "puzzle";
    if (tab === "zeroback" && (typeof isZerobackAdmin !== "function" || !isZerobackAdmin())) return;
    if (tab !== "puzzle" && tab !== "card" && tab !== "zeroback") return;
    try { resetRankListCollapse(); } catch (e) {} // v594: 미니게임 랭킹 서브탭 전환 시 접힘 초기화
    window._miniRankTab = tab;
    renderRankList("rankList", window._lastRanks || []);
    renderRankList("resRankList", window._lastRanks || []);
    fetchSideRanks("rp");
  });

  bindMultiTouchBtn("slowToggleBtn", () => {
    if (!isKidsModeActive() && isPaladinChar()) return; // v474: 🛡️ 꿀밍은 타임 슬로우 비활성 — Lv.50 '성광의 장벽' 패시브로 대체
    if (!isKidsModeActive() && isNokChar()) return; // v586: 🪶 녹은 타임 슬로우 비활성 — Lv.50 '날개 올가미' 액티브로 대체
    if (window._slowOn) {
      showToast("⏳ 발동 중엔 해제할 수 없어요!");
      return;
    }
    if ((window._slowCd || 0) > 0) {
      showToast(`⏳ 재사용 대기 ${(window._slowCd).toFixed(1)}초`);
      return;
    }
    if (hp <= 2) {
      showToast("⏳ HP가 2 초과일 때만 사용 가능!");
      return;
    }
    window._slowOn = true;
    showToast(isKidsModeActive() ? "⏳ 신중한 간식타임!" : "⏳ 타임 슬로우 발동!");
  });

  const FB_CHAT_URL = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/chat.json";
  window._chatMsgs = [];
  let _chatLastSend = 0;
  /* v559-chat-unread:start */
  // v559: 💬 전체 채팅 미읽음 레드닷 — 마지막으로 채팅을 확인한 시각(localStorage) 이후 남의 새 메시지가 있으면 상단 💬 버튼에 점 표시
  const CHAT_LAST_SEEN_KEY = "ws_chat_last_seen_ts_v1";
  function _chatStoredLastSeen() {
    try {
      const raw = localStorage.getItem(CHAT_LAST_SEEN_KEY);
      if (raw == null || raw === "") return null;
      const n = Number(raw);
      return (isFinite(n) && n > 0) ? n : null;
    } catch (e) { return null; }
  }
  var _chatLastSeenTs = _chatStoredLastSeen();
  function _chatMyNick() {
    try { return (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : ""; } catch (e) { return ""; }
  }
  function _chatListMaxTs(arr) {
    let maxTs = 0;
    if (Array.isArray(arr)) {
      for (let i = 0; i < arr.length; i++) {
        const m = arr[i];
        if (!m) continue;
        const ts = Number(m.ts) || 0;
        if (ts > maxTs) maxTs = ts;
      }
    }
    return maxTs;
  }
  function _chatSaveLastSeen(ts) {
    _chatLastSeenTs = Math.max(Number(_chatLastSeenTs) || 0, Number(ts) || 0);
    try { localStorage.setItem(CHAT_LAST_SEEN_KEY, String(Math.floor(_chatLastSeenTs))); } catch (e) {}
    return _chatLastSeenTs;
  }
  function _chatSetUnreadDot(show) {
    const d = document.getElementById("chatUnreadDot");
    if (!d) return;
    d.style.display = show ? "block" : "none";
  }
  function isLobbyChatOpen() {
    const fl = document.getElementById("lobbyChatFloat");
    return !!(fl && fl.classList && fl.classList.contains("open"));
  }
  function markChatSeen() {
    const list = Array.isArray(window._chatMsgs) ? window._chatMsgs : [];
    if (_chatLastSeenTs == null) {
      const maxTs = _chatListMaxTs(list);
      _chatSaveLastSeen(maxTs > 0 ? maxTs : Date.now());
    } else {
      _chatSaveLastSeen(_chatListMaxTs(list));
    }
    _chatSetUnreadDot(false);
    return _chatLastSeenTs;
  }
  function updateChatUnreadDot(arr) {
    const list = Array.isArray(arr) ? arr : (Array.isArray(window._chatMsgs) ? window._chatMsgs : []);
    const maxTs = _chatListMaxTs(list);
    if (_chatLastSeenTs == null) { // v559: 첫 방문(저장된 시각 없음) — 지금 있는 메시지 기준으로 시작해 과거 채팅으로 레드닷이 뜨지 않게
      _chatSaveLastSeen(maxTs > 0 ? maxTs : Date.now());
    }
    if (isLobbyChatOpen()) { // 채팅창이 열려 있으면 보고 있는 것 — 최신까지 읽음 처리하고 레드닷 숨김
      _chatSaveLastSeen(maxTs);
      _chatSetUnreadDot(false);
      return false;
    }
    const mine = _chatMyNick();
    let hasNew = false;
    if (mine && mine !== "익명") {
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        if (!m) continue;
        const n = String(m.nick == null ? "" : m.nick).trim();
        if (n === mine) continue; // 내 메시지는 미읽음에서 제외
        if ((Number(m.ts) || 0) > _chatLastSeenTs) { hasNew = true; break; }
      }
    } else { // 닉네임 없는 게스트 — 내 메시지를 닉으로 가를 수 없으니 모든 새 메시지를 미읽음으로
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        if (m && (Number(m.ts) || 0) > _chatLastSeenTs) { hasNew = true; break; }
      }
    }
    _chatSetUnreadDot(hasNew);
    return hasNew;
  }
  /* v559-chat-unread:end */
  async function syncGlobalChat() {
    try {
      const res = await fetch(FB_CHAT_URL, { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      const arr = d && typeof d === "object"
        ? Object.values(d).filter(Boolean).sort((a, b) => (a.ts || 0) - (b.ts || 0)).slice(-40)
        : [];
      window._chatMsgs = arr;
      renderChatList();
      try { updateChatUnreadDot(arr); } catch (e) {}
    } catch (e) {}
  }
  // v459: 글로벌 전체 채팅 전송 코어 — 플로팅 채팅(chatInput)과 대전 로비 내장 채팅(pvpLobbyChatInput)이 같은 엔드포인트·중복방지·캐시를 공유
  async function sendGlobalChatCore(inp, st) {
    const msg = (inp ? inp.value : "").trim().slice(0, 80);
    if (!msg) return false;
    const nowMs = Date.now();
    if (nowMs - _chatLastSend < 3000) {
      if (st) st.textContent = "도배 방지: 3초 뒤에 다시 입력해 주세요.";
      return false;
    }
    _chatLastSend = nowMs;
    const nick = (typeof getPlayerName === "function" && getPlayerName()) ? getPlayerName() : "익명";
    if (inp) inp.value = "";
    if (st) st.textContent = "전송 중...";
    try {
      await fetch(FB_CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nick, msg, ts: nowMs }),
      });
      if (st) st.textContent = "";
      // v459: 낙관적 반영 — 두 채팅창(플로팅 · 대전 로비 내장)에 즉시 표시한 뒤 서버 목록으로 재동기화
      try {
        const cur = Array.isArray(window._chatMsgs) ? window._chatMsgs.slice() : [];
        cur.push({ nick, msg, ts: nowMs });
        window._chatMsgs = cur.slice(-40);
        renderChatList();
      } catch (e) {}
      try { _chatSaveLastSeen(nowMs); _chatSetUnreadDot(false); } catch (e) {} // v559: 내가 보낸 메시지로는 레드닷이 뜨지 않게
      syncGlobalChat();
      return true;
    } catch (e) {
      if (st) st.textContent = "전송 실패. 다시 시도해 주세요.";
      return false;
    }
  }
  function sendGlobalChat() { return sendGlobalChatCore(document.getElementById("chatInput"), document.getElementById("chatState")); }
  function sendPvpLobbyChat() { return sendGlobalChatCore(document.getElementById("pvpLobbyChatInput"), document.getElementById("pvpLobbyChatState")); }
  // v556: 🍽️ 오늘 뭐 먹지? 주사위 결과 문장을 채팅으로 올리는 텍스트 전송 헬퍼 (기존 글로벌 채팅과 같은 엔드포인트 · 도배 방지 3초 · 낙관적 반영 공유 · 최대 80자)
  async function sendGlobalChatText(text) {
    const msg = String(text == null ? "" : text).trim().slice(0, 80);
    if (!msg) return false;
    const nowMs = Date.now();
    if (nowMs - _chatLastSend < 3000) {
      try { if (typeof showToast === "function") showToast(T("도배 방지: 3초 뒤에 다시 시도해 주세요.", "Slow down: try again in 3 seconds.")); } catch (e) {}
      return false;
    }
    _chatLastSend = nowMs;
    const nick = (typeof getPlayerName === "function" && getPlayerName()) ? getPlayerName() : "익명";
    try {
      await fetch(FB_CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nick, msg, ts: nowMs }),
      });
      try {
        const cur = Array.isArray(window._chatMsgs) ? window._chatMsgs.slice() : [];
        cur.push({ nick, msg, ts: nowMs });
        window._chatMsgs = cur.slice(-40);
        renderChatList();
      } catch (e) {}
      try { _chatSaveLastSeen(nowMs); _chatSetUnreadDot(false); } catch (e) {} // v559: 내가 보낸 메시지로는 레드닷이 뜨지 않게
      syncGlobalChat();
      return true;
    } catch (e) { return false; }
  }
  // v459: 대전 로비 내장 전체 채팅 활성 상태 — 별도 setInterval 없이 기존 6초 전역 syncGlobalChat() 을 그대로 재사용한다
  var _pvpLobbyChatActive = false;
  function pvpLobbyChatActivate() {
    _pvpLobbyChatActive = true;
    try { renderChatList(); } catch (e) {}
    try { updateLobbyChatLive(); } catch (e) {}
    try { syncGlobalChat(); } catch (e) {} // 즉시 1회 갱신 · 주기 갱신은 기존 전역 6초 인터벌이 담당 (중복 폴링 없음)
  }
  function pvpLobbyChatDeactivate() {
    if (!_pvpLobbyChatActive) return;
    _pvpLobbyChatActive = false; // 이후 전역 syncGlobalChat() 이 와도 내장 목록은 더 이상 갱신하지 않는다
    try {
      const st = document.getElementById("pvpLobbyChatState"); if (st) st.textContent = "";
      const inp = document.getElementById("pvpLobbyChatInput");
      if (inp && document.activeElement === inp) inp.blur();
    } catch (e) {}
  }
  // v437: 플로팅 채팅 열기/접기 — 접기 ▼ 또는 상단바 💬 채팅 토글 (구 채팅 드로어 대체 · 자동 포커스 없음)
  function setLobbyChatOpen(open) {
    const fl = document.getElementById("lobbyChatFloat");
    if (!fl) return false;
    fl.classList.toggle("open", !!open);
    try { if (open) { markChatSeen(); renderChatList(); syncGlobalChat(); updateLobbyChatLive(); } else { updateChatUnreadDot(); } } catch (e) {}
    return !!open;
  }
  function toggleLobbyChatFloat() {
    const fl = document.getElementById("lobbyChatFloat");
    return setLobbyChatOpen(fl ? !fl.classList.contains("open") : false);
  }
  // v437: 플로팅 채팅 위치 — 로비 히어로 카드(char-grid) 중간 높이에 맞춰 중앙 배치 (위: 상단바·티커·지갑·히어로 상단 노출 / 아래·양옆: 메뉴·랭킹·푸터 노출)
  function layoutLobbyChatFloat() {
    const el = document.getElementById("lobbyChatFloat");
    const cg = document.getElementById("charGrid");
    if (!el || !cg) return;
    if (el.classList.contains("kb-open")) return; // v438: iOS 키보드 고정 중에는 가시영역 레이아웃을 덮어쓰지 않는다
    try {
      const appEl = document.getElementById("app");
      const ar = appEl ? appEl.getBoundingClientRect() : { top: 0 };
      const r = cg.getBoundingClientRect();
      if (!(r.height > 0)) return;
      const top = Math.round(r.top - ar.top + r.height * 0.5);
      if (isFinite(top) && top > 0) el.style.top = top + "px";
    } catch (e) {}
  }
  // === v438: iOS Safari 키보드 점프 수정 — 입력 포커스 중에는 가시 영역(visualViewport) 안에 패널을 고정하고, 로비 화면은 위로 밀리지 않게 ===
  let _lcfKbOpen = false;
  let _lcfKbScrollFixAt = 0;
  function _lcfResetKbLayout() {
    const el = document.getElementById("lobbyChatFloat");
    if (!el) return;
    const was = _lcfKbOpen || el.classList.contains("kb-open");
    _lcfKbOpen = false;
    el.classList.remove("kb-open");
    el.style.maxHeight = "";
    el.style.top = "";
    if (was) {
      try { layoutLobbyChatFloat(); } catch (e) {}
      try { const ts = document.getElementById("titleScreen"); if (ts) ts.scrollTop = 0; } catch (e) {}
      try { window.scrollTo(0, 0); } catch (e) {}
    }
  }
  function _lcfApplyKbLayout() {
    const el = document.getElementById("lobbyChatFloat");
    const inp = document.getElementById("chatInput");
    const vv = window.visualViewport;
    if (!el || !inp || !vv) return;
    if (document.activeElement !== inp) { if (_lcfKbOpen) _lcfResetKbLayout(); return; }
    const kb = window.innerHeight - vv.height; // iOS는 innerHeight를 유지하고 visualViewport.height가 줄어든다
    if (kb < 100) { if (_lcfKbOpen) _lcfResetKbLayout(); return; }
    const vTop = Math.max(0, Math.round(vv.offsetTop));
    const vBot = Math.round(vv.offsetTop + vv.height);
    const maxH = Math.max(120, Math.round(vv.height) - 8);
    el.classList.add("kb-open");
    el.style.maxHeight = maxH + "px";
    _lcfKbOpen = true;
    const h = Math.min(el.offsetHeight || 264, maxH);
    // 키보드 바로 위에 바닥 고정 — 화면 위쪽 여백이 모자라면 그쪽에 맞춥니다
    el.style.top = Math.max(vTop + 6, vBot - h - 6) + "px";
    try { const cl = document.getElementById("chatList"); if (cl) cl.scrollTop = cl.scrollHeight; } catch (e) {}
  }
  function _lcfOnViewportChange() {
    try {
      const inp = document.getElementById("chatInput");
      const fl = document.getElementById("lobbyChatFloat");
      if (!inp || !fl) return;
      const vv = window.visualViewport;
      if (document.activeElement !== inp || !vv) { if (_lcfKbOpen) _lcfResetKbLayout(); return; }
      if (window.innerHeight - vv.height < 100) { if (_lcfKbOpen) _lcfResetKbLayout(); return; }
      if (vv.offsetTop > 2) { // iOS가 화면을 위로 밀었으면 조용히 제자리로 (200ms 스로틀)
        const t = Date.now();
        if (t - _lcfKbScrollFixAt > 200) { _lcfKbScrollFixAt = t; try { window.scrollTo(0, 0); } catch (e) {} }
      }
      _lcfApplyKbLayout();
    } catch (e) {}
  }
  (function initLobbyChatKbFix() {
    const inp = document.getElementById("chatInput");
    if (!inp) return;
    inp.addEventListener("focus", () => {
      setTimeout(() => { try { window.scrollTo(0, 0); } catch (e) {} _lcfOnViewportChange(); }, 50);
      setTimeout(_lcfOnViewportChange, 300);
      setTimeout(_lcfOnViewportChange, 520);
    });
    inp.addEventListener("blur", () => { setTimeout(_lcfResetKbLayout, 60); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", _lcfOnViewportChange);
      window.visualViewport.addEventListener("scroll", _lcfOnViewportChange);
    }
    window.addEventListener("orientationchange", () => { setTimeout(_lcfResetKbLayout, 120); });
  })();
  window.addEventListener("resize", () => { try { layoutLobbyChatFloat(); } catch (e) {} });
  document.getElementById("openChatBtn")?.addEventListener("click", () => { toggleLobbyChatFloat(); });
  document.getElementById("lobbyChatFoldBtn")?.addEventListener("click", () => { setLobbyChatOpen(false); });
  document.getElementById("chatSendBtn")?.addEventListener("click", sendGlobalChat);
  document.getElementById("chatInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); sendGlobalChat(); }
  });
  // v459: 대전 로비 내장 전체 채팅 — 같은 글로벌 채팅으로 전송 (전송 버튼 · Enter)
  document.getElementById("pvpLobbyChatSendBtn")?.addEventListener("click", sendPvpLobbyChat);
  document.getElementById("pvpLobbyChatInput")?.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); sendPvpLobbyChat(); }
  });
  const FB_CHAT_ONLINE_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/chat_online";
  async function pingAndSyncChatOnline() {
    const sid = (typeof LIVE_SID !== "undefined" && LIVE_SID) ? LIVE_SID : "anon";
    const nick = (typeof getPlayerName === "function" && getPlayerName()) ? getPlayerName() : "익명";
    try {
      await fetch(`${FB_CHAT_ONLINE_BASE}/${sid}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nick, ts: Date.now() }),
      });
      const res = await fetch(`${FB_CHAT_ONLINE_BASE}.json`, { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      const nowMs = Date.now();
      let cnt = 0;
      if (d && typeof d === "object") {
        for (const v of Object.values(d)) {
          if (v && (nowMs - (v.ts || 0)) < 30000) cnt++;
        }
      }
      const el = document.getElementById("chatOnlineCnt");
      if (el) el.textContent = T(`● ${Math.max(1, cnt)}명`, `● ${Math.max(1, cnt)} online`);
    } catch (e) {}
  }
  window.addEventListener("pagehide", () => {
    const sid = (typeof LIVE_SID !== "undefined" && LIVE_SID) ? LIVE_SID : "";
    if (!sid) return;
    try { fetch(`${FB_CHAT_ONLINE_BASE}/${sid}.json`, { method: "DELETE", keepalive: true }); } catch (e) {}
  });
  setInterval(pingAndSyncChatOnline, 10000);
  pingAndSyncChatOnline();

  setInterval(syncGlobalChat, 6000);
  syncGlobalChat();

  // === v387: 전용 골드 전광판(마퀴 티커) + 100,000G 골드 등록(10분·최대 20자·최대 5명) + 영구 내부 감사 로그 ===
  // === v387: 전용 골드 전광판(마퀴 티커) + 100,000G 골드 등록(10분·최대 20자·최대 5명) + 영구 내부 감사 로그 ===
  // === v388: #tickerBar 비활성화(표시 전용·pointer-events:none) · v389: 빈틈없는 연속 열차 스크롤(48px 간격) + 항목 종류별 컬러 팔레트 ===
  /* v387-ticker:start */
  const FB_TICKER_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app";
  const TICKER_SHOUTS_URL = FB_TICKER_BASE + "/ticker_shouts.json";
  const TICKER_AUDIT_URL = FB_TICKER_BASE + "/ticker_shout_logs.json";
  const TICKER_MARKET_URL = FB_TICKER_BASE + "/market/listings.json";
  const TICKER_ADS_URL = FB_TICKER_BASE + "/ads.json";
  // v450: 전광판 정가 복구 — 실제 차감/환불/로그 cost 100,000G (v392 프로모션 종료 · 취소선/배지 제거)
  const TICKER_COST_ORIGINAL = 100000;
  const TICKER_COST = 100000;
  const TICKER_DURATION_MS = 10 * 60 * 1000;
  const TICKER_MAX_LEN = 20;
  const TICKER_MAX_ACTIVE = 5;
  // === v569: ⏳ 전광판 예약 대기 (Dynamic Surge Pricing Queue · 최대 50) ===
  //  - 0–4/5 이용중: 즉시 송출 100,000G 또는 확성기권 1장 (기존과 동일)
  //  - 5/5 만석: 예약 대기 N번째 비용 = (2 + N) × 100,000G · 확성기권 (2 + N)장 · 하드캡 50건
  //    N=0 → 200,000G / 2장 · N=1 → 300,000G / 3장 · N=2 → 400,000G / 4장 · N=49 → 5,100,000G / 51장
  const TICKER_SHOUT_DURATION_MS = TICKER_DURATION_MS; // v569: 10분(600,000ms) 별칭
  const TICKER_MAX_RESERVATIONS = 50;                  // v569: 예약 대기 하드캡
  const TICKER_RESERVE_BASE_MULT = 2;                  // v569: (2 + N) 배수 — N=0 → 2배
  const TICKER_SPEED_PX_S = 24;       // v389: constant slow scroll speed (px/sec) — comfortable reading speed
  const TICKER_GAP = 48;             // v389: gap (px) between consecutive messages in the train (40–60px)
  const TICKER_PASS_MS = 20000;      // nominal reference only (~20s for an average message to cross the bar)
  const TICKER_FONT = `800 11px "Noto Sans KR", sans-serif`;
  const TICKER_POLL_SHOUTS_MS = 25000;
  const TICKER_POLL_MARKET_MS = 45000;
  const TICKER_POLL_ADS_MS = 60000;
  const TICKER_INQUIRY_EMAIL = "kimtaejin87@gmail.com";
  const TICKER_INQUIRY_MAILTO = "mailto:" + TICKER_INQUIRY_EMAIL;
  // v417: 🏷️ 운영자 김태진 명의의 거래소 홍보 멘트 (전광판 기본 순환 항목 · KO/EN)
  const TICKER_PROMO_KO = "[운영자] 김태진: 거래소를 이용해보세요~!!";
  const TICKER_PROMO_EN = "[GM] Kim Taejin: Check out the Exchange~!!";
  const TICKER_CHAT_LIFT = 20;
  const TICKER_CANVAS_H = 17;
  const TICKER_CANVAS_BOTTOM = 55;
  const TICKER_PREV_SLOTS = 4;       // v389: max previous messages visible behind the leading one (train)
  const TICKER_AD_MAX = 4;           // v396: 2×2 square sponsor postcard grid inside #tickerPostModal (4 slots)
  // v389: distinct subtle palette per item type — users notice the message change instantly
  const TICKER_PALETTE = {
    shout:   { text: "#ffdc7d", bg: "rgba(56,38,8,0.88)",  border: "#f5bd4f" },
    promo:   { text: "#fff3bf", bg: "rgba(88,52,6,0.94)",  border: "#fde047" }, // v417: 🏷️ 운영자 거래소 홍보 (골드 액센트)
    market:  { text: "#6ee7b7", bg: "rgba(6,44,36,0.88)",  border: "#34d399" },
    inquiry: { text: "#93c5fd", bg: "rgba(12,34,64,0.88)", border: "#60a5fa" },
    ad:      { text: "#d8b4fe", bg: "rgba(42,20,64,0.88)", border: "#c084fc" },
  };
  function tickerPalette(kind) { return TICKER_PALETTE[kind] || TICKER_PALETTE.shout; }
  // v464: 🌈 전광판 광고별 고유 글씨색 — 서로 다른 광고는 서로 다른 색으로 구분 (확성기·거래소·문의 색과도 겹치지 않게)
  // 순환 팔레트: 4번째+ 새 광고는 남는 색부터 결정적으로 배정된다
  const TICKER_AD_PALETTES = [
    { text: "#fdba74", bg: "rgba(67,20,7,0.88)",  border: "#f97316" }, // 0 주황/앰버 — goodguys_gunja
    { text: "#f9a8d4", bg: "rgba(68,14,42,0.88)", border: "#ec4899" }, // 1 로즈/핑크 — chamyunseul_chilseong
    { text: "#d8b4fe", bg: "rgba(42,20,64,0.88)", border: "#c084fc" }, // 2 라벤더/퍼플 — paper_night
    { text: "#67e8f9", bg: "rgba(8,42,56,0.88)",  border: "#22d3ee" }, // 3 시안/하늘
    { text: "#bef264", bg: "rgba(26,46,8,0.88)",  border: "#84cc16" }, // 4 라임/연두
    { text: "#fca5a5", bg: "rgba(68,18,18,0.88)", border: "#f87171" }, // 5 레드/코랄
  ];
  // 현재 광고 3곳 고정 색 (정규화 키 → TICKER_AD_PALETTES 인덱스)
  const TICKER_AD_KEY_PALETTE = {
    goodguys_gunja: 0,
    chamyunseul_chilseong: 1,
    paper_night: 2,
  };
  function tickerSafeCssColor(v) {
    const s = String(v == null ? "" : v).trim();
    if (!s || s.length > 48) return "";
    if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
    if (/^(?:rgb|rgba|hsl|hsla)\([0-9.,%\s\/-]+\)$/i.test(s)) return s;
    if (/^[a-zA-Z]{3,20}$/.test(s)) return s;
    return "";
  }
  function tickerAdKeyHash(key) {
    const s = String(key == null ? "" : key);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  function tickerAdFixedIndex(key) {
    const k = tickerSafeAdKey(key);
    if (Object.prototype.hasOwnProperty.call(TICKER_AD_KEY_PALETTE, k)) return TICKER_AD_KEY_PALETTE[k] % TICKER_AD_PALETTES.length;
    return -1;
  }
  function tickerAdPalette(key, fallbackIdx) {
    const n = TICKER_AD_PALETTES.length;
    let i = tickerAdFixedIndex(key);
    if (i < 0) {
      if (typeof fallbackIdx === "number" && isFinite(fallbackIdx) && fallbackIdx >= 0) i = Math.floor(fallbackIdx) % n;
      else i = tickerAdKeyHash(key) % n;
    }
    return TICKER_AD_PALETTES[((i % n) + n) % n];
  }
  // 광고 레코드({key, adKey, adIdx, color?, bg?, border?}) → 실제 팔레트 (Firebase 의 color/bg/border 로 덮어쓰기 가능)
  function tickerAdPaletteFor(ad) {
    const a = (ad && typeof ad === "object") ? ad : {};
    const key = a.adKey || a.key || "";
    const base = tickerAdPalette(key, a.adIdx);
    return {
      text: tickerSafeCssColor(a.color) || base.text,
      bg: tickerSafeCssColor(a.bg) || base.bg,
      border: tickerSafeCssColor(a.border) || base.border,
    };
  }
  // 전광판 항목(큐 아이템)의 팔레트 — ad 는 광고별 고유 팔레트, 나머지는 kind 팔레트
  function tickerPaletteFor(item) {
    if (!item) return TICKER_PALETTE.shout;
    if (item.kind === "ad") {
      if (item.pal && item.pal.text) return item.pal;
      return tickerAdPaletteFor(item);
    }
    return tickerPalette(item.kind);
  }

  let _tickerShouts = [];       // active user gold shouts (normalized · sorted ts asc)
  let _tickerListings = [];     // normalized /market/listings
  let _tickerAds = [];          // normalized /ads
  let _tickerAdSlots = [];      // v396: normalized /ads records ({key,title,text,image,url}) for the 2×2 sponsor postcard grid
  let _tickerAdGridOrder = [];  // v396: current 2×2 slot layout (length TICKER_AD_MAX · ad object or null empty placeholder · Fisher-Yates shuffled on every #tickerPostModal open)
  let _tickerQueue = [];        // rotation queue [{ kind, text, url, ... }]
  let _tickerIdx = 0;           // leading item = the message whose head most recently reached the right edge
  let _tickerElapsed = 0;       // ms since the leading item's head reached the right edge
  let _tickerPassDur = 1;       // ms until the next item's head reaches the right edge
  let _tickerPassStart = 0;     // timestamp (ms) when the current pass started
  let _tickerCurW = 0;          // measured width (px) of the leading item's text
  let _tickerProgress = 0;      // 0..1 within the current pass
  let _marketTieIdx = 0;        // round-robin cursor for cheapest-price ties
  let _tickerActiveCount = null;
  let _tickerShoutsRaw = null;      // v569: latest raw /ticker_shouts.json — active·pending·expired 를 시간 경과에 따라 로컬 재정규화
  let _tickerPendingShouts = [];    // v569: normalized 예약 대기 (startsAt 전 · 전광판에는 아직 표시 안 함 · N 에 포함)
  let _tickerQuote = null;          // v569: modal UI 용 최신 예약 견적 (activeCount/pendingCount/cost/ticketCost/startsAt)
  let _tickerLastLocalCheckMs = 0;  // v569: pending→active 로컬 전환 체크 스로틀
  let _tickerPostBusy = false;
  let _tickerMeasureSpan = null;
  let _tickerMeasureCtx = null;
  const _tickerWidthCache = {};
  let _tickerPrevEls = null;
  let _tickerDomKind = "";

  function _tickerLang(lang) {
    if (lang === "en" || lang === "ko") return lang;
    try { return (typeof LANG !== "undefined" && LANG === "en") ? "en" : "ko"; } catch (e) { return "ko"; }
  }
  function tickerComma(n) {
    const v = Math.floor(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  // === v580: 거래소·전광판 캐릭터 표기 — 구 스킬명 태그(미러이미지/스톱/앱솔루트) → CHARS 캐릭터 이름(분주한도서관/권진아/애/꿀밍/녹)으로 통일 ===
  // (내부 cid lib/kwon/ae · /saves · /market 스키마 · 이미 등록된 매물 데이터는 그대로 두고 표시 로직만 캐릭터 이름 사용)
  const CHAR_TAG_KO = {};
  const CHAR_TAG_EN = {};
  try {
    if (typeof CHARS !== "undefined" && Array.isArray(CHARS)) {
      CHARS.forEach(c => {
        if (!c || !c.id) return;
        CHAR_TAG_KO[c.id] = String(c.name || "");
        CHAR_TAG_EN[c.id] = (typeof CHARS_EN !== "undefined" && CHARS_EN[c.id] && CHARS_EN[c.id].name) ? CHARS_EN[c.id].name : String(c.nameEn || c.name || "");
      });
    }
  } catch (e) {}
  function charTagFromCid(cid, lang) {
    const id = String(cid == null ? "" : cid).trim().toLowerCase();
    if (!id) return "";
    let lg = (lang === "en" || lang === "ko") ? lang : null;
    if (!lg) { try { lg = (typeof LANG !== "undefined" && LANG === "en") ? "en" : "ko"; } catch (e) { lg = "ko"; } }
    const map = lg === "en" ? CHAR_TAG_EN : CHAR_TAG_KO;
    if (map[id]) return map[id];
    // 맵에 없는 cid도 CHARS 기준으로 폴백 (KO/EN)
    try {
      const ch = (typeof CHARS !== "undefined" && Array.isArray(CHARS)) ? CHARS.find(c => c.id === id) : null;
      if (!ch) return "";
      return lg === "en" ? String((typeof CHARS_EN !== "undefined" && CHARS_EN[id] && CHARS_EN[id].name) || ch.nameEn || ch.name || "") : String(ch.name || "");
    } catch (e) { return ""; }
  }
  function charTagFromSkinKey(skinKey, lang) {
    const s = String(skinKey == null ? "" : skinKey);
    const i = s.indexOf("_");
    if (i <= 0) return "";
    return charTagFromCid(s.slice(0, i), lang);
  }
  function skinCharTag(obj, lang) {
    if (!obj || typeof obj !== "object") return "";
    const byCid = charTagFromCid(obj.cid, lang);
    if (byCid) return byCid;
    return charTagFromSkinKey(obj.skinKey, lang);
  }
  function tickerKindLabel(kind, lang, listing) {
    const lg = _tickerLang(lang);
    if (lg === "en") {
      if (kind === "skin") {
        const tag = skinCharTag(listing, "en");
        return tag ? `Skin·${tag}` : "Skin";
      }
      if (kind === "ticket") return "🎟️ Skin Ticket"; // v417: 🎟️ 스킨권
      if (kind === "fish") return "Fish"; // v532: 🐟 물고기
      if (kind === "aqItem") return "Deco"; // v532: 🏺 수족관장식
      return kind === "item" ? "Item" : "Cat";
    }
    if (kind === "skin") {
      const tag = skinCharTag(listing, "ko");
      return tag ? `스킨·${tag}` : "스킨";
    }
    if (kind === "ticket") return "🎟️ 스킨권"; // v417: 🎟️ 스킨권
    if (kind === "fish") return "물고기"; // v532: 🐟 물고기
    if (kind === "aqItem") return "수족관장식"; // v532: 🏺 수족관장식
    return kind === "item" ? "용품" : "고양이";
  }
  function tickerShoutText(nick, text) {
    return `🗣️ ${String(nick || "익명")}: ${String(text == null ? "" : text)}`;
  }
  function tickerInquiryText(lang) {
    return _tickerLang(lang) === "en"
      ? `📣 Want to use this ticker? Email ${TICKER_INQUIRY_EMAIL}`
      : `📣 전광판 사용하실분 연락주세요 · ${TICKER_INQUIRY_EMAIL}`;
  }
  function tickerPromoText(lang) {
    return _tickerLang(lang) === "en" ? TICKER_PROMO_EN : TICKER_PROMO_KO;
  }
  function tickerMarketText(listing, lang) {
    const l = listing || {};
    const kind = l.kind === "skin" ? "skin" : (l.kind === "item" ? "item" : (l.kind === "ticket" ? "ticket" : (l.kind === "fish" ? "fish" : (l.kind === "aqItem" ? "aqItem" : "cat"))));
    const seller = String(l.seller == null ? "" : l.seller).trim() || "익명";
    const price = tickerComma(l.price);
    if (kind === "ticket") { // v417: 🎟️ 스킨권 매물 전용 문구 (qty 안전 처리)
      const qty = Math.max(1, Math.floor(Number(l.qty) || 1));
      if (_tickerLang(lang) === "en") return `📢 ${seller} is selling [${tickerKindLabel(kind, "en", l)}] ${qty} ticket${qty > 1 ? "s" : ""} for ${price}G!`;
      return `📢 ${seller}님이 [${tickerKindLabel(kind, "ko", l)}] ${qty}장을(를) ${price}G에 판매중이에요!`;
    }
    let name = String(l.name == null ? "" : l.name);
    if (kind === "fish" || kind === "aqItem") { // v532: 🐟 물고기 · 🏺 수족관장식 이름 — 도감 기준(언어별)
      const def = kind === "fish"
        ? ((typeof FISH_BY_ID !== "undefined" && l.itemId != null) ? FISH_BY_ID[l.itemId] : null)
        : ((typeof AQ_ITEM_BY_ID !== "undefined" && l.itemId != null) ? AQ_ITEM_BY_ID[l.itemId] : null);
      if (def) name = (_tickerLang(lang) === "en") ? String(def.nameEn || def.name) : String(def.name);
    }
    if (_tickerLang(lang) === "en") return `📢 ${seller} is selling [${tickerKindLabel(kind, "en", l)}] ${name} for ${price}G!`;
    return `📢 ${seller}님이 [${tickerKindLabel(kind, "ko", l)}] ${name}을(를) ${price}G에 판매중이에요!`;
  }
  function isSafeAdUrl(u) {
    if (typeof u !== "string") return false;
    const s = u.trim();
    return /^https?:\/\/[^\s]+$/i.test(s);
  }

  // ---- source normalization (all read-only) ----
  // v569: ⏳ 예약 대기 레코드 판정 — startsAt 이 미래면 pending(대기) · 지났으면 active(송출 중) · expiresAt 을 지나면 expired
  function tickerShoutStart(v) {
    if (!v || typeof v !== "object") return 0;
    if (typeof v.startsAt === "number" && isFinite(v.startsAt)) return v.startsAt;
    if (typeof v.ts === "number" && isFinite(v.ts)) return v.ts; // v569: startsAt 없는 기존 shout → startsAt = ts (하위 호환)
    return 0;
  }
  function tickerShoutExpiry(v) {
    if (!v || typeof v !== "object") return 0;
    if (typeof v.expiresAt === "number" && isFinite(v.expiresAt)) return v.expiresAt;
    if (typeof v.startsAt === "number" && isFinite(v.startsAt)) return v.startsAt + TICKER_SHOUT_DURATION_MS; // v569
    if (typeof v.ts === "number" && isFinite(v.ts)) return v.ts + TICKER_DURATION_MS;
    return 0;
  }
  function tickerShoutRecord(k, v, exp) {
    const startsAt = tickerShoutStart(v);
    const ts = (typeof v.ts === "number" && isFinite(v.ts)) ? v.ts : (exp - TICKER_SHOUT_DURATION_MS);
    return {
      key: k,
      nick: String(v.nick == null ? "" : v.nick).trim().slice(0, 20) || "익명",
      text: String(v.text == null ? "" : v.text).trim().slice(0, TICKER_MAX_LEN),
      ts: ts,
      startsAt: startsAt,
      expiresAt: exp,
      reserved: (v.reserved === true) || (startsAt > ts + 1000), // v569: 예약 대기로 등록된 항목
    };
  }
  // v569: active = startsAt <= nowMs < expiresAt (지금 전광판에 실제로 표시되는 항목만 — pending 은 제외)
  function tickerNormalizeShouts(data, nowMs) {
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    const out = [];
    if (data && typeof data === "object") {
      for (const k of Object.keys(data)) {
        const v = data[k];
        if (!v || typeof v !== "object") continue;
        const exp = tickerShoutExpiry(v);
        if (!(now < exp)) continue; // expired (includes exact boundary now === expiresAt)
        const rec = tickerShoutRecord(k, v, exp);
        if (!rec.text) continue;
        if (!(rec.startsAt <= now)) continue; // v569: pending(nowMs < startsAt) 은 전광판 큐에 들어가지 않는다
        out.push(rec);
      }
    }
    out.sort((a, b) => ((a.ts - b.ts) || (String(a.key) < String(b.key) ? -1 : (String(a.key) > String(b.key) ? 1 : 0))));
    return out;
  }
  // v569: pending = nowMs < startsAt (아직 송출 전 · 예약 대기열 N 에 포함 · 전광판에는 표시 안 함) — startsAt asc, ts asc
  function tickerNormalizePendingShouts(data, nowMs) {
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    const out = [];
    if (data && typeof data === "object") {
      for (const k of Object.keys(data)) {
        const v = data[k];
        if (!v || typeof v !== "object") continue;
        const exp = tickerShoutExpiry(v);
        if (!(now < exp)) continue; // expired
        const rec = tickerShoutRecord(k, v, exp);
        if (!rec.text) continue;
        if (!(now < rec.startsAt)) continue; // 이미 시작됐거나 시작 시각이 없는 항목은 pending 이 아니다
        rec.reserved = true; // pending 은 항상 예약 대기
        out.push(rec);
      }
    }
    out.sort((a, b) => ((a.startsAt - b.startsAt) || (a.ts - b.ts) || (String(a.key) < String(b.key) ? -1 : (String(a.key) > String(b.key) ? 1 : 0))));
    return out;
  }
  function tickerCountActiveShouts(data, nowMs) {
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    let n = 0;
    if (data && typeof data === "object") {
      for (const k of Object.keys(data)) {
        const v = data[k];
        if (!v || typeof v !== "object") continue;
        const exp = tickerShoutExpiry(v);
        if (!exp || !(now < exp)) continue;
        if (tickerShoutStart(v) > now) continue; // v569: pending 은 active 로 세지 않는다
        if (!String(v.text == null ? "" : v.text).trim()) continue;
        n++;
      }
    }
    return n;
  }
  // v569: 예약 대기 인원(N) — nowMs < startsAt < expiresAt 인 항목 수
  function tickerCountPendingShouts(data, nowMs) {
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    let n = 0;
    if (data && typeof data === "object") {
      for (const k of Object.keys(data)) {
        const v = data[k];
        if (!v || typeof v !== "object") continue;
        const exp = tickerShoutExpiry(v);
        if (!(now < exp)) continue;
        if (!(now < tickerShoutStart(v))) continue;
        if (!String(v.text == null ? "" : v.text).trim()) continue;
        n++;
      }
    }
    return n;
  }
  function tickerSplitShouts(data, nowMs) {
    return { active: tickerNormalizeShouts(data, nowMs), pending: tickerNormalizePendingShouts(data, nowMs) };
  }
  // v569: ⏳ 동적 예약 가격 — 만석(5/5)일 때 N번째 예약 비용 = (2 + N) × 100,000G · 확성기권 (2 + N)장
  function tickerReserveCost(n) {
    const N = Math.max(0, Math.floor(Number(n) || 0));
    return (TICKER_RESERVE_BASE_MULT + N) * TICKER_COST;
  }
  function tickerReserveTicketCost(n) {
    const N = Math.max(0, Math.floor(Number(n) || 0));
    return TICKER_RESERVE_BASE_MULT + N;
  }
  // v569: 5레인 최소힙 스케줄러 — 활성 5슬롯의 expiresAt 으로 lanes(길이 TICKER_MAX_ACTIVE)를 초기화하고,
  //       pending 을 startsAt asc·ts asc 순서로 가장 빨리 비는 레인에 배정한 뒤, 새 예약이 받을 가장 이른 시작 시각을 계산한다.
  function tickerComputeReservationSlot(data, nowMs) {
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    const split = tickerSplitShouts(data, now);
    const active = split.active;
    const pending = split.pending;
    const full = active.length >= TICKER_MAX_ACTIVE;
    let lanes = active.map(a => a.expiresAt).sort((a, b) => a - b);
    if (lanes.length > TICKER_MAX_ACTIVE) lanes = lanes.slice(lanes.length - TICKER_MAX_ACTIVE);
    while (lanes.length < TICKER_MAX_ACTIVE) lanes.push(now);
    lanes.sort((a, b) => a - b);
    for (let i = 0; i < pending.length; i++) {
      const p = pending[i];
      const e = lanes.shift();
      const st = Math.max(e, p.startsAt, now); // 저장된 약속 시각보다 앞당기지 않는다
      lanes.push(st + TICKER_SHOUT_DURATION_MS);
      lanes.sort((a, b) => a - b);
    }
    const earliest = lanes.length ? lanes.shift() : now;
    const startsAt = Math.max(now, earliest);
    const N = pending.length;
    const maxed = full && N >= TICKER_MAX_RESERVATIONS;
    return {
      activeCount: active.length,
      pendingCount: N,
      full: full,
      maxed: maxed,
      queuePos: full ? (N + 1) : 0,
      cost: full ? tickerReserveCost(N) : TICKER_COST,
      ticketCost: full ? tickerReserveTicketCost(N) : 1,
      startsAt: full ? startsAt : now,
      expiresAt: full ? (startsAt + TICKER_SHOUT_DURATION_MS) : (now + TICKER_SHOUT_DURATION_MS),
    };
  }
  function tickerReservationQuote(data, nowMs) { return tickerComputeReservationSlot(data, nowMs); }
  function tickerNormalizeListings(data) {
    const out = [];
    if (data && typeof data === "object") {
      for (const k of Object.keys(data)) {
        const v = data[k];
        if (!v || typeof v !== "object") continue;
        const price = Math.floor(Number(v.price) || 0);
        if (!(price > 0)) continue;
        const kind = v.kind === "skin" ? "skin" : (v.kind === "item" ? "item" : (v.kind === "ticket" ? "ticket" : (v.kind === "fish" ? "fish" : (v.kind === "aqItem" ? "aqItem" : "cat"))));
        const qty = kind === "ticket" ? Math.max(1, Math.floor(Number(v.qty) || 1)) : 0; // v417: 🎟️ 스킨권 수량 보존
        const itemId = Math.floor(Number(v.itemId) || 0); // v532: 🐟 물고기 · 🏺 수족관장식 조회용
        let name = String(v.name == null ? "" : v.name).trim();
        if (!name) {
          try {
            if (kind === "item" && typeof CAT_ITEM_BY_ID !== "undefined" && CAT_ITEM_BY_ID[v.itemId]) name = CAT_ITEM_BY_ID[v.itemId].name;
            else if (kind === "cat" && typeof CAT_BY_ID !== "undefined" && CAT_BY_ID[v.itemId]) name = CAT_BY_ID[v.itemId].name;
            else if (kind === "fish" && typeof FISH_BY_ID !== "undefined" && FISH_BY_ID[itemId]) name = FISH_BY_ID[itemId].name; // v532
            else if (kind === "aqItem" && typeof AQ_ITEM_BY_ID !== "undefined" && AQ_ITEM_BY_ID[itemId]) name = AQ_ITEM_BY_ID[itemId].name; // v532
          } catch (e) {}
        }
        if (!name) name = kind === "skin" ? "스킨" : (kind === "item" ? "용품" : (kind === "ticket" ? `스킨권 ${qty}장` : (kind === "fish" ? "물고기" : (kind === "aqItem" ? "수족관장식" : "고양이"))));
        const seller = String(v.seller == null ? "" : v.seller).trim() || "익명";
        const ts = (typeof v.ts === "number" && isFinite(v.ts)) ? v.ts : 0;
        // v393: 스킨 캐릭터 태그([스킨·캐릭터명]) 표시용 — 원본 스키마는 건드리지 않고 읽기만 한다 (v580: 구 스킬명 → 캐릭터 이름)
        const skinKey = String(v.skinKey || (v.cid && v.sid ? `${v.cid}_${v.sid}` : "")).trim();
        let cid = String(v.cid || "").trim();
        if (!cid && skinKey && skinKey.indexOf("_") > 0) cid = skinKey.slice(0, skinKey.indexOf("_"));
        const item = { key: k, kind, name, seller, price, ts, cid, skinKey };
        if (kind === "ticket") item.qty = qty;
        if (kind === "fish" || kind === "aqItem") item.itemId = itemId; // v532
        out.push(item);
      }
    }
    return out;
  }
  function tickerNormalizeAds(data) {
    const out = [];
    const entries = [];
    if (Array.isArray(data)) {
      for (let i = 0; i < data.length; i++) entries.push({ key: "slot" + (i + 1), v: data[i] });
    } else if (data && typeof data === "object") {
      for (const k of Object.keys(data)) entries.push({ key: k, v: data[k] });
    }
    const used = {};
    const valid = [];
    for (const e of entries) {
      const a = e.v;
      if (!a || typeof a !== "object") continue;
      if (a.active === false) continue;
      const text = String(a.text == null ? "" : a.text).trim();
      if (!text) continue;
      const rawKey = String(e.key);
      const key = tickerSafeAdKey(rawKey);
      valid.push({ rawKey: rawKey, key: key, a: a, text: text });
      const fi = tickerAdFixedIndex(key);
      if (fi >= 0) used[fi] = true;
    }
    // v464: 고정 3곳은 자기 색, 새 광고(4번째+)는 키 해시에서 시작해 아직 안 쓰인 팔레트를 결정적으로 배정
    for (const it of valid) {
      const n = TICKER_AD_PALETTES.length;
      let idx = tickerAdFixedIndex(it.key);
      if (idx < 0) {
        const start = tickerAdKeyHash(it.key) % n;
        idx = -1;
        for (let step = 0; step < n; step++) {
          const j = (start + step) % n;
          if (!used[j]) { idx = j; break; }
        }
        if (idx < 0) idx = start;
        used[idx] = true;
      }
      const pal = tickerAdPaletteFor({ adKey: it.key, adIdx: idx, color: it.a.color, bg: it.a.bg, border: it.a.border });
      out.push({
        key: it.rawKey,   // v464: 원본 키 보존 — 광고별 고유 색상 조회
        adKey: it.key,    // 정규화 키 (goodguys_gunja 등)
        adIdx: idx,
        text: it.text,
        url: isSafeAdUrl(it.a.url) ? String(it.a.url).trim() : "",
        pal: pal,
      });
    }
    return out;
  }

  // ---- v396: 2×2 sponsor postcard grid (top shout registration form + bottom 4 square slots) ----
  function tickerSafeAdKey(k) {
    const s = String(k == null ? "" : k).trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
    return s || "ad";
  }
  function tickerSafeAdImage(u) {
    const s = String(u == null ? "" : u).trim();
    if (!s) return "";
    if (!/^(?:\.\/|\/|https?:\/\/)/i.test(s)) return "";
    if (/["'<>()\s\\]/.test(s)) return "";
    return s;
  }
  function tickerNormalizeAdSlots(data) {
    const out = [];
    const list = [];
    if (Array.isArray(data)) {
      for (let i = 0; i < data.length; i++) list.push({ key: "slot" + (i + 1), v: data[i] });
    } else if (data && typeof data === "object") {
      const keys = Object.keys(data).sort();
      for (const k of keys) list.push({ key: k, v: data[k] });
    }
    for (const it of list) {
      const a = it.v;
      if (!a || typeof a !== "object") continue;
      if (a.active === false) continue;
      const text = String(a.text == null ? "" : a.text).trim();
      const title = String(a.title == null ? "" : a.title).trim();
      const image = tickerSafeAdImage(a.image);
      if (!text && !title && !image) continue;
      out.push({
        key: tickerSafeAdKey(it.key),
        title: title || text,
        text: text || title,
        image: image,
        url: isSafeAdUrl(a.url) ? String(a.url).trim() : "",
      });
      if (out.length >= TICKER_AD_MAX) break;
    }
    return out;
  }
  function _tickerAdEsc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]));
  }
  function tickerAdEmptyHtml(lang) {
    const lbl = _tickerLang(lang) === "en" ? "Ad Inquiry" : "광고문의";
    return `<div class="ticker-ad-slot ticker-ad-empty" aria-disabled="true" style="aspect-ratio:1/1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border:1.5px dashed rgba(192,132,252,0.5);background:rgba(42,20,64,0.32);border-radius:10px;pointer-events:none;cursor:default;text-align:center;padding:6px;box-sizing:border-box;"><span style="font-size:12.5px;font-weight:900;color:#d8b4fe;line-height:1.2;">${lbl}</span><span style="font-size:9px;font-weight:700;color:#c4b5fd;opacity:0.9;line-height:1.2;word-break:break-all;">${TICKER_INQUIRY_EMAIL}</span></div>`;
  }
  function tickerAdFilledHtml(ad, lang) {
    const a = ad || {};
    const key = tickerSafeAdKey(a.key);
    const title = _tickerAdEsc(a.title || a.text || "");
    const img = a.image ? _tickerAdEsc(tickerSafeAdImage(a.image)) : "";
    const url = isSafeAdUrl(a.url) ? String(a.url).trim() : "";
    const inner = img
      ? `<img src="${img}" alt="${title}" loading="lazy" draggable="false" style="display:block;width:100%;height:100%;object-fit:cover;border-radius:10px;border:1.5px solid rgba(218,178,92,0.85);box-sizing:border-box;" /><div style="position:absolute;left:0;right:0;bottom:0;padding:16px 7px 6px;background:linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,0.84) 100%);border-radius:0 0 10px 10px;pointer-events:none;"><div style="font-size:10px;font-weight:900;color:#fff7e6;line-height:1.25;text-shadow:0 1px 2px rgba(0,0,0,0.92);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all;">${title}</div></div>`
      : `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:8px;background:linear-gradient(180deg,rgba(76,29,149,0.9),rgba(30,15,60,0.95));border-radius:10px;border:1.5px solid rgba(218,178,92,0.85);box-sizing:border-box;"><span style="font-size:11px;font-weight:900;color:#fff7e6;line-height:1.25;word-break:keep-all;">${title}</span></div>`;
    if (url) {
      return `<a class="ticker-ad-slot ticker-ad-link" data-ad-key="${_tickerAdEsc(key)}" href="${_tickerAdEsc(url)}" target="_blank" rel="noopener noreferrer" style="position:relative;display:block;aspect-ratio:1/1;border-radius:10px;overflow:hidden;text-decoration:none;cursor:pointer;background:#1a1030;-webkit-tap-highlight-color:transparent;">${inner}</a>`;
    }
    return `<div class="ticker-ad-slot ticker-ad-card" style="position:relative;display:block;aspect-ratio:1/1;border-radius:10px;overflow:hidden;cursor:default;background:#1a1030;">${inner}</div>`;
  }
  function trackAdClick(safeKey) {
    const s = String(safeKey == null ? "" : safeKey).trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "");
    if (!s) return;
    trackBtnClick("ad_" + s);
  }
  // v396 (user addition): Fisher-Yates shuffle of the 4 slot positions (filled ads + empty 광고문의 placeholders)
  // on every #tickerPostModal open so all four corners get equal exposure.
  function tickerFisherYates(arr, rng) {
    const a = Array.isArray(arr) ? arr.slice() : [];
    const rand = (typeof rng === "function") ? rng : Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      let r = Number(rand());
      if (!isFinite(r) || r < 0) r = 0;
      const j = Math.min(i, Math.floor(r * (i + 1)));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }
  function tickerBuildAdSlots() {
    const out = [];
    const ads = _tickerAdSlots.slice(0, TICKER_AD_MAX);
    for (let i = 0; i < TICKER_AD_MAX; i++) out.push(i < ads.length ? ads[i] : null);
    return out;
  }
  function tickerShuffleAdSlots(rng) {
    _tickerAdGridOrder = tickerFisherYates(tickerBuildAdSlots(), rng);
    return _tickerAdGridOrder.slice();
  }
  function renderTickerAdGrid() {
    const grid = document.getElementById("tickerAdGrid");
    if (!grid) return;
    const lg = _tickerLang();
    const slots = (_tickerAdGridOrder.length === TICKER_AD_MAX) ? _tickerAdGridOrder : tickerBuildAdSlots();
    let filled = 0;
    for (let i = 0; i < slots.length; i++) { if (slots[i]) filled++; }
    _tSetTxt("tickerAdHeader", lg === "en" ? `📣 Sponsors (${filled}/${TICKER_AD_MAX})` : `📣 광고 업체 (${filled}/${TICKER_AD_MAX})`);
    const html = [];
    for (let i = 0; i < TICKER_AD_MAX; i++) {
      const ad = slots[i];
      html.push(ad ? tickerAdFilledHtml(ad, lg) : tickerAdEmptyHtml(lg));
    }
    grid.innerHTML = html.join("");
    // silent click count (v383 helper) — attached to filled linked cards only; empty slots stay non-interactive
    try {
      const links = (typeof grid.querySelectorAll === "function") ? grid.querySelectorAll("a[data-ad-key]") : [];
      for (let j = 0; j < links.length; j++) {
        const el = links[j];
        if (!el || typeof el.addEventListener !== "function") continue;
        const k = (typeof el.getAttribute === "function") ? el.getAttribute("data-ad-key") : "";
        el.addEventListener("click", () => { if (k) trackAdClick(k); });
      }
    } catch (e) {}
  }

  // ---- pure queue builders ----
  function tickerPickCheapestMarket(listings, tieIdx) {
    if (!Array.isArray(listings) || !listings.length) return null;
    let min = null;
    for (const l of listings) {
      if (!l || typeof l.price !== "number" || !isFinite(l.price) || l.price <= 0) continue;
      const p = Math.floor(l.price);
      if (min === null || p < min) min = p;
    }
    if (min === null) return null;
    const ties = listings.filter(l => l && typeof l.price === "number" && isFinite(l.price) && l.price > 0 && Math.floor(l.price) === min);
    const n = ties.length;
    if (!n) return null;
    const t = Math.floor(Number(tieIdx) || 0);
    const idx = ((t % n) + n) % n;
    return { listing: ties[idx], tieCount: n, minPrice: min };
  }
  function buildTickerQueue(src) {
    const s = src || {};
    // v436: 전광판은 광고(ad)와 유저 확성기(shout)만 순환 — 거래소 최저가·문의·운영자 홍보 문구는 제거
    // v398: base (ads) and user shouts are built separately, then interleaved round-robin
    const base = [];
    // D) optional external ads
    const ads = Array.isArray(s.ads) ? s.ads : [];
    for (const a of ads) {
      if (!a || !String(a.text == null ? "" : a.text).trim()) continue;
      const adKey = String(a.adKey || tickerSafeAdKey(a.key || ""));
      const pal = (a.pal && a.pal.text) ? a.pal : tickerAdPaletteFor(a);
      base.push({ kind: "ad", key: String(a.key || a.adKey || ""), adKey: adKey, adIdx: a.adIdx, text: String(a.text).trim(), url: isSafeAdUrl(a.url) ? String(a.url).trim() : "", pal: pal });
    }
    // A) active user gold shouts (only the newest up to TICKER_MAX_ACTIVE)
    let shouts = Array.isArray(s.shouts) ? s.shouts.filter(x => x && String(x.text == null ? "" : x.text).trim()) : [];
    shouts = shouts.slice().sort((a, b) => ((Number(a.ts) || 0) - (Number(b.ts) || 0)));
    if (shouts.length > TICKER_MAX_ACTIVE) shouts = shouts.slice(-TICKER_MAX_ACTIVE);
    const userItems = [];
    for (const sh of shouts) {
      const txt = String(sh.text).trim().slice(0, TICKER_MAX_LEN);
      const nick = String(sh.nick == null ? "" : sh.nick).trim() || "익명";
      userItems.push({ kind: "shout", text: tickerShoutText(nick, txt), nick, shoutText: txt, ts: Number(sh.ts) || 0, url: "" });
    }
    // v398: interleave — base[0], shout[0], base[1], shout[1], … (no two non-shout items back-to-back while shouts exist)
    if (!userItems.length) return base;
    const q = [];
    for (let i = 0; i < base.length; i++) {
      q.push(base[i]);
      q.push(userItems[i % userItems.length]);
    }
    if (userItems.length > base.length) {
      for (let j = base.length; j < userItems.length; j++) q.push(userItems[j]);
    }
    return q;
  }

  // ---- rotation / marquee state (v389: continuous train — no blank gaps) ----
  function tickerQueueKey(it) {
    if (!it) return "";
    return `${it.kind}|${it.text}`;
  }
  function tickerCurrentItem() {
    if (!_tickerQueue.length) return null;
    const n = _tickerQueue.length;
    const i = ((_tickerIdx % n) + n) % n;
    return _tickerQueue[i] || null;
  }
  function tickerItemAtOffset(offset) {
    const n = _tickerQueue.length;
    if (!n) return null;
    const i = (((_tickerIdx + (Number(offset) || 0)) % n) + n) % n;
    return _tickerQueue[i] || null;
  }
  function _buildCurrentQueue() {
    return buildTickerQueue({ shouts: _tickerShouts, listings: _tickerListings, ads: _tickerAds, tieIdx: _marketTieIdx, lang: _tickerLang() });
  }
  // ---- v389: text width measurement (hidden DOM span -> 2D canvas measureText -> heuristic fallback) ----
  function tickerEstimateWidth(text) {
    const s = String(text == null ? "" : text);
    let w = 0;
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF) { w += 13.5; i++; continue; } // surrogate pair (emoji)
      if (code > 0x2000) w += 13.5;
      else if (code > 0x1100) w += 11.2;
      else if (code === 32) w += 3.3;
      else w += 6.8;
    }
    return Math.ceil(w);
  }
  function tickerMeasureWidth(text) {
    const s = String(text == null ? "" : text);
    if (!s) return 0;
    if (Object.prototype.hasOwnProperty.call(_tickerWidthCache, s)) return _tickerWidthCache[s];
    let w = 0;
    try {
      if (_tickerMeasureSpan) {
        if (_tickerMeasureSpan.textContent !== s) _tickerMeasureSpan.textContent = s;
        w = _tickerMeasureSpan.scrollWidth || 0;
      }
    } catch (e) {}
    if (!(w > 0)) {
      try {
        if (!_tickerMeasureCtx && typeof document !== "undefined" && typeof document.createElement === "function") {
          const cv = document.createElement("canvas");
          if (cv && typeof cv.getContext === "function") {
            _tickerMeasureCtx = cv.getContext("2d");
            if (_tickerMeasureCtx) _tickerMeasureCtx.font = TICKER_FONT;
          }
        }
        if (_tickerMeasureCtx && typeof _tickerMeasureCtx.measureText === "function") w = _tickerMeasureCtx.measureText(s).width || 0;
      } catch (e2) {}
    }
    if (!(w > 0)) w = tickerEstimateWidth(s);
    w = Math.max(1, Math.ceil(w));
    if (Object.keys(_tickerWidthCache).length < 200) _tickerWidthCache[s] = w;
    return w;
  }
  function tickerPassDurForWidth(w) {
    const v = TICKER_SPEED_PX_S / 1000; // px per ms
    return Math.max(1, (Math.max(1, Number(w) || 0) + TICKER_GAP) / v);
  }
  function tickerRefreshCurW() {
    const it = tickerCurrentItem();
    const t = it ? String(it.text || "") : "";
    _tickerCurW = t ? tickerMeasureWidth(t) : 0;
    _tickerPassDur = tickerPassDurForWidth(_tickerCurW);
    return _tickerCurW;
  }
  function applyTickerQueue(nextQueue, opts) {
    const o = opts || {};
    const nowMs = (typeof o.nowMs === "number" && isFinite(o.nowMs)) ? o.nowMs : Date.now();
    let q = Array.isArray(nextQueue) ? nextQueue.slice() : [];
    if (!q.length) q = _buildCurrentQueue();
    const prev = _tickerQueue[_tickerIdx] || null;
    const prevKey = tickerQueueKey(prev);
    _tickerQueue = q;
    if (!_tickerQueue.length) {
      _tickerIdx = 0; _tickerElapsed = 0; _tickerPassStart = nowMs; _tickerCurW = 0; _tickerPassDur = 1; _tickerProgress = 0;
      renderTickerDom(); return;
    }
    let nextIdx = -1;
    if (o.jumpKey) {
      for (let i = _tickerQueue.length - 1; i >= 0; i--) {
        if (tickerQueueKey(_tickerQueue[i]) === o.jumpKey) { nextIdx = i; break; }
      }
    }
    if (nextIdx < 0 && prevKey && !o.resetProgress) nextIdx = _tickerQueue.findIndex(it => tickerQueueKey(it) === prevKey);
    if (nextIdx < 0 && prev) nextIdx = _tickerQueue.findIndex(it => it.kind === prev.kind);
    if (nextIdx >= 0) {
      const same = !!prevKey && nextIdx === _tickerIdx && tickerQueueKey(_tickerQueue[nextIdx]) === prevKey;
      _tickerIdx = nextIdx;
      if (o.resetProgress || !same) {
        _tickerPassStart = nowMs; _tickerElapsed = 0; _tickerProgress = 0;
        tickerRefreshCurW();
      }
    } else {
      _tickerIdx = Math.max(0, Math.min(_tickerIdx, _tickerQueue.length - 1));
      _tickerPassStart = nowMs; _tickerElapsed = 0; _tickerProgress = 0;
      tickerRefreshCurW();
    }
    renderTickerDom();
  }
  function rebuildTickerQueue(opts) {
    const o = opts || {};
    const nowMs = (typeof o.nowMs === "number" && isFinite(o.nowMs)) ? o.nowMs : Date.now();
    applyTickerQueue(_buildCurrentQueue(), { nowMs: nowMs, jumpKey: o.jumpKey || "", resetProgress: !!o.resetProgress });
  }
  function tickerAdvance(nowMs) {
    const t = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    if (!_tickerQueue.length) return;
    const cur = _tickerQueue[_tickerIdx];
    if (cur && cur.kind === "market") {
      _marketTieIdx = (Math.max(0, Math.floor(Number(_marketTieIdx) || 0)) + 1) % 1000000000;
      rebuildTickerQueue({ nowMs: t });
    }
    _tickerIdx = (_tickerIdx + 1) % _tickerQueue.length;
    _tickerPassStart = t;
    _tickerElapsed = 0;
    _tickerProgress = 0;
    tickerRefreshCurW();
    renderTickerDom();
  }
  // v389: continuous scroll — the next message becomes "leading" the moment its head reaches the right edge,
  // i.e. after the leading text (+48px gap) has scrolled by; the previous message keeps sliding out on the left.
  function tickerTick(nowMs) {
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    // v569: ⏳ startsAt 을 넘긴 예약 대기 항목을 로컬에서 즉시 active 로 전환 (오프라인 자동 활성화 · 500ms 스로틀)
    if (now - _tickerLastLocalCheckMs >= 500) { _tickerLastLocalCheckMs = now; try { tickerLocalCheck(now); } catch (e) {} }
    if (!_tickerQueue.length) { _tickerPassStart = now; _tickerElapsed = 0; _tickerProgress = 0; return 0; } // v436: empty queue guard
    if (!_tickerPassStart) { _tickerPassStart = now; tickerRefreshCurW(); }
    let elapsed = now - _tickerPassStart;
    if (elapsed < 0) { _tickerPassStart = now; elapsed = 0; }
    let guard = 0;
    while (guard++ < 500) {
      const dur = (_tickerPassDur > 0) ? _tickerPassDur : tickerPassDurForWidth(_tickerCurW);
      if (elapsed < dur) break;
      elapsed -= dur;
      _tickerPassStart += dur;
      tickerAdvance(_tickerPassStart);
    }
    _tickerElapsed = Math.max(0, elapsed);
    _tickerPassDur = Math.max(1, tickerPassDurForWidth(_tickerCurW));
    _tickerProgress = Math.max(0, Math.min(1, _tickerElapsed / _tickerPassDur));
    renderTickerDom();
    return _tickerProgress;
  }
  function _tickerDomPrevEls() {
    if (_tickerPrevEls) return _tickerPrevEls;
    _tickerPrevEls = [];
    try {
      const bar = document.getElementById("tickerBar");
      if (!bar || typeof document.createElement !== "function" || typeof bar.appendChild !== "function") return _tickerPrevEls;
      for (let i = 0; i < TICKER_PREV_SLOTS; i++) {
        const el = document.createElement("span");
        el.className = "tickerPrev";
        if (el.setAttribute) el.setAttribute("aria-hidden", "true");
        el.style.cssText = "position:absolute;left:0;top:50%;white-space:nowrap;will-change:transform;pointer-events:none;font-weight:800;line-height:1;display:none;";
        bar.appendChild(el);
        _tickerPrevEls.push(el);
      }
    } catch (e) {}
    return _tickerPrevEls;
  }
  function renderTickerDom() {
    try {
      const bar = document.getElementById("tickerBar");
      const txt = document.getElementById("tickerBarText");
      if (!bar || !txt) return;
      if (!_tickerMeasureSpan) { const ms = document.getElementById("tickerMeasure"); if (ms) _tickerMeasureSpan = ms; }
      const cur = tickerCurrentItem();
      // v436: empty queue (no ads + no active shouts) — clear the bar and hide it cleanly (no fallback text)
      if (!cur) {
        if (txt.textContent !== "") txt.textContent = "";
        if (bar.style && bar.style.display !== "none") bar.style.display = "none";
        const prevEls0 = _tickerDomPrevEls();
        for (let k = 0; k < prevEls0.length; k++) { if (prevEls0[k].style) prevEls0[k].style.display = "none"; }
        _tickerDomKind = "";
        try { if (typeof layoutLobbyChatFloat === "function") layoutLobbyChatFloat(); } catch (e) {}
        return;
      }
      if (bar.style && bar.style.display === "none") { bar.style.display = "block"; try { if (typeof layoutLobbyChatFloat === "function") layoutLobbyChatFloat(); } catch (e) {} }
      const curKind = cur.kind;
      const s = String(cur.text || "");
      if (txt.textContent !== s) txt.textContent = s;
      // v389: per-type palette on the bar (CSS transition eases bg / border-color / color changes)
      // v464: 같은 kind="ad" 라도 광고마다 색이 다르므로 팔레트 토큰으로 변경 감지
      const pal = tickerPaletteFor(cur);
      const palToken = curKind + "|" + String(pal.text || "") + "|" + String(pal.bg || "") + "|" + String(pal.border || "");
      if (_tickerDomKind !== palToken) {
        _tickerDomKind = palToken;
        if (bar.style) { bar.style.background = pal.bg; bar.style.borderColor = pal.border; bar.style.color = pal.text; }
      }
      if (txt.style) txt.style.color = pal.text;
      const bw = (typeof bar.clientWidth === "number") ? bar.clientWidth : 0;
      if (bw <= 0) return; // title screen hidden — the in-game canvas strip renders the same train
      const v = TICKER_SPEED_PX_S / 1000;
      const hCur = bw - _tickerElapsed * v; // head x of the leading item (px, relative to bar left)
      if (typeof txt.scrollWidth === "number" && txt.scrollWidth > 0) {
        _tickerCurW = txt.scrollWidth; _tickerPassDur = tickerPassDurForWidth(_tickerCurW);
      }
      if (txt.style) txt.style.transform = `translateY(-50%) translateX(${hCur.toFixed(1)}px)`;
      // v389: previous messages train behind on the left, separated by TICKER_GAP (48px)
      const prevEls = _tickerDomPrevEls();
      let off = hCur;
      for (let k = 0; k < prevEls.length; k++) {
        const it = tickerItemAtOffset(-1 - k);
        const el = prevEls[k];
        if (!it) { if (el.style) el.style.display = "none"; continue; }
        const t = String(it.text || "");
        if (el.textContent !== t) el.textContent = t;
        if (el.style) { el.style.display = "block"; el.style.color = tickerPaletteFor(it).text; }
        const w = (el.scrollWidth > 0) ? el.scrollWidth : tickerMeasureWidth(t);
        off -= (w + TICKER_GAP);
        if (off + w <= 0) { if (el.style) el.style.display = "none"; break; }
        if (el.style) el.style.transform = `translateY(-50%) translateX(${off.toFixed(1)}px)`;
      }
    } catch (e) {}
  }
  function drawTickerCanvas(g, vw, vh) {
    try {
      const item = tickerCurrentItem();
      if (!item || !g) return;
      const tw = Math.min(250, Math.round(vw * 0.66));
      const th = TICKER_CANVAS_H;
      const tx = 8;
      const ty = vh - TICKER_CANVAS_BOTTOM - th;
      const curPal = tickerPaletteFor(item);
      g.save();
      g.beginPath();
      if (g.roundRect) g.roundRect(tx, ty, tw, th, 6); else g.rect(tx, ty, tw, th);
      g.fillStyle = curPal.bg;
      g.fill();
      g.save();
      g.beginPath();
      if (g.roundRect) g.roundRect(tx, ty, tw, th, 6); else g.rect(tx, ty, tw, th);
      g.clip();
      g.font = TICKER_FONT;
      g.textAlign = "left";
      g.textBaseline = "middle";
      const measure = (t) => {
        try {
          const mw = (typeof g.measureText === "function") ? (g.measureText(t).width || 0) : 0;
          return (mw > 0) ? mw : tickerMeasureWidth(t);
        } catch (e) { return tickerMeasureWidth(t); }
      };
      const v = TICKER_SPEED_PX_S / 1000;
      const hCur = tw - _tickerElapsed * v;
      const curText = String(item.text || "");
      const curW = measure(curText);
      if (curW > 0) { _tickerCurW = Math.ceil(curW); _tickerPassDur = tickerPassDurForWidth(_tickerCurW); }
      const drawOne = (it, x) => {
        const t = String(it.text || "");
        g.lineWidth = 2.2;
        g.strokeStyle = "rgba(0,0,0,0.85)";
        g.strokeText(t, tx + x, ty + th / 2 + 0.5);
        g.fillStyle = tickerPaletteFor(it).text;
        g.fillText(t, tx + x, ty + th / 2 + 0.5);
      };
      drawOne(item, hCur);
      // v389: train — previous messages slide out on the left, 48px behind each other (no blank time)
      let x = hCur;
      for (let k = 1; k <= TICKER_PREV_SLOTS; k++) {
        const it = tickerItemAtOffset(-k);
        if (!it) break;
        const t = String(it.text || "");
        const w = measure(t);
        x -= (w + TICKER_GAP);
        if (x + w <= 0) break;
        drawOne(it, x);
      }
      g.restore();
      g.beginPath();
      if (g.roundRect) g.roundRect(tx, ty, tw, th, 6); else g.rect(tx, ty, tw, th);
      g.strokeStyle = curPal.border;
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    } catch (e) {}
  }

  // ---- v388: #tickerBar 표시 전용 → v437: 로비 티커 바를 탭하면 항상 전광판 등록 모달(#tickerPostModal) 열기 (하단 전광판 버튼과 동일) ----

  // ---- Firebase read-only polls ----
  async function fetchTickerShoutsFromServer() {
    try {
      const res = await fetch(TICKER_SHOUTS_URL, { cache: "no-store" });
      if (!res || !res.ok) return { ok: false, data: null };
      const data = await res.json();
      return { ok: true, data: data };
    } catch (e) { return { ok: false, data: null }; }
  }
  async function syncTickerShouts(opts) {
    const o = opts || {};
    if (!o.force) { try { if (typeof document !== "undefined" && document.hidden) return false; } catch (e) {} }
    const r = await fetchTickerShoutsFromServer();
    if (!r.ok) return false;
    const nowMs = Date.now();
    applyTickerShoutsRaw(r.data, nowMs); // v569: active / pending 분리 정규화 (전광판에는 active 만)
    updateTickerSlotsUI();
    try { updateTickerDynamicPricingUI(nowMs); } catch (e) {} // v569: 만석 시 동적 예약 가격 UI 갱신
    rebuildTickerQueue({ nowMs: nowMs });
    return true;
  }
  // v569: raw 스냅샷 정규화 — active(지금 표시) · pending(예약 대기 · startsAt 전) 분리 저장
  function applyTickerShoutsRaw(data, nowMs) {
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    const raw = (data && typeof data === "object") ? data : {};
    _tickerShoutsRaw = raw;
    _tickerShouts = tickerNormalizeShouts(raw, now);
    _tickerPendingShouts = tickerNormalizePendingShouts(raw, now);
    _tickerActiveCount = _tickerShouts.length;
    return { active: _tickerShouts, pending: _tickerPendingShouts };
  }
  function _tickerShoutKeysSig() {
    return _tickerShouts.map(s => s.key).join(",") + "|" + _tickerPendingShouts.map(s => s.key).join(",");
  }
  // v569: ⏳ 오프라인 자동 활성화 — startsAt 을 넘긴 예약은 화면이 열려 있는 모든 클라이언트에서 그 즉시 전광판으로 넘어온다 (보낸 사람이 게임을 꺼도 송출)
  function tickerLocalCheck(nowMs) {
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    if (!_tickerShoutsRaw) return false;
    const active = tickerNormalizeShouts(_tickerShoutsRaw, now);
    const pending = tickerNormalizePendingShouts(_tickerShoutsRaw, now);
    const sigNext = active.map(s => s.key).join(",") + "|" + pending.map(s => s.key).join(",");
    const changed = (sigNext !== _tickerShoutKeysSig());
    if (changed) {
      _tickerShouts = active;
      _tickerPendingShouts = pending;
      _tickerActiveCount = active.length;
      updateTickerSlotsUI();
      rebuildTickerQueue({ nowMs: now });
    }
    const m = (typeof document !== "undefined" && document && typeof document.getElementById === "function") ? document.getElementById("tickerPostModal") : null;
    if (m && m.classList && m.classList.contains("open")) { try { updateTickerDynamicPricingUI(now); } catch (e) {} }
    return changed;
  }
  setInterval(() => { try { tickerLocalCheck(Date.now()); } catch (e) {} }, 1000); // v569: rAF 루프가 없어도 1초마다 예약 전환 확인
  async function syncTickerMarket(opts) {
    const o = opts || {};
    if (!o.force) { try { if (typeof document !== "undefined" && document.hidden) return false; } catch (e) {} }
    try {
      const res = await fetch(TICKER_MARKET_URL, { cache: "no-store" });
      if (!res || !res.ok) return false;
      const data = await res.json();
      _tickerListings = tickerNormalizeListings(data);
      rebuildTickerQueue({ nowMs: Date.now() });
      return true;
    } catch (e) { return false; }
  }
  async function syncTickerAds(opts) {
    const o = opts || {};
    if (!o.force) { try { if (typeof document !== "undefined" && document.hidden) return false; } catch (e) {} }
    try {
      const res = await fetch(TICKER_ADS_URL, { cache: "no-store" });
      if (!res || !res.ok) return false;
      const data = await res.json();
      _tickerAds = tickerNormalizeAds(data);
      _tickerAdSlots = tickerNormalizeAdSlots(data);
      // keep the current shuffled layout when the same ads are still active; rebuild (and reshuffle if the modal is open) when the ad set changes
      const prevKeys = _tickerAdGridOrder.filter(a => !!a).map(a => a.key).sort().join(",");
      const nextKeys = tickerBuildAdSlots().filter(a => !!a).map(a => a.key).sort().join(",");
      if (prevKeys !== nextKeys) {
        const _m = document.getElementById("tickerPostModal");
        if (_m && _m.classList && _m.classList.contains("open")) tickerShuffleAdSlots(); else _tickerAdGridOrder = tickerBuildAdSlots();
      }
      renderTickerAdGrid();
      rebuildTickerQueue({ nowMs: Date.now() });
      return true;
    } catch (e) { return false; }
  }

  // ---- gold shout registration (#tickerPostModal) ----
  function _tSetTxt(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
  function _tSetPh(id, txt) { const el = document.getElementById(id); if (el) el.placeholder = txt; }
  function _tSetAria(id, val) { const el = document.getElementById(id); if (el && el.setAttribute) el.setAttribute("aria-label", val); }
  function tickerSlotsText(activeCount) {
    const n = (typeof activeCount === "number" && isFinite(activeCount)) ? Math.max(0, Math.floor(activeCount)) : null;
    if (n === null) return T(`현재 이용중: -/${TICKER_MAX_ACTIVE}`, `Active: -/${TICKER_MAX_ACTIVE}`);
    return T(`현재 이용중: ${n}/${TICKER_MAX_ACTIVE}`, `Active: ${n}/${TICKER_MAX_ACTIVE}`);
  }
  function updateTickerSlotsUI() {
    const el = document.getElementById("tickerPostSlots");
    if (el) el.textContent = tickerSlotsText(_tickerActiveCount);
  }
  function updateTickerModalGoldUI() {
    const el = document.getElementById("tickerPostGoldAmt");
    if (el) el.textContent = tickerComma((typeof meta === "object" && meta) ? meta.gold : 0);
  }
  // v569: ⏳ 만석(5/5) 동적 예약 가격 UI — 상태 배너 · 금액/확성기권 버튼 문구 · 다음 자동 송출 예정 시각
  function tickerQuoteFromSnapshot(nowMs) {
    let data = _tickerShoutsRaw;
    if (!data || typeof data !== "object") {
      data = {};
      for (let i = 0; i < _tickerShouts.length; i++) data["c" + i] = _tickerShouts[i];
      for (let j = 0; j < _tickerPendingShouts.length; j++) data["p" + j] = _tickerPendingShouts[j];
    }
    return tickerComputeReservationSlot(data, nowMs);
  }
  function tickerOwnedShoutTickets() {
    return (typeof zbShoutTicketCount === "function") ? zbShoutTicketCount() : Math.max(0, Math.floor(Number(meta && meta.shoutTickets) || 0));
  }
  function updateTickerDynamicPricingUI(nowMs) {
    if (typeof document === "undefined" || !document) return null;
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    const q = tickerQuoteFromSnapshot(now);
    _tickerQuote = q;
    const n = tickerOwnedShoutTickets();
    const banner = document.getElementById("tickerReserveBanner");
    const bTitle = document.getElementById("tickerReserveBannerTitle");
    const bNext = document.getElementById("tickerReserveBannerNext");
    const priceEl = document.getElementById("tickerPostNowPrice");
    const priceLbl = document.getElementById("tickerPostPriceLabel");
    const btn = document.getElementById("tickerPostSubmitBtn");
    const tbtn = document.getElementById("tickerShoutTicketBtn");
    if (!q.full) {
      // 0–4/5: 기존과 동일한 즉시 송출 (100,000G 또는 확성기권 1장)
      if (banner && banner.style) banner.style.display = "none";
      if (priceLbl) priceLbl.textContent = T("즉시 송출 (10분)", "Instant broadcast (10 min)");
      if (priceEl) priceEl.textContent = tickerComma(TICKER_COST) + "G";
      if (btn) {
        btn.textContent = T(`10분 / ${tickerComma(TICKER_COST)}G`, `10m / ${tickerComma(TICKER_COST)}G`);
        if (btn.style) btn.style.opacity = "1";
        if (btn.setAttribute) btn.setAttribute("aria-disabled", "false");
      }
      if (tbtn) {
        tbtn.textContent = T(`📢 확성기권 사용 (10분 무료) · 보유 ${n}장`, `📢 Use Megaphone Ticket (10 min free) · ${n} owned`);
        if (tbtn.style) tbtn.style.opacity = n > 0 ? "1" : "0.68";
        if (tbtn.setAttribute) tbtn.setAttribute("aria-disabled", n > 0 ? "false" : "true");
      }
      return q;
    }
    // 5/5 만석: 동적 예약 대기 — N번째 예약 비용 = (2 + N) × 100,000G · 확성기권 (2 + N)장
    const mins = Math.max(1, Math.ceil((q.startsAt - now) / 60000));
    const hm = tickerKstHm(q.startsAt);
    if (banner && banner.style) banner.style.display = "flex";
    if (bTitle) {
      bTitle.textContent = q.maxed
        ? T(`⏳ 전광판 만석 (${TICKER_MAX_ACTIVE}/${TICKER_MAX_ACTIVE}) · 예약 대기 마감 (${TICKER_MAX_RESERVATIONS}/${TICKER_MAX_RESERVATIONS})`, `⏳ Ticker full (${TICKER_MAX_ACTIVE}/${TICKER_MAX_ACTIVE}) · Queue full (${TICKER_MAX_RESERVATIONS}/${TICKER_MAX_RESERVATIONS})`)
        : T(`⏳ 전광판 만석 (${TICKER_MAX_ACTIVE}/${TICKER_MAX_ACTIVE}) · 예약 대기 ${q.pendingCount}/${TICKER_MAX_RESERVATIONS}`, `⏳ Ticker full (${TICKER_MAX_ACTIVE}/${TICKER_MAX_ACTIVE}) · Queue ${q.pendingCount}/${TICKER_MAX_RESERVATIONS}`);
    }
    if (bNext) {
      bNext.textContent = q.maxed
        ? T(`예약 대기 마감 (${TICKER_MAX_RESERVATIONS}/${TICKER_MAX_RESERVATIONS}) — 자리가 나면 다시 시도해 주세요`, `Queue full (${TICKER_MAX_RESERVATIONS}/${TICKER_MAX_RESERVATIONS}) — please try again when a slot opens`)
        : T(`다음 예약: 약 ${mins}분 뒤 자동 송출 (${hm} 예정)`, `Next reservation: auto-broadcast in ~${mins} min (${hm})`);
    }
    if (priceLbl) priceLbl.textContent = q.maxed ? T("⏳ 예약 대기 마감", "⏳ Queue full") : T(`⏳ 예약 대기 #${q.queuePos}`, `⏳ Reservation #${q.queuePos}`);
    if (priceEl) priceEl.textContent = tickerComma(q.cost) + "G";
    if (btn) {
      btn.textContent = q.maxed
        ? T(`예약 대기 마감 (${TICKER_MAX_RESERVATIONS}/${TICKER_MAX_RESERVATIONS})`, `Queue full (${TICKER_MAX_RESERVATIONS}/${TICKER_MAX_RESERVATIONS})`)
        : T(`⏳ 예약 대기 · ${tickerComma(q.cost)}G`, `⏳ Reserve · ${tickerComma(q.cost)}G`);
      if (btn.style) btn.style.opacity = q.maxed ? "0.68" : "1";
      if (btn.setAttribute) btn.setAttribute("aria-disabled", q.maxed ? "true" : "false");
    }
    if (tbtn) {
      tbtn.textContent = q.maxed
        ? T(`예약 대기 마감 (${TICKER_MAX_RESERVATIONS}/${TICKER_MAX_RESERVATIONS})`, `Queue full (${TICKER_MAX_RESERVATIONS}/${TICKER_MAX_RESERVATIONS})`)
        : T(`📢 예약 대기 (확성기권 ${q.ticketCost}장) · 보유 ${n}장`, `📢 Reserve (🎟 ${q.ticketCost} tickets) · ${n} owned`);
      if (tbtn.style) tbtn.style.opacity = (!q.maxed && n >= q.ticketCost) ? "1" : "0.68";
      if (tbtn.setAttribute) tbtn.setAttribute("aria-disabled", (!q.maxed && n >= q.ticketCost) ? "false" : "true");
    }
    return q;
  }
  // v418: 📢 확성기권 (제로백측정 완주 보상 · 전광판 10분 무료 등록) → v569: 동적 예약 가격 문구까지 함께 갱신
  function updateTickerShoutTicketUI() {
    return updateTickerDynamicPricingUI(Date.now());
  }
  function updateTickerCountUI() {
    const inp = document.getElementById("tickerPostInput");
    const el = document.getElementById("tickerPostCount");
    if (el) {
      const len = inp ? String(inp.value || "").length : 0;
      el.textContent = `${Math.min(TICKER_MAX_LEN, len)}/${TICKER_MAX_LEN}`;
    }
  }
  function setTickerPostMsg(text, isError) {
    const el = document.getElementById("tickerPostMsg");
    if (!el) return;
    el.textContent = String(text || "");
    if (el.style) el.style.color = isError ? "#fca5a5" : "#86efac";
  }
  function updateTickerStaticTexts() {
    _tSetTxt("tickerPostBtn", T("전광판", "Ticker"));
    _tSetAria("tickerPostBtn", T("전광판 등록", "Post on ticker"));
    _tSetTxt("tickerPostTitle", T("📢 전광판 등록", "📢 Post on Ticker"));
    _tSetTxt("tickerPostGoldLbl", T("보유 골드", "Gold"));
    // v450: 정가 100,000G 단일 가격 표시 (KO/EN — 취소선·배지 없음)
    const nowPriceTxt = tickerComma(TICKER_COST) + "G";
    _tSetTxt("tickerPostNowPrice", nowPriceTxt);
    // v450: 버튼 문구 `10분 / 100,000G` · EN `10m / 100,000G`
    _tSetTxt("tickerPostSubmitBtn", T(`10분 / ${nowPriceTxt}`, `10m / ${nowPriceTxt}`));
    _tSetPh("tickerPostInput", T("전광판에 남길 문구 (최대 20자)", "Message for the ticker (max 20)"));
    _tSetTxt("tickerPostHint", T("10분 동안 전광판에 표시 · 최대 20자", "Shows for 10 minutes · max 20 chars"));
    updateTickerSlotsUI();
    updateTickerModalGoldUI();
    updateTickerDynamicPricingUI(Date.now()); // v569: 만석 시 동적 예약 가격 · 아니면 기존 즉시 송출 문구
    renderTickerAdGrid();
  }
  function applyTickerLang() {
    updateTickerStaticTexts();
    rebuildTickerQueue({ nowMs: Date.now() });
    renderTickerDom();
  }
  function openTickerPostModal() {
    const m = document.getElementById("tickerPostModal");
    if (m && m.classList) m.classList.add("open");
    tickerShuffleAdSlots(); // v396: fresh Fisher-Yates shuffle of the 4 sponsor slots on every popup open
    updateTickerStaticTexts();
    setTickerPostMsg("", false);
    // v427: 자동 포커스 제거 — iOS/모바일에서 전광판 창을 열 때 키보드가 바로 올라오지 않게 (입력칸을 직접 탭하면 그대로 포커스됨)
    const inp = document.getElementById("tickerPostInput");
    if (inp) inp.value = "";
    updateTickerCountUI();
    _tickerActiveCount = null;
    updateTickerSlotsUI();
    syncTickerShouts({ force: true });
    syncTickerAds({ force: true });
  }
  function closeTickerPostModal() {
    const m = document.getElementById("tickerPostModal");
    if (m && m.classList) m.classList.remove("open");
  }
  function tickerSanitizeInput(raw) {
    if (raw == null) return "";
    return String(raw).replace(/[\r\n]+/g, " ").trim().slice(0, TICKER_MAX_LEN).trim();
  }
  function tickerKstDate(ts) {
    const t = (typeof ts === "number" && isFinite(ts)) ? ts : Date.now();
    const d = new Date(t + 9 * 3600 * 1000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${dd}`;
  }
  // v569: KST 'HH:MM' — 예약 자동 송출 예정 시각 표시용
  function tickerKstHm(ts) {
    const t = (typeof ts === "number" && isFinite(ts)) ? ts : Date.now();
    const d = new Date(t + 9 * 3600 * 1000);
    return String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0");
  }
  function buildTickerAuditEntry(payload) {
    const p = payload || {};
    const ts = (typeof p.ts === "number" && isFinite(p.ts)) ? p.ts : Date.now();
    const expiresAt = (typeof p.expiresAt === "number" && isFinite(p.expiresAt)) ? p.expiresAt : (ts + TICKER_DURATION_MS);
    const usedTicket = !!p.usedTicket; // v418: 📢 확성기권(10분 무료) 사용 등록 — cost 0
    // v569: ⏳ 예약 대기 등록 — 실제 차감 cost(동적 가격) · reserved/queuePos/startsAt · ticketCount 기록
    const costVal = (typeof p.cost === "number" && isFinite(p.cost)) ? p.cost : TICKER_COST;
    return {
      nick: String(p.nick || "익명"), text: String(p.text || ""), cost: usedTicket ? 0 : costVal, originalCost: TICKER_COST_ORIGINAL, ts: ts, expiresAt: expiresAt, kstDate: tickerKstDate(ts),
      ...(usedTicket ? { usedTicket: true, ticketKind: "shoutTicket" } : {}),
      ...(p.reserved ? { reserved: true, queuePos: Math.max(0, Math.floor(Number(p.queuePos) || 0)), startsAt: (typeof p.startsAt === "number" && isFinite(p.startsAt)) ? p.startsAt : ts } : {}),
      ...(usedTicket && typeof p.ticketCount === "number" && p.ticketCount > 1 ? { ticketCount: p.ticketCount } : {}),
    };
  }
  function postTickerShoutAudit(payload) {
    const entry = buildTickerAuditEntry(payload);
    try {
      const p = fetch(TICKER_AUDIT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
      });
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (e) {}
    return entry;
  }
  // v569: ⏳ 예약 대기 — 서버 최신 스냅샷을 먼저 받아 active/pending/동적 가격/startsAt 를 다시 계산한다 (Atomic Fresh Fetch Safety)
  async function _tickerFetchQuote(nowMs) {
    const fetched = await fetchTickerShoutsFromServer();
    let data = null;
    if (fetched.ok) {
      data = fetched.data;
      applyTickerShoutsRaw(data, nowMs);
      updateTickerSlotsUI();
      rebuildTickerQueue({ nowMs: nowMs });
    } else {
      data = _tickerShoutsRaw;
      if (!data || typeof data !== "object") {
        data = {};
        for (let i = 0; i < _tickerShouts.length; i++) data["c" + i] = _tickerShouts[i];
        for (let j = 0; j < _tickerPendingShouts.length; j++) data["p" + j] = _tickerPendingShouts[j];
      }
    }
    const quote = tickerComputeReservationSlot(data, nowMs);
    try { updateTickerDynamicPricingUI(nowMs); } catch (e) {}
    return { quote: quote, fetchedOk: !!fetched.ok };
  }
  // v569: 만석이면 예약 슬롯(startsAt/expiresAt/reserved:true) · 아니면 기존 즉시 송출 슬롯
  function _tickerBuildShoutPayload(nickDisp, text, nowMs, quote) {
    if (quote && quote.full) {
      return { nick: nickDisp, text: text, ts: nowMs, startsAt: quote.startsAt, expiresAt: quote.expiresAt, reserved: true };
    }
    return { nick: nickDisp, text: text, ts: nowMs, startsAt: nowMs, expiresAt: nowMs + TICKER_SHOUT_DURATION_MS };
  }
  // v569: POST 성공 후 로컬 스냅샷에 즉시 반영 — 예약은 대기열에만 들어가고 전광판에는 startsAt 이 되면 자동 등장
  function _tickerRegisterLocalShout(payload) {
    if (!_tickerShoutsRaw || typeof _tickerShoutsRaw !== "object") _tickerShoutsRaw = {};
    const exists = Object.keys(_tickerShoutsRaw).some(k => { const v = _tickerShoutsRaw[k]; return v && v.ts === payload.ts && v.text === payload.text && v.nick === payload.nick; });
    if (!exists) _tickerShoutsRaw["local_" + payload.ts + "_" + Math.floor(Math.random() * 100000)] = payload;
    applyTickerShoutsRaw(_tickerShoutsRaw, Date.now());
  }
  // v569: 예약 성공 문구 — 대기 번호 K · 약 M분 뒤 (HH:MM) 자동 송출 (KO/EN)
  function tickerReservedMsg(quote, payload, nowMs) {
    const mins = Math.max(1, Math.ceil((payload.startsAt - nowMs) / 60000));
    const hm = tickerKstHm(payload.startsAt);
    const k = (quote && quote.queuePos) ? quote.queuePos : 1;
    return {
      mins: mins, hm: hm, k: k,
      msg: T(`예약 완료! 대기 #${k} · 약 ${mins}분 뒤 (${hm}) 자동 송출됩니다!`, `Reserved! Queue #${k} · auto-broadcast in ~${mins} min (${hm})`),
      toast: T(`⏳ 전광판 예약 완료! 대기 #${k} · ${hm} 자동 송출`, `⏳ Ticker reserved! Queue #${k} · ${hm}`),
    };
  }
  function tickerQueueFullMsg() {
    return T(`예약 대기 마감 (${TICKER_MAX_RESERVATIONS}/${TICKER_MAX_RESERVATIONS}) · 자리가 나면 다시 시도해 주세요`, `Queue full (${TICKER_MAX_RESERVATIONS}/${TICKER_MAX_RESERVATIONS}) · Please try again when a slot opens`);
  }
  async function submitTickerShout(rawText) {
    const text = tickerSanitizeInput(rawText);
    if (!text) {
      setTickerPostMsg(T("내용을 입력해 주세요!", "Please enter a message!"), true);
      return { ok: false, reason: "empty" };
    }
    if (_tickerPostBusy) return { ok: false, reason: "busy" };
    _tickerPostBusy = true;
    try {
      const nowMs = Date.now();
      // 1) v569: always re-fetch latest /ticker_shouts.json BEFORE any deduction — live active/pending/dynamic cost recompute
      const fq = await _tickerFetchQuote(nowMs);
      const quote = fq.quote;
      if (quote.maxed) {
        setTickerPostMsg(tickerQueueFullMsg(), true);
        return { ok: false, reason: "queue_full", activeCount: quote.activeCount, pendingCount: quote.pendingCount };
      }
      const cost = quote.cost; // v569: 만석 시 (2 + N) × 100,000G · 0–4/5 는 100,000G
      const goldBefore = (typeof meta === "object" && meta) ? Math.max(0, Math.floor(Number(meta.gold) || 0)) : 0;
      if (goldBefore < cost) {
        setTickerPostMsg(T(`골드가 부족해요! (${tickerComma(cost)}G 필요)`, `Not enough gold! (${tickerComma(cost)}G needed)`), true);
        return { ok: false, reason: "gold", cost: cost, activeCount: quote.activeCount, pendingCount: quote.pendingCount };
      }
      // 2) deduct cost (v450 정가 100,000G · v569 만석 시 동적 (2+N)×100,000G) locally & save
      const nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim().slice(0, 20) : "";
      const nickDisp = nick || "익명";
      const payload = _tickerBuildShoutPayload(nickDisp, text, nowMs, quote);
      meta.gold = goldBefore - cost;
      saveMetaLocal();
      if (typeof pushMetaToCloud === "function") { try { pushMetaToCloud(); } catch (e) {} }
      updateTickerModalGoldUI();
      setTickerPostMsg(T("등록 중...", "Posting..."), false);
      try {
        const res = await fetch(TICKER_SHOUTS_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res || !res.ok) throw new Error("post " + (res ? res.status : "?"));
        // success — local snapshot 에 즉시 반영 (예약은 pending 으로 들어가고 startsAt 이 되면 자동 active)
        _tickerRegisterLocalShout(payload);
        updateTickerSlotsUI();
        if (quote.full) {
          rebuildTickerQueue({ nowMs: Date.now() }); // v569: 예약은 아직 전광판에 올리지 않는다
        } else {
          rebuildTickerQueue({ nowMs: Date.now(), jumpKey: `shout|${tickerShoutText(payload.nick, payload.text)}`, resetProgress: true });
        }
        // 3) permanent internal audit log (/ticker_shout_logs) — non-blocking, never shown, never deleted
        postTickerShoutAudit({ nick: payload.nick, text: payload.text, ts: payload.ts, startsAt: payload.startsAt, expiresAt: payload.expiresAt, cost: cost, reserved: !!quote.full, queuePos: quote.queuePos });
        if (typeof logMarqueeUse === "function") { try { logMarqueeUse(payload.nick); } catch (e) {} } // v517: 📣 유저 전광판 사용량 집계 (등록 성공 1회)
        if (quote.full) {
          const rm = tickerReservedMsg(quote, payload, nowMs);
          setTickerPostMsg(rm.msg, false);
          if (typeof showToast === "function") showToast(rm.toast);
          closeTickerPostModal();
          return { ok: true, payload: payload, reserved: true, queuePos: rm.k, cost: cost, startsAt: payload.startsAt, expiresAt: payload.expiresAt };
        }
        setTickerPostMsg(T("등록 완료! 10분 동안 전광판에 표시돼요.", "Posted! It will show on the ticker for 10 minutes."), false);
        if (typeof showToast === "function") showToast(T("📢 전광판 등록 완료!", "📢 Posted on the ticker!"));
        closeTickerPostModal();
        return { ok: true, payload: payload, reserved: false, cost: cost, startsAt: payload.startsAt, expiresAt: payload.expiresAt };
      } catch (e2) {
        // refund gold locally on POST failure
        meta.gold = Math.floor(Number(meta.gold) || 0) + cost;
        saveMetaLocal();
        if (typeof pushMetaToCloud === "function") { try { pushMetaToCloud(); } catch (e3) {} }
        updateTickerModalGoldUI();
        setTickerPostMsg(T("등록 실패 — 골드를 돌려드렸어요. 잠시 후 다시 시도해 주세요.", "Post failed — your gold was refunded. Please try again."), true);
        return { ok: false, reason: "network" };
      }
    } finally { _tickerPostBusy = false; }
  }

  // v569: 📢 확성기권 사용 — 만석이면 (2 + N)장 소모하는 예약 대기, 0–4/5 면 1장 즉시 송출 (실패 시 롤백)
  async function submitTickerShoutWithTicket(rawText) {
    const text = tickerSanitizeInput(rawText);
    if (!text) {
      setTickerPostMsg(T("내용을 입력해 주세요!", "Please enter a message!"), true);
      return { ok: false, reason: "empty" };
    }
    if (_tickerPostBusy) return { ok: false, reason: "busy" };
    _tickerPostBusy = true;
    try {
      const nowMs = Date.now();
      const fq = await _tickerFetchQuote(nowMs);
      const quote = fq.quote;
      if (quote.maxed) {
        setTickerPostMsg(tickerQueueFullMsg(), true);
        return { ok: false, reason: "queue_full", activeCount: quote.activeCount, pendingCount: quote.pendingCount };
      }
      const tCost = quote.ticketCost; // v569: 만석 시 (2 + N)장 · 아니면 1장
      const have = tickerOwnedShoutTickets();
      if (have < tCost) {
        setTickerPostMsg(T(`📢 확성기권이 부족해요! (${tCost}장 필요 · 보유 ${have}장)`, `📢 Not enough Megaphone Tickets! (${tCost} needed · ${have} owned)`), true);
        return { ok: false, reason: "ticket", ticketCost: tCost, have: have, activeCount: quote.activeCount, pendingCount: quote.pendingCount };
      }
      const nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim().slice(0, 20) : "";
      const nickDisp = nick || "익명";
      const payload = _tickerBuildShoutPayload(nickDisp, text, nowMs, quote);
      meta.shoutTickets = Math.max(0, have - tCost); // v569: 골드 차감 없음 · 확성기권 tCost장 소모
      saveMetaLocal();
      if (typeof pushMetaToCloud === "function") { try { pushMetaToCloud(); } catch (e) {} }
      updateTickerModalGoldUI();
      try { updateTickerShoutTicketUI(); } catch (e) {}
      setTickerPostMsg(T("등록 중...", "Posting..."), false);
      try {
        const res = await fetch(TICKER_SHOUTS_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res || !res.ok) throw new Error("post " + (res ? res.status : "?"));
        _tickerRegisterLocalShout(payload);
        updateTickerSlotsUI();
        if (quote.full) {
          rebuildTickerQueue({ nowMs: Date.now() });
        } else {
          rebuildTickerQueue({ nowMs: Date.now(), jumpKey: `shout|${tickerShoutText(payload.nick, payload.text)}`, resetProgress: true });
        }
        postTickerShoutAudit({ nick: payload.nick, text: payload.text, ts: payload.ts, startsAt: payload.startsAt, expiresAt: payload.expiresAt, usedTicket: true, reserved: !!quote.full, queuePos: quote.queuePos, ticketCount: tCost });
        if (typeof logMarqueeUse === "function") { try { logMarqueeUse(payload.nick); } catch (e) {} } // v517: 📣 유저 전광판 사용량 집계 (확성기권 등록 성공 1회)
        if (quote.full) {
          const rm = tickerReservedMsg(quote, payload, nowMs);
          setTickerPostMsg(rm.msg, false);
          if (typeof showToast === "function") showToast(rm.toast);
          closeTickerPostModal();
          return { ok: true, payload: payload, usedTicket: true, reserved: true, queuePos: rm.k, ticketCost: tCost, startsAt: payload.startsAt, expiresAt: payload.expiresAt };
        }
        setTickerPostMsg(T("등록 완료! 10분 동안 전광판에 표시돼요.", "Posted! It will show on the ticker for 10 minutes."), false);
        if (typeof showToast === "function") showToast(T("📢 전광판 등록 완료! (확성기권 사용)", "📢 Posted on the ticker! (Megaphone Ticket used)"));
        closeTickerPostModal();
        return { ok: true, payload: payload, usedTicket: true, reserved: false, ticketCost: tCost, startsAt: payload.startsAt, expiresAt: payload.expiresAt };
      } catch (e2) {
        // POST 실패 → 확성기권 tCost장 롤백
        meta.shoutTickets = Math.max(0, Math.floor(Number(meta.shoutTickets) || 0)) + tCost;
        saveMetaLocal();
        if (typeof pushMetaToCloud === "function") { try { pushMetaToCloud(); } catch (e3) {} }
        updateTickerModalGoldUI();
        try { updateTickerShoutTicketUI(); } catch (e) {}
        setTickerPostMsg(T("등록 실패 — 확성기권을 돌려드렸어요. 잠시 후 다시 시도해 주세요.", "Post failed — your Megaphone Ticket was refunded. Please try again."), true);
        return { ok: false, reason: "network" };
      }
    } finally { _tickerPostBusy = false; }
  }

  // === v387 wiring ===
  document.getElementById("tickerPostBtn")?.addEventListener("click", () => { openTickerPostModal(); });
  // v437: 상단 티커 바 탭 → 전광판 등록 모달 (항목 종류와 무관하게 항상 openTickerPostModal · 중복 리스너 없음)
  document.getElementById("tickerBar")?.addEventListener("click", (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } openTickerPostModal(); });
  document.getElementById("tickerPostCloseBtn")?.addEventListener("click", () => { closeTickerPostModal(); });
  document.getElementById("tickerPostModal")?.addEventListener("click", (e) => { if (e && e.target === document.getElementById("tickerPostModal")) closeTickerPostModal(); });
  document.getElementById("tickerPostSubmitBtn")?.addEventListener("click", () => { const inp = document.getElementById("tickerPostInput"); submitTickerShout(inp ? inp.value : ""); });
  document.getElementById("tickerShoutTicketBtn")?.addEventListener("click", () => { const inp = document.getElementById("tickerPostInput"); submitTickerShoutWithTicket(inp ? inp.value : ""); });
  document.getElementById("tickerPostInput")?.addEventListener("input", () => { updateTickerCountUI(); });
  document.getElementById("tickerPostInput")?.addEventListener("keydown", (e) => { if (e && e.key === "Enter") { e.preventDefault(); const inp = document.getElementById("tickerPostInput"); submitTickerShout(inp ? inp.value : ""); } });
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", () => {
      try { if (document.hidden) return; } catch (e) {}
      syncTickerShouts(); syncTickerMarket(); syncTickerAds();
    });
  }
  window.__ws387 = {
    TICKER_COST, TICKER_COST_ORIGINAL, TICKER_DURATION_MS, TICKER_SHOUT_DURATION_MS, TICKER_MAX_RESERVATIONS, TICKER_RESERVE_BASE_MULT, TICKER_MAX_LEN, TICKER_MAX_ACTIVE, TICKER_PASS_MS, TICKER_CHAT_LIFT, TICKER_CANVAS_H, TICKER_CANVAS_BOTTOM,
    TICKER_SPEED_PX_S, TICKER_GAP, TICKER_FONT, TICKER_PALETTE, TICKER_PREV_SLOTS, TICKER_AD_MAX, tickerPalette, tickerMeasureWidth, tickerEstimateWidth, tickerPassDurForWidth, tickerItemAtOffset, tickerRefreshCurW,
    TICKER_AD_PALETTES, TICKER_AD_KEY_PALETTE, tickerSafeCssColor, tickerAdKeyHash, tickerAdPalette, tickerAdPaletteFor, tickerPaletteFor,
    TICKER_SHOUTS_URL, TICKER_AUDIT_URL, TICKER_MARKET_URL, TICKER_ADS_URL, TICKER_INQUIRY_EMAIL, TICKER_INQUIRY_MAILTO,
    tickerComma, tickerKindLabel, tickerShoutText, tickerInquiryText, tickerPromoText, tickerMarketText, isSafeAdUrl,
    TICKER_PROMO_KO, TICKER_PROMO_EN,
    CHAR_TAG_KO, CHAR_TAG_EN, charTagFromCid, charTagFromSkinKey, skinCharTag,
    tickerNormalizeShouts, tickerCountActiveShouts, tickerNormalizeListings, tickerNormalizeAds, tickerNormalizeAdSlots,
    // v569: ⏳ 전광판 예약 대기 (동적 가격 · 5레인 스케줄러 · 오프라인 자동 활성화)
    tickerShoutStart, tickerShoutExpiry, tickerNormalizePendingShouts, tickerCountPendingShouts, tickerSplitShouts,
    tickerReserveCost, tickerReserveTicketCost, tickerComputeReservationSlot, tickerReservationQuote, tickerKstHm,
    applyTickerShoutsRaw, tickerLocalCheck, tickerQuoteFromSnapshot, tickerOwnedShoutTickets, updateTickerDynamicPricingUI,
    tickerReservedMsg, tickerQueueFullMsg, _tickerBuildShoutPayload, _tickerRegisterLocalShout, _tickerFetchQuote,
    tickerSafeAdKey, tickerSafeAdImage, tickerAdEmptyHtml, tickerAdFilledHtml, renderTickerAdGrid, trackAdClick,
    tickerFisherYates, tickerBuildAdSlots, tickerShuffleAdSlots,
    tickerPickCheapestMarket, buildTickerQueue, drawTickerCanvas,
    tickerSanitizeInput, tickerKstDate, buildTickerAuditEntry, postTickerShoutAudit, submitTickerShout, submitTickerShoutWithTicket, updateTickerShoutTicketUI,
    tickerAdvance, tickerTick, tickerCurrentItem, renderTickerDom, applyTickerQueue, rebuildTickerQueue,
    openTickerPostModal, closeTickerPostModal, updateTickerStaticTexts, applyTickerLang, updateTickerSlotsUI,
    syncTickerShouts, syncTickerMarket, syncTickerAds,
    getState: () => ({ queue: _tickerQueue.map(q => ({ kind: q.kind, text: q.text, url: q.url || "", tieCount: q.tieCount || 0, key: q.key || "", adKey: q.adKey || "", pal: (q.kind === "ad") ? tickerPaletteFor(q) : null })), idx: _tickerIdx, progress: _tickerProgress, elapsed: _tickerElapsed, passDur: _tickerPassDur, curW: _tickerCurW, tieIdx: _marketTieIdx, activeCount: _tickerActiveCount, pendingCount: _tickerPendingShouts.length, pending: _tickerPendingShouts.slice(), quote: _tickerQuote, shouts: _tickerShouts.slice(), listings: _tickerListings.slice(), ads: _tickerAds.slice(), adSlots: _tickerAdSlots.slice(), adGridOrder: _tickerAdGridOrder.map(a => a ? a.key : null) }),
    setTieIdx: (n) => { _marketTieIdx = Math.max(0, Math.floor(Number(n) || 0)); },
    setShoutsForTest: (arr) => { _tickerShouts = Array.isArray(arr) ? arr.slice() : []; _tickerShoutsRaw = null; _tickerPendingShouts = []; rebuildTickerQueue({ nowMs: Date.now() }); },
    setShoutsRawForTest: (data, nowMs) => { applyTickerShoutsRaw(data, nowMs); updateTickerSlotsUI(); updateTickerDynamicPricingUI(nowMs); rebuildTickerQueue({ nowMs: nowMs }); return { active: _tickerShouts.length, pending: _tickerPendingShouts.length }; },
    setListingsForTest: (arr) => { _tickerListings = Array.isArray(arr) ? arr.slice() : []; rebuildTickerQueue({ nowMs: Date.now() }); },
    setAdsForTest: (arr) => { _tickerAds = Array.isArray(arr) ? arr.slice() : []; _tickerAdSlots = tickerNormalizeAdSlots(arr); _tickerAdGridOrder = tickerBuildAdSlots(); renderTickerAdGrid(); rebuildTickerQueue({ nowMs: Date.now() }); },
  };
  // v464: 🌈 전광판 광고별 고유 글씨색 훅
  window.__ws464 = {
    TICKER_AD_PALETTES, TICKER_AD_KEY_PALETTE,
    tickerAdPalette, tickerAdPaletteFor, tickerPaletteFor, tickerNormalizeAds, buildTickerQueue,
    setAdsRawForTest: (data) => { _tickerAds = tickerNormalizeAds(data); _tickerAdSlots = tickerNormalizeAdSlots(data); _tickerAdGridOrder = tickerBuildAdSlots(); renderTickerAdGrid(); rebuildTickerQueue({ nowMs: Date.now() }); },
    getAdColors: () => _tickerAds.map(a => ({ key: a.key, adKey: a.adKey, adIdx: a.adIdx, text: a.text, pal: a.pal })),
    getQueueColors: () => _tickerQueue.map(q => ({ kind: q.kind, key: q.key || "", adKey: q.adKey || "", text: q.text, pal: tickerPaletteFor(q) })),
  };
  rebuildTickerQueue({ nowMs: Date.now() });
  renderTickerAdGrid();
  setInterval(() => { syncTickerShouts(); }, TICKER_POLL_SHOUTS_MS);
  setInterval(() => { syncTickerMarket(); }, TICKER_POLL_MARKET_MS);
  setInterval(() => { syncTickerAds(); }, TICKER_POLL_ADS_MS);
  syncTickerShouts();
  syncTickerMarket();
  syncTickerAds();
  /* v387-ticker:end */

  document.getElementById("openFbBtn")?.addEventListener("click", () => {
    const scr = document.getElementById("fbScreen");
    if (scr) { scr.style.display = "flex"; loadFbBoard(); }
  });
  const syncFbSortBtns = () => {
    const b = document.getElementById("fbSortBest"), n = document.getElementById("fbSortNew");
    if (b) { b.style.borderColor = fbSortMode === "best" ? "#38bdf8" : "#334155"; b.style.background = fbSortMode === "best" ? "#0369a1" : "#1e293b"; b.style.color = fbSortMode === "best" ? "#fff" : "#cbd5e1"; }
    if (n) { n.style.borderColor = fbSortMode === "new" ? "#38bdf8" : "#334155"; n.style.background = fbSortMode === "new" ? "#0369a1" : "#1e293b"; n.style.color = fbSortMode === "new" ? "#fff" : "#cbd5e1"; }
  };
  document.getElementById("fbSortBest")?.addEventListener("click", () => { fbSortMode = "best"; syncFbSortBtns(); loadFbBoard(); });
  document.getElementById("fbSortNew")?.addEventListener("click", () => { fbSortMode = "new"; syncFbSortBtns(); loadFbBoard(); });
  document.getElementById("closeFbBtn")?.addEventListener("click", () => {
    const scr = document.getElementById("fbScreen");
    if (scr) scr.style.display = "none";
  });
  document.getElementById("fbSubmitBtn")?.addEventListener("click", async () => {
    const inp = document.getElementById("fbMsgInput");
    const stEl = document.getElementById("fbState");
    const msg = (inp?.value || "").trim();
    if (msg.length < 2) { if (stEl) stEl.textContent = "2자 이상 입력해 주세요!"; return; }
    const lastTs = Number(localStorage.getItem(FB_LAST_POST_KEY) || "0");
    if (Date.now() - lastTs < 15000) {
      if (stEl) stEl.textContent = "도배 방지로 15초 뒤에 다시 작성해 주세요!";
      return;
    }
    const nick = (typeof getPlayerName === "function" && getPlayerName()) ? getPlayerName() : "익명";
    try {
      await fetch(`${FB_BOARD_BASE}.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nick, msg, up: 0, down: 0, ver: APP_VER, ts: Date.now() }),
      });
      localStorage.setItem(FB_LAST_POST_KEY, String(Date.now()));
      if (inp) inp.value = "";
      const rewardKey = "ws_fb_reward_v1";
      if (!localStorage.getItem(rewardKey)) {
        localStorage.setItem(rewardKey, "1");
        if (typeof meta === "object" && meta) {
          meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0)) + 1000000;
          if (typeof saveMetaLocal === "function") saveMetaLocal();
          const tg = document.getElementById("titleGoldAmt");
          if (tg) tg.textContent = meta.gold.toLocaleString();
          const eg = document.getElementById("equipGoldAmt");
          if (eg) eg.textContent = meta.gold.toLocaleString();
          if (typeof pushCloudMeta === "function") pushCloudMeta();
        }
        if (stEl) stEl.textContent = "🎁 등록 완료! 첫 한줄평 보상 +1,000,000G 지급!";
      } else {
        if (stEl) stEl.textContent = "등록 완료!";
      }
      loadFbBoard();
    } catch (e) {
      if (stEl) stEl.textContent = "등록 실패 — 잠시 후 다시 시도해 주세요.";
    }
  });

  /* v571-patch-unread:start */
  // v571: 🔴 패치노트 미확인 레드닷 — 마지막 확인 버전과 최신 패치노트(PATCH_NOTES_VER)를 비교해 로비 패치노트 버튼 우상단에 표시
  //   · #chatUnreadDot(v559)과 동일한 톤 · 열면 즉시 읽음 처리 후 숨김 · 레이아웃 영향 없음(position:absolute)
  const PATCH_NOTES_VER = 645; // v645: 최신 패치노트 버전 (v571→576→582→597→599→602→608→614→620→622→624→625→626→627→628→630→631→632→633→634→635→636→637→638→639→640→641→642→643→644→645)
  const PATCH_LAST_SEEN_KEY = "ws_patch_last_seen_ver_v1";
  function patchSeenVer() {
    try {
      const raw = localStorage.getItem(PATCH_LAST_SEEN_KEY);
      if (raw == null || raw === "") return 0;
      const n = Number(raw);
      return (isFinite(n) && n > 0) ? Math.floor(n) : 0;
    } catch (e) { return 0; }
  }
  function updatePatchUnreadDot() {
    const d = document.getElementById("patchUnreadDot");
    if (!d) return false;
    const show = patchSeenVer() < PATCH_NOTES_VER;
    d.style.display = show ? "block" : "none";
    return show;
  }
  function markPatchNotesSeen() {
    try { localStorage.setItem(PATCH_LAST_SEEN_KEY, String(PATCH_NOTES_VER)); } catch (e) {}
    const d = document.getElementById("patchUnreadDot");
    if (d) d.style.display = "none";
    return PATCH_NOTES_VER;
  }
  /* v571-patch-unread:end */
  document.getElementById("openPatchBtn")?.addEventListener("click", () => {
    document.getElementById("patchScreen")?.classList.add("open");
    markPatchNotesSeen(); // v571: 패치노트를 열면 미확인 레드닷 즉시 해제
  });
  document.getElementById("closePatchBtn")?.addEventListener("click", () => {
    document.getElementById("patchScreen")?.classList.remove("open");
  });
  try { updatePatchUnreadDot(); } catch (e) {} // v571: 로비 로드 시 레드닷 상태 즉시 반영

  // === v388: 📓 제작일지 (Devlog) — Day 1 → Day 10 chronological, KO/EN ===
  /* v388-devlog:start */
  const DEVLOG_ENTRIES = [
    {
      date: "2026-12-24", day: 1, titleKo: "탄생", titleEn: "Birth",
      bodyKo: "직접 정한 규칙으로 《마법사 서바이버》 첫 제작·배포 (8등급 턴 언데드 · 시작 선택창)",
      bodyEn: "Designed and launched the first version of Wizard Survivor (8-tier turn-undead & starter screen).",
    },
    {
      date: "2026-12-25", day: 2, titleKo: "온라인 게임화", titleEn: "Going Online",
      bodyKo: "Firebase 글로벌 랭킹 · 닉네임+PIN 저장 · 10부위 장비 · 스킬트리 · 한줄평 · 전체채팅 구축. 인벤·디시 첫 홍보 & 외부 유저 유입 시작.",
      bodyEn: "Built global rankings, PIN cloud saves, 10-slot gear, skill tree, feedback board, and global chat. Shared publicly and welcomed our first outside players.",
    },
    {
      date: "2026-12-26", day: 3, titleKo: "꾸미기 & 첫 수익", titleEn: "Skins & First Revenue",
      bodyKo: "외형 스킨 상점(18종) · 홍해의 십자가·거신 강림 · 주간 랭킹 자동 초기화 · 엽서 직소 퍼즐(18단계). 유튜브 쇼츠 업로드 · 카카오페이 100원 후원 첫 3명.",
      bodyEn: "Launched the skin shop (18 skins), Red Sea Cross & Titan skills, weekly ranking resets, and 18-stage postcard jigsaw puzzle. Posted Shorts and received our first 3 candy supporters.",
    },
    {
      date: "2026-12-27", day: 4, titleKo: "월드 확장", titleEn: "World Expansion",
      bodyKo: "일반/랭크 모드 분리 · 랜덤 날씨 5종 · 고양이 임시보호소(20종+용품 10종) & 5단계 방 · 거래소 · 엽서 짝맞추기(츄르) · 한복·고양이 집사 스킨 · 공허의 가호.",
      bodyEn: "Split Normal/Ranked modes and added 5 weather effects, Stray Cat Shelter (20 cats + 10 items, 5 room tiers), Marketplace, Card Flip (Churu), Hanbok & Cat Butler skins, and Blessing of the Void.",
    },
    {
      date: "2026-12-28", day: 5, titleKo: "글로벌 & 전광판", titleEn: "Global & Ticker",
      bodyKo: "피클 초대·크레딧 바 · KO/EN 토글 · 대기실 인원 표시 · 전용 전광판과 골드 외치기(교차 순환) · 2×2 광고 엽서와 첫 공식 입점(굿가이즈·참윤슬갈비). 시작 전 스펙 요약창·결과창 개편 및 해외 웹게임 사이트 등록.",
      bodyEn: "Added Pickle invite & credit bar, KO/EN toggle, lobby counter, global ticker with interleaved gold shouts, and 2×2 sponsor postcards with our first two sponsors (Goodguys & Chamyunseul Galbi). Added pre-run spec summary, improved result screen layout, and submitted to English browser-game sites.",
    },
    {
      date: "2026-12-28", day: 6, titleKo: "제로백측정 출시", titleEn: "Zero-Back Launch",
      bodyKo: "고양이동산에 이어 올림픽 경기장 도트 캣휠 미니게임 《제로백측정》을 하루 만에 완성해서 출시. 7세그먼트 빨간 LED 숫자가 실시간으로 올라가게 다듬고, 고양이 24종 달리기 도트를 새로 뽑아 넣음.",
      bodyEn: "Followed Cat Hill with Zero-Back, an Olympic-stadium pixel cat-wheel minigame, finished and shipped in a day. Polished the red 7-segment LED so the speed rolls up in real time, and drew 24 new running-cat sprites.",
    },
    {
      date: "2026-12-29", day: 7, titleKo: "정식 도메인 오픈", titleEn: "Our Own Domain",
      bodyKo: "5일째~7일째. 대문이랑 메인 로비를 통째로 갈아엎고, 마침내 우리 도메인 wizard-survivor.com도 샀다. 채팅·랭킹·집사 모드 정리, 제로백·음악·효과음·날씨까지 다듬은 며칠. 함께 겨루는 1:1 파이브 다이스 대전과 고양이 주사위까지 열었다. 우편함과 대기방 현황도 다듬어 플레이 흐름을 한결 편하게 정리했다.",
      bodyEn: "Days 5–7. Tore down and rebuilt the title and main lobby, and finally got our own domain, wizard-survivor.com. Polished live chat, rankings, Butler mode, Zero-Back, music, sound, and weather too. Opened 1v1 Five Dice matches and Cat Dice, plus a unified mailbox and live queue view to make playing together smoother.",
    },
    {
      date: "2026-12-30", day: 8, titleKo: "유튜브 첫 콜라보", titleEn: "First YouTube Collab",
      bodyKo: "유튜브 채널과 첫 콜라보를 성사시키고 기간한정 스킨과 새 고양이 집, 주사위·대전 편의를 채워 넣었다. 계속 쌓여 가는 버그도 하나씩 잡으며 조금씩 더 단단해지는 중.",
      bodyEn: "Launched our first creator collab with limited skins, added fantasy & cosmic cat rooms with free switching, smoothed out dice and 1v1 flow, and kept fixing rough edges along the way.",
    },
    {
      date: "2026-12-30", day: 9, titleKo: "성기사와 불지옥", titleEn: "Paladin & Hell Mode",
      bodyKo: "새 캐릭터 성기사 꿀밍과 도전 모드 하드(불지옥)를 밤새 다듬어 정식 오픈했다. 로비 화면도 금테 쇼케이스로 새롭게 단장했다.",
      bodyEn: "Built and launched our new Paladin hero Kkulming and Hard (Hell) challenge mode overnight, along with a refreshed royal lobby showcase.",
    },
    {
      date: "2026-12-30", day: 10, titleKo: "꿀밍 · 도트/엽서 리뉴얼 · 8-14 오픈", titleEn: "Kkulming, Full Art Renewal & Stage 8-14",
      bodyKo: "새 캐릭터 성기사 꿀밍과 하드를 정식 오픈했다. 오늘은 캐릭·스킨 26종 도트랑 엽서 30장 비율을 눈에 밟히는 대로 싹 다시 뽑느라 하루가 다 갔다. 모드 선택도 4단으로 나누고 낚시·독서 자리도 먼저 파뒀다. 버그나 이상한 거 보이면 편하게 말해주면 바로 고친다.",
      bodyEn: "Opened Paladin Kkulming and Hard mode. Spent most of the day redrawing all 26 skin sprites and 30 watercolor postcards to fix proportions. Reorganized the mode picker into 4 groups with Fishing & Reading slots ready. Let me know if anything looks off and I'll fix it right away.",
    },
  ];
  // v525: 📓 제작일지 → '제작일지 만화' · 기존 텍스트 일지(DEVLOG_ENTRIES)는 삭제하지 않고 보존(나중 참고용 · 화면에는 노출하지 않음)
  // v600: 제작일지 만화 멀티 에피소드(1부 + 2부) — 화마다 6장 고정 순서(epN_01 → epN_06) · width:100% 세로 스크롤 웹툰 · pages 에 { src, title } 항목을 추가하면 이어서 표시됨
  //   v601: 기본 열람 화 = 1부(ep1) · 모달 안 1부/2부 탭으로 전환 · 좋아요·댓글·조회수는 화별 경로(/comic_likes · /comic_comments · /comic_views/{epId})
  const DEVLOG_COMIC_EPISODES = [
    {
      id: "ep1", tabKo: "1부", tabEn: "Part 1",
      titleKo: "주방 아재의 첫 게임 제작기 (1부)", titleEn: "Kitchen Guy's First Game (Part 1)",
      pages: [
        { src: "./assets/ws/comics/ep1_01.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (1부) · 1" },
        { src: "./assets/ws/comics/ep1_02.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (1부) · 2" },
        { src: "./assets/ws/comics/ep1_03.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (1부) · 3" },
        { src: "./assets/ws/comics/ep1_04.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (1부) · 4" },
        { src: "./assets/ws/comics/ep1_05.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (1부) · 5" },
        { src: "./assets/ws/comics/ep1_06.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (1부) · 6" },
      ],
    },
    {
      id: "ep2", tabKo: "2부", tabEn: "Part 2",
      titleKo: "주방 아재의 첫 게임 제작기 (2부)", titleEn: "Kitchen Guy's First Game (Part 2)",
      pages: [
        { src: "./assets/ws/comics/ep2_01.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (2부) · 1" },
        { src: "./assets/ws/comics/ep2_02.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (2부) · 2" },
        { src: "./assets/ws/comics/ep2_03.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (2부) · 3" },
        { src: "./assets/ws/comics/ep2_04.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (2부) · 4" },
        { src: "./assets/ws/comics/ep2_05.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (2부) · 5" },
        { src: "./assets/ws/comics/ep2_06.jpg?v=645", title: "주방 아재의 첫 게임 제작기 (2부) · 6" },
      ],
    },
  ];
  const DEVLOG_COMIC_DEFAULT_EP = "ep1"; // v601: 기본 열람 화 = 1부(ep1)
  let _devlogEpisodeId = DEVLOG_COMIC_DEFAULT_EP; // 현재 보고 있는 화 id (switchDevlogEpisode 가 갱신)
  // (하위 호환) 기본 화 참조 — 현재 화는 항상 devlogCurrentEpisode() 로 읽는다
  const DEVLOG_COMIC_EPISODE = DEVLOG_COMIC_EPISODES.find((e) => e && String(e.id) === DEVLOG_COMIC_DEFAULT_EP) || DEVLOG_COMIC_EPISODES[0];
  const DEVLOG_COMICS = DEVLOG_COMIC_EPISODE.pages;
  const DEVLOG_DOW_KO = ["일", "월", "화", "수", "목", "금", "토"];
  const DEVLOG_DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const DEVLOG_ACCENTS = [
    { border: "rgba(250,204,21,0.72)", bg: "rgba(28,20,10,0.95)", title: "#fef08a" },
    { border: "rgba(56,189,248,0.6)", bg: "rgba(10,24,38,0.95)", title: "#7dd3fc" },
    { border: "rgba(244,114,182,0.55)", bg: "rgba(30,14,28,0.95)", title: "#f9a8d4" },
    { border: "rgba(52,211,153,0.6)", bg: "rgba(10,26,24,0.95)", title: "#6ee7b7" },
    { border: "rgba(226,185,111,0.7)", bg: "rgba(24,20,12,0.95)", title: "#fde68a" },
  ];
  // === v526: 📓 제작일지 만화 에피소드별 ❤️ 좋아요 + 최대 10자 한줄 댓글 · v601: 👁 화별 조회수 ===
  //   좋아요: /comic_likes/{epId}.json · 댓글: /comic_comments/{epId}.json · 조회수: /comic_views/{epId}.json (epId = 화 id "ep1" | "ep2" · v600: 화별 전환 · 기존 ep1 경로/데이터 그대로)
  const FB_COMIC_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app";
  const COMIC_MAX_LEN = 10;
  const COMIC_COOLDOWN_MS = 10000;
  const COMIC_COMMENT_SHOW_MAX = 50;
  const COMIC_LIKED_KEY_PREFIX = "ws_comic_liked_";
  const COMIC_LAST_TS_KEY_PREFIX = "ws_comic_last_ts_";
  let _comicLikesCount = 0;
  let _comicComments = [];
  let _comicLikeBusy = false;
  let _comicPostBusy = false;
  let _comicLoadSeq = 0;
  let _comicStateEp = "";
  let _comicViewsCount = 0; // v601: 현재 화 조회수 표시값
  let _comicViewCountedEp = ""; // v601: 이미 +1 한 화 id (재렌더·언어 전환 중복 집계 방지 · fresh openDevlog/화 전환에서 리셋)
  const _comicLastPostAt = {};
  function devlogEpisodeList() {
    return Array.isArray(DEVLOG_COMIC_EPISODES) ? DEVLOG_COMIC_EPISODES.filter((e) => e && e.id) : [];
  }
  function devlogEpisodeById(epId) {
    const list = devlogEpisodeList();
    const want = String(epId == null ? "" : epId).trim();
    for (let i = 0; i < list.length; i++) { if (String(list[i].id) === want) return list[i]; }
    for (let i = 0; i < list.length; i++) { if (String(list[i].id) === DEVLOG_COMIC_DEFAULT_EP) return list[i]; }
    return list.length ? list[list.length - 1] : { id: "ep1", tabKo: "1부", tabEn: "Part 1", titleKo: "", titleEn: "", pages: [] };
  }
  function devlogCurrentEpisode() { return devlogEpisodeById(_devlogEpisodeId); } // v600: 현재 화(v601 기본 ep1)
  function devlogEpisodeId() {
    const id = String((devlogCurrentEpisode() || {}).id || "").trim();
    return id || "ep1";
  }
  // v600: 1부/2부 탭 전환 — 현재 화 id · 만화/제목 · 스크롤 맨 위 · 화별 좋아요/댓글(Firebase 경로 /comic_likes/{epId} · /comic_comments/{epId})
  // v601: 실제 화 전환이 있을 때만 새 화 조회수 +1 (재렌더·언어 전환에서는 집계하지 않음)
  function switchDevlogEpisode(epId) {
    const ep = devlogEpisodeById(epId);
    const id = String((ep && ep.id) || "").trim();
    if (!id) return devlogEpisodeId();
    if (id === devlogEpisodeId()) return id;
    _devlogEpisodeId = id;
    ensureComicStateForEpisode(id); // 화별 상태 초기화(좋아요 수·댓글 목록·조회수) — ep1 기존 데이터/로컬키는 그대로
    _comicViewCountedEp = "";       // v601: 화 전환 → 새 화 조회수 +1 허용
    _comicLoadSeq++;                // 이전 화의 늦은 응답은 무시됨
    renderDevlog();
    const inp = document.getElementById("comicCommentInput");
    if (inp) inp.value = "";        // 다른 화의 댓글 초안은 남기지 않음
    updateComicCommentCount();
    const list = document.getElementById("devlogList");
    if (list) list.scrollTop = 0;   // 만화 맨 위로
    const scr = document.getElementById("devlogScreen");
    if (scr) scr.scrollTop = 0;
    try { loadComicActivity(id); } catch (e) {}
    try { countComicView(id); } catch (e) {}
    return id;
  }
  function ensureComicStateForEpisode(epId) {
    const id = String(epId || devlogEpisodeId());
    if (_comicStateEp === id) return;
    _comicStateEp = id;
    _comicLikesCount = 0;
    _comicComments = [];
    _comicViewsCount = 0; // v601: 화별 조회수 표시값 초기화
  }
  function comicLikesUrl(epId) { return `${FB_COMIC_BASE}/comic_likes/${encodeURIComponent(epId || devlogEpisodeId())}.json`; }
  function comicCommentsUrl(epId) { return `${FB_COMIC_BASE}/comic_comments/${encodeURIComponent(epId || devlogEpisodeId())}.json`; }
  function comicViewsUrl(epId) { return `${FB_COMIC_BASE}/comic_views/${encodeURIComponent(epId || devlogEpisodeId())}.json`; }
  function comicCommentLen(raw) { return Array.from(String(raw == null ? "" : raw)).length; }
  function clampComicComment(raw) {
    // 이모지·한글 글자 수 기준 10자 클램프 (앞뒤 공백 제거 후)
    return Array.from(String(raw == null ? "" : raw).trim()).slice(0, COMIC_MAX_LEN).join("");
  }
  function isComicGuestNick(nick) {
    const n = String(nick == null ? "" : nick).trim();
    if (!n) return true;
    if (typeof isGuestOrAnonNick === "function") return !!isGuestOrAnonNick(n);
    const l = n.toLowerCase();
    return l === "익명" || l === "guest" || l === "게스트";
  }
  function comicNick() {
    try {
      const n = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
      return isComicGuestNick(n) ? "" : n;
    } catch (e) { return ""; }
  }
  function isComicLiked(epId) {
    try { return localStorage.getItem(COMIC_LIKED_KEY_PREFIX + (epId || devlogEpisodeId())) === "1"; } catch (e) { return false; }
  }
  function markComicLiked(epId) {
    try { localStorage.setItem(COMIC_LIKED_KEY_PREFIX + (epId || devlogEpisodeId()), "1"); } catch (e) {}
  }
  function getComicLastPostAt(epId) {
    const id = String(epId || devlogEpisodeId());
    let at = Number(_comicLastPostAt[id]) || 0;
    try {
      const saved = Number(localStorage.getItem(COMIC_LAST_TS_KEY_PREFIX + id)) || 0;
      if (saved > at) at = saved;
    } catch (e) {}
    return at;
  }
  function setComicLastPostAt(epId, ts) {
    const id = String(epId || devlogEpisodeId());
    _comicLastPostAt[id] = Number(ts) || 0;
    try { localStorage.setItem(COMIC_LAST_TS_KEY_PREFIX + id, String(_comicLastPostAt[id])); } catch (e) {}
  }
  function validateComicComment(raw, nick, nowMs, lastAt) {
    if (isComicGuestNick(nick)) return { ok: false, reason: "login", text: "" };
    const text = clampComicComment(raw);
    if (!text) return { ok: false, reason: "empty", text: "" };
    const now = Number(nowMs) || 0;
    const last = Number(lastAt) || 0;
    const elapsed = now - last;
    if (last > 0 && elapsed >= 0 && elapsed < COMIC_COOLDOWN_MS) {
      return { ok: false, reason: "cooldown", waitSec: Math.max(1, Math.ceil((COMIC_COOLDOWN_MS - elapsed) / 1000)), text };
    }
    return { ok: true, reason: "", text };
  }
  function fmtComicTime(ts) {
    const n = Number(ts) || 0;
    if (!n) return "";
    const d = new Date(n);
    if (isNaN(d.getTime())) return "";
    return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  function buildComicCommentRowHtml(c) {
    const it = c || {};
    const nick = String(it.nick == null ? "" : it.nick);
    const text = String(it.text == null ? "" : it.text);
    const time = fmtComicTime(it.ts);
    return `<div class="devlog-comic-comment" style="display:flex;align-items:baseline;gap:6px;padding:5px 8px;border-radius:8px;background:rgba(30,41,59,0.78);border:1px solid #334155;font-size:11px;line-height:1.35;">`
      + `<b style="color:#7dd3fc;flex:none;max-width:40%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(nick)}</b>`
      + `<span style="color:#f1f5f9;font-weight:700;flex:1;min-width:0;word-break:break-word;">${escHtml(text)}</span>`
      + `<span style="color:#64748b;font-size:9.5px;flex:none;white-space:nowrap;">${escHtml(time)}</span>`
      + `</div>`;
  }
  function buildComicCommentListHtml(lang) {
    const lg = _devlogLang(lang);
    const rows = (Array.isArray(_comicComments) ? _comicComments : [])
      .slice()
      .sort((a, b) => (Number(b && b.ts) || 0) - (Number(a && a.ts) || 0))
      .slice(0, COMIC_COMMENT_SHOW_MAX);
    if (!rows.length) {
      return `<div class="devlog-comic-comment-empty" style="padding:10px 6px;text-align:center;font-size:11px;font-weight:700;color:#64748b;">${escHtml(lg === "en" ? "Be the first to comment!" : "첫 댓글을 남겨 보세요!")}</div>`;
    }
    return rows.map(c => buildComicCommentRowHtml(c)).join("");
  }
  function comicLikeBtnStyleObj(liked) {
    return liked
      ? { border: "1.5px solid #f87171", background: "rgba(127,29,29,0.88)", color: "#fecaca", boxShadow: "0 0 10px rgba(248,113,113,0.35)" }
      : { border: "1.5px solid #475569", background: "#1e293b", color: "#cbd5e1", boxShadow: "none" };
  }
  function buildComicLikeBtnStyle(liked) {
    const s = comicLikeBtnStyleObj(liked);
    return `border:${s.border};background:${s.background};color:${s.color};box-shadow:${s.boxShadow};`;
  }
  function buildDevlogComicSocialHtml(lang) {
    const lg = _devlogLang(lang);
    const epId = devlogEpisodeId();
    const liked = isComicLiked(epId);
    const count = Math.max(0, Math.floor(Number(_comicLikesCount) || 0));
    const canPost = !isComicGuestNick(comicNick());
    const ph = canPost
      ? (lg === "en" ? "Max 10 chars" : "최대 10자 댓글 (예: 2부빨리요)")
      : (lg === "en" ? "Log in to comment!" : "로그인(닉네임) 후 작성할 수 있어요!");
    const likeStyle = buildComicLikeBtnStyle(liked);
    const views = Math.max(0, Math.floor(Number(_comicViewsCount) || 0));
    return `<div class="devlog-comic-social" id="devlogComicSocial" style="margin-top:10px;padding:10px;border-radius:10px;border:1px solid #334155;background:rgba(15,23,42,0.92);display:flex;flex-direction:column;gap:8px;box-sizing:border-box;width:100%;">`
      + `<div class="devlog-comic-likerow" style="display:flex;align-items:center;gap:8px;width:100%;">`
      + `<button id="comicLikeBtn" type="button" aria-pressed="${liked ? "true" : "false"}" style="font:inherit;flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:6px;padding:9px 10px;border-radius:9px;font-size:13px;font-weight:900;cursor:pointer;${likeStyle}">`
      + `<span style="font-size:14px;line-height:1;">❤️</span><span>${escHtml(lg === "en" ? "Like" : "좋아요")}</span><span id="comicLikeCount" style="font-variant-numeric:tabular-nums;">${count}</span></button>`
      + `<span id="comicViewCount" class="devlog-comic-views" aria-label="${escHtml(lg === "en" ? "Views" : "조회수")}" style="flex:none;font-size:11px;font-weight:700;color:#94a3b8;font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1;">👁 ${views}</span>`
      + `</div>`
      + `<div style="display:flex;align-items:center;gap:5px;">`
      + `<input id="comicCommentInput" type="text" maxlength="${COMIC_MAX_LEN}" autocomplete="off" placeholder="${escHtml(ph)}" style="flex:1;min-width:0;padding:8px 9px;border-radius:8px;border:1.5px solid #475569;background:#0f172a;color:#f8fafc;font-size:12px;font-weight:700;" />`
      + `<span id="comicCommentCount" style="flex:none;min-width:30px;text-align:right;font-size:10px;font-weight:700;color:#64748b;font-variant-numeric:tabular-nums;">0/${COMIC_MAX_LEN}</span>`
      + `<button id="comicCommentSubmit" type="button" style="font:inherit;flex:none;padding:8px 10px;border-radius:8px;border:1.5px solid #38bdf8;background:#0369a1;color:#fff;font-size:12px;font-weight:900;cursor:pointer;white-space:nowrap;">${escHtml(lg === "en" ? "Post" : "등록")}</button>`
      + `</div>`
      + `<div id="comicCommentList" style="display:flex;flex-direction:column;gap:4px;max-height:154px;overflow-y:auto;">${buildComicCommentListHtml(lg)}</div>`
      + `</div>`;
  }
  function updateComicCommentCount() {
    const inp = document.getElementById("comicCommentInput");
    const el = document.getElementById("comicCommentCount");
    if (inp) {
      const raw = String(inp.value || "");
      const clamped = Array.from(raw).slice(0, COMIC_MAX_LEN).join("");
      if (clamped !== raw) inp.value = clamped;
    }
    if (!el) return;
    const len = comicCommentLen(inp ? inp.value : "");
    el.textContent = `${len}/${COMIC_MAX_LEN}`;
  }
  function renderComicLikeButton() {
    const btn = document.getElementById("comicLikeBtn");
    const cnt = document.getElementById("comicLikeCount");
    const liked = isComicLiked(devlogEpisodeId());
    if (cnt) cnt.textContent = String(Math.max(0, Math.floor(Number(_comicLikesCount) || 0)));
    if (btn) {
      if (btn.setAttribute) btn.setAttribute("aria-pressed", liked ? "true" : "false");
      if (btn.style) Object.assign(btn.style, comicLikeBtnStyleObj(liked));
    }
  }
  function renderComicViewCount() { // v601: 👁 N 최소 표시
    const el = document.getElementById("comicViewCount");
    if (!el) return;
    el.textContent = `👁 ${Math.max(0, Math.floor(Number(_comicViewsCount) || 0))}`;
  }
  function renderComicCommentList() {
    const el = document.getElementById("comicCommentList");
    if (el) el.innerHTML = buildComicCommentListHtml(_devlogLang());
  }
  function bindDevlogComicEvents() {
    const likeBtn = document.getElementById("comicLikeBtn");
    if (likeBtn) likeBtn.onclick = () => { sendComicLike(); };
    const inp = document.getElementById("comicCommentInput");
    if (inp) {
      inp.oninput = () => { updateComicCommentCount(); };
      inp.onkeydown = (e) => {
        if (e && e.key === "Enter" && !e.isComposing) { e.preventDefault(); submitComicComment(); }
      };
    }
    const subBtn = document.getElementById("comicCommentSubmit");
    if (subBtn) subBtn.onclick = () => { submitComicComment(); };
    const tabs = (typeof document.querySelectorAll === "function") ? document.querySelectorAll("#devlogComicTabs [data-devlog-ep]") : [];
    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      const epId = (tab && tab.getAttribute) ? tab.getAttribute("data-devlog-ep") : "";
      if (tab && epId) tab.onclick = () => { switchDevlogEpisode(epId); };
    }
    updateComicCommentCount();
  }
  async function bumpComicLikeCount(epId) {
    const url = comicLikesUrl(epId);
    for (let attempt = 0; attempt < 4; attempt++) {
      const g = await fetch(url, { headers: { "X-Firebase-ETag": "true" }, cache: "no-store" });
      if (!g || !g.ok) return null;
      const etag = g.headers && g.headers.get ? g.headers.get("ETag") : null;
      let cur = null;
      try { cur = await g.json(); } catch (e) {}
      const nextN = Math.max(0, Math.floor(Number(cur) || 0)) + 1;
      if (etag) {
        const p = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json", "If-Match": etag }, body: JSON.stringify(nextN) });
        if (p && (p.ok || p.status === 200)) return nextN;
        if (p && p.status === 412) continue; // 동시에 다른 사람이 누름 → 최신 카운트로 재시도
        return null;
      }
      // ETag 헤더가 없는 환경: RTDB 원자적 increment
      const inc = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ".sv": { increment: 1 } }) });
      if (!inc || !inc.ok) return null;
      const after = await fetch(url, { cache: "no-store" });
      let v = nextN;
      try { if (after && after.ok) v = await after.json(); } catch (e) {}
      return Math.max(0, Math.floor(Number(v) || nextN));
    }
    return null;
  }
  // v601: 화별 조회수 +1 — bumpComicLikeCount 와 동일한 안전 패턴 (X-Firebase-ETag GET → If-Match PUT · 412 재시도 · ETag 없으면 .sv.increment)
  async function bumpComicViewCount(epId) {
    const url = comicViewsUrl(epId);
    for (let attempt = 0; attempt < 4; attempt++) {
      const g = await fetch(url, { headers: { "X-Firebase-ETag": "true" }, cache: "no-store" });
      if (!g || !g.ok) return null;
      const etag = g.headers && g.headers.get ? g.headers.get("ETag") : null;
      let cur = null;
      try { cur = await g.json(); } catch (e) {}
      const nextN = Math.max(0, Math.floor(Number(cur) || 0)) + 1;
      if (etag) {
        const p = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json", "If-Match": etag }, body: JSON.stringify(nextN) });
        if (p && (p.ok || p.status === 200)) return nextN;
        if (p && p.status === 412) continue; // 동시에 다른 사람이 열람 → 최신 카운트로 재시도
        return null;
      }
      // ETag 헤더가 없는 환경: RTDB 원자적 increment
      const inc = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ".sv": { increment: 1 } }) });
      if (!inc || !inc.ok) return null;
      const after = await fetch(url, { cache: "no-store" });
      let v = nextN;
      try { if (after && after.ok) v = await after.json(); } catch (e) {}
      return Math.max(0, Math.floor(Number(v) || nextN));
    }
    return null;
  }
  // v601: 열람 1회당 +1 — 같은 화 재렌더·언어 전환에서는 _comicViewCountedEp 가드로 중복 집계 없음
  async function countComicView(epId) {
    const id = String(epId || devlogEpisodeId());
    if (_comicViewCountedEp === id) return false;
    _comicViewCountedEp = id; // 요청 전에 선점 — 응답 전 재진입/중복 호출도 1회만
    try {
      const nextN = await bumpComicViewCount(id);
      if (nextN == null) return false; // 실패 시에도 플래그 유지(재시도로 인한 이중 집계 방지)
      if (devlogEpisodeId() === id && _comicStateEp === id) {
        _comicViewsCount = nextN;
        renderComicViewCount();
      }
      return true;
    } catch (e) { return false; }
  }
  async function sendComicLike() {
    if (_comicLikeBusy) return false;
    const epId = devlogEpisodeId();
    if (isComicLiked(epId)) {
      showToast(T("이미 좋아요를 눌렀어요!", "You already liked this!"));
      return false;
    }
    _comicLikeBusy = true;
    try {
      const nextN = await bumpComicLikeCount(epId);
      if (nextN == null) {
        showToast(T("좋아요 처리에 실패했어요. 다시 시도해 주세요.", "Could not save your like. Please try again."));
        return false;
      }
      markComicLiked(epId);
      _comicLikesCount = nextN;
      renderComicLikeButton();
      try { popLikeHeart(document.getElementById("comicLikeBtn")); } catch (e) {}
      try { if (typeof sfx !== "undefined" && sfx && sfx.taliOk) sfx.taliOk(); } catch (e) {}
      try { if (typeof triggerJuice === "function") triggerJuice("success", document.getElementById("comicLikeBtn")); } catch (e) {}
      showToast(T(`❤️ 좋아요! (${nextN})`, `❤️ Liked! (${nextN})`));
      return true;
    } catch (e) {
      showToast(T("좋아요 처리에 실패했어요. 다시 시도해 주세요.", "Could not save your like. Please try again."));
      return false;
    } finally { _comicLikeBusy = false; }
  }
  async function submitComicComment() {
    if (_comicPostBusy) return false;
    const epId = devlogEpisodeId();
    const inp = document.getElementById("comicCommentInput");
    const raw = inp ? String(inp.value || "") : "";
    const nick = comicNick();
    const now = Date.now();
    const res = validateComicComment(raw, nick, now, getComicLastPostAt(epId));
    if (!res.ok) {
      if (res.reason === "login") showToast(T("로그인(닉네임) 후 작성할 수 있어요!", "Log in to comment!"));
      else if (res.reason === "empty") showToast(T("댓글을 입력해 주세요!", "Please enter a comment!"));
      else if (res.reason === "cooldown") showToast(T(`${res.waitSec}초 후 다시 달아 주세요!`, `Please wait ${res.waitSec}s before posting again!`));
      return false;
    }
    _comicPostBusy = true;
    try {
      const payload = { nick, text: res.text, ts: now };
      const r = await fetch(comicCommentsUrl(epId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!r || !r.ok) throw new Error("comment " + (r ? r.status : 0));
      setComicLastPostAt(epId, now);
      // 낙관적 반영 — 최신 댓글이 맨 위
      _comicComments = [payload].concat(Array.isArray(_comicComments) ? _comicComments : []).slice(0, COMIC_COMMENT_SHOW_MAX);
      if (inp) inp.value = "";
      updateComicCommentCount();
      renderComicCommentList();
      showToast(T("한줄 댓글을 남겼어요!", "Comment posted!"));
      return true;
    } catch (e) {
      showToast(T("댓글 등록에 실패했어요. 다시 시도해 주세요.", "Could not post your comment. Please try again."));
      return false;
    } finally { _comicPostBusy = false; }
  }
  async function loadComicActivity(epId) {
    const id = String(epId || devlogEpisodeId());
    ensureComicStateForEpisode(id);
    const seq = ++_comicLoadSeq;
    try {
      const [likesRes, commentsRes] = await Promise.all([
        fetch(comicLikesUrl(id), { cache: "no-store" }).catch(() => null),
        fetch(comicCommentsUrl(id), { cache: "no-store" }).catch(() => null),
      ]);
      if (seq !== _comicLoadSeq) return false;
      if (likesRes && likesRes.ok) {
        try {
          const v = await likesRes.json();
          if (seq !== _comicLoadSeq) return false;
          _comicLikesCount = Math.max(0, Math.floor(Number(v) || 0));
        } catch (e) {}
      }
      if (commentsRes && commentsRes.ok) {
        try {
          const d = await commentsRes.json();
          if (seq !== _comicLoadSeq) return false;
          const rows = [];
          if (d && typeof d === "object") {
            for (const [cid, r] of Object.entries(d)) {
              if (!r || typeof r !== "object") continue;
              const text = String(r.text == null ? "" : r.text);
              if (!text) continue;
              rows.push({ id: cid, nick: String(r.nick == null ? "" : r.nick), text, ts: Number(r.ts) || 0 });
            }
          }
          rows.sort((a, b) => (b.ts - a.ts));
          _comicComments = rows.slice(0, COMIC_COMMENT_SHOW_MAX);
        } catch (e) {}
      }
      if (seq !== _comicLoadSeq) return false;
      renderComicLikeButton();
      renderComicCommentList();
      return true;
    } catch (e) { return false; }
  }
  function _devlogLang(lang) {
    if (lang === "en" || lang === "ko") return lang;
    try { return (typeof LANG !== "undefined" && LANG === "en") ? "en" : "ko"; } catch (e) { return "ko"; }
  }
  function _devlogEsc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }
  function _devlogSetTxt(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
  function devlogDow(dateStr, lang) {
    const p = String(dateStr || "").split("-").map(Number);
    const d = new Date(Date.UTC(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1));
    const i = d.getUTCDay();
    return (_devlogLang(lang) === "en" ? DEVLOG_DOW_EN : DEVLOG_DOW_KO)[i] || "";
  }
  function devlogHeader(entry, lang) {
    const lg = _devlogLang(lang);
    const e = entry || {};
    const dow = devlogDow(e.date, lg);
    const title = lg === "en" ? e.titleEn : e.titleKo;
    return `${e.date} (${dow}) · Day ${e.day} — ${title}`;
  }
  function buildDevlogHtml(lang) {
    const lg = _devlogLang(lang);
    const order = DEVLOG_ENTRIES.slice().sort((a, b) => (a.day - b.day)); // chronological: Day 1 at top -> Day 6 at bottom
    return order.map((e, i) => {
      const acc = DEVLOG_ACCENTS[i % DEVLOG_ACCENTS.length];
      const body = lg === "en" ? e.bodyEn : e.bodyKo;
      return `<div class="devlog-entry" data-day="${e.day}" style="padding:8px 10px;border-radius:9px;border:1px solid ${acc.border};background:${acc.bg};">`
        + `<div style="display:flex;justify-content:space-between;gap:6px;font-weight:900;color:${acc.title};margin-bottom:4px;"><span>${_devlogEsc(devlogHeader(e, lg))}</span></div>`
        + `<div style="color:#e2e8f0;line-height:1.45;">${_devlogEsc(body)}</div>`
        + `</div>`;
    }).join("");
  }
  // v600: 화 전환 탭(1부/2부 · EN Part 1/Part 2) — 만화 페이지 바로 위, 현재 화는 금색 강조
  function buildDevlogComicTabsHtml(lang, curEpId) {
    const lg = _devlogLang(lang);
    const eps = devlogEpisodeList();
    if (eps.length <= 1) return "";
    const cur = String(curEpId == null ? "" : curEpId) || devlogEpisodeId();
    const btns = eps.map((ep) => {
      const id = String(ep.id || "");
      const on = id === cur;
      const label = (lg === "en") ? (ep.tabEn || ep.tabKo || id) : (ep.tabKo || ep.tabEn || id);
      const st = on
        ? "border:1.5px solid #facc15;background:rgba(250,204,21,0.16);color:#fde68a;box-shadow:0 0 8px rgba(250,204,21,0.22);"
        : "border:1.5px solid #334155;background:#1e293b;color:#94a3b8;box-shadow:none;";
      return `<button type="button" class="devlog-comic-tab${on ? " is-active" : ""}" data-devlog-ep="${_devlogEsc(id)}" role="tab" aria-selected="${on ? "true" : "false"}" style="flex:1;min-width:0;padding:8px 6px;border-radius:8px;font:inherit;font-size:12px;font-weight:900;line-height:1.2;cursor:pointer;white-space:nowrap;${st}">${_devlogEsc(label)}</button>`;
    }).join("");
    return `<div class="devlog-comic-tabs" id="devlogComicTabs" role="tablist" aria-label="${_devlogEsc(lg === "en" ? "Comic episodes" : "만화 회차 선택")}" style="display:flex;align-items:center;gap:6px;width:100%;box-sizing:border-box;padding:0 0 8px;">${btns}</div>`;
  }
  function buildDevlogComicsHtml(lang) {
    const lg = _devlogLang(lang);
    const ep = devlogCurrentEpisode();
    const comics = Array.isArray(ep.pages) ? ep.pages : [];
    if (!comics.length) {
      return `<div class="devlog-comic-empty" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:26px 10px;text-align:center;">`
        + `<div style="font-size:18px;line-height:1.2;">📓</div>`
        + `<div style="font-size:13px;font-weight:900;color:#fde68a;line-height:1.45;">${_devlogEsc(lg === "en" ? "Devlog comics coming soon!" : "제작일지 만화를 준비 중이에요!")}</div>`
        + `<div style="font-size:11px;font-weight:700;color:#94a3b8;">${_devlogEsc(lg === "en" ? "Stay tuned for comic updates" : "곧 만화로 돌아올게요")}</div>`
        + `</div>`;
    }
    const epTitle = (lg === "en") ? ep.titleEn : ep.titleKo;
    const pages = comics.map((c) => {
      const it = (c && typeof c === "object") ? c : {};
      const src = (typeof it.src === "string") ? it.src : "";
      const title = (typeof it.title === "string" && it.title) ? it.title : epTitle;
      if (!src) return "";
      return `<img class="devlog-comic-img" src="${_devlogEsc(src)}" alt="${_devlogEsc(title)}" style="width:100%;display:block;border-radius:6px;" />`;
    }).join("");
    const eps = devlogEpisodeList();
    const epIdx = eps.findIndex((e) => String(e.id) === String(ep.id));
    const isLatest = (epIdx < 0) || (epIdx >= eps.length - 1);
    let footTxt;
    if (isLatest) {
      footTxt = (lg === "en") ? "Next part coming soon!" : "다음 편 준비 중!";
    } else {
      const nextEp = eps[epIdx + 1] || {};
      const nextTab = (lg === "en") ? (nextEp.tabEn || nextEp.tabKo || "") : (nextEp.tabKo || nextEp.tabEn || "");
      footTxt = (lg === "en") ? `${nextTab} is out now!` : `최신 편은 ${nextTab}예요!`;
    }
    return `<div class="devlog-comic-episode" data-devlog-cur="${_devlogEsc(ep.id || "")}" style="width:100%;">`
      + `<div class="devlog-comic-title" style="font-size:14px;font-weight:900;color:#fde68a;text-align:center;line-height:1.35;padding:2px 4px 8px;">${_devlogEsc(epTitle)}</div>`
      + buildDevlogComicTabsHtml(lg, ep.id) // v600: 1부/2부 전환 탭 — 만화 페이지 바로 위
      + `<div class="devlog-comic-pages" style="display:flex;flex-direction:column;gap:6px;width:100%;">${pages}</div>`
      + `<div class="devlog-comic-foot" style="font-size:11px;font-weight:900;color:#cbd5e1;text-align:center;padding:8px 4px 2px;">${_devlogEsc(footTxt)}</div>`
      + buildDevlogComicSocialHtml(lg) // v526: 만화 아래 ❤️ 좋아요 + 최대 10자 한줄 댓글 카드(화별)
      + `</div>`;
  }
  function renderDevlog() {
    const lg = _devlogLang();
    ensureComicStateForEpisode(devlogEpisodeId());
    const list = document.getElementById("devlogList");
    const prevInp = document.getElementById("comicCommentInput");
    const prevVal = prevInp ? String(prevInp.value || "") : "";
    if (list) list.innerHTML = buildDevlogComicsHtml(lg); // v525: 텍스트 일지 대신 만화 뷰어(이미지) 렌더링 · v526: 하단 좋아요·댓글 카드 포함
    if (prevVal) { const inp = document.getElementById("comicCommentInput"); if (inp) inp.value = prevVal; }
    bindDevlogComicEvents();
    _devlogSetTxt("devlogTitle", T("📓 제작일지 만화", "📓 Devlog Comic"));
    _devlogSetTxt("devlogSub", T("만화로 보는 개발 이야기", "Game dev story in comics"));
    const btn = document.getElementById("openDevlogBtn");
    if (btn && btn.setAttribute) btn.setAttribute("aria-label", T("제작일지 만화 열기", "Open devlog comic"));
  }
  function openDevlog() {
    const epId = devlogEpisodeId();
    ensureComicStateForEpisode(epId);
    _comicViewCountedEp = ""; // v601: 새로 열 때마다 열린 화 조회수 +1
    renderDevlog();
    const scr = document.getElementById("devlogScreen");
    if (scr && scr.classList) scr.classList.add("open");
    try { loadComicActivity(epId); } catch (e) {}
    try { countComicView(epId); } catch (e) {}
  }
  function closeDevlog() {
    const scr = document.getElementById("devlogScreen");
    if (scr && scr.classList) scr.classList.remove("open");
  }
  function applyDevlogLang() {
    _devlogSetTxt("openDevlogBtn", T("제작일지 만화", "Devlog Comic"));
    renderDevlog();
  }
  document.getElementById("openDevlogBtn")?.addEventListener("click", () => { openDevlog(); });
  document.getElementById("closeDevlogBtn")?.addEventListener("click", () => { closeDevlog(); });
  document.getElementById("devlogScreen")?.addEventListener("click", (e) => { if (e && e.target === document.getElementById("devlogScreen")) closeDevlog(); });
  window.__ws388 = {
    DEVLOG_ENTRIES, DEVLOG_COMICS, DEVLOG_COMIC_EPISODE, DEVLOG_COMIC_EPISODES, DEVLOG_COMIC_DEFAULT_EP, DEVLOG_DOW_KO, DEVLOG_DOW_EN, DEVLOG_ACCENTS,
    devlogDow, devlogHeader, buildDevlogHtml, buildDevlogComicsHtml, buildDevlogComicTabsHtml, renderDevlog, openDevlog, closeDevlog, applyDevlogLang,
    devlogEpisodeList, devlogEpisodeById, devlogCurrentEpisode, switchDevlogEpisode,
  };
  window.__ws526 = {
    FB_COMIC_BASE, COMIC_MAX_LEN, COMIC_COOLDOWN_MS, COMIC_COMMENT_SHOW_MAX, COMIC_LIKED_KEY_PREFIX, COMIC_LAST_TS_KEY_PREFIX,
    devlogEpisodeId, ensureComicStateForEpisode, comicLikesUrl, comicCommentsUrl, comicViewsUrl, comicCommentLen, clampComicComment,
    isComicGuestNick, comicNick, isComicLiked, markComicLiked, getComicLastPostAt, setComicLastPostAt, validateComicComment,
    fmtComicTime, buildComicCommentRowHtml, buildComicCommentListHtml, buildComicLikeBtnStyle, buildDevlogComicSocialHtml,
    updateComicCommentCount, renderComicLikeButton, renderComicViewCount, renderComicCommentList, bindDevlogComicEvents,
    bumpComicLikeCount, bumpComicViewCount, countComicView, sendComicLike, submitComicComment, loadComicActivity,
    buildDevlogComicsHtml, renderDevlog, openDevlog, applyDevlogLang,
  };
  /* v388-devlog:end */
  /* v391-prerun:start */
  // === v391: ⚔️ 게임 시작 전 스펙 요약 모달 (v429: 일반·랭크·자녀 3모드 공용 · 다시 시작은 그대로 통과) ===
  const PRERUN_SLOT_EN = { staff: "Staff", book: "Spellbook", helm: "Helm", armor: "Armor", gloves: "Gloves", boots: "Boots", gaiters: "Gaiters", ring: "Ring", earring: "Earring", necklace: "Necklace" };
  const PRERUN_STAT_EN = { "즉사 성공률": "Insta-Kill", "체인 즉사": "Chain OHKO", "최대 체력": "Max HP", "피해 무시": "Damage Block", "시전 속도": "Cast Speed", "이동 속도": "Move Speed", "회피율": "Evade", "경험치": "EXP Gain", "골드 획득": "Gold Gain", "쿨타임 감소": "Cooldown Reduction" };
  function _prerunEsc(v) {
    return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function preRunEquipModel() {
    const slots = (typeof EQUIP_SLOTS !== "undefined" && Array.isArray(EQUIP_SLOTS)) ? EQUIP_SLOTS : [];
    const rarityMap = {};
    const stats = [];
    let equipped = 0;
    slots.forEach(sl => {
      const tier = (typeof eqTier === "function") ? eqTier(sl.id) : -1;
      if (tier < 0) return;
      equipped++;
      const t = Math.max(0, Math.min(7, Math.floor(tier)));
      rarityMap[t] = (rarityMap[t] || 0) + 1;
      const val = (typeof eqVal === "function") ? eqVal(sl.id) : 0;
      stats.push({
        slotId: sl.id,
        slotName: LANG === "en" ? (PRERUN_SLOT_EN[sl.id] || sl.id) : sl.name,
        statLabel: LANG === "en" ? (PRERUN_STAT_EN[sl.statLabel] || sl.statLabel) : sl.statLabel,
        value: val,
        unit: sl.unit || "",
        tier: t,
        color: (typeof TU_TIERS !== "undefined" && TU_TIERS[t] && TU_TIERS[t].color) || "#f8fafc",
      });
    });
    const rarity = Object.keys(rarityMap).map(Number).sort((a, b) => b - a).map(t => ({
      tier: t,
      name: (typeof tuTierDisp === "function") ? tuTierDisp(t) : String(t),
      color: (typeof TU_TIERS !== "undefined" && TU_TIERS[t] && TU_TIERS[t].color) || "#f8fafc",
      count: rarityMap[t],
    }));
    return { equipped, totalSlots: slots.length || 10, rarity, stats };
  }
  const PRERUN_TREE_DEFS = [
    { id: "tu_acc", col: "#c084fc", ko: lv => `즉사 성공률 +${lv * 2}%`, en: lv => `Insta-Kill +${lv * 2}%` },
    { id: "tu_spd", col: "#c084fc", ko: lv => `시전 속도 +${lv * 3}%`, en: lv => `Cast Speed +${lv * 3}%` },
    { id: "tu_chain", col: "#c084fc", ko: lv => `체인 즉사 확률 +${lv}%`, en: lv => `Chain OHKO +${lv}%` },
    { id: "ks_magic", col: "#fde047", ko: () => `★ 대마법사의 반향 · 체인 즉사 확률 +10%`, en: () => `★ Archmage's Echo · Chain OHKO +10%` },
    { id: "sv_hp", col: "#4ade80", ko: lv => `최대 체력 +${lv}`, en: lv => `Max HP +${lv}` },
    { id: "sv_evade", col: "#4ade80", ko: lv => `회피율 +${lv * 2}%`, en: lv => `Evade +${lv * 2}%` },
    { id: "sv_block", col: "#4ade80", ko: lv => `피해 무시 +${lv * 2}%`, en: lv => `Damage Block +${lv * 2}%` },
    { id: "ks_revive", col: "#fde047", ko: () => `★ 불사조의 가호 · 1회 부활`, en: () => `★ Phoenix's Blessing · Revive once` },
    { id: "wl_gold", col: "#facc15", ko: lv => `골드 획득 +${lv * 10}%`, en: lv => `Gold Gain +${lv * 10}%` },
    { id: "wl_exp", col: "#facc15", ko: lv => `경험치 획득 +${lv * 6}%`, en: lv => `EXP Gain +${lv * 6}%` },
    { id: "wl_move", col: "#facc15", ko: lv => `이동 속도 +${lv * 3}%`, en: lv => `Move Speed +${lv * 3}%` },
    { id: "ks_frag", col: "#fde047", ko: () => `★ 황금의 축복 · 시작 조각 +1,000개`, en: () => `★ Golden Blessing · Start Frags +1,000` },
  ];
  function preRunTreeModel() {
    let points = 0, activeNodes = 0;
    try {
      Object.keys(meta.nodes || {}).forEach(k => {
        const v = Math.max(0, Math.floor(Number(meta.nodes[k]) || 0));
        if (v > 0) { points += v; activeNodes++; }
      });
    } catch (e) {}
    const effects = [];
    PRERUN_TREE_DEFS.forEach(def => {
      const lv = (typeof pmLv === "function") ? Math.max(0, Math.floor(Number(pmLv(def.id)) || 0)) : 0;
      if (lv > 0) effects.push({ id: def.id, lv, col: def.col, text: (LANG === "en" ? def.en(lv) : def.ko(lv)) });
    });
    return { points, activeNodes, effects };
  }
  function preRunBlessModel() {
    const fmt1 = v => v.toFixed(1).replace(/\.0$/, "");
    const rows = [
      { key: "destroy", lv: (typeof blessLv === "function") ? blessLv() : 0, col: "#7dd3fc",
        name: LANG === "en" ? "Blessing of Destruction" : "파괴의 가호",
        eff: lv => LANG === "en" ? `Boss damage ×${(1 + lv * 0.1).toFixed(1)}` : `보스 데미지 ${(1 + lv * 0.1).toFixed(1)}배 적용` },
      { key: "judgment", lv: (typeof blessJLv === "function") ? blessJLv() : 0, col: "#c084fc",
        name: LANG === "en" ? "Blessing of Judgment" : "심판의 가호",
        eff: lv => LANG === "en" ? `Insta-Kill +${lv}% · Chain OHKO +${fmt1(lv * 0.5)}%` : `즉사 성공률 +${lv}% · 체인 즉사 +${fmt1(lv * 0.5)}%` },
      { key: "illusion", lv: (typeof blessILv === "function") ? blessILv() : 0, col: "#4ade80",
        name: LANG === "en" ? "Blessing of Illusion" : "환영의 가호",
        eff: lv => LANG === "en" ? `Evade +${lv}% · Damage taken -${lv}% (cap applies)` : `회피 +${lv}% · 피해 감소 -${lv}% (상한 유지)` },
      { key: "void", lv: (typeof blessVLv === "function") ? blessVLv() : 0, col: "#d8b4fe",
        name: LANG === "en" ? "Blessing of the Void" : "공허의 가호",
        eff: lv => LANG === "en" ? `Black hole / vortex size +${fmt1(lv * 1.5)}%` : `블랙홀/볼텍스 크기 +${fmt1(lv * 1.5)}%` },
      { key: "cat", lv: (typeof blessCLv === "function") ? blessCLv() : 0, col: "#f9a8d4",
        name: LANG === "en" ? "Blessing of the Cat" : "고양이의 가호",
        eff: lv => LANG === "en" ? `Stray Cat & Rare Item spawn +${lv * 10}%` : `길고양이·희귀 용품 등장률 +${lv * 10}%` },
      { key: "gold", lv: (typeof blessGLv === "function") ? blessGLv() : 0, col: "#fde047",
        name: LANG === "en" ? "Blessing of Gold" : "황금의 가호",
        eff: lv => LANG === "en" ? `Gold gain +${lv * 5}% (×${(1 + lv * 0.05).toFixed(2)})` : `골드 획득 +${lv * 5}% (${(1 + lv * 0.05).toFixed(2)}배)` },
      { key: "fish", lv: (typeof blessFLv === "function") ? blessFLv() : 0, col: "#67e8f9", // v548: 🎣 낚시꾼의 가호 (낚시 모드 전용)
        name: LANG === "en" ? "Blessing of the Fisher" : "낚시꾼의 가호",
        eff: lv => LANG === "en" ? `Fish drop rate +${lv * 10}% (${(1 + lv * 0.1).toFixed(1)}x) · Success +${(lv * 0.5).toFixed(1)}% (Fishing Mode only)` : `물고기 드랍률 +${lv * 10}% (${(1 + lv * 0.1).toFixed(1)}배) · 성공률 +${(lv * 0.5).toFixed(1)}% (낚시 모드 전용)` }, // v582: 성공률 +0.5%p/Lv 추가
      { key: "lightning", lv: (typeof blessLLv === "function") ? blessLLv() : 0, col: "#38bdf8", // v645: ⚡ 번개의 가호
        name: LANG === "en" ? "Blessing of Lightning" : "번개의 가호",
        eff: lv => LANG === "en" ? `Cast speed +${lv * 2}% (excl. Ranked)` : `시전 속도 +${lv * 2}% (랭크 제외)` },
    ];
    return { rows, totalLv: rows.reduce((a, r) => a + r.lv, 0) };
  }
  function preRunSkinModel() {
    const owned = (typeof uniquePaidSkinCount === "function") ? uniquePaidSkinCount() : 0;
    const total = (typeof totalPaidSkinCount === "function") ? totalPaidSkinCount() : 0;
    const cdrPct = (typeof skinCdr === "function") ? Math.max(0, (1 - skinCdr()) * 100) : owned * 0.1;
    return { owned, total, cdrPct };
  }
  function preRunCatModel() {
    const cats = (typeof uniqueCatCount === "function") ? uniqueCatCount() : 0;
    const items = (typeof uniqueCatItemCount === "function") ? uniqueCatItemCount() : 0;
    const roomLv = (typeof getShelterLv === "function") ? getShelterLv() : 1;
    const roomName = (typeof shelterRoomName === "function") ? shelterRoomName(roomLv) : "";
    const regen = (typeof catRegenBonus === "function") ? catRegenBonus() : (cats * 0.005 + items * 0.01); // v430: 실제 고양이 컬렉션 효과(초당 체력 회복)
    return { cats, catTotal: 24, items, itemTotal: 10, roomLv, roomName, regen };
  }
  // v530: 🐠 수족관 컬렉션 스펙 모델 — 피해반사 확률(상수 · 랭크 0%) · 표시는 소수점 1자리(0.0%~3.4%)
  function preRunAqModel() {
    const fish = (typeof uniqueFishCount === "function") ? uniqueFishCount() : 0;
    const items = (typeof uniqueAqItemCount === "function") ? uniqueAqItemCount() : 0;
    const lv = (typeof getAquariumLv === "function") ? getAquariumLv() : 1;
    const roomName = (typeof aqRoomDispName === "function") ? aqRoomDispName(lv) : "";
    const pct = (typeof aqReflectPct === "function") ? aqReflectPct() : (fish * 0.1 + items * 0.1).toFixed(1);
    return { fish, fishTotal: 24, items, itemTotal: 10, lv, roomName, pct };
  }
  function preRunSpecModel() {
    return { equip: preRunEquipModel(), tree: preRunTreeModel(), bless: preRunBlessModel(), skin: preRunSkinModel(), cat: preRunCatModel(), aq: preRunAqModel() };
  }
  function _prerunSec(iconTitle, right, bodyHtml, border) {
    return `<div class="prs-sec" style="padding:8px 10px;border-radius:9px;border:1px solid ${border};background:rgba(19,27,44,0.92);text-align:left;">` +
      `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px;">` +
        `<span style="font-size:12px;font-weight:900;color:#fde68a;">${iconTitle}</span>` +
        `<span style="font-size:10px;font-weight:900;color:#cbd5e1;white-space:nowrap;">${right}</span>` +
      `</div>` +
      `<div style="display:flex;flex-direction:column;gap:3px;">${bodyHtml}</div>` +
    `</div>`;
  }
  function buildPreRunSpecHtml(m) {
    const dim = "#94a3b8";
    // 1) 장비
    const eq = m.equip;
    let eqBody = "";
    if (eq.equipped <= 0) {
      eqBody += `<div style="font-size:10.5px;color:${dim};font-weight:800;">${T("착용 중인 장비 없음", "No gear equipped")}</div>`;
    } else {
      eqBody += `<div style="display:flex;flex-wrap:wrap;gap:4px;">` + eq.rarity.map(r => `<span class="prs-chip" style="border-color:${r.color};color:${r.color};">${_prerunEsc(r.name)} ${r.count}</span>`).join("") + `</div>`;
      eq.stats.forEach(st => {
        const vTxt = `${st.value > 0 ? "+" : ""}${st.value}${st.unit}`;
        eqBody += `<div style="display:flex;justify-content:space-between;gap:6px;font-size:10.5px;line-height:1.45;color:#e2e8f0;"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><span style="color:${st.color};font-weight:900;">${_prerunEsc(st.slotName)}</span> · ${_prerunEsc(st.statLabel)}</span><b style="color:#7dd3fc;white-space:nowrap;">${vTxt}</b></div>`;
      });
    }
    const eqSec = _prerunSec(T("🎒 장비", "🎒 Equipment"), `${eq.equipped}/${eq.totalSlots}`, eqBody, "rgba(226,185,111,0.5)");

    // 2) 스킬트리
    const tr = m.tree;
    const trBody = tr.effects.length
      ? tr.effects.map(e => `<div style="font-size:10.5px;line-height:1.45;font-weight:800;color:${e.col};">${_prerunEsc(e.text)}</div>`).join("")
      : `<div style="font-size:10.5px;color:${dim};font-weight:800;">${T("적용 중인 스킬트리 효과 없음", "No skill tree effects active")}</div>`;
    const trSec = _prerunSec(T("🌳 스킬트리", "🌳 Skill Tree"), `${T("포인트", "Points")} ${tr.points} · ${T("효과", "Effects")} ${tr.effects.length}`, trBody, "rgba(192,132,252,0.55)");

    // 3) 가호 8종 (v548: 낚시꾼의 가호 추가 · v645: ⚡ 번개의 가호 추가)
    const bl = m.bless;
    const blBody = bl.rows.map(r => {
      const lvTxt = `+${r.lv}${r.lv >= 10 ? " MAX" : ""}`;
      const off = r.lv <= 0;
      return `<div style="font-size:10.5px;line-height:1.45;">` +
        `<span style="color:${off ? dim : r.col};font-weight:900;white-space:nowrap;">${_prerunEsc(r.name)} <span style="color:${off ? dim : "#fde047"};">${lvTxt}</span></span>` +
        ` <span style="color:${off ? dim : "#e2e8f0"};font-weight:700;">${_prerunEsc(r.eff(r.lv))}</span></div>`;
    }).join("");
    const blSec = _prerunSec(T("🔮 가호 8종", "🔮 Blessings"), `${T("합계", "Total")} +${bl.totalLv}`, blBody, "rgba(226,185,111,0.5)"); // v645: ⚡ 번개의 가호 (8종)

    // 4) 스킨 컬렉션
    const sk = m.skin;
    const cdrTxt = `${sk.cdrPct > 0 ? "-" : ""}${sk.cdrPct.toFixed(1)}%`;
    const skBody = `<div style="font-size:10.5px;line-height:1.45;color:#e2e8f0;font-weight:800;">${T("유료 스킨 컬렉션", "Paid skin collection")} <b style="color:#f472b6;">${sk.owned}/${sk.total}</b> · ${T("쿨감", "Cooldown")} <b style="color:#7dd3fc;">${cdrTxt}</b> <span style="color:${dim};font-weight:700;">(${T("랭크 제외", "Except Ranked")})</span></div>`;
    const skSec = _prerunSec(T("👗 스킨 컬렉션", "👗 Skin Collection"), `${sk.owned}/${sk.total}`, skBody, "rgba(244,114,182,0.5)");

    // 5) 고양이 컬렉션
    const ct = m.cat;
    const ctBody = `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">` +
      `<span class="prs-chip" style="border-color:rgba(253,186,116,0.7);color:#fed7aa;">${T("고양이", "Cats")} ${ct.cats}/${ct.catTotal}</span>` +
      `<span class="prs-chip" style="border-color:rgba(253,186,116,0.7);color:#fed7aa;">${T("용품", "Items")} ${ct.items}/${ct.itemTotal}</span>` +
      `<span class="prs-chip" style="border-color:rgba(148,163,184,0.55);color:#e2e8f0;">${T("방", "Room")} Lv.${ct.roomLv}</span>` +
      `<span class="prs-chip" style="border-color:rgba(52,211,153,0.6);color:#a7f3d0;">${T("체력 회복", "HP Regen")} +${Math.max(0, Number(ct.regen) || 0).toFixed(3)}/s</span>` +
      `</div>`;
    const ctSec = _prerunSec(T("🐱 고양이 컬렉션", "🐱 Cat Collection"), `${ct.cats + ct.items}/${ct.catTotal + ct.itemTotal}`, ctBody, "rgba(250,204,21,0.45)");

    // 6) 수족관 컬렉션 (v530: 피해반사 — 물고기·장식 1종당 +0.1% · 34종 풀컬렉 3.4% · 랭크 제외)
    const aq = m.aq;
    const aqPctTxt = `+${aq.pct}%`;
    const aqBody = `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;">` +
      `<span class="prs-chip" style="border-color:rgba(125,211,252,0.7);color:#bae6fd;">${T("물고기", "Fish")} ${aq.fish}/${aq.fishTotal}</span>` +
      `<span class="prs-chip" style="border-color:rgba(125,211,252,0.7);color:#bae6fd;">${T("장식", "Deco")} ${aq.items}/${aq.itemTotal}</span>` +
      `<span class="prs-chip" style="border-color:rgba(148,163,184,0.55);color:#e2e8f0;">${T("수조", "Tank")} Lv.${aq.lv}</span>` +
      `<span class="prs-chip" style="border-color:rgba(56,189,248,0.65);color:#7dd3fc;">${T("피해반사", "Damage Reflect")} ${aqPctTxt}</span>` +
      `</div>`;
    const aqSec = _prerunSec(T("🐠 수족관 컬렉션", "🐠 Aquarium Collection"), `${aq.fish + aq.items}/${aq.fishTotal + aq.itemTotal}`, aqBody, "rgba(56,189,248,0.45)");

    return eqSec + trSec + blSec + skSec + ctSec + aqSec;
  }
  let preRunSpecMode = "normal"; // v429: 시작 전 스펙 안내 모드 — "normal" | "ranked" | "kids"
  // v429: 랭크(공정 모드) 안내 — 메타 보너스(장비·스킬트리·가호·컬렉션)는 일절 표시하지 않고 '미적용'만 간결하게 보여 준다
  function buildRankedPreRunSpecHtml() {
    const dim = "#94a3b8";
    const rows = [
      [T("🎒 장비", "🎒 Equipment"), T("미적용", "Not applied")],
      [T("🌳 스킬트리", "🌳 Skill Tree"), T("미적용", "Not applied")],
      [T("🔮 가호 8종", "🔮 Blessings"), T("미적용", "Not applied")], // v645: ⚡ 번개의 가호 (8종)
      [T("👗 스킨 컬렉션", "👗 Skin Collection"), T("미적용", "Not applied")],
      [T("🐱 고양이 컬렉션", "🐱 Cat Collection"), T("미적용", "Not applied")],
      [T("🐠 수족관 컬렉션", "🐠 Aquarium Collection"), T("미적용", "Not applied")], // v530: 피해반사도 랭크 미적용
    ];
    const body = rows.map(([name, val]) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:10.5px;line-height:1.45;"><span style="color:#e2e8f0;font-weight:900;">${name}</span><span style="color:${dim};font-weight:900;">${val}</span></div>`).join("") +
      `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:10.5px;line-height:1.45;padding-top:3px;border-top:1px solid rgba(251,191,36,0.28);"><span style="color:#fde68a;font-weight:900;">${T("⏩ 게임 속도", "⏩ Game Speed")}</span><span style="color:#fde68a;font-weight:900;">${T("1.5 · 2배속 선택", "1.5× / 2× selectable")}</span></div>` +
      `<div style="margin-top:3px;font-size:10px;line-height:1.45;color:${dim};font-weight:700;">${T("보유 중인 장비·스킬트리·가호·컬렉션은 이번 판에 반영되지 않습니다. 모두 같은 조건에서 겨루는 공정 모드입니다.", "Your gear, skill tree, blessings and collections are not applied to this run. Fair Mode — everyone plays on equal terms.")}</div>`;
    return _prerunSec(T("🏆 공정 모드", "🏆 Fair Mode"), T("적용 보너스 0", "0 bonuses applied"), body, "rgba(251,191,36,0.55)");
  }
  function _preRunSpecMeta(mode) {
    if (mode === "ranked") {
      return {
        title: T("🏆 랭크 게임 시작 전 스펙", "🏆 Ranked Mode · Pre-Run Stats"),
        sub: T("장비·스킬트리·가호·컬렉션 미적용 · 1.5·2배속 선택 (공정 모드)", "Fair Mode · Gear, skill tree, blessings and collections disabled · 1.5×/2× speed"),
        body: buildRankedPreRunSpecHtml(),
      };
    }
    if (mode === "hard") {
      // v519: 🔥 일반 8-14 — 스테이지 8~14 · 장비·스킬트리·가호·컬렉션 적용 · 골드 획득 2배
      return {
        title: T("🔥 하드 시작 전 스펙", "🔥 Hard · Pre-Run Stats"), // v535: 표시 이름 통일
        sub: T("스테이지 8~14 · 현재 장비·스킬트리·가호·컬렉션 적용 · 골드 획득 2배", "Stages 8–14 · Gear, skill tree, blessings and collections apply · 2× gold"),
        body: buildPreRunSpecHtml(preRunSpecModel()),
      };
    }
    if (mode === "kids") {
      return {
        title: T("🐾 집사 모드 시작 전 스펙", "🐾 Butler Mode · Pre-Run Stats"),
        sub: T("현재 장비·스킬트리·가호·컬렉션 적용 · 경험치 2배", "Gear, skill tree, blessings and collections apply · 2× EXP"),
        body: buildPreRunSpecHtml(preRunSpecModel()),
      };
    }
    return {
      title: T("⚔️ 일반 게임 시작 전 스펙", "⚔️ Normal Mode · Pre-Run Stats"),
      sub: T("현재 장비·스킬트리·가호·컬렉션이 이번 판에 적용됩니다", "Your gear, skill tree, blessings and collections apply to this run"),
      body: buildPreRunSpecHtml(preRunSpecModel()),
    };
  }
  function renderPreRunSpec() {
    try {
      const sp = _preRunSpecMeta(preRunSpecMode);
      _setTxt("preRunSpecTitle", sp.title);
      _setTxt("preRunSpecSub", sp.sub);
      _setTxt("preRunStartBtn", T("게임 시작", "Start Game"));
      _setTxt("preRunCancelBtn", T("취소", "Cancel"));
      _setAriaLabel("closePreRunSpecBtn", T("닫기", "Close"));
      const body = document.getElementById("preRunSpecBody");
      if (body) body.innerHTML = sp.body;
    } catch (e) {}
  }
  function openPreRunSpec(mode) {
    // v488: 🔧 하드(불지옥) 점검 중 — 스펙 모달 진입 자체를 차단하고 토스트만
    if (mode === "hard" && HARD_MODE_MAINTENANCE) {
      showToast(T("🔧 하드 모드는 잠시 점검 중입니다.", "🔧 Hard mode is temporarily under maintenance."));
      return;
    }
    preRunSpecMode = (mode === "ranked" || mode === "kids" || mode === "hard") ? mode : "normal"; // v429: 인자 없으면 기존처럼 일반 · v472: hard 추가
    renderPreRunSpec();
    const scr = document.getElementById("preRunSpecModal");
    if (scr && scr.classList) scr.classList.add("open");
  }
  function closePreRunSpec() {
    const scr = document.getElementById("preRunSpecModal");
    if (scr && scr.classList) scr.classList.remove("open");
  }
  function cancelPreRunSpec() {
    const _m = preRunSpecMode;
    closePreRunSpec();
    preRunSpecMode = "normal";
    // v429: 자녀 모드는 startKidsGame에서 runMode="kids"를 미리 세팅하므로, 취소·X·배경 닫기 시 일반 상태로 원복
    if (_m === "kids") { runMode = "normal"; rankedRulesActive = false; selectedChuru = null; selectedBoot = null; }
    if (_m === "hard") { runMode = "normal"; rankedRulesActive = false; selectedBoot = null; }
  }
  function confirmPreRunSpec() {
    const _m = preRunSpecMode;
    closePreRunSpec();
    preRunSpecMode = "normal";
    if (_m === "ranked") {
      // v429: 기존 랭크 시작 핸들러와 100% 동일 (runMode="ranked" → startGame에서 rankedRulesActive=true)
      // v590: 랭크 배속은 1.5× · 2× 선택 가능(1×·3× 차단) — initRunSpeed가 1.5/2 유지, 1×·미설정은 1.5× · 3× 저장값은 2×로 보정
      runMode = "ranked";
      selectedChuru = null;
      if (typeof startGameWithLoading === "function") startGameWithLoading();
      return;
    }
    if (_m === "kids") {
      // v429: 자녀 모드 — startKidsGame에서 세팅한 runMode="kids"·selectedChuru=null 그대로, BGM 언락 후 기존 츄르 선택 모달
      try { if (typeof unlockKidsBgmGesture === "function") unlockKidsBgmGesture(); } catch (e) {}
      if (typeof showChuruSelectModal === "function") showChuruSelectModal();
      return;
    }
    if (_m === "hard") {
      // v488: 🔧 하드(불지옥) 점검 중 — 전원(관리자 포함) 시작 차단 (일반으로 폴백 · 게임 시작 안 함)
      if (HARD_MODE_MAINTENANCE) {
        runMode = "normal";
        rankedRulesActive = false;
        selectedChuru = null;
        selectedBoot = null;
        showToast(T("🔧 하드 모드는 잠시 점검 중입니다.", "🔧 Hard mode is temporarily under maintenance."));
        return;
      }
      // v472: 🔥 하드(불지옥) — 일반과 같은 시작 흐름(신발 선택 → 시작 스킬 → 플레이), 랭킹보드만 hard
      runMode = "hard";
      rankedRulesActive = false;
      selectedChuru = null;
      if (typeof startGameWithLoading === "function") startGameWithLoading();
      return;
    }
    runMode = "normal";
    rankedRulesActive = false;
    selectedChuru = null; // v405: 자녀 츄르 선택 초기화
    if (typeof startGameWithLoading === "function") startGameWithLoading();
  }
  function applyPreRunSpecLang() {
    renderPreRunSpec();
  }
  document.getElementById("closePreRunSpecBtn")?.addEventListener("click", () => { cancelPreRunSpec(); });
  document.getElementById("preRunCancelBtn")?.addEventListener("click", () => { cancelPreRunSpec(); });
  document.getElementById("preRunStartBtn")?.addEventListener("click", () => { confirmPreRunSpec(); });
  document.getElementById("preRunSpecModal")?.addEventListener("click", (e) => { if (e && e.target === document.getElementById("preRunSpecModal")) cancelPreRunSpec(); });
  window.__ws391 = {
    preRunEquipModel, preRunTreeModel, preRunBlessModel, preRunSkinModel, preRunCatModel, preRunSpecModel,
    buildPreRunSpecHtml, buildRankedPreRunSpecHtml, renderPreRunSpec, openPreRunSpec, closePreRunSpec, cancelPreRunSpec, confirmPreRunSpec, applyPreRunSpecLang,
  };
  /* v391-prerun:end */

  const BLESS_DEFS = {
    judgment: { name: "심판의 가호", img: "./assets/ws/blessing_judgment.jpg?v=645", col: "#e9d5ff", border: "#c084fc", lvKey: "blessJLv", failKey: "blessJFail", eff: lv => `즉사 성공률 +${lv}% · 체인 즉사 +${(lv * 0.5).toFixed(1).replace(/\.0$/, "")}%` },
    illusion: { name: "환영의 가호", img: "./assets/ws/blessing_illusion.jpg?v=645", col: "#86efac", border: "#4ade80", lvKey: "blessILv", failKey: "blessIFail", eff: lv => `회피 +${lv}% · 피해 감소 -${lv}% (상한 유지)` },
    destroy:  { name: "파괴의 가호", img: "./assets/ws/blessing_pendant.jpg?v=645",  col: "#7dd3fc", border: "#38bdf8", lvKey: "blessLv",  failKey: "blessFail",  eff: lv => `보스 데미지 ${(1 + lv * 0.1).toFixed(1)}배 적용` },
    void:     { name: "공허의 가호", img: "./assets/ws/blessing_void.jpg?v=645",     col: "#d8b4fe", border: "#a855f7", lvKey: "blessVLv", failKey: "blessVFail", eff: lv => `블랙홀/볼텍스 크기 +${(lv * 1.5).toFixed(1).replace(/\.0$/, "")}%` },
    cat:      { name: "고양이의 가호", img: "./assets/ws/blessing_cat.jpg?v=645",    col: "#f9a8d4", border: "#f472b6", lvKey: "blessCLv", failKey: "blessCFail", eff: lv => `길고양이·희귀 용품 등장률 +${lv * 10}%` },
    gold:     { name: "황금의 가호", img: "./assets/ws/blessing_gold.jpg?v=645",    col: "#fde047", border: "#facc15", lvKey: "blessGLv", failKey: "blessGFail", eff: lv => `골드 획득 +${lv * 5}% (${(1 + lv * 0.05).toFixed(2)}배 적용)` },
    fish:     { name: "낚시꾼의 가호", nameEn: "Blessing of the Fisher", img: "./assets/ws/blessing_fish.jpg?v=645", col: "#67e8f9", border: "#06b6d4", lvKey: "blessFLv", failKey: "blessFFail", eff: lv => `물고기 드랍률 +${lv * 10}% (${(1 + lv * 0.1).toFixed(1)}배) · 성공률 +${(lv * 0.5).toFixed(1)}% (낚시 모드 전용)`, effEn: lv => `Fish drop rate +${lv * 10}% (${(1 + lv * 0.1).toFixed(1)}x) · Success +${(lv * 0.5).toFixed(1)}% (Fishing Mode only)` }, // v548: 🎣 낚시꾼의 가호 (7번째 · v582: 성공률 +0.5%p/Lv 추가)
    lightning: { name: "번개의 가호", nameEn: "Blessing of Lightning", img: "./assets/ws/blessing_lightning.jpg?v=645", col: "#38bdf8", border: "#facc15", lvKey: "blessLLv", failKey: "blessLFail", eff: lv => `시전 속도 +${lv * 2}% (랭크 제외)`, effEn: lv => `Cast speed +${lv * 2}% (excl. Ranked)` }, // v645: ⚡ 번개의 가호 (8번째 · 강화당 시전 속도 +2% · 랭크 제외)
  };
  let selectedBlessKey = "destroy";
  function getBlessLv(k) { const d = BLESS_DEFS[k]; return Math.max(0, Math.min(10, Math.floor(Number(meta[d.lvKey]) || 0))); }
  function getBlessFail(k) { const d = BLESS_DEFS[k]; return Math.max(0, Math.floor(Number(meta[d.failKey]) || 0)); }
  function renderBlessModal(msgHtml = "") {
    const def = BLESS_DEFS[selectedBlessKey] || BLESS_DEFS.destroy;
    const lvNow = getBlessLv(selectedBlessKey);
    const flNow = getBlessFail(selectedBlessKey);
    const isMax = lvNow >= 10;
    const cost = isMax ? 0 : BLESS_COSTS[lvNow];
    const ratePct = isMax ? 100 : Math.min(100, 10 + flNow);
    const tierCls = lvNow >= 10 ? "bless-t4" : lvNow >= 7 ? "bless-t3" : lvNow >= 4 ? "bless-t2" : lvNow >= 1 ? "bless-t1" : "bless-t0";
    Object.keys(BLESS_DEFS).forEach(k => {
      const el = document.getElementById("bsLv_" + k);
      const lvK = getBlessLv(k);
      if (el) el.textContent = `+${lvK}${lvK >= 10 ? " MAX" : ""}`;
    });
    document.querySelectorAll(".bless-stone-btn").forEach(b => {
      const active = b.dataset.bless === selectedBlessKey;
      const bd = BLESS_DEFS[b.dataset.bless];
      if (!bd) return;
      // v549: 신전 진열장 — 선택 보석은 .active 로 발광·부양 (위치·배경·그림자는 ws-style.css 담당, inline style 미사용)
      b.classList.toggle("active", active);
      // 이름·강화 단계는 aria-label/title 로 안내 (하단 제단에 크게 표시)
      const lvK = getBlessLv(b.dataset.bless);
      const lbl = `${bd.name} +${lvK}${lvK >= 10 ? " MAX" : ""}`;
      b.setAttribute("aria-label", lbl);
      b.title = lbl;
    });
    const glowEl = document.getElementById("blessGlow");
    if (glowEl) glowEl.dataset.bless = selectedBlessKey;
    const imgEl = document.getElementById("blessDetailImg");
    if (imgEl) imgEl.src = def.img;
    const sw = document.getElementById("blessStageWrap");
    if (sw) sw.className = `bless-stage ${tierCls}`;
    const nt = document.getElementById("blessNameTxt");
    if (nt) { nt.textContent = def.name; nt.style.color = def.col; }
    const lt = document.getElementById("blessLvTxt");
    if (lt) lt.textContent = `+${lvNow}${isMax ? " (MAX)" : ""}`;
    const et = document.getElementById("blessEffTxt");
    if (et) { et.textContent = def.eff(lvNow); et.style.color = def.col; }
    const rr = document.getElementById("blessRateRow");
    if (rr) rr.textContent = isMax ? "최대 강화 달성!" : `성공 확률 ${ratePct}% (기본 10% + 보정 +${flNow}%)`;
    updateBlessGoldUI();
    const bm = document.getElementById("blessMsg");
    if (bm) bm.innerHTML = msgHtml;
    const eb = document.getElementById("blessEnhBtn");
    if (eb) {
      if (isMax) {
        eb.textContent = "MAX 강화 완료!";
        eb.disabled = true;
      } else {
        eb.textContent = `${def.name} 강화 (${cost.toLocaleString()}G)`;
        eb.disabled = (Number(meta.gold) || 0) < cost;
      }
    }
  }
  document.querySelectorAll(".bless-stone-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (blessBusy) return;
      selectedBlessKey = btn.dataset.bless;
      renderBlessModal("");
    });
  });
  document.getElementById("openBlessBtn")?.addEventListener("click", () => {
    renderBlessModal("");
    document.getElementById("blessScreen")?.classList.add("open");
  });
  document.getElementById("closeBlessBtn")?.addEventListener("click", () => {
    document.getElementById("blessScreen")?.classList.remove("open");
  });
  let blessBusy = false;
  function playBlessTension() {
    try {
      ensureAudio();
      const ctx = actx;
      if (!ctx || !soundOn) return;
      const t0 = ctx.currentTime;
      const notes = [293.66, 329.63, 369.99, 440.0, 523.25, 659.25];
      notes.forEach((f, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "triangle";
        o.frequency.setValueAtTime(f, t0 + idx * 0.19);
        g.gain.setValueAtTime(0.001, t0 + idx * 0.19);
        g.gain.exponentialRampToValueAtTime(0.09 + idx * 0.015, t0 + idx * 0.19 + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + idx * 0.19 + 0.18);
        o.connect(g); g.connect(ctx.destination);
        o.start(t0 + idx * 0.19); o.stop(t0 + idx * 0.19 + 0.2);
      });
    } catch (e) {}
  }
  document.getElementById("blessEnhBtn")?.addEventListener("click", () => {
    if (blessBusy) return;
    const key = selectedBlessKey;
    const def = BLESS_DEFS[key] || BLESS_DEFS.destroy;
    const lvNow = getBlessLv(key);
    if (lvNow >= 10) return;
    const cost = BLESS_COSTS[lvNow];
    if ((Number(meta.gold) || 0) < cost) {
      renderBlessModal(`<span style="color:#fca5a5;">골드가 부족해요!</span>`);
      return;
    }
    blessBusy = true;
    meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0) - cost);
    saveMetaLocal();
    const sw = document.getElementById("blessStageWrap");
    const bm = document.getElementById("blessMsg");
    const eb = document.getElementById("blessEnhBtn");
    updateBlessGoldUI();
    if (eb) { eb.disabled = true; eb.textContent = "강화 판정 중..."; }
    if (bm) bm.innerHTML = `<span style="color:#fde68a;">✨ 기운이 모이는 중...</span>`;
    if (sw) { sw.classList.remove("bless-win-pop", "bless-fail-pop"); sw.classList.add("bless-charging"); }
    playBlessTension();
    setTimeout(() => { if (bm && blessBusy) bm.innerHTML = `<span style="color:#fef08a;">🔥 두근두근...!!</span>`; }, 720);
    setTimeout(() => {
      if (sw) sw.classList.remove("bless-charging");
      const rate = Math.min(1.0, 0.10 + getBlessFail(key) * 0.01);
      if (Math.random() < rate) {
        meta[def.lvKey] = lvNow + 1;
        meta[def.failKey] = 0;
        if (typeof sfx !== "undefined" && sfx.lvup) sfx.lvup();
        saveMetaLocal();
        pushMetaToCloud();
        renderBlessModal(`<span style="color:#fef08a;font-size:13px;">🎉 ${def.name} +${meta[def.lvKey]} 성공!!</span>`);
        if (sw) { void sw.offsetWidth; sw.classList.add("bless-win-pop"); }
        triggerJuice(meta[def.lvKey] >= 10 ? "bigwin" : "success", sw || document.querySelector("#blessScreen .res-card"));
      } else {
        meta[def.failKey] = getBlessFail(key) + 1;
        if (typeof sfx !== "undefined" && sfx.taliFail) sfx.taliFail();
        saveMetaLocal();
        pushMetaToCloud();
        renderBlessModal(`<span style="color:#fca5a5;">💥 실패... 성공 보정 +${meta[def.failKey]}% 누적</span>`);
        if (sw) { void sw.offsetWidth; sw.classList.add("bless-fail-pop"); }
        triggerJuice("fail", sw || document.querySelector("#blessScreen .res-card"));
      }
      blessBusy = false;
    }, 1350);
  });

  // =========================================================================
  // === v343: 나의 고양이 임시보호소 · 거래소 · 컬렉션 랭킹 ===
  // =========================================================================

  // --- Cute synthesized cat sounds (soundOn respected) ---
  function sfxCatMeow(pitch = 1, dur = 0.34) {
    if (!soundOn) return;
    ensureAudio();
    if (!actx) return;
    try {
      const t = actx.currentTime;
      const o = actx.createOscillator();
      const o2 = actx.createOscillator();
      const f = actx.createBiquadFilter();
      const g = actx.createGain();
      const f0 = 520 * pitch, f1 = 880 * pitch, f2 = 600 * pitch;
      o.type = "triangle"; o2.type = "sine";
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.38);
      o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      o2.frequency.setValueAtTime(f0 * 2, t);
      o2.frequency.exponentialRampToValueAtTime(f1 * 2, t + dur * 0.38);
      o2.frequency.exponentialRampToValueAtTime(f2 * 2, t + dur);
      f.type = "bandpass"; f.frequency.setValueAtTime(1250 * pitch, t); f.Q.setValueAtTime(1.5, t);
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(0.10, t + 0.045);
      g.gain.exponentialRampToValueAtTime(0.045, t + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(f); o2.connect(f); f.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.03); o2.start(t); o2.stop(t + dur + 0.03);
    } catch (e) {}
  }
  function sfxCatPurr(pitch = 1) {
    if (!soundOn) return;
    ensureAudio();
    if (!actx) return;
    // soft two-note purr chirp
    darkTone(392 * pitch, 0.09, "sine", 0.04, 494 * pitch, 1800);
    darkTone(587 * pitch, 0.17, "triangle", 0.036, 440 * pitch, 2200, 0.07);
  }
  function sfxCatSuccess() {
    if (!soundOn) return;
    ensureAudio();
    if (!actx) return;
    // cute rising 3-note chime (C6 -> E6 -> G6)
    darkTone(1046.5, 0.12, "triangle", 0.05, null, 3600);
    darkTone(1318.5, 0.13, "triangle", 0.05, null, 3800, 0.09);
    darkTone(1568.0, 0.22, "sine", 0.055, null, 4200, 0.18);
    sfxCatMeow(1.25, 0.24);
  }
  function sfxCatSoftFail() {
    if (!soundOn) return;
    ensureAudio();
    if (!actx) return;
    darkTone(392, 0.16, "sine", 0.045, 294, 1200);
    darkTone(294, 0.22, "sine", 0.035, 220, 900, 0.12);
  }

  // --- Dungeon stray cat & rare item state ---
  let strayCat = null;
  let rareItem = null;
  const _catImgCache = {};
  function _ensureCatImg(url) {
    if (_catImgCache[url]) return _catImgCache[url];
    const im = new Image();
    im.src = url;
    _catImgCache[url] = im;
    return im;
  }
  function isCatSpawnAllowed() {
    if (mode !== "play") return false;
    if (isKidsModeActive()) return false; // v402: 자녀 모드에서는 길고양이·희귀 용품 드랍 없음
    if (TEST_SKILL_MODE || TEST_VID_MODE || TEST_END_MODE || TEST_CHEST_MODE || TEST_DEVIL_MODE) return false;
    return true;
  }
  function findStraySpawnSpot(minD = 260, maxD = 420) {
    const probe = { x: 0, y: 0 };
    for (let i = 0; i < 30; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minD + Math.random() * (maxD - minD);
      probe.x = player.x + Math.cos(ang) * dist;
      probe.y = player.y + Math.sin(ang) * dist;
      if (!resolveObstacles(probe, 18)) return { x: probe.x, y: probe.y };
    }
    probe.x = player.x + 300; probe.y = player.y;
    resolveObstacles(probe, 18);
    return { x: probe.x, y: probe.y };
  }
  function spawnStrayCat(forceId) {
    if (strayCat) return null;
    const id = forceId || rollWeightedCatId(); // v578: 고양이 21~24번 희귀 4종 10:1 가중치 추첨
    const p = findStraySpawnSpot(260, 420);
    strayCat = { x: p.x, y: p.y, catId: id, bob: Math.random() * 6.28, bornAt: (typeof performance !== "undefined" ? performance.now() : Date.now()) };
    _ensureCatImg(catSpriteUrl(id));
    pops.push({ ring: true, x: p.x, y: p.y - 8, r: 10, maxR: 86, life: 0.95, maxLife: 0.95, color: "#f9a8d4" });
    try { sfxCatMeow(1 + (id % 5) * 0.04); } catch (e) {}
    try { showToast("🐈 어디선가 야옹~ 길고양이가 나타났어요!"); } catch (e) {}
    return strayCat;
  }
  function spawnRareCatItem(forceId) {
    if (rareItem) return null;
    const id = forceId || (Math.floor(Math.random() * 10) + 1);
    const p = findStraySpawnSpot(260, 420);
    rareItem = { x: p.x, y: p.y, itemId: id, bob: Math.random() * 6.28, bornAt: (typeof performance !== "undefined" ? performance.now() : Date.now()) };
    _ensureCatImg(catItemSpriteUrl(id));
    pops.push({ ring: true, x: p.x, y: p.y - 8, r: 10, maxR: 90, life: 1.0, maxLife: 1.0, color: "#6ee7b7" });
    try { sfxUiConfirm(); } catch (e) {}
    try { showToast("✨ 반짝이는 고양이 용품이 나타났어요!"); } catch (e) {}
    return rareItem;
  }
  let catRescueCatId = 0;
  let catRescueBusy = false;
  function _catRescueBtnHtml() {
    const n = churuCount();
    const dis = n <= 0;
    return `<button id="catRescueChuruBtn" type="button" aria-disabled="${dis ? "true" : "false"}" style="flex:1 1 100%;width:100%;min-width:0;font:inherit;padding:10px 6px;border-radius:10px;border:1.5px solid #a5f3fc;background:linear-gradient(180deg,#0891b2,#155e75);color:#ecfeff;font-size:12px;font-weight:900;cursor:pointer;white-space:nowrap;${dis ? "opacity:0.45;filter:saturate(0.55);" : ""}">${T(`🐟 츄르 주기 (100% 확정 · 보유 ${n}개)`, `🐟 Churu (100% · ${n} left)`)}</button><button id="catRescueFeedBtn" type="button" style="flex:1.3;min-width:0;font:inherit;padding:10px 4px;border-radius:10px;border:1.5px solid #fde68a;background:linear-gradient(180deg,#d97706,#92400e);color:#fff7ed;font-size:12px;font-weight:900;cursor:pointer;white-space:nowrap;">${T("🍚 사료 주기 (무료)", "🍚 Feed (Free · 50%)")}</button><button id="catRescueSkipBtn" type="button" style="flex:1;min-width:0;font:inherit;padding:10px 4px;border-radius:10px;border:1px solid #475569;background:rgba(15,23,42,0.9);color:#cbd5e1;font-size:12px;font-weight:900;cursor:pointer;white-space:nowrap;">${T("지나치기", "Pass")}</button>`;
  }
  function openCatRescueModal() {
    if (!strayCat) return;
    catRescueCatId = strayCat.catId;
    catRescueBusy = false;
    mode = "pause";
    joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
    const def = CAT_BY_ID[catRescueCatId] || CAT_LIST[0];
    const owned = catCountOf("cat", catRescueCatId);
    const img = document.getElementById("catRescueImg");
    if (img) { img.src = catSpriteUrl(catRescueCatId); img.alt = def.name; }
    const nm = document.getElementById("catRescueName"); if (nm) nm.textContent = def.name;
    const ow = document.getElementById("catRescueOwn");
    if (ow) {
      ow.textContent = owned > 0 ? T(`보유 중 (×${owned})`, `Owned (×${owned})`) : T("신규! 처음 만난 냥이", "New! First time");
      ow.style.color = owned > 0 ? "#93c5fd" : "#86efac";
    }
    const msg = document.getElementById("catRescueMsg");
    if (msg) msg.textContent = T("사료를 주면 절반의 확률로 입주해요! 츄르는 100% 확정 구조! (무료)", "Feed has a 50% chance to rescue · Churu is 100% guaranteed! (Free)");
    const gd = document.getElementById("catRescueGold");
    if (gd) gd.textContent = T(`💰 보유 골드: ${Math.floor(Number(meta.gold) || 0).toLocaleString()} G`, `💰 Gold: ${Math.floor(Number(meta.gold) || 0).toLocaleString()} G`);
    const btns = document.getElementById("catRescueBtns");
    if (btns) {
      btns.innerHTML = _catRescueBtnHtml();
      document.getElementById("catRescueFeedBtn")?.addEventListener("click", catRescueFeed);
      document.getElementById("catRescueChuruBtn")?.addEventListener("click", catRescueChuru);
      document.getElementById("catRescueSkipBtn")?.addEventListener("click", catRescueSkip);
    }
    document.getElementById("catRescueScreen")?.classList.add("open");
  }
  function catRescueFeed() {
    if (catRescueBusy) return;
    // v350: 사료 주기 무료 (0G) — 골드 차감·부족 차단 없음 · 구조 확률 50% 유지
    catRescueBusy = true;
    const def = CAT_BY_ID[catRescueCatId] || CAT_LIST[0];
    const ok = Math.random() < 0.5;
    if (ok) addCatOwned("cat", catRescueCatId, 1);
    saveMetaLocal();
    pushMetaToCloud();
    const gd = document.getElementById("catRescueGold");
    if (gd) gd.textContent = T(`💰 보유 골드: ${Math.floor(Number(meta.gold) || 0).toLocaleString()} G`, `💰 Gold: ${Math.floor(Number(meta.gold) || 0).toLocaleString()} G`);
    const msg = document.getElementById("catRescueMsg");
    if (ok) {
      const cnt = catCountOf("cat", catRescueCatId);
      if (msg) msg.innerHTML = `${T(`<span style="color:#86efac;">🎉 구조 성공! 임시보호소에 입주했어요!</span>`, `<span style="color:#86efac;">🎉 Rescued! Moved into the shelter!</span>`)} <span style="color:#fde68a;font-size:10.5px;">(${escHtml(def.name)} ×${cnt})</span>`;
      try { triggerJuice("bigwin", document.querySelector("#catRescueScreen .ov-card")); } catch (e) {}
      try { sfxCatSuccess(); } catch (e) {}
      texts.push({ x: player.x, y: player.y - 54, txt: `🐱 ${def.name} 구조 성공!`, color: "#f9a8d4", life: 1.6, maxLife: 1.6, size: 16 });
    } else {
      if (msg) msg.innerHTML = T(`<span style="color:#fca5a5;">냥이가 배불리 먹고 총총 도망갔어요...</span>`, `<span style="color:#fca5a5;">The cat ate and ran away...</span>`);
      try { sfxCatSoftFail(); } catch (e) {}
    }
    const ow = document.getElementById("catRescueOwn");
    if (ow) { const owned = catCountOf("cat", catRescueCatId); ow.textContent = owned > 0 ? T(`보유 중 (×${owned})`, `Owned (×${owned})`) : T("아직 미보유", "Not owned yet"); ow.style.color = owned > 0 ? "#93c5fd" : "#94a3b8"; }
    const btns = document.getElementById("catRescueBtns");
    if (btns) {
      btns.innerHTML = `<button id="catRescueDoneBtn" type="button" style="width:100%;font:inherit;padding:10px 6px;border-radius:10px;border:1.5px solid #fde68a;background:linear-gradient(180deg,#b45309,#78350f);color:#fef3c7;font-size:12.5px;font-weight:900;cursor:pointer;">${T("계속하기", "Continue")}</button>`;
      document.getElementById("catRescueDoneBtn")?.addEventListener("click", catRescueSkip);
    }
    try { syncHUD(); } catch (e) {}
  }
  function catRescueSkip() {
    catRescueBusy = false;
    strayCat = null;
    document.getElementById("catRescueScreen")?.classList.remove("open");
    if (mode === "pause") mode = "play";
    try { syncHUD(); } catch (e) {}
  }
  function collectRareCatItem(r) {
    if (!r) return;
    const id = r.itemId;
    const def = CAT_ITEM_BY_ID[id] || CAT_ITEM_LIST[0];
    addCatOwned("item", id, 1);
    rareItem = null;
    saveMetaLocal();
    pushMetaToCloud();
    texts.push({ x: player.x, y: player.y - 54, txt: `✨ ${def.name} 획득!`, color: "#6ee7b7", life: 1.6, maxLife: 1.6, size: 16 });
    pops.push({ ring: true, x: player.x, y: player.y - 16, r: 12, maxR: 92, life: 0.6, maxLife: 0.6, color: "#6ee7b7" });
    try { sfxCatSuccess(); } catch (e) {}
    try { triggerJuice("bigwin"); } catch (e) {}
    try { showToast(`✨ [${def.name}] 획득! 임시보호소에 배치됐어요!`); } catch (e) {}
    try { syncHUD(); } catch (e) {}
  }

  // --- 나의 고양이 임시보호소 (Room) ---
  const CAT_ROOM_SPOTS = {
    1:  { left: 71, top: 55, w: 8.2 },   // 도자기 밥그릇 (back-right)
    2:  { left: 81, top: 57, w: 9.6 },   // 정수기 물그릇 (back-right)
    3:  { left: 49, top: 85, w: 8.4 },   // 털실 공 (center floor)
    4:  { left: 74, top: 78, w: 12.0 },  // 깃털 낚싯대 (mid-right)
    5:  { left: 13, top: 80, w: 13.5 },  // 택배 박스 집 (left-front)
    6:  { left: 17, top: 53, w: 13.5 },  // 캣타워 (back-left)
    7:  { left: 39, top: 70, w: 13.2 },  // 푹신한 방석 (sunlit center-left)
    8:  { left: 88, top: 80, w: 13.5 },  // 화장실 모래상자 (far-right corner)
    9:  { left: 61, top: 57, w: 10.0 },  // 캣닢 화분 (near window-right)
    10: { left: 29, top: 68, w: 10.2 },  // 츄르 바구니 (mid-left)
  };
  // --- v350: 고양이방 업그레이드 · 방 자랑하기 · 다른 유저 방 구경 · 좋아요 ---
  // --- v462: Lv.6~10 확장(천공의 구름 성 → 별자리 황금 신전) + 구매한 집 자유 변경(meta.shelterRoomView · 외형 전용, 능력치 효과 없음) ---
  const SHELTER_ROOMS = [
    { lv: 1,  name: "구린 판자집",            nameEn: "Shabby Shack",             cost: 0 },        // 기본 무료
    { lv: 2,  name: "소박한 단칸방",          nameEn: "Humble Single Room",       cost: 1000000 },   // Lv.1 → Lv.2
    { lv: 3,  name: "아늑한 원목 방",         nameEn: "Cozy Wooden Room",         cost: 2000000 },   // Lv.2 → Lv.3
    { lv: 4,  name: "감성 통창 펜트하우스",   nameEn: "Sunlit Penthouse Suite",   cost: 5000000 },   // Lv.3 → Lv.4
    { lv: 5,  name: "초호화 캣팰리스",        nameEn: "Luxury Cat Palace",        cost: 12000000 },  // Lv.4 → Lv.5 (총 20,000,000G)
    { lv: 6,  name: "천공의 구름 성",         nameEn: "Sky Cloud Castle",         cost: 15000000 },  // Lv.5 → Lv.6
    { lv: 7,  name: "심해의 진주 신전",       nameEn: "Deep-Ocean Pearl Temple",  cost: 20000000 },  // Lv.6 → Lv.7
    { lv: 8,  name: "요정의 수정 궁전",       nameEn: "Crystal Fairy Palace",     cost: 25000000 },  // Lv.7 → Lv.8
    { lv: 9,  name: "은하수 우주 캣라운지",   nameEn: "Galaxy Cosmic Lounge",     cost: 30000000 },  // Lv.8 → Lv.9
    { lv: 10, name: "별자리 황금 신전",       nameEn: "Celestial Golden Temple",  cost: 35000000 },  // Lv.9 → Lv.10 (총 145,000,000G · 외형 전용, 능력치 효과 없음)
  ];
  const SHELTER_ROOM_MAX_LV = 10;
  function normShelterLv(v) {
    const n = Math.floor(Number(v) || 1);
    return Math.max(1, Math.min(SHELTER_ROOM_MAX_LV, n));
  }
  // v462: 표시 중인 집(roomView)은 보유 최고 레벨(1..unlockedLv) 범위로 보정 · 값이 없으면 보유 최고 레벨 그대로
  function normShelterRoomView(view, unlockedLv) {
    const max = normShelterLv(unlockedLv);
    const n = Math.floor(Number(view) || 0);
    return Math.max(1, Math.min(max, n || max));
  }
  function getShelterLv() { return normShelterLv(meta && meta.shelterLv); }
  function getShelterRoomView() { return normShelterRoomView(meta && meta.shelterRoomView, getShelterLv()); }
  function shelterRoomInfo(lv) { return SHELTER_ROOMS[normShelterLv(lv) - 1] || SHELTER_ROOMS[0]; }
  function shelterRoomName(lv) { return shelterRoomInfo(lv).name; }
  function shelterRoomNameEn(lv) { return shelterRoomInfo(lv).nameEn || shelterRoomInfo(lv).name; }
  function shelterRoomDispName(lv) { return LANG === "en" ? shelterRoomNameEn(lv) : shelterRoomName(lv); }
  function shelterRoomUrl(lv) { return `./assets/ws/cats/room_lv${normShelterLv(lv)}.jpg?v=462`; }
  function shelterUpgradeInfo(lv) {
    lv = normShelterLv(lv);
    if (lv >= SHELTER_ROOM_MAX_LV) return { maxed: true, cost: 0, nextLv: lv, nextName: shelterRoomName(lv) };
    const nx = SHELTER_ROOMS[lv]; // index lv = 다음 레벨(lv+1) 항목
    return { maxed: false, cost: nx.cost, nextLv: nx.lv, nextName: nx.name };
  }
  let _catRoomWalkers = [];
  let _catRoomRaf = 0;
  let _catRoomLastT = 0;
  let _catRoomOpen = false;
  const CAT_ANCESTOR_W = 25; // v644: 👑 시조의 고양이 몸집(% · 방 폭 기준) — 기존 17% → 25% (일반 고양이 13.5%의 1.85배 · CSS .cs-ancestor width와 동일)
  const CAT_ANCESTOR_SPEED_MIN = 2.9, CAT_ANCESTOR_SPEED_VAR = 1.0; // v644: 🐾 일반 고양이(4.6~7.0)보다 느린 위엄 있는 걸음 (%/초)
  let _shelterVisit = null; // null = 내 방 | { nick, key, lv, cats, catItems, likes, likedToday, likedDate }
  let _shelterLikeBusy = false;
  function isVisitLikedToday(visit) {
    if (!visit || !visit.likedToday) return false;
    return !visit.likedDate || visit.likedDate === kstDateKey(); // KST 날짜가 바뀌면 다시 좋아요 가능
  }
  function renderCatShelter() {
    const visit = _shelterVisit;
    const unlockedLv = visit ? normShelterLv(visit.lv) : getShelterLv(); // v462: 업그레이드 기준 = 보유 최고 레벨
    const lv = visit ? normShelterRoomView(visit.roomView, visit.lv) : getShelterRoomView(); // v462: 화면에 그리는 집 = 적용 중인 집
    const room = shelterRoomInfo(lv);
    const countOf = (kind, id) => {
      if (!visit) return catCountOf(kind, id);
      const m = kind === "item" ? visit.catItems : visit.cats;
      return Math.max(0, Math.floor(Number(m && m[id]) || 0));
    };
    const uniqueOf = (kind) => {
      const max = kind === "item" ? 10 : 24;
      let n = 0;
      for (let i = 1; i <= max; i++) if (countOf(kind, i) > 0) n++;
      return n;
    };
    const uc = uniqueOf("cat"), ui = uniqueOf("item");
    // 방 배경 교체 (Lv.1~10 · v462: 적용 중인 집 기준)
    const roomImg = document.getElementById("catShelterRoomImg");
    if (roomImg) {
      const src = shelterRoomUrl(lv);
      if (roomImg.getAttribute("src") !== src) roomImg.setAttribute("src", src);
      roomImg.alt = visit ? `${visit.nick}님의 고양이방` : "나의 고양이 임시보호소";
    }
    const ttlEl = document.getElementById("catShelterTitleTxt");
    if (ttlEl) ttlEl.textContent = visit ? `🏠 ${visit.nick}님의 고양이방` : "🐱 나의 고양이 임시보호소";
    const churuEl = document.getElementById("catShelterChuru");
    if (churuEl) { churuEl.textContent = `🐟 츄르 ${churuCount()}`; churuEl.style.display = visit ? "none" : ""; }
    const goldRow = document.getElementById("catShelterGoldRow");
    if (goldRow) goldRow.style.display = visit ? "none" : "flex";
    updateShelterGoldUI();
    const badgeEl = document.getElementById("catShelterRoomBadge");
    if (badgeEl) {
      // v462: 적용 중인 집 표시 · 보유 최고보다 낮은 집을 보는 중이면 (최고 Lv.N) 태그
      const bestTag = (!visit && lv < unlockedLv)
        ? ` <span class="cs-badge-best">${LANG === "en" ? `(max Lv.${unlockedLv})` : `(최고 Lv.${unlockedLv})`}</span>`
        : "";
      badgeEl.innerHTML = `🏠 Lv.${lv} ${escHtml(shelterRoomDispName(lv))}${bestTag}`;
    }
    const buffEl = document.getElementById("catShelterBuff");
    if (buffEl) {
      buffEl.textContent = visit
        ? `🐾 고양이 ${uc}/24 · 🧺 용품 ${ui}/10 · 구경 모드`
        : `체력 회복 +${(uc * 0.005 + ui * 0.01).toFixed(3)}/초 (고양이 ${uc}/24 · 용품 ${ui}/10 · 랭크 제외)`;
    }
    // 모드별 버튼 표시/라벨 (방문 모드에서는 업그레이드·도감·거래소 숨김)
    const ownRow1 = document.getElementById("shelterOwnRow1");
    const ownRow2 = document.getElementById("shelterOwnRow2");
    const visitRow = document.getElementById("shelterVisitRow");
    const mktBtn = document.getElementById("shelterMarketBtn");
    const upBtn = document.getElementById("shelterUpgradeBtn");
    const chgBtn = document.getElementById("shelterChangeRoomBtn");
    const likeBtn = document.getElementById("shelterLikeBtn");
    const tipEl = document.getElementById("catShelterTip");
    if (ownRow1) ownRow1.style.display = visit ? "none" : "flex";
    if (ownRow2) ownRow2.style.display = visit ? "none" : "flex";
    if (visitRow) visitRow.style.display = visit ? "flex" : "none";
    if (mktBtn) mktBtn.style.display = visit ? "none" : "";
    if (chgBtn) chgBtn.style.display = visit ? "none" : ""; // v462: 🏠 집 변경 (내 방에서만 · 최고 단계/낮은 집 표시 중에도 항상 노출)
    if (tipEl) tipEl.textContent = visit ? "구경 모드 · 고양이를 톡톡 눌러 마음을 전해 보세요" : "고양이를 톡톡 눌러 보세요 · 바닥의 용품을 누르면 엽서를 볼 수 있어요";
    if (upBtn) {
      const info = shelterUpgradeInfo(unlockedLv); // v462: 업그레이드는 보유 최고 레벨 기준
      if (info.maxed) {
        upBtn.textContent = `👑 최고 단계 (Lv.${SHELTER_ROOM_MAX_LV})`;
        upBtn.disabled = true;
        upBtn.style.opacity = "0.88";
        upBtn.style.cursor = "default";
        upBtn.style.borderColor = "rgba(253,224,71,0.9)";
        upBtn.style.background = "linear-gradient(180deg,#854d0e,#422006)";
        upBtn.style.color = "#fef3c7";
      } else {
        upBtn.textContent = `⬆️ 업그레이드 (${info.cost.toLocaleString()}G)`;
        upBtn.disabled = false;
        upBtn.style.opacity = "1";
        upBtn.style.cursor = "pointer";
        upBtn.style.borderColor = "rgba(253,224,71,0.8)";
        upBtn.style.background = "linear-gradient(180deg,#b45309,#78350f)";
        upBtn.style.color = "#fff7ed";
      }
    }
    if (likeBtn) {
      if (visit) {
        const likedNow = isVisitLikedToday(visit);
        likeBtn.textContent = likedNow ? `❤️ 오늘 좋아요 완료 (${visit.likes})` : `❤️ 좋아요 (${visit.likes})`;
        likeBtn.disabled = false;
        likeBtn.style.opacity = likedNow ? "0.82" : "1";
        likeBtn.style.cursor = likedNow ? "default" : "pointer";
      }
    }
    const itemsEl = document.getElementById("catShelterItems");
    const catsEl = document.getElementById("catShelterCats");
    const hintEl = document.getElementById("catShelterHint");
    if (!itemsEl || !catsEl) return;
    itemsEl.innerHTML = CAT_ITEM_LIST.filter(it => countOf("item", it.id) > 0).map(it => {
      const sp = CAT_ROOM_SPOTS[it.id] || { left: 50, top: 70, w: 10 };
      // no CSS transform on wrappers (keeps mix-blend-mode:lighten blending with the room) — anchor bottom-center via left/top math
      const itemLeft = (sp.left - sp.w / 2).toFixed(2);
      const itemTop = (sp.top - sp.w * (16 / 9)).toFixed(2);
      return `<button type="button" class="cs-item" data-room-item="${it.id}" title="${escHtml(it.name)}" aria-label="${escHtml(it.name)} 엽서 보기" style="left:${itemLeft}%;top:${itemTop}%;width:${sp.w}%;"><img src="${catItemSpriteUrl(it.id)}" alt="${escHtml(it.name)}" draggable="false" /></button>`;
    }).join("");
    catsEl.innerHTML = "";
    _catRoomWalkers = [];
    const ownedCats = CAT_LIST.filter(c => countOf("cat", c.id) > 0).slice(0, 24);
    ownedCats.forEach((c, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cs-cat";
      btn.setAttribute("data-room-cat", String(c.id));
      btn.title = c.name;
      btn.setAttribute("aria-label", c.name + " 쓰다듬기");
      btn.innerHTML = `<span class="cs-cat-body"><span class="cs-cat-shadow"></span><img src="${catSpriteUrl(c.id)}" alt="${escHtml(c.name)}" draggable="false" /></span>`;
      const startX = ownedCats.length === 1 ? 50 : 16 + (idx * (68 / Math.max(1, ownedCats.length - 1)));
      const startY = 60 + ((idx * 37) % 24);
      const st = {
        el: btn, body: btn.firstElementChild, img: btn.querySelector("img"), id: c.id,
        x: startX, y: startY, dir: (idx % 2 === 0) ? 1 : -1,
        tx: startX, ty: startY, phase: Math.random() * 6.28,
        speed: 4.6 + Math.random() * 2.4,
        wait: 0.25 + Math.random() * 1.5, nap: false,
      };
      // feet point at (x%, y%) — box is 13.5% wide → 24% tall on a 16:9 stage; transforms live on the <img> itself
      btn.style.left = (st.x - 6.75).toFixed(2) + "%";
      btn.style.top = (st.y - 24).toFixed(2) + "%";
      st.img.style.transform = `scaleX(${st.dir})`;
      btn.addEventListener("click", (ev) => {
        popCatHeart(btn, ev);
        try { sfxCatPurr(1 + ((c.id * 13) % 7) * 0.035); } catch (e) {}
      });
      catsEl.appendChild(btn);
      _catRoomWalkers.push(st);
    });
    // v567: 👑 시조의 고양이 — 24/24 풀컬렉션 해금 시 금빛 왕관 전시 (전시·명예 전용 · 스탯 0)
    // v644: 🐾 일반 고양이와 같은 워커(_catRoomWalkers · catWalkerTick)로 방 안을 자유 이동 · 몸집 17% → 25% 확대 (왕관·후광 유지)
    if (uc >= 24) {
      const anc = document.createElement("div");
      anc.className = "cs-ancestor";
      anc.id = "catRoomAncestor";
      anc.title = (LANG === "en") ? "👑 Ancestor Cat · Display only (no bonus stat)" : "👑 시조의 고양이 · 전시·명예 전용 (추가 효과 없음)";
      anc.setAttribute("aria-label", anc.title);
      anc.innerHTML = `<span class="cs-ancestor-halo"></span><span class="cs-ancestor-crown">👑</span><img src="./assets/ws/boss_ancestor_cat.png?v=645" alt="${LANG === "en" ? "Ancestor Cat" : "시조의 고양이"}" draggable="false" />`;
      catsEl.appendChild(anc);
      const st = {
        el: anc, body: null, img: anc.querySelector("img"), id: "ancestor", ancestor: true,
        x: 50, y: 70, dir: 1, tx: 50, ty: 70, phase: Math.random() * 6.28,
        speed: CAT_ANCESTOR_SPEED_MIN + Math.random() * CAT_ANCESTOR_SPEED_VAR,
        wait: 0.5 + Math.random() * 1.0, nap: false,
        halfW: CAT_ANCESTOR_W / 2, boxH: CAT_ANCESTOR_W * 16 / 9,
        xMin: 16, xMax: 84, yMin: 56, yMax: 88,
        hopAmp: 4.6, rotAmp: 2.2,
      };
      st.tx = st.xMin + 2 + Math.random() * (st.xMax - st.xMin - 4);
      st.ty = st.yMin + 3 + Math.random() * (st.yMax - st.yMin - 5);
      anc.style.left = (st.x - st.halfW).toFixed(2) + "%";
      anc.style.top = (st.y - st.boxH).toFixed(2) + "%";
      st.img.style.transform = `scaleX(${st.dir})`;
      _catRoomWalkers.push(st);
    }
    if (hintEl) hintEl.style.display = (ownedCats.length === 0 && ui === 0) ? "block" : "none";
    itemsEl.querySelectorAll("[data-room-item]").forEach(b => {
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openCatPostcard("item", Number(b.getAttribute("data-room-item")));
      });
    });
  }
  function catWalkerTick(now) {
    if (!_catRoomOpen) { _catRoomRaf = 0; return; }
    const dt = Math.min(0.05, Math.max(0.001, (now - _catRoomLastT) / 1000 || 0.016));
    _catRoomLastT = now;
    for (const w of _catRoomWalkers) {
      const im = w.img;
      // v644: 👑 시조의 고양이는 몸집(25% · halfW 12.5 · boxH 44.44)이 커서 좌표·경계를 워커별 값으로 보정 (일반 고양이는 기존 값 그대로)
      const halfW = (w.halfW != null) ? w.halfW : 6.75;
      const boxH = (w.boxH != null) ? w.boxH : 24;
      const xMin = (w.xMin != null) ? w.xMin : 12, xMax = (w.xMax != null) ? w.xMax : 88;
      const yMin = (w.yMin != null) ? w.yMin : 52, yMax = (w.yMax != null) ? w.yMax : 88;
      if (w.wait > 0) {
        w.wait -= dt;
        if (w.nap) {
          // cozy nap breathing (squish on the img itself — no wrapper transform!)
          w.phase += dt * 3.0;
          const br = 0.92 + 0.05 * Math.sin(w.phase);
          im.style.transform = `scaleX(${w.dir}) scaleY(${br.toFixed(3)})`;
        }
        if (w.wait <= 0) {
          w.nap = false;
          w.tx = xMin + 2 + Math.random() * (xMax - xMin - 4);
          w.ty = yMin + 3 + Math.random() * (yMax - yMin - 5);
        }
        continue;
      }
      const dx = w.tx - w.x, dy = w.ty - w.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1.4) {
        im.style.transform = `scaleX(${w.dir})`;
        const r = Math.random();
        w.wait = 0.7 + Math.random() * 2.2;
        if (r < 0.32) { w.nap = true; w.wait = 1.8 + Math.random() * 2.2; }
        continue;
      }
      const vx = dx / dist, vy = dy / dist;
      w.x += vx * w.speed * dt;
      w.y += vy * w.speed * 0.62 * dt;
      w.x = Math.max(xMin, Math.min(xMax, w.x));
      w.y = Math.max(yMin, Math.min(yMax, w.y));
      if (Math.abs(vx) > 0.12) w.dir = vx >= 0 ? 1 : -1;
      w.phase += dt * 9.5;
      const hop = Math.abs(Math.sin(w.phase)) * ((w.hopAmp != null) ? w.hopAmp : 3.2);
      const rot = Math.sin(w.phase) * ((w.rotAmp != null) ? w.rotAmp : 4);
      w.el.style.left = (w.x - halfW).toFixed(2) + "%";
      w.el.style.top = (w.y - boxH).toFixed(2) + "%";
      im.style.transform = `scaleX(${w.dir}) rotate(${rot.toFixed(2)}deg) translateY(${(-hop).toFixed(2)}px)`;
    }
    _catRoomRaf = requestAnimationFrame(catWalkerTick);
  }
  function popCatHeart(catEl, ev) {
    const layer = document.getElementById("catShelterCats");
    if (!layer) return;
    const lr = layer.getBoundingClientRect();
    const br = catEl.getBoundingClientRect();
    const cx = ((ev && ev.clientX) ? ev.clientX : br.left + br.width / 2) - lr.left;
    const cy = ((ev && ev.clientY) ? ev.clientY : br.top + br.height / 2) - lr.top;
    const sp = document.createElement("span");
    sp.className = "cs-heart";
    sp.textContent = "♥";
    sp.style.left = cx.toFixed(1) + "px";
    sp.style.top = (cy - 10).toFixed(1) + "px";
    layer.appendChild(sp);
    setTimeout(() => { try { sp.remove(); } catch (e) {} }, 1000);
  }
  function popLikeHeart(btnEl) {
    if (!btnEl || !document.body) return;
    const br = btnEl.getBoundingClientRect();
    const sp = document.createElement("span");
    sp.className = "cs-heart";
    sp.textContent = "♥";
    sp.style.position = "fixed";
    sp.style.left = (br.left + br.width / 2).toFixed(1) + "px";
    sp.style.top = (br.top + br.height / 2 - 8).toFixed(1) + "px";
    sp.style.fontSize = "20px";
    sp.style.zIndex = "9999";
    document.body.appendChild(sp);
    setTimeout(() => { try { sp.remove(); } catch (e) {} }, 1000);
  }
  function openCatPostcard(kind, id) {
    const scr = document.getElementById("postcardScreen");
    const ttl = document.getElementById("postcardTitle");
    const img = document.getElementById("postcardImg");
    const def = kind === "item" ? CAT_ITEM_BY_ID[id] : CAT_BY_ID[id];
    if (!def) return;
    if (ttl) ttl.textContent = kind === "item" ? `🖼️ 용품 엽서 · ${def.name}` : `🖼️ 고양이 엽서 · ${def.name}`;
    if (img) { img.src = kind === "item" ? catItemPostcardUrl(id) : catPostcardUrl(id); img.alt = def.name + " 수채화 엽서"; }
    if (scr) scr.classList.add("open");
  }
  function openCatShelter() {
    _shelterVisit = null;
    closeCatRoomPicker();
    renderCatShelter();
    document.getElementById("catShelterScreen")?.classList.add("open");
    _catRoomOpen = true;
    _catRoomLastT = (typeof performance !== "undefined" ? performance.now() : Date.now());
    if (_catRoomRaf) cancelAnimationFrame(_catRoomRaf);
    _catRoomRaf = requestAnimationFrame(catWalkerTick);
    try { refreshMarketPayouts(); } catch (e) {}
    try { if (typeof syncHomeLivePresence === "function") syncHomeLivePresence(); } catch (e) {} // v531: 🏠 우리집 live(mode:"home") 동기화
  }
  function closeCatShelter() {
    closeCatRoomPicker();
    document.getElementById("catShelterScreen")?.classList.remove("open");
    _catRoomOpen = false;
    _shelterVisit = null;
    if (_catRoomRaf) { cancelAnimationFrame(_catRoomRaf); _catRoomRaf = 0; }
    try { if (typeof syncHomeLivePresence === "function") syncHomeLivePresence(); } catch (e) {} // v531: 🏠 우리집 live(mode:"home") 동기화
  }

  // =====================================================================
  // v530: 🐠 수족관 (고양이방 1:1 대응 — 배경 10종 · 물고기 24종(등급 없음) · 장식 10종
  //       · Lv.1~10 업그레이드/수조 변경 · 도감 · 구경/좋아요/자랑 · 피해반사(상수))
  // =====================================================================
  // 수조 장식 10종 고정 배치: 하단 모래 바닥(bottom 2~20%) · 겹침 0 · 중앙 유영 공간 최대 확보
  //   left = 중심 x(%), bottom = 바닥 기준 거리(%), w = 스테이지 폭 대비 너비(%)
  const AQ_DECO_SPOTS = {
    1:  { left: 5.5,  bottom: 12,   w: 4.2 },   // 기포기 (세로로 긴 기포 기둥)
    2:  { left: 15.5, bottom: 3,    w: 10.0 },  // 산호 바위
    3:  { left: 29.5, bottom: 3,    w: 12.5 },  // 미니 침몰선
    4:  { left: 43.0, bottom: 3,    w: 8.5 },   // 보물상자
    5:  { left: 54.5, bottom: 3,    w: 8.5 },   // 수초 숲
    6:  { left: 63.5, bottom: 2,    w: 6.0 },   // 조개껍데기
    7:  { left: 72.0, bottom: 3,    w: 6.2 },   // 모아이 석상
    8:  { left: 82.5, bottom: 20,   w: 10.5 },  // LED 조명 바 (수조 위쪽 조명)
    9:  { left: 92.5, bottom: 2,    w: 7.2 },   // 진주 조개
    10: { left: 45.0, bottom: 19.5, w: 10.0 },  // 유리 다리 (뒤쪽 다리)
  };
  const AQ_ANCESTOR_W = 30; // v644: 👑 시조의 물고기 몸집(% · 수조 폭 기준) — 기존 21% → 30% (대물 15.5%의 약 2배 · CSS .aq-ancestor width와 동일)
  const AQ_ANCESTOR_SPEED = 2.8; // v644: 🐟 일반 물고기(4.6~7.3)보다 느린 위엄 있는 유영 (%/초 · 경계 반전은 일반 물고기와 동일)
  // 대물 4종(고래상어·만타가오리·해룡·황금 비단잉어)은 일반보다 1.4배 크게 · 갈치(7)는 길어서 1.3배
  function aqFishWidthPct(id) {
    if (id >= 21 && id <= 24) return 15.5;
    if (id === 7) return 14.5;
    return 11.0;
  }
  // 수조 방 Lv.1~10 — 가격·레벨 구조는 SHELTER_ROOMS 와 1:1 동일 (0 / 100만 / 200만 / 500만 / 1,200만 / 1,500만 / 2,000만 / 2,500만 / 3,000만 / 3,500만 · 총 145,000,000G)
  const AQUARIUM_ROOMS = [
    { lv: 1,  name: "낡은 플라스틱 어항",   nameEn: "Shabby Plastic Tank",           cost: 0 },
    { lv: 2,  name: "소박한 유리 어항",     nameEn: "Humble Glass Tank",             cost: 1000000 },
    { lv: 3,  name: "아늑한 원목 수초항",   nameEn: "Cozy Wooden Plant Tank",        cost: 2000000 },
    { lv: 4,  name: "통창 리프 수족관",     nameEn: "Sunlit Reef Aquarium",          cost: 5000000 },
    { lv: 5,  name: "초호화 아쿠아팰리스",  nameEn: "Luxury Aqua Palace",            cost: 12000000 },
    { lv: 6,  name: "천공 구름바다",        nameEn: "Sky Cloud Ocean",               cost: 15000000 },
    { lv: 7,  name: "심해 발광 수조",       nameEn: "Deep-Sea Glow Tank",            cost: 20000000 },
    { lv: 8,  name: "수정 대성당 리프",     nameEn: "Crystal Cathedral Reef",        cost: 25000000 },
    { lv: 9,  name: "은하수 성운 오션",     nameEn: "Galaxy Nebula Ocean",           cost: 30000000 },
    { lv: 10, name: "별자리 황금 대수족관", nameEn: "Celestial Golden Grand Aquarium", cost: 35000000 },
  ];
  const AQUARIUM_ROOM_MAX_LV = 10;
  function normAquariumLv(v) {
    const n = Math.floor(Number(v) || 1);
    return Math.max(1, Math.min(AQUARIUM_ROOM_MAX_LV, n));
  }
  function normAquariumRoomView(view, unlockedLv) {
    const max = normAquariumLv(unlockedLv);
    const n = Math.floor(Number(view) || 0);
    return Math.max(1, Math.min(max, n || max));
  }
  function getAquariumLv() { return normAquariumLv(meta && meta.aquariumLv); }
  function getAquariumRoomView() { return normAquariumRoomView(meta && meta.aquariumRoomView, getAquariumLv()); }
  function aqRoomInfo(lv) { return AQUARIUM_ROOMS[normAquariumLv(lv) - 1] || AQUARIUM_ROOMS[0]; }
  function aqRoomName(lv) { return aqRoomInfo(lv).name; }
  function aqRoomNameEn(lv) { return aqRoomInfo(lv).nameEn || aqRoomInfo(lv).name; }
  function aqRoomDispName(lv) { return LANG === "en" ? aqRoomNameEn(lv) : aqRoomName(lv); }
  function aqRoomUrl(lv) { return `./assets/ws/aquarium/aq_lv${normAquariumLv(lv)}.jpg?v=${AQ_ASSET_V}`; }
  function aqUpgradeInfo(lv) {
    lv = normAquariumLv(lv);
    if (lv >= AQUARIUM_ROOM_MAX_LV) return { maxed: true, cost: 0, nextLv: lv, nextName: aqRoomDispName(lv) };
    const nx = AQUARIUM_ROOMS[lv]; // index lv = 다음 레벨(lv+1) 항목
    return { maxed: false, cost: nx.cost, nextLv: nx.lv, nextName: LANG === "en" ? nx.nameEn : nx.name };
  }
  let _aqSwimmers = [];
  let _aqRaf = 0;
  let _aqLastT = 0;
  let _aqOpen = false;
  // v543: 수족관 무대 크기 캐시 — 매 프레임 translate3d(px) 계산용 (0이면 tick에서 재조회 폴백)
  let _aqStageW = 0;
  let _aqStageH = 0;
  function cacheAqStageSize() {
    try {
      const el = document.getElementById("aqStage") || document.getElementById("aqFish");
      if (!el) return false;
      const w = el.clientWidth || 0;
      const h = el.clientHeight || 0;
      if (w > 0) _aqStageW = w;
      if (h > 0) _aqStageH = h;
      return _aqStageW > 0 && _aqStageH > 0;
    } catch (e) { return false; }
  }
  function aqFishTransform(f, by) {
    if (!(_aqStageW > 0 && _aqStageH > 0)) cacheAqStageSize();
    if (!(_aqStageW > 0 && _aqStageH > 0)) return "";
    const yy = (by == null ? f.y : by);
    const px = (f.x * 0.01) * _aqStageW;
    const py = (yy * 0.01) * _aqStageH;
    return `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scaleX(${f.dir})`;
  }
  let _aqVisit = null; // null = 내 수족관 | { nick, key, lv, viewLv, fish, aqItems, likes, likedToday, likedDate }
  let _aqLikeBusy = false;
  function isAqVisitLikedToday(visit) {
    if (!visit || !visit.likedToday) return false;
    return !visit.likedDate || visit.likedDate === kstDateKey();
  }
  function updateAquariumGoldUI() {
    const g = Math.floor(Math.max(0, Number(meta && meta.gold) || 0)).toLocaleString();
    const a = document.getElementById("aqGoldTxt"); if (a) a.textContent = `${g}G`;
    const b = document.getElementById("aqRoomPickerGold"); if (b) b.textContent = `${g}G`;
  }
  // v570: 도감은 독립 팝업(#aqFishDexScreen · #aqItemDexScreen)으로 분리 — 버튼 라벨만 언어에 맞게 동기화
  function syncAqDexBtn() {
    const en = (typeof LANG !== "undefined" && LANG === "en");
    const fb = document.getElementById("aqFishDexBtn");
    if (fb) fb.textContent = en ? "🐟 My Fish" : "🐟 내 물고기 보기";
    const ib = document.getElementById("aqItemDexBtn");
    if (ib) ib.textContent = en ? "🏺 Decor Collection" : "🏺 장식 컬렉션";
  }
  function renderAquarium() {
    const visit = _aqVisit;
    const en = LANG === "en";
    const unlockedLv = visit ? normAquariumLv(visit.lv) : getAquariumLv();
    const lv = visit ? normAquariumRoomView(visit.viewLv, visit.lv) : getAquariumRoomView();
    const countFish = (id) => visit ? Math.max(0, Math.floor(Number(visit.fish && visit.fish[id]) || 0)) : fishCountOf(id);
    const countItem = (id) => visit ? Math.max(0, Math.floor(Number(visit.aqItems && visit.aqItems[id]) || 0)) : aqItemCountOf(id);
    let uf = 0, ui = 0;
    for (let i = 1; i <= AQ_FISH_MAX; i++) if (countFish(i) > 0) uf++;
    for (let i = 1; i <= AQ_ITEM_MAX; i++) if (countItem(i) > 0) ui++;
    // 배경 수조 (Lv.1~10 · 적용 중인 수조 기준)
    const roomImg = document.getElementById("aqRoomImg");
    if (roomImg) {
      const src = aqRoomUrl(lv);
      if (roomImg.getAttribute("src") !== src) roomImg.setAttribute("src", src);
      roomImg.alt = en ? (visit ? `${visit.nick}'s aquarium` : "My aquarium") : (visit ? `${visit.nick}님의 수족관` : "나의 수족관");
    }
    const ttlEl = document.getElementById("aqTitleTxt");
    if (ttlEl) ttlEl.textContent = visit
      ? (en ? `🐠 ${visit.nick}'s Aquarium` : `🐠 ${visit.nick}님의 수족관`)
      : (en ? "🐠 My Aquarium" : "🐠 나의 수족관");
    const goldRow = document.getElementById("aqGoldRow");
    if (goldRow) goldRow.style.display = visit ? "none" : "flex";
    updateAquariumGoldUI();
    const goldLbl = document.getElementById("aqGoldLbl");
    if (goldLbl) goldLbl.textContent = en ? "Gold:" : "보유 골드:";
    const badgeEl = document.getElementById("aqRoomBadge");
    if (badgeEl) {
      const bestTag = (!visit && lv < unlockedLv)
        ? ` <span class="aq-badge-best">${en ? `(max Lv.${unlockedLv})` : `(최고 Lv.${unlockedLv})`}</span>`
        : "";
      badgeEl.innerHTML = `🌊 Lv.${lv} ${escHtml(aqRoomDispName(lv))}${bestTag}`;
    }
    const chgBtn = document.getElementById("aqChangeRoomBtn");
    if (chgBtn) chgBtn.style.display = visit ? "none" : "";
    const aqMktBtn = document.getElementById("aqMarketBtn"); // v532: 🏷️ 거래소 거래 동선 (구경 모드 숨김)
    if (aqMktBtn) aqMktBtn.style.display = visit ? "none" : "";
    const buffEl = document.getElementById("aqBuff");
    if (buffEl) {
      buffEl.textContent = visit
        ? (en ? `🐟 Fish ${uf}/24 · 🏺 Deco ${ui}/10 · Visiting` : `🐟 물고기 ${uf}/24 · 🏺 장식 ${ui}/10 · 구경 모드`)
        : (en ? `🐠 Damage Reflect +${aqReflectPct()}% (Fish ${uf}/24 · Deco ${ui}/10 · Ranked excluded)`
              : `🐠 피해반사 +${aqReflectPct()}% (물고기 ${uf}/24 · 장식 ${ui}/10 · 랭크 제외)`);
    }
    // 모드별 버튼 표시/라벨 (방문 모드에서는 업그레이드·수조 변경·자랑하기 숨김)
    const ownRow = document.getElementById("aqOwnRow");
    const visitRow = document.getElementById("aqVisitRow");
    const upBtn = document.getElementById("aqUpgradeBtn");
    const shareBtn = document.getElementById("aqShareBtn");
    const likeBtn = document.getElementById("aqLikeBtn");
    if (ownRow) ownRow.style.display = visit ? "none" : "flex";
    if (visitRow) visitRow.style.display = visit ? "flex" : "none";
    if (shareBtn) shareBtn.style.display = visit ? "none" : "";
    if (upBtn) {
      const info = aqUpgradeInfo(unlockedLv);
      if (info.maxed) {
        upBtn.textContent = `👑 ${en ? `Max Lv.${AQUARIUM_ROOM_MAX_LV}` : `최고 단계 (Lv.${AQUARIUM_ROOM_MAX_LV})`}`;
        upBtn.disabled = true;
        upBtn.style.opacity = "0.88";
        upBtn.style.cursor = "default";
        upBtn.style.borderColor = "rgba(253,224,71,0.9)";
        upBtn.style.background = "linear-gradient(180deg,#854d0e,#422006)";
        upBtn.style.color = "#fef3c7";
      } else {
        upBtn.textContent = `⬆️ ${en ? `Upgrade (${info.cost.toLocaleString()}G)` : `업그레이드 (${info.cost.toLocaleString()}G)`}`;
        upBtn.disabled = false;
        upBtn.style.opacity = "1";
        upBtn.style.cursor = "pointer";
        upBtn.style.borderColor = "rgba(125,211,252,0.8)";
        upBtn.style.background = "linear-gradient(180deg,#0369a1,#075985)";
        upBtn.style.color = "#f0f9ff";
      }
    }
    if (likeBtn && visit) {
      const likedNow = isAqVisitLikedToday(visit);
      likeBtn.textContent = likedNow
        ? (en ? `❤️ Liked today (${visit.likes})` : `❤️ 오늘 좋아요 완료 (${visit.likes})`)
        : (en ? `❤️ Like (${visit.likes})` : `❤️ 좋아요 (${visit.likes})`);
      likeBtn.disabled = false;
      likeBtn.style.opacity = likedNow ? "0.82" : "1";
      likeBtn.style.cursor = likedNow ? "default" : "pointer";
    }
    // v570: 독립 팝업(내 물고기 · 장식 컬렉션)이 열려 있으면 새 데이터로 재렌더
    if (isAqDexOpen()) renderAqDex();
    syncAqDexBtn();
    // 장식 10종 고정 배치 (하단 모래 바닥)
    const decoEl = document.getElementById("aqDecos");
    if (decoEl) {
      decoEl.innerHTML = AQ_ITEM_LIST.filter(it => countItem(it.id) > 0).map(it => {
        const sp = AQ_DECO_SPOTS[it.id] || { left: 50, bottom: 4, w: 8 };
        const nm = fishAqName(it);
        return `<button type="button" class="aq-deco" data-aq-deco="${it.id}" title="${escHtml(nm)}" aria-label="${escHtml(nm)}" style="left:${(sp.left - sp.w / 2).toFixed(2)}%;bottom:${sp.bottom}%;width:${sp.w}%;"><img src="${aqItemSpriteUrl(it.id)}" alt="${escHtml(nm)}" draggable="false" /></button>`;
      }).join("");
      decoEl.querySelectorAll("[data-aq-deco]").forEach(b => {
        b.addEventListener("click", (ev) => {
          ev.stopPropagation();
          const id = Number(b.getAttribute("data-aq-deco"));
          const def = AQ_ITEM_BY_ID[id];
          if (!def) return;
          const n = countItem(id);
          showToast(`🏺 ${fishAqName(def)} ×${n}`);
        });
      });
    }
    // 물고기 24종 — 보유 어종이 수조 안을 좌우로 유영 (종당 최대 3마리 · 전체 36마리 상한)
    const fishEl = document.getElementById("aqFish");
    if (fishEl) fishEl.innerHTML = "";
    _aqSwimmers = [];
    const shown = [];
    for (let id = 1; id <= AQ_FISH_MAX; id++) if (countFish(id) > 0) shown.push(id);
    for (let round = 2; round <= 3; round++) {
      for (let id = 1; id <= AQ_FISH_MAX; id++) {
        if (countFish(id) >= round && shown.length < 36) shown.push(id);
      }
    }
    if (fishEl) {
      cacheAqStageSize();
      shown.forEach((id, idx) => {
        const w = aqFishWidthPct(id);
        const im = document.createElement("img");
        im.className = "aq-fish";
        im.src = fishSpriteUrl(id);
        im.alt = fishAqName(FISH_BY_ID[id]) || "물고기";
        im.draggable = false;
        im.style.width = w.toFixed(1) + "%";
        const stag = idx % 5;
        const st = {
          el: im, id,
          x: shown.length === 1 ? 50 : 8 + ((idx * 37) % 84),
          y: 12 + ((idx * 23) % 42), // 12% ~ 53% (장식 위 수영 영역)
          dir: (idx % 2 === 0) ? 1 : -1,
          speed: (id >= 21 && id <= 24 ? 3.4 : 4.6) + ((idx * 7) % 5) * 0.55,
          phase: idx * 1.37,
          bobAmp: 1.1 + (idx % 4) * 0.35,
          bobSpeed: 1.4 + (idx % 3) * 0.35,
          yv: (((idx % 3) - 1) || 1) * 0.65,
          minY: 8 + stag * 1.5,
          maxY: 34 + stag * 5.2,
        };
        // v543: left/top은 0 고정, 위치는 GPU translate3d로만 갱신
        im.style.left = "0";
        im.style.top = "0";
        im.style.transform = `translate3d(0px, 0px, 0) translate(-50%, -50%) scaleX(${st.dir})`;
        fishEl.appendChild(im);
        const initTf = aqFishTransform(st);
        if (initTf) im.style.transform = initTf;
        _aqSwimmers.push(st);
      });
    }
    const hintEl = document.getElementById("aqEmptyHint");
    if (hintEl) {
      hintEl.style.display = uf === 0 ? "block" : "none";
      hintEl.textContent = en ? "No fish swimming yet · Fishing mode coming soon!" : "아직 헤엄치는 물고기가 없어요 · 낚시 모드 준비 중!";
    }
    const tipEl = document.getElementById("aqTip");
    if (tipEl) tipEl.textContent = visit
      ? (en ? "Visiting mode · Send a ❤️ like once a day" : "구경 모드 · 하루 한 번 ❤️ 좋아요를 전해 보세요")
      : (en ? "Fish swim gently · Check Damage Reflect in My Fish" : "물고기가 유유히 헤엄쳐요 · 내 물고기 보기에서 피해반사를 확인하세요");
    // v567: 👑 시조의 물고기 — 24/24 풀컬렉션 해금 시 수조 안을 위엄 있게 유영 (전시·명예 전용 · 스탯 0)
    // v644: 🐟 일반 물고기와 같은 스위머(_aqSwimmers · aqFishTick)로 자유 유영 · 몸집 21% → 30% 확대 (왕관·후광 유지)
    const ancEl = document.getElementById("aqAncestor");
    if (ancEl) {
      ancEl.style.display = (uf >= 24) ? "block" : "none";
      const ancImg = document.getElementById("aqAncestorImg");
      if (ancImg) ancImg.alt = en ? "Ancestor Fish" : "시조의 물고기";
      if (uf >= 24) {
        // v644: y 34~46 — 30% 몸집(53.3% 높이)이 수조 위·아래로 잘리지 않고 왕관(top -12%)까지 늘 수조 안에 보이는 밴드
        const aw = AQ_ANCESTOR_W;
        const st = {
          el: ancEl, id: 0, ancestor: true,
          x: 30, y: 36, dir: 1,
          speed: AQ_ANCESTOR_SPEED,
          phase: 0, bobAmp: 1.2, bobSpeed: 0.85, yv: 0.45,
          minY: 34, maxY: 46, xMin: 17, xMax: 83,
          halfW: aw / 2, boxH: aw * 16 / 9,
        };
        ancEl.style.width = aw + "%";
        ancEl.style.left = "0";
        ancEl.style.top = "0";
        const initTf = aqFishTransform(st);
        if (initTf) ancEl.style.transform = initTf;
        _aqSwimmers.push(st);
      }
    }
  }
  function aqFishTick(now) {
    if (!_aqOpen) { _aqRaf = 0; return; }
    if (!(_aqStageW > 0 && _aqStageH > 0)) cacheAqStageSize();
    const W = _aqStageW > 0 ? _aqStageW : 0;
    const H = _aqStageH > 0 ? _aqStageH : 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - _aqLastT) / 1000 || 0.016));
    _aqLastT = now;
    for (const f of _aqSwimmers) {
      const xMin = (f.xMin != null) ? f.xMin : 4, xMax = (f.xMax != null) ? f.xMax : 96; // v644: 시조의 물고기는 큰 몸집(30%)만큼 안쪽 경계에서 반전 (일반 물고기 4~96 그대로)
      f.x += f.dir * f.speed * dt;
      if (f.x < xMin) { f.x = xMin; f.dir = 1; }
      else if (f.x > xMax) { f.x = xMax; f.dir = -1; }
      // 부드러운 상하 유영: 개체별 고도 밴드 안에서 천천히 표류 + 사인 bob
      f.y += f.yv * dt;
      if (f.y < f.minY) { f.y = f.minY; f.yv = Math.abs(f.yv || 0.6); }
      else if (f.y > f.maxY) { f.y = f.maxY; f.yv = -Math.abs(f.yv || 0.6); }
      if (Math.random() < 0.004) f.yv = (Math.random() - 0.5) * 1.8;
      f.phase += dt * f.bobSpeed;
      const by = f.y + Math.sin(f.phase) * f.bobAmp;
      // v543: 레이아웃(left/top) 대신 GPU transform만 갱신 (60fps)
      if (W > 0 && H > 0) {
        const px = (f.x * 0.01) * W;
        const py = (by * 0.01) * H;
        f.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%) scaleX(${f.dir})`;
      }
    }
    _aqRaf = requestAnimationFrame(aqFishTick);
  }
  // v543: 무대 크기 변경(회전·리사이즈) 시 캐시 갱신
  try {
    window.addEventListener("resize", () => { if (_aqOpen) cacheAqStageSize(); });
    if (window.visualViewport && window.visualViewport.addEventListener) {
      window.visualViewport.addEventListener("resize", () => { if (_aqOpen) cacheAqStageSize(); });
    }
  } catch (e) {}
  const AQ_DEX_SCREENS = ["aqFishDexScreen", "aqItemDexScreen"];
  function isAqDexOpen(which) {
    if (which === "fish") return !!document.getElementById("aqFishDexScreen")?.classList.contains("open");
    if (which === "item") return !!document.getElementById("aqItemDexScreen")?.classList.contains("open");
    return AQ_DEX_SCREENS.some(id => document.getElementById(id)?.classList.contains("open"));
  }
  function renderAqDex() {
    const visit = _aqVisit;
    const en = LANG === "en";
    const countFish = (id) => visit ? Math.max(0, Math.floor(Number(visit.fish && visit.fish[id]) || 0)) : fishCountOf(id);
    const countItem = (id) => visit ? Math.max(0, Math.floor(Number(visit.aqItems && visit.aqItems[id]) || 0)) : aqItemCountOf(id);
    let uf = 0, ui = 0;
    for (let i = 1; i <= AQ_FISH_MAX; i++) if (countFish(i) > 0) uf++;
    for (let i = 1; i <= AQ_ITEM_MAX; i++) if (countItem(i) > 0) ui++;
    // v570: 🐟 내 물고기 팝업 헤더 (구경 중에는 상대 닉네임 표시)
    const ft = document.getElementById("aqFishDexTitle");
    if (ft) ft.textContent = visit
      ? (en ? `🐟 ${visit.nick}'s Fish (${uf}/24)` : `🐟 ${visit.nick}님의 물고기 (${uf}/24)`)
      : (en ? `🐟 My Fish (${uf}/24)` : `🐟 내 물고기 (${uf}/24)`);
    // v570: 🏺 장식 컬렉션 팝업 헤더 + 피해반사 보너스 안내
    const it = document.getElementById("aqItemDexTitle");
    if (it) it.textContent = visit
      ? (en ? `🏺 ${visit.nick}'s Decor (${ui}/10)` : `🏺 ${visit.nick}님의 장식 (${ui}/10)`)
      : (en ? `🏺 Decor Collection (${ui}/10)` : `🏺 장식 컬렉션 (${ui}/10)`);
    const refl = document.getElementById("aqDexItemReflect");
    if (refl) refl.textContent = visit
      ? (en ? `🐟 Fish ${uf}/24 · 🏺 Deco ${ui}/10 · Visiting` : `🐟 물고기 ${uf}/24 · 🏺 장식 ${ui}/10 · 구경 모드`)
      : (en ? `🐠 Damage Reflect +${aqReflectPct()}%` : `🐠 피해반사 +${aqReflectPct()}%`);
    const ffoot = document.getElementById("aqFishDexFoot");
    if (ffoot) ffoot.textContent = en ? "4×6 collection · Common 4.9% · Rare 0.49% (21–24 are 10× rarer)" : "4×6 컬렉션 · 일반 4.9% · 희귀 0.49% (21~24번 10배 희귀)";
    const ifoot = document.getElementById("aqItemDexFoot");
    if (ifoot) ifoot.textContent = en ? "2×5 collection · +0.1% Damage Reflect per decoration" : "2×5 컬렉션 · 장식 1종마다 피해반사 +0.1%";
    // 물고기 24종 — 4×6 그리드 (미보유 ??? · 보유 ×N · 누르면 이름/수량 토스트)
    const fg = document.getElementById("aqDexFishGrid");
    if (fg) {
      fg.innerHTML = FISH_LIST.map(f => {
        const n = countFish(f.id);
        const owned = n > 0;
        const shownName = owned ? fishAqName(f) : "???";
        return `<button type="button" class="aq-dex-card ${owned ? "owned" : "locked"}" data-aqdex-fish="${f.id}" ${owned ? "" : "disabled"} title="${escHtml(shownName)}${owned ? ` ×${n}` : (en ? " (not yet)" : " (미보유)")}">
          ${owned ? `<span class="aq-dex-cnt">×${n}</span>` : ""}
          ${isRareSpeciesId(f.id) ? `<span class="aq-dex-rare">${T("희귀", "RARE")}</span>` : ""}
          <span class="aq-dex-pic"><img class="sprite" src="${fishSpriteUrl(f.id)}" alt="" draggable="false" loading="lazy" />${owned ? "" : `<span class="aq-dex-q">?</span>`}</span>
          <span class="aq-dex-name">${escHtml(shownName)}</span>
        </button>`;
      }).join("");
      fg.querySelectorAll("[data-aqdex-fish]").forEach(b => {
        b.addEventListener("click", () => {
          const id = Number(b.getAttribute("data-aqdex-fish"));
          const def = FISH_BY_ID[id];
          if (!def || countFish(id) <= 0) return;
          try { showToast(`🐟 ${fishAqName(def)} ×${countFish(id)}`); } catch (e) {}
        });
      });
    }
    // 장식 10종 — 2×5 그리드 (미보유 ??? · 보유 ×N + 피해반사 +0.1%)
    const ig = document.getElementById("aqDexItemGrid");
    if (ig) {
      ig.innerHTML = AQ_ITEM_LIST.map(x => {
        const n = countItem(x.id);
        const owned = n > 0;
        const shownName = owned ? fishAqName(x) : "???";
        return `<button type="button" class="aq-dex-card ${owned ? "owned" : "locked"}" data-aqdex-item="${x.id}" ${owned ? "" : "disabled"} title="${escHtml(shownName)}${owned ? ` ×${n}` : (en ? " (not yet)" : " (미보유)")}">
          ${owned ? `<span class="aq-dex-cnt">×${n}</span>` : ""}
          <span class="aq-dex-pic"><img class="sprite" src="${aqItemSpriteUrl(x.id)}" alt="" draggable="false" loading="lazy" />${owned ? "" : `<span class="aq-dex-q">?</span>`}</span>
          <span class="aq-dex-name">${escHtml(shownName)}</span>
          <span class="aq-dex-sub">${owned ? (en ? "Reflect +0.1%" : "피해반사 +0.1%") : (en ? "Not found" : "미발견")}</span>
        </button>`;
      }).join("");
      ig.querySelectorAll("[data-aqdex-item]").forEach(b => {
        b.addEventListener("click", () => {
          const id = Number(b.getAttribute("data-aqdex-item"));
          const def = AQ_ITEM_BY_ID[id];
          if (!def || countItem(id) <= 0) return;
          try { showToast(`🏺 ${fishAqName(def)} ×${countItem(id)}`); } catch (e) {}
        });
      });
    }
    try { ensureAncestorBaseline(); } catch (e) {}
    try { updateFishAncestorCard(visit ? (uf >= 24) : fishAncestorUnlocked()); } catch (e) {}
    try { updateFishAdoptBar(); } catch (e) {}
  }
  // v570: 독립 팝업 열기/닫기 — 한 번에 하나만 · ✕/배경 클릭은 팝업만 닫고 수족관은 유지
  function openAqDex(which) {
    const id = (which === "item") ? "aqItemDexScreen" : "aqFishDexScreen";
    closeAqDex();
    renderAqDex();
    document.getElementById(id)?.classList.add("open");
    try { cacheAqStageSize(); } catch (e) {}
    return true;
  }
  function closeAqDex() {
    for (const id of AQ_DEX_SCREENS) document.getElementById(id)?.classList.remove("open");
  }
  function toggleAqDex(which) {
    const id = (which === "item") ? "aqItemDexScreen" : "aqFishDexScreen";
    if (document.getElementById(id)?.classList.contains("open")) closeAqDex(); else openAqDex(which);
  }
  function openAquarium() {
    _aqVisit = null;
    closeAqRoomPicker();
    closeAqDex();
    renderAquarium();
    document.getElementById("aquariumModal")?.classList.add("open");
    cacheAqStageSize(); // v543: 모달 표시 후 무대 크기 캐시
    _aqOpen = true;
    _aqLastT = (typeof performance !== "undefined" ? performance.now() : Date.now());
    if (_aqRaf) cancelAnimationFrame(_aqRaf);
    _aqRaf = requestAnimationFrame(aqFishTick);
    try { if (typeof syncHomeLivePresence === "function") syncHomeLivePresence(); } catch (e) {} // v531: 🏠 우리집 live(mode:"home") 동기화
  }
  function closeAquarium() {
    closeAqRoomPicker();
    closeAqDex();
    document.getElementById("aquariumModal")?.classList.remove("open");
    _aqOpen = false;
    _aqVisit = null;
    _aqSwimmers = [];
    if (_aqRaf) { cancelAnimationFrame(_aqRaf); _aqRaf = 0; }
    try { if (typeof syncHomeLivePresence === "function") syncHomeLivePresence(); } catch (e) {} // v531: 🏠 우리집 live(mode:"home") 동기화
  }
  // --- v530: 수족관 공개 스냅샷 (/aquariums/{key}.json) · 좋아요 (/aquarium_likes/{key}) · 구경 ---
  const FB_AQUARIUMS_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/aquariums";
  const FB_AQUARIUM_LIKES_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/aquarium_likes";
  const AQ_SNAP_MIN_MS = 2000;
  let _lastAqSnapSig = "";
  let _lastAqSnapAt = 0;
  let _aqSnapTimer = 0;
  let _aqSnapSeq = 0;
  function pushAquariumSnapshot(force) {
    try {
      const nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
      // 게스트/익명 닉네임은 방문 불가라 스냅샷 생략. 랭킹 제외 닉네임(관리자·요로시쿠)은 랭킹과 별개로 수족관 방문은 가능하도록 그대로 저장한다.
      if ((typeof isGuestOrAnonNick === "function") ? isGuestOrAnonNick(nick) : (!nick || nick === "익명" || nick.toLowerCase() === "guest")) return false;
      if (typeof meta !== "object" || !meta) return false;
      const key = safeNickKey(nick);
      const lv = Math.max(1, Math.min(10, Math.floor(Number(meta.aquariumLv) || 1)));
      const viewLv = Math.max(1, Math.min(lv, Math.floor(Number(meta.aquariumRoomView) || lv)));
      // 스냅샷 형식: { nick, lv, viewLv, fish, aqItems, updatedAt }
      const payload = {
        nick,
        lv,
        viewLv,
        fish: normCatCountMap(meta.fish, AQ_FISH_MAX),
        aqItems: normCatCountMap(meta.aqItems, AQ_ITEM_MAX),
        updatedAt: Date.now(),
      };
      const sig = `${key}|${payload.lv}|${payload.viewLv}|${JSON.stringify(payload.fish)}|${JSON.stringify(payload.aqItems)}`;
      if (!force && sig === _lastAqSnapSig) return false;
      const now = Date.now();
      const wait = force ? 0 : (AQ_SNAP_MIN_MS - (now - _lastAqSnapAt));
      if (wait > 0) {
        if (!_aqSnapTimer) {
          _aqSnapTimer = setTimeout(() => { _aqSnapTimer = 0; pushAquariumSnapshot(false); }, wait);
        }
        return false;
      }
      if (_aqSnapTimer) { clearTimeout(_aqSnapTimer); _aqSnapTimer = 0; }
      _lastAqSnapSig = sig;
      _lastAqSnapAt = now;
      const snapSeq = ++_aqSnapSeq;
      // v364: 닉네임 소유권(PIN) 확인 후에만 공개 스냅샷 PUT — 실패 시 조용히 생략(다른 집사 수족관 덮어쓰기 방지)
      (async () => {
        try {
          const own = await verifyNickOwnership(nick);
          if (!own || !own.ok) {
            if (snapSeq === _aqSnapSeq && _lastAqSnapSig === sig) _lastAqSnapSig = "";
            return;
          }
          if (snapSeq !== _aqSnapSeq) return;
          await fetch(`${FB_AQUARIUMS_BASE}/${key}.json`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(Object.assign({}, payload, { updatedAt: Date.now() })),
          }).catch(() => {});
        } catch (e) {
          if (snapSeq === _aqSnapSeq && _lastAqSnapSig === sig) _lastAqSnapSig = "";
        }
      })();
      return true;
    } catch (e) { return false; }
  }
  async function fetchAqLikes(targetKey) {
    try {
      const res = await fetch(`${FB_AQUARIUM_LIKES_BASE}/${targetKey}/count.json`, { cache: "no-store" });
      if (!res.ok) return 0;
      const v = await res.json();
      return Math.max(0, Math.floor(Number(v) || 0));
    } catch (e) { return 0; }
  }
  async function hasAqLikedToday(targetKey, visitorNick) {
    try {
      const vk = `${safeNickKey(visitorNick)}_${kstDateKey()}`;
      const res = await fetch(`${FB_AQUARIUM_LIKES_BASE}/${targetKey}/voters/${encodeURIComponent(vk)}.json`, { cache: "no-store" });
      if (!res.ok) return false;
      const v = await res.json();
      return !!(v && typeof v === "object");
    } catch (e) { return false; }
  }
  async function bumpAqLikeCount(targetKey) {
    const url = `${FB_AQUARIUM_LIKES_BASE}/${targetKey}/count.json`;
    for (let attempt = 0; attempt < 4; attempt++) {
      const g = await fetch(url, { headers: { "X-Firebase-ETag": "true" }, cache: "no-store" });
      if (!g.ok) return null;
      const etag = g.headers.get("ETag");
      const cur = await g.json();
      const curN = Math.max(0, Math.floor(Number(cur) || 0));
      const nextN = curN + 1;
      const headers = { "Content-Type": "application/json" };
      if (etag) headers["If-Match"] = etag;
      const p = await fetch(url, { method: "PUT", headers, body: JSON.stringify(nextN) });
      if (p.status === 200 || p.ok) return nextN;
      if (p.status === 412) continue;
      return null;
    }
    return null;
  }
  async function openAquariumVisit(nickRaw) {
    const targetNick = String(nickRaw || "").trim();
    if (!targetNick || targetNick === "익명" || targetNick.toLowerCase() === "guest") {
      showToast(LANG === "en" ? "This keeper's aquarium can't be visited!" : "구경할 수 없는 집사예요!");
      return false;
    }
    const me = marketNick();
    if (me && me.toLowerCase() === targetNick.toLowerCase()) { openAquarium(); return true; }
    const key = safeNickKey(targetNick);
    try {
      // 공개 수족관 스냅샷(/aquariums) 먼저 조회 → 없으면 PIN 클라우드 저장(/saves)으로 폴백
      const [snapRes, likes] = await Promise.all([
        fetch(`${FB_AQUARIUMS_BASE}/${key}.json`, { cache: "no-store" }).catch(() => null),
        fetchAqLikes(key),
      ]);
      let snap = null;
      if (snapRes && snapRes.ok) {
        try { const s = await snapRes.json(); if (s && typeof s === "object") snap = s; } catch (e) {}
      }
      let lv = 1, viewLv = 1, fish = {}, aqItems = {};
      if (snap) {
        // 스냅샷: { nick, lv, viewLv, fish, aqItems, updatedAt }
        lv = normAquariumLv(snap.lv != null ? snap.lv : snap.aquariumLv);
        viewLv = normAquariumRoomView(snap.viewLv != null ? snap.viewLv : snap.aquariumRoomView, lv);
        fish = normCatCountMap(snap.fish, AQ_FISH_MAX);
        aqItems = normCatCountMap(snap.aqItems, AQ_ITEM_MAX);
      } else {
        const saveRes = await fetch(`${FB_SAVES_BASE}/${key}.json`, { cache: "no-store" });
        if (!saveRes.ok) throw new Error("save " + saveRes.status);
        let save = null;
        try { save = await saveRes.json(); } catch (e) {}
        if (!save || typeof save !== "object") {
          showToast(LANG === "en" ? `⚠️ Couldn't find ${targetNick}'s aquarium.` : `⚠️ ${targetNick}님의 수족관을 찾을 수 없어요.`);
          return false;
        }
        // 공개 표시용 정보만 사용 (pinHash·골드 등 사설 필드는 읽지도 저장하지도 않음)
        lv = normAquariumLv(save.aquariumLv);
        viewLv = normAquariumRoomView(save.aquariumRoomView, lv);
        fish = normCatCountMap(save.fish, AQ_FISH_MAX);
        aqItems = normCatCountMap(save.aqItems, AQ_ITEM_MAX);
      }
      const likedToday = me ? await hasAqLikedToday(key, me) : false;
      _aqVisit = { nick: targetNick, key, lv, viewLv, fish, aqItems, likes: Math.max(0, Math.floor(Number(likes) || 0)), likedToday, likedDate: kstDateKey() };
      closeAqRoomPicker();
      closeAqDex();
      renderAquarium();
      document.getElementById("aquariumModal")?.classList.add("open");
      cacheAqStageSize(); // v543: 모달 표시 후 무대 크기 캐시
      _aqOpen = true;
      _aqLastT = (typeof performance !== "undefined" ? performance.now() : Date.now());
      if (_aqRaf) cancelAnimationFrame(_aqRaf);
      _aqRaf = requestAnimationFrame(aqFishTick);
      try { if (typeof syncHomeLivePresence === "function") syncHomeLivePresence(); } catch (e) {} // v531: 🏠 우리집 live(mode:"home") 동기화
      return true;
    } catch (e) {
      showToast(LANG === "en" ? "Something went wrong while visiting. Please try again." : "방문 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.");
      return false;
    }
  }
  async function aqSendLike() {
    if (!_aqVisit) return false;
    if (_aqLikeBusy) return false;
    const en = LANG === "en";
    const target = _aqVisit;
    const me = marketNick();
    if (!me) { showToast(en ? "Enter a nickname to leave a like!" : "닉네임을 입력해야 좋아요를 누를 수 있어요!"); return false; }
    if (me.toLowerCase() === String(target.nick).toLowerCase()) { showToast(en ? "You can't like your own aquarium!" : "내 수족관에는 좋아요를 누를 수 없어요!"); return false; }
    if (isAqVisitLikedToday(target)) { showToast(en ? `❤️ Already liked today! (${target.likes})` : `❤️ 오늘은 이미 좋아요를 눌렀어요! (${target.likes})`); return false; }
    _aqLikeBusy = true;
    try {
      const dateKey = kstDateKey();
      const vk = `${safeNickKey(me)}_${dateKey}`;
      const voterUrl = `${FB_AQUARIUM_LIKES_BASE}/${target.key}/voters/${encodeURIComponent(vk)}.json`;
      // 1) 다른 기기에서 이미 눌렀는지 서버 기록 확인 (하루 1회 잠금)
      const g = await fetch(voterUrl, { headers: { "X-Firebase-ETag": "true" }, cache: "no-store" });
      if (g.ok) {
        const curV = await g.json();
        if (curV && typeof curV === "object") {
          target.likedToday = true;
          target.likedDate = dateKey;
          renderAquarium();
          showToast(en ? `❤️ Already liked today! (${target.likes})` : `❤️ 오늘은 이미 좋아요를 눌렀어요! (${target.likes})`);
          return false;
        }
      }
      // 2) 카운트 안전 증가 (ETag 조건부 PUT · 412 시 재시도)
      const nextCount = await bumpAqLikeCount(target.key);
      if (nextCount == null) { showToast(en ? "Like failed. Please try again." : "좋아요 처리에 실패했어요. 잠시 후 다시 시도해 주세요."); return false; }
      // 3) 방문자 기록 저장 (visitorKey_KST날짜 → 같은 날 중복 불가)
      try {
        await fetch(voterUrl, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ by: me, ts: Date.now(), date: dateKey }),
        });
      } catch (e) {}
      target.likes = nextCount;
      target.likedToday = true;
      target.likedDate = dateKey;
      try { if (window._aquariumLikes && typeof window._aquariumLikes === "object") window._aquariumLikes[target.key] = nextCount; } catch (e) {} // v606: 컬렉션 랭킹 ❤️ 즉시 반영
      renderAquarium();
      try { popLikeHeart(document.getElementById("aqLikeBtn")); } catch (e) {}
      try { if (typeof sfx !== "undefined" && sfx.taliOk) sfx.taliOk(); } catch (e) {}
      try { triggerJuice("success", document.getElementById("aqLikeBtn")); } catch (e) {}
      showToast(en ? `❤️ Liked! ${target.nick}'s Aquarium (${nextCount})` : `❤️ 좋아요! ${target.nick}님의 수족관 (${nextCount})`);
      return true;
    } catch (e) {
      showToast(en ? "An error occurred while liking." : "좋아요 처리 중 오류가 발생했어요.");
      return false;
    } finally { _aqLikeBusy = false; }
  }
  // --- v530: 📣 내 수족관 자랑하기 — 전체 채팅(FB_CHAT_URL) 공유 ---
  let _aqShareBusy = false;
  function buildAquariumShareCaption(info) {
    info = info || {};
    const en = LANG === "en";
    const nick = String(info.nick || (en ? "Guest" : "익명"));
    const lv = normAquariumLv(info.lv);
    const fish = Math.max(0, Math.floor(Number(info.fish) || 0));
    const items = Math.max(0, Math.floor(Number(info.items) || 0));
    const pct = String(info.pct != null ? info.pct : aqReflectPct());
    return en
      ? `🐠 ${nick}'s Aquarium · Lv.${lv} ${aqRoomDispName(lv)} · Fish ${fish}/24 · Deco ${items}/10 · Damage Reflect +${pct}%`
      : `🐠 ${nick}님의 수족관 · Lv.${lv} ${aqRoomDispName(lv)} · 물고기 ${fish}/24 · 장식 ${items}/10 · 피해반사 +${pct}%`;
  }
  async function shareMyAquarium() {
    if (_aqVisit) return false;
    if (_aqShareBusy) return false;
    const en = LANG === "en";
    const nick = marketNick() || (en ? "Guest" : "익명");
    const lv = getAquariumRoomView();
    const caption = buildAquariumShareCaption({ nick, lv, fish: uniqueFishCount(), items: uniqueAqItemCount(), pct: aqReflectPct() });
    const nowMs = Date.now();
    if (nowMs - _chatLastSend < 3000) {
      showToast(en ? "Slow down: try again in 3 seconds." : "도배 방지: 3초 뒤에 다시 시도해 주세요.");
      return false;
    }
    _aqShareBusy = true;
    try {
      _chatLastSend = nowMs;
      const nickForChat = (typeof getPlayerName === "function" && getPlayerName()) ? getPlayerName() : (en ? "Guest" : "익명");
      const msg = caption.slice(0, 80);
      await fetch(FB_CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nick: nickForChat, msg, ts: nowMs }),
      });
      try {
        const cur = Array.isArray(window._chatMsgs) ? window._chatMsgs.slice() : [];
        cur.push({ nick: nickForChat, msg, ts: nowMs });
        window._chatMsgs = cur.slice(-40);
        renderChatList();
      } catch (e) {}
      try { _chatSaveLastSeen(nowMs); _chatSetUnreadDot(false); } catch (e) {} // v559: 내가 보낸 메시지로는 레드닷이 뜨지 않게
      try { syncGlobalChat(); } catch (e) {}
      try { triggerJuice("success", document.getElementById("aqShareBtn")); } catch (e) {}
      showToast(en ? "📣 Shared your aquarium to the world chat!" : "📣 내 수족관을 전체 채팅에 자랑했어요!");
      return true;
    } catch (e) {
      showToast(en ? "Share failed. Please try again." : "자랑하기 전송에 실패했어요. 잠시 후 다시 시도해 주세요.");
      return false;
    } finally { _aqShareBusy = false; }
  }
  // --- v530: 🌊 수조 변경 · 업그레이드 피커 (#aqRoomPickerModal · Lv.1~10) ---
  function renderAqRoomPicker() {
    const grid = document.getElementById("aqRoomPickerGrid");
    if (!grid) return;
    const en = LANG === "en";
    const unlocked = getAquariumLv();
    const cur = getAquariumRoomView();
    const nowEl = document.getElementById("aqRoomPickerNow");
    if (nowEl) nowEl.textContent = `Lv.${cur} ${aqRoomDispName(cur)}`;
    const nowLbl = document.getElementById("aqRoomPickerNowLbl"); if (nowLbl) nowLbl.textContent = en ? "Equipped:" : "현재 적용:";
    const pickGoldLbl = document.getElementById("aqRoomPickerGoldLbl"); if (pickGoldLbl) pickGoldLbl.textContent = en ? "Gold:" : "보유 골드:";
    updateAquariumGoldUI();
    grid.innerHTML = AQUARIUM_ROOMS.map(room => {
      const lv = room.lv;
      const isUnlocked = lv <= unlocked;
      const isEquipped = lv === cur;
      const isNext = lv === unlocked + 1; // 다음 단계 = 업그레이드 가능(클릭 시 구매)
      const name = aqRoomDispName(lv);
      let sub;
      if (isEquipped) sub = en ? "✔ Equipped" : "✔ 적용 중";
      else if (isUnlocked) sub = en ? "Tap to equip" : "눌러서 적용";
      else if (isNext) sub = en ? `⬆️ Upgrade ${room.cost.toLocaleString()}G` : `⬆️ 업그레이드 ${room.cost.toLocaleString()}G`;
      else sub = `🔒 ${room.cost.toLocaleString()}G`;
      const cls = `aq-room-pick${isEquipped ? " equipped" : ""}${isUnlocked ? "" : (isNext ? " next" : " locked")}`;
      return `<button type="button" class="${cls}" data-aq-room-pick="${lv}" ${(!isUnlocked && !isNext) ? "disabled aria-disabled=\"true\"" : ""} aria-pressed="${isEquipped ? "true" : "false"}" title="${escHtml(`Lv.${lv} ${name}`)}">
        <span class="aq-room-pick-pic"><img src="${aqRoomUrl(lv)}" alt="${escHtml(name)}" draggable="false" /></span>
        <span class="aq-room-pick-name">Lv.${lv} ${escHtml(name)}</span>
        <span class="aq-room-pick-sub">${escHtml(sub)}</span>
        ${isEquipped ? `<span class="aq-room-pick-badge">${en ? "Equipped" : "적용 중"}</span>` : ""}
        ${isUnlocked ? "" : `<span class="aq-room-pick-lock" aria-hidden="true">${isNext ? "⬆️" : "🔒"}</span>`}
      </button>`;
    }).join("");
    grid.querySelectorAll("[data-aq-room-pick]").forEach(b => {
      b.addEventListener("click", () => {
        const lv = Math.floor(Number(b.getAttribute("data-aq-room-pick")) || 0);
        if (!lv) return;
        if (lv <= getAquariumLv()) aqEquipRoom(lv);
        else if (lv === getAquariumLv() + 1) aqUpgrade();
        else showToast(en ? `🔒 Upgrade to Lv.${lv - 1} first!` : `🔒 Lv.${lv - 1} 수조부터 업그레이드해 주세요!`);
      });
    });
  }
  function openAqRoomPicker() {
    if (_aqVisit) return false; // 방문 모드에서는 내 수조 변경 불가
    renderAqRoomPicker();
    document.getElementById("aqRoomPickerModal")?.classList.add("open");
    return true;
  }
  function closeAqRoomPicker() {
    document.getElementById("aqRoomPickerModal")?.classList.remove("open");
  }
  function aqEquipRoom(lv) {
    if (_aqVisit) return false;
    const en = LANG === "en";
    const unlocked = getAquariumLv();
    lv = Math.floor(Number(lv) || 0);
    if (lv < 1 || lv > unlocked) { showToast(en ? `🔒 Locked tank! (Owned up to Lv.${unlocked})` : `🔒 아직 잠긴 수족관이에요! (Lv.${unlocked}까지 보유)`); return false; }
    const changed = (getAquariumRoomView() !== lv) || (meta.aquariumRoomView !== lv);
    meta.aquariumRoomView = lv;
    saveMetaLocal(); // 로컬 저장 + 공개 수족관 스냅샷 갱신(saveMetaLocal → pushAquariumSnapshot)
    pushMetaToCloud();
    renderAquarium();
    renderAqRoomPicker();
    if (changed) {
      try { triggerJuice("success", document.querySelector(`[data-aq-room-pick="${lv}"]`)); } catch (e) {}
      try { if (typeof sfx !== "undefined" && sfx.taliOk) sfx.taliOk(); } catch (e) {}
      showToast(en ? `🌊 Tank changed! Lv.${lv} ${aqRoomDispName(lv)}` : `🌊 수조 변경! Lv.${lv} ${aqRoomDispName(lv)}`);
    }
    closeAqRoomPicker();
    return true;
  }
  async function aqUpgrade() {
    if (_aqVisit) return false;
    const en = LANG === "en";
    const lv = getAquariumLv();
    const info = aqUpgradeInfo(lv);
    if (info.maxed) { showToast(en ? `👑 Already the max aquarium (Lv.${AQUARIUM_ROOM_MAX_LV})!` : `👑 이미 최고 단계(Lv.${AQUARIUM_ROOM_MAX_LV}) 수족관이에요!`); return false; }
    const cost = info.cost;
    const gold = Math.floor(Number(meta.gold) || 0);
    if (gold < cost) { showToast(en ? `Not enough gold! (Need: ${cost.toLocaleString()}G)` : `골드가 부족해요! (필요: ${cost.toLocaleString()}G)`); return false; }
    meta.gold = gold - cost;
    meta.aquariumLv = info.nextLv;
    meta.aquariumRoomView = info.nextLv; // 새로 해금한 수조를 자동 적용
    saveMetaLocal();
    pushMetaToCloud();
    updateAquariumGoldUI();
    renderAquarium();
    try { if (document.getElementById("aqRoomPickerModal")?.classList.contains("open")) renderAqRoomPicker(); } catch (e) {}
    try { triggerJuice("bigwin", document.getElementById("aqUpgradeBtn")); } catch (e) {}
    try { if (typeof sfx !== "undefined" && sfx.taliOk) sfx.taliOk(); } catch (e) {}
    showToast(en ? `🌊 Aquarium upgraded! Lv.${info.nextLv} ${info.nextName}` : `🌊 수족관 업그레이드! Lv.${info.nextLv} ${info.nextName}`);
    return true;
  }
  // v530: 수족관 KO/EN 라벨 일괄 갱신 (applyLang → updateAquariumLang)
  function updateAquariumLang() {
    const en = LANG === "en";
    const setT = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    setT("aqRoomPickerTitle", en ? "🌊 Aquarium · Tanks & Upgrade" : "🌊 수족관 · 수조 변경 · 업그레이드");
    setT("aqRoomPickerSub", en ? "Owned tanks can be switched freely · Cosmetic only (no stat effect)" : "보유한 수조는 언제든 자유롭게 바꿀 수 있어요 · 외형 전용 (능력치 효과 없음)");
    setT("aqRoomPickerTip", en ? "🔒 Tap the next tank to ⬆️ upgrade · Tap an owned tank to equip it" : "🔒 다음 단계 수조를 누르면 ⬆️ 업그레이드 · 보유한 수조를 누르면 바로 적용돼요");
    setT("aqChangeRoomBtn", en ? "🌊 Tanks" : "🌊 수조 변경");
    setT("aqShareBtn", en ? "📣 Share" : "📣 자랑하기");
    // v570: 🐟 내 물고기 보기 · 🏺 장식 컬렉션 버튼
    setT("aqFishDexBtn", en ? "🐟 My Fish" : "🐟 내 물고기 보기");
    setT("aqItemDexBtn", en ? "🏺 Decor Collection" : "🏺 장식 컬렉션");
    setT("aqMarketBtn", en ? "🏷️ Market" : "🏷️ 거래소"); // v532: 수족관 모달 거래소 버튼
    setT("aqExitBtn", en ? "🚪 Leave" : "🚪 나가기");
    setT("aqGoldLbl", en ? "Gold:" : "보유 골드:");
    setT("aqRoomPickerNowLbl", en ? "Equipped:" : "현재 적용:");
    setT("aqRoomPickerGoldLbl", en ? "Gold:" : "보유 골드:");
    if (document.getElementById("aqRoomPickerModal")?.classList.contains("open")) renderAqRoomPicker();
    if (document.getElementById("aquariumModal")?.classList.contains("open")) renderAquarium();
    if (isAqDexOpen()) renderAqDex();
    syncAqDexBtn();
  }

  // --- v529: 🏠 우리집 (4방 허브) 모달 — 내방 · 고양이방 · 수족관 · 서재 ---
  let _myHomeVisitNick = null; // null = 내 집, 문자열 = 다른 집사 집 방문
  function myHomeVisitNick() { return _myHomeVisitNick; }
  function isMyHomeOpen() { return !!document.getElementById("myHomeModal")?.classList.contains("open"); }
  function _setMyHomeTxt(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
  function _setMyHomeAria(id, txt) { const el = document.getElementById(id); if (el && el.setAttribute) el.setAttribute("aria-label", txt); }
  function updateMyHomeLang() {
    const en = (typeof LANG !== "undefined" && LANG === "en");
    const tn = _myHomeVisitNick;
    const titleEl = document.getElementById("myHomeTitle");
    // 방문 대상 닉네임은 textContent 로만 넣는다 (XSS 방지 — innerHTML 미사용)
    if (titleEl) titleEl.textContent = tn
      ? (en ? `🏠 ${tn}'s Home` : `🏠 ${tn}님의 우리집`)
      : (en ? "🏠 My Home" : "🏠 우리집");
    _setMyHomeTxt("myHomeSubtitle", en ? "Choose a room to visit" : "들어가 볼 방을 선택하세요");
    _setMyHomeTxt("myHomeMyRoomName", en ? "My Room" : "내방");
    _setMyHomeTxt("myHomeCatRoomName", en ? "Cat Room" : "고양이방");
    _setMyHomeTxt("myHomeAquariumName", en ? "Aquarium" : "수족관");
    _setMyHomeTxt("myHomeStudyName", en ? "Study" : "서재");
    _setMyHomeTxt("myHomeMyRoomBadge", en ? "Soon" : "출시예정");
    _setMyHomeTxt("myHomeAquariumLive", "LIVE"); // v530: 수족관 LIVE 오픈
    _setMyHomeTxt("myHomeStudyBadge", en ? "Soon" : "출시예정");
    _setMyHomeTxt("myHomeCatRoomLive", "LIVE");
    _setMyHomeTxt("myHomeCloseTxt", en ? "Close" : "닫기");
    _setMyHomeAria("myHomeCloseXBtn", en ? "Close" : "닫기");
    _setMyHomeAria("myHomeMyRoomBtn", en ? "My Room · Soon" : "내방 · 출시예정");
    _setMyHomeAria("myHomeCatRoomBtn", en ? "Cat Room" : "고양이방");
    _setMyHomeAria("myHomeAquariumBtn", en ? "Aquarium" : "수족관"); // v530: 수족관 LIVE
    _setMyHomeAria("myHomeStudyBtn", en ? "Study · Soon" : "서재 · 출시예정");
  }
  function openMyHome(targetNick) {
    const tn = String(targetNick == null ? "" : targetNick).trim();
    const me = marketNick();
    // 대상 없음 · 익명/게스트 · 내 닉네임(대소문자 무시)이면 내 집
    _myHomeVisitNick = (tn && tn !== "익명" && tn.toLowerCase() !== "guest" && !(me && me.toLowerCase() === tn.toLowerCase())) ? tn : null;
    updateMyHomeLang();
    document.getElementById("myHomeModal")?.classList.add("open");
    try { if (typeof syncHomeLivePresence === "function") syncHomeLivePresence(); } catch (e) {} // v531: 🏠 우리집 live(mode:"home") 동기화
    return true;
  }
  function openMyHomeVisit(targetNick) {
    const tn = String(targetNick == null ? "" : targetNick).trim();
    if (!tn || tn === "익명" || tn.toLowerCase() === "guest") {
      showToast((typeof LANG !== "undefined" && LANG === "en") ? "This keeper's home can't be visited!" : "구경할 수 없는 집사예요!");
      return false;
    }
    return openMyHome(tn);
  }
  function closeMyHome() {
    document.getElementById("myHomeModal")?.classList.remove("open");
    try { if (typeof syncHomeLivePresence === "function") syncHomeLivePresence(); } catch (e) {} // v531: 🏠 우리집 live(mode:"home") 동기화
  }
  function myHomeToastSoon(roomKo, roomEn) {
    const en = (typeof LANG !== "undefined" && LANG === "en");
    showToast(en ? `🚧 [${roomEn}] coming soon!` : `🚧 [${roomKo}] 출시예정이에요!`);
  }
  function enterMyHomeCatRoom() {
    const tn = _myHomeVisitNick;
    closeMyHome();
    if (tn) { try { openCatShelterVisit(tn); } catch (e) {} }
    else openCatShelter();
  }
  // v530: 🏠 우리집 → 🐠 수족관 (내 집 / 방문 공용)
  function enterMyHomeAquarium() {
    const tn = _myHomeVisitNick;
    closeMyHome();
    if (tn) { try { openAquariumVisit(tn); } catch (e) {} }
    else openAquarium();
  }

  // --- v462: 🏠 고양이집 변경 (구매한 Lv.1~10 집을 자유롭게 골라 적용 · 외형 전용) ---
  function renderCatRoomPicker() {
    const grid = document.getElementById("catRoomPickerGrid");
    if (!grid) return;
    const unlocked = getShelterLv();
    const cur = getShelterRoomView();
    const nowEl = document.getElementById("catRoomPickerNow");
    if (nowEl) nowEl.textContent = `Lv.${cur} ${shelterRoomDispName(cur)}`;
    grid.innerHTML = SHELTER_ROOMS.map(room => {
      const lv = room.lv;
      const isUnlocked = lv <= unlocked;
      const isEquipped = lv === cur;
      const name = shelterRoomDispName(lv);
      const sub = isEquipped
        ? (LANG === "en" ? "✔ Equipped" : "✔ 적용 중")
        : (isUnlocked ? (LANG === "en" ? "Tap to equip" : "눌러서 적용") : `🔒 ${room.cost.toLocaleString()}G`);
      return `<button type="button" class="cs-room-pick${isEquipped ? " equipped" : ""}${isUnlocked ? "" : " locked"}" data-room-pick="${lv}" ${isUnlocked ? "" : "disabled aria-disabled=\"true\""} aria-pressed="${isEquipped ? "true" : "false"}" title="${escHtml(`Lv.${lv} ${name}`)}">
        <span class="cs-room-pick-pic"><img src="${shelterRoomUrl(lv)}" alt="${escHtml(name)}" draggable="false" /></span>
        <span class="cs-room-pick-name">Lv.${lv} ${escHtml(name)}</span>
        <span class="cs-room-pick-sub">${escHtml(sub)}</span>
        ${isEquipped ? `<span class="cs-room-pick-badge">${LANG === "en" ? "Equipped" : "적용 중"}</span>` : ""}
        ${isUnlocked ? "" : `<span class="cs-room-pick-lock" aria-hidden="true">🔒</span>`}
      </button>`;
    }).join("");
    grid.querySelectorAll("[data-room-pick]").forEach(b => {
      b.addEventListener("click", () => {
        const lv = Math.floor(Number(b.getAttribute("data-room-pick")) || 0);
        if (lv) shelterEquipRoom(lv);
      });
    });
  }
  function openCatRoomPicker() {
    if (_shelterVisit) return false; // 방문 모드에서는 내 집 변경 불가
    renderCatRoomPicker();
    document.getElementById("catRoomPickerScreen")?.classList.add("open");
    return true;
  }
  function closeCatRoomPicker() {
    document.getElementById("catRoomPickerScreen")?.classList.remove("open");
  }
  function shelterEquipRoom(lv) {
    if (_shelterVisit) return false;
    const unlocked = getShelterLv();
    lv = Math.floor(Number(lv) || 0);
    if (lv < 1 || lv > unlocked) { showToast(`🔒 아직 잠긴 고양이집이에요! (Lv.${unlocked}까지 보유)`); return false; }
    const changed = (getShelterRoomView() !== lv) || (meta.shelterRoomView !== lv);
    meta.shelterRoomView = lv;
    saveMetaLocal(); // 로컬 저장 + 공개 방 스냅샷 갱신(saveMetaLocal → syncShelterSnapshot)
    pushMetaToCloud();
    renderCatShelter();
    renderCatRoomPicker();
    if (changed) {
      try { triggerJuice("success", document.querySelector(`[data-room-pick="${lv}"]`)); } catch (e) {}
      try { if (typeof sfx !== "undefined" && sfx.taliOk) sfx.taliOk(); } catch (e) {}
      showToast(`🏠 고양이집 변경! Lv.${lv} ${shelterRoomDispName(lv)}`);
    }
    closeCatRoomPicker(); // 적용 후 바로 새 집이 보이도록 닫기
    return true;
  }

  // --- v350: 고양이방 업그레이드 (골드 차감 · 로컬/클라우드 저장 · 배경 즉시 교체) ---
  async function shelterUpgrade() {
    if (_shelterVisit) return false; // 방문 모드에서는 업그레이드 불가
    const lv = getShelterLv();
    const info = shelterUpgradeInfo(lv);
    if (info.maxed) { showToast(`👑 이미 최고 단계(Lv.${SHELTER_ROOM_MAX_LV}) 고양이방이에요!`); return false; }
    const cost = info.cost;
    const gold = Math.floor(Number(meta.gold) || 0);
    if (gold < cost) { showToast(`골드가 부족해요! (필요: ${cost.toLocaleString()}G)`); return false; }
    meta.gold = gold - cost;
    meta.shelterLv = info.nextLv;
    meta.shelterRoomView = info.nextLv; // v462: 새로 해금한 집을 자동 적용
    saveMetaLocal();
    pushMetaToCloud();
    updateShelterGoldUI();
    renderCatShelter();
    try { if (document.getElementById("catRoomPickerScreen")?.classList.contains("open")) renderCatRoomPicker(); } catch (e) {}
    try { triggerJuice("bigwin", document.getElementById("shelterUpgradeBtn")); } catch (e) {}
    try { if (typeof sfx !== "undefined" && sfx.taliOk) sfx.taliOk(); } catch (e) {}
    showToast(`🏠 고양이방 업그레이드! Lv.${info.nextLv} ${info.nextName}`);
    return true;
  }

  // --- v350: 다른 유저 방 구경 + 하루 1회 좋아요 (KST) ---
  const FB_SHELTER_LIKES_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/shelter_likes";
  async function fetchShelterLikes(targetKey) {
    try {
      const res = await fetch(`${FB_SHELTER_LIKES_BASE}/${targetKey}/count.json`, { cache: "no-store" });
      if (!res.ok) return 0;
      const v = await res.json();
      return Math.max(0, Math.floor(Number(v) || 0));
    } catch (e) { return 0; }
  }
  async function hasShelterLikedToday(targetKey, visitorNick) {
    try {
      const vk = `${safeNickKey(visitorNick)}_${kstDateKey()}`;
      const res = await fetch(`${FB_SHELTER_LIKES_BASE}/${targetKey}/voters/${encodeURIComponent(vk)}.json`, { cache: "no-store" });
      if (!res.ok) return false;
      const v = await res.json();
      return !!(v && typeof v === "object");
    } catch (e) { return false; }
  }
  async function bumpShelterLikeCount(targetKey) {
    const url = `${FB_SHELTER_LIKES_BASE}/${targetKey}/count.json`;
    for (let attempt = 0; attempt < 4; attempt++) {
      const g = await fetch(url, { headers: { "X-Firebase-ETag": "true" }, cache: "no-store" });
      if (!g.ok) return null;
      const etag = g.headers.get("ETag");
      const cur = await g.json();
      const curN = Math.max(0, Math.floor(Number(cur) || 0));
      const nextN = curN + 1;
      const headers = { "Content-Type": "application/json" };
      if (etag) headers["If-Match"] = etag;
      const p = await fetch(url, { method: "PUT", headers, body: JSON.stringify(nextN) });
      if (p.status === 200 || p.ok) return nextN;
      if (p.status === 412) continue; // 동시에 다른 사람이 누름 → 최신 카운트로 재시도
      return null;
    }
    return null;
  }
  async function openCatShelterVisit(nickRaw) {
    const targetNick = String(nickRaw || "").trim();
    if (!targetNick || targetNick === "익명" || targetNick.toLowerCase() === "guest") { showToast("구경할 수 없는 집사예요!"); return false; }
    const me = marketNick();
    if (me && me.toLowerCase() === targetNick.toLowerCase()) { openCatShelter(); return true; }
    const key = safeNickKey(targetNick);
    try {
      // v352: 공개 방 스냅샷(/shelters) 먼저 조회 → 없으면(null) 기존 PIN 클라우드 저장(/saves)으로 폴백
      const [snapRes, likes] = await Promise.all([
        fetch(`${FB_SHELTERS_BASE}/${key}.json`, { cache: "no-store" }).catch(() => null),
        fetchShelterLikes(key),
      ]);
      let data = null;
      if (snapRes && snapRes.ok) {
        try {
          const snap = await snapRes.json();
          if (snap && typeof snap === "object") data = snap;
        } catch (e) {}
      }
      if (!data) {
        const saveRes = await fetch(`${FB_SAVES_BASE}/${key}.json`, { cache: "no-store" });
        if (!saveRes.ok) throw new Error("save " + saveRes.status);
        try {
          const save = await saveRes.json();
          if (save && typeof save === "object") data = save;
        } catch (e) {}
      }
      if (!data) { showToast(`⚠️ ${targetNick}님의 고양이방을 찾을 수 없어요.`); return false; }
      // 공개 표시용 정보만 사용: shelterLv · shelterRoomView · cats · catItems (pinHash·골드 등 사설 필드는 읽지도 저장하지도 않음)
      const lv = normShelterLv(data.shelterLv);
      const roomView = normShelterRoomView(data.shelterRoomView, lv); // v462: 상대가 적용 중인 집 (shelterRoomView 없는 구버전 스냅샷은 shelterLv 그대로)
      const cats = normCatCountMap(data.cats, 24);
      const catItems = normCatCountMap(data.catItems, 10);
      const likedToday = me ? await hasShelterLikedToday(key, me) : false;
      _shelterVisit = { nick: targetNick, key, lv, roomView, cats, catItems, likes: Math.max(0, Math.floor(Number(likes) || 0)), likedToday, likedDate: kstDateKey() };
      closeCatRoomPicker();
      renderCatShelter();
      document.getElementById("catShelterScreen")?.classList.add("open");
      _catRoomOpen = true;
      _catRoomLastT = (typeof performance !== "undefined" ? performance.now() : Date.now());
      if (_catRoomRaf) cancelAnimationFrame(_catRoomRaf);
      _catRoomRaf = requestAnimationFrame(catWalkerTick);
      try { if (typeof syncHomeLivePresence === "function") syncHomeLivePresence(); } catch (e) {} // v531: 🏠 우리집 live(mode:"home") 동기화
      return true;
    } catch (e) {
      showToast("방문 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요.");
      return false;
    }
  }
  async function shelterSendLike() {
    if (!_shelterVisit) return false;
    if (_shelterLikeBusy) return false;
    const target = _shelterVisit;
    const me = marketNick();
    if (!me) { showToast("닉네임을 입력해야 좋아요를 누를 수 있어요!"); return false; }
    if (me.toLowerCase() === String(target.nick).toLowerCase()) { showToast("내 방에는 좋아요를 누를 수 없어요!"); return false; }
    if (isVisitLikedToday(target)) { showToast(`❤️ 오늘은 이미 좋아요를 눌렀어요! (${target.likes})`); return false; }
    _shelterLikeBusy = true;
    try {
      const dateKey = kstDateKey();
      const vk = `${safeNickKey(me)}_${dateKey}`;
      const voterUrl = `${FB_SHELTER_LIKES_BASE}/${target.key}/voters/${encodeURIComponent(vk)}.json`;
      // 1) 다른 기기에서 이미 눌렀는지 서버 기록 확인 (하루 1회 잠금)
      const g = await fetch(voterUrl, { headers: { "X-Firebase-ETag": "true" }, cache: "no-store" });
      if (g.ok) {
        const curV = await g.json();
        if (curV && typeof curV === "object") {
          target.likedToday = true;
          target.likedDate = dateKey;
          renderCatShelter();
          showToast(`❤️ 오늘은 이미 좋아요를 눌렀어요! (${target.likes})`);
          return false;
        }
      }
      // 2) 카운트 안전 증가 (ETag 조건부 PUT · 412 시 재시도)
      const nextCount = await bumpShelterLikeCount(target.key);
      if (nextCount == null) { showToast("좋아요 처리에 실패했어요. 잠시 후 다시 시도해 주세요."); return false; }
      // 3) 방문자 기록 저장 (visitorKey_KST날짜 → 같은 날 중복 불가)
      try {
        await fetch(voterUrl, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ by: me, ts: Date.now(), date: dateKey }),
        });
      } catch (e) {}
      target.likes = nextCount;
      target.likedToday = true;
      target.likedDate = dateKey;
      try { if (window._shelterLikes && typeof window._shelterLikes === "object") window._shelterLikes[target.key] = nextCount; } catch (e) {}
      renderCatShelter();
      try { popLikeHeart(document.getElementById("shelterLikeBtn")); } catch (e) {}
      try { if (typeof sfx !== "undefined" && sfx.taliOk) sfx.taliOk(); } catch (e) {}
      try { triggerJuice("success", document.getElementById("shelterLikeBtn")); } catch (e) {}
      showToast(`❤️ 좋아요! ${target.nick}님의 고양이방 (${nextCount})`);
      return true;
    } catch (e) {
      showToast("좋아요 처리 중 오류가 발생했어요.");
      return false;
    } finally { _shelterLikeBusy = false; }
  }

  // --- v350: 내 방 자랑하기 (1280×720 스냅샷 PNG → 네이티브 공유 / 다운로드+복사 폴백) ---
  const SHELTER_SHARE_URL = "https://kimtaejin87-pixel.github.io/lineage-ev/wizard-survivor.html";
  const SHELTER_SNAP_W = 1280, SHELTER_SNAP_H = 720;
  const SHELTER_SNAP_CAT_SPOTS = [[19,64],[32,76],[46,62],[60,74],[74,64],[87,80],[25,85],[40,64],[54,82],[68,60],[81,87],[14,76],[30,60],[44,86],[58,68],[72,83],[85,65],[21,79],[50,88],[64,89],[11,66],[35,88],[57,84],[79,78]];
  function buildShelterShareCaption(info) {
    info = info || {};
    const nick = String(info.nick || "익명");
    const lv = normShelterLv(info.lv);
    const roomName = shelterRoomDispName(lv);
    const cats = Math.max(0, Math.floor(Number(info.cats) || 0));
    const items = Math.max(0, Math.floor(Number(info.items) || 0));
    const likes = Math.max(0, Math.floor(Number(info.likes) || 0));
    return `${nick}님의 고양이방 · Lv.${lv} ${roomName} · 고양이 ${cats}/24 · 용품 ${items}/10 · ❤️ ${likes}`;
  }
  function buildShelterSnapshotPlan(lv, catIds, itemIds) {
    lv = normShelterLv(lv);
    const W = SHELTER_SNAP_W, H = SHELTER_SNAP_H;
    const items = (itemIds || []).map(id => {
      const sp = CAT_ROOM_SPOTS[id] || { left: 50, top: 70, w: 10 };
      const w = sp.w / 100 * W;
      return { id, x: sp.left / 100 * W - w / 2, y: sp.top / 100 * H - w, w, h: w };
    });
    const catW = 13.5 / 100 * W;
    const cats = (catIds || []).slice(0, 24).map((id, i) => {
      const sp = SHELTER_SNAP_CAT_SPOTS[i % SHELTER_SNAP_CAT_SPOTS.length];
      return { id, x: sp[0] / 100 * W - catW / 2, y: sp[1] / 100 * H - catW, w: catW, h: catW, flip: i % 2 === 1 };
    });
    return { lv, width: W, height: H, roomUrl: shelterRoomUrl(lv), items, cats };
  }
  function loadImgForCanvas(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error("img " + src));
      im.src = src;
    });
  }
  async function renderShelterSnapshotCanvas(canvas, opts) {
    const lv = normShelterLv(opts.lv);
    canvas.width = SHELTER_SNAP_W; canvas.height = SHELTER_SNAP_H;
    const plan = buildShelterSnapshotPlan(lv, opts.catIds, opts.itemIds);
    const ctx = canvas.getContext("2d");
    const roomIm = await loadImgForCanvas(plan.roomUrl);
    ctx.drawImage(roomIm, 0, 0, SHELTER_SNAP_W, SHELTER_SNAP_H);
    for (const it of plan.items) {
      try { const im = await loadImgForCanvas(catItemSpriteUrl(it.id)); ctx.drawImage(im, it.x, it.y, it.w, it.h); } catch (e) {}
    }
    for (const c of plan.cats) {
      try {
        const im = await loadImgForCanvas(catSpriteUrl(c.id));
        ctx.save();
        ctx.globalAlpha = 0.26; ctx.fillStyle = "#2e1606";
        ctx.beginPath(); ctx.ellipse(c.x + c.w * 0.5, c.y + c.h * 0.94, c.w * 0.30, c.h * 0.08, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.save();
        if (c.flip) { ctx.translate(c.x + c.w, c.y); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, c.w, c.h); }
        else ctx.drawImage(im, c.x, c.y, c.w, c.h);
        ctx.restore();
      } catch (e) {}
    }
    // 하단 캡션 바 (가독성용 그라데이션 + 자동 폰트 축소)
    const cap = String(opts.caption || "");
    const bandH = 78;
    const grad = ctx.createLinearGradient(0, SHELTER_SNAP_H - bandH - 34, 0, SHELTER_SNAP_H);
    grad.addColorStop(0, "rgba(8,12,22,0)"); grad.addColorStop(0.45, "rgba(8,12,22,0.72)"); grad.addColorStop(1, "rgba(8,12,22,0.92)");
    ctx.fillStyle = grad; ctx.fillRect(0, SHELTER_SNAP_H - bandH - 34, SHELTER_SNAP_W, bandH + 34);
    let fs = 27;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const maxW = SHELTER_SNAP_W - 72;
    for (; fs > 14; fs--) {
      ctx.font = `900 ${fs}px system-ui, -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif`;
      if (ctx.measureText(cap).width <= maxW) break;
    }
    ctx.shadowColor = "rgba(0,0,0,0.85)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
    ctx.fillStyle = "#fff7e6";
    ctx.fillText(cap, SHELTER_SNAP_W / 2, SHELTER_SNAP_H - bandH / 2 + 2);
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    return plan;
  }
  function canvasToPngBlob(canvas) {
    return new Promise((resolve) => {
      try {
        if (canvas.toBlob) canvas.toBlob(b => resolve(b), "image/png");
        else resolve(null);
      } catch (e) { resolve(null); }
    });
  }
  async function shareMyShelterRoom() {
    if (_shelterVisit) return false; // 방문 모드에서는 내 방 자랑 불가
    const myNick = marketNick() || "익명";
    const lv = getShelterRoomView(); // v462: 자랑 스냅샷도 현재 적용 중인 집으로
    const catIds = CAT_LIST.filter(c => catCountOf("cat", c.id) > 0).map(c => c.id);
    const itemIds = CAT_ITEM_LIST.filter(it => catCountOf("item", it.id) > 0).map(it => it.id);
    let likes = 0;
    try { likes = await fetchShelterLikes(safeNickKey(myNick)); } catch (e) {}
    const caption = buildShelterShareCaption({ nick: myNick, lv, cats: catIds.length, items: itemIds.length, likes });
    const canvas = document.createElement("canvas");
    canvas.width = SHELTER_SNAP_W; canvas.height = SHELTER_SNAP_H;
    try {
      await renderShelterSnapshotCanvas(canvas, { lv, catIds, itemIds, caption });
    } catch (e) { showToast("방 스냅샷을 만들지 못했어요. 잠시 후 다시 시도해 주세요."); return false; }
    const blob = await canvasToPngBlob(canvas);
    const text = `${caption}\n${SHELTER_SHARE_URL}`;
    const title = `마법사 서바이버 — ${myNick}님의 고양이방`;
    const fileName = `shelter_${String(myNick).replace(/[^\w가-힣.-]+/g, "_")}_lv${lv}.png`;
    const btn = document.getElementById("shelterShareBtn");
    // 1) 모바일 네이티브 공유 (파일 포함)
    try {
      if (blob && navigator.share && typeof File !== "undefined") {
        const file = new File([blob], fileName, { type: "image/png" });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title, text });
          try { triggerJuice("success", btn); } catch (e) {}
          showToast("📤 내 고양이방을 자랑했어요!");
          return true;
        }
      }
    } catch (e) {
      if (e && e.name === "AbortError") return false; // 사용자가 공유 취소
    }
    // 2) 폴백: PNG 다운로드 + 자랑 문구·링크 클립보드 복사
    try {
      const url = (blob && typeof URL !== "undefined" && URL.createObjectURL) ? URL.createObjectURL(blob) : canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url; a.download = fileName;
      document.body.appendChild(a); a.click(); a.remove();
      if (blob && URL.revokeObjectURL) setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) {} }, 4000);
    } catch (e) {}
    try { if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text); } catch (e) {}
    try { triggerJuice("success", btn); } catch (e) {}
    showToast("🖼️ 고양이방 PNG 저장 + 자랑 문구 복사 완료!");
    return true;
  }
  function renderCatDex() {
    const grid = document.getElementById("catDexGrid");
    const ttl = document.getElementById("catDexTitle");
    if (ttl) ttl.textContent = `🐾 내 고양이 (${uniqueCatCount()}/24)`;
    try { ensureAncestorBaseline(); } catch (e) {}
    try { updateCatAncestorCard(); } catch (e) {}
    try { updateCatAdoptBar(); } catch (e) {}
    if (!grid) return;
    grid.innerHTML = CAT_LIST.map(c => {
      const n = catCountOf("cat", c.id);
      const owned = n > 0;
      // v345: 구하기 전에는 종류 이름 비공개 — 미보유 슬롯은 ??? 로 가림
      const shownName = owned ? c.name : "???";
      return `<button type="button" class="cs-dex-card ${owned ? "owned" : "locked"}" data-catdex="${c.id}" ${owned ? "" : "disabled"} title="${escHtml(shownName)}${owned ? ` ×${n}` : " (미보유)"}">
        ${owned ? `<span class="cs-dex-cnt">×${n}</span>` : ""}
        ${isRareSpeciesId(c.id) ? `<span class="cs-dex-rare">${T("희귀", "RARE")}</span>` : ""}
        <span class="cs-dex-pic"><img class="sprite" src="${catSpriteUrl(c.id)}" alt="" draggable="false" loading="lazy" />${owned ? "" : `<span class="cs-dex-q">?</span>`}</span>
        <span class="cs-dex-name">${escHtml(shownName)}</span>
      </button>`;
    }).join("");
    grid.querySelectorAll("[data-catdex]").forEach(b => {
      b.addEventListener("click", () => {
        const id = Number(b.getAttribute("data-catdex"));
        if (catCountOf("cat", id) <= 0) return;
        openCatPostcard("cat", id);
      });
    });
  }
  function renderCatItemDex() {
    const grid = document.getElementById("catItemDexGrid");
    const ttl = document.getElementById("catItemDexTitle");
    if (ttl) ttl.textContent = `🧺 용품 컬렉션 (${uniqueCatItemCount()}/10)`;
    if (!grid) return;
    grid.innerHTML = CAT_ITEM_LIST.map(it => {
      const n = catCountOf("item", it.id);
      const owned = n > 0;
      // v345: 구하기 전에는 종류 이름 비공개 — 미보유 슬롯은 ??? 로 가림
      const shownName = owned ? it.name : "???";
      return `<button type="button" class="cs-dex-card ${owned ? "owned" : "locked"}" data-itemdex="${it.id}" ${owned ? "" : "disabled"} title="${escHtml(shownName)}${owned ? ` ×${n}` : " (미보유)"}">
        ${owned ? `<span class="cs-dex-cnt">×${n}</span>` : ""}
        <span class="cs-dex-pic"><img class="sprite" src="${catItemSpriteUrl(it.id)}" alt="" draggable="false" loading="lazy" />${owned ? "" : `<span class="cs-dex-q">?</span>`}</span>
        <span class="cs-dex-name">${escHtml(shownName)}</span>
        <span class="cs-dex-sub">${owned ? "🖼️ 누르면 엽서 보기" : "미발견"}</span>
      </button>`;
    }).join("");
    grid.querySelectorAll("[data-itemdex]").forEach(b => {
      b.addEventListener("click", () => {
        const id = Number(b.getAttribute("data-itemdex"));
        if (catCountOf("item", id) <= 0) return;
        openCatPostcard("item", id);
      });
    });
  }

  // =====================================================================
  // v567: 🐾 입양 보내기 (중복 2 → 새 1 · 무료 0G) · 👑 시조의 고양이 / 시조의 물고기 (24/24 명예 전용 · 스탯 0)
  // =====================================================================
  let _adoptKind = "cat";
  let _adoptSel = {};
  let _adoptResult = null;
  let _adoptPhase = "select";
  let _ancestorModalKind = null;
  function _adoptIsEn() { return (typeof LANG !== "undefined" && LANG === "en"); }
  function _adoptUi(kind) {
    const en = _adoptIsEn();
    const btnMain = en ? "Adopt Out (2→1)" : "입양 보내기";
    if (kind === "fish") return {
      kind: "fish", max: AQ_FISH_MAX, btnMain,
      title: en ? "🐟 Adopt Out (2→1)" : "🐟 입양 보내기",
      desc: en ? "Send 2 duplicate fish to welcome 1 random fish · Common 4.9% / Rare 0.49%" : "중복 2마리 보내고 새 물고기 1마리 받아오기 · 일반 4.9% / 희귀 0.49%",
      noun: en ? "fish" : "물고기",
      badge: n => en ? `· Dup ${n}` : `· 중복 ${n}마리`,
      hintNo: n => en ? `Need 2 duplicates · currently ${n}` : `중복 2마리 필요 · 현재 ${n}마리`,
      hintOk: en ? "Free · 1 of each species is always protected" : "무료 · 종당 1마리는 항상 보호돼요",
      count: (id) => fishCountOf(id),
      dup: (id) => fishDuplicateOf(id),
      name: (id) => { const d = FISH_BY_ID[id]; return d ? fishAqName(d) : "?"; },
      sprite: (id) => fishSpriteUrl(id),
      ancName: en ? "👑 Ancestor Fish" : "👑 시조의 물고기",
      ancSubOpen: en ? "Full collection complete · 24/24" : "24종 컬렉션 완성 · 24/24",
      ancSubLock: en ? "Collect all 24 to unlock!" : "24종 모두 모으면 해금!",
      ancTag: en ? "Display only (no bonus stat)" : "전시·명예 전용 (추가 효과 없음)",
    };
    return {
      kind: "cat", max: CAT_LIST.length, btnMain,
      title: en ? "🐾 Adopt Out (2→1)" : "🐾 입양 보내기",
      desc: en ? "Send 2 duplicate cats to welcome 1 random cat · Common 4.9% / Rare 0.49%" : "중복 2마리 보내고 새 고양이 1마리 받아오기 · 일반 4.9% / 희귀 0.49%",
      noun: en ? "cat" : "고양이",
      badge: n => en ? `· Dup ${n}` : `· 중복 ${n}마리`,
      hintNo: n => en ? `Need 2 duplicates · currently ${n}` : `중복 2마리 필요 · 현재 ${n}마리`,
      hintOk: en ? "Free · 1 of each species is always protected" : "무료 · 종당 1마리는 항상 보호돼요",
      count: (id) => catCountOf("cat", id),
      dup: (id) => catDuplicateOf(id),
      name: (id) => { const d = CAT_BY_ID[id]; return d ? d.name : "?"; },
      sprite: (id) => catSpriteUrl(id),
      ancName: en ? "👑 Ancestor Cat" : "👑 시조의 고양이",
      ancSubOpen: en ? "Full collection complete · 24/24" : "24종 컬렉션 완성 · 24/24",
      ancSubLock: en ? "Collect all 24 to unlock!" : "24종 모두 모으면 해금!",
      ancTag: en ? "Display only (no bonus stat)" : "전시·명예 전용 (추가 효과 없음)",
    };
  }
  function _adoptSetTxt(id, txt) { const el = document.getElementById(id); if (el && el.textContent !== txt) el.textContent = txt; }
  function _adoptBarSync(prefix, ui, total, forceOff) {
    const box = document.getElementById(prefix + "AdoptBox");
    if (box && forceOff) box.style.display = "none";
    else if (box && box.style.display === "none") box.style.display = "";
    const btn = document.getElementById(prefix + "AdoptBtn");
    if (!btn) return;
    const can = !forceOff && total >= 2;
    btn.disabled = !can;
    btn.classList.toggle("is-disabled", !can);
    btn.setAttribute("aria-disabled", can ? "false" : "true");
    _adoptSetTxt(prefix + "AdoptMain", ui.btnMain);
    _adoptSetTxt(prefix + "AdoptBadge", ui.badge(total));
    _adoptSetTxt(prefix + "AdoptDesc", ui.desc);
    _adoptSetTxt(prefix + "AdoptHint", can ? ui.hintOk : ui.hintNo(total));
    const hint = document.getElementById(prefix + "AdoptHint");
    if (hint) hint.classList.toggle("ok", can);
  }
  function updateCatAdoptBar() {
    try { ensureAncestorBaseline(); } catch (e) {}
    _adoptBarSync("cat", _adoptUi("cat"), catTotalDuplicates(), false);
  }
  function updateFishAdoptBar() {
    try { ensureAncestorBaseline(); } catch (e) {}
    _adoptBarSync("fish", _adoptUi("fish"), fishTotalDuplicates(), !!_aqVisit);
  }
  function _adoptAncCardSync(cardId, imgId, nameId, subId, tagId, lockId, unlocked, ui) {
    const card = document.getElementById(cardId);
    if (card) { card.classList.toggle("unlocked", !!unlocked); card.classList.toggle("locked", !unlocked); }
    _adoptSetTxt(nameId, ui.ancName);
    _adoptSetTxt(subId, unlocked ? ui.ancSubOpen : ui.ancSubLock);
    _adoptSetTxt(tagId, ui.ancTag);
    const lock = document.getElementById(lockId); if (lock) lock.style.display = unlocked ? "none" : "flex";
    const img = document.getElementById(imgId); if (img) img.alt = ui.ancName.replace(/^👑\s*/, "");
  }
  function updateCatAncestorCard() {
    _adoptAncCardSync("catAncestorCard", "catAncestorImg", "catAncestorName", "catAncestorSub", "catAncestorTag", "catAncestorLock", catAncestorUnlocked(), _adoptUi("cat"));
  }
  function updateFishAncestorCard(visitUnlocked) {
    const unlocked = (typeof visitUnlocked === "boolean") ? visitUnlocked : fishAncestorUnlocked();
    _adoptAncCardSync("fishAncestorCard", "fishAncestorImg", "fishAncestorName", "fishAncestorSub", "fishAncestorTag", "fishAncestorLock", unlocked, _adoptUi("fish"));
  }
  function _adoptSelTotal() {
    let n = 0;
    const sel = _adoptSel || {};
    for (const k of Object.keys(sel)) n += Math.max(0, Math.floor(Number(sel[k]) || 0));
    return n;
  }
  function openAdoptOut(kind) {
    const k = kind === "fish" ? "fish" : "cat";
    if (k === "fish" && _aqVisit) return false; // 남의 수족관에서는 입양 보내기 불가
    const ui = _adoptUi(k);
    const total = k === "fish" ? fishTotalDuplicates() : catTotalDuplicates();
    if (total < 2) { try { showToast(ui.hintNo(total)); } catch (e) {} return false; }
    _adoptKind = k;
    _adoptSel = (k === "fish" ? fishAdoptDefaultSelection() : catAdoptDefaultSelection()) || {};
    _adoptResult = null;
    _adoptPhase = "select";
    renderAdoptOutModal();
    document.getElementById("adoptOutModal")?.classList.add("open");
    return true;
  }
  function closeAdoptOut() {
    document.getElementById("adoptOutModal")?.classList.remove("open");
    _adoptResult = null;
    _adoptPhase = "select";
  }
  function adjustAdoptSel(id, delta) {
    if (_adoptPhase !== "select") return false;
    const ui = _adoptUi(_adoptKind);
    id = Math.floor(Number(id) || 0);
    if (id < 1 || id > ui.max) return false;
    const dup = ui.dup(id);
    const cur = Math.max(0, Math.floor(Number(_adoptSel[id]) || 0));
    const next = Math.max(0, Math.min(dup, cur + (delta > 0 ? 1 : -1)));
    if (next === cur) return false;
    if (next > cur && _adoptSelTotal() >= 2) return false; // 총 2마리 초과 선택 금지
    if (next > 0) _adoptSel[id] = next; else delete _adoptSel[id];
    renderAdoptOutModal();
    return true;
  }
  function renderAdoptOutModal() {
    const k = _adoptKind;
    const ui = _adoptUi(k);
    const en = _adoptIsEn();
    _adoptSetTxt("adoptTitle", ui.title);
    _adoptSetTxt("adoptDesc", ui.desc);
    const selPane = document.getElementById("adoptSelectPane");
    const resPane = document.getElementById("adoptResultPane");
    if (selPane) selPane.style.display = _adoptPhase === "select" ? "flex" : "none";
    if (resPane) resPane.style.display = _adoptPhase === "result" ? "flex" : "none";
    if (_adoptPhase !== "select") { renderAdoptResult(); return; }
    const total = k === "fish" ? fishTotalDuplicates() : catTotalDuplicates();
    const ids = [];
    for (let i = 1; i <= ui.max; i++) if (ui.dup(i) > 0) ids.push(i);
    ids.sort((a, b) => ui.dup(b) - ui.dup(a) || a - b);
    const rows = ids.map(id => {
      const dup = ui.dup(id);
      const own = ui.count(id);
      const sel = Math.max(0, Math.floor(Number(_adoptSel[id]) || 0));
      return `<div class="adopt-row${sel > 0 ? " picked" : ""}" data-adopt-row="${id}">
        <span class="adopt-row-pic"><img src="${ui.sprite(id)}" alt="" draggable="false" loading="lazy" /></span>
        <span class="adopt-row-info">
          <span class="adopt-row-name">${escHtml(ui.name(id))}</span>
          <span class="adopt-row-sub">${en ? `Owned ×${own} · can send ${dup}` : `보유 ×${own} · 보낼 수 있음 ${dup}`}</span>
        </span>
        <span class="adopt-stepper">
          <button type="button" class="adopt-step dec" data-adopt-dec="${id}" ${sel <= 0 ? "disabled" : ""} aria-label="${en ? "less" : "빼기"}">−</button>
          <span class="adopt-step-num">${sel}</span>
          <button type="button" class="adopt-step inc" data-adopt-inc="${id}" ${sel >= dup ? "disabled" : ""} aria-label="${en ? "more" : "더하기"}">+</button>
        </span>
      </div>`;
    });
    const listEl = document.getElementById("adoptList");
    if (listEl) listEl.innerHTML = rows.join("");
    const totalSel = _adoptSelTotal();
    _adoptSetTxt("adoptSelCount", en ? `Sending ${totalSel} / 2` : `보낼 중복 ${totalSel} / 2`);
    _adoptSetTxt("adoptTotalDup", en ? `Total duplicates ${total}` : `전체 중복 ${total}마리`);
    const okBtn = document.getElementById("adoptConfirmBtn");
    if (okBtn) { okBtn.disabled = totalSel !== 2; okBtn.textContent = ui.btnMain; }
    _adoptSetTxt("adoptTip", en ? "The 2 most-duplicated pets are preselected · 1 of each species is always protected · Free" : "중복이 가장 많은 2마리를 자동으로 골랐어요 · 종당 1마리는 항상 보호 · 무료");
  }
  function renderAdoptResult() {
    const r = _adoptResult;
    const ui = _adoptUi(_adoptKind);
    const en = _adoptIsEn();
    if (!r) return;
    const img = document.getElementById("adoptResImg");
    if (img) { img.src = r.sprite; img.alt = r.gotName; }
    const nw = document.getElementById("adoptResNew");
    if (nw) nw.style.display = r.isNew ? "flex" : "none";
    _adoptSetTxt("adoptResName", r.gotName);
    _adoptSetTxt("adoptResSub", en
      ? (r.isNew ? "A brand-new companion joined your collection!" : "Welcome back, a duplicate companion arrived.")
      : (r.isNew ? "새 식구가 컬렉션에 합류했어요!" : "이미 있던 친구가 한 마리 더 왔어요!"));
    const sentNames = (r.sent || []).map(s => `${ui.name(s.id)} ×${s.take}`).join(", ");
    _adoptSetTxt("adoptResSent", en ? `Sent out: ${sentNames}` : `보낸 중복: ${sentNames}`);
    _adoptSetTxt("adoptResCount", en ? `Collection ${r.unique}/24` : `컬렉션 ${r.unique}/24`);
    const anc = document.getElementById("adoptResAnc");
    if (anc) {
      anc.style.display = r.ancestorNew ? "flex" : "none";
      if (r.ancestorNew) {
        const ai = document.getElementById("adoptResAncImg");
        if (ai) { ai.src = r.kind === "fish" ? "./assets/ws/boss_ancestor_fish.png?v=645" : "./assets/ws/boss_ancestor_cat.png?v=645"; ai.alt = ui.ancName; }
        _adoptSetTxt("adoptResAncTitle", en ? `${ui.ancName} unlocked!` : `${ui.ancName} 해금!`);
        _adoptSetTxt("adoptResAncTag", ui.ancTag);
      }
    }
    const again = document.getElementById("adoptAgainBtn");
    if (again) { again.style.display = r.totalDup >= 2 ? "" : "none"; again.textContent = en ? "One more" : "한 번 더"; }
    _adoptSetTxt("adoptDoneBtn", en ? "Close" : "닫기");
  }
  function confirmAdoptOut() {
    if (_adoptPhase !== "select") return false;
    const k = _adoptKind;
    const ui = _adoptUi(k);
    const res = k === "fish" ? fishAdoptOut(_adoptSel) : catAdoptOut(_adoptSel);
    if (!res || !res.ok) {
      const total = k === "fish" ? fishTotalDuplicates() : catTotalDuplicates();
      try { showToast(ui.hintNo(total)); } catch (e) {}
      renderAdoptOutModal();
      return false;
    }
    _adoptResult = res;
    _adoptPhase = "result";
    renderAdoptOutModal();
    // 뒤에 열려 있는 도감·방·수조 화면 즉시 갱신
    try {
      if (k === "cat") { renderCatDex(); if (_catRoomOpen) renderCatShelter(); }
      else { renderAqDex(); if (_aqOpen) renderAquarium(); }
    } catch (e) {}
    try { sfxCatSuccess(); } catch (e) {}
    try { triggerJuice(res.isNew || res.ancestorNew ? "bigwin" : "success"); } catch (e) {}
    return true;
  }
  function adoptAgain() {
    const k = _adoptKind;
    const total = k === "fish" ? fishTotalDuplicates() : catTotalDuplicates();
    if (total < 2) { closeAdoptOut(); return false; }
    _adoptSel = (k === "fish" ? fishAdoptDefaultSelection() : catAdoptDefaultSelection()) || {};
    _adoptResult = null;
    _adoptPhase = "select";
    renderAdoptOutModal();
    return true;
  }
  // 24/24 풀컬렉션 신규 해금 1회 축하 모달 (드랍·구조·구매 등 낚시/게임 중 획득 포함 — ws-core.js 가 호출)
  function showAncestorUnlockModal(kind) {
    const k = kind === "fish" ? "fish" : "cat";
    _ancestorModalKind = k;
    const en = _adoptIsEn();
    const isFish = k === "fish";
    const img = document.getElementById("ancUnlockImg");
    if (img) {
      img.src = isFish ? "./assets/ws/boss_ancestor_fish.png?v=645" : "./assets/ws/boss_ancestor_cat.png?v=645";
      img.alt = en ? (isFish ? "Ancestor Fish" : "Ancestor Cat") : (isFish ? "시조의 물고기" : "시조의 고양이");
    }
    _adoptSetTxt("ancUnlockTitle", en ? (isFish ? "👑 Ancestor Fish" : "👑 Ancestor Cat") : (isFish ? "👑 시조의 물고기" : "👑 시조의 고양이"));
    _adoptSetTxt("ancUnlockSub", en ? "Full collection complete · 24/24!" : "24종 풀컬렉션 달성 · 24/24!");
    _adoptSetTxt("ancUnlockTag", en ? "Display only (no bonus stat)" : "전시·명예 전용 (추가 효과 없음)");
    _adoptSetTxt("ancUnlockOkBtn", en ? "OK" : "확인");
    document.getElementById("ancestorUnlockModal")?.classList.add("open");
    try { sfxCatSuccess(); } catch (e) {}
    try { triggerJuice("bigwin"); } catch (e) {}
    return true;
  }
  function closeAncestorUnlockModal() {
    document.getElementById("ancestorUnlockModal")?.classList.remove("open");
  }
  function updateAdoptOutLang() {
    try { updateCatAdoptBar(); } catch (e) {}
    try { updateFishAdoptBar(); } catch (e) {}
    try { updateCatAncestorCard(); } catch (e) {}
    try { if (_aqVisit) { let uf = 0; for (let i = 1; i <= AQ_FISH_MAX; i++) if (_aqVisit.fish && Number(_aqVisit.fish[i]) > 0) uf++; updateFishAncestorCard(uf >= 24); } else updateFishAncestorCard(); } catch (e) {}
    const m = document.getElementById("adoptOutModal");
    if (m && m.classList.contains("open")) renderAdoptOutModal();
    const am = document.getElementById("ancestorUnlockModal");
    if (am && am.classList.contains("open")) {
      const en = _adoptIsEn();
      const isFish = _ancestorModalKind === "fish";
      const ui = _adoptUi(isFish ? "fish" : "cat");
      const img = document.getElementById("ancUnlockImg");
      if (img) { img.src = isFish ? "./assets/ws/boss_ancestor_fish.png?v=645" : "./assets/ws/boss_ancestor_cat.png?v=645"; img.alt = ui.ancName.replace(/^👑\s*/, ""); }
      _adoptSetTxt("ancUnlockTitle", ui.ancName);
      _adoptSetTxt("ancUnlockSub", en ? "Full collection complete · 24/24!" : "24종 풀컬렉션 달성 · 24/24!");
      _adoptSetTxt("ancUnlockTag", ui.ancTag);
      _adoptSetTxt("ancUnlockOkBtn", en ? "OK" : "확인");
    }
  }

  // --- 거래소 (Firebase RTDB Exchange with ETag concurrency safety) ---
  const FB_MARKET_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/market";
  const MARKET_TICKET_BUNDLES = [1, 5, 10, 30, 50]; // v417: 🎟️ 거래소 스킨권 등록 단위 (보유량 이하만 노출)
  const MARKET_LIST_FEE_RATE = 0.05; // v475: 거래소 등록비 5% (등록 시 선차감 · 취소 시 환불 없음 · 판매 수수료 5%와 별도)
  const marketTicketQty = (v) => Math.max(1, Math.floor(Number(v) || 1));
  let marketFilter = "all";    // all | home | cat | item | fish | aqItem | skin | ticket | done (v362 거래완료 · v417 스킨권 · v532 🏠 우리집 = 고양이·용품·물고기·수족관장식)
  let _marketLogs = [];
  let _marketLogsLoaded = false;
  // v591: 거래완료 기록 정렬 — 완료 시각 최신순 고정(금액·Firebase 키 순서·탭 무관) · 완료 시각 필드 soldAt → ts → completedAt → at
  function marketLogTs(l) {
    const o = l || {};
    return Number(o.soldAt || o.ts || o.completedAt || o.at) || 0;
  }
  function compareMarketLogs(a, b) {
    return (marketLogTs(b) - marketLogTs(a)) || ((Number((b || {}).price) || 0) - (Number((a || {}).price) || 0));
  }
  async function refreshMarketLogs() {
    try {
      const res = await fetch(`${FB_MARKET_BASE}/logs.json`, { cache: "no-store" });
      if (!res.ok) throw new Error("logs " + res.status);
      const d = await res.json();
      const arr = [];
      if (d && typeof d === "object") {
        for (const [k, v] of Object.entries(d)) {
          if (!v || typeof v !== "object") continue;
          const logKind = v.kind === "fish" ? "fish" : (v.kind === "aqItem" ? "aqItem" : (v.kind === "item" ? "item" : (v.kind === "skin" ? "skin" : (v.kind === "ticket" ? "ticket" : "cat")))); // v532: 🐟 물고기 · 🏺 수족관장식 로그
          const logQty = logKind === "ticket" ? Math.max(1, Math.floor(Number(v.qty) || 1)) : 0; // v417: 🎟️ 스킨권 수량 보존
          arr.push({
            key: k,
            kind: logKind,
            qty: logQty,
            itemName: String(v.itemName || v.name || (logKind === "ticket" ? `스킨권 ${logQty}장` : "매물")),
            price: Math.floor(Number(v.price) || 0),
            fee: Math.floor(Number(v.fee) || 0),
            seller: String(v.seller || ""),
            ts: marketLogTs(v), // v591: 완료 시각(soldAt → ts → completedAt → at) 통일
            // v393: 완료 거래의 스킨 캐릭터 태그 표시용 (읽기 전용 · v580 캐릭터 이름)
            cid: String(v.cid || ""),
            sid: String(v.sid || ""),
            skinKey: String(v.skinKey || (v.cid && v.sid ? `${v.cid}_${v.sid}` : "")),
          });
        }
      }
      _marketLogs = arr.sort(compareMarketLogs);
    } catch (e) { _marketLogs = _marketLogs || []; }
    _marketLogsLoaded = true;
    return _marketLogs;
  }
  let marketSort = "low";     // low | new
  let _marketBusy = false;
  // --- v349: 스킨 거래 헬퍼 — 유료 스킨(price > 0, 21종)만 거래 가능 · 기본 스킨 3종은 절대 불가 ---
  function marketSkinFromKey(skinKey) {
    const parts = String(skinKey || "").split("_");
    if (parts.length !== 2) return null;
    const cid = parts[0], sid = parts[1];
    const sk = (SKINS[cid] || []).find(s => s.id === sid);
    if (!sk || sk.id === "default" || !(Number(sk.price) > 0)) return null;
    const ch = (typeof CHARS !== "undefined" && Array.isArray(CHARS)) ? CHARS.find(x => x.id === cid) : null;
    return { cid, sid, sk, skinKey: `${cid}_${sid}`, charName: ch ? ch.name : cid, name: sk.name, img: sk.img };
  }
  function marketSkinCount(cid, sid) {
    if (typeof skinOwnedCount === "function") return skinOwnedCount(`${cid}_${sid}`);
    const v = (meta && meta.ownedSkins) ? meta.ownedSkins[`${cid}_${sid}`] : 0;
    return v === true ? 1 : Math.max(0, Math.floor(Number(v) || 0));
  }
  function marketSkinOwned(cid, sid) {
    return marketSkinCount(cid, sid) > 0;
  }
  function marketSetSkinCount(cid, sid, n) {
    if (!meta.ownedSkins || typeof meta.ownedSkins !== "object") meta.ownedSkins = {};
    const key = `${cid}_${sid}`;
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (n > 0) meta.ownedSkins[key] = n; else delete meta.ownedSkins[key];
    return n;
  }
  // v350: 보유 스킨 개수 1개 차감 — 0이 되었을 때만 키 삭제 · 착용 중이면 그때만 기본 스킨으로 복귀
  function marketRemoveOwnedSkin(cid, sid) {
    const left = marketSetSkinCount(cid, sid, marketSkinCount(cid, sid) - 1);
    if (left === 0 && meta.equippedSkins && typeof meta.equippedSkins === "object" && meta.equippedSkins[cid] === sid) meta.equippedSkins[cid] = "default";
    return left;
  }
  // 구매·취소·롤백: 보유 개수 +1 (중복 보유 허용)
  function marketRestoreOwnedSkin(cid, sid) {
    return marketSetSkinCount(cid, sid, marketSkinCount(cid, sid) + 1);
  }
  function marketSyncSkinRanks() {
    try { if (typeof syncSkinRanks === "function") syncSkinRanks(); } catch (e) {}
  }
  function marketRefreshSkinUI() {
    try { if (typeof renderCharGrid === "function") renderCharGrid(); } catch (e) {}
    try {
      const scr = document.getElementById("skinScreen");
      if (scr && scr.classList.contains("open") && typeof renderSkinModal === "function") renderSkinModal();
    } catch (e) {}
  }
  function marketNick() {
    const n = (typeof getPlayerName === "function" ? getPlayerName() : "").trim();
    if (!n) return "";
    if (n.toLowerCase() === "guest" || n === "익명") return "";
    return n;
  }
  function marketAgo(ts) {
    const d = Math.max(0, Date.now() - (Number(ts) || 0));
    const mins = Math.floor(d / 60000);
    if (mins < 1) return "방금 전";
    if (mins < 60) return `${mins}분 전`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}시간 전`;
    return `${Math.floor(hrs / 24)}일 전`;
  }
  async function refreshMarketListings() {
    try {
      const res = await fetch(`${FB_MARKET_BASE}/listings.json`, { cache: "no-store" });
      if (!res.ok) throw new Error("list " + res.status);
      const d = await res.json();
      const arr = [];
      if (d && typeof d === "object") {
        for (const [k, v] of Object.entries(d)) {
          if (!v || typeof v !== "object") continue;
          const price = Math.floor(Number(v.price) || 0);
          if (!(price > 0)) continue;
          if (v.kind === "ticket") {
            // v417: 🎟️ 스킨권 매물 (qty장 번들)
            const qty = marketTicketQty(v.qty);
            arr.push({
              key: k, id: String(v.id || k), seller: String(v.seller || ""), kind: "ticket", itemId: "skin_ticket",
              qty, name: String(v.name || `스킨권 ${qty}장`), price, ts: Number(v.ts) || 0,
            });
            continue;
          }
          if (v.kind === "skin") {
            // v349: 유료 스킨 매물만 목록에 표시 (기본 스킨·미지의 스킨은 무시)
            const skInfo = marketSkinFromKey(v.skinKey || (v.cid && v.sid ? `${v.cid}_${v.sid}` : ""));
            if (!skInfo) continue;
            arr.push({
              key: k, id: String(v.id || k), seller: String(v.seller || ""), kind: "skin", itemId: 0,
              cid: skInfo.cid, sid: skInfo.sid, skinKey: skInfo.skinKey, charName: skInfo.charName,
              name: String(v.name || skInfo.name), img: skInfo.img, price, ts: Number(v.ts) || 0,
            });
            continue;
          }
          if (v.kind === "fish" || v.kind === "aqItem") { // v532: 🐟 물고기 24종 · 🏺 수족관장식 10종 매물
            const qKind = v.kind;
            const qId = Math.floor(Number(v.itemId) || 0);
            const qDef = qKind === "fish"
              ? ((typeof FISH_BY_ID !== "undefined") ? FISH_BY_ID[qId] : null)
              : ((typeof AQ_ITEM_BY_ID !== "undefined") ? AQ_ITEM_BY_ID[qId] : null);
            if (!qDef) continue;
            arr.push({
              key: k, id: String(v.id || k), seller: String(v.seller || ""), kind: qKind, itemId: qId,
              name: String(v.name || qDef.name), price, ts: Number(v.ts) || 0,
            });
            continue;
          }
          const kind = v.kind === "item" ? "item" : "cat";
          const itemId = Math.floor(Number(v.itemId) || 0);
          const def = kind === "item" ? CAT_ITEM_BY_ID[itemId] : CAT_BY_ID[itemId];
          if (!def) continue;
          arr.push({
            key: k, id: String(v.id || k), seller: String(v.seller || ""), kind, itemId,
            name: String(v.name || def.name), price, ts: Number(v.ts) || 0,
          });
        }
      }
      window._marketListings = arr;
      return arr;
    } catch (e) {
      window._marketListings = window._marketListings || [];
      return window._marketListings;
    }
  }
  let _marketPayoutFetching = false; // v455: 여러 트리거(로비 진입 · 15초 틱 · blur · 1.9s)가 겹쳐도 요청 1회
  async function refreshMarketPayouts() {
    const me = marketNick();
    if (!me) { window._marketPayouts = {}; updateMarketBadges(); return; }
    if (_marketPayoutFetching) return;
    _marketPayoutFetching = true;
    const epoch = _accountEpoch; // v455: 계정 전환 후 도착한 이전 계정 정산 내역은 버린다
    try {
      const res = await fetch(`${FB_MARKET_BASE}/payouts/${safeNickKey(me)}.json`, { cache: "no-store" });
      if (epoch !== _accountEpoch || marketNick() !== me) return;
      if (res.ok) {
        const d = await res.json();
        if (epoch !== _accountEpoch || marketNick() !== me) return;
        window._marketPayouts = (d && typeof d === "object") ? d : {};
      }
    } catch (e) {} finally { _marketPayoutFetching = false; }
    updateMarketBadges();
    const ms = document.getElementById("marketScreen");
    if (ms && ms.classList.contains("open")) { renderMarketPayoutPanel(); updateMarketBadges(); }
  }
  function marketPayoutSummary() {
    const d = window._marketPayouts || {};
    let total = 0, count = 0;
    for (const k of Object.keys(d)) {
      const p = d[k];
      if (!p || typeof p !== "object") continue;
      const a = Math.max(0, Math.floor(Number(p.amount) || 0));
      if (a <= 0) continue;
      total += a; count++;
    }
    return { total, count };
  }
  function updateMarketBadges() {
    const { total, count } = marketPayoutSummary();
    const txt = count > 0 ? String(count) : "";
    ["titleMarketBadge", "shelterMarketBadge"].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = txt;
      el.style.display = txt ? "inline-flex" : "none"; // v455: 선명한 글로우 레드 뱃지 (count>0) / 0이면 숨김
      el.classList.toggle("on", count > 0);
    });
    const pb = document.getElementById("marketPayoutBadge");
    if (pb) { // v455: 📦 정산함 버튼 안 레드닷 + 건수·금액
      if (count > 0) {
        pb.textContent = `● ${count}건 · ${total.toLocaleString()}G`;
        pb.style.display = "inline-flex";
        pb.classList.add("on");
      } else {
        pb.textContent = "";
        pb.style.display = "none";
        pb.classList.remove("on");
      }
    }
  }
  async function claimAllMarketPayouts() {
    if (_marketBusy) return;
    const me = marketNick();
    if (!me) { showToast("닉네임을 입력해야 정산받을 수 있어요!"); return; }
    const base = `${FB_MARKET_BASE}/payouts/${safeNickKey(me)}`;
    _marketBusy = true;
    let gotTotal = 0, gotCount = 0;
    try {
      const own = await verifyNickOwnership(me, { strict: true });
      if (!own || !own.ok) { showNickOwnerNotice(own && own.reason); showToast(NICK_OWNER_GUARD_TOAST); return; }
      hideNickOwnerNotice();
      await refreshMarketPayouts();
      const keys = Object.keys(window._marketPayouts || {});
      for (const k of keys) {
        const p = window._marketPayouts[k];
        if (!p || typeof p !== "object") continue;
        const url = `${base}/${encodeURIComponent(k)}.json`;
        const g = await fetch(url, { headers: { "X-Firebase-ETag": "true" }, cache: "no-store" });
        if (!g.ok) continue;
        const etag = g.headers.get("ETag");
        const cur = await g.json();
        if (!cur || typeof cur !== "object" || !etag) continue;
        const curAmt = Math.max(0, Math.floor(Number(cur.amount) || 0));
        const del = await fetch(url, { method: "DELETE", headers: { "If-Match": etag } });
        if (del.status !== 200) continue; // 412 = 다른 기기에서 이미 정산됨
        gotTotal += curAmt; gotCount++;
      }
      if (gotTotal > 0) {
        meta.gold = Math.floor(Number(meta.gold) || 0) + gotTotal;
        saveMetaLocal();
        pushMetaToCloud();
        try { triggerJuice("success", document.getElementById("marketPayoutBtn")); } catch (e) {}
        showToast(`💰 정산 완료! +${gotTotal.toLocaleString()}G (${gotCount}건)`);
      } else {
        showToast("정산받을 수익이 없어요.");
      }
      await refreshMarketPayouts();
      renderMarket();
    } catch (e) {
      showToast("정산 중 오류가 발생했어요.");
    } finally { _marketBusy = false; }
  }
  async function marketCreateListing(kind, itemId, price) {
    const me = marketNick();
    if (!me) { showToast("닉네임을 입력해야 매물을 등록할 수 있어요!"); return false; }
    price = Math.floor(Number(price) || 0);
    if (!Number.isFinite(price) || price < 1000) { showToast("최소 가격은 1,000G예요!"); return false; }
    // v475: 등록비 5% — 등록 시 선차감, 취소해도 환불 없음 (판매 수수료 5%는 별도 유지)
    const listFee = Math.round(price * MARKET_LIST_FEE_RATE);
    if (Math.floor(Number(meta.gold) || 0) < listFee) { showToast(`등록비 ${listFee}G가 부족해요!`); return false; }
    const own = await verifyNickOwnership(me, { strict: true });
    if (!own || !own.ok) { showNickOwnerNotice(own && own.reason); showToast(NICK_OWNER_GUARD_TOAST); return false; }
    hideNickOwnerNotice();
    if (kind === "ticket") {
      // v417: 🎟️ 스킨권은 1·5·10·30·50장 번들만 등록 가능 — 보유량 엄격 재확인
      const rawQty = (typeof itemId === "number" || typeof itemId === "string") ? Number(itemId) : NaN;
      const qty = Math.floor(rawQty || 0);
      if (!Number.isFinite(rawQty) || !Number.isInteger(rawQty) || MARKET_TICKET_BUNDLES.indexOf(qty) < 0) { showToast("스킨권은 1·5·10·30·50장 단위로만 등록할 수 있어요!"); return false; }
      if (Math.floor(Number(meta.skinTickets) || 0) < qty) { showToast(`스킨권이 부족해요! (필요: ${qty}장)`); return false; }
      // 1) 보유 스킨권에서 먼저 qty장 차감 + v475 등록비 5% 선차감
      meta.skinTickets = Math.max(0, Math.floor(Number(meta.skinTickets) || 0)) - qty;
      meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0) - listFee);
      saveMetaLocal();
      pushMetaToCloud();
      // 2) POST /market/listings.json
      try {
        const lid = "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const res = await fetch(`${FB_MARKET_BASE}/listings.json`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: lid, seller: me, kind: "ticket", itemId: "skin_ticket", qty, name: "스킨권 " + qty + "장", price, listFee, ts: Date.now() }),
        });
        if (!res.ok) throw new Error("post " + res.status);
        showToast(`🏷️ [스킨권 ${qty}장] ${price.toLocaleString()}G로 거래소 등록! (등록비 ${listFee}G 차감)`);
        await refreshMarketListings();
        renderMarket();
        return true;
      } catch (e) {
        // 3) POST 실패 → 즉시 롤백 (차감한 스킨권 qty장 + 등록비 복원)
        meta.skinTickets = Math.max(0, Math.floor(Number(meta.skinTickets) || 0)) + qty;
        meta.gold = Math.floor(Number(meta.gold) || 0) + listFee;
        saveMetaLocal();
        pushMetaToCloud();
        showToast("등록 실패 — 스킨권과 등록비를 되돌려 놨어요.");
        return false;
      }
    }
    if (kind === "skin") {
      // v349: 유료 스킨만 거래 — 기본 스킨(price 0)은 절대 등록 불가
      const skInfo = marketSkinFromKey(itemId);
      if (!skInfo) { showToast("기본 스킨은 거래소에 등록할 수 없어요!"); return false; }
      if (!marketSkinOwned(skInfo.cid, skInfo.sid)) { showToast("보유하고 있지 않은 스킨이에요!"); return false; }
      // 1) 보관함에서 먼저 제거 (착용 중이면 기본 스킨으로 자동 복귀) + v475 등록비 5% 선차감
      marketRemoveOwnedSkin(skInfo.cid, skInfo.sid);
      meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0) - listFee);
      saveMetaLocal();
      pushMetaToCloud();
      marketSyncSkinRanks();
      marketRefreshSkinUI();
      // 2) POST /market/listings.json
      try {
        const lid = "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
        const res = await fetch(`${FB_MARKET_BASE}/listings.json`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: lid, seller: me, kind: "skin", itemId: 0, cid: skInfo.cid, sid: skInfo.sid, skinKey: skInfo.skinKey, name: skInfo.name, price, listFee, ts: Date.now() }),
        });
        if (!res.ok) throw new Error("post " + res.status);
        showToast(`🏷️ [${skInfo.name}] ${price.toLocaleString()}G로 거래소 등록! (등록비 ${listFee}G 차감)`);
        await refreshMarketListings();
        renderMarket();
        if (_catRoomOpen) renderCatShelter();
        marketRefreshSkinUI();
        return true;
      } catch (e) {
        // 3) POST 실패 → 즉시 롤백 (스킨 제거 + 등록비 복원)
        marketRestoreOwnedSkin(skInfo.cid, skInfo.sid);
        meta.gold = Math.floor(Number(meta.gold) || 0) + listFee;
        saveMetaLocal();
        pushMetaToCloud();
        marketSyncSkinRanks();
        marketRefreshSkinUI();
        showToast("등록 실패 — 스킨과 등록비를 되돌려 놨어요.");
        if (_catRoomOpen) renderCatShelter();
        return false;
      }
    }
    const k = (kind === "item" || kind === "fish" || kind === "aqItem") ? kind : "cat"; // v532: 🐟 물고기 · 🏺 수족관장식
    const id = Math.floor(Number(itemId) || 0);
    let def = null, owned = 0;
    if (k === "fish") {
      def = (typeof FISH_BY_ID !== "undefined") ? FISH_BY_ID[id] : null;
      owned = (typeof fishCountOf === "function") ? fishCountOf(id) : 0;
    } else if (k === "aqItem") {
      def = (typeof AQ_ITEM_BY_ID !== "undefined") ? AQ_ITEM_BY_ID[id] : null;
      owned = (typeof aqItemCountOf === "function") ? aqItemCountOf(id) : 0;
    } else {
      def = k === "item" ? CAT_ITEM_BY_ID[id] : CAT_BY_ID[id];
      owned = catCountOf(k, id);
    }
    if (!def) { if (k === "fish" || k === "aqItem") showToast("알 수 없는 항목이에요!"); return false; }
    if (owned <= 0) { showToast("보유하고 있지 않은 항목이에요!"); return false; }
    // 1) 보관함에서 먼저 1개 차감 + v475 등록비 5% 선차감
    if (k === "fish") addFishOwned(id, -1);
    else if (k === "aqItem") addAqItemOwned(id, -1);
    else addCatOwned(k, id, -1);
    meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0) - listFee);
    saveMetaLocal();
    pushMetaToCloud();
    if (k === "fish" || k === "aqItem") { // v532: 수족관 공개 스냅샷 즉시 갱신 · 열린 수족관 화면 반영
      try { if (typeof pushAquariumSnapshot === "function") pushAquariumSnapshot(true); } catch (e) {}
      try { const _aqm = document.getElementById("aquariumModal"); if (_aqm && _aqm.classList && _aqm.classList.contains("open") && typeof renderAquarium === "function") renderAquarium(); } catch (e) {}
    }
    // 2) POST /market/listings.json
    try {
      const lid = "l" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const res = await fetch(`${FB_MARKET_BASE}/listings.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: lid, seller: me, kind: k, itemId: id, name: def.name, price, listFee, ts: Date.now() }),
      });
      if (!res.ok) throw new Error("post " + res.status);
      showToast(`🏷️ [${def.name}] ${price.toLocaleString()}G로 거래소 등록! (등록비 ${listFee}G 차감)`);
      await refreshMarketListings();
      renderMarket();
      if (_catRoomOpen) renderCatShelter();
      if (k === "fish" || k === "aqItem") {
        try { const _aqm = document.getElementById("aquariumModal"); if (_aqm && _aqm.classList && _aqm.classList.contains("open") && typeof renderAquarium === "function") renderAquarium(); } catch (e) {}
      }
      return true;
    } catch (e) {
      // 3) POST 실패 → 즉시 롤백 (+1 · 등록비 복원)
      if (k === "fish") addFishOwned(id, 1);
      else if (k === "aqItem") addAqItemOwned(id, 1);
      else addCatOwned(k, id, 1);
      meta.gold = Math.floor(Number(meta.gold) || 0) + listFee;
      saveMetaLocal();
      pushMetaToCloud();
      if (k === "fish" || k === "aqItem") {
        try { if (typeof pushAquariumSnapshot === "function") pushAquariumSnapshot(true); } catch (e) {}
      }
      showToast("등록 실패 — 보관함과 등록비를 되돌렸어요.");
      if (_catRoomOpen) renderCatShelter();
      return false;
    }
  }
  async function marketBuyListing(listing) {
    if (_marketBusy) return;
    const me = marketNick();
    if (!me) { showToast("닉네임을 입력해야 구매할 수 있어요!"); return; }
    if (!listing || !listing.key) return;
    if (listing.seller === me) { showToast("내가 등록한 매물은 구매할 수 없어요!"); return; }
    const price0 = Math.max(0, Math.floor(Number(listing.price) || 0));
    if (Math.floor(Number(meta.gold) || 0) < price0) { showToast(`골드가 부족해요! (필요: ${price0.toLocaleString()}G)`); return; }
    // v350: 중복 보유 허용 — 이미 보유 중인 스킨도 구매해 개수를 늘릴 수 있음 (알 수 없는 매물만 조기 차단)
    if (listing.kind === "skin") {
      const preInfo = marketSkinFromKey(listing.skinKey || `${listing.cid || ""}_${listing.sid || ""}`);
      if (!preInfo) { showToast("알 수 없는 매물이라 거래를 취소했어요."); return; }
    }
    _marketBusy = true;
    try {
      const own = await verifyNickOwnership(me, { strict: true });
      if (!own || !own.ok) { showNickOwnerNotice(own && own.reason); showToast(NICK_OWNER_GUARD_TOAST); return; }
      hideNickOwnerNotice();
      const url = `${FB_MARKET_BASE}/listings/${encodeURIComponent(listing.key)}.json`;
      // 1) ETag 포함 조건부 GET
      const g = await fetch(url, { headers: { "X-Firebase-ETag": "true" }, cache: "no-store" });
      if (!g.ok) throw new Error("get " + g.status);
      const etag = g.headers.get("ETag");
      const cur = await g.json();
      // 2) 이미 팔렸거나 삭제됨
      if (!cur || typeof cur !== "object" || !etag) {
        showToast("이미 판매된 항목이에요!");
        await refreshMarketListings(); renderMarket();
        return;
      }
      const kind = cur.kind === "item" ? "item" : (cur.kind === "skin" ? "skin" : (cur.kind === "ticket" ? "ticket" : (cur.kind === "fish" ? "fish" : (cur.kind === "aqItem" ? "aqItem" : "cat")))); // v532: 🐟 물고기 · 🏺 수족관장식
      const itemId = Math.floor(Number(cur.itemId) || 0);
      // v350: 스킨 매물 검증 — 미지의/기본 스킨은 DELETE 전 차단 (이미 보유 중이어도 중복 구매 가능)
      let skInfo = null;
      if (kind === "skin") {
        skInfo = marketSkinFromKey(cur.skinKey || (cur.cid && cur.sid ? `${cur.cid}_${cur.sid}` : ""));
        if (!skInfo) { showToast("알 수 없는 매물이라 거래를 취소했어요."); return; }
      }
      // v532: 🐟 물고기 · 🏺 수족관장식 매물 검증 — 도감에 없는 id는 DELETE 전 차단
      if (kind === "fish" && !((typeof FISH_BY_ID !== "undefined") && FISH_BY_ID[itemId])) { showToast("알 수 없는 매물이라 거래를 취소했어요."); return; }
      if (kind === "aqItem" && !((typeof AQ_ITEM_BY_ID !== "undefined") && AQ_ITEM_BY_ID[itemId])) { showToast("알 수 없는 매물이라 거래를 취소했어요."); return; }
      const ticketQty = kind === "ticket" ? marketTicketQty(cur.qty != null ? cur.qty : listing.qty) : 0; // v417: 🎟️ 스킨권 수량
      // 3) If-Match 조건부 DELETE
      const del = await fetch(url, { method: "DELETE", headers: { "If-Match": etag } });
      // 4) 412 Precondition Failed → 동시에 다른 집사가 데려감! 골드 차감 없음
      if (del.status === 412) {
        showToast("방금 다른 집사가 데려갔어요!");
        await refreshMarketListings(); renderMarket();
        return;
      }
      if (del.status !== 200) { showToast("거래 처리에 실패했어요. 잠시 후 다시 시도해 주세요."); return; }
      // 5) 200 OK → 골드 차감 · 보관함 +1(스킨은 ownedSkins) · 정산함(95%) · 감사 로그
      const def = kind === "skin" ? skInfo : (kind === "ticket" ? { name: `스킨권 ${ticketQty}장` } : (kind === "fish" ? ((typeof FISH_BY_ID !== "undefined") ? FISH_BY_ID[itemId] : null) : (kind === "aqItem" ? ((typeof AQ_ITEM_BY_ID !== "undefined") ? AQ_ITEM_BY_ID[itemId] : null) : (kind === "item" ? CAT_ITEM_BY_ID[itemId] : CAT_BY_ID[itemId]))));
      const name = String(cur.name || (def ? def.name : listing.name) || "");
      const seller = String(cur.seller || listing.seller || "");
      const price = Math.max(0, Math.floor(Number(cur.price != null ? cur.price : listing.price) || 0));
      if (!def) {
        // malformed listing — restore it so nobody loses value silently
        try { await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cur) }); } catch (e) {}
        showToast("알 수 없는 매물이라 거래를 취소했어요.");
        return;
      }
      if (Math.floor(Number(meta.gold) || 0) < price) {
        // re-check failed (rare race): put the listing back, no deduction
        try { await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cur) }); } catch (e) {}
        showToast("골드가 부족해요!");
        await refreshMarketListings(); renderMarket();
        return;
      }
      meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0) - price);
      if (kind === "skin") {
        marketRestoreOwnedSkin(skInfo.cid, skInfo.sid); // ownedSkins[skinKey] 개수 +1 (중복 보유 허용)
        saveMetaLocal();
        pushMetaToCloud();
        marketSyncSkinRanks();
        marketRefreshSkinUI();
      } else if (kind === "ticket") {
        // v417: 🎟️ 스킨권 ticketQty장 지급
        meta.skinTickets = Math.max(0, Math.floor(Number(meta.skinTickets) || 0)) + ticketQty;
        saveMetaLocal();
        pushMetaToCloud();
      } else if (kind === "fish") { // v532: 🐟 물고기 1마리 수족관 입주
        addFishOwned(itemId, 1);
        saveMetaLocal();
        pushMetaToCloud();
        try { if (typeof pushAquariumSnapshot === "function") pushAquariumSnapshot(true); } catch (e) {}
      } else if (kind === "aqItem") { // v532: 🏺 수족관 장식 1개 추가
        addAqItemOwned(itemId, 1);
        saveMetaLocal();
        pushMetaToCloud();
        try { if (typeof pushAquariumSnapshot === "function") pushAquariumSnapshot(true); } catch (e) {}
      } else {
        addCatOwned(kind, itemId, 1);
        saveMetaLocal();
        pushMetaToCloud();
      }
      const payout = Math.floor(price * 0.95);
      const fee = price - payout;
      const nowTs = Date.now();
      if (seller && seller !== "익명" && seller.toLowerCase() !== "guest") {
        const safeSeller = safeNickKey(seller);
        const pid = "p" + nowTs.toString(36) + Math.random().toString(36).slice(2, 6);
        try {
          await fetch(`${FB_MARKET_BASE}/payouts/${safeSeller}/${pid}.json`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ amount: payout, fee, itemName: name, ts: nowTs }),
          });
        } catch (e) {}
      }
      const logId = "g" + nowTs.toString(36) + Math.random().toString(36).slice(2, 6);
      try {
        await fetch(`${FB_MARKET_BASE}/logs/${logId}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.assign({ kind, itemId: kind === "ticket" ? "skin_ticket" : itemId, itemName: name, seller, price, fee, ts: nowTs }, kind === "skin" ? { cid: skInfo.cid, sid: skInfo.sid, skinKey: skInfo.skinKey } : (kind === "ticket" ? { qty: ticketQty } : {}))),
        });
      } catch (e) {}
      try { triggerJuice("bigwin", document.getElementById("marketList")); } catch (e) {}
      showToast(`🎉 [${name}] 구매 완료! -${price.toLocaleString()}G`);
      await refreshMarketListings();
      renderMarket();
      if (_catRoomOpen) renderCatShelter();
      if (kind === "fish" || kind === "aqItem") {
        try { const _aqm = document.getElementById("aquariumModal"); if (_aqm && _aqm.classList && _aqm.classList.contains("open") && typeof renderAquarium === "function") renderAquarium(); } catch (e) {}
      }
    } catch (e) {
      showToast("거래 중 오류가 발생했어요. 다시 시도해 주세요.");
    } finally { _marketBusy = false; }
  }
  async function marketCancelListing(listing) {
    if (_marketBusy) return;
    const me = marketNick();
    if (!me) { showToast("닉네임을 입력해야 취소할 수 있어요!"); return; }
    if (!listing || !listing.key) return;
    if (listing.seller !== me) { showToast("내 매물만 취소할 수 있어요!"); return; }
    _marketBusy = true;
    try {
      const url = `${FB_MARKET_BASE}/listings/${encodeURIComponent(listing.key)}.json`;
      const g = await fetch(url, { headers: { "X-Firebase-ETag": "true" }, cache: "no-store" });
      if (!g.ok) throw new Error("get " + g.status);
      const etag = g.headers.get("ETag");
      const cur = await g.json();
      if (!cur || typeof cur !== "object" || !etag) {
        showToast("이미 판매된 항목이에요!");
        await refreshMarketListings(); renderMarket();
        return;
      }
      const del = await fetch(url, { method: "DELETE", headers: { "If-Match": etag } });
      if (del.status === 412) {
        showToast("이미 다른 집사가 데려갔어요!");
        await refreshMarketListings(); renderMarket();
        return;
      }
      if (del.status !== 200) { showToast("취소 처리에 실패했어요."); return; }
      const kind = cur.kind === "item" ? "item" : (cur.kind === "skin" ? "skin" : (cur.kind === "ticket" ? "ticket" : (cur.kind === "fish" ? "fish" : (cur.kind === "aqItem" ? "aqItem" : "cat")))); // v532: 🐟 물고기 · 🏺 수족관장식
      const itemId = Math.floor(Number(cur.itemId) || 0);
      if (kind === "skin") {
        // v349: 스킨 매물 취소 → ownedSkins 복원 + 로컬/클라우드 저장 + 컬렉션 랭크 동기화
        const skInfo = marketSkinFromKey(cur.skinKey || (cur.cid && cur.sid ? `${cur.cid}_${cur.sid}` : ""));
        if (!skInfo) { showToast("알 수 없는 스킨 매물이었어요."); await refreshMarketListings(); renderMarket(); return; }
        marketRestoreOwnedSkin(skInfo.cid, skInfo.sid);
        saveMetaLocal();
        pushMetaToCloud();
        marketSyncSkinRanks();
        marketRefreshSkinUI();
        showToast(`↩️ [${skInfo.name}] 거래 취소 — 내 스킨으로 돌아왔어요. (등록비 환불 없음)`); // v475: 등록비는 환불하지 않음
        await refreshMarketListings();
        renderMarket();
        return;
      }
      if (kind === "ticket") {
        // v417: 🎟️ 스킨권 매물 취소 → 차감했던 qty장 복원
        const ticketQty = marketTicketQty(cur.qty != null ? cur.qty : listing.qty);
        meta.skinTickets = Math.max(0, Math.floor(Number(meta.skinTickets) || 0)) + ticketQty;
        saveMetaLocal();
        pushMetaToCloud();
        showToast(`↩️ [스킨권 ${ticketQty}장] 거래 취소 — 내 스킨권으로 돌아왔어요. (등록비 환불 없음)`); // v475: 스킨권만 반환 · 등록비 환불 없음
        await refreshMarketListings();
        renderMarket();
        return;
      }
      if (kind === "fish" || kind === "aqItem") { // v532: 🐟 물고기 · 🏺 수족관장식 취소 → 보유 수족관으로 복원
        const aqDef = kind === "fish" ? ((typeof FISH_BY_ID !== "undefined") ? FISH_BY_ID[itemId] : null) : ((typeof AQ_ITEM_BY_ID !== "undefined") ? AQ_ITEM_BY_ID[itemId] : null);
        const aqName = String(cur.name || (aqDef ? aqDef.name : listing.name) || "");
        if (kind === "fish") addFishOwned(itemId, 1); else addAqItemOwned(itemId, 1);
        saveMetaLocal();
        pushMetaToCloud();
        try { if (typeof pushAquariumSnapshot === "function") pushAquariumSnapshot(true); } catch (e) {}
        showToast(`↩️ [${aqName}] 거래 취소 — 내 수족관으로 돌아왔어요. (등록비 환불 없음)`); // v475: 등록비 환불 없음
        await refreshMarketListings();
        renderMarket();
        try { const _aqm = document.getElementById("aquariumModal"); if (_aqm && _aqm.classList && _aqm.classList.contains("open") && typeof renderAquarium === "function") renderAquarium(); } catch (e) {}
        return;
      }
      const def = kind === "item" ? CAT_ITEM_BY_ID[itemId] : CAT_BY_ID[itemId];
      const name = String(cur.name || (def ? def.name : listing.name) || "");
      addCatOwned(kind, itemId, 1);
      saveMetaLocal();
      pushMetaToCloud();
      showToast(`↩️ [${name}] 거래 취소 — 내 보관함으로 돌아왔어요. (등록비 환불 없음)`); // v475: 등록비 환불 없음
      await refreshMarketListings();
      renderMarket();
      if (_catRoomOpen) renderCatShelter();
    } catch (e) {
      showToast("취소 중 오류가 발생했어요.");
    } finally { _marketBusy = false; }
  }
  // v475: 가격 입력란 아래 실시간 등록비 5% 예상액 표시
  function updateMarketListFeeHint() {
    const inp = document.getElementById("marketSellPrice");
    const hint = document.getElementById("marketListFeeHint");
    if (!hint) return;
    const price = Math.max(0, Math.floor(Number(inp && inp.value) || 0));
    const fee = Math.round(price * MARKET_LIST_FEE_RATE);
    hint.textContent = T(`등록비 5% (예: ${fee.toLocaleString()}G · 취소 시 환불 불가)`, `Listing fee 5% (e.g. ${fee.toLocaleString()}G · non-refundable on cancel)`);
  }
  // === v580: 거래소 '+ 내 매물 등록' 카테고리 탭 6종 (고양이·용품·물고기·장식·스킨·스킨권) ===
  const MARKET_SELL_CATS = [
    { id: "cat",    icon: "🐱", ko: "고양이", en: "Cats" },
    { id: "item",   icon: "🥣", ko: "용품",   en: "Items" },
    { id: "fish",   icon: "🐟", ko: "물고기", en: "Fish" },
    { id: "aqItem", icon: "🪸", ko: "장식",   en: "Decor" },
    { id: "skin",   icon: "👗", ko: "스킨",   en: "Skins" },
    { id: "ticket", icon: "🎫", ko: "스킨권", en: "Tickets" },
  ];
  let marketSellCat = ""; // v580: 현재 선택된 등록 카테고리 탭 (cat | item | fish | aqItem | skin | ticket)
  // 카테고리별 보유 등록 항목 — option value 포맷(cat:1 · item:1 · fish:1 · aqItem:1 · skin:cid_sid · ticket:5)은 기존과 100% 동일
  function marketSellCatOptions(catId) {
    const opts = [];
    if (catId === "cat") {
      if (typeof CAT_LIST !== "undefined") CAT_LIST.forEach(c => { const n = catCountOf("cat", c.id); if (n > 0) opts.push({ value: `cat:${c.id}`, text: `🐱 ${c.name} (×${n})` }); });
    } else if (catId === "item") {
      if (typeof CAT_ITEM_LIST !== "undefined") CAT_ITEM_LIST.forEach(it => { const n = catCountOf("item", it.id); if (n > 0) opts.push({ value: `item:${it.id}`, text: `🧺 ${it.name} (×${n})` }); });
    } else if (catId === "fish") {
      // v532: 🐟 보유 물고기 24종
      if (typeof FISH_LIST !== "undefined" && typeof fishCountOf === "function") {
        FISH_LIST.forEach(f => { const n = fishCountOf(f.id); if (n > 0) opts.push({ value: `fish:${f.id}`, text: `🐟 ${typeof fishAqName === "function" ? fishAqName(f) : f.name} (×${n})` }); });
      }
    } else if (catId === "aqItem") {
      // v532: 🏺 보유 수족관 장식 10종
      if (typeof AQ_ITEM_LIST !== "undefined" && typeof aqItemCountOf === "function") {
        AQ_ITEM_LIST.forEach(it => { const n = aqItemCountOf(it.id); if (n > 0) opts.push({ value: `aqItem:${it.id}`, text: `🏺 ${typeof fishAqName === "function" ? fishAqName(it) : it.name} (×${n})` }); });
      }
    } else if (catId === "skin") {
      // v349: 보유한 유료 스킨만 (기본 스킨 3종 제외 · 21종)
      if (typeof CHARS !== "undefined" && Array.isArray(CHARS)) {
        CHARS.forEach(ch => {
          (SKINS[ch.id] || []).forEach(sk => {
            if (sk.id === "default" || !(Number(sk.price) > 0)) return;
            if (!marketSkinOwned(ch.id, sk.id)) return;
            const worn = (meta.equippedSkins && meta.equippedSkins[ch.id] === sk.id) ? " (착용중)" : "";
            const cnt = marketSkinCount(ch.id, sk.id);
            const cntTxt = cnt >= 2 ? ` (×${cnt})` : "";
            // v580: 구 스킬명 태그([미러이미지]/[스톱]/[앱솔루트]) → CHARS 캐릭터 이름([분주한도서관]/[권진아]/[애]/[꿀밍])으로 표시 통일
            const _tagNm = charTagFromCid(ch.id) || charNameDisp(ch);
            opts.push({ value: `skin:${ch.id}_${sk.id}`, text: `${T("스킨", "Skin")}: [${_tagNm}] ${sk.name}${cntTxt}${worn}` });
          });
        });
      }
    } else if (catId === "ticket") {
      // v417: 🎟️ 보유 스킨권 — 1/5/10/30/50장 번들 중 보유량 이하만 노출
      const ticketOwned = Math.max(0, Math.floor(Number(meta.skinTickets) || 0));
      MARKET_TICKET_BUNDLES.forEach(q => { if (ticketOwned >= q) opts.push({ value: `ticket:${q}`, text: `🎟️ 스킨권 ${q}장 (보유 ${ticketOwned.toLocaleString()}장)` }); });
    }
    return opts;
  }
  // 항목이 있는 첫 카테고리 (아무것도 없으면 첫 탭)
  function marketSellDefaultCat() {
    try {
      for (const c of MARKET_SELL_CATS) { if (marketSellCatOptions(c.id).length > 0) return c.id; }
    } catch (e) {}
    return MARKET_SELL_CATS[0].id;
  }
  function renderMarketSellPanel() {
    const sel = document.getElementById("marketSellSelect");
    const btn = document.getElementById("marketSellSubmitBtn");
    if (!sel) return;
    const en = (typeof LANG !== "undefined" && LANG === "en");
    const tabData = MARKET_SELL_CATS.map(c => ({ c, opts: marketSellCatOptions(c.id) }));
    if (!marketSellCat || !tabData.some(t => t.c.id === marketSellCat)) marketSellCat = marketSellDefaultCat();
    const tabs = document.getElementById("marketSellTabs");
    if (tabs) {
      tabs.innerHTML = tabData.map(({ c, opts }) => {
        const on = c.id === marketSellCat;
        const n = opts.length;
        return `<button type="button" class="m-sell-tab${on ? " active" : ""}${n ? "" : " empty"}" data-msellcat="${c.id}" role="tab" aria-selected="${on ? "true" : "false"}">${c.icon} ${escHtml(en ? c.en : c.ko)}<span class="m-sell-tab-n">${n}</span></button>`;
      }).join("");
    }
    const prev = sel.value;
    const cur = (tabData.find(t => t.c.id === marketSellCat) || { opts: [] }).opts;
    if (!cur.length) {
      // 보유 항목 0개 → 드롭다운·등록 버튼 안전 비활성
      sel.innerHTML = `<option value="">${T("보유한 항목이 없어요", "No items owned")}</option>`;
      sel.value = "";
      sel.disabled = true;
      if (btn) btn.disabled = true;
    } else {
      sel.disabled = false;
      if (btn) btn.disabled = false;
      sel.innerHTML = cur.map(o => `<option value="${escHtml(o.value)}">${escHtml(o.text)}</option>`).join("");
      // 같은 카테고리 안에서는 이전 선택 유지 · 없으면 첫 항목 자동 선택
      if (prev && cur.some(o => o.value === prev)) sel.value = prev;
      else sel.selectedIndex = 0;
    }
    updateMarketListFeeHint();
  }
  function renderMarketPayoutPanel() {
    const list = document.getElementById("marketPayoutList");
    const btn = document.getElementById("marketClaimAllBtn");
    if (!list) return;
    const d = window._marketPayouts || {};
    const keys = Object.keys(d).filter(k => d[k] && typeof d[k] === "object" && Math.max(0, Math.floor(Number(d[k].amount) || 0)) > 0)
      .sort((a, b) => (Number(d[b].ts) || 0) - (Number(d[a].ts) || 0));
    if (!keys.length) {
      list.innerHTML = `<div style="font-size:10.5px;color:#94a3b8;text-align:center;padding:6px 0;">정산 대기 중인 수익이 없어요</div>`;
      if (btn) { btn.disabled = true; btn.style.opacity = "0.55"; btn.textContent = "💰 모두 정산받기"; }
      return;
    }
    let total = 0;
    keys.forEach(k => { total += Math.max(0, Math.floor(Number(d[k].amount) || 0)); });
    list.innerHTML = keys.slice(0, 30).map(k => {
      const p = d[k];
      const amt = Math.max(0, Math.floor(Number(p.amount) || 0));
      return `<div style="display:flex;justify-content:space-between;gap:6px;font-size:10px;font-weight:800;color:#d1fae5;background:rgba(15,23,42,0.7);border:1px solid rgba(52,211,153,0.25);border-radius:7px;padding:4px 6px;">
        <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(String(p.itemName || "매물"))}</span>
        <span style="flex:0 0 auto;color:#fde047;">+${amt.toLocaleString()}G</span>
      </div>`;
    }).join("");
    if (btn) { btn.disabled = false; btn.style.opacity = "1"; btn.textContent = `💰 모두 정산받기 (+${total.toLocaleString()}G) · ${keys.length}건`; }
  }
  function marketKindTagHtml(kind) { // v417: 🎟️ 스킨권 배지 포함 매물 종류 태그 · v532: 🐟 물고기 · 🏺 수족관장식
    if (kind === "skin") return `<span style="color:#c4b5fd;">👗 스킨</span>`;
    if (kind === "item") return `<span style="color:#6ee7b7;">🧺 용품</span>`;
    if (kind === "ticket") return `<span class="mt-ticket-pill">🎟️ 스킨권</span>`;
    if (kind === "fish") return `<span style="color:#7dd3fc;">🐟 물고기</span>`;
    if (kind === "aqItem") return `<span style="color:#f0abfc;">🏺 수족관장식</span>`;
    return `<span style="color:#fdba74;">🐱 고양이</span>`;
  }
  function renderMarket() {
    const goldEl = document.getElementById("marketGoldAmt");
    if (goldEl) goldEl.textContent = Math.floor(Number(meta.gold) || 0).toLocaleString();
    const me = marketNick();
    const hint = document.getElementById("marketLoginHint");
    if (hint) hint.style.display = me ? "none" : "block";
    document.querySelectorAll("[data-mfilter]").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-mfilter") === marketFilter);
    });
    const sortBtn = document.getElementById("marketSortBtn");
    if (sortBtn) { sortBtn.style.display = marketFilter === "done" ? "none" : ""; sortBtn.textContent = marketSort === "low" ? (LANG === "en" ? "💸 Lowest" : "💸 최저가순") : (LANG === "en" ? "🕒 Latest" : "🕒 최신순"); }
    renderMarketPayoutPanel();
    if (document.getElementById("marketSellPanel")?.style.display === "flex") renderMarketSellPanel();
    const el = document.getElementById("marketList");
    const stEl = document.getElementById("marketState");
    if (el && marketFilter === "done") {
      // v591: 거래완료 탭 — /market/logs.json 을 완료 시각 최신순으로 표시 (상위 50건 · 금액 무관)
      const logs = (_marketLogs || []).slice().sort(compareMarketLogs);
      if (!logs.length) {
        el.innerHTML = `<div class="rank-row empty" style="justify-content:center;color:#94a3b8;">${_marketLogsLoaded ? "아직 완료된 거래가 없어요!" : "거래 내역을 불러오는 중..."}</div>`;
      } else {
        const fmtLogTime = (ts) => {
          if (!ts) return "-";
          const dt = new Date(Number(ts));
          const p2 = n => String(n).padStart(2, "0");
          return `${p2(dt.getMonth() + 1)}/${p2(dt.getDate())} ${p2(dt.getHours())}:${p2(dt.getMinutes())}`;
        };
        el.innerHTML = logs.slice(0, 50).map((l, i) => {
          const med = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : String(i + 1);
          const kTag = marketKindTagHtml(l.kind);
          const logSkinTag = l.kind === "skin" ? skinCharTag(l, LANG) : "";
          const logNameHtml = (logSkinTag ? `<span style="color:#c4b5fd;font-weight:900;">[${escHtml(logSkinTag)}]</span> ` : "") + escHtml(l.itemName);
          return `<div class="market-row" style="padding:5px 7px;">
            <span style="flex:0 0 24px;text-align:center;font-size:11.5px;font-weight:900;color:#e2b96f;">${med}</span>
            <div class="m-info">
              <div class="m-name" style="display:flex;align-items:center;gap:4px;"><span style="color:#fde047;font-size:12px;font-weight:900;white-space:nowrap;">${l.price.toLocaleString()}G</span><span style="color:#475569;">·</span>${kTag}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${logNameHtml}</span></div>
              <div class="m-sub">판매자: ${escHtml(l.seller || "익명")} · ${fmtLogTime(l.ts)}</div>
            </div>
          </div>`;
        }).join("");
      }
    } else if (el) {
      let arr = (window._marketListings || []).slice();
      if (marketFilter === "home") arr = arr.filter(l => l.kind === "cat" || l.kind === "item" || l.kind === "fish" || l.kind === "aqItem"); // v532: 🏠 우리집 = 고양이·용품·물고기·수족관장식
      else if (marketFilter === "cat") arr = arr.filter(l => l.kind === "cat");
      else if (marketFilter === "item") arr = arr.filter(l => l.kind === "item");
      else if (marketFilter === "fish") arr = arr.filter(l => l.kind === "fish"); // v532
      else if (marketFilter === "aqItem") arr = arr.filter(l => l.kind === "aqItem"); // v532
      else if (marketFilter === "skin") arr = arr.filter(l => l.kind === "skin");
      else if (marketFilter === "ticket") arr = arr.filter(l => l.kind === "ticket");
      arr.sort((a, b) => marketSort === "low" ? ((a.price - b.price) || (b.ts - a.ts)) : ((b.ts - a.ts) || (a.price - b.price)));
      if (!arr.length) {
        el.innerHTML = `<div class="rank-row empty" style="justify-content:center;color:#94a3b8;">등록된 매물이 없어요! 첫 매물을 올려 보세요 🐾</div>`;
      } else {
        const myGold = Math.floor(Number(meta.gold) || 0);
        el.innerHTML = arr.slice(0, 80).map(l => {
          const isSkin = l.kind === "skin";
          const isTicket = l.kind === "ticket";
          const skInfo = isSkin && (l.skinKey || (l.cid && l.sid)) ? marketSkinFromKey(l.skinKey || `${l.cid}_${l.sid}`) : null;
          const skinTag = isSkin ? (skinCharTag({ cid: (skInfo && skInfo.cid) || l.cid || "", skinKey: l.skinKey || (skInfo && skInfo.skinKey) || "" }, LANG)) : "";
          const img = isSkin
            ? ((skInfo && skInfo.img) || l.img || "")
            : (isTicket ? "" : (l.kind === "item" ? catItemSpriteUrl(l.itemId) : (l.kind === "fish" ? fishSpriteUrl(l.itemId) : (l.kind === "aqItem" ? aqItemSpriteUrl(l.itemId) : catSpriteUrl(l.itemId))))); // v532: 🐟 물고기 · 🏺 수족관장식 스프라이트
          const mine = me && l.seller === me;
          const kindTag = marketKindTagHtml(l.kind);
          // v532: 물고기·수족관장식은 도감 이름(언어별)으로 표시
          const dispName = (l.kind === "fish" && typeof FISH_BY_ID !== "undefined" && FISH_BY_ID[l.itemId]) ? fishAqName(FISH_BY_ID[l.itemId])
            : ((l.kind === "aqItem" && typeof AQ_ITEM_BY_ID !== "undefined" && AQ_ITEM_BY_ID[l.itemId]) ? fishAqName(AQ_ITEM_BY_ID[l.itemId]) : l.name);
          const nameHtml = (isSkin && skinTag ? `<span style="color:#c4b5fd;font-weight:900;">[${escHtml(skinTag)}]</span> ` : "") + escHtml(dispName);
          const canPay = myGold >= l.price;
          const btn = mine
            ? `<button type="button" class="m-act" data-mcancel="${escHtml(l.key)}" style="border:1px solid #f87171;background:rgba(127,29,29,0.65);color:#fecaca;">취소</button>`
            : `<button type="button" class="m-act" data-mbuy="${escHtml(l.key)}" style="border:1px solid ${canPay ? "#fde68a" : "#475569"};background:${canPay ? "linear-gradient(180deg,#d97706,#92400e)" : "#1e293b"};color:${canPay ? "#fff7ed" : "#94a3b8"};">구매하기</button>`;
          return `<div class="market-row" data-mrow="${escHtml(l.key)}">
            ${isTicket ? `<div class="m-pic m-pic-ticket" aria-hidden="true">🎟️</div>` : `<div class="m-pic${isSkin ? " m-pic-skin" : ""}"><img src="${img}" alt="" loading="lazy" draggable="false" /></div>`}
            <div class="m-info">
              <div class="m-name">${nameHtml}</div>
              <div class="m-sub">${kindTag} · <b style="color:#e2e8f0;">${escHtml(l.seller || "익명")}</b>${mine ? ` <span style="color:#fde68a;">(나)</span>` : ""} · ${marketAgo(l.ts)}</div>
            </div>
            <div class="m-price">${l.price.toLocaleString()}G</div>
            ${btn}
          </div>`;
        }).join("");
      }
    }
    if (stEl) stEl.textContent = marketFilter === "done" ? T("🕒 최신 거래 순 · 상위 50건", "🕒 Latest trades first · top 50") : (me ? T(`로그인: ${me} · 등록비 5%(환불X) · 판매 수수료 5%`, `Logged in: ${me} · Listing fee 5% (non-refundable) · Sales fee 5%`) : T("닉네임을 입력하면 등록·구매·정산이 가능해요", "Enter a nickname to list, buy, and claim"));
    updateMarketBadges();
  }
  // v532: 🏷️ 거래소 필터 탭 라벨 KO/EN (전체 · 🏠 우리집 · 스킨 · 스킨권 · 거래완료)
  function updateMarketLang() {
    const en = (typeof LANG !== "undefined" && LANG === "en");
    const labels = { all: ["전체", "All"], home: ["🏠 우리집", "🏠 My Home"], skin: ["스킨", "Skin"], ticket: ["🎟️ 스킨권", "🎟️ Ticket"], done: ["거래완료", "Done"] };
    document.querySelectorAll("[data-mfilter]").forEach(b => {
      const m = labels[b.getAttribute("data-mfilter")];
      if (m) b.textContent = en ? m[1] : m[0];
    });
    const sb = document.getElementById("marketSortBtn");
    if (sb) sb.textContent = marketSort === "low" ? (en ? "💸 Lowest" : "💸 최저가순") : (en ? "🕒 Latest" : "🕒 최신순");
  }
  function openMarket() {
    document.getElementById("marketScreen")?.classList.add("open");
    renderMarket();
    refreshMarketListings().then(() => { renderMarket(); });
    refreshMarketPayouts();
    if (marketFilter === "done") refreshMarketLogs().then(() => { if (marketFilter === "done") renderMarket(); });
  }
  function closeMarket() {
    document.getElementById("marketScreen")?.classList.remove("open");
    if (_catRoomOpen) renderCatShelter();
    // v532: 수족관 모달 위에서 연 거래소라면 닫을 때 수족관 화면 새로고침
    try { const _aqm = document.getElementById("aquariumModal"); if (_aqm && _aqm.classList && _aqm.classList.contains("open") && typeof renderAquarium === "function") renderAquarium(); } catch (e) {}
  }

  // --- v343 UI wiring ---
  // v529: 🏠 로비 '우리집' 버튼 → 4방 허브 모달 (내 집) · 모달 내 버튼/닫기 배선
  document.getElementById("openCatRoomBtn")?.addEventListener("click", () => openMyHome());
  document.getElementById("myHomeCloseBtn")?.addEventListener("click", closeMyHome);
  document.getElementById("myHomeCloseXBtn")?.addEventListener("click", closeMyHome);
  document.getElementById("myHomeModal")?.addEventListener("click", (e) => { if (e.target === document.getElementById("myHomeModal")) closeMyHome(); });
  document.getElementById("myHomeCatRoomBtn")?.addEventListener("click", () => { enterMyHomeCatRoom(); });
  document.getElementById("myHomeAquariumBtn")?.addEventListener("click", () => { enterMyHomeAquarium(); }); // v530: 수족관 LIVE
  [["myHomeMyRoomBtn", "내방", "My Room"], ["myHomeStudyBtn", "서재", "Study"]].forEach(([id, ko, en]) => {
    document.getElementById(id)?.addEventListener("click", () => myHomeToastSoon(ko, en));
  });
  document.getElementById("openMarketBtn")?.addEventListener("click", () => openMarket());
  document.getElementById("shelterMarketBtn")?.addEventListener("click", () => openMarket());
  document.getElementById("aqMarketBtn")?.addEventListener("click", () => openMarket()); // v532: 🐠 수족관 모달 → 🏷️ 거래소 거래 동선
  document.getElementById("closeCatShelterBtn")?.addEventListener("click", closeCatShelter);
  document.getElementById("shelterExitBtn")?.addEventListener("click", closeCatShelter);
  document.getElementById("catShelterScreen")?.addEventListener("click", (e) => { if (e.target === document.getElementById("catShelterScreen")) closeCatShelter(); });
  document.getElementById("shelterCatDexBtn")?.addEventListener("click", () => { renderCatDex(); document.getElementById("catDexScreen")?.classList.add("open"); });
  document.getElementById("shelterItemDexBtn")?.addEventListener("click", () => { renderCatItemDex(); document.getElementById("catItemDexScreen")?.classList.add("open"); });
  // --- v350: 고양이방 업그레이드 · 내 방 자랑하기 · 방 구경 좋아요 · 컬렉션 랭킹 방 구경 ---
  document.getElementById("shelterUpgradeBtn")?.addEventListener("click", () => { shelterUpgrade(); });
  // v462: 🏠 집 변경 모달
  document.getElementById("shelterChangeRoomBtn")?.addEventListener("click", () => { openCatRoomPicker(); });
  document.getElementById("closeCatRoomPickerBtn")?.addEventListener("click", closeCatRoomPicker);
  document.getElementById("catRoomPickerScreen")?.addEventListener("click", (e) => { if (e.target === document.getElementById("catRoomPickerScreen")) closeCatRoomPicker(); });
  document.getElementById("shelterShareBtn")?.addEventListener("click", () => { try { trackBtnClick("share_shelter"); } catch (e) {} shareMyShelterRoom(); }); // v415: 클릭 즉시 집계
  document.getElementById("shelterLikeBtn")?.addEventListener("click", () => { shelterSendLike(); });
  // --- v530: 🐠 수족관 이벤트 배선 (열기/닫기 · 수조 피커/업그레이드 · 자랑 · 도감 · 좋아요) ---
  document.getElementById("closeAquariumBtn")?.addEventListener("click", closeAquarium);
  document.getElementById("aqExitBtn")?.addEventListener("click", closeAquarium);
  document.getElementById("aquariumModal")?.addEventListener("click", (e) => { if (e.target === document.getElementById("aquariumModal")) closeAquarium(); });
  document.getElementById("aqChangeRoomBtn")?.addEventListener("click", () => { openAqRoomPicker(); });
  document.getElementById("aqUpgradeBtn")?.addEventListener("click", () => { aqUpgrade(); });
  document.getElementById("aqShareBtn")?.addEventListener("click", () => { shareMyAquarium(); });
  // v570: 🐟 내 물고기 · 🏺 장식 컬렉션 — 독립 팝업 (배경 클릭 · ✕ 닫기 모두 수족관은 그대로 유지)
  document.getElementById("aqFishDexBtn")?.addEventListener("click", () => { openAqDex("fish"); });
  document.getElementById("aqItemDexBtn")?.addEventListener("click", () => { openAqDex("item"); });
  document.getElementById("closeAqFishDexBtn")?.addEventListener("click", closeAqDex);
  document.getElementById("closeAqItemDexBtn")?.addEventListener("click", closeAqDex);
  document.getElementById("aqFishDexScreen")?.addEventListener("click", (e) => { if (e.target === document.getElementById("aqFishDexScreen")) closeAqDex(); });
  document.getElementById("aqItemDexScreen")?.addEventListener("click", (e) => { if (e.target === document.getElementById("aqItemDexScreen")) closeAqDex(); });
  document.getElementById("aqLikeBtn")?.addEventListener("click", () => { aqSendLike(); });
  document.getElementById("closeAqRoomPickerBtn")?.addEventListener("click", closeAqRoomPicker);
  document.getElementById("aqRoomPickerModal")?.addEventListener("click", (e) => { if (e.target === document.getElementById("aqRoomPickerModal")) closeAqRoomPicker(); });
  document.querySelectorAll("#rankList, #resRankList").forEach(listEl => {
    listEl.addEventListener("click", (e) => {
      const t = (e.target instanceof Element) ? e.target.closest("[data-visit-nick]") : null;
      if (!t) return;
      const vnick = t.getAttribute("data-visit-nick") || "";
      if (vnick) openMyHomeVisit(vnick); // v529: 구경 → ○○님의 우리집 허브(고양이방은 모달에서 선택)
    });
  });
  document.getElementById("closeCatDexBtn")?.addEventListener("click", () => document.getElementById("catDexScreen")?.classList.remove("open"));
  document.getElementById("closeCatItemDexBtn")?.addEventListener("click", () => document.getElementById("catItemDexScreen")?.classList.remove("open"));
  // --- v567: 🐾 입양 보내기 · 👑 시조의 고양이/물고기 이벤트 배선 ---
  document.getElementById("catAdoptBtn")?.addEventListener("click", () => { openAdoptOut("cat"); });
  document.getElementById("fishAdoptBtn")?.addEventListener("click", () => { openAdoptOut("fish"); });
  document.getElementById("adoptCloseXBtn")?.addEventListener("click", closeAdoptOut);
  document.getElementById("adoptCancelBtn")?.addEventListener("click", closeAdoptOut);
  document.getElementById("adoptDoneBtn")?.addEventListener("click", closeAdoptOut);
  document.getElementById("adoptConfirmBtn")?.addEventListener("click", () => { confirmAdoptOut(); });
  document.getElementById("adoptAgainBtn")?.addEventListener("click", () => { adoptAgain(); });
  document.getElementById("adoptOutModal")?.addEventListener("click", (e) => { if (e.target === document.getElementById("adoptOutModal")) closeAdoptOut(); });
  document.getElementById("adoptList")?.addEventListener("click", (e) => {
    const t = (e.target instanceof Element) ? e.target.closest("[data-adopt-dec],[data-adopt-inc]") : null;
    if (!t) return;
    const dec = t.getAttribute("data-adopt-dec");
    const inc = t.getAttribute("data-adopt-inc");
    if (dec != null) adjustAdoptSel(Number(dec), -1);
    else if (inc != null) adjustAdoptSel(Number(inc), 1);
  });
  document.getElementById("ancUnlockOkBtn")?.addEventListener("click", closeAncestorUnlockModal);
  document.getElementById("ancestorUnlockModal")?.addEventListener("click", (e) => { if (e.target === document.getElementById("ancestorUnlockModal")) closeAncestorUnlockModal(); });
  document.getElementById("closeMarketBtn")?.addEventListener("click", closeMarket);
  document.querySelectorAll("[data-mfilter]").forEach(b => {
    b.addEventListener("click", () => {
      marketFilter = b.getAttribute("data-mfilter") || "all";
      renderMarket();
      if (marketFilter === "done") refreshMarketLogs().then(() => { if (marketFilter === "done") renderMarket(); });
    });
  });
  document.getElementById("marketSortBtn")?.addEventListener("click", () => { marketSort = marketSort === "low" ? "new" : "low"; renderMarket(); });
  document.getElementById("marketRefreshBtn")?.addEventListener("click", async () => {
    const st = document.getElementById("marketState"); if (st) st.textContent = "불러오는 중...";
    await refreshMarketListings(); await refreshMarketPayouts(); if (marketFilter === "done") await refreshMarketLogs(); renderMarket();
  });
  document.getElementById("marketSellToggleBtn")?.addEventListener("click", () => {
    const p = document.getElementById("marketSellPanel");
    if (!p) return;
    const isOpen = p.style.display === "flex";
    p.style.display = isOpen ? "none" : "flex";
    if (!isOpen) {
      const pp = document.getElementById("marketPayoutPanel"); if (pp) pp.style.display = "none";
      // v580: 폼을 열 때 항목이 있는 첫 카테고리 자동 선택 (이전에 고른 탭이 비었으면 첫 보유 카테고리로)
      try { if (!marketSellCat || !marketSellCatOptions(marketSellCat).length) marketSellCat = marketSellDefaultCat(); } catch (e) {}
      renderMarketSellPanel();
    }
  });
  // v580: 등록 카테고리 탭 클릭 → 해당 카테고리의 보유 항목만 필터링 + 첫 항목 자동 선택 (0개면 안내·비활성)
  document.getElementById("marketSellTabs")?.addEventListener("click", (e) => {
    const t = (e.target instanceof Element) ? e.target.closest("[data-msellcat]") : null;
    if (!t) return;
    const c = t.getAttribute("data-msellcat") || "";
    if (!MARKET_SELL_CATS.some(x => x.id === c)) return;
    marketSellCat = c;
    renderMarketSellPanel();
  });
  document.getElementById("marketSellSelect")?.addEventListener("change", () => { updateMarketListFeeHint(); });
  document.getElementById("marketPayoutBtn")?.addEventListener("click", () => {
    const pp = document.getElementById("marketPayoutPanel");
    if (!pp) return;
    const isOpen = pp.style.display === "flex";
    pp.style.display = isOpen ? "none" : "flex";
    if (!isOpen) {
      const sp = document.getElementById("marketSellPanel"); if (sp) sp.style.display = "none";
      renderMarketPayoutPanel();
      refreshMarketPayouts();
    }
  });
  document.getElementById("marketSellPrice")?.addEventListener("input", updateMarketListFeeHint); // v475: 등록비 5% 실시간 예시
  document.getElementById("marketSellSubmitBtn")?.addEventListener("click", async () => {
    const sel = document.getElementById("marketSellSelect");
    const inp = document.getElementById("marketSellPrice");
    if (!sel || !inp) return;
    const v = sel.value || "";
    if (!v || v.indexOf(":") < 0) { showToast("등록할 고양이·용품·물고기·수족관장식·스킨·스킨권이 없어요!"); return; }
    const parts = v.split(":");
    const kind = parts[0] === "item" ? "item" : (parts[0] === "skin" ? "skin" : (parts[0] === "ticket" ? "ticket" : (parts[0] === "fish" ? "fish" : (parts[0] === "aqItem" ? "aqItem" : "cat")))); // v532: 🐟 물고기 · 🏺 수족관장식
    const itemId = kind === "skin" ? String(parts[1] || "") : Math.floor(Number(parts[1]) || 0);
    const price = Math.floor(Number(inp.value) || 0);
    if (!Number.isFinite(price) || price < 1000) { showToast("최소 가격은 1,000G예요!"); return; }
    const ok = await marketCreateListing(kind, itemId, price);
    if (ok) inp.value = "";
    // v580: 보던 카테고리를 다 올렸으면 남은 보유 항목이 있는 다음 카테고리로 자동 이동
    if (ok && !marketSellCatOptions(marketSellCat).length) marketSellCat = marketSellDefaultCat();
    updateMarketListFeeHint();
    renderMarket();
  });
  document.getElementById("marketClaimAllBtn")?.addEventListener("click", () => claimAllMarketPayouts());
  document.getElementById("marketList")?.addEventListener("click", (e) => {
    const t = (e.target instanceof Element) ? e.target.closest("[data-mbuy],[data-mcancel]") : null;
    if (!t) return;
    const key = t.getAttribute("data-mbuy") || t.getAttribute("data-mcancel");
    const listing = (window._marketListings || []).find(l => l.key === key);
    if (!listing) return;
    if (t.hasAttribute("data-mbuy")) marketBuyListing(listing);
    else marketCancelListing(listing);
  });
  document.getElementById("playerNameInput")?.addEventListener("blur", () => { try { refreshMarketPayouts(); } catch (e) {} });
  setTimeout(() => { try { refreshMarketPayouts(); } catch (e) {} }, 1900);
  setInterval(() => {
    const ms = document.getElementById("marketScreen");
    if (ms && ms.classList.contains("open") && !_marketBusy) {
      refreshMarketListings().then(() => {
        if (!ms.classList.contains("open") || _marketBusy) return;
        if (marketFilter === "done") refreshMarketLogs().then(() => { if (ms.classList.contains("open") && !_marketBusy && marketFilter === "done") renderMarket(); });
        else renderMarket();
      });
    }
  }, 15000);

  // === v357: 🃏 엽서 짝맞추기 (4×5 Memory Card Flip) + 🐟 츄르 ===
  const CARD_FLIP_COLS = 4;
  const CARD_FLIP_ROWS = 5;
  const CARD_FLIP_PAIRS = 10;
  const CARD_FLIP_MAX_ATTEMPTS = 20;
  const CARD_FLIP_PEEK_MS = 3000;
  const CARD_FLIP_MISMATCH_MS = 650;
  function buildCardFlipPool() {
    const pool = [];
    CAT_LIST.forEach(c => { pool.push({ key: `cat:${c.id}`, kind: "cat", id: c.id, name: c.name, img: catPostcardUrl(c.id) }); });
    CAT_ITEM_LIST.forEach(it => { pool.push({ key: `item:${it.id}`, kind: "item", id: it.id, name: it.name, img: catItemPostcardUrl(it.id) }); });
    return pool;
  }
  function shuffleCardFlipArray(arr, rng) {
    const r = typeof rng === "function" ? rng : Math.random;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }
  function buildCardFlipDeck(rng) {
    const r = typeof rng === "function" ? rng : Math.random;
    const picked = shuffleCardFlipArray(buildCardFlipPool(), r).slice(0, CARD_FLIP_PAIRS);
    const deck = [];
    picked.forEach(p => {
      deck.push({ key: p.key, kind: p.kind, id: p.id, name: p.name, img: p.img, uid: `${p.key}#0` });
      deck.push({ key: p.key, kind: p.kind, id: p.id, name: p.name, img: p.img, uid: `${p.key}#1` });
    });
    return shuffleCardFlipArray(deck, r);
  }
  const cardFlip = {
    open: false, deck: [], flipped: [], matched: [], attempts: CARD_FLIP_MAX_ATTEMPTS, pairs: 0,
    locked: true, resolved: false, peekTimer: 0, peekInt: 0, flipTimer: 0, round: 0, lastToast: "",
    startedAt: 0, lastTimeMs: 0, // v418: 🃏 카드 최단 클리어 랭킹용 타이머 (암기 3초 종료 후부터 측정)
  };
  function _cfAllCards() {
    const grid = _cfEl("cardFlipGrid");
    return (grid && grid.querySelectorAll) ? Array.from(grid.querySelectorAll(".cf-card")) : [];
  }
  function _cfCardElByIdx(idx) {
    return _cfAllCards().find(n => n.getAttribute("data-cf-idx") === String(idx)) || null;
  }
  function setCardFlipHint(txt) {
    const el = _cfEl("cardFlipHint");
    if (el) el.textContent = txt;
  }
  function updateCardFlipHUD() {
    const a = _cfEl("cardFlipAttempts");
    if (a) a.textContent = `남은 기회: ${cardFlip.attempts} / ${CARD_FLIP_MAX_ATTEMPTS}`;
    const p = _cfEl("cardFlipPairs");
    if (p) p.textContent = `맞춘 짝: ${cardFlip.pairs} / ${CARD_FLIP_PAIRS}`;
    const b = _cfEl("cardFlipChuruBadge");
    if (b) b.textContent = `🐟 츄르 ${churuCount()}`;
    const sh = _cfEl("catShelterChuru");
    if (sh) sh.textContent = `🐟 츄르 ${churuCount()}`;
  }
  function renderCardFlipBoard() {
    const grid = _cfEl("cardFlipGrid");
    if (!grid) return;
    grid.innerHTML = cardFlip.deck.map((c, idx) => (
      `<button type="button" class="cf-card flipped" data-cf-idx="${idx}" data-cf-key="${escHtml(c.key)}" aria-label="엽서 카드 ${idx + 1}">` +
      `<span class="cf-inner">` +
      `<span class="cf-face cf-back"><span class="cf-paw">🐾</span></span>` +
      `<span class="cf-face cf-front"><img src="${c.img}" alt="${escHtml(c.name)}" draggable="false" /></span>` +
      `</span></button>`
    )).join("");
  }
  function startCardFlipRound() {
    bumpPlayCount("cardflip"); // v460: 📊 카드 짝맞추기 라운드 시작마다 1회 집계 (열기·다시 도전 공통 · 모달 열기만으론 미집계)
    if (cardFlip.peekTimer) clearTimeout(cardFlip.peekTimer);
    if (cardFlip.peekInt) clearInterval(cardFlip.peekInt);
    if (cardFlip.flipTimer) clearTimeout(cardFlip.flipTimer);
    cardFlip.peekTimer = 0; cardFlip.peekInt = 0; cardFlip.flipTimer = 0;
    cardFlip.round++;
    cardFlip.deck = buildCardFlipDeck();
    cardFlip.flipped = [];
    cardFlip.matched = [];
    cardFlip.attempts = CARD_FLIP_MAX_ATTEMPTS;
    cardFlip.pairs = 0;
    cardFlip.locked = true;
    cardFlip.resolved = false;
    cardFlip.lastToast = "";
    cardFlip.startedAt = 0; cardFlip.lastTimeMs = 0; // v418: 카드 클리어 타이머 리셋
    // 10장의 수채화 엽서를 미리 불러와 오프닝 3.0초 암기 동안 바로 보여줌
    if (typeof Image !== "undefined") cardFlip.deck.forEach(c => { try { const im = new Image(); im.src = c.img; } catch (e) {} });
    renderCardFlipBoard();
    const banner = _cfEl("cardFlipBanner");
    if (banner) { banner.style.display = "none"; banner.textContent = ""; }
    updateCardFlipHUD();
    const total = CARD_FLIP_PEEK_MS / 1000;
    setCardFlipHint(`👀 외워 두세요! ${total.toFixed(1)}초`);
    const myRound = cardFlip.round;
    let left = total;
    cardFlip.peekInt = setInterval(() => {
      left -= 0.5;
      if (left > 0.05 && cardFlip.round === myRound) setCardFlipHint(`👀 외워 두세요! ${left.toFixed(1)}초`);
    }, 500);
    cardFlip.peekTimer = setTimeout(() => {
      cardFlip.peekTimer = 0;
      if (cardFlip.peekInt) { clearInterval(cardFlip.peekInt); cardFlip.peekInt = 0; }
      if (cardFlip.round !== myRound || !cardFlip.open) return;
      _cfAllCards().forEach(n => n.classList.remove("flipped"));
      cardFlip.locked = false;
      cardFlip.startedAt = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now(); // v418: 클리어 타이머 시작
      try { publishMinigameLive(); } catch (e) {} // v435: 암기 종료 → 플레이 상태 발행
      setCardFlipHint("같은 그림의 엽서 2장을 찾아 짝을 맞혀 보세요!");
    }, CARD_FLIP_PEEK_MS);
    try { publishMinigameLive(); } catch (e) {} // v435: 라운드 시작(암기 3초) → 실시간 플레이중 카드 상태 발행
  }
  function _cfToast(msg) {
    cardFlip.lastToast = msg;
    try { showToast(msg); } catch (e) {}
  }
  function _cfFinish(won) {
    if (cardFlip.resolved) return;
    cardFlip.resolved = true;
    cardFlip.locked = true;
    if (cardFlip.flipTimer) { clearTimeout(cardFlip.flipTimer); cardFlip.flipTimer = 0; }
    if (cardFlip.peekTimer) { clearTimeout(cardFlip.peekTimer); cardFlip.peekTimer = 0; }
    if (cardFlip.peekInt) { clearInterval(cardFlip.peekInt); cardFlip.peekInt = 0; }
    try { publishMinigameLive(); } catch (e) {} // v435: 카드 라운드 종료(성공/실패) 상태 발행
    const banner = _cfEl("cardFlipBanner");
    if (won) {
      // v418: 🃏 카드 최단 클리어 기록 (로컬 + Firebase /cardflip_ranks · 최단 시간만 갱신)
      const _cfNow = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      cardFlip.lastTimeMs = cardFlip.startedAt > 0 ? Math.max(1, Math.round(_cfNow - cardFlip.startedAt)) : 0;
      try { if (cardFlip.lastTimeMs > 0) submitCardFlipRank(cardFlip.lastTimeMs); } catch (e) {}
      meta.churu = churuCount() + 1;
      saveMetaLocal();
      if (typeof pushMetaToCloud === "function") pushMetaToCloud();
      const n = churuCount();
      if (banner) {
        banner.style.display = "block";
        banner.style.color = "#fef08a";
        banner.style.borderColor = "rgba(253,224,71,0.85)";
        banner.style.background = "linear-gradient(180deg, rgba(120,53,15,0.9), rgba(35,22,8,0.95))";
        banner.textContent = `🎉 클리어! 츄르 +1 획득! (보유 ${n}개)`;
      }
      setCardFlipHint("모든 짝을 찾았어요! 🐟 츄르를 받았어요");
      updateCardFlipHUD();
      try { triggerJuice("bigwin", _cfEl("cardFlipGrid")); } catch (e) {}
      _cfToast(`🎉 클리어! 츄르 +1 획득! (보유 ${n}개)`);
    } else {
      _cfAllCards().forEach(n => {
        if (!n.classList.contains("matched")) { n.classList.add("flipped", "cf-lost"); }
      });
      if (banner) {
        banner.style.display = "block";
        banner.style.color = "#fca5a5";
        banner.style.borderColor = "rgba(248,113,113,0.65)";
        banner.style.background = "linear-gradient(180deg, rgba(69,10,10,0.9), rgba(15,23,42,0.95))";
        banner.textContent = `😢 기회 소진! (${cardFlip.pairs}/${CARD_FLIP_PAIRS}쌍 성공)`;
      }
      setCardFlipHint("아쉬워요! 무료니까 다시 도전해 보세요");
      updateCardFlipHUD();
      try { triggerJuice("fail", _cfEl("cardFlipGrid")); } catch (e) {}
      _cfToast(`😢 기회 소진! (${cardFlip.pairs}/${CARD_FLIP_PAIRS}쌍 성공)`);
    }
  }
  function flipCardAt(idx) {
    if (!cardFlip.open || cardFlip.locked || cardFlip.resolved) return false;
    if (cardFlip.flipped.length >= 2) return false;
    const card = cardFlip.deck[idx];
    if (!card) return false;
    if (cardFlip.matched.indexOf(card.key) >= 0) return false;
    if (cardFlip.flipped.indexOf(idx) >= 0) return false;
    const el = _cfCardElByIdx(idx);
    if (!el) return false;
    el.classList.add("flipped");
    cardFlip.flipped.push(idx);
    try { sfxUiClick(); } catch (e) {}
    if (cardFlip.flipped.length < 2) return true;
    // 두 번째 카드 공개 → 기회 1회 차감
    cardFlip.attempts = Math.max(0, cardFlip.attempts - 1);
    const iA = cardFlip.flipped[0], iB = cardFlip.flipped[1];
    const cA = cardFlip.deck[iA], cB = cardFlip.deck[iB];
    updateCardFlipHUD();
    if (cA.key === cB.key) {
      cardFlip.matched.push(cA.key);
      cardFlip.pairs++;
      cardFlip.flipped = [];
      const elA = _cfCardElByIdx(iA);
      [elA, el].forEach(n => { if (n) n.classList.add("matched"); });
      updateCardFlipHUD();
      try { publishMinigameLive(); } catch (e) {} // v435: 짝 맞춤 → 맞춘 갯수 갱신
      try { triggerJuice("success", el); } catch (e) {}
      try { sfxCatPurr(1.12); } catch (e) {}
      if (cardFlip.pairs >= CARD_FLIP_PAIRS) { _cfFinish(true); return true; }
      if (cardFlip.attempts <= 0) { _cfFinish(false); return true; }
      return true;
    }
    // 불일치 → 살짝 흔들리고 약 650ms 뒤 두 장 모두 뒤집기 (그동안 클릭 차단)
    cardFlip.locked = true;
    const elA = _cfCardElByIdx(iA);
    [elA, el].forEach(n => { if (n) n.classList.add("shake"); });
    cardFlip.flipTimer = setTimeout(() => {
      cardFlip.flipTimer = 0;
      [elA, el].forEach(n => { if (n) { n.classList.remove("shake"); n.classList.remove("flipped"); } });
      cardFlip.flipped = [];
      cardFlip.locked = false;
      if (cardFlip.attempts <= 0) _cfFinish(false);
    }, CARD_FLIP_MISMATCH_MS);
    return true;
  }
  function _onCardFlipTap(e) {
    const el = (e && e.target && typeof e.target.closest === "function") ? e.target.closest(".cf-card") : null;
    if (!el) return;
    const idx = Number(el.getAttribute("data-cf-idx"));
    if (!Number.isInteger(idx)) return;
    flipCardAt(idx);
  }
  function openCardFlip() {
    cardFlip.open = true;
    const scr = _cfEl("cardFlipScreen");
    if (scr) scr.classList.add("open");
    updateCardFlipHUD();
    refreshChuruUI();
    startCardFlipRound();
  }
  function closeCardFlip() {
    if (cardFlip.peekTimer) { clearTimeout(cardFlip.peekTimer); cardFlip.peekTimer = 0; }
    if (cardFlip.peekInt) { clearInterval(cardFlip.peekInt); cardFlip.peekInt = 0; }
    if (cardFlip.flipTimer) { clearTimeout(cardFlip.flipTimer); cardFlip.flipTimer = 0; }
    cardFlip.open = false;
    cardFlip.locked = true;
    cardFlip.resolved = true;
    const scr = _cfEl("cardFlipScreen");
    if (scr) scr.classList.remove("open");
    try { clearLivePresence(); } catch (e) {} // v435: 짝맞추기 닫기 → 실시간 플레이중 내역 정리
  }
  // 🐟 츄르 주기 — 길고양이 100% 확정 구조 (던전 길고양이 팝업)
  function catRescueChuru() {
    if (catRescueBusy) return false;
    if (churuCount() <= 0) {
      _cfToast(T("츄르가 없어요! 엽서 짝맞추기로 획득해 보세요!", "No Churu left! Earn some from Card Flip!"));
      try { sfxUiFail(); } catch (e) {}
      return false;
    }
    catRescueBusy = true;
    meta.churu = churuCount() - 1;
    const def = CAT_BY_ID[catRescueCatId] || CAT_LIST[0];
    addCatOwned("cat", catRescueCatId, 1); // 100% 확정 구조 (확률 판정 없음)
    saveMetaLocal();
    if (typeof pushMetaToCloud === "function") pushMetaToCloud();
    const cnt = catCountOf("cat", catRescueCatId);
    const gd = _cfEl("catRescueGold");
    if (gd) gd.textContent = T(`💰 보유 골드: ${Math.floor(Number(meta.gold) || 0).toLocaleString()} G`, `💰 Gold: ${Math.floor(Number(meta.gold) || 0).toLocaleString()} G`);
    const msg = _cfEl("catRescueMsg");
    if (msg) msg.innerHTML = `${T(`<span style="color:#86efac;">🎉 츄르 덕분에 100% 구조 성공!</span>`, `<span style="color:#86efac;">🎉 100% rescued thanks to Churu!</span>`)} <span style="color:#fde68a;font-size:10.5px;">(${escHtml(def.name)} ×${cnt} · ${T(`남은 츄르 ${churuCount()}개`, `${churuCount()} churu left`)})</span>`;
    try { triggerJuice("bigwin", document.querySelector("#catRescueScreen .ov-card")); } catch (e) {}
    try { sfxCatSuccess(); } catch (e) {}
    try { texts.push({ x: player.x, y: player.y - 54, txt: `🐱 ${def.name} 구조 성공!`, color: "#f9a8d4", life: 1.6, maxLife: 1.6, size: 16 }); } catch (e) {}
    const ow = _cfEl("catRescueOwn");
    if (ow) { ow.textContent = T(`보유 중 (×${cnt})`, `Owned (×${cnt})`); ow.style.color = "#93c5fd"; }
    const btns = _cfEl("catRescueBtns");
    if (btns) {
      btns.innerHTML = `<button id="catRescueDoneBtn" type="button" style="width:100%;font:inherit;padding:10px 6px;border-radius:10px;border:1.5px solid #fde68a;background:linear-gradient(180deg,#b45309,#78350f);color:#fef3c7;font-size:12.5px;font-weight:900;cursor:pointer;">${T("계속하기", "Continue")}</button>`;
      const done = _cfEl("catRescueDoneBtn");
      if (done) done.addEventListener("click", catRescueSkip);
    }
    try { syncHUD(); } catch (e) {}
    _cfToast(T("🎉 츄르 덕분에 100% 구조 성공!", "🎉 100% rescued thanks to Churu!"));
    return true;
  }
  _cfEl("openCardFlipBtn")?.addEventListener("click", openCardFlip);
  _cfEl("closeCardFlipBtn")?.addEventListener("click", closeCardFlip);
  _cfEl("cardFlipCloseBtn")?.addEventListener("click", closeCardFlip);
  _cfEl("cardFlipRetryBtn")?.addEventListener("click", startCardFlipRound);
  _cfEl("cardFlipGrid")?.addEventListener("click", _onCardFlipTap);
  setTimeout(() => { try { refreshChuruUI(); } catch (e) {} }, 120);


  // === v420: 🏎️ 제로백측정 (Cat Wheel 0→100 km/h · 실시간 연속 가속 · 정식 출시) + 📢 확성기권 + 🏆 미니게임 랭킹 3탭 ===
  const ZB_ASSET_V = 418;
  const ZB_FB_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app";
  const ZB_RANKS_URL = ZB_FB_BASE + "/zeroback_ranks";
  const ZB_CARD_RANKS_URL = ZB_FB_BASE + "/cardflip_ranks";
  // cat_wheel.png (680×982) 안 LCD 박스 정규화 좌표 [x0, y0, x1, y1] — 빈 LCD 유리에 맞춰 정확히 정렬
  const ZB_LED_UPPER = [0.1309, 0.0580, 0.8397, 0.2342];
  const ZB_LED_LOWER = [0.2853, 0.2678, 0.6853, 0.3411];
  const ZB_HOLE = { x0: 0.1779, x1: 0.7647, y0: 0.4827, y1: 0.8870 }; // 캣휠 통과 구멍(투명) 정규화 영역
  const ZB_WHEEL_ASPECT = 982 / 680;
  const ZB_GAUGE_ASPECT = 281 / 1096; // gauge_ui.png (1096×281)
  const ZB_TRACK = { x0: 0.0657, x1: 0.6807, y0: 0.3559, y1: 0.6406 }; // 게이지 안쪽 트랙 정규화 [x0, x1, y0, y1]
  const ZB_PAW = { cx: 0.8764, cy: 0.4448, rx: 0.0985, ry: 0.3843 }; // 둥근 발바닥 버튼 히트박스(타원, gauge_ui.png 정규화)
  // 게이지 존 — 트랙 [0..1] 구간과 가속 범위 (gauge_ui.png 색 경계 실측)
  const ZB_ZONES = [
    { id: "bad",     label: "BAD",     a: 0.0000, b: 0.1246, min: 0,  max: 0 },
    { id: "ok",      label: "OK",      a: 0.1246, b: 0.3398, min: 2,  max: 5 },
    { id: "good",    label: "GOOD",    a: 0.3398, b: 0.4748, min: 7,  max: 12 },
    { id: "perfect", label: "PERFECT", a: 0.4748, b: 0.5252, min: 15, max: 26 },
    { id: "good",    label: "GOOD",    a: 0.5252, b: 0.6602, min: 7,  max: 12 },
    { id: "ok",      label: "OK",      a: 0.6602, b: 0.8769, min: 2,  max: 5 },
    { id: "bad",     label: "BAD",     a: 0.8769, b: 1.0000, min: 0,  max: 0 },
  ];
  // v422: 바늘 왕복 속도(트랙 폭/초) = 0.70 + 1.30×(km/h/100) — 속도만큼 점점 빨라짐 (0 km/h ≈ 1.43초/스윕 · 50 km/h ≈ 0.74초 · 100 km/h ≈ 0.50초)
  const ZB_NEEDLE_BASE = 0.70;
  const ZB_NEEDLE_RAMP = 1.30;
  const ZB_PRESS_CD_MS = 80; // v422: 0.50초 만판 스윕에서도 꺾임 직후 탭이 먹히지 않게 160→80ms (1회 제한은 pressedThisSweep이 담당)
  const ZB_SHOUT_DAILY_MAX = 3; // v422: 확성기권 하루 최대 3장 (Asia/Seoul 자정 초기화)
  const ZB_FINISH_LOCK_MS = 650; // v425: 완주 카드가 뜨자마자 연속 탭으로 다시 하기·랭킹·닫기가 눌리지 않도록 0.65초(650ms) 클릭 잠금
  const ZB_HYPE_ROLL = 23;
  const ZB_MAX_SPEED = 100.0;
  // v420: 실시간 연속 가속 — 버튼을 누르지 않아도 기본 가속(+2.5 km/h/s)이 계속 올라가고(감속 없음),
  //       탭 보조(OK·GOOD·PERFECT)는 즉시 더하지 않고 burst 풀에 쌓아 ZB_BURST_DUR(0.5초) 동안 선형으로 부드럽게 방출
  const ZB_PASSIVE_ACCEL = 2.5;
  const ZB_BURST_DUR = 0.5;
  const ZB_CAT_URL = (id) => `./assets/ws/zeroback/cats/run_s_${String(Math.max(1, Math.min(24, Math.floor(Number(id) || 1)))).padStart(2, "0")}.png?v=${ZB_ASSET_V}`;
  // 7세그먼트 비트(bit0→a): a(위)=bit0 b(우상)=bit1 c(우하)=bit2 d(아래)=bit3 e(좌하)=bit4 f(좌상)=bit5 g(가운데)=bit6 — zbDrawDigit의 rects 배열도 이 순서 그대로여야 함
  const ZB_SEG_MAP = { "0": 0b0111111, "1": 0b0000110, "2": 0b1011011, "3": 0b1001111, "4": 0b1100110, "5": 0b1101101, "6": 0b1111101, "7": 0b0000111, "8": 0b1111111, "9": 0b1101111 };

  function zbZoneAt(pos) {
    let p = Number(pos);
    if (!isFinite(p)) p = 0;
    p = Math.max(0, Math.min(0.999999, p));
    for (let i = 0; i < ZB_ZONES.length; i++) {
      const z = ZB_ZONES[i];
      if (p >= z.a && p < z.b) return z;
    }
    return ZB_ZONES[ZB_ZONES.length - 1];
  }
  function zbRollGain(zoneId, rng) {
    const r = typeof rng === "function" ? rng : Math.random;
    const z = ZB_ZONES.find(v => v.id === zoneId) || ZB_ZONES[0];
    if (z.max <= z.min) return 0;
    const raw = z.min + r() * (z.max - z.min);
    const g = Math.round(raw * 10) / 10;
    return Math.max(z.min, Math.min(z.max, g));
  }
  function zbJudge(pos, rng) {
    const z = zbZoneAt(pos);
    const gain = zbRollGain(z.id, rng);
    return { id: z.id, label: z.label, gain: gain, hyped: z.id === "perfect" && gain >= ZB_HYPE_ROLL, a: z.a, b: z.b };
  }
  function zbNeedleSpeedAt(speed) {
    const h = Math.max(0, Math.min(100, Number(speed) || 0));
    return ZB_NEEDLE_BASE + ZB_NEEDLE_RAMP * (h / 100);
  }
  function zbStepNeedle(pos, dir, speed, dt) {
    const s = zbNeedleSpeedAt(speed);
    const d0 = dir < 0 ? -1 : 1;
    let p = (Number(pos) || 0) + d0 * s * dt;
    let d = d0;
    if (p >= 1) { p = 1; d = -1; }
    else if (p <= 0) { p = 0; d = 1; }
    // v421: bounced = 좌(0)·우(1) 끝에 닿아 실제로 방향이 꺾였는지 (dt=0 등으로 0에 머문 경우는 false)
    return { pos: p, dir: d, bounced: d !== d0 };
  }
  // v420: 한 프레임(dt)의 연속 가속 — 기본 가속 + 탭 가속 풀을 선형 램프로 방출(감속·순간 점프 없음 · 100.0에서 멈춤)
  function zbStepSpeed(speed, pool, rate, left, dt) {
    const d = Math.max(0, Math.min(0.05, Number(dt) || 0));
    let v = Math.max(0, Math.min(ZB_MAX_SPEED, Number(speed) || 0));
    let p = Math.max(0, Number(pool) || 0);
    let r = Math.max(0, Number(rate) || 0);
    let l = Math.max(0, Number(left) || 0);
    v += ZB_PASSIVE_ACCEL * d;
    if (l > 0 && p > 0) {
      const step = Math.min(p, r * d);
      v += step; p -= step; l -= d;
      if (l <= 0 || p <= 1e-9) { p = 0; l = 0; r = 0; }
    }
    if (v >= ZB_MAX_SPEED) { v = ZB_MAX_SPEED; p = 0; l = 0; r = 0; }
    return { speed: v, burstPool: p, burstRate: r, burstLeft: l };
  }
  function zbFormatSpeed(kmh) {
    const v = Math.max(0, Math.min(100, Number(kmh) || 0));
    return (Math.floor(v * 10 + 1e-6) / 10).toFixed(1).padStart(5, "0"); // "000.0" / "012.4" / "100.0"
  }
  function zbFormatTimer(ms) {
    const t = Math.max(0, Math.floor(Number(ms) || 0));
    const mm = Math.floor(t / 60000) % 100;
    const ss = Math.floor(t / 1000) % 60;
    const cc = Math.floor((t % 1000) / 10);
    return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}.${String(cc).padStart(2, "0")}`;
  }
  function zbFormatSec(ms) {
    // 스톱워치와 동일하게 10ms(0.01초) 절삭 — LED 타이머(00:09.22)와 결과 문구(9.22초)가 항상 일치
    const t = Math.max(0, Math.floor(Number(ms) || 0));
    const cs = Math.floor(t / 10);
    return `${Math.floor(cs / 100)}.${String(cs % 100).padStart(2, "0")}`;
  }
  function zbRankTimeMs(r) {
    if (!r || typeof r !== "object") return Infinity;
    if (typeof r.timeMs === "number" && isFinite(r.timeMs)) return Math.max(0, r.timeMs);
    if (typeof r.time === "number" && isFinite(r.time)) return Math.max(0, r.time * 1000); // legacy(초)
    return Infinity;
  }
  function zbSortRanks(list) {
    const arr = Array.isArray(list) ? list.filter(r => r && typeof r === "object" && isFinite(zbRankTimeMs(r))) : [];
    return arr.slice().sort((a, b) => (zbRankTimeMs(a) - zbRankTimeMs(b)) || ((Number(a.ts) || 0) - (Number(b.ts) || 0)));
  }
  function zbSortCardRanks(list) {
    const arr = Array.isArray(list) ? list.filter(r => r && typeof r === "object" && typeof r.timeMs === "number" && isFinite(r.timeMs)) : [];
    return arr.slice().sort((a, b) => (a.timeMs - b.timeMs) || ((Number(a.ts) || 0) - (Number(b.ts) || 0)));
  }
  function zbOwnedCats() {
    const out = [];
    if (typeof CAT_LIST === "undefined") return out;
    for (let i = 0; i < CAT_LIST.length; i++) {
      const c = CAT_LIST[i];
      const n = (typeof catCountOf === "function") ? catCountOf("cat", c.id) : Math.floor(Number(meta && meta.cats ? meta.cats[c.id] : 0) || 0);
      if (n > 0) out.push({ id: c.id, name: c.name, count: n });
    }
    return out;
  }
  function zbShoutTicketCount() {
    return (typeof meta === "object" && meta) ? Math.max(0, Math.floor(Number(meta.shoutTickets) || 0)) : 0;
  }
  // v422: Asia/Seoul(KST, UTC+9) 기준 YYYY-MM-DD — 플레이어 브라우저 시간대와 무관하게 UTC+9 오프셋으로 계산
  function zbKstDateStr(ms) {
    const t = (typeof ms === "number" && isFinite(ms)) ? ms : Date.now();
    const k = new Date(t + 9 * 3600 * 1000);
    const y = k.getUTCFullYear();
    const mo = String(k.getUTCMonth() + 1).padStart(2, "0");
    const da = String(k.getUTCDate()).padStart(2, "0");
    return `${y}-${mo}-${da}`;
  }
  let zbTestNoCloud = false; // verification hook 전용 — 실제 플레이·저장에는 영향 없음
  // v422: 확성기권 하루 3장 제한 — KST 날짜가 바뀌면 카운터 초기화, 3장 도달 후에는 지급하지 않고 티켓 수 유지
  function zbAwardShoutTicket(nowMs) {
    const todayKst = zbKstDateStr(nowMs);
    if (meta.shoutDailyDate !== todayKst) { meta.shoutDailyDate = todayKst; meta.shoutDailyCount = 0; }
    const dayCount = Math.max(0, Math.floor(Number(meta.shoutDailyCount) || 0));
    if (dayCount < ZB_SHOUT_DAILY_MAX) {
      meta.shoutDailyCount = dayCount + 1;
      meta.shoutTickets = zbShoutTicketCount() + 1;
    } else {
      meta.shoutDailyCount = ZB_SHOUT_DAILY_MAX;
    }
    saveMetaLocal();
    if (!zbTestNoCloud) { try { if (typeof pushMetaToCloud === "function") pushMetaToCloud(); } catch (e) {} }
    return meta.shoutTickets;
  }
  async function zbSubmitRank(timeMs, catId) {
    if (zbTestNoCloud) return { ok: false, reason: "test" };
    const nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim().slice(0, 10) : "";
    if (!nick || nick === "익명" || nick.toLowerCase() === "guest") return { ok: false, reason: "nonick" };
    if (typeof isRankExcludedNick === "function" && isRankExcludedNick(nick)) return { ok: false, reason: "excluded" }; // v472: 요로시쿠 — 제로백 랭킹 제출 차단
    const ms = Math.round(Number(timeMs) || 0);
    if (!(ms > 0)) return { ok: false, reason: "time" };
    const key = safeNickKey(nick);
    const url = `${ZB_RANKS_URL}/${key}.json`;
    try {
      const curRes = await fetch(url, { cache: "no-store" });
      const cur = (curRes && curRes.ok) ? await curRes.json() : null;
      const curMs = (cur && typeof cur === "object") ? zbRankTimeMs(cur) : Infinity;
      if (curMs <= ms) return { ok: true, improved: false, bestMs: curMs };
      const cid = Math.max(1, Math.min(24, Math.floor(Number(catId) || 1)));
      const catDef = (typeof CAT_BY_ID !== "undefined" && CAT_BY_ID[cid]) ? CAT_BY_ID[cid] : null;
      const rec = { nick: nick, catId: cid, catName: catDef ? catDef.name : "", timeMs: ms, ts: Date.now() };
      const putRes = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rec) });
      if (!putRes || !putRes.ok) return { ok: false, reason: "put" };
      // v626: 👑 제로백 랭킹 저장 성공 직후 1위 교체 확인 → 채팅 금색 알림 (실패해도 저장 유지)
      try { if (typeof queueRankLeaderCheck === "function") queueRankLeaderCheck("zeroback"); } catch (e) {}
      return { ok: true, improved: true, record: rec };
    } catch (e) { return { ok: false, reason: "network" }; }
  }
  async function submitCardFlipRank(timeMs) {
    if (zbTestNoCloud) return { ok: false, reason: "test" };
    const nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim().slice(0, 10) : "";
    if (!nick || nick === "익명" || nick.toLowerCase() === "guest") return { ok: false, reason: "nonick" };
    if (typeof isRankExcludedNick === "function" && isRankExcludedNick(nick)) return { ok: false, reason: "excluded" }; // v472: 요로시쿠 — 카드 랭킹 제출 차단
    const ms = Math.round(Number(timeMs) || 0);
    if (!(ms > 0)) return { ok: false, reason: "time" };
    const key = safeNickKey(nick);
    const url = `${ZB_CARD_RANKS_URL}/${key}.json`;
    try {
      const curRes = await fetch(url, { cache: "no-store" });
      const cur = (curRes && curRes.ok) ? await curRes.json() : null;
      const curMs = (cur && typeof cur === "object" && typeof cur.timeMs === "number" && isFinite(cur.timeMs)) ? cur.timeMs : Infinity;
      if (curMs <= ms) return { ok: true, improved: false, bestMs: curMs };
      const att = (typeof cardFlip !== "undefined" && cardFlip) ? Math.max(0, CARD_FLIP_MAX_ATTEMPTS - Math.max(0, Math.floor(Number(cardFlip.attempts) || 0))) : 0;
      const rec = { nick: nick, timeMs: ms, attempts: att, ts: Date.now() };
      const putRes = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(rec) });
      if (!putRes || !putRes.ok) return { ok: false, reason: "put" };
      // v626: 👑 카드 랭킹 저장 성공 직후 1위 교체 확인 → 채팅 금색 알림 (실패해도 저장 유지)
      try { if (typeof queueRankLeaderCheck === "function") queueRankLeaderCheck("card"); } catch (e) {}
      return { ok: true, improved: true, record: rec };
    } catch (e) { return { ok: false, reason: "network" }; }
  }

  // ---- 미니게임 랭킹 (퍼즐 · 카드 · 제로백[v420 전체 공개]) ----
  function zbRenderMiniRank(el) {
    if (!el) return;
    const tab = (typeof zbSyncMiniRankTabsUI === "function") ? zbSyncMiniRankTabsUI() : (window._miniRankTab || "puzzle");
    // v427: 종합(main)과 같은 5열 .rank-row 레이아웃·행높이·폰트·간격 — [순위] [이름 + 서브 2줄] [기록 시간] [골드 지표]
    const miniRow = (i, nameHtml, subHtml, timeHtml, goldHtml) =>
      `<div class="rank-row"><span class="rank-num">${i + 1}</span><span class="rank-char" style="display:flex;flex-direction:column;line-height:1.15;"><span style="color:#f8fafc;font-weight:900;">${nameHtml}</span><div style="display:flex;align-items:center;flex-wrap:wrap;gap:2px;line-height:1.15;margin-top:1px;"><span style="color:#38bdf8;font-size:9.5px;font-weight:700;">${subHtml}</span></div></span><span class="rank-time">${timeHtml}</span><span class="rank-kill"${goldHtml ? "" : ' style="visibility:hidden;"'}>${goldHtml || "-"}</span></div>`;
    let body = "";
    if (tab === "puzzle") {
      const pr = (window._puzzleRanks || []).slice().sort((a, b) => (b.stage || 0) - (a.stage || 0) || (a.time || 99999) - (b.time || 99999));
      if (!pr.length) body = `<div class="rank-row empty" style="justify-content:center;color:#fde68a;font-weight:800;padding:18px 8px;">${T("🧩 아직 퍼즐 클리어 기록이 없어요!", "🧩 No puzzle clears yet!")}</div>`;
      else body = pr.slice(0, 50).map((r, i) => {
        const nm = escHtml(r.playerName || "익명");
        const st = Number(r.stage || 0);
        const tm = fmtTime(r.time || 0);
        const stTxt = T(`${st}/${JIGSAW_TOTAL_STAGES}단계`, `Stage ${st}/${JIGSAW_TOTAL_STAGES}`);
        return miniRow(i, nm, T("🧩 엽서 직소 퍼즐", "🧩 Postcard Jigsaw"), tm, `<span style="font-size:10px;white-space:nowrap;">${stTxt}</span>`);
      }).join("");
    } else if (tab === "card") {
      const cr = zbSortCardRanks(window._cardRanks || []);
      if (!cr.length) body = `<div class="rank-row empty" style="justify-content:center;color:#c4b5fd;font-weight:800;padding:18px 8px;">${T("🃏 아직 카드 클리어 기록이 없어요!", "🃏 No card clears yet!")}</div>`;
      else body = cr.slice(0, 50).map((r, i) => {
        const nm = escHtml(r.nick || r.playerName || "익명");
        const att = (typeof r.attempts === "number" && r.attempts > 0) ? Number(r.attempts) : 0;
        return miniRow(i, nm, T("🃏 짝맞추기", "🃏 Card Flip"), `${zbFormatSec(r.timeMs)}${T("초", "s")}`, att > 0 ? `<span style="font-size:10px;white-space:nowrap;">${T(`${att}번 시도`, `${att} tries`)}</span>` : "");
      }).join("");
    } else {
      const zr = zbSortRanks(window._zerobackRanks || []);
      if (!zr.length) body = `<div class="rank-row empty" style="justify-content:center;color:#fca5a5;font-weight:800;padding:18px 8px;">${T("🏎️ 아직 제로백 기록이 없어요!", "🏎️ No 0-100 records yet!")}</div>`;
      else body = zr.slice(0, 50).map((r, i) => {
        const nm = escHtml(r.nick || r.playerName || "익명");
        const cid = Math.max(1, Math.min(24, Math.floor(Number(r.catId) || 1)));
        const cname = r.catName || ((typeof CAT_BY_ID !== "undefined" && CAT_BY_ID[cid]) ? CAT_BY_ID[cid].name : "");
        return miniRow(i, nm, `🐱 ${escHtml(cname)}`, `${zbFormatSec(zbRankTimeMs(r))}${T("초", "s")}`, "");
      }).join("");
    }
    el.innerHTML = body;
  }

  // ---- 제로백측정 게임 상태 / 렌더 ----
  const zb = {
    state: "closed", catId: 0, speed: 0, elapsedMs: 0, startAt: 0, finishMs: 0,
    needlePos: 0, needleDir: 1, lastPressAt: -1e9, lastJudge: null, pressedThisSweep: false, // v421: 1왕복 1회 제한 — 이번 스윕에서 이미 탭을 썼는지
    burstPool: 0, burstRate: 0, burstLeft: 0, lastAnimSpeed: -1, // v420: 탭 가속 풀을 부드럽게 방출하기 위한 상태
    cdTimers: [], raf: 0, refTimer: 0, shakeTimer: 0, pawTimer: 0,
    layout: {}, particles: [], fxUntil: 0, flashUntil: 0, zoneFlash: null,
    lastFrameAt: 0, lastClearMs: 0, lastWasPB: false,
    finishShownAt: 0, finishLockTimer: 0, // v425: 완주 카드 표시 시각(Date.now) · 650ms 잠금 해제 타이머
  };
  function zbEl(id) { return (typeof document !== "undefined" && document.getElementById) ? document.getElementById(id) : null; }

  function zbApplyStaticTexts() {
    _setTxt("zbTitleSub", "0 → 100 km/h");
    _setTxt("zbPickerTitle", T("🐱 내 보호소 고양이 선택", "🐱 Choose a shelter cat"));
    _setTxt("zbPickerSub", T("보호소에 있는 고양이로 0 → 100 km/h 제로백에 도전!", "Pick a cat from your shelter and hit 0 → 100 km/h!"));
    _setTxt("zbEmptyMsg", T("고양이방에 고양이가 없어요", "No cats in your shelter yet!"));
    _setTxt("zbStartBtn", T("🏁 출발!", "🏁 START!"));
    _setTxt("zbRetryBtn", T("🔄 다시 하기", "🔄 Retry"));
    _setTxt("zbRankBtn", T("🏆 랭킹", "🏆 Ranking"));
    _setTxt("zbFinishCloseBtn", T("닫기", "Close"));
    _setAriaLabel("zbCloseBtn", T("닫기", "Close"));
  }
  function zbApplyCat() {
    const el = zbEl("zbCatRun");
    if (el) el.style.backgroundImage = `url(${ZB_CAT_URL(zb.catId || 1)})`;
  }
  function zbRenderPicker() {
    const grid = zbEl("zbCatGrid"), empty = zbEl("zbEmptyMsg"), startBtn = zbEl("zbStartBtn"), best = zbEl("zbBestLine");
    if (!grid) return;
    const owned = zbOwnedCats();
    if (!owned.length) {
      grid.innerHTML = "";
      if (grid.style) grid.style.display = "none";
      if (empty) empty.style.display = "block";
      if (startBtn) startBtn.disabled = true;
      if (best) best.textContent = "";
      return;
    }
    if (grid.style) grid.style.display = "";
    if (empty) empty.style.display = "none";
    if (!owned.some(c => c.id === zb.catId)) zb.catId = owned[0].id;
    grid.innerHTML = owned.map(c => `<button type="button" class="zb-cat-card${c.id === zb.catId ? " zb-sel" : ""}" data-zb-cat="${c.id}"><img src="${catSpriteUrl(c.id)}" alt="" draggable="false" /><span class="zb-cat-nm">${escHtml(c.name)}</span><span class="zb-cat-cnt">×${c.count}</span></button>`).join("");
    if (startBtn) startBtn.disabled = false;
    const pb = Math.round(Number(meta.zerobackBestMs) || 0);
    if (best) best.textContent = pb > 0 ? T(`🏆 내 최고 기록: ${zbFormatSec(pb)}초`, `🏆 My best: ${zbFormatSec(pb)}s`) : T("🏆 아직 기록이 없어요", "🏆 No record yet");
    zbApplyCat();
  }
  function layoutZeroback() {
    const scr = zbEl("zerobackScreen"), stage = zbEl("zbStage");
    if (!scr || !stage) return;
    const w = stage.clientWidth || 360;
    const h = stage.clientHeight || 780;
    const gw = Math.round(Math.min(w - 16, 440));
    const gh = Math.round(gw * ZB_GAUGE_ASPECT);
    const gaugeTop = h - 10 - gh;
    const gaugeLeft = Math.round((w - gw) / 2);
    const maxWh = Math.max(180, gaugeTop - 12 - 50);
    const ww = Math.round(Math.min(w - 4, 470, maxWh / ZB_WHEEL_ASPECT));
    const wh = Math.round(ww * ZB_WHEEL_ASPECT);
    const wheelTop = Math.round(gaugeTop - 10 - wh); // 캣휠 받침·롤러가 게이지 바 위로 10px 여유
    const wheelLeft = Math.round((w - ww) / 2);
    const rh = Math.max(72, Math.min(152, Math.round(wh * 0.215)));
    const refLeft = 4;
    const refBottom = gaugeTop - 10; // 심판 신발도 게이지 바 위에 깔끔하게
    const holeL = wheelLeft + ZB_HOLE.x0 * ww, holeR = wheelLeft + ZB_HOLE.x1 * ww;
    const holeT = wheelTop + ZB_HOLE.y0 * wh, holeB = wheelTop + ZB_HOLE.y1 * wh;
    const holeW = holeR - holeL, holeH = holeB - holeT;
    // v419: 캣휠 통과 구멍(내접원 R≈199.5px/680px) 안에 24종 전신 스프라이트(2프레임)가 모두 들어오도록 0.75× 축소 · 발끝은 통과 구멍 하단에서 13.5% 위에 정렬
    const catH = Math.round(holeH * 0.64 * 0.75);
    const catW = Math.round(catH * (188 / 120));
    const catLeft = Math.round((holeL + holeR) / 2 - catW / 2);
    const catTop = Math.round(holeB - catH - Math.round(holeH * 0.135));
    const dpr = Math.max(1, Math.min(3, (typeof window !== "undefined" && window.devicePixelRatio) || 1));
    zb.layout = { w, h, dpr, gw, gh, gaugeTop, gaugeLeft, ww, wh, wheelTop, wheelLeft, rh, refLeft, refBottom, holeL, holeR, holeT, holeB, holeW, holeH, catW, catH, catLeft, catTop };
    const setBox = (el, l, t, ww2, hh2) => { if (!el) return; el.style.left = l + "px"; el.style.top = t + "px"; el.style.width = ww2 + "px"; el.style.height = hh2 + "px"; };
    setBox(zbEl("zbWheelWrap"), wheelLeft, wheelTop, ww, wh);
    const catEl = zbEl("zbCatRun");
    if (catEl) { catEl.style.left = (catLeft - wheelLeft) + "px"; catEl.style.top = (catTop - wheelTop) + "px"; catEl.style.width = catW + "px"; catEl.style.height = catH + "px"; }
    const refEl = zbEl("zbRefImg");
    if (refEl) { refEl.style.left = refLeft + "px"; refEl.style.bottom = (h - refBottom) + "px"; refEl.style.height = rh + "px"; refEl.style.width = "auto"; }
    setBox(zbEl("zbGaugeWrap"), gaugeLeft, gaugeTop, gw, gh);
    const finWrap = zbEl("zbFinish");
    if (finWrap) finWrap.style.bottom = Math.round(h - gaugeTop + 12) + "px"; // v425: 완주 카드가 하단 발바닥 버튼 영역(게이지 바)을 가리지 않고 그 위 여백(12px)에 뜨도록 보정
    const sizeCanvas = (el, cw, ch) => { if (!el) return; el.width = Math.max(1, Math.round(cw * dpr)); el.height = Math.max(1, Math.round(ch * dpr)); };
    sizeCanvas(zbEl("zbLed"), ww, wh);
    sizeCanvas(zbEl("zbGaugeCanvas"), gw, gh);
    sizeCanvas(zbEl("zbFxCanvas"), w, h);
    const fb = zbEl("zbFeedback");
    if (fb) fb.style.top = Math.round((holeT - wheelTop) + holeH * 0.06) + "px";
  }

  // ---- 빨간 7세그먼트 LED 렌더러 (캔버스) ----
  function zbDrawDigit(ctx, x, y, dw, dh, mask, onCol, offCol, glow) {
    const t = Math.max(1.4, Math.min(dw * 0.22, dh * 0.15));
    const gap = Math.max(0.7, t * 0.55);
    const hh = dh / 2;
    // v419: rects[i]는 ZB_SEG_MAP의 bit i와 1:1 — 반드시 a(bit0)→b→c→d→e→f→g(bit6) 순서
    const rects = [
      [x + t / 2 + gap, y, dw - t - gap * 2, t],                         // a · bit0
      [x + dw - t, y + t / 2 + gap, t, hh - t - gap],                    // b · bit1
      [x + dw - t, y + hh + t / 2 - 0.2, t, hh - t - gap],               // c · bit2
      [x + t / 2 + gap, y + dh - t, dw - t - gap * 2, t],                // d · bit3
      [x, y + hh + t / 2 - 0.2, t, hh - t - gap],                        // e · bit4
      [x, y + t / 2 + gap, t, hh - t - gap],                             // f · bit5
      [x + t / 2 + gap, y + hh - t / 2, dw - t - gap * 2, t],            // g · bit6
    ];
    for (let i = 0; i < 7; i++) {
      const on = (mask >> i) & 1;
      const r = rects[i];
      ctx.save();
      if (on) {
        ctx.fillStyle = onCol;
        ctx.shadowColor = "#ff2a18";
        ctx.shadowBlur = glow;
      } else {
        ctx.fillStyle = offCol;
        ctx.shadowBlur = 0;
      }
      ctx.fillRect(r[0], r[1], r[2], r[3]);
      ctx.restore();
    }
    // lit inner highlight (hot LED core)
    ctx.save();
    for (let i = 0; i < 7; i++) {
      if (!((mask >> i) & 1)) continue;
      const r = rects[i];
      ctx.fillStyle = "rgba(255,170,150,0.55)";
      if (r[2] >= r[3]) ctx.fillRect(r[0] + r[2] * 0.16, r[1] + r[3] * 0.28, r[2] * 0.68, Math.max(0.8, r[3] * 0.34));
      else ctx.fillRect(r[0] + r[2] * 0.28, r[1] + r[3] * 0.14, Math.max(0.8, r[2] * 0.34), r[3] * 0.72);
    }
    ctx.restore();
  }
  function zbDrawLedText(ctx, box, text, opts) {
    const o = opts || {};
    const bx = box[0] * o.w, by = box[1] * o.h, bw = (box[2] - box[0]) * o.w, bh = (box[3] - box[1]) * o.h;
    const chars = String(text || "").split("");
    const digits = chars.filter(c => c >= "0" && c <= "9").length;
    const dots = chars.filter(c => c === ".").length;
    const colons = chars.filter(c => c === ":").length;
    // layout in "digit height" units: dw = 0.50dh, gap = 0.06dh, dot = 0.14dh, colon = 0.14dh
    const unitPerDh = digits * 0.50 + (chars.length - digits) * 0.15 + (chars.length - 1) * 0.05;
    let dh = bh * 0.70;
    let dw = dh * 0.50;
    const availW = bw * 0.88;
    let total = unitPerDh * dh;
    if (total > availW) { const f = availW / total; dh *= f; dw = dh * 0.50; total = availW; }
    const gap = dh * 0.05, symW = dh * 0.15;
    total = digits * dw + (chars.length - digits) * symW + (chars.length - 1) * gap;
    let x = bx + (bw - total) / 2;
    const y = by + (bh - dh) / 2;
    const glow = o.glow || 4;
    const onCol = o.onCol || "#ff3b2e";
    const offCol = o.offCol || "rgba(86,20,18,0.55)";
    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (ch >= "0" && ch <= "9") {
        zbDrawDigit(ctx, x, y, dw, dh, ZB_SEG_MAP[ch], onCol, offCol, glow);
        x += dw + gap;
      } else if (ch === ".") {
        const r = Math.max(1.5, dw * 0.105);
        ctx.save();
        ctx.fillStyle = onCol; ctx.shadowColor = "#ff2a18"; ctx.shadowBlur = glow;
        ctx.beginPath(); ctx.arc(x + symW / 2, y + dh - r, r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        x += symW + gap;
      } else if (ch === ":") {
        const r = Math.max(1.4, dw * 0.09);
        ctx.save();
        ctx.fillStyle = onCol; ctx.shadowColor = "#ff2a18"; ctx.shadowBlur = glow;
        ctx.beginPath(); ctx.arc(x + symW / 2, y + dh * 0.32, r, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + symW / 2, y + dh * 0.68, r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        x += symW + gap;
      } else {
        x += symW + gap;
      }
    }
    ctx.restore();
  }
  function zbRenderLed(now) {
    const cv = zbEl("zbLed"); const L = zb.layout;
    if (!cv || !L || !L.ww) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    // v419: 매 프레임 캔버스 전체(백킹 스토어 픽셀 전부)를 확실히 비운 뒤 이번 프레임 숫자만 그림
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    const speedStr = zbFormatSpeed(zb.state === "racing" ? zb.speed : (zb.state === "finished" ? ZB_MAX_SPEED : zb.speed));
    const timerStr = zbFormatTimer(zb.state === "racing" ? zb.elapsedMs : (zb.state === "finished" ? zb.finishMs : zb.elapsedMs));
    const t = (typeof now === "number") ? now : 0;
    const hi = Math.max(0, Math.min(1, (zb.speed - 70) / 30));
    let glow = 3 + hi * 9;
    if (zb.state === "finished") { glow = 12 + Math.sin(t / 90) * 5; }
    zbDrawLedText(ctx, ZB_LED_UPPER, speedStr, { w: L.ww, h: L.wh, glow: glow });
    zbDrawLedText(ctx, ZB_LED_LOWER, timerStr, { w: L.ww, h: L.wh, glow: 2.5 + hi * 4 });
  }

  // ---- 게이지 바늘 · 발바닥 버튼 ----
  function zbDrawGauge(now) {
    const cv = zbEl("zbGaugeCanvas"); const L = zb.layout;
    if (!cv || !L || !L.gw) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    ctx.clearRect(0, 0, L.gw, L.gh);
    const tx0 = ZB_TRACK.x0 * L.gw, tx1 = ZB_TRACK.x1 * L.gw;
    const ty0 = ZB_TRACK.y0 * L.gh, ty1 = ZB_TRACK.y1 * L.gh;
    const tw = tx1 - tx0;
    const t = (typeof now === "number") ? now : 0;
    if (zb.zoneFlash) {
      const f = zb.zoneFlash; const age = (t - f.at) / 280;
      if (age >= 1) zb.zoneFlash = null;
      else {
        const col = f.id === "perfect" ? "253,224,71" : f.id === "good" ? "134,239,172" : f.id === "ok" ? "226,232,240" : "248,113,113";
        ctx.save();
        ctx.fillStyle = `rgba(${col},${(0.5 * (1 - age)).toFixed(3)})`;
        ctx.fillRect(tx0 + f.a * tw, ty0, (f.b - f.a) * tw, ty1 - ty0);
        ctx.restore();
      }
    }
    const nx = tx0 + Math.max(0, Math.min(1, zb.needlePos)) * tw;
    ctx.save();
    ctx.shadowColor = "rgba(255,255,255,0.9)"; ctx.shadowBlur = 7;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(nx - 1.5, ty0 - 1, 3, (ty1 - ty0) + 2);
    ctx.restore();
    // top pointer triangle
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(15,23,42,0.85)"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(nx, ty0 + 3);
    ctx.lineTo(nx - 7, ty0 - 9);
    ctx.lineTo(nx + 7, ty0 - 9);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // paw button ring pulse while racing
    if (zb.state === "racing") {
      const px = ZB_PAW.cx * L.gw, py = ZB_PAW.cy * L.gh, prx = ZB_PAW.rx * L.gw, pry = ZB_PAW.ry * L.gh;
      ctx.save();
      ctx.strokeStyle = "rgba(255,220,150,0.28)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(px, py, prx + 2, pry + 2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
  // v421: 1왕복 1회 제한 — 이번 스윕에 이미 탭을 쓴 동안 발바닥/게이지 잠금 표시(.zb-locked)
  function zbSetLocked(on) {
    const g = zbEl("zbGaugeWrap"); if (!g || !g.classList) return;
    if (on) g.classList.add("zb-locked"); else g.classList.remove("zb-locked");
  }
  function zbPawPressFx() {
    const g = zbEl("zbGaugeWrap"); if (!g || !g.classList) return;
    g.classList.add("zb-paw-pressed");
    if (zb.pawTimer) clearTimeout(zb.pawTimer);
    zb.pawTimer = setTimeout(() => { try { g.classList.remove("zb-paw-pressed"); } catch (e) {} zb.pawTimer = 0; }, 110);
  }
  function zbShake(level) {
    const stage = zbEl("zbStage"); if (!stage || !stage.classList) return;
    stage.classList.remove("zb-shake", "zb-shake-big");
    void stage.offsetWidth;
    stage.classList.add(level >= 2 ? "zb-shake-big" : "zb-shake");
    if (zb.shakeTimer) clearTimeout(zb.shakeTimer);
    zb.shakeTimer = setTimeout(() => { try { stage.classList.remove("zb-shake", "zb-shake-big"); } catch (e) {} zb.shakeTimer = 0; }, level >= 2 ? 360 : 240);
  }
  function zbShowFeedback(j) {
    const el = zbEl("zbFeedback"); const L = zb.layout; if (!el) return;
    let txt = "", col = "#fff", hype = false;
    if (j.id === "perfect") {
      if (j.hyped) { txt = T(`💥 대박! PERFECT +${j.gain.toFixed(1)}`, `💥 JACKPOT! PERFECT +${j.gain.toFixed(1)}`); col = "#fde047"; hype = true; }
      else { txt = `PERFECT! +${j.gain.toFixed(1)}`; col = "#fde047"; }
    } else if (j.id === "good") { txt = `GOOD +${j.gain.toFixed(1)}`; col = "#86efac"; }
    else if (j.id === "ok") { txt = `OK +${j.gain.toFixed(1)}`; col = "#e2e8f0"; }
    else { txt = "BAD +0"; col = "#fca5a5"; }
    el.textContent = txt;
    el.style.color = col;
    const base = (L && L.ww ? L.ww : 356);
    el.style.fontSize = Math.max(14, Math.round(base * (hype ? 0.056 : 0.072))) + "px";
    el.classList.remove("zb-fb-show", "zb-fb-hype");
    void el.offsetWidth;
    el.classList.add(hype ? "zb-fb-hype" : "zb-fb-show");
  }

  // ---- Web Audio 합성 효과음 (기존 음소거 soundOn 존중) ----
  function zbTone(freq, dur, type, vol, slideTo, delay) {
    if (!actx) return;
    try {
      const t = actx.currentTime + (delay || 0);
      const o = actx.createOscillator(); const g = actx.createGain();
      o.type = type || "square";
      o.frequency.setValueAtTime(Math.max(20, freq), t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  }
  function zbNoiseBurst(dur, vol, delay, freq, endFreq) {
    if (!actx || !noiseBuf) return;
    try {
      const t = actx.currentTime + (delay || 0);
      const src = actx.createBufferSource(); src.buffer = noiseBuf;
      const f = actx.createBiquadFilter(); f.type = "bandpass";
      f.frequency.setValueAtTime(freq || 900, t);
      if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
      const g = actx.createGain();
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(actx.destination);
      src.start(t); src.stop(t + dur + 0.02);
    } catch (e) {}
  }
  function zbSfx(kind) {
    if (!soundOn) return;
    try { ensureAudio(); } catch (e) {}
    if (!actx) return;
    if (kind === "beep") { zbTone(880, 0.11, "square", 0.10); }
    else if (kind === "go") { zbNoiseBurst(0.22, 0.30, 0, 1400, 240); zbTone(190, 0.16, "sawtooth", 0.15, 55); zbTone(1568, 0.09, "triangle", 0.08, null, 0.02); }
    else if (kind === "perfect") { zbTone(880, 0.07, "triangle", 0.12); zbTone(1318.5, 0.07, "triangle", 0.12, null, 0.055); zbTone(1760, 0.16, "triangle", 0.13, null, 0.11); }
    else if (kind === "dabo") { zbTone(880, 0.06, "triangle", 0.12); zbTone(1174.7, 0.06, "triangle", 0.12, null, 0.045); zbTone(1318.5, 0.06, "triangle", 0.12, null, 0.09); zbTone(1760, 0.08, "triangle", 0.13, null, 0.135); zbTone(2349.3, 0.22, "triangle", 0.13, null, 0.18); zbNoiseBurst(0.18, 0.07, 0.18, 5200, 9000); }
    else if (kind === "good") { zbTone(659.3, 0.08, "triangle", 0.11); zbTone(880, 0.13, "triangle", 0.11, null, 0.06); }
    else if (kind === "ok") { zbTone(392, 0.09, "triangle", 0.09); }
    else if (kind === "bad") { zbTone(150, 0.14, "sawtooth", 0.09, 110); }
    else if (kind === "finish") { [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => zbTone(f, i === 4 ? 0.42 : 0.12, "triangle", 0.12, null, i * 0.095)); zbTone(1046.5, 0.5, "sine", 0.08, null, 0.48); zbNoiseBurst(0.25, 0.07, 0.48, 6000, 9000); }
  }

  // ---- 꽃가루 / 화면 플래시 (Fx 캔버스) ----
  function zbClearFx() {
    zb.particles = []; zb.fxUntil = 0; zb.flashUntil = 0;
    const cv = zbEl("zbFxCanvas");
    if (cv) { const ctx = cv.getContext("2d"); if (ctx) { const d = zb.layout || {}; try { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); } catch (e) {} } }
  }
  function zbBurstConfetti(now) {
    const L = zb.layout || {}; const w = L.w || 360, h = L.h || 780;
    const cols = ["#fde047", "#facc15", "#f59e0b", "#fef08a", "#fb923c", "#fff7ed", "#ef4444"];
    const arr = [];
    for (let i = 0; i < 170; i++) {
      arr.push({
        x: Math.random() * w, y: -20 - Math.random() * h * 0.55,
        vx: (Math.random() - 0.5) * 120, vy: 150 + Math.random() * 260,
        w: 5 + Math.random() * 6, h: 8 + Math.random() * 9,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 10,
        col: cols[i % cols.length], sway: 20 + Math.random() * 40, ph: Math.random() * 6.28,
      });
    }
    zb.particles = arr; zb.fxUntil = now + 3200; zb.flashUntil = now + 520;
  }
  function zbRenderFx(now) {
    const cv = zbEl("zbFxCanvas"); const L = zb.layout;
    if (!cv || !L || !L.w) return;
    const ctx = cv.getContext("2d"); if (!ctx) return;
    if (!zb.particles.length && !(zb.flashUntil > now)) return;
    ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
    ctx.clearRect(0, 0, L.w, L.h);
    if (zb.flashUntil > now) {
      const a = Math.max(0, (zb.flashUntil - now) / 520);
      ctx.save(); ctx.fillStyle = `rgba(253,224,71,${(0.34 * a).toFixed(3)})`; ctx.fillRect(0, 0, L.w, L.h); ctx.restore();
    }
    if (now < zb.fxUntil && zb.particles.length) {
      const dt = 1 / 60;
      for (let i = 0; i < zb.particles.length; i++) {
        const p = zb.particles[i];
        p.vy += 420 * dt; p.vx *= 0.992; p.vy = Math.min(p.vy, 520);
        p.x += (p.vx + Math.sin(now / 260 + p.ph) * p.sway) * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        if (p.y > L.h + 24) { p.y = -20; p.x = Math.random() * L.w; }
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.col; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * 0.32);
        ctx.restore();
      }
    } else if (now >= zb.fxUntil) {
      zb.particles = [];
      try { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); } catch (e) {}
    }
  }

  // ---- 카운트다운 · 레이스 · 완주 ----
  function zbClearTimers() {
    for (let i = 0; i < zb.cdTimers.length; i++) { try { clearTimeout(zb.cdTimers[i]); } catch (e) {} }
    zb.cdTimers = [];
    if (zb.refTimer) { try { clearTimeout(zb.refTimer); } catch (e) {} zb.refTimer = 0; }
  }
  // v425: 완주 카드 0.65초 클릭 잠금 — 카드가 보이기 시작한 시각을 기록하고, 잠금 클래스(.zb-card-locked)를 650ms 동안 적용
  function zbClearFinishLock() {
    if (zb.finishLockTimer) { try { clearTimeout(zb.finishLockTimer); } catch (e) {} zb.finishLockTimer = 0; }
    zb.finishShownAt = 0;
    const fin = zbEl("zbFinish"); if (fin && fin.classList) fin.classList.remove("zb-card-locked");
    const ids = ["zbRetryBtn", "zbRankBtn", "zbFinishCloseBtn"];
    for (let i = 0; i < ids.length; i++) { const b = zbEl(ids[i]); if (b && b.classList) b.classList.remove("zb-card-locked"); }
  }
  function zbArmFinishLock() {
    zbClearFinishLock();
    zb.finishShownAt = Date.now();
    const fin = zbEl("zbFinish"); if (fin && fin.classList) fin.classList.add("zb-card-locked");
    const ids = ["zbRetryBtn", "zbRankBtn", "zbFinishCloseBtn"];
    for (let i = 0; i < ids.length; i++) { const b = zbEl(ids[i]); if (b && b.classList) b.classList.add("zb-card-locked"); }
    zb.finishLockTimer = setTimeout(() => {
      zb.finishLockTimer = 0;
      const f2 = zbEl("zbFinish"); if (f2 && f2.classList) f2.classList.remove("zb-card-locked");
      for (let i = 0; i < ids.length; i++) { const b2 = zbEl(ids[i]); if (b2 && b2.classList) b2.classList.remove("zb-card-locked"); }
    }, ZB_FINISH_LOCK_MS);
  }
  function zbFinishBtnLocked() {
    return !!zb.finishShownAt && (Date.now() - zb.finishShownAt) < ZB_FINISH_LOCK_MS;
  }
  function zbSetRef(fire) {
    const img = zbEl("zbRefImg"); if (!img) return;
    img.src = fire ? `./assets/ws/zeroback/referee_fire.png?v=${ZB_ASSET_V}` : `./assets/ws/zeroback/referee_ready.png?v=${ZB_ASSET_V}`;
    if (img.classList) { img.classList.remove("zb-fire"); if (fire) { void img.offsetWidth; img.classList.add("zb-fire"); } }
  }
  function zbSetCountdown(txt, fire) {

    const el = zbEl("zbCountdown"); if (!el) return;
    el.textContent = txt;
    el.classList.remove("zb-cd-show", "zb-cd-fire");
    void el.offsetWidth;
    el.classList.add("zb-cd-show");
    if (fire) el.classList.add("zb-cd-fire");
  }
  function zbHideCountdown() { const el = zbEl("zbCountdown"); if (el) el.classList.remove("zb-cd-show", "zb-cd-fire"); }
  function zbUpdateCatAnim(speed) {
    const el = zbEl("zbCatRun"); if (!el) return;
    const h = Math.max(0, Math.min(100, Number(speed) || 0));
    const dur = 0.36 - 0.27 * (h / 100); // 0.36초(0 km/h) → 0.09초(100 km/h)
    el.style.animationDuration = dur.toFixed(3) + "s";
    el.style.animationPlayState = (zb.state === "racing") ? "running" : "paused";
  }
  function zbStartCountdown() {
    if (typeof isZerobackAdmin === "function" && !isZerobackAdmin()) return false;
    if (zb.state === "countdown" || zb.state === "racing") return false;
    const owned = zbOwnedCats();
    if (!owned.length) {
      try { showToast(T("고양이방에 고양이가 없어요", "No cats in your shelter yet!")); } catch (e) {}
      return false;
    }
    if (!owned.some(c => c.id === zb.catId)) zb.catId = owned[0].id;
    bumpPlayCount("zeroback"); // v460: 📊 제로백 레이스 시작마다 1회 집계 (출발·다시 하기 공통 · 화면 열기만으론 미집계)
    zbClearTimers();
    zbClearFinishLock(); // v425: 다시 하기/출발 시 완주 카드 잠금 정리
    zb.state = "countdown";
    zb.speed = 0; zb.elapsedMs = 0; zb.finishMs = 0; zb.needlePos = 0; zb.needleDir = 1; zb.lastPressAt = -1e9; zb.lastJudge = null; zb.pressedThisSweep = false; zbSetLocked(false); // v421: 1왕복 1회 제한 리셋
    zb.burstPool = 0; zb.burstRate = 0; zb.burstLeft = 0; zb.lastAnimSpeed = -1; // v420: 연속 가속 상태 리셋
    zb.zoneFlash = null; zb.lastWasPB = false;
    zbClearFx();
    const picker = zbEl("zbPicker"); if (picker) picker.style.display = "none";
    const fin = zbEl("zbFinish"); if (fin) fin.classList.remove("zb-show");
    const cel = zbEl("zbCelebrate"); if (cel) cel.classList.remove("zb-show");
    zbSetRef(false);
    zbApplyCat();
    zbUpdateCatAnim(0);
    zbRenderLed(); zbDrawGauge();
    zbSetCountdown("3", false); zbSfx("beep");
    zb.cdTimers.push(setTimeout(() => { if (zb.state !== "countdown") return; zbSetCountdown("2", false); zbSfx("beep"); }, 650));
    zb.cdTimers.push(setTimeout(() => { if (zb.state !== "countdown") return; zbSetCountdown("1", false); zbSfx("beep"); }, 1300));
    zb.cdTimers.push(setTimeout(() => {
      if (zb.state !== "countdown") return;
      zbSetRef(true); zbSfx("go");
      zbSetCountdown("빵!!", true);
      zb.state = "racing";
      zb.startAt = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      zb.lastFrameAt = zb.startAt;
      zb.lastPressAt = -1e9;
      zb.pressedThisSweep = false; zbSetLocked(false); // v421: 레이스 시작 시 1왕복 1회 제한 리셋
      zb.burstPool = 0; zb.burstRate = 0; zb.burstLeft = 0; zb.lastAnimSpeed = 0;
      zbUpdateCatAnim(0);
      try { publishMinigameLive(); } catch (e) {} // v435: 레이스 시작 상태 발행
    }, 1950));
    zb.cdTimers.push(setTimeout(() => {
      zbHideCountdown();
      if (zb.state === "racing" || zb.state === "finished") zbSetRef(false);
    }, 2900));
    try { publishMinigameLive(); } catch (e) {} // v435: 제로백 준비/카운트다운 상태 발행
    return true;
  }
  function zbHandleClear(timeMs, catId) {
    zbArmFinishLock(); // v425: 완주 카드가 뜨는 순간을 기준으로 0.65초 클릭 잠금 시작
    const ms = Math.max(1, Math.round(Number(timeMs) || 0));
    const prevBest = Math.max(0, Math.round(Number(meta.zerobackBestMs) || 0));
    const isPB = !prevBest || ms < prevBest;
    if (isPB) meta.zerobackBestMs = ms;
    const beforeTickets = zbShoutTicketCount();
    const tickets = zbAwardShoutTicket();
    const awardedToday = tickets > beforeTickets; // v422: 하루 3장 제한으로 이번 완주에서 지급됐는지
    const todayCount = Math.max(0, Math.floor(Number(meta.shoutDailyCount) || 0));
    zb.lastClearMs = ms; zb.lastWasPB = isPB;
    const cid = Math.max(1, Math.min(24, Math.floor(Number(catId) || 1)));
    const catDef = (typeof CAT_BY_ID !== "undefined" && CAT_BY_ID[cid]) ? CAT_BY_ID[cid] : null;
    const catName = catDef ? catDef.name : "";
    const titleTxt = T(`제로백 달성! ${zbFormatSec(ms)}초!`, `0-100 DONE! ${zbFormatSec(ms)}s!`);
    const ft = zbEl("zbFinishTitle"); if (ft) ft.textContent = titleTxt;
    const cel = zbEl("zbCelebrate"); if (cel) { cel.textContent = titleTxt; cel.classList.add("zb-show"); }
    const fs = zbEl("zbFinishSub");
    if (fs) {
      const pbTxt = isPB ? T(`🏆 신기록! 새 최고 기록 ${zbFormatSec(ms)}초`, `🏆 New record! Best ${zbFormatSec(ms)}s`) : T(`내 최고 기록 ${zbFormatSec(prevBest)}초`, `My best ${zbFormatSec(prevBest)}s`);
      fs.textContent = `🐱 ${catName} · ${pbTxt}`;
    }
    const rw = zbEl("zbReward");
    if (rw) rw.textContent = awardedToday
      ? T(`📢 확성기권 +1 (오늘 ${todayCount}/${ZB_SHOUT_DAILY_MAX} · 보유 ${tickets}장)`, `📢 Megaphone +1 (Today ${todayCount}/${ZB_SHOUT_DAILY_MAX} · Own ${tickets})`)
      : T(`📢 오늘 확성기권 획득 완료 (${ZB_SHOUT_DAILY_MAX}/${ZB_SHOUT_DAILY_MAX}) · 내일 초기화`, `📢 Daily megaphone limit reached (${ZB_SHOUT_DAILY_MAX}/${ZB_SHOUT_DAILY_MAX}) · Resets tomorrow`);
    if (typeof syncMetaUI === "function") { try { syncMetaUI(); } catch (e) {} }
    if (typeof updateTickerShoutTicketUI === "function") { try { updateTickerShoutTicketUI(); } catch (e) {} }
    window._zerobackRankResult = null;
    zbSubmitRank(ms, cid).then(r => { window._zerobackRankResult = r; }).catch(() => {});
    return { ms: ms, isPB: isPB, tickets: tickets };
  }
  function zbFinishRun(now) {
    if (zb.state !== "racing") return;
    zb.pressedThisSweep = false; zbSetLocked(false); // v421: 완주 시 잠금 해제
    zb.speed = ZB_MAX_SPEED;
    zb.finishMs = Math.max(1, Math.round(now - zb.startAt));
    zb.elapsedMs = zb.finishMs;
    zb.state = "finished";
    zbUpdateCatAnim(0);
    try { publishMinigameLive(); } catch (e) {} // v435: 완주 상태 발행
    zbHandleClear(zb.finishMs, zb.catId);
    zbSfx("finish");
    zbBurstConfetti(now);
    const fin = zbEl("zbFinish"); if (fin) fin.classList.add("zb-show");
    zbArmFinishLock(); // v425: 카드가 실제로 보이기 시작한 순간을 기준으로 0.65초 클릭 잠금 재무장
    return zb.finishMs;
  }
  function zerobackPress() {
    if (typeof isZerobackAdmin === "function" && !isZerobackAdmin()) return null;
    if (zb.state !== "racing") return null;
    // v421: 1왕복 1회 제한 — 바늘이 좌우 끝에 닿아 꺾이기 전까지 같은 스윕의 추가 탭은 즉시 무시(판정·가속·효과음 없음)
    if (zb.pressedThisSweep === true) return null;
    const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    zbPawPressFx();
    if (now - zb.lastPressAt < ZB_PRESS_CD_MS) return null;
    zb.lastPressAt = now;
    zb.pressedThisSweep = true; zbSetLocked(true);
    const j = zbJudge(zb.needlePos, Math.random);
    zb.lastJudge = j;
    // v420: 속도를 즉시 더하지 않고 burst 풀에 쌓음 — zbLoop가 ZB_BURST_DUR(0.5초) 동안 선형으로 부드럽게 방출 (BAD gain 0은 풀 변화 없음 · 기본 가속은 계속)
    if (j.gain > 0) {
      zb.burstPool += j.gain;
      zb.burstRate = zb.burstPool / ZB_BURST_DUR;
      zb.burstLeft = ZB_BURST_DUR;
    }
    zb.zoneFlash = { a: j.a, b: j.b, id: j.id, at: now };
    zbShowFeedback(j);
    zbSfx(j.id === "perfect" ? (j.hyped ? "dabo" : "perfect") : j.id);
    if (j.id === "perfect") zbShake(j.hyped ? 2 : 1);
    return j;
  }
  function zbLoop(now) {
    if (zb.state === "closed") { zb.raf = 0; return; }
    zb.raf = requestAnimationFrame(zbLoop);
    const t = (typeof now === "number") ? now : ((typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now());
    const dt = Math.min(0.05, Math.max(0, (t - (zb.lastFrameAt || t)) / 1000));
    zb.lastFrameAt = t;
    if (zb.state === "racing") {
      zb.elapsedMs = Math.max(0, t - zb.startAt);
      // v420: 매 프레임 실시간 연속 가속 (기본 +2.5 km/h/s + 탭 가속 풀 부드러운 방출) → 100.0에 닿는 순간 바로 완주
      const sp = zbStepSpeed(zb.speed, zb.burstPool, zb.burstRate, zb.burstLeft, dt);
      zb.speed = sp.speed; zb.burstPool = sp.burstPool; zb.burstRate = sp.burstRate; zb.burstLeft = sp.burstLeft;
      const st = zbStepNeedle(zb.needlePos, zb.needleDir, zb.speed, dt);
      zb.needlePos = st.pos; zb.needleDir = st.dir;
      if (st.bounced) { zb.pressedThisSweep = false; zbSetLocked(false); } // v421: 바늘이 0 또는 1에서 꺾이는 순간 다음 1회 탭 재충전
      if (Math.abs(zb.speed - zb.lastAnimSpeed) >= 0.4) { zb.lastAnimSpeed = zb.speed; zbUpdateCatAnim(zb.speed); }
      if (!zb._liveAt || t - zb._liveAt >= 1500) { zb._liveAt = t; try { publishMinigameLive(); } catch (e) {} } // v435: 주행 중 1.5초마다 속도 갱신
      if (zb.speed >= ZB_MAX_SPEED) zbFinishRun(t);
    }
    zbRenderLed(t);
    zbDrawGauge(t);
    zbRenderFx(t);
  }
  function zbGaugePressFromEvent(e) {
    // 발바닥 버튼 히트박스(타원) 안인지 확인 — 단, 게이지 바를 눌러도 판정은 동일하게 동작
    return zerobackPress();
  }
  function openZeroback() {
    if (typeof isZerobackAdmin === "function" && !isZerobackAdmin()) return false;
    const owned = zbOwnedCats();
    if (!owned.length) {
      try { showToast(T("고양이방에 고양이가 없어요", "No cats in your shelter yet!")); } catch (e) {}
      return false;
    }
    const scr = zbEl("zerobackScreen"); if (!scr) return false;
    if (!zb.catId || !owned.some(c => c.id === zb.catId)) zb.catId = owned[0].id;
    zb.state = "picker";
    zb.speed = 0; zb.elapsedMs = 0; zb.finishMs = 0; zb.needlePos = 0; zb.needleDir = 1; zb.lastPressAt = -1e9; zb.lastJudge = null; zb.lastWasPB = false; zb.pressedThisSweep = false; zbSetLocked(false); // v421: 1왕복 1회 제한 리셋
    zb.burstPool = 0; zb.burstRate = 0; zb.burstLeft = 0; zb.lastAnimSpeed = -1; // v420: 연속 가속 상태 리셋
    zb.particles = []; zb.fxUntil = 0; zb.flashUntil = 0; zb.zoneFlash = null;
    zbClearTimers();
    zbClearFinishLock(); // v425: 열 때 완주 카드 잠금/타이머 정리
    scr.classList.add("open");
    const picker = zbEl("zbPicker"); if (picker) picker.style.display = "";
    const fin = zbEl("zbFinish"); if (fin) fin.classList.remove("zb-show");
    const cel = zbEl("zbCelebrate"); if (cel) cel.classList.remove("zb-show");
    zbApplyStaticTexts();
    zbRenderPicker();
    zbSetRef(false); zbHideCountdown();
    layoutZeroback();
    zbApplyCat();
    zbUpdateCatAnim(0);
    zbRenderLed(); zbDrawGauge(); zbClearFx();
    zb.lastFrameAt = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    if (!zb.raf) zb.raf = requestAnimationFrame(zbLoop);
    try { sfxUiOpen(); } catch (e) {}
    try { publishMinigameLive(); } catch (e) {} // v435: 제로백 열기 → 실시간 플레이중 등록
    return true;
  }
  function closeZeroback(silent) {
    zb.pressedThisSweep = false; zbSetLocked(false); // v421: 잠금 해제
    zbClearTimers();
    zbClearFinishLock(); // v425: 닫을 때 완주 카드 잠금/타이머 정리
    if (zb.raf) { try { cancelAnimationFrame(zb.raf); } catch (e) {} zb.raf = 0; }
    zb.state = "closed";
    const scr = zbEl("zerobackScreen"); if (scr) scr.classList.remove("open");
    zbClearFx();
    try { clearLivePresence(); } catch (e) {} // v435: 제로백 닫기 → 실시간 플레이중 내역 정리
    if (!silent) { try { sfxUiClose(); } catch (e) {} }
    return true;
  }
  function zbOpenRankFromFinish() {
    if (typeof isZerobackAdmin === "function" && !isZerobackAdmin()) return false;
    closeZeroback(true);
    try {
      const top = document.getElementById("titleScreen"); if (top) top.classList.add("open");
      try { resetRankListCollapse(); } catch (e) {} // v594: 제로백 랭킹으로 전환 시 접힘 초기화
      window._rankMode = "rp";
      window._miniRankTab = "zeroback";
      renderRankList("rankList", window._lastRanks || []);
      renderRankList("resRankList", window._lastRanks || []);
      fetchSideRanks("rp");
      const rb = document.querySelector("#titleScreen .rank-box");
      if (rb && rb.scrollIntoView) rb.scrollIntoView({ block: "start" });
    } catch (e) {}
    return true;
  }
  // === UI 이벤트 바인딩 ===
  (function bindZerobackUI() {
    if (typeof document === "undefined" || !document.addEventListener) return;
    const on = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener("click", fn); };
    on("openZerobackBtn", () => { openZeroback(); });
    on("zbCloseBtn", () => { closeZeroback(); });
    on("zbFinishCloseBtn", () => { if (zbFinishBtnLocked()) return; closeZeroback(); }); // v425: 카드 표시 0.65초 동안 무시
    on("zbRetryBtn", () => { if (zbFinishBtnLocked()) return; zbStartCountdown(); }); // v425: 카드 표시 0.65초 동안 무시
    on("zbRankBtn", () => { if (zbFinishBtnLocked()) return; zbOpenRankFromFinish(); }); // v425: 카드 표시 0.65초 동안 무시
    on("zbStartBtn", () => { zbStartCountdown(); });
    on("zbCatGrid", (e) => {
      const b = (e && e.target && typeof e.target.closest === "function") ? e.target.closest("[data-zb-cat]") : null;
      if (!b) return;
      const id = Math.floor(Number(b.getAttribute("data-zb-cat")) || 0);
      if (!id) return;
      zb.catId = id;
      zbRenderPicker();
      try { sfxUiClick(); } catch (err) {}
    });
    on("zbGaugeWrap", (e) => { zbGaugePressFromEvent(e); });
    document.addEventListener("keydown", (e) => {
      if (!e || (e.code !== "Space" && e.key !== " " && e.key !== "Spacebar")) return;
      const scr = document.getElementById("zerobackScreen");
      if (!scr || !scr.classList || !scr.classList.contains("open")) return;
      if (typeof isZerobackAdmin === "function" && !isZerobackAdmin()) return;
      try { e.preventDefault(); } catch (err) {}
      zerobackPress();
    });
    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("resize", () => {
        try {
          const scr = document.getElementById("zerobackScreen");
          if (scr && scr.classList && scr.classList.contains("open")) { layoutZeroback(); zbRenderLed(); zbDrawGauge(); }
        } catch (err) {}
      });
    }
  })();

  // Debug / verification hooks (no gameplay effect)
  window.__ws343 = {
    spawnStrayCat, spawnRareCatItem, openCatRescueModal, catRescueFeed, catRescueChuru, catRescueSkip, collectRareCatItem,
    catRegenBonus, uniqueCatCount, uniqueCatItemCount, calcCollectionInfo, normCollectionRank, collectionRankCmp, calcSkinScore,
    SHELTER_ROOMS, SHELTER_ROOM_MAX_LV, normShelterLv, normShelterRoomView, getShelterLv, getShelterRoomView, shelterRoomUrl, shelterRoomName, shelterRoomDispName, shelterUpgradeInfo, shelterUpgrade, shelterEquipRoom, renderCatRoomPicker, openCatRoomPicker, closeCatRoomPicker, openCatShelterVisit, shelterSendLike, bumpShelterLikeCount, fetchShelterLikes, syncShelterSnapshot, buildShelterShareCaption, buildShelterSnapshotPlan, shareMyShelterRoom,
    get isVisiting() { return !!_shelterVisit; },
    openCatShelter, closeCatShelter, renderCatShelter, renderCatDex, renderCatItemDex, openCatPostcard,
    openMyHome, openMyHomeVisit, closeMyHome, enterMyHomeCatRoom, enterMyHomeAquarium, updateMyHomeLang, myHomeVisitNick, isMyHomeOpen, myHomeToastSoon,
    // v530: 🐠 수족관
    AQUARIUM_ROOMS, AQUARIUM_ROOM_MAX_LV, normAquariumLv, normAquariumRoomView, getAquariumLv, getAquariumRoomView, aqRoomUrl, aqRoomName, aqRoomDispName, aqUpgradeInfo, aqUpgrade, aqEquipRoom, renderAqRoomPicker, openAqRoomPicker, closeAqRoomPicker, openAquarium, closeAquarium, openAquariumVisit, renderAquarium, renderAqDex, aqSendLike, shareMyAquarium, pushAquariumSnapshot, updateAquariumLang,
    openMarket, closeMarket, renderMarket, refreshMarketListings, refreshMarketPayouts, marketCreateListing, marketBuyListing, marketCancelListing, claimAllMarketPayouts, updateMarketBadges,
    verifyNickOwnership, showNickOwnerNotice, hideNickOwnerNotice,
    marketSkinFromKey, marketSkinOwned, renderMarketSellPanel, marketKindTagHtml, MARKET_TICKET_BUNDLES,
    catSpriteUrl, catPostcardUrl, catItemSpriteUrl, catItemPostcardUrl,
    getState: () => ({ mode, strayCat, rareItem, gold: meta.gold, cats: meta.cats, catItems: meta.catItems, fish: meta.fish, aqItems: meta.aqItems, aquariumLv: meta.aquariumLv, aquariumRoomView: meta.aquariumRoomView, ownedSkins: meta.ownedSkins, equippedSkins: meta.equippedSkins, shelterLv: meta.shelterLv, shelterRoomView: meta.shelterRoomView, churu: churuCount(), listings: window._marketListings || [], payouts: window._marketPayouts || {}, rankMode: window._rankMode, shelterLikes: window._shelterLikes || {} }),
    setGold: (g) => { meta.gold = Math.max(0, Math.floor(Number(g) || 0)); saveMetaLocal(); },
    setOwned: (kind, id, n) => { addCatOwned(kind, id, Math.max(0, Math.floor(Number(n) || 0)) - catCountOf(kind, id)); saveMetaLocal(); },
    setShelterLv: (lv) => { const n = Math.max(1, Math.min(SHELTER_ROOM_MAX_LV, Math.floor(Number(lv) || 1))); meta.shelterLv = n; meta.shelterRoomView = n; saveMetaLocal(); },
    setShelterRoomView: (lv) => { const n = Math.max(1, Math.min(getShelterLv(), Math.floor(Number(lv) || 1))); meta.shelterRoomView = n; saveMetaLocal(); return n; },
    setOwnedSkin: (cid, sid, on) => { if (!meta.ownedSkins || typeof meta.ownedSkins !== "object") meta.ownedSkins = {}; if (on) meta.ownedSkins[`${cid}_${sid}`] = true; else delete meta.ownedSkins[`${cid}_${sid}`]; saveMetaLocal(); },
    setOwnedSkinCount: (cid, sid, n) => { if (!meta.ownedSkins || typeof meta.ownedSkins !== "object") meta.ownedSkins = {}; const nn = Math.max(0, Math.floor(Number(n) || 0)); if (nn > 0) meta.ownedSkins[`${cid}_${sid}`] = nn; else delete meta.ownedSkins[`${cid}_${sid}`]; saveMetaLocal(); },
    setEquippedSkin: (cid, sid) => { if (!meta.equippedSkins || typeof meta.equippedSkins !== "object") meta.equippedSkins = {}; meta.equippedSkins[cid] = sid; saveMetaLocal(); },
    setModeForTest: (m) => { mode = m; },
    refreshRankForTest: () => { window._rankMode = "skin"; fetchSideRanks("skin"); },
    // v357: 엽서 짝맞추기 · 츄르 hooks
    buildCardFlipPool, buildCardFlipDeck, openCardFlip, closeCardFlip, startCardFlipRound, flipCardAt, _cfFinish, churuCount, refreshChuruUI, updateCardFlipHUD,
    CARD_FLIP_COLS, CARD_FLIP_ROWS, CARD_FLIP_PAIRS, CARD_FLIP_MAX_ATTEMPTS, CARD_FLIP_PEEK_MS, CARD_FLIP_MISMATCH_MS,
    getCardFlipState: () => ({ open: cardFlip.open, deck: cardFlip.deck.map(c => ({ key: c.key, name: c.name, img: c.img })), flipped: cardFlip.flipped.slice(), matched: cardFlip.matched.slice(), attempts: cardFlip.attempts, pairs: cardFlip.pairs, locked: cardFlip.locked, resolved: cardFlip.resolved, lastToast: cardFlip.lastToast, churu: churuCount() }),
    setChuru: (n) => { meta.churu = Math.max(0, Math.floor(Number(n) || 0)); saveMetaLocal(); refreshChuruUI(); updateCardFlipHUD(); },
  };

  // v402: 🐾 자녀 모드 검증 훅 (게임플레이 영향 없음)
  window.__ws402 = {
    KIDS_MODE_ADMIN_ONLY, KIDS_MODE_ADMIN_NICKS, KIDS_MODE_UNLOCK_TOAST, KIDS_PACE, KIDS_BOSS_SCHEDULE, KIDS_SKILL_META,
    isKidsModeAllowed, isKidsModeActive, isKidsModeButtonVisible, isMetaBonusDisabled, refreshKidsModeAccessUI, startKidsGame,
    kidsPace, normRankBoard, getWeekBoardBase, getFbRanksUrl, upgName, upgShortName, upgDesc, kidsCatSpriteUrl, bossNameDisp,
    kidsBgm, playKidsSfx, syncBgm, isCatSpawnAllowed,
    getState: () => ({ runMode, mode, maxHp, hp, elapsed, bossIdx, bossKills, rankBoard: window._rankBoard, soundOn, kidsBgmPaused: kidsBgm.paused, bgmPaused: bgm.paused, titleBgmPaused: titleBgm ? titleBgm.paused : null, titleBgmVolume: titleBgm ? Math.round(titleBgm.volume * 1000) / 1000 : null, talismanFrags, selectedBoot }),
  };
  // v405: 🍢 자녀 모드 8종 개편 검증 훅 (게임플레이 영향 없음)
  window.__ws405 = {
    CHURU_LIST, KIDS_CHURU_NOTE_EN, kidsChuruDef, churuDisp, buildChuruCardsHtml, getChuruIconUrl,
    showChuruSelectModal, onPickChuru, applyKidsChuruStart, kidsChuruCdr, kidsChuruMaxHits, kidsChuruFillPop, drawKidsSatisfactionBar,
    buildSpecBarHtml, killCountLabel, resetChoicesWrap,
    getSelectedChuru: () => selectedChuru,
    setSelectedChuruForTest: (id) => { selectedChuru = kidsChuruDef(id) ? id : null; },
    getState: () => ({ runMode, mode, maxHp, hp, elapsed, kills, selectedChuru, kingTuCd, kingMaxCd: kingMaxCd(), sigRowDisplay: (document.getElementById("sigRow") || {}).style ? document.getElementById("sigRow").style.display : "", kingFabClass: (document.getElementById("kingFab") || {}).className || "", kingFabTxt: (document.getElementById("kingFabTxt") || {}).textContent || "" }),
  };
  // v472: 🔥 하드(불지옥) · 🛡️ 꿀밍(성기사) · 새 로비 검증 훅 (게임플레이 영향 없음)
  window.__ws472 = {
    HARD_MODE_ADMIN_ONLY, HARD_MODE_MAINTENANCE, PALADIN_ADMIN_ONLY, PALADIN_PRICE, RANK_EXCLUDED_NICKS, PALADIN_WARD_RADIUS, PALADIN_WARD_SLOW, PALADIN_DMG_TAKEN_MUL, PALADIN_BASE_RANGE,
    isRankExcludedNick, isV472Admin, isHardModeAllowed, isHardModeSoonLock, isHardModeMaintenance, isHardModeAdmin, isHardModeUnlockedByClear, syncNormalClearedFlag,
    isPaladinSelectable, isPaladinSoonLock, isPaladinUnlocked, unlockPaladin, PALADIN_SKILL_META,
    CHAR_JOBS, CHARS, HARD_STAGES, HARD_BOSS_SCHEDULE, buildHardTierMap, refreshV472AccessUI,
    openCharPickerModal, closeCharPickerModal, renderCharPickerModal, onPickCharCard, rpTierInfo,
    getState: () => ({
      runMode, mode, rankBoard: window._rankBoard, selectedCharId: curChar().id, selectedCharName: curChar().name,
      hardAllowed: isHardModeAllowed(), hardMaintenance: HARD_MODE_MAINTENANCE, paladinSelectable: isPaladinSelectable(),
      normalCleared: !!(meta && meta.normalCleared), hardCleared: !!(meta && meta.hardCleared),
      unlockedChars: Object.assign({}, (meta && meta.unlockedChars) || {}),
      sigRowDisplay: (document.getElementById("sigRow") || {}).style ? document.getElementById("sigRow").style.display : "",
      wardBadgeDisplay: (document.getElementById("palWardBadge") || {}).style ? document.getElementById("palWardBadge").style.display : "",
      myTier: (typeof getMyRpTier === "function") ? getMyRpTier().name : "",
      weeklyHardLen: ((window._weeklyRanks && window._weeklyRanks.hard) || []).length,
      hardButtonBadge: (document.getElementById("hardStartBtnBadge") || {}).textContent || "",
    }),
  };
  // v519: 🔥 일반 1-7 · 일반 8-14 개편 + 일반 통합 랭킹 + 전 모드 스테이지 배지(S1~S14 · ★ S7 · 👑 S14) 검증 훅 (게임플레이 영향 없음)
  window.__ws519 = {
    rankDisplayBoard, rankIsHardEntry, rankStageNum, normalizeRankEntry, mergeNormalRanks, stageBadgeInfo, stageBadgeHtml, comparePlayRanks, sortTop5,
    STAGE_BADGE_STYLES, HARD_STAGE_BADGE_STYLES, HARD_MODE_MAINTENANCE, HARD_STAGES, HARD_BOSS_SCHEDULE, goldMul, saveRank, loadRanks,
    getState: () => ({
      rankBoard: window._rankBoard, runMode, goldMul: goldMul(),
      weeklyNormalLen: ((window._weeklyRanks && window._weeklyRanks.normal) || []).length,
      weeklyHardLen: ((window._weeklyRanks && window._weeklyRanks.hard) || []).length,
      lastRanks: (window._lastRanks || []).map(r => ({ nick: r.playerName, stageNum: rankStageNum(r), isHard: rankIsHardEntry(r), badge: stageBadgeInfo(r).text })),
    }),
  };
  // v473: 🛡️ 꿀밍 스킨·엽서(직소 26단계)·황금의 가호·신성한 결계 상향·홀리 스피어 이펙트 검증 훅 (게임플레이 영향 없음)
  window.__ws473 = {
    PALADIN_SKILL_META, PALADIN_SKILL_DESC, PALADIN_WARD_RADIUS, PALADIN_WARD_SLOW, PALADIN_BASE_RANGE,
    BLESS_DEFS, BLESS_COSTS, UPGRADES, SKINS, JIGSAW_POSTCARDS, JIGSAW_STAGES, JIGSAW_TOTAL_STAGES, JIGSAW_TOTAL_REWARD, SKIN_EXTRA_POSTCARDS,
    getBlessLv, getBlessFail, blessGLv, blessGFail, goldMul, isRankedRun, totalPaidSkinCount, uniquePaidSkinCount, isPaladinChar,
    upgName, upgShortName, upgDesc, renderBlessModal, openSkinModal, renderSkinModal,
    setBlessForTest: (k, lv, fail) => { const d = BLESS_DEFS[k]; if (!d) return null; meta[d.lvKey] = Math.max(0, Math.min(10, Math.floor(Number(lv) || 0))); meta[d.failKey] = Math.max(0, Math.floor(Number(fail) || 0)); saveMetaLocal(); return { lv: meta[d.lvKey], fail: meta[d.failKey] }; },
    setGoldForTest: (g) => { meta.gold = Math.max(0, Math.floor(Number(g) || 0)); saveMetaLocal(); return meta.gold; },
    setRunModeForTest: (m) => { runMode = m; return runMode; },
    setUpgForTest: (id, lv) => { upgLv[id] = Math.max(0, Math.floor(Number(lv) || 0)); return upgLv[id]; },
    openBlessForTest: () => { renderBlessModal(""); document.getElementById("blessScreen")?.classList.add("open"); return true; },
    getState: () => ({
      runMode, mode, selectedCharId: curChar().id, blessGLv: blessGLv(), blessGFail: blessGFail(), blessCLv: blessCLv(),
      goldMul: goldMul(), gold: meta.gold,
      sigRowDisplay: (document.getElementById("sigRow") || {}).style ? document.getElementById("sigRow").style.display : "",
      sigFabDisplay: (document.getElementById("sigFab") || {}).style ? document.getElementById("sigFab").style.display : "",
      sigFabClass: (document.getElementById("sigFab") || {}).className || "",
      sigFabTxt: (document.getElementById("sigFabTxt") || {}).textContent || "",
      sigFabTitle: (document.getElementById("sigFab") || {}).title || "",
      sigAutoDisplay: (document.getElementById("sigAutoBtn") || {}).style ? document.getElementById("sigAutoBtn").style.display : "",
      wardBadgeDisplay: (document.getElementById("palWardBadge") || {}).style ? document.getElementById("palWardBadge").style.display : "",
      upgTurnUndead: upgLv.turn_undead || 0, upgChain: upgLv.chain_turn || 0, upgBlackHole: upgLv.black_hole || 0,
      whips: (typeof whips !== "undefined" && Array.isArray(whips)) ? whips.map(w => ({ pal: !!w.pal, t: w.t, hit: !!w.hit, isChain: !!w.isChain, judgment: !!w.judgment })) : [],
      blackHoles: (typeof blackHoles !== "undefined" && Array.isArray(blackHoles)) ? blackHoles.map(b => ({ pal: !!b.pal, r: b.r, life: b.life, x: b.x, y: b.y })) : [],
      mobs: (typeof mobs !== "undefined" && Array.isArray(mobs)) ? mobs.length : -1,
    }),
  };
  // v474: 🛡️ 꿀밍 전용 리워크(홀리 스피어 120px · 성광의 반발 · 성광의 장벽 · 빛의 환영) + 스킨 카드 제목 겹침 수정 검증 훅 (게임플레이 영향 없음)
  window.__ws474 = {
    PALADIN_BASE_RANGE, PALADIN_WARD_RADIUS, PALADIN_REPEL_INTERVAL, PALADIN_REPEL_RADIUS, PALADIN_REPEL_KBCD, PALADIN_REPEL_BOSS_PER_LV,
    PALADIN_BARRIER_RECHARGE, PALADIN_PHANTOM_DUR, PALADIN_PHANTOM_EVADE, PALADIN_PHANTOM_EVADE_CAP, PALADIN_PHANTOM_CD,
    PALADIN_SKILL_META, PALADIN_SKILL_DESC, HARD_STAGES, HARD_BOSS_SCHEDULE, isPaladinChar, upgName, upgShortName, upgDesc, evadeChance, castTitan, titanMaxCd,
    getState: () => ({
      runMode, mode, selectedCharId: curChar().id, lv, hp, maxHp,
      palRepelTickCd, palRepelFlash, palBarrierTimers: palBarrierTimers.slice(), palBarrierFlash,
      palPhantomTimer, palPhantomEmit, palPhantomTrailLen: palPhantomTrail.length,
      palBarrierMax: 1 + gLv("time_slow"), palBarrierCharges: Math.max(0, 1 + gLv("time_slow") - palBarrierTimers.length),
      titanCd, titanTimer, titanMaxCd: titanMaxCd(), evade: evadeChance(), phantoming: palPhantomTimer > 0,
      slowOn: !!window._slowOn, slowRowDisplay: (document.getElementById("slowRow") || {}).style ? document.getElementById("slowRow").style.display : "",
      palBarrierRowDisplay: (document.getElementById("palBarrierRow") || {}).style ? document.getElementById("palBarrierRow").style.display : "",
      palBarrierBadgeTxt: (document.getElementById("palBarrierBadge") || {}).textContent || "",
      titanFabTxt: (document.getElementById("titanFabTxt") || {}).textContent || "",
      titanFabDisabled: (document.getElementById("titanFab") || {}).disabled,
      upgTurnUndead: upgLv.turn_undead || 0, upgAngelWing: upgLv.angel_wing || 0, upgTimeSlow: upgLv.time_slow || 0, upgTitan: upgLv.titan || 0,
      mobs: mobs.map(m => ({ id: m.id, x: m.x, y: m.y, hp: m.hp, maxHp: m.maxHp, isBoss: !!m.isBoss, isGoblin: !!m.isGoblin, isFinal: !!m.isFinal, kbCd: m.kbCd || 0, radius: m.radius || 17, speed: m.speed || 0, isMage: !!m.isMage, isLaser: !!m.isLaser, isCharger: !!m.isCharger, hitFlash: m.hitFlash || 0 })),
      ebolts: ebolts.map(b => ({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, life: b.life })),
      texts: texts.map(t => ({ txt: t.txt, color: t.color, x: t.x, y: t.y })),
      pops: pops.length,
    }),
    // ---- 테스트 전용 헬퍼 (게임플레이 영향 없음: 테스트에서만 명시 호출) ----
    addEboltForTest: (x, y, vx, vy) => { ebolts.push({ x, y, vx: vx || 0, vy: vy || 0, life: 3.2, col: "#c084fc", src: "테스트탄" }); return ebolts.length; },
    clearEboltsForTest: () => { ebolts.length = 0; return 0; },
    clearMobsForTest: () => { mobs.length = 0; return 0; },
    addMobForTest: (x, y, opts) => {
      const o = opts || {};
      const m = { id: nextId++, x, y, hp: o.hp != null ? o.hp : 1, maxHp: o.maxHp != null ? o.maxHp : (o.hp != null ? o.hp : 1), speed: o.speed != null ? o.speed : 0, radius: o.radius != null ? o.radius : 17, exp: 1, kind: o.kind || "skeleton", hitFlash: 0, isBoss: !!o.isBoss, isFinal: !!o.isFinal, isGoblin: false, bobOff: Math.random() * 6.28 };
      if (o.isBoss) { m.isBoss = true; m.name = o.name || "테스트보스"; m.stageTheme = 0; m.radius = o.radius != null ? o.radius : 26; m.bossBoltCd = 999; m.bossDashCd = 999; m.isFinal = !!o.isFinal; }
      mobs.push(m);
      return m.id;
    },
    setPlayerPosForTest: (x, y) => { player.x = x; player.y = y; return { x: player.x, y: player.y }; },
    setPalStateForTest: (s) => { const o = s || {}; if (o.palRepelTickCd != null) palRepelTickCd = o.palRepelTickCd; if (o.palBarrierTimers) palBarrierTimers = o.palBarrierTimers.slice(); if (o.palPhantomTimer != null) palPhantomTimer = o.palPhantomTimer; if (o.titanCd != null) titanCd = o.titanCd; if (o.palBarrierFlash != null) palBarrierFlash = o.palBarrierFlash; if (o.palRepelFlash != null) palRepelFlash = o.palRepelFlash; return true; },
    setInvulnForTest: (t) => { invuln = Math.max(0, Number(t) || 0); return invuln; },
    setHpForTest: (h) => { hp = Math.max(1, Math.min(maxHp, Number(h) || 1)); return hp; },
    setBossKillsForTest: (n) => { bossKills = Math.max(0, Math.min(6, Math.floor(Number(n) || 0))); return bossKills; },
    spawnMobAtForTest: (x, y) => { spawnMobAt(x, y); return mobs.length ? mobs[mobs.length - 1].id : 0; },
    setLvForTest: (n) => { lv = Math.max(1, Math.floor(Number(n) || 1)); return lv; },
    openUpgradeForTest: (onlySkills) => { triggerUpgradeModal(!!onlySkills); return mode; },
    findOpenDirForTest: (dist) => {
      const dd = Math.max(40, Number(dist) || 110);
      const clear = (x, y, pad) => {
        const gx0 = Math.floor(x / OBS_CELL), gy0 = Math.floor(y / OBS_CELL);
        for (let gy = gy0 - 1; gy <= gy0 + 1; gy++) for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) { const ob = getCellObstacle(gx, gy); if (ob && Math.hypot(x - ob.x, y - ob.y) < ob.r + pad) return false; }
        const wx0 = Math.floor(x / WALL_CELL), wy0 = Math.floor(y / WALL_CELL);
        for (let wy = wy0 - 1; wy <= wy0 + 1; wy++) for (let wx = wx0 - 1; wx <= wx0 + 1; wx++) { for (const w of getMazeWalls(wx, wy)) { if (x > w.x - pad && x < w.x + w.w + pad && y > w.y - pad && y < w.y + w.h + pad) return false; } }
        return true;
      };
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        let ok = true;
        for (let rr = 20; rr <= dd + 30; rr += 10) { if (!clear(player.x + Math.cos(a) * rr, player.y + Math.sin(a) * rr, 30)) { ok = false; break; } }
        if (ok) return a;
      }
      return null;
    },
  };
  // v476: 🛡️ 꿀밍 기본 스탯 상향(체력 10 · 피격 -30% · 재생 +0.3/초 · 이속 -30%) + 캐릭터 변경 기본 효과 안내 + 패시브 7종 리네임 검증 훅 (게임플레이 영향 없음)
  window.__ws476 = {
    PALADIN_BASE_HP_BONUS, PALADIN_BASE_REGEN, PALADIN_MOVE_MUL, PALADIN_DMG_TAKEN_MUL, PALADIN_BASE_RANGE, PALADIN_WARD_RADIUS, PALADIN_WARD_SLOW,
    PALADIN_BASE_EFFECT_KO, PALADIN_BASE_EFFECT_EN, paladinBaseEffectDisp, PALADIN_SKILL_META, PALADIN_SKILL_DESC,
    isPaladinChar, upgName, upgShortName, upgDesc, hitDmg, moveSpeed, openPalUnlockModal, closePalUnlockModal, confirmPalUnlock,
    getState: () => ({
      runMode, mode, selectedCharId: curChar().id, maxHp, hp, moveSpeed: moveSpeed(), hitDmg1: hitDmg(1), regenPerSec: 0.01 + gLv("meditation") * 0.01 + ((!isKidsModeActive() && isPaladinChar()) ? PALADIN_BASE_REGEN : 0),
      palUnlockOpen: !!((document.getElementById("palUnlockModal") || {}).classList && document.getElementById("palUnlockModal").classList.contains("open")),
      palUnlockEff: (document.getElementById("palUnlockEff") || {}).textContent || "",
      palUnlockPrice: (document.getElementById("palUnlockPrice") || {}).textContent || "",
      kingFabTxt: (document.getElementById("kingFabTxt") || {}).textContent || "",
      redSeaFabTxt: (document.getElementById("redSeaFabTxt") || {}).textContent || "",
      titanFabTxt: (document.getElementById("titanFabTxt") || {}).textContent || "",
    }),
  };
  // v418: 🏎️ 제로백측정 · 📢 확성기권 · 🏆 미니게임 랭킹 3탭 검증 훅 (게임플레이 영향 없음)
  window.__ws418 = {
    ZEROBACK_ADMIN_ONLY, ZEROBACK_ADMIN_NICKS, isZerobackAdmin, refreshZerobackAccessUI,
    ZB_LED_UPPER, ZB_LED_LOWER, ZB_HOLE, ZB_TRACK, ZB_PAW, ZB_ZONES, ZB_NEEDLE_BASE, ZB_NEEDLE_RAMP, ZB_PRESS_CD_MS, ZB_HYPE_ROLL, ZB_MAX_SPEED, ZB_PASSIVE_ACCEL, ZB_BURST_DUR,
    ZB_RANKS_URL, ZB_CARD_RANKS_URL, ZB_CAT_URL, ZB_SEG_MAP,
    zbZoneAt, zbRollGain, zbJudge, zbNeedleSpeedAt, zbStepNeedle, zbStepSpeed, zbFormatSpeed, zbFormatTimer, zbFormatSec, zbRankTimeMs, zbSortRanks, zbSortCardRanks, zbOwnedCats, zbShoutTicketCount, zbAwardShoutTicket, zbKstDateStr, ZB_SHOUT_DAILY_MAX, zbSubmitRank, submitCardFlipRank, zbRenderMiniRank,
    zbStartCountdown, zerobackPress, zbFinishRun, zbHandleClear, openZeroback, closeZeroback, zbOpenRankFromFinish, zbRenderPicker, layoutZeroback, zbRenderLed, zbDrawGauge, zbApplyStaticTexts, zbSetLocked,
    ZB_FINISH_LOCK_MS, zbArmFinishLock, zbClearFinishLock, zbFinishBtnLocked, // v425: 완주 카드 0.65초 클릭 잠금 검증 훅
    submitTickerShoutWithTicket, updateTickerShoutTicketUI,
    setTestNoCloud: (on) => { zbTestNoCloud = !!on; return zbTestNoCloud; },
    setCatForTest: (id) => { zb.catId = Math.max(1, Math.min(24, Math.floor(Number(id) || 1))); return zb.catId; },
    setShoutTicketsForTest: (n) => { meta.shoutTickets = Math.max(0, Math.floor(Number(n) || 0)); saveMetaLocal(); try { updateTickerShoutTicketUI(); } catch (e) {} return meta.shoutTickets; },
    getState: () => ({ state: zb.state, catId: zb.catId, speed: zb.speed, elapsedMs: zb.elapsedMs, finishMs: zb.finishMs, needlePos: zb.needlePos, needleDir: zb.needleDir, lastJudge: zb.lastJudge, pressedThisSweep: zb.pressedThisSweep, burstPool: zb.burstPool, burstRate: zb.burstRate, burstLeft: zb.burstLeft, layout: zb.layout, particles: zb.particles.length, shoutTickets: zbShoutTicketCount(), shoutDailyDate: (typeof meta.shoutDailyDate === "string" ? meta.shoutDailyDate : ""), shoutDailyCount: Math.max(0, Math.floor(Number(meta.shoutDailyCount) || 0)), zerobackBestMs: Math.round(Number(meta.zerobackBestMs) || 0), miniRankTab: window._miniRankTab || "puzzle", rankMode: window._rankMode || "main", rankResult: window._zerobackRankResult || null, finishShownAt: zb.finishShownAt, finishLocked: zbFinishBtnLocked() }),
  };
  // v437: 로비 개편 검증 훅 (모드 선택 모달 · 플로팅 채팅 · 주간 날짜 범위 · 티커 탭 · 통일 티어)
  window.__ws437 = {
    openModeSelectModal, closeModeSelectModal, setLobbyChatOpen, toggleLobbyChatFloat, layoutLobbyChatFloat,
    updateLobbyChatLive, lobbyChatLiveText, renderChatList, syncGlobalChat, openTickerPostModal,
    rpTierInfo, buildNormalTierMap, getRpTierForNick, getMyRpTier,
    getState: () => {
      const fl = document.getElementById("lobbyChatFloat");
      const md = document.getElementById("modeSelectModal");
      const ts = document.getElementById("titleScreen");
      const wr = document.getElementById("rankWeekRange");
      const flR = fl ? fl.getBoundingClientRect() : null;
      return {
        chatOpen: !!(fl && fl.classList.contains("open")),
        chatVisible: !!(fl && ts && ts.classList.contains("open") && fl.classList.contains("open") && getComputedStyle(fl).visibility === "visible"),
        chatRect: flR ? { t: Math.round(flR.top), b: Math.round(flR.bottom), l: Math.round(flR.left), r: Math.round(flR.right), w: Math.round(flR.width), h: Math.round(flR.height) } : null,
        chatLive: (document.getElementById("lobbyChatLive") || {}).textContent || "",
        modalOpen: !!(md && md.classList.contains("open")),
        weekRange: wr ? { txt: wr.textContent || "", display: wr.style.display } : null,
        tierMap: Object.fromEntries(Object.entries(buildNormalTierMap()).map(([k, v]) => [k, { rank: v.rank, name: v.info.name }])),
        myTier: getMyRpTier(),
      };
    },
  };
  // v559: 💬 전체 채팅 미읽음 레드닷·채팅 버튼 발광 제거 검증 훅 (게임플레이 영향 없음)
  window.__ws559 = {
    CHAT_LAST_SEEN_KEY, updateChatUnreadDot, markChatSeen, isLobbyChatOpen,
    getLastSeen: () => _chatLastSeenTs,
    setLastSeenForTest: (v) => { _chatLastSeenTs = (v == null ? null : (Number(v) || 0)); return _chatLastSeenTs; },
  };
  // v520: 🪣 꿀밍 '거지 성기사' 스킨·엽서·직소 27단계 + 게스트 8-14 해금 긴급 핫픽스 검증 훅 (게임플레이 영향 없음)
  window.__ws520 = {
    APP_VER, SKINS, CHARS, JIGSAW_POSTCARDS, JIGSAW_STAGES, JIGSAW_TOTAL_STAGES, JIGSAW_TOTAL_REWARD, SKIN_EXTRA_POSTCARDS,
    normalizeJigsawOrder, getJigsawState, isGuestOrAnonNick, findNormalClearRecordFromRanks, syncNormalClearedFlag,
    isHardModeUnlockedByClear, isHardModeAllowed, totalPaidSkinCount, uniquePaidSkinCount, getEquippedSkinId, getActiveSkin, isSkinOwned,
    // 테스트 전용: meta를 바로 갈아끼울 수 있는 헬퍼 (게임플레이 영향 없음)
    setMetaForTest: (patch) => { Object.assign(meta, patch || {}); return meta; },
    getState: () => ({
      appVer: APP_VER,
      jigsawOrder: Array.isArray(meta.jigsawOrder) ? meta.jigsawOrder.slice() : null,
      jigsawCleared: Array.isArray(meta.jigsawCleared) ? meta.jigsawCleared.slice() : [],
      normalCleared: !!(meta && meta.normalCleared === true),
      hardAllowed: isHardModeAllowed(),
      beggarSkin: (SKINS.paladin || []).find(s => s.id === "beggar") || null,
    }),
  };
  // v529: 🏠 우리집 4방 허브 모달 검증 훅 (게임플레이 영향 없음)
  window.__ws529 = {
    openMyHome, openMyHomeVisit, closeMyHome, enterMyHomeCatRoom, updateMyHomeLang, myHomeVisitNick, isMyHomeOpen,
    getState: () => {
      const modal = document.getElementById("myHomeModal");
      const btn = document.getElementById("openCatRoomBtn");
      const title = document.getElementById("myHomeTitle");
      return {
        appVer: APP_VER,
        visitNick: _myHomeVisitNick,
        open: !!(modal && modal.classList && modal.classList.contains("open")),
        title: title ? (title.textContent || "") : "",
        homeBtnLabel: btn ? ((btn.textContent || "").replace(/\s+/g, " ").trim()) : "",
      };
    },
  };
  // v530: 🐠 수족관 본편 검증 훅 (게임플레이 영향 없음)
  window.__ws530 = {
    AQ_ASSET_V, AQ_FISH_MAX, AQ_ITEM_MAX, AQ_DEX_TOTAL, AQ_REFLECT_PER_FISH, AQ_REFLECT_PER_ITEM, AQ_REFLECT_MODE, AQ_REFLECT_BOSS_DMG,
    FISH_LIST, AQ_ITEM_LIST, FISH_BY_ID, AQ_ITEM_BY_ID, fishSpriteUrl, aqItemSpriteUrl, fishAqName,
    fishCountOf, aqItemCountOf, uniqueFishCount, uniqueAqItemCount, aqReflectChance, aqReflectPct, addFishOwned, addAqItemOwned,
    AQ_DECO_SPOTS, aqFishWidthPct, AQUARIUM_ROOMS, AQUARIUM_ROOM_MAX_LV, SHELTER_ROOMS,
    normAquariumLv, normAquariumRoomView, getAquariumLv, getAquariumRoomView, aqRoomUrl, aqRoomName, aqRoomDispName, aqUpgradeInfo, aqUpgrade, aqEquipRoom,
    renderAqRoomPicker, openAqRoomPicker, closeAqRoomPicker, openAquarium, closeAquarium, openAquariumVisit, renderAquarium, renderAqDex, openAqDex, closeAqDex, toggleAqDex,
    aqSendLike, shareMyAquarium, buildAquariumShareCaption, pushAquariumSnapshot, fetchAqLikes, bumpAqLikeCount, updateAquariumLang, enterMyHomeAquarium,
    preRunAqModel, preRunSpecModel, buildPreRunSpecHtml, buildRankedPreRunSpecHtml, renderPreRunSpec,
    closeCatShelter, openCatShelter, openCatShelterVisit,
    setMetaForTest: (patch) => { Object.assign(meta, patch || {}); return meta; },
    setGold: (g) => { meta.gold = Math.max(0, Math.floor(Number(g) || 0)); saveMetaLocal(); },
    setFish: (id, n) => { addFishOwned(id, Math.max(0, Math.floor(Number(n) || 0)) - fishCountOf(id)); saveMetaLocal(); },
    setAqItem: (id, n) => { addAqItemOwned(id, Math.max(0, Math.floor(Number(n) || 0)) - aqItemCountOf(id)); saveMetaLocal(); },
    setAquariumLv: (lv) => { const n = Math.max(1, Math.min(AQUARIUM_ROOM_MAX_LV, Math.floor(Number(lv) || 1))); meta.aquariumLv = n; meta.aquariumRoomView = n; saveMetaLocal(); return n; },
    setAquariumRoomView: (lv) => { const n = Math.max(1, Math.min(getAquariumLv(), Math.floor(Number(lv) || 1))); meta.aquariumRoomView = n; saveMetaLocal(); return n; },
    setRankedForTest: (on) => { if (on) { runMode = "ranked"; rankedRulesActive = true; } else { rankedRulesActive = false; runMode = "normal"; } return { runMode, rankedRulesActive }; },
    getState: () => {
      const modal = document.getElementById("aquariumModal");
      const picker = document.getElementById("aqRoomPickerModal");
      const fds = document.getElementById("aqFishDexScreen");
      const ids = document.getElementById("aqItemDexScreen");
      return {
        appVer: APP_VER,
        open: !!(modal && modal.classList && modal.classList.contains("open")),
        pickerOpen: !!(picker && picker.classList && picker.classList.contains("open")),
        visitNick: _aqVisit ? _aqVisit.nick : null,
        dexOpen: !!((fds && fds.classList.contains("open")) || (ids && ids.classList.contains("open"))),
        fishDexOpen: !!(fds && fds.classList.contains("open")),
        itemDexOpen: !!(ids && ids.classList.contains("open")),
        fishDexTitle: (document.getElementById("aqFishDexTitle") || {}).textContent || "",
        itemDexTitle: (document.getElementById("aqItemDexTitle") || {}).textContent || "",
        title: (document.getElementById("aqTitleTxt") || {}).textContent || "",
        badge: (document.getElementById("aqRoomBadge") || {}).textContent || "",
        buff: (document.getElementById("aqBuff") || {}).textContent || "",
        dexReflect: (document.getElementById("aqDexItemReflect") || {}).textContent || "",
        roomImg: (document.getElementById("aqRoomImg") || {}).getAttribute ? document.getElementById("aqRoomImg").getAttribute("src") : "",
        fishDom: document.querySelectorAll("#aqFish .aq-fish").length,
        decoDom: document.querySelectorAll("#aqDecos .aq-deco").length,
        emptyHintShown: (() => { const h = document.getElementById("aqEmptyHint"); return !!(h && h.style.display !== "none"); })(),
        fish: Object.assign({}, meta.fish || {}), aqItems: Object.assign({}, meta.aqItems || {}),
        aquariumLv: meta.aquariumLv, aquariumRoomView: meta.aquariumRoomView,
        reflectChance: aqReflectChance(), reflectPct: aqReflectPct(),
        fishCount: uniqueFishCount(), itemCount: uniqueAqItemCount(),
        swimmerCount: _aqSwimmers.length,
        swimmers: _aqSwimmers.slice(0, 4).map(s => ({ id: s.id, x: +s.x.toFixed(2), y: +s.y.toFixed(2), dir: s.dir })),
        gold: meta.gold,
        rankMode: runMode, rankedRules: isRankedRulesActive(),
      };
    },
  };
  // v532: 🏷️ 거래소 물고기 24종 · 수족관 장식 10종 매매 검증 훅 (게임플레이 영향 없음)
  window.__ws532 = {
    updateMarketLang, marketKindTagHtml, tickerKindLabel, tickerMarketText, tickerNormalizeListings, tickerPickCheapestMarket,
    openMarket, closeMarket, renderMarket, renderMarketSellPanel, refreshMarketListings, refreshMarketLogs, refreshMarketPayouts, updateMarketBadges,
    marketCreateListing, marketBuyListing, marketCancelListing, claimAllMarketPayouts,
    setMarketFilter: (f) => { marketFilter = String(f || "all"); renderMarket(); return marketFilter; },
    setMarketSort: (s) => { marketSort = (s === "new") ? "new" : "low"; renderMarket(); return marketSort; },
    getMarketFilter: () => marketFilter,
    getState: () => {
      const sel = document.getElementById("marketSellSelect");
      const ms = document.getElementById("marketScreen");
      const m = document.getElementById("aquariumModal");
      const rowEls = document.querySelectorAll("#marketList .market-row");
      return {
        appVer: APP_VER,
        open: !!(ms && ms.classList && ms.classList.contains("open")),
        filter: marketFilter, sort: marketSort, gold: meta.gold,
        fish: Object.assign({}, meta.fish || {}), aqItems: Object.assign({}, meta.aqItems || {}),
        cats: Object.assign({}, meta.cats || {}), catItems: Object.assign({}, meta.catItems || {}),
        listings: (window._marketListings || []).map(l => ({ key: l.key, id: l.id, kind: l.kind, itemId: l.itemId, name: l.name, price: l.price, seller: l.seller, ts: l.ts })),
        payouts: Object.assign({}, window._marketPayouts || {}),
        logs: (_marketLogs || []).map(l => ({ key: l.key, kind: l.kind, itemName: l.itemName, price: l.price, seller: l.seller, ts: l.ts })),
        sellOptions: sel ? Array.from(sel.options || []).map(o => ({ value: o.value, text: o.textContent })) : [],
        rows: Array.from(rowEls || []).map(r => r.getAttribute("data-mrow")),
        listHtml: (document.getElementById("marketList") || {}).innerHTML || "",
        chips: Array.from(document.querySelectorAll("[data-mfilter]") || []).map(b => ({ f: b.getAttribute("data-mfilter"), t: b.textContent, active: b.classList.contains("active") })),
        sortBtnText: (document.getElementById("marketSortBtn") || {}).textContent || "",
        stateText: (document.getElementById("marketState") || {}).textContent || "",
        aqOpen: !!(m && m.classList && m.classList.contains("open")),
        aqMarketBtnShown: (() => { const b = document.getElementById("aqMarketBtn"); return !!(b && b.style.display !== "none"); })(),
      };
    },
  };
  // v534: 🏆 랭킹 탭 통일(메인·서브·미니·장비·컬렉션 · 서브=집사/낚시) + 서브 주간 보상 + 🐾 집사 랜덤 고양이 포획 검증 훅 (게임플레이 영향 없음)
  window.__ws534 = {
    KIDS_RANDOM_CAT_DROP_PROB, CAT_LIST, kidsRandomCatCapture, showKidsCatCaptureBanner,
    rankDisplayBoard, rankDisplayListForBoard, selectRankBoard, isFishingRankView, loadRanks,
    checkWeeklyRankingRewards, computeWeeklyTopN, weeklyDiceRewardForRank, syncGlobalRanks, syncFishingRankList,
    sortFishingRanks, compareFishingRanks,
    getState: () => ({
      appVer: APP_VER,
      rankMode: window._rankMode || "main",
      rankBoard: window._rankBoard || "normal",
      lastLen: (window._lastRanks || []).length,
      lastNicks: (window._lastRanks || []).map(r => ({ nick: r.playerName, hard: rankIsHardEntry(r), stage: rankStageNum(r), badge: (typeof stageBadgeInfo === "function" ? stageBadgeInfo(r).text : ""), fishing: (typeof fishingRankStageBadgeInfo === "function" && (r.clear != null || r.totalCatches != null)) ? fishingStageBadgeInfo(r).text : "" })),
      weekly: { normal: ((window._weeklyRanks || {}).normal || []).length, hard: ((window._weeklyRanks || {}).hard || []).length, kids: ((window._weeklyRanks || {}).kids || []).length, fishing: ((window._weeklyRanks || {}).fishing || []).length, ranked: ((window._weeklyRanks || {}).ranked || []).length },
      clearedWeekly: Object.assign({}, meta.claimedWeeklyRewards || {}),
      catCaptureBanner: (document.getElementById("kidsCatCaptureBanner") || {}).textContent || "",
      catCaptureBannerShown: !!(document.getElementById("kidsCatCaptureBanner") && document.getElementById("kidsCatCaptureBanner").classList.contains("show")),
      cats: Object.assign({}, meta.cats || {}),
      toast: (document.getElementById("toast") || {}).textContent || "",
    }),
  };
  // v567: 🐾 입양 보내기 · 👑 시조의 고양이/시조의 물고기 검증 훅 (게임플레이 영향 없음)
  window.__ws567 = {
    catDuplicateOf, fishDuplicateOf, catTotalDuplicates, fishTotalDuplicates, catAdoptDefaultSelection, fishAdoptDefaultSelection, catAdoptOut, fishAdoptOut,
    catAncestorUnlocked, fishAncestorUnlocked, isAncestorCelebrated, markAncestorCelebrated, ensureAncestorBaseline, catRegenBonus, aqReflectChance, aqReflectPct,
    openAdoptOut, closeAdoptOut, adjustAdoptSel, confirmAdoptOut, adoptAgain, renderAdoptOutModal, renderAdoptResult,
    updateCatAdoptBar, updateFishAdoptBar, updateCatAncestorCard, updateFishAncestorCard, updateAdoptOutLang,
    showAncestorUnlockModal, closeAncestorUnlockModal,
    renderCatDex, renderCatShelter, renderAqDex, renderAquarium, openCatShelter, openAquarium,
    setMetaForTest: (patch) => { Object.assign(meta, patch || {}); return meta; },
    setCat: (id, n) => { addCatOwned("cat", id, Math.max(0, Math.floor(Number(n) || 0)) - catCountOf("cat", id)); saveMetaLocal(); },
    setFish: (id, n) => { addFishOwned(id, Math.max(0, Math.floor(Number(n) || 0)) - fishCountOf(id)); saveMetaLocal(); },
    setAdoptSelForTest: (sel) => { _adoptSel = Object.assign({}, sel || {}); return _adoptSel; },
    resetAncestorBaselineForTest: () => { for (const k of Object.keys(_ancestorBaselineNicks)) delete _ancestorBaselineNicks[k]; return true; },
    resetAncestorAckForTest: () => {
      for (const k of Object.keys(_ancestorAckMem)) delete _ancestorAckMem[k];
      delete _ancestorBaselineNicks[_ancestorAckNick()];
      if (typeof localStorage !== "undefined") {
        try {
          const all = JSON.parse(localStorage.getItem(ANCESTOR_ACK_KEY) || "null");
          if (all && typeof all === "object") { delete all[_ancestorAckNick()]; localStorage.setItem(ANCESTOR_ACK_KEY, JSON.stringify(all)); }
        } catch (e) {}
      }
      return true;
    },
    getAdoptSel: () => Object.assign({}, _adoptSel),
    getState: () => {
      const open = (id) => { const el = document.getElementById(id); return !!(el && el.classList && el.classList.contains("open")); };
      const txt = (id) => { const el = document.getElementById(id); return el ? (el.textContent || "") : ""; };
      const disp = (id) => { const el = document.getElementById(id); return el ? el.style.display : ""; };
      const catDexEl = document.getElementById("catDexScreen");
      const catAnc = document.getElementById("catAncestorCard");
      const fishAnc = document.getElementById("fishAncestorCard");
      return {
        appVer: APP_VER,
        gold: meta.gold,
        cats: Object.assign({}, meta.cats || {}), fish: Object.assign({}, meta.fish || {}),
        catUnique: uniqueCatCount(), fishUnique: uniqueFishCount(),
        catDup: catTotalDuplicates(), fishDup: fishTotalDuplicates(),
        catDexOpen: open("catDexScreen"), adoptOpen: open("adoptOutModal"), ancModalOpen: open("ancestorUnlockModal"),
        catAdoptBtnText: (txt("catAdoptMain") + " " + txt("catAdoptBadge")).trim(),
        catAdoptBtnDisabled: !!(document.getElementById("catAdoptBtn") || {}).disabled,
        catAdoptDesc: txt("catAdoptDesc"), catAdoptHint: txt("catAdoptHint"),
        fishAdoptBtnText: (txt("fishAdoptMain") + " " + txt("fishAdoptBadge")).trim(),
        fishAdoptBtnDisabled: !!(document.getElementById("fishAdoptBtn") || {}).disabled,
        fishAdoptDesc: txt("fishAdoptDesc"), fishAdoptHint: txt("fishAdoptHint"),
        fishAdoptBoxShown: disp("fishAdoptBox") !== "none",
        catAncClass: catAnc ? catAnc.className : "", catAncName: txt("catAncestorName"), catAncSub: txt("catAncestorSub"), catAncTag: txt("catAncestorTag"),
        catAncLockShown: disp("catAncestorLock") !== "none",
        fishAncClass: fishAnc ? fishAnc.className : "", fishAncName: txt("fishAncestorName"), fishAncSub: txt("fishAncestorSub"), fishAncTag: txt("fishAncestorTag"),
        fishAncLockShown: disp("fishAncestorLock") !== "none",
        catRoomAncestor: !!document.getElementById("catRoomAncestor"),
        aqAncestorShown: disp("aqAncestor") !== "none",
        adoptTitle: txt("adoptTitle"), adoptDesc: txt("adoptDesc"),
        adoptPhase: _adoptPhase, adoptKind: _adoptKind, adoptSel: Object.assign({}, _adoptSel), adoptSelTotal: _adoptSelTotal(),
        adoptSelCount: txt("adoptSelCount"), adoptTotalDup: txt("adoptTotalDup"),
        adoptRowIds: Array.from(document.querySelectorAll("#adoptList .adopt-row") || []).map(r => Number(r.getAttribute("data-adopt-row"))),
        adoptConfirmDisabled: !!(document.getElementById("adoptConfirmBtn") || {}).disabled,
        adoptRows: Array.from(document.querySelectorAll("#adoptList .adopt-row") || []).map(r => ({
          id: Number(r.getAttribute("data-adopt-row")),
          picked: r.classList.contains("picked"),
          num: (r.querySelector(".adopt-step-num") || {}).textContent || "",
          incDisabled: !!(r.querySelector(".adopt-step.inc") || {}).disabled,
          decDisabled: !!(r.querySelector(".adopt-step.dec") || {}).disabled,
        })),
        adoptResName: txt("adoptResName"), adoptResSub: txt("adoptResSub"), adoptResSent: txt("adoptResSent"), adoptResCount: txt("adoptResCount"),
        adoptResNewShown: disp("adoptResNew") !== "none",
        adoptResImg: (document.getElementById("adoptResImg") || {}).getAttribute ? document.getElementById("adoptResImg").getAttribute("src") : "",
        adoptResAncShown: disp("adoptResAnc") !== "none", adoptResAncTitle: txt("adoptResAncTitle"),
        adoptAgainShown: disp("adoptAgainBtn") !== "none",
        ancUnlockTitle: txt("ancUnlockTitle"), ancUnlockSub: txt("ancUnlockSub"), ancUnlockTag: txt("ancUnlockTag"),
        ancUnlockImg: (document.getElementById("ancUnlockImg") || {}).getAttribute ? document.getElementById("ancUnlockImg").getAttribute("src") : "",
        regenBonus: catRegenBonus(), reflectChance: aqReflectChance(), reflectPct: aqReflectPct(),
        catDexTitle: txt("catDexTitle"), aqFishDexTitle: txt("aqFishDexTitle"), aqItemDexTitle: txt("aqItemDexTitle"),
        fishDexOpen: open("aqFishDexScreen"), itemDexOpen: open("aqItemDexScreen"), aqDexItemReflect: txt("aqDexItemReflect"),
        aqFishDexCards: document.querySelectorAll("#aqDexFishGrid .aq-dex-card").length,
        aqItemDexCards: document.querySelectorAll("#aqDexItemGrid .aq-dex-card").length,
        adoptedFlag: { cat: isAncestorCelebrated("cat"), fish: isAncestorCelebrated("fish") },
        catDexScroll: catDexEl ? { scrollH: (catDexEl.querySelector(".title-card") || {}).scrollHeight || 0, clientH: (catDexEl.querySelector(".title-card") || {}).clientHeight || 0 } : null,
      };
    },
  };
  // v571: 🔴 패치노트 미확인 레드닷 · 랭킹 부제 캐릭터 이름 · 우편 cat 주사위 검증 훅 (게임플레이 영향 없음)
  window.__ws571 = {
    PATCH_NOTES_VER, PATCH_LAST_SEEN_KEY, patchSeenVer, updatePatchUnreadDot, markPatchNotesSeen,
    charNameFromRaw: (raw, id) => charNameFromRaw(raw, id),
    mailDiceCompact: (o) => mailDiceCompact(o),
    mailChipsHtml: (m) => mailChipsHtml(m),
    mailFmtSummary: (s) => mailFmtSummary(s),
    mailAddRewards: (s, m) => mailAddRewards(s, m),
    mailSumEmpty: () => mailSumEmpty(),
  };
  // v572: 🛡️ '성광의 반발' 물리 넉백(0.28초 ease-out) · 날아간 궤적 · 성광 충격파 효과음 · 금빛 '반발!' 텍스트 검증 훅 (게임플레이 영향 없음)
  window.__ws572 = {
    PALADIN_REPEL_INTERVAL, PALADIN_REPEL_RADIUS, PALADIN_REPEL_KBCD, PALADIN_REPEL_KB_DUR, PALADIN_REPEL_FLASH,
    PALADIN_REPEL_TRAIL_STEP, PALADIN_REPEL_TRAIL_LIFE, PALADIN_REPEL_TRAIL_MAX, PALADIN_REPEL_TXT_MAX,
    sfxPalRepel,
    getState: () => ({
      mode, palRepelTickCd,
      repelTrails: palRepelTrails.length,
      trailLife: palRepelTrails.length ? palRepelTrails[palRepelTrails.length - 1].life : 0,
      repelText: T("반발!", "REPEL!"),
      texts: texts.map(t => ({ txt: t.txt, color: t.color, x: t.x, y: t.y, size: t.size })),
      mobs: mobs.map(m => ({
        id: m.id, x: m.x, y: m.y, hp: m.hp, maxHp: m.maxHp, isBoss: !!m.isBoss, isGoblin: !!m.isGoblin,
        radius: m.radius || 17, speed: m.speed || 0, kbCd: m.kbCd || 0,
        kbT: m.kbT || 0, kbDur: m.kbDur || 0, kbVx: m.kbVx || 0, kbVy: m.kbVy || 0,
        kbOriginX: (m.kbOriginX != null ? m.kbOriginX : null), kbOriginY: (m.kbOriginY != null ? m.kbOriginY : null),
      })),
    }),
    clearRepelTrailsForTest: () => { palRepelTrails.length = 0; return 0; },
    clearTextsForTest: () => { texts.length = 0; return 0; },
    pushRepelTrailForTest: (n) => {
      const cnt = Math.max(0, Math.floor(Number(n) || 0));
      for (let i = 0; i < cnt; i++) {
        palRepelTrails.push({ x: i, y: i, px: i - 1, py: i - 1, life: PALADIN_REPEL_TRAIL_LIFE, maxLife: PALADIN_REPEL_TRAIL_LIFE });
        while (palRepelTrails.length > PALADIN_REPEL_TRAIL_MAX) palRepelTrails.shift();
      }
      return palRepelTrails.length;
    },
    setMobKbForTest: (id, vx, vy, dur, orgX, orgY) => {
      const m = mobs.find(x => x.id === id);
      if (!m) return false;
      m.kbDur = dur || PALADIN_REPEL_KB_DUR; m.kbT = m.kbDur; m.kbVx = vx || 0; m.kbVy = vy || 0;
      m.kbOriginX = (orgX != null ? orgX : m.x); m.kbOriginY = (orgY != null ? orgY : m.y);
      m.kbPrevX = m.kbOriginX; m.kbPrevY = m.kbOriginY; m.kbTrailEmit = 0;
      return true;
    },
    knockbackStepForTest: (id, dx, dy) => {
      const m = mobs.find(x => x.id === id);
      if (!m) return null;
      knockbackStep(m, m.radius || 17, dx, dy);
      return { x: m.x, y: m.y };
    },
  };
  // v583: 🪶 신캐 '녹(nok)' 베타 테스트 빌드 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws583 = {
    NOK_BETA_ADMIN_ONLY, NOK_BETA_ADMIN_NICKS, NOK_BASE_RANGE, NOK_MOVE_MUL, NOK_MAX_TARGETS,
    NOK_FEATHER_STACK_MAX, NOK_FEATHER_SPEED, NOK_BOSS_DMG, NOK_SIG_BASE_CD, NOK_DASH_DIST,
    NOK_DASH_DUR, NOK_DASH_INVULN, NOK_DASH_TRAIL_LIFE, NOK_DASH_TRAIL_MAX, WIZARD_BASE_RANGE,
    isNokBetaAdmin, isNokSelectable, isNokSoonLock, isCharComingSoon, isNokChar, sigMaxCd,
    castSigSpell, castNokAttack, castNokDash, nokFeatherHit, nokEvapBurst, nokDefeatMob, drawNokFeatherShape,
    getState: () => {
      const saEl = document.getElementById("sigAutoBtn");
      const sfbEl = document.getElementById("sigFab");
      const stEl = document.getElementById("sigFabTxt");
      return {
        mode, runMode, appVer: APP_VER, selectedCharId, charId: curChar().id,
        sigSpellCd, sigMaxCd: sigMaxCd(), invuln, autoSig,
        nokDashT, nokDashDur, nokDashInvuln, nokDashVx, nokDashVy,
        dashTrail: nokDashTrail.length, nokEvapFlash,
        autoBtnDisplay: saEl && saEl.style ? saEl.style.display : "",
        autoBtnDisabled: !!(saEl && saEl.disabled),
        sigTxt: stEl ? stEl.textContent : "",
        sigDisabled: !!(sfbEl && sfbEl.disabled),
        feathers: nokFeathers.map(f => ({ id: f.id, targetId: f.targetId, sx: f.sx, sy: f.sy, tx: f.tx, ty: f.ty, x: f.x, y: f.y, t: f.t, dur: f.dur, trail: f.trail.length, ang: f.ang, curve: f.curve, bend: f.bend })),
        mobs: mobs.map(m => ({ id: m.id, x: m.x, y: m.y, hp: m.hp, maxHp: m.maxHp, isBoss: !!m.isBoss, isGoblin: !!m.isGoblin, isShield: !!m.isShield, featherStacks: m.featherStacks || 0, radius: m.radius || 17 })),
        kills, lv, hp, maxHp, player: { x: player.x, y: player.y, facing: player.facing },
        texts: texts.map(t => ({ txt: t.txt, color: t.color })),
        pops: pops.length,
        featherPops: pops.filter(p => p.kind === "feather").length,
        sigIcon: curChar().sigIcon, sigName: curChar().sigName, perk: curChar().perk,
      };
    },
    setMobsForTest: (list) => {
      mobs.length = 0;
      (list || []).forEach(o => mobs.push(Object.assign({ id: nextId++, x: 0, y: 0, speed: 0, radius: 17, hp: 1, maxHp: 1, exp: 1, hitFlash: 0, bobOff: 0, kind: "zombie", species: "zombie", isBoss: false }, o)));
      return mobs.map(m => m.id);
    },
    setPlayerForTest: (x, y, facing) => { player.x = Number(x) || 0; player.y = Number(y) || 0; if (facing) player.facing = facing; return { x: player.x, y: player.y, facing: player.facing }; },
    setCastCdForTest: (v) => { castCd = Number(v) || 0; return castCd; },
    setSigCdForTest: (v) => { sigSpellCd = Number(v) || 0; syncHUD(); return sigSpellCd; },
    setAutoSigForTest: (v) => { autoSig = !!v; try { localStorage.setItem("ws_auto_sig", autoSig ? "1" : "0"); } catch (e) {} syncHUD(); return autoSig; },
    setInvulnForTest: (v) => { invuln = Number(v) || 0; return invuln; },
    pauseSpawnsForTest: () => { spawnTimer = 99999; nextPatternAt = 1e9; nextMageAt = 1e9; nextLaserAt = 1e9; nextGoblinCheck = 1e9; return spawnTimer; },
    resetSpawnsForTest: () => { spawnTimer = 0.5; nextPatternAt = elapsed + 50; nextMageAt = elapsed + 12; nextLaserAt = elapsed + 360; nextGoblinCheck = elapsed + 60; return spawnTimer; },
    clearFeathersForTest: () => { nokFeathers.length = 0; return 0; },
    clearMobsForTest: () => { mobs.length = 0; return 0; },
    clearTextsForTest: () => { texts.length = 0; return 0; },
    selectCharForTest: (cid) => { if (cid === "nok" && !isNokSelectable()) return false; selectedCharId = cid; try { renderCharGrid(); } catch (e) {} return selectedCharId; },
    setNickForTest: (nick) => {
      const inp = document.getElementById("playerNameInput");
      if (inp) { inp.value = String(nick == null ? "" : nick); inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true })); inp.dispatchEvent(new Event("blur", { bubbles: true })); }
      try { refreshNokAccessUI(); } catch (e) {}
      return getPlayerName();
    },
    spawnAtForTest: (x, y, o) => {
      const m = Object.assign({ id: nextId++, x: player.x + x, y: player.y + y, speed: 0, radius: 17, hp: 1, maxHp: 1, exp: 1, hitFlash: 0, bobOff: 0, kind: "zombie", species: "zombie", isBoss: false }, o || {});
      mobs.push(m);
      return m.id;
    },
  };
  // v585: 🪶 녹 부채춤 3포즈 순환 + 즉사율(=명중률) 스탯 연동 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws585 = {
    NOK_POSE_KEYS, NOK_POSE_REF_H, APP_VER,
    castNokAttack, nokFeatherHit, nokFeatherMiss, turnChance, sigMaxCd,
    getState: () => ({
      appVer: APP_VER, charId: curChar().id, mode,
      nokPoseIdx, poseKey: NOK_POSE_KEYS[nokPoseIdx],
      castAnim: player.castAnim, acc: turnChance(),
      feathers: nokFeathers.length,
      mobs: mobs.map(m => ({ id: m.id, x: m.x, y: m.y, hp: m.hp, maxHp: m.maxHp, isBoss: !!m.isBoss, featherStacks: m.featherStacks || 0 })),
      texts: texts.map(t => ({ txt: t.txt, color: t.color })),
      pops: pops.length, kills,
      selectable: isNokSelectable(),
    }),
    setPoseIdxForTest: (v) => { nokPoseIdx = ((Math.round(Number(v) || 0) % 3) + 3) % 3; return nokPoseIdx; },
    featherHitMobForTest: (id) => {
      const m = mobs.find(x => x.id === id);
      if (!m) return null;
      nokFeatherHit(m);
      return { id: m.id, hp: m.hp, featherStacks: m.featherStacks || 0 };
    },
    clearTextsForTest: () => { texts.length = 0; return 0; },
    poseImgReady: () => NOK_POSE_KEYS.map(k => { const im = imgs[k]; return { key: k, ok: !!(im && im.complete && im.naturalWidth > 0), w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0 }; }),
  };
  // v586: 🪶 녹 15종 스킬 개편 + 전용 8종 + 기본 스펙 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws586 = {
    APP_VER,
    NOK: { NOK_BASE_HP_BONUS, NOK_DMG_TAKEN_MUL, NOK_MOVE_MUL, NOK_ASPD_MUL, NOK_MIN_SHOTS, NOK_MAX_TARGETS, NOK_BASE_RANGE, NOK_FEATHER_STACK_MAX, NOK_BOSS_DMG, NOK_STORM_CD_MAX, NOK_STORM_CD_MIN, NOK_STORM_MAX_LV, NOK_CHAIN_MIN, NOK_CHAIN_MAX, NOK_CHAIN_RANGE, NOK_THORN_TICK, NOK_RECALL_CD, NOK_RECALL_HEAL_BASE, NOK_RECALL_HEAL_PER_LV, NOK_SNARE_CD, NOK_SNARE_DUR_MIN, NOK_SNARE_DUR_MAX, NOK_SNARE_RADIUS, NOK_SNARE_EXPAND, NOK_SNARE_FADE, NOK_GALE_CD, NOK_GALE_DUR, NOK_GALE_SPEED_MUL, NOK_PLUME_CD, NOK_PLUME_DUR, NOK_PLUME_STACKS, NOK_PLUME_BOSS_MUL },
    NOK_SKILL_META, NOK_SKILL_DESC, PALADIN_SKILL_META, KIDS_SKILL_META, UPGRADES,
    upgName, upgShortName, upgDesc, gMaxLv, rankDetailSkillName,
    maxHpGet: () => maxHp, hitDmg, castInterval, moveSpeed, turnChance, chainChance,
    kingMaxCd, nokStormCdAt, nokRecallMaxCd, nokSnareMaxCd, nokGaleMaxCd, nokPlumeMaxCd,
    castNokAttack, castNokStorm, castNokRecall, castNokSnare, castNokGale, castNokPlume, castKingTurn, castRedSea, castTitan, castNokDash, castSigSpell,
    nokFeatherHit, nokTriggerChain, nokEvapBurst, nokFeatherMiss, drawNokFeatherShape, drawNokPlumeShape, updateNokSkills,
    getState: () => ({
      appVer: APP_VER, charId: curChar().id, mode, runMode, lang: LANG, kids: isKidsModeActive(),
      elapsed, hp, maxHp, invuln, lv, kills,
      kingTuCd, redSeaCd, titanCd, titanTimer, sigSpellCd,
      nokRecallCd, nokSnareCd, nokGaleTimer, nokPlumeTimer, nokPlumeHitFlash, nokHealFlash,
      nokStormFx: nokStormFx.length, nokRecallFx: nokRecallFx.length, nokGaleTrail: nokGaleTrail.length,
      nokSnareWave: nokSnareWave ? { x: nokSnareWave.x, y: nokSnareWave.y, r: nokSnareWave.r, maxR: nokSnareWave.maxR, t: nokSnareWave.t, dur: nokSnareWave.dur, snareDur: nokSnareWave.snareDur, snareCount: nokSnareWave.snareCount, fade: nokSnareWave.fade } : null,
      feathers: nokFeathers.map(f => ({ id: f.id, targetId: f.targetId, chain: !!f.chain, plume: !!f.plume, x: f.x, y: f.y, t: f.t, dur: f.dur })),
      blackHoles: blackHoles.map(b => ({ x: b.x, y: b.y, r: b.r, scale: b.scale, life: b.life, pal: !!b.pal, nok: !!b.nok, thornCd: b.thornCd })),
      mobs: mobs.map(m => ({ id: m.id, x: m.x, y: m.y, hp: m.hp, maxHp: m.maxHp, isBoss: !!m.isBoss, isFinal: !!m.isFinal, isGoblin: !!m.isGoblin, featherStacks: m.featherStacks || 0, snareT: m.snareT || 0, radius: m.radius || 17 })),
      texts: texts.map(t => ({ txt: t.txt, color: t.color })),
      pops: pops.length,
      player: { x: player.x, y: player.y, facing: player.facing },
      upgLv: Object.assign({}, upgLv),
      selectedBoot, selectedCharId,
      auto: { autoSig, autoKing, autoRedSea, autoTitan },
    }),
    ui: () => {
      const ids = ["slowRow", "slowToggleBtn", "sigRow", "sigFab", "sigFabTxt", "sigAutoBtn", "kingFab", "kingFabTxt", "kingAutoBtn", "redSeaRow", "redSeaFab", "redSeaFabTxt", "redSeaAutoBtn", "titanRow", "titanFab", "titanFabTxt", "titanAutoBtn", "nokRecallRow", "nokRecallFab", "nokRecallFabTxt", "nokSnareRow", "nokSnareFab", "nokSnareFabTxt", "taliFab", "specBar", "fabStack", "hud"];
      const out = {};
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) { out[id] = null; continue; }
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        out[id] = { display: cs.display, vis: cs.visibility, disabled: !!el.disabled, text: (el.textContent || "").trim(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom), over: el.scrollWidth > el.clientWidth + 1 };
      }
      return { vw: VW, vh: VH, els: out };
    },
    setUpgForTest: (id, lv) => { upgLv[id] = Math.max(0, Number(lv) || 0); syncHUD(); return upgLv[id]; },
    setUpgManyForTest: (obj) => { Object.keys(obj || {}).forEach(k => { upgLv[k] = Math.max(0, Number(obj[k]) || 0); }); syncHUD(); return Object.assign({}, upgLv); },
    clearUpgForTest: () => { UPGRADES.forEach(u => { upgLv[u.id] = 0; }); syncHUD(); return 0; },
    setBootForTest: (id) => { selectedBoot = id || null; syncHUD(); return selectedBoot; },
    selectCharForTest: (cid) => { if (cid === "nok" && !isNokSelectable()) return false; selectedCharId = cid; try { renderCharGrid(); } catch (e) {} return selectedCharId; },
    setMobsForTest: (list) => {
      mobs.length = 0;
      (list || []).forEach(o => mobs.push(Object.assign({ id: nextId++, x: 0, y: 0, speed: 0, radius: 17, hp: 1, maxHp: 1, exp: 1, hitFlash: 0, bobOff: 0, kind: "zombie", species: "zombie", isBoss: false }, o)));
      return mobs.map(m => m.id);
    },
    spawnAtForTest: (x, y, o) => {
      const m = Object.assign({ id: nextId++, x: player.x + x, y: player.y + y, speed: 0, radius: 17, hp: 1, maxHp: 1, exp: 1, hitFlash: 0, bobOff: 0, kind: "zombie", species: "zombie", isBoss: false }, o || {});
      mobs.push(m);
      return m.id;
    },
    clearMobsForTest: () => { mobs.length = 0; return 0; },
    setPlayerForTest: (x, y, facing) => { player.x = Number(x) || 0; player.y = Number(y) || 0; if (facing) player.facing = facing; return { x: player.x, y: player.y, facing: player.facing }; },
    setHpForTest: (v) => { hp = Math.max(0, Math.min(maxHp, Number(v) || 0)); syncHUD(); return hp; },
    setMaxHpForTest: (v) => { maxHp = Math.max(1, Number(v) || 1); hp = Math.min(hp, maxHp); syncHUD(); return maxHp; },
    setCdForTest: (o) => { o = o || {}; if ("king" in o) kingTuCd = Number(o.king) || 0; if ("redSea" in o) redSeaCd = Number(o.redSea) || 0; if ("titan" in o) titanCd = Number(o.titan) || 0; if ("sig" in o) sigSpellCd = Number(o.sig) || 0; if ("gale" in o) nokGaleTimer = Number(o.gale) || 0; if ("plume" in o) nokPlumeTimer = Number(o.plume) || 0; if ("recall" in o) nokRecallCd = Number(o.recall) || 0; if ("snare" in o) nokSnareCd = Number(o.snare) || 0; syncHUD(); return { kingTuCd, redSeaCd, titanCd, sigSpellCd, nokGaleTimer, nokPlumeTimer, nokRecallCd, nokSnareCd }; },
    setInvulnForTest: (v) => { invuln = Number(v) || 0; return invuln; },
    clearNokFxForTest: () => { nokFeathers.length = 0; nokStormFx.length = 0; nokRecallFx.length = 0; nokGaleTrail.length = 0; nokSnareWave = null; nokPlumeHitFlash = 0; nokHealFlash = 0; blackHoles.length = 0; return 0; },
    clearTextsForTest: () => { texts.length = 0; return 0; },
    mobsRef: () => mobs, playerRef: () => player, blackHolesRef: () => blackHoles, feathersRef: () => nokFeathers,
    pauseSpawnsForTest: () => { spawnTimer = 99999; nextPatternAt = 1e9; nextMageAt = 1e9; nextLaserAt = 1e9; nextGoblinCheck = 1e9; return spawnTimer; },
    pushBlackHoleForTest: (o) => { blackHoles.push(Object.assign({ x: player.x + 60, y: player.y, pal: false, nok: true, r: 80, scale: 2, life: 3.5, maxLife: 3.5, rot: 0, tickCd: 0.35, thornCd: NOK_THORN_TICK }, o || {})); return blackHoles.length; },
    setBlackHoleCdForTest: (v) => { blackHoleCd = Number(v) || 0; return blackHoleCd; },
    tickSnareWaveForTest: (dt) => { updateNokSkills(Number(dt) || 0); return nokSnareWave ? { r: nokSnareWave.r, t: nokSnareWave.t, snareCount: nokSnareWave.snareCount } : null; },
    setAutoForTest: (which, v) => { if (which === "king") autoKing = !!v; if (which === "redSea") autoRedSea = !!v; if (which === "titan") autoTitan = !!v; if (which === "sig") autoSig = !!v; syncHUD(); return { autoSig, autoKing, autoRedSea, autoTitan }; },
    bootDesc: (id) => { const b = BOOT_LIST.find(x => x.id === id); const d = b ? bootDisp(b) : null; return d ? d.desc : ""; },
    specRows: () => Array.from(document.querySelectorAll("#specGrid .spec-row")).map(el => el.textContent).slice(0, 80),
    openSpecForTest: () => { try { renderInGameSpecModal(); } catch (e) { return String(e); } return "ok"; },
  };
  // v628: ⚡ 전 기기 렉 최적화 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws628 = {
    APP_VER, MAX_CANVAS_PIXELS, computeCanvasDpr, syncPerfBodyClasses,
    diceFoodSetSlot: (...a) => (typeof diceFoodSetSlot === "function" ? diceFoodSetSlot(...a) : null),
    getState: () => ({
      appVer: APP_VER,
      mode: (typeof mode !== "undefined") ? mode : null,
      inGame: !!(document.body && document.body.classList && document.body.classList.contains("ws-in-game")),
      modalOpen: !!(document.body && document.body.classList && document.body.classList.contains("ws-modal-open")),
      perfInGame: _wsPerfInGame, perfModal: _wsPerfModal,
      dpr: curDpr, vw: VW, vh: VH, canvasW: canvas.width, canvasH: canvas.height,
      maxCanvasPixels: MAX_CANVAS_PIXELS,
      drawCount: _wsDrawCount, skipDrawMode: _wsSkipDrawMode, canvasDirty: !!_wsCanvasDirty,
      foodTickMs: (typeof FOOD_DICE_TICK_MS === "number") ? FOOD_DICE_TICK_MS : null,
    }),
    // 테스트용: 식사 주사위 슬롯 갱신 호출 횟수/실제 DOM 변경 추적은 브라우저에서 직접 확인
  };
  // v638: 📚 분주한도서관 전 스킨 9종 3포즈 공격 모션 순환 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws638 = {
    APP_VER, SKIN_POSE_KEYS,
    getState: () => {
      const _ch = curChar();
      const _sk = (typeof getActiveSkin === "function") ? getActiveSkin(_ch.id) : null;
      const _skinId = (_sk && _sk.id) || "default";
      const _idx = isNokChar() ? nokPoseIdx : charPoseIdx;
      const _keys = (_skinId !== "default") ? (SKIN_POSE_KEYS[_ch.id + "_" + _skinId] || null) : (CHAR_POSE_KEYS[_ch.id] || null);
      return {
        appVer: APP_VER, charId: _ch.id, skinId: _skinId, mode,
        nokPoseIdx, charPoseIdx, poseIdx: _idx,
        poseKeys: _keys, poseKey: _keys ? (_keys[_idx] || _keys[0]) : null,
        casting: player.castAnim > 0,
      };
    },
    setPoseIdxForTest: (v) => { charPoseIdx = ((Math.round(Number(v) || 0) % 3) + 3) % 3; return charPoseIdx; },
    skinPoseImgReady: () => {
      const out = {};
      Object.keys(SKIN_POSE_KEYS).forEach(k => {
        out[k] = SKIN_POSE_KEYS[k].map(key => { const im = imgs[key]; return { key, ok: !!(im && im.complete && im.naturalWidth > 0), w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0 }; });
      });
      return out;
    },
  };
  // v640: ⚡ 전 기기·iOS 렉 근본 제거 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws640 = {
    APP_VER, MAX_CANVAS_PIXELS, MAX_CANVAS_DPR, computeCanvasDpr, STOP_MOB_DRAW_CAP,
    getState: () => ({
      appVer: APP_VER, mode, charId: curChar().id,
      dpr: curDpr, vw: VW, vh: VH,
      canvasW: canvas.width, canvasH: canvas.height, rawDpr: window.devicePixelRatio || 1,
      glowCacheCount: Object.keys(nokGlowCache).length,
      maskCacheCount: Object.keys(radialMaskCache).length,
      clockFaceCached: !!_clockFaceSprite, clockFaceOnce: !!getClockFaceSprite() && _clockFaceSprite === getClockFaceSprite(),
      stopMobCached: !!_stopMobSprite, tuBurstCached: !!_tuBurstSprite,
      stopTimer, barrierTimer, mirrorTimer, pops: pops.length, mobs: mobs.length,
      popKinds: (() => { const o = {}; for (const p of pops) { const k = p.kind || (p.spearArc ? "spearArc" : (p.ring ? "ring" : "square")); o[k] = (o[k] || 0) + 1; } return o; })(),
    }),
    // 검증용: 모든 글로우 스펙을 즉시 베이크해 캐시하고 캔버스 크기 반환
    warmGlowCache: () => {
      const out = {};
      Object.keys(NOK_GLOW_SPECS).forEach(k => {
        const s = getNokGlowSprite(k);
        out[k] = s ? { w: s.canvas.width, h: s.canvas.height, half: s.half, radius: s.radius } : null;
      });
      return out;
    },
    // 검증용: 스톱·즉발 타격 캐시 스프라이트 베이크
    warmPerfSprites: () => {
      const cf = getClockFaceSprite(), sm = getStopMobSprite(), tb = getTuBurstSprite();
      return {
        clockFace: { w: cf.canvas.width, h: cf.canvas.height, half: cf.half, radius: cf.radius },
        stopMob: { w: sm.canvas.width, h: sm.canvas.height, half: sm.half },
        tuBurst: { w: tb.canvas.width, h: tb.canvas.height, half: tb.half },
        clockFaceSameRef: cf === getClockFaceSprite(),
        maskCacheCount: Object.keys(radialMaskCache).length,
      };
    },
    // 검증용: 즉발 타격 팝 직접 발생 (렌더 확인용)
    hitImpact: (cid, x, y) => emitCharHitImpact(cid, x, y),
    // 검증용: 캐스트 투사체 팝 발생기 (lib = false 확인)
    castProjectile: (cid, sx, sy, tx, ty) => emitCharCastProjectile(cid, sx, sy, tx, ty),
    // 검증용: 스톱 지속 타이머 강제 설정
    setStopTimerForTest: (v) => { stopTimer = Number(v) || 0; return stopTimer; },
    // 검증용: 팝/몹 참조 (읽기·정리)
    popsRef: () => pops,
    clearPopsForTest: () => { pops.length = 0; return 0; },
  };
  // v642: 🎩 녹 신규 스킨 '괴도 턱시도' (스킨권 20장 · 3포즈 · 엽서 · 직소 38단계) 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws642 = {
    APP_VER, SKINS, SKIN_POSE_KEYS, JIGSAW_POSTCARDS, JIGSAW_STAGES, JIGSAW_TOTAL_STAGES, JIGSAW_TOTAL_REWARD,
    getState: () => {
      const _ch = curChar();
      const _sk = (typeof getActiveSkin === "function") ? getActiveSkin(_ch.id) : null;
      const _skinId = (_sk && _sk.id) || "default";
      const _idx = isNokChar() ? nokPoseIdx : charPoseIdx;
      const _keys = (_skinId !== "default") ? (SKIN_POSE_KEYS[_ch.id + "_" + _skinId] || null) : (CHAR_POSE_KEYS[_ch.id] || null);
      return {
        appVer: APP_VER, charId: _ch.id, skinId: _skinId, mode,
        nokPoseIdx, charPoseIdx, poseIdx: _idx,
        poseKeys: _keys, poseKey: _keys ? (_keys[_idx] || _keys[0]) : null,
        casting: player.castAnim > 0,
      };
    },
    setPoseIdxForTest: (v) => { nokPoseIdx = ((Math.round(Number(v) || 0) % 3) + 3) % 3; return nokPoseIdx; },
    nokSkins: () => (SKINS.nok || []).map(s => ({ id: s.id, name: s.name, nameEn: s.nameEn || null, price: s.price || 0, idle: s.idle || null, cast: s.cast || null, img: s.img || null })),
    phantomPoseImgReady: () => (SKIN_POSE_KEYS.nok_phantom || []).map(key => { const im = imgs[key]; return { key, ok: !!(im && im.complete && im.naturalWidth > 0), w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0, src: im ? im.src : null }; }),
    phantomIdleImgReady: () => { const im = imgs.nokPhantomIdle; return im ? { key: "nokPhantomIdle", ok: !!(im.complete && im.naturalWidth > 0), w: im.naturalWidth, h: im.naturalHeight, src: im.src } : null; },
    jigsaw: () => ({ totalStages: JIGSAW_TOTAL_STAGES, totalReward: JIGSAW_TOTAL_REWARD, has: JIGSAW_POSTCARDS.indexOf("nok_phantom.jpg"), last: JIGSAW_POSTCARDS[JIGSAW_POSTCARDS.length - 1], stage38: JIGSAW_STAGES[37] || null }),
  };
  // v641: 🏆 지난 주간 랭킹 1주 페이지네이션 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws641 = {
    APP_VER,
    getState: () => {
      const st = _pastWeekState;
      const scr = document.getElementById("pastWeekScreen");
      const listEl = document.getElementById("pastWeekList");
      return {
        appVer: APP_VER,
        open: !!(scr && scr.classList.contains("open")),
        hasState: !!st,
        idx: st ? st.idx : -1,
        keyCount: st ? st.keys.length : 0,
        keys: st ? st.keys.slice() : [],
        curKey: st ? st.curKey : null,
        currentKey: st && st.keys.length ? st.keys[st.idx] : null,
        prevDisabled: !!document.getElementById("pastWeekPrevBtn")?.disabled,
        nextDisabled: !!document.getElementById("pastWeekNextBtn")?.disabled,
        navVisible: (() => { const n = document.getElementById("pastWeekNav"); return !!(n && n.style.display !== "none"); })(),
        rangeText: (document.getElementById("pastWeekRange")?.textContent || "").trim(),
        weekBlocks: listEl ? listEl.querySelectorAll(".pw-week").length : 0,
        boardCount: listEl ? listEl.querySelectorAll(".pw-board").length : 0,
        rowCount: listEl ? listEl.querySelectorAll(".pw-row").length : 0,
        listScrollH: listEl ? listEl.scrollHeight : 0,
        listClientH: listEl ? listEl.clientHeight : 0,
      };
    },
    step: (d) => { stepPastWeek(Number(d) || 0); return window.__ws641.getState(); },
    open: () => openPastWeekModal(),
    close: () => closePastWeekModal(),
  };
  // v639: 🎆 전 캐릭터 공격·스킬 이펙트/사운드 업그레이드 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws639 = {
    APP_VER, SFX639_DEF, SFX639_GAPS, SFX639_MASTER_GAIN, SFX639_VOICE_MAX, SFX639_VOICE_WIN,
    VFX639_CHAR_SPRITES, NOK_GLOW_SPECS,
    getState: () => {
      const _kinds = {};
      for (const p of pops) { const k = p.kind || (p.spearArc ? "spearArc" : (p.ring ? "ring" : "square")); _kinds[k] = (_kinds[k] || 0) + 1; }
      return {
        appVer: APP_VER, mode, charId: curChar().id,
        soundOn: !!soundOn, isIosAudio: false, // v643: iOS HTMLAudio SFX 풀 제거 (하위호환 필드)
        sfxPlayed: _sfx639Played, sfxDropped: _sfx639Dropped, sfxLog: _sfx639Log.slice(-40),
        sfxBusGain: _sfx639Bus ? _sfx639Bus.gain.value : null,
        glowCacheKeys: Object.keys(nokGlowCache), glowCacheCount: Object.keys(nokGlowCache).length,
        popKinds: _kinds, pops: pops.length,
        stopTimer, barrierTimer, mirrorTimer,
        ping: (typeof ping !== "undefined" ? ping : 0),
        player: { x: player.x, y: player.y },
        blackHoles: blackHoles.map(b => ({ x: b.x, y: b.y, r: b.r, nok: !!b.nok, scale: b.scale, life: b.life })),
        mobs: mobs.map(m => ({ id: m.id, x: m.x, y: m.y, isBoss: !!m.isBoss, featherStacks: m.featherStacks || 0, hp: m.hp })),
      };
    },
    // 검증용: 글로우 스프라이트를 즉시 베이크해 캐시하고 정보 반환
    warmGlowCache: () => {
      const out = {};
      Object.keys(NOK_GLOW_SPECS).forEach(k => {
        const s = getNokGlowSprite(k);
        out[k] = s ? { w: s.canvas.width, h: s.canvas.height, half: s.half, radius: s.radius } : null;
      });
      return out;
    },
    // 검증용: SFX 이름을 직접 재생 (쓰로틀·음소거 경로를 그대로 통과)
    playSfx: (name) => { _sfx639Play(name); return { played: _sfx639Played, dropped: _sfx639Dropped, log: _sfx639Log.slice(-6) }; },
    resetSfxThrottle: () => { for (const k of Object.keys(_sfx639Last)) _sfx639Last[k] = -1e9; _sfx639VoiceLog.length = 0; return true; },
    // 검증용: 캐릭터 기본 공격 SFX 라우터 직접 호출
    basicAttack: (cid) => { sfx.basicAttack(cid); return { played: _sfx639Played, dropped: _sfx639Dropped, log: _sfx639Log.slice(-4) }; },
    sigSfx: (which) => { if (which === "pal") sfx.sigPal(); else if (which === "kwon") sfx.sigKwon(); else if (which === "ae") sfx.sigAe(); else if (which === "lib") sfx.sigLib(); return { played: _sfx639Played, dropped: _sfx639Dropped, log: _sfx639Log.slice(-4) }; },
  };
  // v637: 🛡️ 애 전 스킨 8종 3포즈 공격 모션 순환 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws637 = {
    APP_VER, SKIN_POSE_KEYS,
    getState: () => {
      const _ch = curChar();
      const _sk = (typeof getActiveSkin === "function") ? getActiveSkin(_ch.id) : null;
      const _skinId = (_sk && _sk.id) || "default";
      const _idx = isNokChar() ? nokPoseIdx : charPoseIdx;
      const _keys = (_skinId !== "default") ? (SKIN_POSE_KEYS[_ch.id + "_" + _skinId] || null) : (CHAR_POSE_KEYS[_ch.id] || null);
      return {
        appVer: APP_VER, charId: _ch.id, skinId: _skinId, mode,
        nokPoseIdx, charPoseIdx, poseIdx: _idx,
        poseKeys: _keys, poseKey: _keys ? (_keys[_idx] || _keys[0]) : null,
        casting: player.castAnim > 0,
      };
    },
    setPoseIdxForTest: (v) => { charPoseIdx = ((Math.round(Number(v) || 0) % 3) + 3) % 3; return charPoseIdx; },
    skinPoseImgReady: () => {
      const out = {};
      Object.keys(SKIN_POSE_KEYS).forEach(k => {
        out[k] = SKIN_POSE_KEYS[k].map(key => { const im = imgs[key]; return { key, ok: !!(im && im.complete && im.naturalWidth > 0), w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0 }; });
      });
      return out;
    },
  };
  // v635: ⏱️ 권진아 전 스킨 8종 3포즈 공격 모션 순환 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws635 = {
    APP_VER, SKIN_POSE_KEYS,
    getState: () => {
      const _ch = curChar();
      const _sk = (typeof getActiveSkin === "function") ? getActiveSkin(_ch.id) : null;
      const _skinId = (_sk && _sk.id) || "default";
      const _idx = isNokChar() ? nokPoseIdx : charPoseIdx;
      const _keys = (_skinId !== "default") ? (SKIN_POSE_KEYS[_ch.id + "_" + _skinId] || null) : (CHAR_POSE_KEYS[_ch.id] || null);
      return {
        appVer: APP_VER, charId: _ch.id, skinId: _skinId, mode,
        nokPoseIdx, charPoseIdx, poseIdx: _idx,
        poseKeys: _keys, poseKey: _keys ? (_keys[_idx] || _keys[0]) : null,
        casting: player.castAnim > 0,
      };
    },
    setPoseIdxForTest: (v) => { charPoseIdx = ((Math.round(Number(v) || 0) % 3) + 3) % 3; return charPoseIdx; },
    skinPoseImgReady: () => {
      const out = {};
      Object.keys(SKIN_POSE_KEYS).forEach(k => {
        out[k] = SKIN_POSE_KEYS[k].map(key => { const im = imgs[key]; return { key, ok: !!(im && im.complete && im.naturalWidth > 0), w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0 }; });
      });
      return out;
    },
  };
  // v634: 🛡️ 꿀밍 전 스킨 8종 3포즈 공격 모션 순환 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws634 = {
    APP_VER, SKIN_POSE_KEYS,
    getState: () => {
      const _ch = curChar();
      const _sk = (typeof getActiveSkin === "function") ? getActiveSkin(_ch.id) : null;
      const _skinId = (_sk && _sk.id) || "default";
      const _idx = isNokChar() ? nokPoseIdx : charPoseIdx;
      const _keys = (_skinId !== "default") ? (SKIN_POSE_KEYS[_ch.id + "_" + _skinId] || null) : (CHAR_POSE_KEYS[_ch.id] || null);
      return {
        appVer: APP_VER, charId: _ch.id, skinId: _skinId, mode,
        nokPoseIdx, charPoseIdx, poseIdx: _idx,
        poseKeys: _keys, poseKey: _keys ? (_keys[_idx] || _keys[0]) : null,
        casting: player.castAnim > 0,
      };
    },
    setPoseIdxForTest: (v) => { charPoseIdx = ((Math.round(Number(v) || 0) % 3) + 3) % 3; return charPoseIdx; },
    skinPoseImgReady: () => {
      const out = {};
      Object.keys(SKIN_POSE_KEYS).forEach(k => {
        out[k] = SKIN_POSE_KEYS[k].map(key => { const im = imgs[key]; return { key, ok: !!(im && im.complete && im.naturalWidth > 0), w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0 }; });
      });
      return out;
    },
  };
  // v633: 🪶 녹 스킨별(청옥 한복 · 에메랄드 수영복) 3포즈 부채춤 순환 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws633 = {
    APP_VER, SKIN_POSE_KEYS,
    getState: () => {
      const _ch = curChar();
      const _sk = (typeof getActiveSkin === "function") ? getActiveSkin(_ch.id) : null;
      const _skinId = (_sk && _sk.id) || "default";
      const _idx = isNokChar() ? nokPoseIdx : charPoseIdx;
      const _keys = (_skinId !== "default") ? (SKIN_POSE_KEYS[_ch.id + "_" + _skinId] || null) : (CHAR_POSE_KEYS[_ch.id] || null);
      return {
        appVer: APP_VER, charId: _ch.id, skinId: _skinId, mode,
        nokPoseIdx, charPoseIdx, poseIdx: _idx,
        poseKeys: _keys, poseKey: _keys ? (_keys[_idx] || _keys[0]) : null,
        casting: player.castAnim > 0,
      };
    },
    setPoseIdxForTest: (v) => { nokPoseIdx = ((Math.round(Number(v) || 0) % 3) + 3) % 3; return nokPoseIdx; },
    skinPoseImgReady: () => {
      const out = {};
      Object.keys(SKIN_POSE_KEYS).forEach(k => {
        out[k] = SKIN_POSE_KEYS[k].map(key => { const im = imgs[key]; return { key, ok: !!(im && im.complete && im.naturalWidth > 0), w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0 }; });
      });
      return out;
    },
  };
  // v632: ⚔️ 기본 캐릭터 4인 3포즈 공격 모션 순환 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws632 = {
    APP_VER, CHAR_POSE_KEYS, CHAR_POSE_REF_H, NOK_POSE_KEYS,
    getState: () => {
      const _ch = curChar();
      const _keys = CHAR_POSE_KEYS[_ch.id] || null;
      const _idx = isNokChar() ? nokPoseIdx : charPoseIdx;
      return {
        appVer: APP_VER, charId: _ch.id, mode,
        charPoseIdx, nokPoseIdx, poseIdx: _idx,
        poseKey: _keys ? (_keys[_idx] || _keys[0]) : null,
        casting: player.castAnim > 0,
      };
    },
    setPoseIdxForTest: (v) => { charPoseIdx = ((Math.round(Number(v) || 0) % 3) + 3) % 3; return charPoseIdx; },
    poseImgReady: () => {
      const out = {};
      Object.keys(CHAR_POSE_KEYS).forEach(cid => {
        out[cid] = CHAR_POSE_KEYS[cid].map(k => { const im = imgs[k]; return { key: k, ok: !!(im && im.complete && im.naturalWidth > 0), w: im ? im.naturalWidth : 0, h: im ? im.naturalHeight : 0 }; });
      });
      return out;
    },
    castOneTurnForTest: (excludeId) => castOneTurn(excludeId === undefined ? null : excludeId),
  };
  // v627: ⚡ 녹 깃털 렌더 최적화 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws627 = {
    APP_VER, NOK_FEATHER_CAP, NOK_POPS_CAP, NOK_STORM_FX_CAP, NOK_RECALL_FX_CAP,
    NOK_GLOW_SPECS, nokGlowCache, getNokGlowSprite, drawNokGlowSprite, drawNokPlumeHalo, pushNokFeather, capNokPops,
    castNokAttack, castNokStorm, castNokRecall, castNokPlume, nokTriggerChain, nokEvapBurst, nokPlumeStrikeFx, nokFeatherHit,
    drawNokFeatherShape, drawNokPlumeShape, drawNokStackMarkers,
    getState: () => ({
      appVer: APP_VER,
      feathers: nokFeathers.length,
      featherPlume: nokFeathers.filter(f => f.plume).length,
      featherChain: nokFeathers.filter(f => f.chain).length,
      stormFx: nokStormFx.length, recallFx: nokRecallFx.length, pops: pops.length,
      glowKeys: Object.keys(nokGlowCache),
    }),
    clearFxForTest: () => { nokFeathers.length = 0; nokStormFx.length = 0; nokRecallFx.length = 0; pops.length = 0; return 0; },
    pushPopsForTest: (n) => { for (let i = 0; i < (n | 0); i++) pops.push({ x: 0, y: 0, vx: 0, vy: 0, size: 2, color: "#ffffff", life: 0.2, maxLife: 0.2, tag: i }); return pops.length; },
    popsRef: () => pops, feathersRef: () => nokFeathers, stormFxRef: () => nokStormFx, recallFxRef: () => nokRecallFx,
  };
  // v589: 🪶 녹 '깃털 부채' 3발 고정 · 시속 +10%/단 복구 · 보스딜 레벨 비율 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws589 = {
    APP_VER, NOK_MIN_SHOTS, NOK_MAX_TARGETS, NOK_BOSS_DMG, NOK_PLUME_BOSS_MUL,
    nokFanLv, nokFanShots, nokFeatherDmgBoss, turnTierSpdBonus, castInterval, turnChance,
    castNokAttack, nokFeatherHit, castNokStorm,
    getState: () => ({
      appVer: APP_VER, charId: curChar().id, mode, lang: LANG, kids: isKidsModeActive(),
      upgTurnUndead: upgLv.turn_undead || 0, lv: nokFanLv(), shotMin: NOK_MIN_SHOTS, shotMax: NOK_MAX_TARGETS,
      turnSpdBonus: turnTierSpdBonus(), castInterval: castInterval(), castSpdPct: Math.round((0.50 / castInterval()) * 100),
      bossPerFeather: nokFeatherDmgBoss(), plumeBossPerFeather: Math.round(NOK_BOSS_DMG * NOK_PLUME_BOSS_MUL * nokFanLv() * blessDmgMul() * 100) / 100,
      feathers: nokFeathers.map(f => ({ id: f.id, targetId: f.targetId, sy: f.sy, dur: f.dur, plume: !!f.plume, chain: !!f.chain })),
      mobs: mobs.map(m => ({ id: m.id, hp: m.hp, maxHp: m.maxHp, isBoss: !!m.isBoss, featherStacks: m.featherStacks || 0 })),
      texts: texts.map(t => t.txt), kills,
    }),
    setUpgForTest: (id, lv) => { upgLv[id] = Math.max(0, Number(lv) || 0); syncHUD(); return upgLv[id]; },
    selectCharForTest: (cid) => { if (cid === "nok" && !isNokSelectable()) return false; selectedCharId = cid; try { renderCharGrid(); } catch (e) {} return selectedCharId; },
    setMobsForTest: (list) => { mobs.length = 0; (list || []).forEach(o => mobs.push(Object.assign({ id: nextId++, x: 0, y: 0, speed: 0, radius: 17, hp: 1, maxHp: 1, exp: 1, hitFlash: 0, bobOff: 0, kind: "zombie", species: "zombie", isBoss: false }, o))); return mobs.map(m => m.id); },
    setPlayerForTest: (x, y, facing) => { player.x = Number(x) || 0; player.y = Number(y) || 0; if (facing) player.facing = facing; return { x: player.x, y: player.y, facing: player.facing }; },
    setCdForTest: (o) => { o = o || {}; if ("plume" in o) nokPlumeTimer = Number(o.plume) || 0; syncHUD(); return { nokPlumeTimer }; },
    clearFeathersForTest: () => { nokFeathers.length = 0; return 0; },
    clearTextsForTest: () => { texts.length = 0; return 0; },
    clearMobsForTest: () => { mobs.length = 0; return 0; },
    openSpecForTest: () => { try { renderInGameSpecModal(); } catch (e) { return String(e); } return "ok"; },
    specRows: () => Array.from(document.querySelectorAll("#specGrid .spec-row")).map(el => el.textContent).slice(0, 80),
  };
  // v580: 🏷️ 거래소 '+ 내 매물 등록' 카테고리 탭 6종 · 스킨 표기 캐릭터명 통일 검증 훅 (게임플레이 영향 없음)
  window.__ws580 = {
    MARKET_SELL_CATS, marketSellCatOptions, marketSellDefaultCat, renderMarketSellPanel,
    charTagFromCid, charTagFromSkinKey, skinCharTag, tickerKindLabel, tickerMarketText,
    getSellCat: () => marketSellCat,
    setSellCatForTest: (c) => { marketSellCat = String(c == null ? "" : c); return marketSellCat; },
    getState: () => {
      const sel = document.getElementById("marketSellSelect");
      const btn = document.getElementById("marketSellSubmitBtn");
      const tabsEl = document.getElementById("marketSellTabs");
      return {
        appVer: APP_VER,
        sellCat: marketSellCat,
        tabs: tabsEl ? Array.from(tabsEl.querySelectorAll("[data-msellcat]")).map(b => ({ cat: b.getAttribute("data-msellcat"), text: b.textContent, active: b.classList.contains("active"), empty: b.classList.contains("empty") })) : [],
        sellOptions: sel ? Array.from(sel.options || []).map(o => ({ value: o.value, text: o.textContent })) : [],
        selectDisabled: !!(sel && sel.disabled),
        selectValue: sel ? sel.value : "",
        submitDisabled: !!(btn && btn.disabled),
        feeHint: (document.getElementById("marketListFeeHint") || {}).textContent || "",
        listHtml: (document.getElementById("marketList") || {}).innerHTML || "",
        toast: (document.getElementById("toast") || {}).textContent || "",
      };
    },
  };
  // v644: ⚖️ 중간보스 보상 시전 속도 조정 · 👑 시조의 고양이/물고기 자유 이동·크기 확대 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws644 = {
    APP_VER, CAT_ANCESTOR_W, CAT_ANCESTOR_SPEED_MIN, CAT_ANCESTOR_SPEED_VAR, AQ_ANCESTOR_W, AQ_ANCESTOR_SPEED,
    getState: () => {
      const cw = _catRoomWalkers.find(w => w && w.ancestor) || null;
      const af = _aqSwimmers.find(f => f && f.ancestor) || null;
      const aqEl = document.getElementById("aqAncestor");
      return {
        appVer: APP_VER,
        bossSpdBonus,
        catRoom: {
          open: !!_catRoomOpen, walkers: _catRoomWalkers.length, cats: _catRoomWalkers.length - (cw ? 1 : 0),
          ancestor: cw ? {
            x: cw.x, y: cw.y, tx: cw.tx, ty: cw.ty, dir: cw.dir, speed: cw.speed,
            halfW: cw.halfW, boxH: cw.boxH, xMin: cw.xMin, xMax: cw.xMax, yMin: cw.yMin, yMax: cw.yMax,
            left: cw.el.style.left, top: cw.el.style.top, transform: cw.img ? cw.img.style.transform : "",
            hasCrown: !!(cw.el.querySelector && cw.el.querySelector(".cs-ancestor-crown")),
            hasHalo: !!(cw.el.querySelector && cw.el.querySelector(".cs-ancestor-halo")),
          } : null,
        },
        aq: {
          open: !!_aqOpen, swimmers: _aqSwimmers.length, fish: _aqSwimmers.length - (af ? 1 : 0),
          ancestor: af ? {
            x: af.x, y: af.y, dir: af.dir, speed: af.speed,
            width: (aqEl && aqEl.style) ? aqEl.style.width : "", shown: !!(aqEl && aqEl.style && aqEl.style.display !== "none"),
            halfW: af.halfW, boxH: af.boxH, xMin: af.xMin, xMax: af.xMax, minY: af.minY, maxY: af.maxY,
            transform: af.el.style.transform,
            hasCrown: !!(af.el.querySelector && af.el.querySelector(".aq-ancestor-crown")),
          } : null,
        },
      };
    },
    catWalkers: () => _catRoomWalkers.map(w => ({ id: w.id, ancestor: !!w.ancestor, x: w.x, y: w.y, tx: w.tx, ty: w.ty, dir: w.dir, speed: w.speed, halfW: (w.halfW != null) ? w.halfW : 6.75, boxH: (w.boxH != null) ? w.boxH : 24 })),
    aqSwimmers: () => _aqSwimmers.map(f => ({ id: f.id, ancestor: !!f.ancestor, x: f.x, y: f.y, dir: f.dir, speed: f.speed })),
  };
  // v645: ⚡ 번개의 가호 — 강화당 시전 속도 +2% (랭크 제외) 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws645 = {
    APP_VER, BLESS_DEFS, BLESS_COSTS,
    getState: () => ({
      appVer: APP_VER,
      lang: LANG,
      blessLLv: blessLLv(), blessLFail: blessLFail(),
      metaBlessLLv: meta.blessLLv, metaBlessLFail: meta.blessLFail,
      blessKeys: Object.keys(BLESS_DEFS),
      blessDef: (() => { const d = BLESS_DEFS.lightning; return d ? { name: d.name, nameEn: d.nameEn, img: d.img, col: d.col, border: d.border, lvKey: d.lvKey, failKey: d.failKey, eff0: d.eff(0), eff5: d.eff(5), eff10: d.eff(10), effEn10: d.effEn(10) } : null; })(),
      castInterval: castInterval(),
      castSpdPct: Math.round((0.50 / castInterval()) * 100),
    }),
    setLevel: (lv, fail) => { meta.blessLLv = Math.max(0, Math.min(10, Math.floor(Number(lv) || 0))); meta.blessLFail = Math.max(0, Math.floor(Number(fail) || 0)); saveMetaLocal(); return { lv: meta.blessLLv, fail: meta.blessLFail }; },
  };

