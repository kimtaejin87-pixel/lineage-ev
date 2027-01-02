/*! ws-game.js — v461 · wizard-survivor.html 에서 원본 순서 그대로 분리한 클래식 스크립트 (전역 스코프 공유 · 동작 무변경)
 *    소스 구간: wizard-survivor.html v460 원본 11298–15013행
 *    내용: 게임 엔진: 부적 모달·스킬 선택/업그레이드·시작/리셋·층/스테이지·전투 update()/draw()/loop()·날씨/안개 연출·자녀 모드 츄르 이펙트/만족도 게이지·속도 버튼·팹 멀티터치 버튼·키보드/조이스틱 입력
 */
  function renderTalismanModal(resultText = "", resultColor = "#f6d365") {
    document.getElementById("taliModalFrag").textContent = talismanFrags;
    const msgEl = document.getElementById("taliResultMsg");
    msgEl.textContent = resultText;
    msgEl.style.color = resultColor;
    const grid = document.getElementById("taliGrid");
    grid.innerHTML = TALISMANS.map(t => {
      const cur = tLv(t.id);
      const isMax = cur >= 20;
      const cost = tCost(cur);
      const ratePct = Math.round(tSuccessRate(cur) * 100);
      const bonusPct = tFail(t.id);
      const rateTxt = isMax ? "-" : bonusPct > 0 ? `${ratePct}% <span style="color:#fde047;">(+${bonusPct}%)</span>` : `${ratePct}%`;
      return `<div class="tali-card">
        <div class="tali-name">${t.name}</div>
        <div class="tali-stage">${cur}단 / 20단</div>
        <div class="tali-sub">${t.sub}</div>
        <div style="font-size:12px;font-weight:900;color:#7dd3fc;">성공률 ${rateTxt}</div>
        <button class="tali-btn" type="button" data-tid="${t.id}" ${isMax || talismanFrags < cost ? "disabled" : ""}>
          ${isMax ? "MAX" : `강화 (조각 ${cost})`}
        </button>
      </div>`;
    }).join("");
    grid.querySelectorAll(".tali-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.tid;
        const meta = TALISMANS.find(x => x.id === id);
        const cur = tLv(id);
        const cost = tCost(cur);
        if (cur >= 20 || talismanFrags < cost) return;
        talismanFrags -= cost;
        const ok = Math.random() < tFinalRate(id, cur);
        if (ok) {
          taliLv[id] = cur + 1;
          taliFail[id] = 0;
          sfx.taliOk();
          syncHUD();
          renderTalismanModal(`성공! ${meta.name} ${taliLv[id]}단 달성`, "#4ade80");
          const cardNow = document.querySelector(`#taliGrid .tali-btn[data-tid="${id}"]`)?.closest(".tali-card") || document.querySelector("#taliScreen .res-card");
          triggerJuice(taliLv[id] >= 20 ? "bigwin" : "success", cardNow);
        } else {
          taliFail[id] = tFail(id) + 1;
          sfx.taliFail();
          syncHUD();
          renderTalismanModal(`실패... 보정 +${taliFail[id]}% 누적 (${meta.name} ${cur}단)`, "#ff6b6b");
          const cardNow = document.querySelector(`#taliGrid .tali-btn[data-tid="${id}"]`)?.closest(".tali-card") || document.querySelector("#taliScreen .res-card");
          triggerJuice("fail", cardNow);
        }
      });
    });
  }
  function renderInGameSpecModal() { // v552: 전역 중복 이름 정리 — 인게임 스펙창 전용 (이전 renderSpecModal · ws-core.js 로비 관전 스펙창과 이름 충돌 방지)
    const ch = curChar();
    const tuTier = curTuTier();
    const pct = v => `${Math.round(v * 100)}%`;
    const castSpdPct = Math.round((0.50 / castInterval()) * 100);
    const moveSpdPct = Math.round((moveSpeed() / 132) * 100);
    const _spKids = isKidsModeActive();
    const rows = [
      ["캐릭터", `${ch.name} (${ch.perk})`],
      ["체력", `${_spKids ? (Number.isInteger(hp) ? hp : hp.toFixed(1)) : hp} / ${maxHp}`], // v412: 자녀 모드 연속 체력은 소수 첫째 자리까지 깔끔하게 (일반·랭크 표시 그대로)
      isNokChar() ? ["평타", T("부채 깃털 · 3발 고정", "Fan feathers · 3 shots")] : [_spKids ? "츄르투척" : isPaladinChar() ? "홀리 스피어" : "턴 언데드", `[${tuTier.name}]`], // v583: 🪶 녹 스펙 표기 · v589: 3발 고정
      isNokChar() ? ["깃털 증발", `5스택 · 보스 ${nokFeatherDmgBoss()}/발`] : [_spKids ? "츄르 성공률" : "즉사 성공률", `${pct(turnChance())}`], // v588: 보스딜 레벨 반영 현재값 표시
      ...(isNokChar() ? [["즉사율(=명중률)", `${pct(turnChance())}`]] : []), // v585: 🪶 녹 — 깃털 적중 판정에 쓰는 즉사율(=명중률) 스탯 표시
      ["시전 속도", `${castSpdPct}% (초당 ${(1 / castInterval()).toFixed(2)}회)`],
      ["이동 속도", `${moveSpdPct}%`],
      ["회피 확률", `${pct(evadeChance())}`],
      ["피해 무효", `${pct(blockChance())}`],
      [_spKids ? "줄줄이 츄르 확률" : "체인 즉사 확률", `${pct(chainChance())}`],
      [_spKids ? "생존 / 배부른 고양이" : "생존 / 처치", _spKids ? `${fmtTime(elapsed)} / ${kills}마리` : `${fmtTime(elapsed)} / ${kills}킬`],
      _spKids ? ["재화", `스킬북 ${pendingSkillBooks}`] : ["재화", `조각 ${talismanFrags} · 스킬북 ${pendingSkillBooks}`],
    ];
    for (const u of UPGRADES) {
      if (u.id === "turn_undead") continue;
      rows.push([upgName(u), gLv(u.id) > 0 ? `Lv.${gLv(u.id)} / ${gMaxLv(u)}` : "미습득"]);
    }
    if (!_spKids) for (const t of TALISMANS) {
      rows.push([`탈리스만 · ${t.name}`, `${tLv(t.id)}단 / 20단`]);
    }
    document.getElementById("specGrid").innerHTML = rows.map(([k, v]) =>
      `<div class="spec-row"><span>${k}</span><span>${v}</span></div>`
    ).join("");
  }
  function bindMultiTouchBtn(id, fn) {
    const el = document.getElementById(id);
    if (!el) return;
    let lastFire = 0;
    const fire = e => {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      const now = performance.now();
      if (now - lastFire < 180) return;
      lastFire = now;
      fn();
    };
    el.addEventListener("pointerdown", fire, { passive: false });
    el.addEventListener("touchstart", fire, { passive: false });
    el.addEventListener("click", e => {
      const now = performance.now();
      if (now - lastFire < 350) { e.preventDefault(); return; }
      lastFire = now;
      fn();
    });
  }
  // =====================================================================
  // === v583: 🪶 신캐 '녹(nok)' 전용 전투 — 부채 깃털 3타겟 · 5스택 증발 · '깃털 스텝' 회피 대쉬 ===
  //   ★ 아래 함수들은 isNokChar() 일 때만 호출된다 — 기존 4캐릭(lib/kwon/ae/paladin) 전투·즉사·이펙트 100% 무변경
  // =====================================================================
  // === v627: ⚡ 녹 깃털 렌더 최적화 — shadowBlur·매 프레임 그라데이션 제거 + 파티클 상한 ===
  //   · 렌더/파티클 상한만 제한 — 데미지·스택·회복량 판정 로직은 일절 변경 없음
  // =====================================================================
  const NOK_FEATHER_CAP = 120;   // v627: 깃털 발사체 최대 개수 (초과 시 오래된 일반/연쇄부터 정리 · plume 우선 유지)
  const NOK_POPS_CAP = 220;      // v627: 파편/링 팝 최대 개수 (초과 시 가장 오래된 앞부분 정리)
  const NOK_STORM_FX_CAP = 90;   // v627: 깃털 폭풍 낙하 깃털 최대 개수
  const NOK_RECALL_FX_CAP = 120; // v627: 깃털 거두기 회수 깃털 최대 개수
  // v627: 깃털 발사체 상한 — 120개 초과 시 가장 오래된 일반/연쇄 깃털부터 제거 (plume 은 마지막까지 유지 · 전체가 plume 이면 가장 오래된 plume 제거)
  function pushNokFeather(f) {
    nokFeathers.push(f);
    while (nokFeathers.length > NOK_FEATHER_CAP) {
      let idx = -1;
      for (let i = 0; i < nokFeathers.length; i++) {
        if (!nokFeathers[i].plume) { idx = i; break; }
      }
      if (idx < 0) idx = 0;
      nokFeathers.splice(idx, 1);
    }
    return nokFeathers.length;
  }
  // v627: 파편/링 팝 상한 — 220개 초과 시 가장 오래된 앞부분부터 정리 (렌더 전용 · 판정 로직 무변경)
  function capNokPops() {
    if (pops.length > NOK_POPS_CAP) pops.splice(0, pops.length - NOK_POPS_CAP);
    return pops.length;
  }
  // v588: 🪶 턴 언데드 보스딜(등급 lv = 1~8배)과 동일한 레벨 비율 반영 — 0.3 × Lv × 파괴의 가호 (Lv.1 0.3 → Lv.8 2.4)
  function nokFeatherDmgBoss() { return Math.round(NOK_BOSS_DMG * nokFanLv() * blessDmgMul() * 100) / 100; }

  // v588: 부채 깃털 평타: 사거리 350px 내에서 3 ~ (2+Lv)발 균등 랜덤 발사 (Lv.8 최대 10발) · 가장 가까운 적부터 조준, 적이 발사 수보다 적으면 가까운 적에게 여러 발
  function castNokAttack() {
    if (!mobs.length) return false;
    const cands = [];
    for (const m of mobs) {
      if (m.isGoblin && m.despawnT <= 0) continue;
      const d = Math.hypot(m.x - player.x, m.y - player.y);
      if (d <= NOK_BASE_RANGE) cands.push({ m, d }); // 350px
    }
    if (!cands.length) return false;
    cands.sort((a, b) => a.d - b.d);
    const shotCount = Math.min(NOK_MAX_TARGETS, nokFanShots()); // v589: 🪶 3발 고정 (Lv.1~8)
    const pool = cands.slice(0, shotCount).map(c => c.m); // 가까운 적부터 최대 shotCount마리 (중복 없음)
    const targets = [];
    for (let i = 0; i < shotCount; i++) targets.push(pool[i % pool.length]); // 적이 발사 수보다 적으면 가까운 적에게 여러 발 (무한루프 없음)
    player.facing = targets[0].x >= player.x ? 1 : -1;
    player.castAnim = 0.22;
    nokPoseIdx = (nokPoseIdx + 1) % 3; // v585: 🪶 부채춤 3포즈 순환 — cast1(0) → cast2(1) → cast3(2) → cast1 … (초기 2 = idle, 첫 발사에 cast1)
    sfx.basicAttack("nok"); // v639: 🎆 녹 기본 공격 — 가벼운 바람+부채 스윽 (기존 whip 대체)
    const sx0 = player.x + (player.facing || 1) * 10;
    const sy0 = player.y - 22;
    targets.forEach((m, i) => {
      const _plume = nokPlumeTimer > 0; // v586: 🪶 시조의 깃 — 10초간 평타가 초대형 황금·백색 깃털로 변신
      const rep = Math.floor(i / pool.length); // v588: 같은 적에게 여러 발일 때만(적이 발사 수보다 적을 때) 약간씩 늦게 도착
      const d = Math.max(24, Math.hypot(m.x - sx0, (m.y - 16) - sy0));
      const dur = Math.max(0.14, Math.min(0.62, (d / (_plume ? NOK_FEATHER_SPEED * 1.25 : NOK_FEATHER_SPEED)) * (1 + rep * 0.07)));
      const syI = sy0 + ((i % 3) - 1) * 2;
      pushNokFeather({ // v627: 상한 120개 (plume 우선 유지)
        id: nextId++,
        targetId: m.id,
        tx: m.x, ty: m.y - 16,
        sx: sx0, sy: syI,
        t: 0, dur,
        curve: [1, -1, 0.75][i % 3],   // 살짝 휘어지는 곡선 궤적 (좌우 교차)
        bend: _plume ? 12 : 22 + (i % 2) * 8,
        plume: _plume,
        x: sx0, y: syI, px: sx0, py: sy0, ang: 0,
        trail: [],
      });
    });
    // 부채 펼침 스파클 (시안-화이트 + 골드)
    for (let i = 0; i < 4; i++) {
      pops.push({ kind: "feather", x: sx0, y: sy0, vx: (player.facing || 1) * (55 + i * 16) + (Math.random() - 0.5) * 36, vy: -26 - Math.random() * 36, size: 3.2, rot: Math.random() * 6.28, rotV: (Math.random() - 0.5) * 6, color: i % 2 ? "#fde68a" : "#a5f3fc", life: 0.3 + Math.random() * 0.1, maxLife: 0.42 });
    }
    return true;
  }

  // 깃털 비행 업데이트 — 목표로 살짝 휘는 2차 베지어 곡선 추적 · 도착 시 적중
  function updateNokFeathers(dt) {
    for (let i = nokFeathers.length - 1; i >= 0; i--) {
      const f = nokFeathers[i];
      const tm = mobs.find(m => m.id === f.targetId);
      if (tm) { f.tx = tm.x; f.ty = tm.y - 16; }
      f.t += dt;
      const u = Math.min(1, f.t / f.dur);
      const dx = f.tx - f.sx, dy = f.ty - f.sy;
      const len = Math.hypot(dx, dy) || 1;
      const cx = (f.sx + f.tx) / 2 + (-dy / len) * f.bend * f.curve;
      const cy = (f.sy + f.ty) / 2 + (dx / len) * f.bend * f.curve;
      const a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
      const nx = a * f.sx + b * cx + c * f.tx;
      const ny = a * f.sy + b * cy + c * f.ty;
      f.ang = Math.atan2(ny - f.y, nx - f.x);
      f.px = f.x; f.py = f.y; f.x = nx; f.y = ny;
      f.trail.push({ x: nx, y: ny });
      if (f.trail.length > (f.plume ? 11 : (f.chain ? 5 : 7))) f.trail.shift();
      if (u >= 1) {
        nokFeathers.splice(i, 1);
        // v586: 🪶 평타 깃털은 적중 시 '흩날리는 깃털'(chain_turn) 확률 연쇄 발동 · 연쇄 깃털은 재연쇄 없음 · 시조의 깃(plume)은 5스택/보스 1.5딜
        if (tm) nokFeatherHit(tm, f.chain ? { chain: true } : f.plume ? { plume: true, allowChain: true } : { allowChain: true });
        else pops.push({ ring: true, x: f.tx, y: f.ty, r: 2, maxR: f.plume ? 22 : 12, life: 0.16, maxLife: 0.16, color: f.plume ? "#fde68a" : "#a5f3fc" });
      }
    }
  }

  // v585: 🪶 깃털 빗나감 — 즉사율(=명중률) 판정 실패. 스택·데미지 없음 + 회색 '빗나감'(KO) / 'MISS'(EN) 짧은 팝업 + 작은 회색 연기·반짝임
  function nokFeatherMiss(m) {
    if (!m) return;
    texts.push({ x: m.x + (Math.random() - 0.5) * 12, y: m.y - (m.isBoss ? 46 : 34), txt: T("빗나감", "MISS"), color: "#94a3b8", life: 0.5, maxLife: 0.5, size: 13 });
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 16 + Math.random() * 20;
      pops.push({ x: m.x + (Math.random() - 0.5) * 12, y: m.y - 18 + (Math.random() - 0.5) * 12, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7 - 14, size: 2.2 + Math.random() * 1.6, color: i % 2 ? "#94a3b8" : "#cbd5e1", life: 0.26 + Math.random() * 0.1, maxLife: 0.36 });
    }
    pops.push({ ring: true, x: m.x, y: m.y - 18, r: 2, maxR: 13, life: 0.18, maxLife: 0.18, color: "#94a3b8" });
  }

  // 깃털 적중: 일반·하드 몹 = 스택 +1 (5스택 증발: 스택 0 + HP -1) · 보스 = 스택 없이 0.3 고정 데미지
  // v585: 🪶 즉사율(=명중률) 스탯 연동 — 기존 공용 turnChance() 를 그대로 재사용 (인챈트 어큐러시·장비 명중·버프·가호 전부 포함 · 보스도 동일 판정)
  // v586: opts.guaranteed(깃털 폭풍 = 100% 적중 · 명중 판정 없음) · opts.plume(시조의 깃 = 5스택/보스 1.5딜) · opts.allowChain(평타 적중 시 흩날리는 깃털 연쇄)
  // v597: opts.stacks(깃털 폭풍 일반/하드 몹 = 적마다 랜덤 스택 · 미지정 시 +1 · 보스 분기는 stacks 무관 1회 고정 타격) · v614: 랜덤 1~3 → 1~5
  function nokFeatherHit(m, opts) {
    if (!m) return;
    const o = opts || {};
    if (!o.guaranteed && !(Math.random() < turnChance())) { nokFeatherMiss(m); return; }
    const _plume = !!o.plume;
    if (m.isBoss) {
      const _plv = nokFanLv(); // v588: 🪶 턴 언데드 보스딜 레벨 비율(×Lv) 반영
      const dmg = _plume ? Math.round(NOK_BOSS_DMG * NOK_PLUME_BOSS_MUL * _plv * blessDmgMul() * 100) / 100 : nokFeatherDmgBoss(); // 시조의 깃: 0.3 × 5 × Lv (× 파괴의 가호)
      m.hp -= dmg;
      m.hitFlash = Math.max(m.hitFlash || 0, _plume ? 0.2 : 0.12);
      texts.push({ x: m.x + (Math.random() - 0.5) * 18, y: m.y - (m.isFinal ? 58 : 42), txt: `-${dmg}`, color: _plume ? "#fde68a" : "#a5f3fc", life: _plume ? 0.7 : 0.55, maxLife: _plume ? 0.7 : 0.55, size: _plume ? 19 : 14 });
      pops.push({ ring: true, x: m.x + (Math.random() - 0.5) * 22, y: m.y - 24 - Math.random() * 14, r: 2, maxR: _plume ? 54 : 16, life: _plume ? 0.3 : 0.2, maxLife: _plume ? 0.3 : 0.2, color: _plume ? "#fde68a" : "#a5f3fc" });
      // v639: 🪶 보스 깃털 적중에도 가벼운 민트-골드 십자 반짝임
      pops.push({ kind: "crossSpark", x: m.x + (Math.random() - 0.5) * 14, y: m.y - 24, size: _plume ? 18 : 10, color: _plume ? "#fde68a" : "#a7f3d0", glow: "mintGold28", rot: Math.PI / 4, spin: 2.6, life: 0.22, maxLife: 0.22 });
      if (_plume) nokPlumeStrikeFx(m); // 큰 황금-백색 플래시
      if (m.hp <= 0) { nokDefeatMob(m); return; }
      if (o.allowChain && Math.random() < chainChance()) nokTriggerChain(m.x, m.y, m.id);
      return;
    }
    const _addStacks = _plume ? NOK_PLUME_STACKS : (o.stacks != null ? Math.max(1, Math.floor(o.stacks)) : 1); // v597: 🪶 깃털 폭풍 = 랜덤 스택 · v614: 1~5스택
    m.featherStacks = (m.featherStacks || 0) + _addStacks;
    m.hitFlash = Math.max(m.hitFlash || 0, _plume ? 0.16 : 0.08);
    const _afterEvapChain = o.allowChain && Math.random() < chainChance(); // 적중 시 확률 판정(처치·생존 무관 — 엿날 턴언데드 체인과 동일하게 적중 자체에 발동)
    if (m.featherStacks >= NOK_FEATHER_STACK_MAX) {
      m.featherStacks = 0; // 즉시 스택 0 리셋
      nokEvapBurst(m, _plume);     // 찰나의 시안-화이트 플래시 + 깃털 흩날림 + '샤각!' 사운드 (시조의 깃은 황금-백색 대형 연출)
      if (m.hp > 1) {
        m.hp -= 1; // 하드 HP>1 몹(·방패·고블린 등)은 HP 1 감소
        texts.push({ x: m.x, y: m.y - 34, txt: "HP -1", color: _plume ? "#fde68a" : "#a5f3fc", life: 0.55, maxLife: 0.55, size: 12 });
      } else {
        m.hp = 0;
        nokDefeatMob(m); // 일반 몹 즉사 증발
      }
    } else {
      pops.push({ ring: true, x: m.x + (Math.random() - 0.5) * 14, y: m.y - 20 - m.featherStacks * 3, r: 1.5, maxR: 9 + m.featherStacks * 2, life: 0.16, maxLife: 0.16, color: "#e0f2fe" });
      // v639: 🪶 기본 깃털 적중 임팩트 — 가벼운 민트-골드 십자 반짝임 (스택이 쌓일수록 살짝 커짐)
      pops.push({ kind: "crossSpark", x: m.x + (Math.random() - 0.5) * 10, y: m.y - 18 - m.featherStacks * 3, size: 8 + m.featherStacks * 1.6, color: (m.featherStacks >= 4 || (m.featherStacks & 1) === 0) ? "#fde68a" : "#a7f3d0", glow: "mintGold28", rot: Math.PI / 4, spin: 2.6, life: 0.2, maxLife: 0.2 });
    }
    if (_afterEvapChain) nokTriggerChain(m.x, m.y, m.id);
  }

  // v586: 🪶 시조의 깃 적중 — 큰 황금-백색 플래시 (화면 셈광 + 사방 황금·백색 링·깃털 파편)
  function nokPlumeStrikeFx(m) {
    if (!m) return;
    nokPlumeHitFlash = 0.22;
    const cx = m.x, cy = m.y - 18;
    pops.push({ ring: true, x: cx, y: cy, r: 8, maxR: 68, life: 0.26, maxLife: 0.26, color: "#fde68a" });
    pops.push({ ring: true, x: cx, y: cy, r: 4, maxR: 44, life: 0.2, maxLife: 0.2, color: "#fffbeb" });
    for (let i = 0; i < 7; i++) {
      const ang = (Math.PI * 2 * i) / 7 + Math.random() * 0.5;
      const sp = 90 + Math.random() * 100;
      pops.push({ kind: "feather", x: cx + (Math.random() - 0.5) * 12, y: cy + (Math.random() - 0.5) * 14, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp * 0.8 - 18, size: 5.4 + Math.random() * 2.2, rot: Math.random() * 6.28, rotV: (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 3), color: i % 3 === 0 ? "#fffbeb" : "#fde68a", life: 0.5 + Math.random() * 0.2, maxLife: 0.7 });
    }
    sfxNokEvap();
  }

  // v586: 🪶 흩날리는 깃털 (chain_turn) — 녹 평타 깃털 적중 시 확률로 주변 적에게 시안 미니 연쇄 깃털 발사 (3~33명)
  //   확률은 기존 공용 chainChance() 그대로 재사용 (30→70% + tu_chain + 대마법사의 반향 + 책 + 심판의 가호)
  function nokTriggerChain(ox, oy, excludeId) {
    if (gLv("chain_turn") <= 0) return 0;
    const clv = Math.max(1, Math.min(50, gLv("chain_turn")));
    const minChain = NOK_CHAIN_MIN; // Lv.1 3명
    const maxChain = NOK_CHAIN_MIN + Math.round(((clv - 1) / 49) * (NOK_CHAIN_MAX - NOK_CHAIN_MIN)); // Lv.50 33명
    const chainCnt = minChain + Math.floor(Math.random() * (maxChain - minChain + 1));
    const cands = mobs
      .filter(m => m.id !== excludeId && !m.isGoblin)
      .map(m => ({ m, d: Math.hypot(m.x - ox, m.y - oy) }))
      .filter(x => x.d < NOK_CHAIN_RANGE)
      .sort((a, b) => a.d - b.d)
      .slice(0, chainCnt);
    if (!cands.length) return 0;
    texts.push({ x: ox, y: oy - 38, txt: `깃털 연쇄 x${cands.length}!`, color: "#a5f3fc", life: 0.55, maxLife: 0.55, size: 13 });
    for (const { m } of cands) {
      const sx = ox, sy = oy - 16;
      const d = Math.max(18, Math.hypot(m.x - sx, (m.y - 16) - sy));
      const dur = Math.max(0.07, Math.min(0.30, d / 900));
      pushNokFeather({ // v627: 상한 120개 (연쇄 폭주 방어 · plume 우선 유지)
        id: nextId++,
        targetId: m.id,
        tx: m.x, ty: m.y - 16,
        sx, sy,
        t: 0, dur,
        curve: Math.random() < 0.5 ? 1 : -1,
        bend: 8 + Math.random() * 6,
        chain: true,
        x: sx, y: sy, px: sx, py: sy, ang: 0,
        trail: [],
      });
    }
    return cands.length;
  }

  // v586: 🪶 깃털 폭풍 (king_cd) — 맵 전체 적에게 시안 깃털 1발씩 100% 적중 (명중 판정 없음!)
  // v597: 🪶 일반/하드 몹은 적마다 랜덤 스택 (5스택 도달 시 즉시 증발 · HP -1 / 즉사) · 보스는 랜덤 없이 0.3 × Lv × 파괴의 가호 1회 고정 · v614: 랜덤 1~3 → 1~5
  function castNokStorm() {
    kingFlash = 0.42;
    shake = 14;
    sfx.lvup();
    sfxNokGale();
    showToast(T("🪶 깃털 폭풍!!", "🪶 Feather Storm!!"));
    // 화면 전체 시안 깃털 비 (월드 좌표 · 카메라 비율 보정)
    const _cz = VW <= 600 ? 0.85 : 1.0;
    const _vw = VW / _cz, _vh = VH / _cz;
    for (let i = 0; i < 48; i++) {
      nokStormFx.push({
        x: player.x + (Math.random() - 0.5) * _vw * 1.45,
        y: player.y - _vh / 2 - Math.random() * _vh * 0.95,
        vx: -110 - Math.random() * 130,
        vy: 780 + Math.random() * 460,
        rot: 0.55 + (Math.random() - 0.5) * 0.6,
        rotV: (Math.random() - 0.5) * 4,
        size: 22 + Math.random() * 15,
        gold: i % 4 === 0,
        t: 0,
        life: 0.72 + Math.random() * 0.42,
      });
    }
    // v627: 상한 90개 — 초과 시 오래된 앞부분 정리 (연속 시전 누적 방어)
    if (nokStormFx.length > NOK_STORM_FX_CAP) nokStormFx.splice(0, nokStormFx.length - NOK_STORM_FX_CAP);
    // 맵 전체 적에게 깃털 1발씩 100% 적중
    const _snapshot = mobs.slice();
    let hitCount = 0;
    for (const m of _snapshot) {
      if (mobs.indexOf(m) === -1) continue;
      hitCount++;
      // 몹마다 깃털 꽂힘 링
      pops.push({ ring: true, x: m.x, y: m.y - 16, r: 3, maxR: m.isBoss ? 48 : 30, life: 0.26, maxLife: 0.26, color: "#a5f3fc" });
      pops.push({ ring: true, x: m.x, y: m.y - 16, r: 2, maxR: m.isBoss ? 28 : 18, life: 0.18, maxLife: 0.18, color: "#ffffff" });
      for (let k = 0; k < 3; k++) {
        const fa = -Math.PI / 2 + (Math.random() - 0.5) * 1.8;
        const fs = 50 + Math.random() * 70;
        pops.push({ kind: "feather", x: m.x + (Math.random() - 0.5) * 12, y: m.y - 16, vx: Math.cos(fa) * fs, vy: Math.sin(fa) * fs, size: 4 + Math.random() * 1.6, rot: Math.random() * 6.28, rotV: (Math.random() - 0.5) * 9, color: k === 0 ? "#ffffff" : "#a5f3fc", life: 0.36 + Math.random() * 0.16, maxLife: 0.52 });
      }
      // v597: 🪶 일반/하드 몹 = 적마다 랜덤 스택 (5스택 도달 시 즉시 증발) · 보스 = 스택 없이 고정 1회 타격 · v614: 랜덤 1~3 → 1~5
      nokFeatherHit(m, { guaranteed: true, storm: true, stacks: m.isBoss ? 1 : (Math.floor(Math.random() * 5) + 1) }); // v614: 🪶 깃털 폭풍 랜덤 스택 1~5
      if (mode !== "play") break;
    }
    capNokPops(); // v627: 폭풍이 몰아친 한 프레임에도 pops 상한 220개 유지
    texts.push({ x: player.x, y: player.y - 56, txt: T("깃털 폭풍!", "FEATHER STORM!"), color: "#a5f3fc", life: 0.7, maxLife: 0.7, size: 15 });
    return hitCount;
  }

  // v586: 🪶 깃털 거두기 (angel_wing) — 수동 전용 액티브 · 현재 맵 몹들의 박힌 깃털 전부 회수(스택 0) → 회수 개수 × (0.004 + 0.001 × Lv) 만큼 체력 회복 (maxHp 상한 · v614 초기 회복량 추가)
  function castNokRecall() {
    if (mode !== "play" || isKidsModeActive() || !isNokChar() || gLv("angel_wing") <= 0 || nokRecallCd > 0) return;
    let total = 0;
    const sources = [];
    for (const m of mobs) {
      const n = Math.max(0, m.featherStacks || 0);
      if (n > 0) { sources.push({ m, n }); total += n; }
    }
    if (total <= 0) { showToast(T("🪶 회수할 깃털이 없어요", "🪶 No feathers to recall")); return; }
    nokRecallCd = nokRecallMaxCd();
    for (const { m, n } of sources) {
      m.featherStacks = 0;
      for (let i = 0; i < n; i++) {
        nokRecallFx.push({ sx: m.x + (Math.random() - 0.5) * 14, sy: m.y - 14 + (Math.random() - 0.5) * 14, t: -i * 0.035, dur: 0.42 + Math.random() * 0.16, curve: (Math.random() - 0.5) * 100, rot: Math.random() * 6.28 });
      }
    }
    // v627: 상한 120개 — 초과 시 오래된 앞부분 정리 (회복량 계산 total 은 그대로 · 판정 로직 무변경)
    if (nokRecallFx.length > NOK_RECALL_FX_CAP) nokRecallFx.splice(0, nokRecallFx.length - NOK_RECALL_FX_CAP);
    const lv = Math.max(1, gLv("angel_wing"));
    const healRaw = total * (NOK_RECALL_HEAL_BASE + NOK_RECALL_HEAL_PER_LV * lv); // v614: 🪶 깃털 1개당 0.004 + 0.001 × Lv (Lv.1 0.005 · Lv.10 0.014 · Lv.20 0.024)
    const before = hp;
    hp = Math.max(0, Math.min(maxHp, Math.round((hp + healRaw) * 10000) / 10000));
    const healed = hp - before;
    nokHealFlash = 0.5;
    pops.push({ ring: true, x: player.x, y: player.y - 16, r: 8, maxR: 68, life: 0.45, maxLife: 0.45, color: "#6ee7b7" });
    pops.push({ ring: true, x: player.x, y: player.y - 16, r: 4, maxR: 46, life: 0.36, maxLife: 0.36, color: "#a7f3d0" });
    texts.push({ x: player.x, y: player.y - 58, txt: healed > 0 ? `+${healed >= 0.01 ? healed.toFixed(2) : healed.toFixed(3)} HP` : "MAX HP", color: "#6ee7b7", life: 0.95, maxLife: 0.95, size: 17 });
    texts.push({ x: player.x, y: player.y - 78, txt: T(`깃털 ${total}개 회수!`, `${total} feathers recalled!`), color: "#a7f3d0", life: 0.9, maxLife: 0.9, size: 13 });
    sfxNokRecall();
    syncHUD();
  }

  // v586: 🪶 날개 올가미 (time_slow) — 액티브 · HP 소모 없음 · 녹 몸에서 거의 맵 전체까지 깃털 실이 약간 느리게 퍼지며 닿은 적 속박 (Lv.1 1.0초 → Lv.10 2.0초)
  function castNokSnare() {
    if (mode !== "play" || isKidsModeActive() || !isNokChar() || gLv("time_slow") <= 0 || nokSnareCd > 0) return;
    nokSnareCd = nokSnareMaxCd();
    const lv = Math.max(1, Math.min(10, gLv("time_slow")));
    const dur = NOK_SNARE_DUR_MIN + ((lv - 1) / 9) * (NOK_SNARE_DUR_MAX - NOK_SNARE_DUR_MIN);
    nokSnareWave = { x: player.x, y: player.y - 14, r: 12, maxR: NOK_SNARE_RADIUS, t: 0, dur: NOK_SNARE_EXPAND, snareDur: Math.round(dur * 100) / 100, hitIds: {}, snareCount: 0, fade: 0 };
    sfxNokSnare();
    shake = Math.max(shake, 6);
    pops.push({ ring: true, x: player.x, y: player.y - 14, r: 8, maxR: 74, life: 0.32, maxLife: 0.32, color: "#fde68a" });
    pops.push({ ring: true, x: player.x, y: player.y - 14, r: 4, maxR: 46, life: 0.24, maxLife: 0.24, color: "#a5f3fc" });
    showToast(T("🪶 날개 올가미!!", "🪶 Wing Snare!!"));
    syncHUD();
  }

  // v586: 🪶 바람의 질주 (red_sea) — 액티브 · 3초간 무적(피격·탄막·레이저·장판 전부 무효) + 이동속도 2배
  function castNokGale() {
    if (mode !== "play" || isKidsModeActive() || !isNokChar() || gLv("red_sea") <= 0 || redSeaCd > 0) return;
    redSeaCd = nokGaleMaxCd();
    nokGaleTimer = NOK_GALE_DUR;
    if (!isKidsModeActive()) invuln = Math.max(invuln, NOK_GALE_DUR); // 3초 완전 무적 (피격·탄막·레이저·장판)
    nokGaleTrailEmit = 0;
    shake = Math.max(shake, 8);
    sfxNokGale();
    sfx.lvup();
    pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 124, life: 0.42, maxLife: 0.42, color: "#fde68a" });
    pops.push({ ring: true, x: player.x, y: player.y - 16, r: 8, maxR: 86, life: 0.34, maxLife: 0.34, color: "#a5f3fc" });
    // 바람 줄기 — 뒤쪽으로 스쳐 날아가는 바람 선
    for (let i = 0; i < 10; i++) {
      const fdir = (player.facing || 1);
      pops.push({ kind: "wind", x: player.x + (Math.random() - 0.5) * 26, y: player.y - 16 + (Math.random() - 0.5) * 30, vx: -fdir * (180 + Math.random() * 180), vy: (Math.random() - 0.5) * 40, size: 10 + Math.random() * 14, life: 0.26 + Math.random() * 0.12, maxLife: 0.4 });
    }
    texts.push({ x: player.x, y: player.y - 58, txt: T("무적 · 2×", "Invincible · 2×"), color: "#fde68a", life: 0.95, maxLife: 0.95, size: 15 });
    showToast(T("💨 바람의 질주!! (3초 무적 · 이동 2배)", "💨 Gale Dash!! (3s invincible · 2× speed)"));
    syncHUD();
  }

  // v586: 🪶 시조의 깃 (titan) — 액티브 · 10초간 평타가 초대형 황금·백색 깃털로 변신 (1회 적중 5스택 즉시 증발 · 보스 1.5딜)
  function castNokPlume() {
    if (mode !== "play" || isKidsModeActive() || !isNokChar() || gLv("titan") <= 0 || titanCd > 0) return;
    titanCd = nokPlumeMaxCd();
    nokPlumeTimer = NOK_PLUME_DUR;
    shake = Math.max(shake, 10);
    sfx.lvup();
    sfxNokPlume();
    pops.push({ ring: true, x: player.x, y: player.y - 16, r: 12, maxR: 156, life: 0.5, maxLife: 0.5, color: "#fde68a" });
    pops.push({ ring: true, x: player.x, y: player.y - 16, r: 8, maxR: 112, life: 0.4, maxLife: 0.4, color: "#fffbeb" });
    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
      const sp = 84 + Math.random() * 96;
      pops.push({ kind: "feather", x: player.x, y: player.y - 20, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp * 0.8 - 20, size: 5.6 + Math.random() * 2.2, rot: Math.random() * 6.28, rotV: (Math.random() - 0.5) * 7, color: i % 3 === 0 ? "#fffbeb" : "#fde68a", life: 0.6 + Math.random() * 0.25, maxLife: 0.85 });
    }
    showToast(T("🪶 시조의 깃!! (10초 거대 깃털 · 5스택 증발)", "🪶 Primeval Plume!! (10s giant feathers · 5 stacks)"));
    syncHUD();
  }

  // v586: 🪶 녹 전용 스킬 8종 업데이트 — 쿨타임·지속시간·폭풍/거두기/올가미/질주 연출 (isNokChar() && !isKidsModeActive() 일 때만 호출)
  function updateNokSkills(dt) {
    if (nokRecallCd > 0) nokRecallCd = Math.max(0, nokRecallCd - dt);
    if (nokSnareCd > 0) nokSnareCd = Math.max(0, nokSnareCd - dt);
    if (nokHealFlash > 0) nokHealFlash = Math.max(0, nokHealFlash - dt);
    if (nokPlumeHitFlash > 0) nokPlumeHitFlash = Math.max(0, nokPlumeHitFlash - dt);
    if (nokPlumeTimer > 0) nokPlumeTimer = Math.max(0, nokPlumeTimer - dt);
    // 깃털 폭풍 — 쏟아지는 시안 깃털 비
    if (nokStormFx.length) {
      for (let i = nokStormFx.length - 1; i >= 0; i--) {
        const f = nokStormFx[i];
        f.t += dt;
        f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.rotV * dt;
        if (f.t >= f.life) nokStormFx.splice(i, 1);
      }
    }
    // 깃털 거두기 — 빨려드는 민트 깃털
    if (nokRecallFx.length) {
      for (let i = nokRecallFx.length - 1; i >= 0; i--) {
        nokRecallFx[i].t += dt;
        if (nokRecallFx[i].t >= nokRecallFx[i].dur) nokRecallFx.splice(i, 1);
      }
    }
    // 날개 올가미 — 동심원 파동이 퍼지며 닿은 적 속박
    if (nokSnareWave) {
      const w = nokSnareWave;
      w.t += dt;
      const p = Math.min(1, w.t / w.dur);
      const e = 1 - Math.pow(1 - p, 2.2); // 약간 느리게 쫙 퍼지는 ease-out
      w.r = 12 + (w.maxR - 12) * e;
      if (p < 1) {
        for (const m of mobs) {
          if (m.isGoblin || w.hitIds[m.id]) continue;
          const d = Math.hypot(m.x - w.x, (m.y - 14) - w.y);
          if (d <= w.r + (m.radius || 14)) {
            w.hitIds[m.id] = 1;
            m.snareT = w.snareDur;
            w.snareCount++;
            if (w.snareCount <= 16) texts.push({ x: m.x, y: m.y - (m.isBoss ? 54 : 38), txt: T("속박!", "SNARE!"), color: "#fde68a", life: 0.62, maxLife: 0.62, size: 13 });
            pops.push({ ring: true, x: m.x, y: m.y - 12, r: 4, maxR: m.isBoss ? 42 : 24, life: 0.26, maxLife: 0.26, color: "#fde68a" });
            pops.push({ ring: true, x: m.x, y: m.y - 12, r: 3, maxR: 16, life: 0.2, maxLife: 0.2, color: "#a5f3fc" });
          }
        }
      } else {
        w.fade += dt;
        if (w.fade >= NOK_SNARE_FADE) nokSnareWave = null;
      }
    }
    // 바람의 질주 — 무적 오라 + 이동 잔상(고스트 실루엣)
    if (nokGaleTimer > 0) {
      nokGaleTimer = Math.max(0, nokGaleTimer - dt);
      nokGaleTrailEmit -= dt;
      if (nokGaleTrailEmit <= 0) {
        nokGaleTrailEmit = 0.045;
        const lt = nokGaleTrail[nokGaleTrail.length - 1];
        if (!lt || Math.hypot(player.x - lt.x, player.y - lt.y) > 4) {
          nokGaleTrail.push({ x: player.x, y: player.y, facing: player.facing, t: 0.42, maxT: 0.42 });
          if (nokGaleTrail.length > 20) nokGaleTrail.shift();
        }
      }
    }
    if (nokGaleTrail.length) {
      for (let i = nokGaleTrail.length - 1; i >= 0; i--) {
        nokGaleTrail[i].t -= dt;
        if (nokGaleTrail[i].t <= 0) nokGaleTrail.splice(i, 1);
      }
    }
  }

  // 5스택 증발 연출: 시안-화이트 플래시 + 빛나는 깃털 6~8장이 사방으로 회전하며 흩날려 스르르 소멸 + '샤각!'
  // v586: strong(시조의 깃) — 황금·백색 대형 링·깃털 + 큰 플래시 + '5스택 증발!' 팝업
  function nokEvapBurst(m, strong) {
    const cx = m.x, cy = m.y - 18;
    const _st = !!strong;
    if (_st) { nokPlumeHitFlash = 0.22; } else { nokEvapFlash = 0.22; }
    sfxNokEvap();
    pops.push({ ring: true, x: cx, y: cy, r: 6, maxR: _st ? 70 : 44, life: _st ? 0.28 : 0.2, maxLife: _st ? 0.28 : 0.2, color: _st ? "#fde68a" : "#a5f3fc" });
    pops.push({ ring: true, x: cx, y: cy, r: 3, maxR: _st ? 46 : 26, life: _st ? 0.22 : 0.16, maxLife: _st ? 0.22 : 0.16, color: _st ? "#fffbeb" : "#ffffff" });
    const cnt = (_st ? 11 : 6) + Math.floor(Math.random() * 3); // 기본 6~8장 · 시조의 깃 11~13장
    for (let i = 0; i < cnt; i++) {
      const ang = (Math.PI * 2 * i) / cnt + Math.random() * 0.5;
      const sp = (_st ? 80 : 46) + Math.random() * (_st ? 96 : 62);
      pops.push({ kind: "feather", x: cx + (Math.random() - 0.5) * 14, y: cy + (Math.random() - 0.5) * 18, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp * 0.8 - 16, size: (_st ? 6.2 : 4.4) + Math.random() * 2.2, rot: Math.random() * 6.28, rotV: (Math.random() < 0.5 ? -1 : 1) * (2.4 + Math.random() * 3.2), color: _st ? (i % 3 === 0 ? "#fffbeb" : "#fde68a") : (i % 3 === 0 ? "#fde68a" : (i % 3 === 1 ? "#a5f3fc" : "#ffffff")), life: (_st ? 0.62 : 0.52) + Math.random() * 0.22, maxLife: _st ? 0.86 : 0.74 });
    }
    if (_st) texts.push({ x: cx, y: cy - 22, txt: T("5스택 증발!", "5 STACKS EVAP!"), color: "#fde68a", life: 0.75, maxLife: 0.75, size: 16 });
    else texts.push({ x: cx, y: cy - 18, txt: T("증발!", "EVAP!"), color: "#a5f3fc", life: 0.6, maxLife: 0.6, size: 13 });
  }

  // 녹 처치 처리 — 기존 resolveWhip 의 처치 보상(경험치·드랍·보스/고블린)과 동일 규칙 (턴언데드 체인은 없음)
  function nokDefeatMob(m) {
    const idx = mobs.findIndex(x => x.id === m.id);
    if (idx === -1) return;
    const mx = m.x, my = m.y;
    mobs.splice(idx, 1);
    kills++;
    try { kidsRandomCatCapture(mx, my); } catch (e) {}
    if (m.isGoblin) {
      sfx.clear();
      shake = Math.max(shake, 11);
      pops.push({ ring: true, x: mx, y: my - 18, r: 10, maxR: 110, life: 0.58, maxLife: 0.58, color: "#fde047" });
      const totalFrags = 50 + Math.floor(Math.random() * 51);
      talismanFrags += totalFrags;
      const books = Math.random() < 0.15 ? 3 : (Math.random() < 0.5 ? 2 : 1);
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
      if (mode === "play" && pendingSkillBooks > 0) lvDelayTimer = Math.max(lvDelayTimer, 1.1);
    } else if (m.isBoss) {
      texts.push({ x: mx, y: my - 34, txt: m.isFinal ? "CLEAR!" : "보스 격파!", color: "#fef08a", life: 1.0, maxLife: 1.0, size: 17 });
      const bRoll = Math.random();
      if (!isKidsModeActive() && bRoll < 0.111) {
        const sl = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
        const tr = bRoll < 0.001 ? 5 : (bRoll < 0.011 ? 4 : 3);
        const tObj = TU_TIERS[tr] || TU_TIERS[3];
        if (m.isFinal) {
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
      bossKills = Math.min(6, bossKills + 1);
      lastBossTime = Math.round(elapsed * 10) / 10;
      pendingBossRewards++;
      if (bossDelayTimer <= 0) bossDelayTimer = 1.1;
      sfx.lvup();
      texts.push({ x: player.x, y: player.y - 60, txt: "BOSS CLEAR!", color: "#fde047", life: 1.2, maxLife: 1.2, size: 22 });
      pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 88, life: 0.55, maxLife: 0.55, color: "#fde047" });
    } else {
      addExp(m.exp);
      // 일반 몹 드랍 — 기존 resolveWhip 처치와 동일 확률/규칙
      const gr = Math.random();
      if (!isKidsModeActive() && gr < 0.000111) {
        const tr = gr < 0.000001 ? 5 : (gr < 0.000011 ? 4 : 3);
        const sl = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
        const tObj = TU_TIERS[tr] || TU_TIERS[3];
        drops.push({ type: "gear", slotId: sl.id, slotName: sl.name, tier: tr, x: mx, y: my + 6, bob: Math.random() * 6.28 });
        texts.push({ x: mx, y: my - 48, txt: `✨ [${tObj.name}] ${sl.name}!`, color: tObj.color, life: 1.6, maxLife: 1.6, size: 14 });
      }
      if (Math.random() < (isKidsModeActive() ? 0.10 : 0.05)) {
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
      if (!isKidsModeActive() && Math.random() < 0.04) {
        const stIdx = Math.min(5, curStageIdx());
        const ranges = [[16, 33], [23, 39], [28, 49], [33, 61], [39, 67], [49, 77]];
        const [lo, hi] = ranges[stIdx];
        const amt = lo + Math.floor(Math.random() * (hi - lo + 1));
        trimDrops(45);
        drops.push({ type: "frag", amt, x: mx + (Math.random() - 0.5) * 14, y: my + (Math.random() - 0.5) * 10, bob: Math.random() * 6.28 });
      }
      if (Math.random() < 0.0025) {
        drops.push({ type: "book", x: mx + (Math.random() - 0.5) * 16, y: my + (Math.random() - 0.5) * 12, bob: Math.random() * 6.28 });
        texts.push({ x: mx, y: my - 32, txt: "스킬북 드랍!", color: "#fca5a5", life: 0.9, maxLife: 0.9, size: 13 });
      }
      if (Math.random() < 0.002) {
        if (potions.length >= 14) potions.shift();
        potions.push({ x: mx, y: my, bob: Math.random() * 6.28 });
        texts.push({ x: mx, y: my - 46, txt: "하얀 물약!", color: "#f8fafc", life: 0.85, maxLife: 0.85, size: 13 });
      }
      if (Math.random() < 0.001) {
        drops.push({ type: "chest", x: mx + (Math.random() - 0.5) * 16, y: my + (Math.random() - 0.5) * 12, bob: Math.random() * 6.28 });
        pops.push({ ring: true, x: mx, y: my - 14, r: 8, maxR: 58, life: 0.45, maxLife: 0.45, color: "#fde047" });
        showToast("📦 보물상자 드랍!!");
        sfx.lvup();
      }
    }
  }

  // 특수 스킬 '깃털 스텝' — 회피형 대쉬: 180px ease-out 슬라이드(벽/장애물 안전) + 0.6초 무적 + 시안-화이트·골드 깃털 잔상
  function castNokDash() {
    let mx = joy.dx, my = joy.dy;
    if (keys.w || keys.arrowup) my -= 1;
    if (keys.s || keys.arrowdown) my += 1;
    if (keys.a || keys.arrowleft) mx -= 1;
    if (keys.d || keys.arrowright) mx += 1;
    const len = Math.hypot(mx, my);
    let dx, dy;
    if (len > 0.08) { dx = mx / len; dy = my / len; }          // 현재 이동 방향(조이스틱/키보드)
    else { dx = (player.facing || 1) >= 0 ? 1 : -1; dy = 0; }   // 정지 상태면 마지막 바라본 방향(facing)
    nokDashVx = dx; nokDashVy = dy;
    nokDashT = NOK_DASH_DUR; nokDashDur = NOK_DASH_DUR;
    nokDashInvuln = NOK_DASH_INVULN;
    if (!isKidsModeActive()) invuln = Math.max(invuln, NOK_DASH_INVULN); // 0.6초 완전 무적 (피격·탄막)
    nokDashTrailEmit = 0;
    if (Math.abs(dx) > 0.15) player.facing = dx >= 0 ? 1 : -1;
    player.castAnim = Math.max(player.castAnim, 0.2);
    sfxNokDash();
    pops.push({ ring: true, x: player.x, y: player.y - 16, r: 6, maxR: 40, life: 0.24, maxLife: 0.24, color: "#a5f3fc" });
    pops.push({ ring: true, x: player.x, y: player.y - 16, r: 4, maxR: 24, life: 0.18, maxLife: 0.18, color: "#ffffff" });
    for (let i = 0; i < 5; i++) {
      const a = Math.atan2(-dy, -dx) + (Math.random() - 0.5) * 1.6;
      const sp = 40 + Math.random() * 50;
      pops.push({ kind: "feather", x: player.x + (Math.random() - 0.5) * 16, y: player.y - 18 + (Math.random() - 0.5) * 20, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, size: 3.6 + Math.random() * 1.4, rot: Math.random() * 6.28, rotV: (Math.random() - 0.5) * 8, color: i % 2 ? "#fde68a" : "#a5f3fc", life: 0.34 + Math.random() * 0.14, maxLife: 0.48 });
    }
    texts.push({ x: player.x, y: player.y - 52, txt: "깃털 스텝!", color: "#a5f3fc", life: 0.55, maxLife: 0.55, size: 14 });
  }

  function castSigSpell(fromAuto = false) {
    if (isKidsModeActive()) return; // v405: 자녀 모드에는 특수 스킬 없음 (#sigRow 숨김 + 클릭/자동 시전 차단)
    // v473: 🛡️ 꿀밍(성기사) — 특수 버튼은 '신성한 결계 (상시 ON)' 표시 · 눌러도 꺼지지 않고 안내 토스트만
    // v639: 🎆 신성한 결계 발동감 강화 — 누를 때 결계 테두리 금빛 플래시 + 반투명 성광 파동 링 + 십자 성광 + 전용 사운드 (상시 ON · 판정·밸런스 무변경)
    if (isPaladinChar()) {
      if (mode === "play") {
        try { sfx.sigPal(); } catch (e) {}
        palBarrierFlash = Math.max(palBarrierFlash, PALADIN_BARRIER_FLASH);
        pops.push({ ring: true, x: player.x, y: player.y - 16, r: 18, maxR: PALADIN_WARD_RADIUS, life: 0.5, maxLife: 0.5, color: "#fde047" });
        pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 120, life: 0.38, maxLife: 0.38, color: "#fffbeb" });
        pops.push({ kind: "crossSpark", x: player.x, y: player.y - 24, size: 24, color: "#fde047", glow: "holyGold48", rot: Math.PI / 4, spin: 3, life: 0.42, maxLife: 0.42 });
      }
      showToast("✨ 신성한 결계는 항상 발동 중이에요! (반경 190px · 65% 슬로우)");
      return;
    }
    if (mode !== "play" || sigSpellCd > 0) return;
    const ch = curChar();
    // v583: 🪶 녹 — 특수 버튼 '깃털 스텝' 회피 대쉬. AUTO(자동 발동)로는 절대 발동하지 않음 (수동 터치 전용)
    if (ch.id === "nok") {
      if (fromAuto) return;
      sigSpellCd = sigMaxCd();
      castNokDash();
      syncHUD();
      return;
    }
    sigSpellCd = sigMaxCd();
    sfx.lvup();
    if (ch.id === "lib") {
      // 분주한도서관: 미러 이미지 (7초간 3분신 · 3배 턴언데드 동시 시전!)
      sfx.sigLib(); // v639: 🎆 입체 더블 쉬머 — 미러 이미지 전용 사운드
      mirrorTimer = 7.0;
      shake = Math.max(shake, 7);
      // v639: 🎆 분신 소환 링 (본체 + 좌우 분신 위치) + 은은한 보라 십자 반짝임
      pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 76, life: 0.42, maxLife: 0.42, color: "#e879f9" });
      pops.push({ ring: true, x: player.x - 48, y: player.y - 16, r: 8, maxR: 48, life: 0.38, maxLife: 0.38, color: "#c084fc" });
      pops.push({ ring: true, x: player.x + 48, y: player.y - 16, r: 8, maxR: 48, life: 0.38, maxLife: 0.38, color: "#c084fc" });
      pops.push({ kind: "crossSpark", x: player.x - 48, y: player.y - 28, size: 14, color: "#e879f9", glow: "mirrorViolet32", rot: Math.PI / 4, spin: 2.6, life: 0.34, maxLife: 0.34 });
      pops.push({ kind: "crossSpark", x: player.x + 48, y: player.y - 28, size: 14, color: "#e879f9", glow: "mirrorViolet32", rot: Math.PI / 4, spin: 2.6, life: 0.34, maxLife: 0.34 });
      showToast("미러 이미지!! (7초 3분신)");
    } else if (ch.id === "kwon") {
      // 권진아: 스톱 (7초간 몹·보스·탄막 완전 정지!)
      sfx.sigKwon(); // v639: ⏱ 시계 종 + 저음 정지감 — 스톱 전용 사운드
      stopTimer = 7.0;
      shake = Math.max(shake, 8);
      // v639: ⏱ 반투명 황금 시계 눈금 파동 링 (반경 300px 로 퍼짐 · 시야 안전)
      pops.push({ kind: "clockRing", x: player.x, y: player.y - 16, r: 16, maxR: 300, life: 0.62, maxLife: 0.62 });
      pops.push({ ring: true, x: player.x, y: player.y - 16, r: 16, maxR: 260, life: 0.45, maxLife: 0.45, color: "#a78bfa" });
      showToast("스톱!! (7초 정지)");
    } else {
      // v619: 애: 앱솔루트 배리어 (7초간 완전 무적! · 5→7초)
      sfx.sigAe(); // v639: 🛡 보호막 전개 차임 — 앱솔루트 배리어 전용 사운드
      barrierTimer = 7.0;
      if (!isKidsModeActive()) invuln = Math.max(invuln, 7.0); // v412: 자녀 모드는 무적 판정 없음
      pops.push({ ring: true, x: player.x, y: player.y - 16, r: 12, maxR: 88, life: 0.42, maxLife: 0.42, color: "#e9d5ff" });
      pops.push({ ring: true, x: player.x, y: player.y - 16, r: 8, maxR: 58, life: 0.34, maxLife: 0.34, color: "#6ee7b7" });
      pops.push({ kind: "crossSpark", x: player.x, y: player.y - 22, size: 16, color: "#5eead4", glow: "barrierEmerald44", rot: Math.PI / 4, spin: 2.6, life: 0.36, maxLife: 0.36 });
      showToast(T("앱솔루트 배리어!! (7초 무적)", "Absolute Barrier!! (7s invuln)"));
    }
    syncHUD();
  }
  function castKingTurn() {
    if (mode !== "play" || gLv("king_cd") <= 0 || kingTuCd > 0) return;
    kingTuCd = kingMaxCd();
    if (isNokChar() && !isKidsModeActive()) { castNokStorm(); syncHUD(); return; } // v586: 🪶 녹 — '깃털 폭풍' (맵 전체 100% 적중 · 30→10초)
    kingFlash = 0.42;
    shake = 14;
    sfx.lvup();
    sfx.whip();
    showToast(isKidsModeActive() ? "🍖 대왕 츄르 파티!!" : isPaladinChar() ? "✨ 디바인 저지먼트!!" : "왕 턴 언데드!!");
    // Wrap EVERY mob on the map in its own individual golden coil Turn Undead VFX!
    // v404: 자녀 모드에서는 대왕 츄르 파티 — 플레이어 주변에서 흩뿌려진 빙글빙글 츄르가 모든 고양이에게 쏟아진다 (일반·랭크는 그대로)
    const _kidsKing = isKidsModeActive();
    let _kIdx = 0;
    for (const m of mobs) {
      whips.push({
        tx: m.x, ty: m.y - 18,
        targetId: m.id,
        hit: true, // 100% guaranteed success!
        t: 0,
        wrapDur: 0.16,
        holdEnd: 0.30,
        dur: 0.44, // explicit dur so filter keeps it until resolved!
        resolved: false,
        isChain: true,
        isKing: true,
        ...(_kidsKing ? {
          ox: player.x + (Math.random() - 0.5) * 46,
          oy: player.y - 26 + (Math.random() - 0.5) * 18,
          kidsSpin: (_kIdx % 2 === 0) ? 1 : -1,
          kidsDelay: Math.random() * 0.07,
        } : {}),
        ...(isPaladinChar() ? { pal: true, judgment: true, palLv: Math.max(1, Math.min(8, Number(upgLv.turn_undead) || 1)), jx: m.x + (Math.random() - 0.5) * 18, jDelay: Math.random() * 0.12 } : {}),
      });
      _kIdx++;
    }
    syncHUD();
  }
  bindMultiTouchBtn("sigFab", castSigSpell);
  bindMultiTouchBtn("kingFab", castKingTurn);
  bindMultiTouchBtn("sigAutoBtn", () => {
    autoSig = !autoSig;
    localStorage.setItem("ws_auto_sig", autoSig ? "1" : "0");
    syncHUD();
  });
  function redSeaMaxCd() {
    const _baseCd = (!isKidsModeActive() && isPaladinChar()) ? 100 : 20; // v480: 꿀밍 전용 홀리 크로스 쿨 100초 (마법사 3캐릭·집사 모드 20초 그대로)
    return _baseCd * (selectedBoot === "cdr" ? 0.70 : 1.0) * eqCdr(); // v533: 아이오니아 장화 쿨감 -30%
  }
  function castRedSea() {
    if (mode !== "play" || gLv("red_sea") <= 0 || redSeaCd > 0) return;
    if (isNokChar() && !isKidsModeActive()) { castNokGale(); return; } // v586: 🪶 녹 — '바람의 질주' (3초 무적 + 이동 2배 · 쿨 60초 · v636 50→60)
    redSeaCd = redSeaMaxCd();
    redSeaTimer = 3.0;
    if (!isKidsModeActive() && isPaladinChar()) palCrossTickCd = 0; // v480: 꿀밍 홀리 크로스 — 첫 프레임 즉시 1틱 후 0.5초 간격 총 6회
    const hw = 100;
    redSeaCross = { x: player.x, y: player.y - 10, hw, t: 0, dur: 3.0, pal: isPaladinChar() };
    shake = Math.max(shake, 9);
    sfx.lvup();
    sfx.whip();
    pops.push({ ring: true, x: player.x, y: player.y - 10, r: 16, maxR: 260, life: 0.5, maxLife: 0.5, color: "#f472b6" });
    pops.push({ ring: true, x: player.x, y: player.y - 10, r: 10, maxR: 180, life: 0.42, maxLife: 0.42, color: "#fde047" });
    showToast(isKidsModeActive() ? "🐾 조금만 떨어져 얘들아!!" : isPaladinChar() ? "✝️ 홀리 크로스!!" : "✝️ 홍해의 십자가!!");
    syncHUD();
  }
  function titanMaxCd() {
    // v474: 🛡️ 꿀밍 Lv.70 '빛의 환영' — 쿨 45초 (쿨감 적용) · 마법사 3캐릭·집사 모드 '거신 강림' 60초 그대로
    if (!isKidsModeActive() && isPaladinChar()) return PALADIN_PHANTOM_CD * bootCdr() * eqCdr() * skinCdr();
    return 60 * (selectedBoot === "cdr" ? 0.70 : 1.0) * eqCdr(); // v533: 아이오니아 장화 쿨감 -30%
  }
  function castTitan() {
    if (mode !== "play" || gLv("titan") <= 0 || titanCd > 0 || titanTimer > 0) return;
    if (isNokChar() && !isKidsModeActive()) { castNokPlume(); return; } // v586: 🪶 녹 — '시조의 깃' (10초 거대 깃털 · 1발 5스택 · 보스 1.5딜 · 쿨 80초 · v636 60→80)
    // v474: 🛡️ 꿀밍 Lv.70 유일 '빛의 환영' — 8초간 회피율 +50%(최대 85%) · 황금 잔상 · 거대화/밀치기/회복 없음
    if (!isKidsModeActive() && isPaladinChar()) {
      titanCd = titanMaxCd();
      palPhantomTimer = PALADIN_PHANTOM_DUR;
      palPhantomEmit = 0;
      palPhantomTrail.push({ x: player.x, y: player.y, facing: player.facing, t: 1.1, maxT: 1.1 });
      if (palPhantomTrail.length > 5) palPhantomTrail.shift();
      shake = Math.max(shake, 6);
      sfx.lvup();
      sfx.whip();
      pops.push({ ring: true, x: player.x, y: player.y - 16, r: 14, maxR: 120, life: 0.46, maxLife: 0.46, color: "#fde047" });
      pops.push({ ring: true, x: player.x, y: player.y - 16, r: 8, maxR: 78, life: 0.36, maxLife: 0.36, color: "#fffbeb" });
      showToast("✨ 빛의 환영!!");
      syncHUD();
      return;
    }
    titanCd = titanMaxCd();
    titanTimer = TITAN_DUR;
    shake = Math.max(shake, 15);
    sfx.lvup();
    sfx.whip();
    // ONE colossal instant shockwave blast flinging nearby mobs WAY back!
    for (const m of mobs) {
      if (m.isBoss || m.isGoblin) continue;
      const dx = m.x - player.x, dy = m.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 320) {
        const nx = d > 1 ? dx / d : (Math.random() - 0.5);
        const ny = d > 1 ? dy / d : (Math.random() - 0.5);
        const targetD = 340 + (1 - d / 320) * 140;
        m.x = player.x + nx * targetD;
        m.y = player.y + ny * targetD;
      }
    }
    pops.push({ ring: true, x: player.x, y: player.y - 12, r: 22, maxR: 380, life: 0.62, maxLife: 0.62, color: "#2dd4bf" });
    pops.push({ ring: true, x: player.x, y: player.y - 12, r: 14, maxR: 270, life: 0.48, maxLife: 0.48, color: "#fef08a" });
    showToast(isKidsModeActive() ? "🍚 파워 급식모드!!" : isPaladinChar() ? "✨ 홀리 아바타!!" : "✨ 거신 강림!!");
    syncHUD();
  }
  bindMultiTouchBtn("kingAutoBtn", () => {
    autoKing = !autoKing;
    localStorage.setItem("ws_auto_king", autoKing ? "1" : "0");
    syncHUD();
  });
  bindMultiTouchBtn("redSeaFab", castRedSea);
  bindMultiTouchBtn("redSeaAutoBtn", () => {
    autoRedSea = !autoRedSea;
    localStorage.setItem("ws_auto_redsea", autoRedSea ? "1" : "0");
    syncHUD();
  });
  bindMultiTouchBtn("titanFab", castTitan);
  bindMultiTouchBtn("titanAutoBtn", () => {
    autoTitan = !autoTitan;
    localStorage.setItem("ws_auto_titan", autoTitan ? "1" : "0");
    syncHUD();
  });
  // v586: 🪶 녹 전용 액티브 버튼 — 깃털 거두기(수동 전용 · AUTO 없음!) · 날개 올가미
  bindMultiTouchBtn("nokRecallFab", castNokRecall);
  bindMultiTouchBtn("nokSnareFab", castNokSnare);
  document.getElementById("closeSpecBtn").addEventListener("click", () => {
    document.getElementById("specScreen").classList.remove("open");
    mode = "play";
  });
  const _skFab = document.getElementById("skillFab");
  if (_skFab) _skFab.addEventListener("click", () => {
    if (mode !== "play" || pendingSkillBooks <= 0) return;
    const availSkills = UPGRADES.filter(u => u.kind === "skill" && gLv(u.id) < gMaxLv(u));
    if (!availSkills.length) {
      showToast("모든 스킬이 MAX입니다!");
      return;
    }
    pendingSkillBooks--;
    syncHUD();
    triggerUpgradeModal(true);
  });
  bindMultiTouchBtn("taliFab", () => {
    if (mode !== "play" || isKidsModeActive()) return; // v402: 자녀 모드에서는 탈리스만 강화 없음
    ensureAudio();
    mode = "tali";
    renderTalismanModal();
    document.getElementById("taliScreen").classList.add("open");
  });
  document.getElementById("closeTaliBtn").addEventListener("click", () => {
    document.getElementById("taliScreen").classList.remove("open");
    mode = "play";
  });

  // Update
  // Procedural blocking dungeon obstacles (stone pillars, tombstones, braziers)
  const OBS_CELL = 260;
  // === v472: 🔥 하드(불지옥) 단계별 지형 — 게이트(수문 기둥+대로) · 지그재그 협곡 · 체크무늬 석주 · 십자 성곽+모서리 방 · 원형 제단 링 · ㄷ자 방벽 2쌍 · 열린 아레나+4불기둥 ===
  function hardMapKind() { return (HARD_STAGES[curStageIdx()] || HARD_STAGES[0]).map; }
  function getHardObstacle(gx, gy) {
    if (gx === 0 && gy === 0) return null;
    const kind = hardMapKind();
    const cx0 = gx * OBS_CELL + OBS_CELL / 2, cy0 = gy * OBS_CELL + OBS_CELL / 2;
    const mk = (x, y, r, okind) => ({ x, y, r, kind: okind || "pillar", seed: gx + gy * 7 });
    if (kind === "gate") {
      // 양쪽 수문 기둥 + 중앙 대로: 가운데 대로(x=0)를 비우고 좌우에 수문 기둥
      if ((gx === 1 || gx === -1) && (((gy % 2) + 2) % 2 === 0)) return mk(gx > 0 ? 185 : -185, cy0, 24, "pillar");
      return null;
    }
    if (kind === "pillars") {
      if ((((gx + gy) % 2) + 2) % 2 === 0 && (Math.abs(gx) + Math.abs(gy) > 1)) return mk(cx0, cy0, 30, "pillar");
      return null;
    }
    if (kind === "altar") {
      const lx = ((gx % 4) + 4) % 4, ly = ((gy % 4) + 4) % 4;
      const dx = lx - 1.5, dy = ly - 1.5;
      const rr = Math.sqrt(dx * dx + dy * dy);
      if (Math.abs(rr - 1.75) < 0.45) return mk(cx0, cy0, 22, "pillar");
      return null;
    }
    if (kind === "arena") {
      const lx = ((gx % 3) + 3) % 3, ly = ((gy % 3) + 3) % 3;
      if ((lx === 0 || lx === 2) && (ly === 0 || ly === 2)) {
        if (Math.abs(gx) <= 1 && Math.abs(gy) <= 1) return null;
        return mk(cx0, cy0, 18, "brazier");
      }
      return null;
    }
    if (kind === "zigzag" || kind === "cross" || kind === "barricade") {
      if (((Math.abs(gx) + Math.abs(gy)) % 5 === 0) && (Math.abs(gx) + Math.abs(gy) > 2)) return mk(cx0 + 30, cy0 - 20, 16, "brazier");
      return null;
    }
    return null;
  }
  function getHardWalls(wx, wy) {
    if (wx === 0 && wy === 0) return [];
    const kind = hardMapKind();
    const x0 = wx * WALL_CELL, y0 = wy * WALL_CELL;
    const thick = 32, out = [];
    const addH = (x, y, len) => out.push({ x, y, w: len, h: thick, horiz: true });
    const addV = (x, y, len) => out.push({ x, y, w: thick, h: len, horiz: false });
    const parity = (((wx + wy) % 2) + 2) % 2;
    if (kind === "gate") {
      // 양쪽 수문 기둥 + 중앙 대로 — 수문 벽(양끝 통행구 남김)
      if (wx === 0) addH(x0 + 50, y0 + 150, 340);
      return out;
    }
    if (kind === "zigzag") {
      if (parity === 0) addH(x0 + 30, y0 + 130, 330);
      else addH(x0 + 80, y0 + 280, 330);
      return out;
    }
    if (kind === "cross") {
      const lx = ((wx % 3) + 3) % 3, ly = ((wy % 3) + 3) % 3;
      if (lx === 1 && ly === 1) {
        const cwx = x0 + WALL_CELL / 2 - thick / 2, cwy = y0 + WALL_CELL / 2 - thick / 2;
        addH(x0 + 40, cwy, 170); addH(x0 + WALL_CELL - 210, cwy, 170);
        addV(cwx, y0 + 40, 170); addV(cwx, y0 + WALL_CELL - 210, 170);
      } else if (lx === 1) {
        addV(x0 + WALL_CELL / 2 - thick / 2, y0 + 60, 320);
      } else if (ly === 1) {
        addH(x0 + 60, y0 + WALL_CELL / 2 - thick / 2, 320);
      } else {
        // v613: 🏰 재의 성 모서리 방 — 4면 밀폐(270×270) 제거 → 각 변 90/문 90/90 (두께 32 · 사방 90px 중앙 출입구) · 오른쪽·아래 벽은 상자 안쪽에 맞춰 모서리 맞물림
        const ox = lx === 0 ? x0 + 24 : x0 + WALL_CELL - 24 - 270;
        const oy = ly === 0 ? y0 + 24 : y0 + WALL_CELL - 24 - 270;
        const inner = 270 - thick;
        addH(ox, oy, 90); addH(ox + 180, oy, 90);
        addH(ox, oy + inner, 90); addH(ox + 180, oy + inner, 90);
        addV(ox, oy, 90); addV(ox, oy + 180, 90);
        addV(ox + inner, oy, 90); addV(ox + inner, oy + 180, 90);
      }
      return out;
    }
    if (kind === "barricade") {
      if (parity === 0) {
        addH(x0 + 50, y0 + 120, 260);
        addV(x0 + 50, y0 + 120, 210);
        addV(x0 + 50 + 260 - thick, y0 + 120, 210);
      } else {
        addH(x0 + 130, y0 + 320, 260);
        addV(x0 + 130, y0 + 320 - 210 + thick, 210);
        addV(x0 + 130 + 260 - thick, y0 + 320 - 210 + thick, 210);
      }
      return out;
    }
    return []; // arena(탁 트인 아레나) · gate · pillars · altar 은 장애물 중심
  }
  function getCellObstacle(gx, gy) {
    if (isKidsModeActive()) return null; // v402: 자녀 모드(고양이동산)는 장애물 없는 평화로운 초원
    if (isHardModeActive()) return getHardObstacle(gx, gy); // v472: 🔥 하드 단계별 지형
    if (gx === 0 && gy === 0) return null; // keep spawn center clear
    const h = Math.abs(Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453) % 1;
    if (h > 0.42) return null;
    const h2 = Math.abs(Math.sin(gx * 269.5 + gy * 183.3) * 29413.123) % 1;
    const h3 = Math.abs(Math.sin(gx * 419.2 + gy * 371.9) * 19341.789) % 1;
    const x = gx * OBS_CELL + 65 + h2 * (OBS_CELL - 130);
    const y = gy * OBS_CELL + 65 + h3 * (OBS_CELL - 130);
    const kind = h < 0.16 ? "pillar" : h < 0.30 ? "tomb" : "brazier";
    const r = kind === "pillar" ? 20 : kind === "tomb" ? 16 : 14;
    return { x, y, r, kind, seed: gx + gy * 7 };
  }
  // Dense, diverse Crypt Maze Walls (12 tactical dungeon patterns with clear corridors!)
  const WALL_CELL = 440;
  function getMazeWalls(wx, wy) {
    if (isKidsModeActive()) return []; // v402: 자녀 모드(고양이동산)는 미로 벽 없음
    if (isHardModeActive()) return getHardWalls(wx, wy); // v472: 🔥 하드 단계별 지형
    if (wx === 0 && wy === 0) return []; // keep starting hall open
    // Macro 3x3 dungeon zones (v311): Grand Plazas, Long Connected Corridors, Dead-end Fortresses, Classic Maze!
    const zx = Math.floor(wx / 3), zy = Math.floor(wy / 3);
    const lx = ((wx % 3) + 3) % 3, ly = ((wy % 3) + 3) % 3;
    const zh = Math.abs(Math.sin(zx * 57.1 + zy * 131.7) * 41923.13) % 1;
    const thick = 32;
    const out = [];
    const addH = (x, y, len) => out.push({ x, y, w: len, h: thick, horiz: true });
    const addV = (x, y, len) => out.push({ x, y, w: thick, h: len, horiz: false });
    const x0 = wx * WALL_CELL, y0 = wy * WALL_CELL;
    const cx = x0 + WALL_CELL * 0.5, cy = y0 + WALL_CELL * 0.5;
    if (zh < 0.28) {
      // 1) Grand open plaza (1320x1320px!) — zero walls inside!
      return [];
    }
    if (zh < 0.54) {
      // 2) Long continuous horizontal/vertical castle corridor walls spanning ALL 3 cells (1320px!)
      const isHoriz = (Math.abs(zx * 19 + zy * 37) % 2) === 0;
      if (isHoriz) {
        // Middle lane clear, continuous north & south walls with doorway in middle cell
        if (ly === 0) {
          if (lx === 1) { addH(x0, y0 + WALL_CELL - thick, 145); addH(x0 + WALL_CELL - 145, y0 + WALL_CELL - thick, 145); }
          else addH(x0, y0 + WALL_CELL - thick, WALL_CELL);
        } else if (ly === 2) {
          if (lx === 1) { addH(x0, y0, 145); addH(x0 + WALL_CELL - 145, y0, 145); }
          else addH(x0, y0, WALL_CELL);
        }
        return out;
      } else {
        if (lx === 0) {
          if (ly === 1) { addV(x0 + WALL_CELL - thick, y0, 145); addV(x0 + WALL_CELL - thick, y0 + WALL_CELL - 145, 145); }
          else addV(x0 + WALL_CELL - thick, y0, WALL_CELL);
        } else if (lx === 2) {
          if (ly === 1) { addV(x0, y0, 145); addV(x0, y0 + WALL_CELL - 145, 145); }
          else addV(x0, y0, WALL_CELL);
        }
        return out;
      }
    }
    if (zh < 0.76) {
      // 3) Deep dead-end fortress alcove (closed on 3 sides across macro edges, open south/east/etc.)
      const openDir = Math.abs(zx * 7 + zy * 13) % 4; // 0=S,1=N,2=E,3=W
      if (ly === 0 && openDir !== 1) addH(x0, y0 + 20, WALL_CELL);
      if (ly === 2 && openDir !== 0) addH(x0, y0 + WALL_CELL - thick - 20, WALL_CELL);
      if (lx === 0 && openDir !== 3) addV(x0 + 20, y0, WALL_CELL);
      if (lx === 2 && openDir !== 2) addV(x0 + WALL_CELL - thick - 20, y0, WALL_CELL);
      if (lx === 1 && ly === 1) {
        addH(cx - 80, cy - thick / 2, 160);
      }
      return out;
    }
    // 4) Classic varied maze patterns (24%!)
    const h = Math.abs(Math.sin(wx * 91.7 + wy * 213.3) * 19283.45) % 1;
    const h2 = Math.abs(Math.sin(wx * 311.1 + wy * 149.9) * 31415.92) % 1;
    const h3 = Math.abs(Math.sin(wx * 173.3 + wy * 421.7) * 27182.81) % 1;
    const arm = 160 + Math.floor(h * 72);
    const kind = Math.floor(h2 * 15);
    const rot = Math.floor(h3 * 4);
    if (kind === 12) {
      // Double-bend narrow S-corridor
      const ox = arm * 0.62, oy = arm * 0.42;
      addH(cx - ox, cy - oy, arm * 0.95);
      addV(cx + ox - arm * 0.25, cy - oy, oy * 2 + thick);
      addH(cx - ox * 0.35, cy + oy, arm * 0.95);
      return out;
    } else if (kind === 13) {
      // 4-quadrant cross choke with tight center gap
      const g = 52;
      addH(cx - arm * 0.8, cy - thick / 2, arm * 0.8 - g);
      addH(cx + g, cy - thick / 2, arm * 0.8 - g);
      addV(cx - thick / 2, cy - arm * 0.8, arm * 0.8 - g);
      addV(cx - thick / 2, cy + g, arm * 0.8 - g);
      return out;
    } else if (kind === 14) {
      // Tight U-trap alcove + inner baffle
      const lx = cx - arm * 0.55, ty = cy - arm * 0.5;
      addH(lx, ty, arm * 1.1);
      addV(lx, ty, arm);
      addV(lx + arm * 1.1 - thick, ty, arm);
      addH(cx - arm * 0.25, cy + arm * 0.12, arm * 0.5);
      return out;
    }
    if (kind === 0) {
      // Straight horizontal
      addH(cx - arm * 0.65, cy - thick / 2, arm * 1.3);
    } else if (kind === 1) {
      // Straight vertical
      addV(cx - thick / 2, cy - arm * 0.65, arm * 1.3);
    } else if (kind === 2 || kind === 3) {
      // L-shaped corner wall (ㄱ / ㄴ / ┌ / ┘)
      const lx = cx - arm / 2, ty = cy - arm / 2;
      if (rot === 0) { addH(lx, ty, arm); addV(lx + arm - thick, ty, arm); }              // ㄱ
      else if (rot === 1) { addH(lx, ty + arm - thick, arm); addV(lx, ty, arm); }         // ㄴ
      else if (rot === 2) { addH(lx, ty, arm); addV(lx, ty, arm); }                       // ┌
      else { addH(lx, ty + arm - thick, arm); addV(lx + arm - thick, ty, arm); }          // ┘
    } else if (kind === 4) {
      // T-shaped wall (ㅜ / ㅗ / ㅓ / ㅏ)
      const lx = cx - arm / 2, ty = cy - arm / 2;
      if (rot === 0) { addH(lx, ty, arm); addV(cx - thick / 2, ty, arm * 0.85); }         // ㅜ
      else if (rot === 1) { addH(lx, ty + arm * 0.85 - thick, arm); addV(cx - thick / 2, ty, arm * 0.85); } // ㅗ
      else if (rot === 2) { addV(lx + arm * 0.85 - thick, ty, arm); addH(lx, cy - thick / 2, arm * 0.85); } // ㅓ
      else { addV(lx, ty, arm); addH(lx, cy - thick / 2, arm * 0.85); }                   // ㅏ
    } else if (kind === 5) {
      // U-shaped half-room (wide open side so player never gets trapped)
      const lx = cx - arm * 0.55, ty = cy - arm * 0.45, span = arm * 1.1, depth = arm * 0.85;
      if (rot === 0) { addH(lx, ty, span); addV(lx, ty, depth); addV(lx + span - thick, ty, depth); } // ∩
      else if (rot === 1) { addH(lx, ty + depth - thick, span); addV(lx, ty, depth); addV(lx + span - thick, ty, depth); } // ⊔
      else if (rot === 2) { addV(lx, ty, span * 0.9); addH(lx, ty, depth); addH(lx, ty + span * 0.9 - thick, depth); } // ㄷ
      else { addV(lx + depth - thick, ty, span * 0.9); addH(lx, ty, depth); addH(lx, ty + span * 0.9 - thick, depth); } // ⊐
    } else if (kind === 6) {
      // Plus (+) pillar cross
      addH(cx - arm * 0.52, cy - thick / 2, arm * 1.04);
      addV(cx - thick / 2, cy - arm * 0.52, arm * 1.04);
    } else if (kind === 7) {
      // Z / ㄹ zigzag corridor
      const s = arm * 0.52;
      if (rot % 2 === 0) {
        addH(cx - s * 1.4, cy - s, s * 1.45);
        addV(cx - thick / 2, cy - s, s * 2 + thick);
        addH(cx - thick / 2, cy + s, s * 1.45);
      } else {
        addV(cx - s, cy - s * 1.4, s * 1.45);
        addH(cx - s, cy - thick / 2, s * 2 + thick);
        addV(cx + s, cy - thick / 2, s * 1.45);
      }
    } else if (kind === 8) {
      // Double-gate corridor (narrow center doorway!)
      const gap = 86;
      const seg = arm * 0.62;
      if (rot % 2 === 0) {
        addH(cx - seg - gap / 2, cy - thick / 2, seg);
        addH(cx + gap / 2, cy - thick / 2, seg);
      } else {
        addV(cx - thick / 2, cy - seg - gap / 2, seg);
        addV(cx - thick / 2, cy + gap / 2, seg);
      }
    } else if (kind === 9) {
      // H-shaped twin-pillar hall
      const span = arm * 0.92;
      if (rot % 2 === 0) {
        addV(cx - span * 0.55, cy - span * 0.55, span * 1.1);
        addV(cx + span * 0.55 - thick, cy - span * 0.55, span * 1.1);
        addH(cx - span * 0.55, cy - thick / 2, span * 1.1);
      } else {
        addH(cx - span * 0.55, cy - span * 0.55, span * 1.1);
        addH(cx - span * 0.55, cy + span * 0.55 - thick, span * 1.1);
        addV(cx - thick / 2, cy - span * 0.55, span * 1.1);
      }
    } else if (kind === 10) {
      // 4-doorway dungeon room (all 4 sides open!)
      const hs = arm * 0.68;
      const seg = hs * 0.66;
      addH(cx - hs, cy - hs, seg); addH(cx + hs - seg, cy - hs, seg);
      addH(cx - hs, cy + hs - thick, seg); addH(cx + hs - seg, cy + hs - thick, seg);
      addV(cx - hs, cy - hs, seg); addV(cx - hs, cy + hs - seg, seg);
      addV(cx + hs - thick, cy - hs, seg); addV(cx + hs - thick, cy + hs - seg, seg);
    } else {
      // Staggered parallel barricades (cover against ranged orbs!)
      const len = arm * 0.95;
      const off = 58;
      if (rot % 2 === 0) {
        addH(cx - len * 0.72, cy - off, len);
        addH(cx - len * 0.28, cy + off - thick, len);
      } else {
        addV(cx - off, cy - len * 0.72, len);
        addV(cx + off - thick, cy - len * 0.28, len);
      }
    }
    return out;
  }
  function pushOutRect(ent, r, rect) {
    const cx = Math.max(rect.x, Math.min(ent.x, rect.x + rect.w));
    const cy = Math.max(rect.y, Math.min(ent.y, rect.y + rect.h));
    const dx = ent.x - cx;
    const dy = ent.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < r * r) {
      if (d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const push = r - d;
        ent.x += (dx / d) * push;
        ent.y += (dy / d) * push;
      } else {
        ent.y -= r;
      }
      return true;
    }
    return false;
  }
  function resolveObstacles(ent, entR, outNorm = null) {
    let hit = false;
    const gx0 = Math.floor(ent.x / OBS_CELL);
    const gy0 = Math.floor(ent.y / OBS_CELL);
    for (let gy = gy0 - 1; gy <= gy0 + 1; gy++) {
      for (let gx = gx0 - 1; gx <= gx0 + 1; gx++) {
        const ob = getCellObstacle(gx, gy);
        if (!ob) continue;
        const dx = ent.x - ob.x;
        const dy = ent.y - ob.y;
        const minD = ob.r + entR;
        const d2 = dx * dx + dy * dy;
        if (d2 < minD * minD) {
          const d = Math.sqrt(d2) || 0.01;
          const push = minD - d;
          ent.x += (dx / d) * push;
          ent.y += (dy / d) * push;
          hit = true;
          if (outNorm) { outNorm.x += dx / d; outNorm.y += dy / d; }
        }
      }
    }
    const wx0 = Math.floor(ent.x / WALL_CELL);
    const wy0 = Math.floor(ent.y / WALL_CELL);
    for (let wy = wy0 - 1; wy <= wy0 + 1; wy++) {
      for (let wx = wx0 - 1; wx <= wx0 + 1; wx++) {
        const ws = getMazeWalls(wx, wy);
        for (const w of ws) {
          const bx = ent.x, by = ent.y;
          if (pushOutRect(ent, entR, w)) {
            hit = true;
            if (outNorm) { outNorm.x += ent.x - bx; outNorm.y += ent.y - by; }
          }
        }
      }
    }
    return hit;
  }
  // === v613: 🏰 하드 맵 전환 탈출 안전장치 — 지형이 바뀐 직후 새로 생긴 벽·장애물과 겹친 플레이어를 빈 곳으로 밀어냄 ===
  let _v613HardStage = -1; // v613: 마지막으로 확인한 하드 단계 (curStageIdx)
  const V613_PLAYER_R = 15; // resolveObstacles(player, 15) 와 동일한 플레이어 반지름
  function v613WallFreeAt(x, y) {
    return !resolveObstacles({ x: x, y: y }, V613_PLAYER_R);
  }
  function pushPlayerOutOfWalls() {
    for (let pass = 0; pass < 12; pass++) {
      if (!resolveObstacles(player, V613_PLAYER_R)) return true;
    }
    // 벽 두께 안쪽 깊이 겹친 경우 resolveObstacles 는 위로만 밀어냄 → 가까운 빈 자리를 원형으로 탐색해 이동
    const sx = player.x, sy = player.y;
    for (let ring = 1; ring <= 24; ring++) {
      const rr = ring * 12;
      const steps = 8 + ring * 2;
      for (let k = 0; k < steps; k++) {
        const ang = (k / steps) * Math.PI * 2;
        const tx = sx + Math.cos(ang) * rr, ty = sy + Math.sin(ang) * rr;
        if (v613WallFreeAt(tx, ty)) { player.x = tx; player.y = ty; return true; }
      }
    }
    return false;
  }
  // === v341: wall-safe knockback (sub-stepped ≤ 4px so nothing tunnels or lands inside a wall rect) ===
  function knockbackStep(ent, entR, dx, dy) {
    const dist = Math.hypot(dx, dy);
    if (!(dist > 0.0001)) return;
    const n = Math.max(1, Math.ceil(dist / 4)); // substep ≤ 4px: can never tunnel through a 32px wall or enter a wall rect
    const sx = dx / n, sy = dy / n;
    for (let s = 0; s < n; s++) {
      const px = ent.x, py = ent.y;
      let moved = false;
      // full step first; if wedged at a corner, slide along an axis; if still stuck, stop at the last clean spot
      for (let axis = 0; axis < 3 && !moved; axis++) {
        ent.x = px + (axis !== 2 ? sx : 0);
        ent.y = py + (axis !== 1 ? sy : 0);
        let clean = false;
        for (let it = 0; it < 6; it++) {
          if (!resolveObstacles(ent, entR)) { clean = true; break; } // a push-out can nudge into a neighboring wall → re-resolve until clear
        }
        if (clean) moved = true;
      }
      if (!moved) { ent.x = px; ent.y = py; break; }
    }
  }
  // Player knockback: short ease-out impulse (~0.10s), total displacement ≈ dist px on open ground
  const PLAYER_KB_DUR = 0.10;
  let playerKbVx = 0, playerKbVy = 0, playerKbT = 0;
  function applyPlayerKnockback(dx, dy, dist) {
    const len = Math.hypot(dx, dy);
    if (!(len > 0.0001) || !(dist > 0)) return;
    const speed = (2 * dist) / PLAYER_KB_DUR; // ∫ speed·(1−t/T) dt = dist
    playerKbVx = (dx / len) * speed;
    playerKbVy = (dy / len) * speed;
    playerKbT = PLAYER_KB_DUR;
  }
  function updatePlayerKnockback(dt) {
    if (playerKbT <= 0) return;
    const step = Math.min(dt, playerKbT);
    const f = Math.max(0, (playerKbT - step * 0.5) / PLAYER_KB_DUR); // midpoint sample → exact distance at any fps
    playerKbT = Math.max(0, playerKbT - step);
    knockbackStep(player, 15, playerKbVx * f * step, playerKbVy * f * step);
    if (playerKbT <= 0) { playerKbVx = 0; playerKbVy = 0; }
  }

  // === v472: 🔥 하드(불지옥) — 보스 스킬 4종(용암 장판 · 지옥 메테오 · 화염 돌진 · 확산 불꽃 탄막) + 불티 ===
  const HARD_BOSS_SPREAD = {
    cnt:   [5, 6, 7, 8, 9, 10, 12],
    spd:   [250, 265, 280, 295, 310, 325, 345],
    cd:    [2.2, 1.9, 1.7, 1.55, 1.45, 1.35, 1.2],
  };
  function spawnHardLavaPool(x, y, r) {
    hardHazards.push({ type: "lava", x, y, r: r || 64, t: 0, warnDur: 1.0, dur: 3.0, tickCd: 0.15 });
  }
  function spawnHardMeteor(x, y, r) {
    hardHazards.push({ type: "meteor", x, y, r: r || 76, t: 0, warnDur: 1.1, boom: 0.45, ember: 1.4, exploded: false, tickCd: 0.1 });
  }
  function updateHardBoss(m, dx, dy, d, dt) {
    const stIdx = Math.max(0, Math.min(6, m.hardStage ?? 0));
    const stage = HARD_STAGES[stIdx] || HARD_STAGES[0];
    const cdMul = stage.patCdMul || 1;
    if (m.chargeState === "tele") {
      m.chargeT -= dt;
      if (m.chargeT <= 0) {
        m.chargeState = "dash";
        m.chargeT = 0.55;
        sfx.boss();
        shake = Math.max(shake, 8);
        texts.push({ x: m.x, y: m.y - 68, txt: "🔥 화염 돌진!", color: "#fb923c", life: 0.7, maxLife: 0.7, size: 15 });
      }
      return;
    }
    if (m.chargeState === "dash") {
      m.chargeT -= dt;
      m.x += m.chargeDx * 560 * dt;
      m.y += m.chargeDy * 560 * dt;
      resolveObstacles(m, m.radius);
      if (m.chargeT <= 0) { m.chargeState = "none"; m.patCd = Math.max(0.6, 2.4 * cdMul); }
      return;
    }
    // 1) 확산 불꽃 탄막 — 단계별 밀도·탄속 증가 (일반보다 촘촘)
    m.bossBoltCd = (m.bossBoltCd ?? 1.6) - dt;
    if (m.bossBoltCd <= 0 && d < 640) {
      m.bossBoltCd = Math.max(0.75, HARD_BOSS_SPREAD.cd[stIdx] * cdMul);
      const cnt = HARD_BOSS_SPREAD.cnt[stIdx];
      const spd = HARD_BOSS_SPREAD.spd[stIdx];
      const baseAng = Math.atan2(dy, dx);
      for (let bi = 0; bi < cnt; bi++) {
        const ang = baseAng + (bi - (cnt - 1) / 2) * 0.20;
        ebolts.push({ x: m.x, y: m.y - 30, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 3.2, col: stIdx >= 5 ? "#ff3b1a" : "#ff6a2a", src: m.name || "하드보스", hard: true });
      }
      sfx.whip();
    }
    // 2~4) 용암 장판 · 지옥 메테오 · 화염 돌진 — 단계별 점진 조합
    m.patCd = (m.patCd ?? 2.4) - dt;
    if (m.patCd <= 0 && d < 780) {
      const pool = [];
      if (stIdx >= 1) pool.push("lava");
      if (stIdx >= 2) pool.push("meteor");
      if (stIdx >= 4) pool.push("charge");
      if (!pool.length) { m.patCd = 1.6 * cdMul; return; }
      const pat = pool[Math.floor(Math.random() * pool.length)];
      if (pat === "lava") {
        // 용암 장판: 바닥 붉은 경고 원(1.0s) → 불길 분출(3.0s)
        m.patCd = 3.4 * cdMul;
        const cnt = stIdx >= 5 ? 4 : stIdx >= 3 ? 3 : 2;
        for (let i = 0; i < cnt; i++) {
          const ang = (i / cnt) * Math.PI * 2 + Math.random() * 0.8;
          const rr = i === 0 ? 0 : 54 + Math.random() * 46;
          spawnHardLavaPool(player.x + Math.cos(ang) * rr, player.y + Math.sin(ang) * rr, stIdx >= 5 ? 72 : 62);
        }
        texts.push({ x: m.x, y: m.y - 70, txt: "🌋 용암 장판!", color: "#ff7a1a", life: 0.8, maxLife: 0.8, size: 14 });
        sfx.boss();
      } else if (pat === "meteor") {
        // 지옥 메테오: 예고 링(1.1s) → 낙하 폭발 + 잔불 데미지
        m.patCd = 3.6 * cdMul;
        const cnt = stIdx >= 6 ? 4 : stIdx >= 4 ? 3 : 2;
        for (let i = 0; i < cnt; i++) {
          const ang = Math.random() * Math.PI * 2;
          const rr = i === 0 ? 0 : 40 + Math.random() * 76;
          spawnHardMeteor(player.x + Math.cos(ang) * rr, player.y + Math.sin(ang) * rr, stIdx >= 5 ? 84 : 72);
        }
        texts.push({ x: m.x, y: m.y - 70, txt: "☄ 지옥 메테오!", color: "#ffb020", life: 0.8, maxLife: 0.8, size: 14 });
        sfx.boss();
      } else {
        // 화염 돌진: 붉은 직선 예고(0.7s) → 고속 돌진
        m.patCd = 3.8 * cdMul;
        const ang = Math.atan2(dy, dx);
        m.chargeDx = Math.cos(ang);
        m.chargeDy = Math.sin(ang);
        m.chargeState = "tele";
        m.chargeT = 0.7;
        texts.push({ x: m.x, y: m.y - 70, txt: "⚠ 화염 돌진 준비!", color: "#fb923c", life: 0.7, maxLife: 0.7, size: 14 });
      }
    }
  }
  function updateHardHazards(dt) {
    if (!hardHazards.length) return;
    for (let i = hardHazards.length - 1; i >= 0; i--) {
      const hz = hardHazards[i];
      hz.t += dt;
      if (hz.type === "lava") {
        if (hz.t >= hz.warnDur) {
          hz.tickCd -= dt;
          if (hz.tickCd <= 0 && nokDashInvuln <= 0 && nokGaleTimer <= 0 && Math.hypot(player.x - hz.x, player.y - hz.y) <= hz.r) { // v586: 바람의 질주 중에는 용암 장판도 무효
            hz.tickCd = 0.6;
            const d = hitDmg(1.0);
            hp = Math.max(0, Math.round((hp - d) * 100) / 100);
            player.hurtFlash = Math.max(player.hurtFlash, 0.25);
            texts.push({ x: player.x, y: player.y - 42, txt: `-${d} 🔥`, color: "#fb923c", life: 0.6, maxLife: 0.6, size: 14 });
            lastDamageSource = "용암 장판";
            runHitsTaken++;
            sfx.hurt();
            if (hp <= 0) { if (handleFatalHit()) return; }
          }
        }
        if (hz.t >= hz.warnDur + hz.dur) hardHazards.splice(i, 1);
      } else if (hz.type === "meteor") {
        if (!hz.exploded && hz.t >= hz.warnDur) {
          hz.exploded = true;
          shake = Math.max(shake, 10);
          sfx.boss();
          pops.push({ ring: true, x: hz.x, y: hz.y, r: 10, maxR: hz.r * 1.3, life: 0.42, maxLife: 0.42, color: "#ffb020" });
          if (nokDashInvuln <= 0 && nokGaleTimer <= 0 && Math.hypot(player.x - hz.x, player.y - hz.y) <= hz.r) { // v586: 바람의 질주 중에는 메테오도 무효
            const d = hitDmg(1.5);
            hp = Math.max(0, Math.round((hp - d) * 100) / 100);
            player.hurtFlash = Math.max(player.hurtFlash, 0.3);
            texts.push({ x: player.x, y: player.y - 42, txt: `-${d} ☄`, color: "#ffb020", life: 0.65, maxLife: 0.65, size: 15 });
            lastDamageSource = "지옥 메테오";
            runHitsTaken++;
            sfx.hurt();
            if (hp <= 0) { if (handleFatalHit()) return; }
          }
        }
        // 잔불(ember) 지속 피해
        if (hz.exploded && hz.t < hz.warnDur + hz.boom + hz.ember) {
          if (hz.t >= hz.warnDur + hz.boom) {
            hz.tickCd -= dt;
            if (hz.tickCd <= 0 && nokDashInvuln <= 0 && nokGaleTimer <= 0 && Math.hypot(player.x - hz.x, player.y - hz.y) <= hz.r * 0.85) { // v586: 바람의 질주 중에는 잔불도 무효
              hz.tickCd = 0.55;
              const d = hitDmg(0.5);
              hp = Math.max(0, Math.round((hp - d) * 100) / 100);
              texts.push({ x: player.x, y: player.y - 42, txt: `-${d} 🔥`, color: "#fb923c", life: 0.5, maxLife: 0.5, size: 13 });
              lastDamageSource = "잔불";
              if (hp <= 0) { if (handleFatalHit()) return; }
            }
          }
        }
        if (hz.t >= hz.warnDur + hz.boom + hz.ember) hardHazards.splice(i, 1);
      }
    }
  }

  // === v530: 🐠 수족관 컬렉션 옵션 '피해반사' — 피격 시 확률 발동 (일반 / 일반 8-14 / 집사 전용 · 랭크는 aqReflectChance()가 0)
  //   확률·방식은 ws-core.js 상단 단일 상수(AQ_REFLECT_PER_FISH · AQ_REFLECT_PER_ITEM · AQ_REFLECT_MODE · AQ_REFLECT_BOSS_DMG)만 참조.
  //   일반 몹: 즉사 (8-14 하드 몹은 HP 1 감소 후 0이면 처치 · 기존 블랙홀/홀리크로스 처치 규칙과 동일)
  //   보스: 안전한 소량 고정 피해(AQ_REFLECT_BOSS_DMG) + '↩ 반사!' 텍스트
  function aquariumReflectStrike(m) {
    if (!m || m.isGoblin) return false;
    if (typeof aqReflectChance !== "function") return false;
    const chance = aqReflectChance();
    if (!(chance > 0)) return false;
    if (Math.random() >= chance) return false;
    const mx = m.x, my = m.y;
    pops.push({ ring: true, x: mx, y: my - 14, r: 6, maxR: 46, life: 0.32, maxLife: 0.32, color: "#38bdf8" });
    pops.push({ ring: true, x: mx, y: my - 14, r: 3, maxR: 26, life: 0.24, maxLife: 0.24, color: "#e0f2fe" });
    if (m.isBoss) {
      const d = Math.max(1, Math.round(Number(AQ_REFLECT_BOSS_DMG) || 5));
      m.hp -= d;
      m.hitFlash = Math.max(m.hitFlash || 0, 0.15);
      texts.push({ x: mx, y: my - 46, txt: `↩ 반사! -${d}`, color: "#7dd3fc", life: 0.85, maxLife: 0.85, size: 14 });
      if (m.hp <= 0) {
        const bi = mobs.indexOf(m);
        if (bi >= 0) {
          mobs.splice(bi, 1);
          kills++;
          try { kidsRandomCatCapture(mx, my); } catch (e) {} // v534: 🐾 집사 모드 랜덤 고양이 포획 (1/5,000 · 집사 전용 가드)
          texts.push({ x: mx, y: my - 34, txt: m.isFinal ? "CLEAR!" : "보스 격파!", color: "#fef08a", life: 1.0, maxLife: 1.0, size: 17 });
          if (m.isFinal) {
            mode = "clearing";
            clearingTimer = 2.0;
            joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
            shake = 12;
            sfx.clear();
            texts.push({ x: player.x, y: player.y - 52, txt: "CLEAR!", color: "#fef08a", life: 2.0, maxLife: 2.0, size: 28 });
          } else {
            addExp(m.exp);
            bossKills = Math.min(6, bossKills + 1);
            lastBossTime = Math.round(elapsed * 10) / 10;
            pendingBossRewards++;
            if (bossDelayTimer <= 0) bossDelayTimer = 1.1;
            sfx.lvup();
            texts.push({ x: player.x, y: player.y - 60, txt: "BOSS CLEAR!", color: "#fde047", life: 1.2, maxLife: 1.2, size: 22 });
            pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 88, life: 0.55, maxLife: 0.55, color: "#fde047" });
          }
        }
      }
      return true;
    }
    // 8-14 하드 일반 몹: 랜덤 HP 1 감소 → 0일 때만 처치
    if (isHardModeActive() && m.hp > 1) {
      m.hp -= 1;
      m.hitFlash = Math.max(m.hitFlash || 0, 0.15);
      texts.push({ x: mx, y: my - 42, txt: "↩ 반사!", color: "#7dd3fc", life: 0.85, maxLife: 0.85, size: 14 });
      return true;
    }
    // 일반 몹 즉사 (일반 · 집사 모드 — 집사 모드 일반 고양이도 hp 1) · 킬·경험치·드랍은 기존 블랙홀 처치 규칙과 동일
    const idx = mobs.indexOf(m);
    if (idx < 0) return true;
    mobs.splice(idx, 1);
    kills++;
    try { kidsRandomCatCapture(mx, my); } catch (e) {} // v534: 🐾 집사 모드 랜덤 고양이 포획 (1/5,000 · 집사 전용 가드)
    addExp(m.exp);
    texts.push({ x: mx, y: my - 42, txt: "↩ 반사!", color: "#7dd3fc", life: 0.85, maxLife: 0.85, size: 15 });
    const bgr = Math.random();
    if (!isKidsModeActive() && bgr < 0.000111) {
      const tr = bgr < 0.000001 ? 5 : (bgr < 0.000011 ? 4 : 3);
      const sl = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
      const tObj = TU_TIERS[tr] || TU_TIERS[3];
      drops.push({ type: "gear", slotId: sl.id, slotName: sl.name, tier: tr, x: mx, y: my + 6, bob: Math.random() * 6.28 });
      texts.push({ x: mx, y: my - 48, txt: `✨ [${tObj.name}] ${sl.name}!`, color: tObj.color, life: 1.6, maxLife: 1.6, size: 14 });
    }
    if (Math.random() < (isKidsModeActive() ? 0.10 : 0.05)) {
      const gSt = Math.min(5, curStageIdx());
      const gRanges = [[140, 280], [252, 420], [350, 560], [448, 700], [560, 910], [700, 1120]];
      const [glo, ghi] = gRanges[gSt];
      const gamt = Math.round((glo + Math.random() * (ghi - glo)) * goldMul());
      trimDrops(56);
      drops.push({ type: "gold", amt: gamt, x: mx, y: my, bob: Math.random() * 6.28 });
    }
    if (!isKidsModeActive() && Math.random() < 0.04) {
      const stIdx = Math.min(5, curStageIdx());
      const fRanges = [[16, 33], [23, 39], [28, 49], [33, 61], [39, 67], [49, 77]];
      const [flo, fhi] = fRanges[stIdx];
      const famt = flo + Math.floor(Math.random() * (fhi - flo + 1));
      trimDrops(56);
      drops.push({ type: "frag", amt: famt, x: mx, y: my, bob: Math.random() * 6.28 });
    }
    return true;
  }
  function update(dt) {
    // v613: 🏰 하드 맵 전환(보스 처치로 지형 변경) 감지 → 새로 생긴 벽과 겹친 플레이어를 안전한 곳으로 밀어냄 (모든 보스 처치 경로 공통 1곳)
    if (isHardModeActive()) {
      const _hStage = curStageIdx();
      if (_hStage !== _v613HardStage) { _v613HardStage = _hStage; pushPlayerOutOfWalls(); }
    } else if (_v613HardStage !== -1) {
      _v613HardStage = -1;
    }
    elapsed += dt;
    // Boss spawn check (3, 6, 9, 12, 15 min) — v402: 자녀 모드는 아기 맹수 4종 + 시조의 고양이 스케줄 · v472: 하드는 지옥 보스 7종
    const _bossSch = curBossSchedule();
    if (bossIdx < _bossSch.length && elapsed >= _bossSch[bossIdx].time) {
      spawnBoss(_bossSch[bossIdx]);
      bossIdx++;
    }

    // Player movement
    let mx = joy.dx, my = joy.dy;
    if (keys.w || keys.arrowup) my -= 1;
    if (keys.s || keys.arrowdown) my += 1;
    if (keys.a || keys.arrowleft) mx -= 1;
    if (keys.d || keys.arrowright) mx += 1;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    if (len > 0.08 && !(nokDashT > 0)) {
      const _slLv = gLv("time_slow");
      const _mySlowPct = (window._slowOn && _slLv > 0 && hp > 2) ? (50 + Math.round(((Math.max(1, _slLv) - 1) / 9) * 10)) : 0;
      const sp = moveSpeed() * (1 - _mySlowPct / 100) * ((nokGaleTimer > 0) ? NOK_GALE_SPEED_MUL : 1); // v586: 🪶 바람의 질주 중 이동속도 2배
      player.x += mx * sp * dt;
      player.y += my * sp * dt;
      resolveObstacles(player, 15);
      if (Math.abs(mx) > 0.15 && player.castAnim <= 0) player.facing = mx >= 0 ? 1 : -1;
      player.walkBob += dt * 13;
    }
    // v341: 피격 넉백 임펄스 (짧은 감속 이동 · 벽/장애물 충돌 안전)
    updatePlayerKnockback(dt);
    // v583: 🪶 녹 '깃털 스텝' 대쉬 — ease-out 180px 슬라이드 (벽/장애물 안전 서브스텝) + 시안-화이트·골드 깃털 잔상
    if (nokDashInvuln > 0) nokDashInvuln = Math.max(0, nokDashInvuln - dt);
    if (isNokChar() && !isKidsModeActive()) updateNokSkills(dt); // v586: 🪶 녹 전용 스킬 8종 타이머·연출 업데이트
    if (nokEvapFlash > 0) nokEvapFlash = Math.max(0, nokEvapFlash - dt);
    if (nokDashT > 0) {
      const _dStep = Math.min(dt, nokDashT);
      const _dF = Math.max(0, (nokDashT - _dStep * 0.5) / nokDashDur); // midpoint ease-out → ∫ = 180px
      const _dV0 = (2 * NOK_DASH_DIST) / nokDashDur;
      knockbackStep(player, 15, nokDashVx * _dV0 * _dF * _dStep, nokDashVy * _dV0 * _dF * _dStep);
      nokDashT = Math.max(0, nokDashT - _dStep);
      nokDashTrailEmit -= dt;
      if (nokDashTrailEmit <= 0 || nokDashT <= 0) {
        nokDashTrailEmit = 0.022;
        nokDashTrail.push({ x: player.x, y: player.y, facing: player.facing, t: NOK_DASH_TRAIL_LIFE, maxT: NOK_DASH_TRAIL_LIFE, rot: (Math.random() - 0.5) * 0.9, gold: Math.random() < 0.4 });
        while (nokDashTrail.length > NOK_DASH_TRAIL_MAX) nokDashTrail.shift();
      }
    }
    if (nokDashTrail.length) {
      for (let ti = nokDashTrail.length - 1; ti >= 0; ti--) {
        nokDashTrail[ti].t -= dt;
        if (nokDashTrail[ti].t <= 0) nokDashTrail.splice(ti, 1);
      }
    }

    // v352: 길고양이 (일반 평균 1/40분 = 1/2400초 · 랭크 2배 = 1/1200초) & 희귀 용품 (일반 1/400분 = 1/24000초 · 랭크 2배 = 1/12000초 · 최대 1)
    if (isCatSpawnAllowed()) {
      const catSpawnMul = (isRankedRulesActive() ? 2 : 1) * (1 + blessCLv() * 0.10); // v452: 🐾 고양이의 가호 +10%/lv (Lv.10 = 2배) · 랭크는 blessCLv() === 0
      if (!strayCat && Math.random() < (dt * catSpawnMul) / 2400) spawnStrayCat();
      if (!rareItem && Math.random() < (dt * catSpawnMul) / 24000) spawnRareCatItem();
    }
    // v343: 길고양이 터치 → 일시정지 + 구조 모달 / 고양이 용품 터치 → 즉시 획득
    if (strayCat) {
      strayCat.bob += dt * 2.2;
      if (Math.hypot(player.x - strayCat.x, player.y - strayCat.y) < 40) {
        openCatRescueModal();
        return;
      }
    }
    if (rareItem) {
      rareItem.bob += dt * 2.2;
      if (Math.hypot(player.x - rareItem.x, player.y - rareItem.y) < 38) {
        collectRareCatItem(rareItem);
      }
    }

    // Base HP regen (+0.01/s) + Meditation (+0.01 * Lv/s) + Archangel Wing (+0.025 * Lv/s when not invuln) + v343 고양이 임시보호소 buff (일반·자녀 적용 · 랭크 제외)
    if (hp > 0 && hp < maxHp) {
      const palBaseRegen = (!isKidsModeActive() && isPaladinChar()) ? PALADIN_BASE_REGEN : 0; // v476: 🛡️ 꿀밍 기본 체력 재생 +0.3/초 (마법사·집사 0)
      const passiveRegen = 0.01 + gLv("meditation") * 0.01 + palBaseRegen;
      const wingRegen = (gLv("angel_wing") > 0 && invuln <= 0 && !(!isKidsModeActive() && isPaladinChar()) && !(!isKidsModeActive() && isNokChar())) ? 0.025 * gLv("angel_wing") : 0; // v474: 꿀밍 angel_wing은 '성광의 반발' → 날개 재생 0 (메디테이션·보호소 재생은 유지) · v586: 🪶 녹 angel_wing은 '깃털 거두기' → 날개 재생 0
      const shelterRegen = catRegenBonus();
      hp = Math.min(maxHp, hp + (passiveRegen + wingRegen + shelterRegen) * dt);
    }
    const slowBtn = document.getElementById("slowToggleBtn");
    if (slowBtn) {
      const hasSlow = gLv("time_slow") > 0;
      const _slowRow = document.getElementById("slowRow");
      // v474: 🛡️ 꿀밍 — time_slow는 패시브 '성광의 장벽' → 타임 슬로우 버튼(#slowRow)·HP 소모 완전 비활성 (대신 #palBarrierRow 배지)
      const _palNoSlow = (!isKidsModeActive() && isPaladinChar()) || (!isKidsModeActive() && isNokChar()); // v586: 🪶 녹 time_slow는 '날개 올가미' 액티브 → 타임 슬로우 토글 버튼 비활성
      if (_slowRow) _slowRow.style.display = (hasSlow && !_palNoSlow) ? "flex" : "none";
      if (hasSlow && !_palNoSlow) {
        const cd = window._slowCd || 0;
        if (window._slowOn) {
          slowBtn.innerHTML = `<span>⏳ 발동 중</span>`;
          slowBtn.style.background = "linear-gradient(180deg,#a16207,#422006)";
          slowBtn.style.color = "#fef9c3";
          slowBtn.style.borderColor = "#fef08a";
          slowBtn.style.opacity = "1";
          slowBtn.style.boxShadow = "0 0 16px rgba(253,224,71,0.92)";
          setFabCdBar(slowBtn, 0); // v602: ⏳ 발동 중(활성 하이라이트)에는 쿨타임 게이지 없음
        } else if (cd > 0) {
          slowBtn.innerHTML = `<span>⏳ ${cd.toFixed(1)}s</span>`;
          slowBtn.style.background = "linear-gradient(180deg,#1e293b,#0f172a)";
          slowBtn.style.color = "#94a3b8";
          slowBtn.style.borderColor = "#475569";
          slowBtn.style.opacity = "0.78";
          slowBtn.style.boxShadow = "0 2px 6px rgba(0,0,0,0.45)";
          setFabCdBar(slowBtn, cd, 5.0); // v602: ⏳ 슬로우 버튼 왼쪽→오른쪽 쿨타임 게이지 (고정 5초 쿨 · 남은 초 → 0%에서 100%로)
        } else {
          slowBtn.innerHTML = isKidsModeActive() ? `<span>⏳ 간식타임</span>` : `<span>⏳ 슬로우</span>`;
          slowBtn.style.background = "linear-gradient(180deg,#422006,#1c1004)";
          slowBtn.style.color = "#fde047";
          slowBtn.style.borderColor = "#eab308";
          slowBtn.style.opacity = hp > 2 ? "1" : "0.55";
          slowBtn.style.boxShadow = "0 4px 12px rgba(0,0,0,0.55)";
          setFabCdBar(slowBtn, 0);
        }
      } else {
        setFabCdBar(slowBtn, 0);
      }
    }
    if ((window._slowCd || 0) > 0) window._slowCd = Math.max(0, window._slowCd - dt);
    if (window._slowOn && hp <= 2) {
      window._slowOn = false;
      window._slowCd = 5.0;
      showToast("⏳ HP 2 이하 — 자동 해제! (5초 쿨)");
    }
    const slowActive = !!(!isKidsModeActive() && !isPaladinChar() && !isNokChar() && window._slowOn && gLv("time_slow") > 0 && hp > 2) || !!(isKidsModeActive() && window._slowOn && gLv("time_slow") > 0 && hp > 2); // v474: 꿀밍은 타임 슬로우 비활성 · v586: 🪶 녹도 타임 슬로우 비활성(날개 올가미)

    if (slowActive) {
      hp = Math.max(2, hp - hp * 0.30 * dt);
      if (hp <= 2) {
        window._slowOn = false;
        window._slowCd = 5.0;
        showToast("⏳ HP 2 이하 — 자동 해제! (5초 쿨)");
      }
    }
    const slowPct = 70 + Math.round(((Math.max(1, gLv("time_slow")) - 1) / 9) * 20);
    const sDt = slowActive ? dt * (1 - slowPct / 100) : dt; // Lv.1 70% -> Lv.10 90% slow!
    // Pick up dropped Talisman Fragments & red Skill Books (Telekinesis pulls them in!)
    const pr = pickupRadius();
    for (let i = drops.length - 1; i >= 0; i--) {
      const dr = drops[i];
      const dd = Math.hypot(player.x - dr.x, player.y - dr.y);
      if (dd < pr && dd > 28) {
        dr.x += ((player.x - dr.x) / dd) * 280 * dt;
        dr.y += ((player.y - dr.y) / dd) * 280 * dt;
      }
      if (dd < 36) {
        drops.splice(i, 1);
        if (dr.type === "gold") {
          const gamt = dr.amt || 10;
          runGold += gamt;
          texts.push({ x: player.x, y: player.y - 34, txt: `+${gamt.toLocaleString()}G`, color: "#fde047", life: 0.5, maxLife: 0.5, size: 12.5 });
        } else if (dr.type === "frag") {
          const amt = dr.amt || 1;
          talismanFrags += amt;
          texts.push({ x: player.x, y: player.y - 42, txt: `조각 +${amt}`, color: "#4ade80", life: 0.55, maxLife: 0.55, size: 13 });
        } else if (dr.type === "chest") {
          pendingChests++;
          if (chestDelayTimer <= 0) chestDelayTimer = 1.1;
          sfx.lvup();
          texts.push({ x: player.x, y: player.y - 54, txt: "보물상자!", color: "#fde047", life: 1.15, maxLife: 1.15, size: 20 });
          pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 78, life: 0.5, maxLife: 0.5, color: "#fde047" });
        } else if (dr.type === "gear") {
          const tObj = TU_TIERS[dr.tier] || TU_TIERS[0];
          const sObj = EQUIP_SLOTS.find(s => s.id === dr.slotId) || { name: dr.slotName || "장비" };
          addInv(dr.slotId, dr.tier, 1);
          saveMetaLocal();
          if (typeof pushCloudMeta === "function") pushCloudMeta();
          if (typeof recordLootRank === "function") recordLootRank(sObj.name, dr.tier, dr.src || "드랍");
          sfx.taliOk();
          texts.push({ x: player.x, y: player.y - 48, txt: `[${tObj.name}] ${sObj.name} 획득!`, color: tObj.color, life: 1.4, maxLife: 1.4, size: 15 });
          gearDelayQueue.push({ timer: 1.1, tObj, sObj });
        } else {
          sfx.taliOk();
          const availSkills = UPGRADES.filter(u => u.kind === "skill" && gLv(u.id) < gMaxLv(u));
          if (availSkills.length) {
            pendingSkillBooks++;
            if (lvDelayTimer <= 0) lvDelayTimer = 1.1;
            texts.push({ x: player.x, y: player.y - 50, txt: "스킬북!", color: "#fca5a5", life: 1.15, maxLife: 1.15, size: 17 });
          }
          texts.push({ x: player.x, y: player.y - 46, txt: "스킬북!", color: "#fca5a5", life: 0.85, maxLife: 0.85, size: 15 });
        }
        syncHUD();
      }
    }

    // Pick up dropped Clear White Potions (+1 HP, Telekinesis pulls them in!)
    for (let i = potions.length - 1; i >= 0; i--) {
      const pt = potions[i];
      const pd = Math.hypot(player.x - pt.x, player.y - pt.y);
      if (pd < pr && pd > 28) {
        pt.x += ((player.x - pt.x) / pd) * 280 * dt;
        pt.y += ((player.y - pt.y) / pd) * 280 * dt;
      }
      if (pd < 34) {
        potions.splice(i, 1);
        if (hp < maxHp) {
          hp++;
          texts.push({ x: player.x, y: player.y - 48, txt: "HP +1", color: "#e0f2fe", life: 0.85, maxLife: 0.85, size: 18 });
        } else {
          texts.push({ x: player.x, y: player.y - 48, txt: "MAX HP", color: "#cbd5e1", life: 0.65, maxLife: 0.65, size: 14 });
        }
        sfx.taliOk();
        syncHUD();
      }
    }

    // Timers
    if (invuln > 0) invuln = Math.max(0, invuln - dt);
    if (kingTuCd > 0) kingTuCd = Math.max(0, kingTuCd - dt);
    if (sigSpellCd > 0) sigSpellCd = Math.max(0, sigSpellCd - dt);
    if (stopTimer > 0) stopTimer = Math.max(0, stopTimer - dt);
    if (mirrorTimer > 0) mirrorTimer = Math.max(0, mirrorTimer - dt);
    if (redSeaCd > 0) redSeaCd = Math.max(0, redSeaCd - dt);
    if (titanCd > 0) titanCd = Math.max(0, titanCd - dt);
    if (titanTimer > 0) {
      titanTimer = Math.max(0, titanTimer - dt);
      if (hp > 0 && hp < maxHp) hp = Math.min(maxHp, hp + (1.0 / TITAN_DUR) * dt);
    }
    // === v474: 🛡️ 꿀밍(성기사) 전용 리워크 타이머 (다른 캐릭·집사 모드는 절대 실행되지 않음) ===
    if (palRepelFlash > 0) palRepelFlash = Math.max(0, palRepelFlash - dt);
    if (palBarrierFlash > 0) palBarrierFlash = Math.max(0, palBarrierFlash - dt);
    // Lv.50 '성광의 장벽' — 깨진 스택별 5초 → 0 자동 복구
    if (palBarrierTimers.length) {
      for (let bi = palBarrierTimers.length - 1; bi >= 0; bi--) {
        palBarrierTimers[bi] -= dt;
        if (palBarrierTimers[bi] <= 0) palBarrierTimers.splice(bi, 1);
      }
    }
    // Lv.70 '빛의 환영' — 8초 지속 · 황금 잔상 스폰(0.08초 간격) 및 페이드아웃
    if (palPhantomTimer > 0) {
      palPhantomTimer = Math.max(0, palPhantomTimer - dt);
      palPhantomEmit -= dt;
      if (palPhantomEmit <= 0) {
        palPhantomEmit = 0.12;
        const _lt = palPhantomTrail[palPhantomTrail.length - 1];
        if (!_lt || Math.hypot(player.x - _lt.x, player.y - _lt.y) > 5) {   // 이동한 위치에만 잔상 스폰 (정지 중 같은 자리 중복 방지 → 남은 잔상이 유지됨)
          palPhantomTrail.push({ x: player.x, y: player.y, facing: player.facing, t: 1.1, maxT: 1.1 });
          if (palPhantomTrail.length > 5) palPhantomTrail.shift();
        }
      }
    }
    if (palPhantomTrail.length) {
      for (let ti = palPhantomTrail.length - 1; ti >= 0; ti--) {
        palPhantomTrail[ti].t -= dt;
        if (palPhantomTrail[ti].t <= 0) palPhantomTrail.splice(ti, 1);
      }
    }
    // v572: 성광의 반발 궤적 잔상 페이드아웃 (0.32초)
    if (palRepelTrails.length) {
      for (let ti = palRepelTrails.length - 1; ti >= 0; ti--) {
        palRepelTrails[ti].life -= dt;
        if (palRepelTrails[ti].life <= 0) palRepelTrails.splice(ti, 1);
      }
    }
    // v478: Lv.40 전설 '성광의 반발' — 0.5초마다 결계(190px) 안 일반 몹 11~30% 확률 넉백(160px · 재넉백 쿨 3초) + 보스 고정 성광 피해
    if (!isKidsModeActive() && isPaladinChar() && gLv("angel_wing") > 0) {
      palRepelTickCd -= dt;
      if (palRepelTickCd <= 0) {
        palRepelTickCd += PALADIN_REPEL_INTERVAL;
        if (palRepelTickCd <= 0) palRepelTickCd = PALADIN_REPEL_INTERVAL;
        const _rLv = gLv("angel_wing");
        const _rProb = (10 + _rLv) * 0.01;                            // v478: Lv.1 11% → Lv.20 30%
        const _rBossDmg = +((_rLv * PALADIN_REPEL_BOSS_PER_LV) * (1 + blessLv() * 0.1)).toFixed(2); // Lv.1 0.4 → Lv.20 8.0 (× 파괴의 가호)
        let _repelPlayedInTick = false;   // v572: 0.5초 틱당 성광 반발 효과음 최대 1회
        let _repelTxtCount = 0;           // v572: 틱당 금빛 '반발!' 텍스트 최대 2개
        for (let ri = mobs.length - 1; ri >= 0; ri--) {
          const m = mobs[ri];
          if (m.isGoblin) continue;
          const rdx = m.x - player.x, rdy = m.y - player.y;
          const rd = Math.hypot(rdx, rdy) || 1;
          if (rd > PALADIN_WARD_RADIUS) continue;
          if (m.isBoss) {
            // 보스: 넉백 면역 → 고정 성광 도트딜 + 작은 황금 데미지 텍스트
            m.hp -= _rBossDmg;
            m.hitFlash = Math.max(m.hitFlash || 0, 0.12);
            texts.push({ x: m.x + (Math.random() - 0.5) * 16, y: m.y - 44, txt: `-${_rBossDmg}`, color: "#fde047", life: 0.5, maxLife: 0.5, size: 12.5 });
            if (m.hp <= 0) {
              const mx = m.x, my = m.y;
              mobs.splice(ri, 1);
              kills++;
              try { kidsRandomCatCapture(mx, my); } catch (e) {} // v534: 🐾 집사 모드 랜덤 고양이 포획 (1/5,000 · 집사 전용 가드)
              texts.push({ x: mx, y: my - 34, txt: m.isFinal ? "CLEAR!" : "보스 격파!", color: "#fef08a", life: 1.0, maxLife: 1.0, size: 17 });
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
              bossKills = Math.min(6, bossKills + 1);
              lastBossTime = Math.round(elapsed * 10) / 10;
              pendingBossRewards++;
              if (bossDelayTimer <= 0) bossDelayTimer = 1.1;
              sfx.lvup();
              texts.push({ x: player.x, y: player.y - 60, txt: "BOSS CLEAR!", color: "#fde047", life: 1.2, maxLife: 1.2, size: 22 });
              pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 88, life: 0.55, maxLife: 0.55, color: "#fde047" });
            }
            continue;
          }
          if ((m.kbCd || 0) > 0) continue;                            // 재넉백 쿨 3초
          if (Math.random() < _rProb) {
            const ox = m.x, oy = m.y;
            const nx = rdx / rd, ny = rdy / rd;
            // v572: 순간이동 제거 → 0.28초 ease-out 물리 넉백 (∫ speed·(1−t/T) dt = 160px · 실제 이동은 몹 루프에서 벽 안전 서브스텝으로 처리)
            m.kbDur = PALADIN_REPEL_KB_DUR;
            m.kbT = PALADIN_REPEL_KB_DUR;
            const _rSpd = (2 * PALADIN_REPEL_RADIUS) / PALADIN_REPEL_KB_DUR;
            m.kbVx = nx * _rSpd;
            m.kbVy = ny * _rSpd;
            m.kbOriginX = ox; m.kbOriginY = oy;
            m.kbPrevX = ox; m.kbPrevY = oy;
            m.kbTrailEmit = 0;
            m.kbCd = PALADIN_REPEL_KBCD;
            pops.push({ ring: true, x: ox, y: oy - 14, r: 6, maxR: 48, life: 0.28, maxLife: 0.28, color: "#fde047" });
            pops.push({ ring: true, x: ox, y: oy - 14, r: 3, maxR: 26, life: 0.2, maxLife: 0.2, color: "#fffbeb" });
            palRepelFlash = PALADIN_REPEL_FLASH;
            // v572: 날아간 궤적 — 출발점 금빛 발광 잔상 (상한 120개)
            palRepelTrails.push({ x: ox, y: oy - 14, px: ox, py: oy - 14, life: PALADIN_REPEL_TRAIL_LIFE, maxLife: PALADIN_REPEL_TRAIL_LIFE });
            while (palRepelTrails.length > PALADIN_REPEL_TRAIL_MAX) palRepelTrails.shift();
            // v572: 성광 충격파 효과음 — 0.5초 틱당 최대 1회만 재생
            if (!_repelPlayedInTick) { _repelPlayedInTick = true; sfxPalRepel(); }
            // v572: 금빛 '반발!' 플로팅 텍스트 — 틱당 최대 2개 (KO/EN)
            if (_repelTxtCount < PALADIN_REPEL_TXT_MAX) {
              _repelTxtCount++;
              texts.push({ x: ox, y: oy - 42, txt: T("반발!", "REPEL!"), color: "#fde047", life: 0.62, maxLife: 0.62, size: 15 });
            }
          }
        }
      }
    }
    if (redSeaCross) {
      redSeaCross.t += dt;
      redSeaCross.x = player.x;
      redSeaCross.y = player.y - 10;
      redSeaTimer = Math.max(0, redSeaCross.dur - redSeaCross.t);
      const _prog = Math.min(1, redSeaCross.t / redSeaCross.dur);
      const _openEase = Math.pow(_prog, 1.25);
      redSeaCross.curHw = 5 + (240 - 5) * _openEase;
      const cx = redSeaCross.x, cy = redSeaCross.y, hw = redSeaCross.curHw;
      const reach = 560;
      const _palHolyCross = !isKidsModeActive() && isPaladinChar(); // v480: 꿀밍 전용 홀리 크로스 (마법사 3캐릭·집사 모드 100% 무변경)
      if (!_palHolyCross) {
        for (const m of mobs) {
          if (m.isBoss || m.isGoblin) continue;
          const dx = m.x - cx, dy = m.y - cy;
          if (Math.abs(dy) < hw && Math.abs(dx) < reach) {
            const signY = dy >= 0 ? 1 : -1;
            m.y += signY * (hw + 14 - Math.abs(dy)) * Math.min(1, dt * 14);
          } else if (Math.abs(dx) < hw && Math.abs(dy) < reach) {
            const signX = dx >= 0 ? 1 : -1;
            m.x += signX * (hw + 14 - Math.abs(dx)) * Math.min(1, dt * 14);
          }
        }
      }
      for (let i = ebolts.length - 1; i >= 0; i--) {
        const eb = ebolts[i];
        const dx = eb.x - cx, dy = eb.y - cy;
        if ((Math.abs(dy) < hw && Math.abs(dx) < reach) || (Math.abs(dx) < hw && Math.abs(dy) < reach)) {
          pops.push({ ring: true, x: eb.x, y: eb.y, r: 2, maxR: 16, life: 0.16, maxLife: 0.16, color: "#f9a8d4" });
          ebolts.splice(i, 1);
        }
      }
      if (_palHolyCross && redSeaCross.t < redSeaCross.dur) {
        // v480: 🌟 꿀밍 홀리 크로스 — 밀치기 없음 · 0.5초마다(첫 프레임 즉시 1틱 → 총 6회) 십자가 영역(+모양) 안 몹 즉사(하드 1HP 감소) + 보스 100×파괴의 가호 피해
        palCrossTickCd -= dt;
        if (palCrossTickCd <= 0) {
          palCrossTickCd += 0.5;
          if (palCrossTickCd <= 0) palCrossTickCd = 0.5;
          const _hcBossDmg = Math.round(100 * (1 + blessLv() * 0.1) * 10) / 10; // 100 × 파괴의 가호 (6회 = 총 600 × 가호)
          for (let mi = mobs.length - 1; mi >= 0; mi--) {
            const m = mobs[mi];
            if (m.isGoblin) continue;
            const mdx = m.x - cx, mdy = m.y - cy;
            if (!((Math.abs(mdy) < hw && Math.abs(mdx) < reach) || (Math.abs(mdx) < hw && Math.abs(mdy) < reach))) continue;
            if (m.isBoss) {
              m.hp -= _hcBossDmg;
              m.hitFlash = Math.max(m.hitFlash || 0, 0.15);
              texts.push({ x: m.x + (Math.random() - 0.5) * 16, y: m.y - 44, txt: `-${_hcBossDmg}`, color: "#fde047", life: 0.55, maxLife: 0.55, size: 14 });
              if (m.hp <= 0) {
                const mx = m.x, my = m.y;
                mobs.splice(mi, 1);
                kills++;
                try { kidsRandomCatCapture(mx, my); } catch (e) {} // v534: 🐾 집사 모드 랜덤 고양이 포획 (1/5,000 · 집사 전용 가드)
                texts.push({ x: mx, y: my - 34, txt: m.isFinal ? "CLEAR!" : "보스 격파!", color: "#fef08a", life: 1.0, maxLife: 1.0, size: 17 });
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
                bossKills = Math.min(6, bossKills + 1);
                lastBossTime = Math.round(elapsed * 10) / 10;
                pendingBossRewards++;
                if (bossDelayTimer <= 0) bossDelayTimer = 1.1;
                sfx.lvup();
                texts.push({ x: player.x, y: player.y - 60, txt: "BOSS CLEAR!", color: "#fde047", life: 1.2, maxLife: 1.2, size: 22 });
                pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 88, life: 0.55, maxLife: 0.55, color: "#fde047" });
              }
              continue;
            }
            if (isHardModeActive() && m.hp > 1) {
              m.hp -= 1;
              m.hitFlash = 0.12;
              continue;
            }
            // 즉시 처치 — 기존 black_hole / red_sea 처치 로직과 동일 (킬·경험치·드랍)
            const mx = m.x, my = m.y;
            mobs.splice(mi, 1);
            kills++;
            try { kidsRandomCatCapture(mx, my); } catch (e) {} // v534: 🐾 집사 모드 랜덤 고양이 포획 (1/5,000 · 집사 전용 가드)
            addExp(m.exp);
            pops.push({ ring: true, x: mx, y: my - 14, r: 5, maxR: 30, life: 0.22, maxLife: 0.22, color: "#fde047" });
            const bgr = Math.random();
            if (bgr < 0.000111) {
              const tr = bgr < 0.000001 ? 5 : (bgr < 0.000011 ? 4 : 3);
              const sl = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
              const tObj = TU_TIERS[tr] || TU_TIERS[3];
              drops.push({ type: "gear", slotId: sl.id, slotName: sl.name, tier: tr, x: mx, y: my + 6, bob: Math.random() * 6.28 });
              texts.push({ x: mx, y: my - 48, txt: `✨ [${tObj.name}] ${sl.name}!`, color: tObj.color, life: 1.6, maxLife: 1.6, size: 14 });
            }
            if (Math.random() < 0.05) {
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
                drops.push({ type: "gold", amt: gamt, x: mx, y: my, bob: Math.random() * 6.28 });
              }
            }
            if (Math.random() < 0.04) {
              const stIdx = Math.min(5, curStageIdx());
              const fRanges = [[16, 33], [23, 39], [28, 49], [33, 61], [39, 67], [49, 77]];
              const [flo, fhi] = fRanges[stIdx];
              const famt = flo + Math.floor(Math.random() * (fhi - flo + 1));
              trimDrops(56);
              drops.push({ type: "frag", amt: famt, x: mx, y: my, bob: Math.random() * 6.28 });
            }
          }
        }
      }
      if (redSeaCross.t >= redSeaCross.dur) { redSeaCross = null; redSeaTimer = 0; }
    }
    if (mobs.length > 0) {
      // v583: 🪶 녹 대쉬('깃털 스텝')는 AUTO 발동 절대 차단 (수동 터치 전용 · !isNokChar() 가드 + castSigSpell(true) 자동 플래그)
      if (autoSig && sigSpellCd <= 0 && !isKidsModeActive() && !isPaladinChar() && !isNokChar()) castSigSpell(true);
      if (autoKing && gLv("king_cd") > 0 && kingTuCd <= 0) castKingTurn();
      if (autoRedSea && gLv("red_sea") > 0 && redSeaCd <= 0) castRedSea();
      if (autoTitan && gLv("titan") > 0 && titanCd <= 0 && titanTimer <= 0) castTitan();
    }
    if (barrierTimer > 0) {
      barrierTimer = Math.max(0, barrierTimer - dt);
      if (!isKidsModeActive()) invuln = Math.max(invuln, 0.2); // v412: 자녀 모드는 무적 판정 없음
    }
    if (hardHazards.length) { updateHardHazards(dt); if (mode !== "play") return; } // v472: 🔥 하드 위험지대(용암 장판·메테오)
    if (kingFlash > 0) kingFlash = Math.max(0, kingFlash - dt);
    if (chestDelayTimer > 0 && mode === "play") {
      chestDelayTimer = Math.max(0, chestDelayTimer - dt);
      if (chestDelayTimer <= 0 && pendingChests > 0) {
        pendingChests--;
        openTreasureChest();
        return;
      }
    }
    if (bossDelayTimer > 0 && mode === "play") {
      bossDelayTimer = Math.max(0, bossDelayTimer - dt);
      if (bossDelayTimer <= 0 && pendingBossRewards > 0) {
        pendingBossRewards--;
        showBossRewardModal();
        return;
      }
    }
    if (gearDelayQueue.length > 0 && mode === "play") {
      gearDelayQueue[0].timer = Math.max(0, gearDelayQueue[0].timer - dt);
      if (gearDelayQueue[0].timer <= 0) {
        const gItem = gearDelayQueue.shift();
        const scr = document.getElementById("synthResScreen");
        const sum = document.getElementById("synthResSummary");
        const lst = document.getElementById("synthResList");
        const ttl = scr ? scr.querySelector(".res-title") : null;
        if (scr && sum && lst) {
          if (ttl) ttl.textContent = "🎁 장비 획득!";
          sum.innerHTML = `<span style="color:${gItem.tObj.color};">[${gItem.tObj.name}] ${escHtml(gItem.sObj.name)}</span> 인벤토리 적립 완료!`;
          lst.innerHTML = `<div style="padding:12px 18px;border-radius:12px;border:2px solid ${gItem.tObj.color};background:rgba(15,23,42,0.95);box-shadow:0 0 22px ${gItem.tObj.color}66;display:flex;flex-direction:column;align-items:center;gap:6px;">
            <div style="font-size:13px;font-weight:900;color:${gItem.tObj.color};">[${gItem.tObj.name}]</div>
            <div style="font-size:16px;font-weight:900;color:#f8fafc;">${escHtml(gItem.sObj.name)}</div>
            <div style="font-size:10.5px;color:#94a3b8;">장비창 · 인벤토리에 저장됨</div>
          </div>`;
          scr.classList.add("open");
          mode = "pause";
          const cb = document.getElementById("closeSynthResBtn");
          if (cb) {
            const prev = cb.onclick;
            cb.onclick = () => {
              scr.classList.remove("open");
              if (ttl) ttl.textContent = "🔮 합성 결과";
              if (mode === "pause") mode = "play";
              cb.onclick = prev;
            };
          }
          return;
        }
      }
    }
    if (lvDelayTimer > 0 && mode === "play") {
      lvDelayTimer = Math.max(0, lvDelayTimer - dt);
      if (lvDelayTimer <= 0) {
        if (pendingSkillBooks > 0) {
          pendingSkillBooks--;
          triggerUpgradeModal(true);
          return;
        } else if (pendingLevelUps > 0) {
          pendingLevelUps--;
          triggerLevelUp();
          return;
        }
      }
    } else if (pendingSkillBooks > 0) {
      pendingSkillBooks--;
      triggerUpgradeModal(true);
      return;
    }
    if (player.castAnim > 0) player.castAnim = Math.max(0, player.castAnim - dt);
    if (player.hurtFlash > 0) player.hurtFlash = Math.max(0, player.hurtFlash - dt);
    if (player.blockGlow > 0) player.blockGlow = Math.max(0, player.blockGlow - dt);

    // Smooth, relentless 0~15 min escalation (no impossible 9~12m vertical cliff!)
    const mins = elapsed / 60;
    const df = curDiff();
    // Gentle 0~3 min opening in 지하감옥, ramping smoothly into full density afterwards!
    const maxMobs = mins < 3
      ? Math.floor(14 + mins * 8)
      : Math.min(190, Math.floor((24 + mins * 8.0) * df.spawnMul));
    const spawnGap = mins < 3
      ? Math.max(0.46, 0.86 - mins * 0.12)
      : Math.max(0.11, (0.64 - mins * 0.024) / df.spawnMul);
    // Keep regular mobs, surround waves, and ranged mages spawning even during boss fights!
    if (elapsed >= nextPatternAt) {
      const waveGap = mins >= 18 ? 11 : mins >= 12 ? 22 : mins >= 6 ? 35 : 50;
      nextPatternAt = elapsed + waveGap;
      spawnWavePattern();
    }
    if (elapsed >= nextMageAt) {
      const mGap = mins >= 18 ? 4 + Math.random() * 2 : mins >= 15 ? 5 + Math.random() * 3 : mins >= 12 ? 6 + Math.random() * 5 : mins >= 6 ? 8 + Math.random() * 6 : 10 + Math.random() * 8;
      nextMageAt = elapsed + mGap;
      const mCnt = mins >= 18 ? (8 + Math.floor((mins - 18) / 3) * 2) : mins >= 15 ? 6 : mins >= 12 ? 4 : mins >= 6 ? 2 + (Math.random() < 0.5 ? 1 : 0) : 1;
      for (let k = 0; k < mCnt; k++) spawnSkelMage();
    }
    if (mins >= 6 && elapsed >= nextLaserAt) {
      const lGap = mins >= 18 ? 7 + Math.random() * 3 : mins >= 15 ? 9 + Math.random() * 5 : mins >= 12 ? 13 + Math.random() * 6 : 18 + Math.random() * 8;
      nextLaserAt = elapsed + lGap;
      const lCnt = mins >= 18 ? (4 + Math.floor((mins - 18) / 3)) : mins >= 15 ? 3 : mins >= 12 ? 2 : 1;
      for (let k = 0; k < lCnt; k++) spawnLaserMob();
    }
    // Update wall-piercing straight laser telegraphs & beams
    for (let i = lasers.length - 1; i >= 0; i--) {
      const lz = lasers[i];
      if (lz.phase === "tele") {
        lz.t -= dt;
        if (lz.t <= 0) {
          lz.phase = "fire";
          lz.t = 0.36;
          lz.hit = false;
          shake = Math.max(shake, 5);
        }
      } else {
        lz.t -= dt;
        if (!lz.hit && invuln <= 0) {
          const ax = lz.x, ay = lz.y;
          const bx = lz.x + Math.cos(lz.ang) * lz.len, by = lz.y + Math.sin(lz.ang) * lz.len;
          const vx = bx - ax, vy = by - ay;
          const px = player.x - ax, py = (player.y - 16) - ay;
          const lenSq = vx * vx + vy * vy || 1;
          const proj = Math.max(0, Math.min(1, (px * vx + py * vy) / lenSq));
          const distToLine = Math.hypot(px - vx * proj, py - vy * proj);
          if (distToLine < 38) {
            lz.hit = true;
            const d = hitDmg(2.0); // v373: 벽 관통 레이저 2.0배
            hp = Math.max(0, Math.round((hp - d) * 100) / 100);
            if (!isKidsModeActive()) invuln = 0.20; // v412: 자녀 모드는 무적 판정 없음
            runHitsTaken++; lastDamageSource = "레이저";
            player.hurtFlash = 0.3;
            shake = 10;
            sfx.hurt();
            texts.push({ x: player.x, y: player.y - 44, txt: `-${d} ♥`, color: dmgReduce() > 0 ? "#c084fc" : "#ff4d6d", life: 0.72, maxLife: 0.72, size: 16 });
            syncHUD();
            if (hp <= 0) { if (handleFatalHit()) return; }
          }
        }
        if (lz.t <= 0) lasers.splice(i, 1);
      }
    }
    // 안식의 블랙홀 (unlocked after chain_turn Lv.50!)
    const bhLv = gLv("black_hole");
    if (bhLv > 0) {
      blackHoleCd -= dt;
      if (blackHoleCd <= 0) {
        const bhCnt = 1 + Math.floor(((bhLv - 1) / 29) * 2);       // Lv.1: 1 -> Lv.30: 3
        const maxScale = 1 + Math.floor(((bhLv - 1) / 29) * 9);    // Lv.1: 1 -> Lv.30: 10
        const baseBhCd = Math.max(2.4, 4.2 - ((bhLv - 1) / 29) * 1.8);
        // Scales with cast speed (faster castInterval => shorter black hole cooldown, floor 2.6s!)
        blackHoleCd = Math.max(2.6, baseBhCd * (castInterval() / 0.50));
        blackHoleMaxCd = blackHoleCd;
        const bhBaseAng = Math.random() * Math.PI * 2; // v602: 🕳️ 기준각 360° 무작위 — k=0 이 3시 방향(0°)에 고정되던 버그 수정 (여러 개는 균등 간격 유지)
        for (let k = 0; k < bhCnt; k++) {
          const ang = bhBaseAng + (Math.PI * 2 * k) / bhCnt + (Math.random() - 0.5) * 0.7;
          const dist = 95 + Math.random() * 190;
          const sc = 1 + Math.floor(Math.random() * maxScale);     // 1 ~ maxScale (random!)
          blackHoles.push({
            x: player.x + Math.cos(ang) * dist,
            y: player.y + Math.sin(ang) * dist,
            pal: isPaladinChar(), // v472: 🛡️ 꿀밍 — 세이크리드 볼텍스(황금·백색 성광) 연출용
            nok: isNokChar() && !isKidsModeActive(), // v586: 🪶 녹 — '깃털 가시' 장판 (끌어모으기 없음 · 0.2초마다 스택 +1)
            r: Math.round((40 + sc * 24) * (1 + blessVLv() * 0.015)), // 64px ~ 280px! (v372: 공허의 가호 +1.5%/lv)
            scale: sc,
            life: 3.5,
            maxLife: 3.5,
            rot: Math.random() * Math.PI * 2,
            tickCd: 0.35,
            thornCd: NOK_THORN_TICK,
          });
        }
      }
    }
    for (let i = blackHoles.length - 1; i >= 0; i--) {
      const bh = blackHoles[i];
      bh.life -= dt;
      bh.rot += dt * 4.2;
      bh.tickCd -= dt;
      const doBossTick = bh.tickCd <= 0;
      if (doBossTick) bh.tickCd = 0.85;
      if (bh.nok) {
        // v586: 🪶 깃털 가시 (black_hole) — 끌어모으기 없음! 장판을 밟고 있는 동안 0.2초마다 깃털 스택 +1 (5스택 증발 / 보스 0.3)
        bh.thornCd -= dt;
        if (bh.thornCd <= 0) {
          bh.thornCd += NOK_THORN_TICK;
          if (bh.thornCd <= 0) bh.thornCd = NOK_THORN_TICK;
          const inZone = [];
          for (const m of mobs) {
            if (m.isGoblin) continue;
            if (Math.hypot(bh.x - m.x, bh.y - (m.y - 14)) <= bh.r) inZone.push(m);
          }
          for (const m of inZone) {
            if (mobs.indexOf(m) === -1) continue;
            nokFeatherHit(m, { thorn: true });
            if (mode !== "play") return;
          }
          const Rz = bh.r * 0.65; // v639: 🪶 깃털 가시 파동 링도 시각 장판(Rz · v631 반투명 장판) 안쪽에 깔끔하게 정렬
          pops.push({ ring: true, x: bh.x, y: bh.y, r: Rz * 0.35, maxR: Rz * 0.98, life: 0.2, maxLife: 0.2, color: "#a5f3fc" }); // 장판 파동 링 (Rz 기준)
        }
        if (bh.life <= 0) blackHoles.splice(i, 1);
        continue;
      }
      const pullR = bh.r * 1.15;
      const coreR = Math.max(18, bh.r * 0.28);
      for (let j = mobs.length - 1; j >= 0; j--) {
        const m = mobs[j];
        if (m.isGoblin) continue;
        const dx = bh.x - m.x, dy = bh.y - (m.y - 14);
        const d = Math.hypot(dx, dy) || 1;
        if (d > pullR) continue;
        if (m.isBoss) {
          if (doBossTick && d < bh.r) {
            const dmg = +(curTuTier().lv * blessDmgMul()).toFixed(1);
            m.hp -= dmg;
            m.hitFlash = 0.12;
            texts.push({ x: m.x, y: m.y - 42, txt: `-${dmg}`, color: "#fde047", life: 0.55, maxLife: 0.55, size: 14, _palFx: bh.pal }); // v473: 꿀밍은 황금 색
            if (m.hp <= 0) {
              const mx = m.x, my = m.y;
              mobs.splice(j, 1);
              kills++;
              try { kidsRandomCatCapture(mx, my); } catch (e) {} // v534: 🐾 집사 모드 랜덤 고양이 포획 (1/5,000 · 집사 전용 가드)
              texts.push({ x: mx, y: my - 34, txt: m.isFinal ? "CLEAR!" : "보스 격파!", color: "#fef08a", life: 1.0, maxLife: 1.0, size: 17 });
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
              bossKills = Math.min(6, bossKills + 1);
              lastBossTime = Math.round(elapsed * 10) / 10; // v361: 중간보스 처치 시각 기록
              pendingBossRewards++;
              if (bossDelayTimer <= 0) bossDelayTimer = 1.1;
              sfx.lvup();
              texts.push({ x: player.x, y: player.y - 60, txt: "BOSS CLEAR!", color: "#fde047", life: 1.2, maxLife: 1.2, size: 22 });
              pops.push({ ring: true, x: player.x, y: player.y - 16, r: 10, maxR: 88, life: 0.55, maxLife: 0.55, color: "#fde047" });
            }
          }
          continue;
        }
        // Suck regular / ranged / laser undead into the black hole core (ranged/laser pull at 50% speed!)
        // v473: 🛡️ 꿀밍(성기사) 세이크리드 볼텍스 — 끌어당김(gravity pull) 없이 제자리에서 즉사/보스 틱 + 성광 마법진만 유지
        if (!bh.pal) {
          const rMul = (m.isMage || m.isLaser) ? 0.5 : 1.0;
          const pullSpd = (220 + bh.scale * 28) * (1 + (1 - d / pullR) * 0.9) * rMul;
          m.x += (dx / d) * pullSpd * dt;
          m.y += (dy / d) * pullSpd * dt;
        }
        // v471: 🐾 집사 모드 — 코어 진입 즉사 대신 0.85초 틱마다 피통 기반 데미지 (일반·랭크는 아래 기존 코어 즉사 그대로!)
        let bhKill = d < coreR;
        if (bh.pal) {
          // v473: 🌟 세이크리드 볼텍스 — 0.85초(보스 틱과 동일 주기 doBossTick)마다 마법진 범위[d <= pullR] 전체 일반 몹 즉사 (끌어당김·코어 도달 조건 없음)
          bhKill = doBossTick;
        } else if (isKidsModeActive()) {
          bhKill = false;
          if (doBossTick && d < bh.r) {
            const kdmg = +(curTuTier().lv * blessDmgMul()).toFixed(1);
            m.hp -= kdmg;
            m.hitFlash = 0.12;
            texts.push({ x: m.x, y: m.y - 42, txt: `-${kdmg}`, color: "#c084fc", life: 0.55, maxLife: 0.55, size: 14 });
          }
          if (m.hp <= 0) bhKill = true; // m.hp <= 0일 때만 기존 처치 처리(킬·경험치·골드 드랍·처치 이펙트)
        }
        // v474: 🔥 하드 일반 몹 랜덤 HP — 볼텍스 0.85초 폭발도 m.hp -= 1 후 0일 때만 처치 (일반·랭크·집사는 기존 즉시 처치 그대로)
        if (bhKill && isHardModeActive() && m.hp > 1) {
          m.hp -= 1;
          m.hitFlash = 0.12;
          continue;
        }
        if (bhKill) {
          const mx = m.x, my = m.y;
          mobs.splice(j, 1);
          kills++;
          try { kidsRandomCatCapture(mx, my); } catch (e) {} // v534: 🐾 집사 모드 랜덤 고양이 포획 (1/5,000 · 집사 전용 가드)
          addExp(m.exp);
          pops.push({ ring: true, x: bh.x, y: bh.y, r: 6, maxR: 22 + bh.scale * 2, life: 0.24, maxLife: 0.24, color: bh.pal ? "#fde047" : "#a855f7" });
          if (bh.pal) {
            // v473: 🌟 세이크리드 볼텍스 몹 처치 — 제자리에서 황금·순백 성광 파티클 + 짧은 임팩트 링으로 펑! (은은하게 · 드랍/킬/경험치 로직은 그대로)
            const _pbCnt = 8 + Math.min(6, bh.scale);
            for (let pi = 0; pi < _pbCnt; pi++) {
              const pa = (Math.PI * 2 * pi) / _pbCnt + Math.random() * 0.35;
              const ps = 70 + Math.random() * 70;
              pops.push({
                x: mx, y: my - 14,
                vx: Math.cos(pa) * ps, vy: Math.sin(pa) * ps,
                size: pi % 2 === 0 ? 5 : 4,
                color: pi % 3 === 0 ? "#fde047" : pi % 3 === 1 ? "#fffbeb" : "#facc15",
                life: 0.24 + Math.random() * 0.08, maxLife: 0.32,
              });
            }
            pops.push({ ring: true, x: mx, y: my - 14, r: 5, maxR: 26 + bh.scale * 1.6, life: 0.2, maxLife: 0.2, color: "#fffbeb" });
          }
          const bgr = Math.random();
          if (!isKidsModeActive() && bgr < 0.000111) { // v402: 자녀 모드 장비 드랍 없음
            const tr = bgr < 0.000001 ? 5 : (bgr < 0.000011 ? 4 : 3);
            const sl = EQUIP_SLOTS[Math.floor(Math.random() * EQUIP_SLOTS.length)];
            const tObj = TU_TIERS[tr] || TU_TIERS[3];
            drops.push({ type: "gear", slotId: sl.id, slotName: sl.name, tier: tr, x: mx, y: my + 6, bob: Math.random() * 6.28 });
            texts.push({ x: mx, y: my - 48, txt: `✨ [${tObj.name}] ${sl.name}!`, color: tObj.color, life: 1.6, maxLife: 1.6, size: 14 });
          }
          if (Math.random() < (isKidsModeActive() ? 0.10 : 0.05)) { // v367: ranked drops gold from black hole too (same 1x as normal) · v408: kids 2x drop chance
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
              drops.push({ type: "gold", amt: gamt, x: mx, y: my, bob: Math.random() * 6.28 });
            }
          }
          if (!isKidsModeActive() && Math.random() < 0.04) { // v402: 자녀 모드 탈리스만 조각 드랍 없음
            const stIdx = Math.min(5, curStageIdx());
            const fRanges = [[16, 33], [23, 39], [28, 49], [33, 61], [39, 67], [49, 77]];
            const [flo, fhi] = fRanges[stIdx];
            const famt = flo + Math.floor(Math.random() * (fhi - flo + 1));
            trimDrops(56);
            drops.push({ type: "frag", amt: famt, x: mx, y: my, bob: Math.random() * 6.28 });
          }
        }
      }
      if (bh.life <= 0) blackHoles.splice(i, 1);
    }
    // Golden Goblin check: every 60s, 33% chance (~5 per 15-min run!)
    if (elapsed >= nextGoblinCheck) {
      nextGoblinCheck = elapsed + 60;
      if (!mobs.some(m => m.isGoblin) && Math.random() < 0.33) {
        spawnGoldGoblin();
      }
    }
    if (finalBannerTimer > 0) finalBannerTimer = Math.max(0, finalBannerTimer - dt);
    const hasFinalBoss = mobs.some(m => m.isFinal);
    spawnTimer -= dt;
    if (!hasFinalBoss && spawnTimer <= 0 && mobs.length < maxMobs) {
      const burstCount = mins >= 12 ? 5 : mins >= 9 ? 4 : mins >= 6 ? 3 : mins >= 3 ? 3 : 2;
      for (let i = 0; i < burstCount && mobs.length < maxMobs; i++) spawnRegular();
      spawnTimer = spawnGap;
    }

    // Auto Turn Undead (base 2.0/s -> max 3.0/s!)
    castCd -= dt;
    if (castCd <= 0 && mobs.length > 0) {
      if (isNokChar() && !isKidsModeActive()) {
        // v588: 🪶 녹 — 턴 언데드 대신 부채 깃털 평타 (사거리 350px · 3 ~ (2+Lv)발 랜덤 · 최대 10발)
        if (castNokAttack()) castCd = castInterval();
      } else {
        const maxT = maxStaffTargets();
        const baseCasts = maxT <= 1 ? 1 : 1 + Math.floor(Math.random() * maxT);
        const totalCasts = mirrorTimer > 0 ? baseCasts * 3 : baseCasts;
        const firstId = castOneTurn(null);
        if (firstId !== false) {
          castCd = castInterval();
          const usedIds = [firstId];
          for (let k = 1; k < totalCasts; k++) {
            const nextId = castOneTurn(usedIds[usedIds.length - 1]);
            if (nextId === false) break;
            usedIds.push(nextId);
          }
        }
      }
    }

    // Update Skeleton Mage purple magic orbs (blocked by obstacles & frozen during Stop!)
    if (stopTimer <= 0) for (let i = ebolts.length - 1; i >= 0; i--) {
      const b = ebolts[i];
      // v568: 🛡️ 꿀밍 신성한 결계 — 반경 190px 안 적 탄막 속도 ×PALADIN_WARD_SLOW(×0.35 = 65% 감속 · v473 ×0.50 → v483 ×0.40 → v568 ×0.35)
      const _bSlow = (!isKidsModeActive() && isPaladinChar() && Math.hypot(b.x - player.x, b.y - (player.y - 16)) <= PALADIN_WARD_RADIUS) ? PALADIN_WARD_SLOW : 1;
      b.x += b.vx * sDt * GLOBAL_PACE * EBOLT_PACE * kidsPace() * _bSlow;
      b.y += b.vy * sDt * GLOBAL_PACE * EBOLT_PACE * kidsPace() * _bSlow;
      b.life -= sDt;
      if (b.life <= 0) { ebolts.splice(i, 1); continue; }
      // v474: 🛡️ 꿀밍 Lv.50 '성광의 장벽' — 결계(190px) 테두리에 닿는 순간 적 탄막 100% 즉시 소멸 (충전 1개 소모 · 5초 후 복구)
      if (!isKidsModeActive() && isPaladinChar() && gLv("time_slow") > 0 && Math.hypot(b.x - player.x, b.y - (player.y - 16)) <= PALADIN_WARD_RADIUS) {
        const _barMax = 1 + gLv("time_slow");
        if (_barMax - palBarrierTimers.length > 0) {
          palBarrierTimers.push(PALADIN_BARRIER_RECHARGE);
          palBarrierFlash = PALADIN_BARRIER_FLASH;
          for (let pi = 0; pi < 8; pi++) {
            const pa = (Math.PI * 2 * pi) / 8 + Math.random() * 0.4;
            const ps = 60 + Math.random() * 60;
            pops.push({ x: b.x, y: b.y, vx: Math.cos(pa) * ps, vy: Math.sin(pa) * ps, size: pi % 2 === 0 ? 4 : 3, color: pi % 3 === 0 ? "#fde047" : pi % 3 === 1 ? "#fffbeb" : "#facc15", life: 0.22 + Math.random() * 0.08, maxLife: 0.3 });
          }
          pops.push({ ring: true, x: b.x, y: b.y, r: 3, maxR: 22, life: 0.2, maxLife: 0.2, color: "#fffbeb" });
          ebolts.splice(i, 1);
          continue;
        }
      }
      // Check obstacle block
      const bgx = Math.floor(b.x / OBS_CELL);
      const bgy = Math.floor(b.y / OBS_CELL);
      let blocked = false;
      for (let gy = bgy - 1; gy <= bgy + 1 && !blocked; gy++) {
        for (let gx = bgx - 1; gx <= bgx + 1 && !blocked; gx++) {
          const ob = getCellObstacle(gx, gy);
          if (ob && Math.hypot(b.x - ob.x, b.y - ob.y) < ob.r + 6) blocked = true;
        }
      }
      if (blocked) { ebolts.splice(i, 1); continue; }
      const bwx = Math.floor(b.x / WALL_CELL);
      const bwy = Math.floor(b.y / WALL_CELL);
      for (let wy = bwy - 1; wy <= bwy + 1 && !blocked; wy++) {
        for (let wx = bwx - 1; wx <= bwx + 1 && !blocked; wx++) {
          const ws = getMazeWalls(wx, wy);
          for (const w of ws) {
            if (b.x > w.x - 5 && b.x < w.x + w.w + 5 && b.y > w.y - 5 && b.y < w.y + w.h + 5) { blocked = true; break; }
          }
        }
      }
      if (blocked) { ebolts.splice(i, 1); continue; }
      // Check player hit (ranged attacks cannot be evaded or blocked; Immune to Harm dmg reduction still applies!)
      if (invuln <= 0 && Math.hypot(b.x - player.x, b.y - (player.y - 16)) < 21) {
        ebolts.splice(i, 1);
        const d = hitDmg(isKidsModeActive() ? 1.0 : 1.5); // v373: 원거리 탄막 1.5배 · v402: 자녀 모드 탄막은 1.0배로 순하게
        hp = Math.max(0, Math.round((hp - d) * 100) / 100);
        if (!isKidsModeActive()) invuln = 0.20; // v412: 자녀 모드는 탄막 피격에도 무적 판정 없음
        applyPlayerKnockback(-b.vx, -b.vy, 14); // v341: light knockback opposite the orb's travel direction (wall-safe)
        runHitsTaken++; lastDamageSource = `탄막(${b.src || "몹"})`;
        player.hurtFlash = 0.25;
        shake = 9;
        sfx.hurt();
        texts.push({ x: player.x, y: player.y - 42, txt: `-${d} ♥`, color: dmgReduce() > 0 ? "#c084fc" : "#f87171", life: 0.65, maxLife: 0.65, size: 15 });
        syncHUD();
        if (hp <= 0) { if (handleFatalHit()) return; }
      }
    }

    // Update whips ("몹 몸에 금색선 휘리릭 → 잠깐 텀 → 팡!")
    for (const w of whips) {
      w.t += dt;
      const tm = mobs.find(m => m.id === w.targetId);
      if (tm) { w.tx = tm.x; w.ty = tm.y - 18; }
      if (!w.resolved && w.t >= w.holdEnd) {
        w.resolved = true;
        resolveWhip(w);
      }
    }
    whips = whips.filter(w => w.t < w.dur);
    // v583: 🪶 녹 부채 깃털 비행·적중 처리 (도착 시 스택 +1 / 5스택 증발 / 보스 0.3)
    if (nokFeathers.length) updateNokFeathers(dt);
    if (mode !== "play") return;

    // Update mobs + light separation + player contact check
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (m.aqReflectCd > 0) m.aqReflectCd -= dt; // v530: 🐠 피해반사(집사 모드 연속 접촉) 재판정 쿨다운
      if (m.churuBump > 0) m.churuBump = Math.max(0, m.churuBump - dt); // v405: 만족도 바 통통 점프 감쇠
      if (m.kbCd > 0) m.kbCd -= dt; // v474: 🛡️ 꿀밍 '성광의 반발' 재넉백 쿨 3초 카운트다운
      if (stopTimer > 0) continue;
      // v586: 🪶 날개 올가미 — 속박 중인 적은 이동·행동 정지 (발목 족쇄 링은 draw 에서 표시)
      if (m.snareT > 0) {
        m.snareT = Math.max(0, m.snareT - dt);
        continue;
      }
      // v572: 🛡️ '성광의 반발' 물리 넉백 — 0.28초 ease-out 이동 (순간이동 제거 · 매 프레임 kbT 감소 · 벽/장애물 안전 서브스텝 · 넉백 중 추적 억제)
      if (m.kbT > 0) {
        const _kbStep = Math.min(dt, m.kbT);
        const _kbF = Math.max(0, (m.kbT - _kbStep * 0.5) / (m.kbDur || PALADIN_REPEL_KB_DUR)); // midpoint 샘플 → fps 무관 정확히 160px
        m.kbT = Math.max(0, m.kbT - _kbStep);
        knockbackStep(m, m.radius || 17, m.kbVx * _kbF * _kbStep, m.kbVy * _kbF * _kbStep);
        // v572: 날아간 궤적 — ~0.03초마다 얇은 금빛 꼬리 세그먼트 + 발광 잔상 점 (상한 120개)
        m.kbTrailEmit = (m.kbTrailEmit || 0) - dt;
        if (m.kbTrailEmit <= 0) {
          m.kbTrailEmit = PALADIN_REPEL_TRAIL_STEP;
          const _tlx = (m.kbPrevX != null) ? m.kbPrevX : (m.kbOriginX != null ? m.kbOriginX : m.x);
          const _tly = (m.kbPrevY != null) ? m.kbPrevY : (m.kbOriginY != null ? m.kbOriginY : m.y);
          if (Math.hypot(m.x - _tlx, m.y - _tly) > 0.5) {
            palRepelTrails.push({ x: m.x, y: m.y - 14, px: _tlx, py: _tly - 14, life: PALADIN_REPEL_TRAIL_LIFE, maxLife: PALADIN_REPEL_TRAIL_LIFE });
          }
          m.kbPrevX = m.x; m.kbPrevY = m.y;
          while (palRepelTrails.length > PALADIN_REPEL_TRAIL_MAX) palRepelTrails.shift();
        }
        if (m.kbT <= 0) {
          // 마지막 지점까지 꼬리 마무리 후 속도 정리 (무한 고정 방지)
          const _elx = (m.kbPrevX != null) ? m.kbPrevX : m.kbOriginX;
          const _ely = (m.kbPrevY != null) ? m.kbPrevY : m.kbOriginY;
          if (_elx != null && Math.hypot(m.x - _elx, m.y - _ely) > 1) {
            palRepelTrails.push({ x: m.x, y: m.y - 14, px: _elx, py: _ely - 14, life: PALADIN_REPEL_TRAIL_LIFE, maxLife: PALADIN_REPEL_TRAIL_LIFE });
            while (palRepelTrails.length > PALADIN_REPEL_TRAIL_MAX) palRepelTrails.shift();
          }
          m.kbVx = 0; m.kbVy = 0; m.kbTrailEmit = 0;
        }
        continue; // 넉백 비행 중에는 몹 추적 이동·접촉 판정을 잠시 억제 → 개활지 총 이동거리 ≈ 160px
      }
      const dx = player.x - m.x;
      const dy = player.y - m.y;
      const d = Math.hypot(dx, dy) || 1;
      // v568: 🛡️ 꿀밍 신성한 결계 — 반경 190px 안 적 몹 이동속도 ×PALADIN_WARD_SLOW(×0.35 = 65% 감속 · 다른 캐릭·자녀 모드 무변경)
      const _palWardHit = !isKidsModeActive() && isPaladinChar() && d <= PALADIN_WARD_RADIUS;
      const mSdt = _palWardHit ? sDt * PALADIN_WARD_SLOW : sDt;
      if (m.isGoblin) {
        m.despawnT -= dt;
        if (m.despawnT <= 0) {
          pops.push({ ring: true, x: m.x, y: m.y - 16, r: 8, maxR: 50, life: 0.40, maxLife: 0.40, color: "#facc15" });
          texts.push({ x: m.x, y: m.y - 36, txt: "도주!", color: "#fde047", life: 0.85, maxLife: 0.85, size: 14 });
          mobs.splice(i, 1);
          i--;
          continue;
        }
        // Flee away from player with gentle wobble!
        const wob = Math.sin(elapsed * 2.8 + m.bobOff) * 0.45;
        const fx = -dx / d, fy = -dy / d;
        const rx = fx * Math.cos(wob) - fy * Math.sin(wob);
        const ry = fx * Math.sin(wob) + fy * Math.cos(wob);
        m.x += rx * m.speed * mSdt;
        m.y += ry * m.speed * mSdt;
      } else if (m.isLaser) {
        if (d > 260) {
          m.x += (dx / d) * m.speed * mSdt;
          m.y += (dy / d) * m.speed * mSdt;
        } else if (d < 150) {
          m.x -= (dx / d) * m.speed * 0.55 * dt;
          m.y -= (dy / d) * m.speed * 0.55 * dt;
        }
        m.laserCd -= dt;
        if (m.laserCd <= 0 && d < 560) {
          const ang = Math.atan2((player.y - 16) - (m.y - 18), player.x - m.x);
          lasers.push({ x: m.x, y: m.y - 18, ang, len: 1200, phase: "tele", t: 1.15, maxTele: 1.15, hit: false });
          m.laserCd = 4.2 + Math.random() * 1.6;
        }
      } else if (m.isMage) {
        if (d > 215) {
          m.x += (dx / d) * m.speed * mSdt;
          m.y += (dy / d) * m.speed * mSdt;
        } else if (d < 130) {
          m.x -= (dx / d) * m.speed * 0.65 * dt;
          m.y -= (dy / d) * m.speed * 0.65 * dt;
        }
        m.shootCd -= dt;
        if (m.shootCd <= 0 && d < 420) {
          m.shootCd = 2.4;
          const bspd = 285;
          const bCols = ["#38bdf8", "#c084fc", "#fb923c", "#4ade80", "#bae6fd", "#ef4444"];
          ebolts.push({
            x: m.x, y: m.y - 18,
            vx: (dx / d) * bspd,
            vy: (dy / d) * bspd,
            life: 2.6,
            col: bCols[curStageIdx()] || "#c084fc",
            src: m.name || "해골마법사",
          });
        }
      } else if (m.isCharger) {
        if (m.chargeState === "tele") {
          m.chargeT -= mSdt;
          if (m.chargeT <= 0) {
            m.chargeState = "dash";
            m.chargeT = 1.05;
            texts.push({ x: m.x, y: m.y - 34, txt: "돌진!", color: "#fb923c", life: 0.45, maxLife: 0.45, size: 11 });
          }
        } else if (m.chargeState === "dash") {
          m.x += m.chargeDx * m.speed * 5.6 * mSdt;
          m.y += m.chargeDy * m.speed * 5.6 * mSdt;
          m.chargeT -= mSdt;
          if (m.chargeT <= 0) {
            m.chargeState = "walk";
            m.chargeCd = 2.9 + Math.random() * 0.9;
          }
        } else {
          m.x += (dx / d) * m.speed * mSdt;
          m.y += (dy / d) * m.speed * mSdt;
          m.chargeCd -= mSdt;
          if (m.chargeCd <= 0 && d < 390 && d > 55) {
            m.chargeState = "tele";
            m.chargeT = 0.65;
            m.chargeDx = dx / d;
            m.chargeDy = dy / d;
          }
        }
      } else {
        m.x += (dx / d) * m.speed * mSdt;
        m.y += (dy / d) * m.speed * mSdt;
        if (isHardModeActive() && m.hardBoss) {
          // v472: 🔥 하드(불지옥) 보스 AI — 단계별 불꽃 탄막 + 용암 장판/지옥 메테오/화염 돌진
          updateHardBoss(m, dx, dy, d, dt);
        } else if (m.isKidsBoss) {
          // v402: 🐾 자녀 모드 보스 AI — 순한 츄르 공 3~5발 + 가끔 폴짝 점멸
          // v471: 🐾 시조의 고양이(isFinal)만 데빌로드처럼 3분(180초) 3단계 점진적 광폭화! 아기 맹수 4종은 기존 순한 패턴 그대로
          let kidsRage = 0;
          if (m.isFinal) {
            m.bossAge = (m.bossAge || 0) + dt;
            kidsRage = Math.min(1, m.bossAge / 180);
            const kNewRS = kidsRage >= 1 ? 3 : kidsRage >= 0.66 ? 2 : kidsRage >= 0.33 ? 1 : 0;
            if (kNewRS > (m.rageStage || 0)) {
              m.rageStage = kNewRS;
              const kLabels = ["", "🐾 시조의 고양이 광폭화 1단계!", "🐾🐾 시조의 고양이 광폭화 2단계!", "😿 시조의 고양이 최종 폭주!!"];
              showToast(kLabels[kNewRS]);
              texts.push({ x: m.x, y: m.y - (m.kidsH || 120) - 34, txt: kLabels[kNewRS], color: kNewRS >= 3 ? "#f87171" : "#fde047", life: 1.4, maxLife: 1.4, size: 17 });
              shake = Math.max(shake, 6 + kNewRS * 3);
              sfx.lvup();
            }
          }
          m.bossBoltCd = (m.bossBoltCd ?? 2.8) - dt;
          if (m.bossBoltCd <= 0 && d < 560) {
            m.bossBoltCd = m.isFinal ? 2.7 * (1 - kidsRage * 0.50) : 3.5; // v471: 시조의 고양이 2.7s → 1.35s
            const cnt = m.isFinal ? 5 + Math.round(kidsRage * 4) : 3; // v471: 부채꼴 츄르 공 5 → 7 → 9발
            const baseAng = Math.atan2(dy, dx);
            const bspd = m.isFinal ? 225 + kidsRage * 90 : 205; // v471: 탄속 225 → 315
            const kCols = ["#fde047", "#f472b6", "#7dd3fc", "#86efac", "#fdba74"];
            for (let bi = 0; bi < cnt; bi++) {
              const ang = baseAng + (bi - (cnt - 1) / 2) * 0.26;
              ebolts.push({ x: m.x, y: m.y - (m.kidsH || 120) * 0.55 + 14, vx: Math.cos(ang) * bspd, vy: Math.sin(ang) * bspd, life: 3.2, col: kCols[bi % kCols.length], src: m.name || "고양이" });
            }
            sfx.whip();
            texts.push({ x: m.x, y: m.y - (m.kidsH || 120) - 22, txt: "츄르 공!", color: "#fde047", life: 0.6, maxLife: 0.6, size: 13 });
          }
          if (m.isFinal) {
            // v471: 1단계(rage 0.33) 이상부터 별도 쿨타임마다 원형 츄르 탄막 링 (12 → 20발 · 1단계 14s → 3단계 8s)
            m.ringCd = (m.ringCd ?? 3.0) - dt;
            if (kidsRage >= 0.33 && m.ringCd <= 0 && d < 620) {
              m.ringCd = Math.max(8, 14 - ((m.rageStage || 1) - 1) * 3);
              const ringN = Math.round(12 + kidsRage * 8);
              const ringSpd = 210 + kidsRage * 70;
              const ringOff = Math.random() * Math.PI * 2;
              for (let ri = 0; ri < ringN; ri++) {
                const ang = ringOff + (ri / ringN) * Math.PI * 2;
                ebolts.push({ x: m.x, y: m.y - (m.kidsH || 120) * 0.55 + 14, vx: Math.cos(ang) * ringSpd, vy: Math.sin(ang) * ringSpd, life: 3.2, col: "#f9a8d4", src: m.name || "고양이" });
              }
              sfx.whip();
              texts.push({ x: m.x, y: m.y - (m.kidsH || 120) - 22, txt: "원형 츄르 탄막!", color: "#f9a8d4", life: 0.7, maxLife: 0.7, size: 14 });
            }
          }
          if (!m.isFinal) {
            m.bossDashCd = (m.bossDashCd ?? 5.5) - dt;
            if (m.bossDashCd <= 0 && d > 170 && d < 620) {
              m.bossDashCd = 6.0;
              const step = Math.min(120, d - 110);
              pops.push({ ring: true, x: m.x, y: m.y - 20, r: 10, maxR: 46, life: 0.28, maxLife: 0.28, color: "#f9a8d4" });
              m.x += (dx / d) * step;
              m.y += (dy / d) * step;
              pops.push({ ring: true, x: m.x, y: m.y - 20, r: 12, maxR: 54, life: 0.30, maxLife: 0.30, color: "#f9a8d4" });
              texts.push({ x: m.x, y: m.y - (m.kidsH || 120) - 22, txt: "폴짝!", color: "#fbcfe8", life: 0.55, maxLife: 0.55, size: 13 });
            }
          }
        } else if (m.isBoss && m.isFinal) {
          // Final Boss 데빌로드: Escalating rage over 3 minutes + random patterns!
          m.bossAge = (m.bossAge || 0) + dt;
          const rage = Math.min(1, m.bossAge / 180); // 0 -> 1 over 3 minutes!
          const newRS = rage >= 1 ? 3 : rage >= 0.66 ? 2 : rage >= 0.33 ? 1 : 0;
          if (newRS > (m.rageStage || 0)) {
            m.rageStage = newRS;
            const labels = ["", "🔥 데빌로드 광폭화 1단계!", "🔥🔥 데빌로드 광폭화 2단계!", "💀 데빌로드 최종 폭주!!"];
            showToast(labels[newRS]);
            shake = Math.max(shake, 14 + newRS * 3);
            sfx.boss();
          }
          const cdMul = 1 - rage * 0.52; // 1.0x -> 0.48x cooldown!
          if (m.chargeState === "tele") {
            m.chargeT -= dt;
            if (m.chargeT <= 0) {
              m.chargeState = "dash";
              m.chargeT = 0.72 + rage * 0.14;
              sfx.boss();
              shake = Math.max(shake, 8 + rage * 6);
              texts.push({ x: m.x, y: m.y - 96, txt: rage >= 0.66 ? "광폭 돌진!" : "돌진!", color: "#f87171", life: 0.7, maxLife: 0.7, size: 16 });
            }
          } else if (m.chargeState === "dash") {
            m.chargeT -= dt;
            const dashSpd = (540 + rage * 190) * GLOBAL_PACE * kidsPace();
            m.x += m.chargeDx * dashSpd * dt;
            m.y += m.chargeDy * dashSpd * dt;
            resolveObstacles(m, m.radius);
            if (m.chargeT <= 0) m.chargeState = "none";
          } else {
            m.summonCd = (m.summonCd ?? 45) - dt;
            m.patCd = (m.patCd ?? 2.6) - dt;
            if (m.patCd <= 0 && d < 900) {
              const pat = m.summonCd <= 0 ? 3 : Math.floor(Math.random() * 3);
              if (pat === 3) m.summonCd = 60 - rage * 15; // 60s -> 45s
              if (pat === 0) {
                // 1) 탄막: 12 -> 20-way hellfire ring + 5 -> 9 aimed golden bolts!
                m.patCd = Math.max(1.25, 2.6 * cdMul);
                const baseAng = Math.atan2(dy, dx);
                const ringN = Math.round(12 + rage * 8);
                const bSpd = 305 + rage * 80;
                for (let bi = 0; bi < ringN; bi++) {
                  const ang = baseAng + (bi / ringN) * Math.PI * 2;
                  ebolts.push({ x: m.x, y: m.y - 38, vx: Math.cos(ang) * bSpd, vy: Math.sin(ang) * bSpd, life: 3.4, col: "#ef4444", src: m.name || "보스" });
                }
                const fanHalf = 2 + Math.round(rage * 2);
                const gSpd = 375 + rage * 85;
                for (let bi = -fanHalf; bi <= fanHalf; bi++) {
                  const ang = baseAng + bi * 0.14;
                  ebolts.push({ x: m.x, y: m.y - 38, vx: Math.cos(ang) * gSpd, vy: Math.sin(ang) * gSpd, life: 3.2, col: "#fde047", src: m.name || "보스" });
                }
                sfx.whip();
                texts.push({ x: m.x, y: m.y - 96, txt: rage >= 0.66 ? "🔥 폭주 탄막!" : "🔥 지옥 탄막!", color: "#f87171", life: 0.8, maxLife: 0.8, size: 15 });
              } else if (pat === 1) {
                // 2) 돌진: faster telegraph + faster dash as rage rises!
                m.patCd = Math.max(1.4, 3.0 * cdMul);
                const ang = Math.atan2(dy, dx);
                m.chargeDx = Math.cos(ang);
                m.chargeDy = Math.sin(ang);
                m.chargeState = "tele";
                m.chargeT = Math.max(0.42, 0.72 - rage * 0.30);
                texts.push({ x: m.x, y: m.y - 96, txt: "⚠ 돌진 준비!", color: "#fb923c", life: m.chargeT, maxLife: m.chargeT, size: 15 });
              } else if (pat === 2) {
                // 3) 레이저: 2 -> 3 -> 4 thick crimson beams!
                m.patCd = Math.max(1.45, 3.1 * cdMul);
                const baseAng = Math.atan2((player.y - 16) - (m.y - 36), player.x - m.x);
                const lCnt = rage >= 0.66 ? 4 : (rage >= 0.33 ? 3 : 2);
                const teleT = Math.max(0.62, 0.95 - rage * 0.33);
                for (let li = 0; li < lCnt; li++) {
                  const off = (li - (lCnt - 1) / 2) * 0.18;
                  lasers.push({ x: m.x, y: m.y - 36, ang: baseAng + off, len: 1300, phase: "tele", t: teleT, maxTele: teleT, hit: false });
                }
                sfx.boss();
                texts.push({ x: m.x, y: m.y - 96, txt: lCnt >= 4 ? "⚡ 4연 지옥 레이저!" : "⚡ 지옥 레이저!", color: "#fca5a5", life: 0.85, maxLife: 0.85, size: 15 });
              } else {
                // 4) 포위 소환: 24 -> 36 검은 악마!
                m.patCd = Math.max(1.8, 3.4 * cdMul);
                const ringCnt = Math.round(24 + rage * 12);
                const baseR = Math.min(VW, VH) * 0.44 + 70;
                for (let ri = 0; ri < ringCnt; ri++) {
                  const a = (ri / ringCnt) * Math.PI * 2;
                  spawnMobAt(player.x + Math.cos(a) * baseR, player.y + Math.sin(a) * baseR);
                }
                sfx.boss();
                shake = Math.max(shake, 10 + rage * 4);
                texts.push({ x: m.x, y: m.y - 96, txt: "💀 악마 포위 소환!", color: "#e879f9", life: 0.9, maxLife: 0.9, size: 15 });
              }
            }
          }
        } else if (m.isBoss) {
          // Mid-bosses (3~18m): themed fan barrage + blink leap
          m.bossBoltCd = (m.bossBoltCd ?? 2.2) - dt;
          if (m.bossBoltCd <= 0 && d < 560) {
            m.bossBoltCd = m.stageTheme >= 5 ? 1.5 : (m.stageTheme >= 4 ? 1.7 : (m.stageTheme >= 3 ? 2.4 : 3.2));
            const ti = m.stageTheme ?? 0;
            const bCols = ["#38bdf8", "#f87171", "#fb923c", "#4ade80", "#bae6fd", "#ef4444", "#dc2626"];
            const col = bCols[ti] || "#f87171";
            const cnt = ti >= 5 ? 8 : ti >= 4 ? 7 : ti >= 2 ? 5 : 3;
            const baseAng = Math.atan2(dy, dx);
            const spread = 0.22;
            const bspd = ti >= 5 ? 320 : (ti >= 4 ? 305 : 275);
            for (let bi = 0; bi < cnt; bi++) {
              const ang = baseAng + (bi - (cnt - 1) / 2) * spread;
              ebolts.push({
                x: m.x, y: m.y - 24,
                vx: Math.cos(ang) * bspd,
                vy: Math.sin(ang) * bspd,
                life: 3.0,
                col,
                src: m.name || "보스",
              });
            }
            sfx.whip();
            texts.push({ x: m.x, y: m.y - 62, txt: "탄막!", color: col, life: 0.55, maxLife: 0.55, size: 13 });
          }
          m.bossDashCd = (m.bossDashCd ?? 4.8) - dt;
          if (m.bossDashCd <= 0 && d > 165 && d < 620) {
            m.bossDashCd = m.stageTheme >= 5 ? 2.9 : (m.stageTheme >= 4 ? 3.2 : (m.stageTheme >= 3 ? 4.5 : 6.0));
            const step = Math.min(m.stageTheme >= 5 ? 165 : (m.stageTheme >= 4 ? 160 : 130), d - 105);
            const ti = m.stageTheme ?? 0;
            const dCols = ["#38bdf8", "#f87171", "#fb923c", "#4ade80", "#bae6fd", "#ef4444", "#dc2626"];
            const dCol = dCols[ti] || "#fde047";
            pops.push({ ring: true, x: m.x, y: m.y - 20, r: 10, maxR: 46, life: 0.28, maxLife: 0.28, color: dCol });
            m.x += (dx / d) * step;
            m.y += (dy / d) * step;
            resolveObstacles(m, m.radius);
            pops.push({ ring: true, x: m.x, y: m.y - 20, r: 12, maxR: 54, life: 0.30, maxLife: 0.30, color: dCol });
            shake = Math.max(shake, 5);
            texts.push({ x: m.x, y: m.y - 62, txt: "점멸!", color: dCols[ti] || "#fde047", life: 0.55, maxLife: 0.55, size: 13 });
          }
        }
      }
      if ((m.phaseT || 0) > 0) {
        m.phaseT -= dt;
      } else {
        const wn = { x: 0, y: 0 };
        const hitW = resolveObstacles(m, m.isBoss ? 24 : 13, wn);
        if (hitW && !m.isGoblin) {
          const wl = Math.hypot(wn.x, wn.y) || 1;
          const nx = wn.x / wl, ny = wn.y / wl;
          // Tangent vector along wall
          let tx = -ny, ty = nx;
          if (!m.slideT || m.slideT <= 0) {
            // Pick tangent side aligned with player direction (or random tie-break)
            const dot = tx * dx + ty * dy;
            m.slideSign = Math.abs(dot) > 4 ? (dot > 0 ? 1 : -1) : (Math.random() < 0.5 ? 1 : -1);
            m.slideT = 0.65;
          } else {
            m.slideT -= dt;
          }
          const slSpd = m.speed * 0.92;
          m.x += tx * m.slideSign * slSpd * dt;
          m.y += ty * m.slideSign * slSpd * dt;
          resolveObstacles(m, m.isBoss ? 24 : 13);
          m.stuckT = (m.stuckT || 0) + dt;
          if (m.stuckT >= 1.8) {
            m.stuckT = 0;
            m.phaseT = 0.72; // briefly phase around dead-end corner
          }
        } else {
          m.stuckT = Math.max(0, (m.stuckT || 0) - dt * 1.5);
          if (m.slideT > 0) m.slideT -= dt;
        }
      }

      // Soft separation with a few neighbors (keeps hordes chunky and readable)
      if (!m.isBoss && i % 2 === 0) {
        for (let j = i + 1; j < Math.min(mobs.length, i + 7); j++) {
          const o = mobs[j];
          const sx = m.x - o.x, sy = m.y - o.y;
          const sd = Math.hypot(sx, sy);
          if (sd > 0.5 && sd < 24) {
            const push = (24 - sd) * 0.4;
            m.x += (sx / sd) * push * dt * 4;
            m.y += (sy / sd) * push * dt * 4;
          }
        }
      }

      // Hit player?
      // v412: 🐾 자녀 모드 — 접촉 판정 2배(m.radius + 28) · 넉백·무적 없음 · 접촉한 고양이마다 매 프레임 지속 피해(1.0 HP/s)
      if (isKidsModeActive()) {
        if (!m.isGoblin && d < m.radius + 28) {
          const _kDps = kidsContactDps();
          if (_kDps > 0) {
            hp = Math.max(0, hp - _kDps * dt);
            if ((elapsed * 5) % 1 < 0.2) player.hurtFlash = Math.max(player.hurtFlash, 0.04); // v412: 은은한 5Hz 피격 펄스 (멈춤·넉백 없음)
            lastDamageSource = `접촉(${m.name || m.kind || "몹"})`;
            // v530: 🐠 수족관 피해반사 — 집사 모드에서도 발동 (연속 접촉 피해라 몹별 1.2초 쿨다운으로 확률 판정)
            if ((m.aqReflectCd || 0) <= 0) {
              m.aqReflectCd = 1.2;
              try { aquariumReflectStrike(m); } catch (e) {}
            }
            if (hp <= 0) {
              if (handleFatalHit()) return;
            }
          }
        }
      } else if (!m.isGoblin && d < m.radius + 14 && invuln <= 0) {
        if (Math.random() < evadeChance()) {
          sfx.miss();
          invuln = 0.125;
          runMisses++;
          texts.push({ x: player.x, y: player.y - 46, txt: "MISS", color: "#4ade80", life: 0.72, maxLife: 0.72, size: 18 });
        } else if (Math.random() < blockChance()) {
          sfx.block();
          invuln = 0.125;
          runBlocks++;
          player.blockGlow = 0.45;
          texts.push({ x: player.x, y: player.y - 46, txt: "BLOCK!", color: "#22d3ee", life: 0.72, maxLife: 0.72, size: 18 });
        } else {
          const d = hitDmg(m.isBoss ? (isKidsModeActive() ? 1.0 : 2.0) : 1.0); // v373: 보스 접촉 2.0배 · 일반 몹 접촉 1.0배 · v402: 자녀 모드 보스 접촉 1.0배
          sfx.hurt();
          hp = Math.max(0, Math.round((hp - d) * 100) / 100);
          invuln = 0.20;
          runHitsTaken++; lastDamageSource = `접촉(${m.name || m.kind || "몹"})`;
          player.hurtFlash = 0.35;
          texts.push({ x: player.x, y: player.y - 42, txt: `-${d} ♥`, color: dmgReduce() > 0 ? "#c084fc" : "#f87171", life: 0.65, maxLife: 0.65, size: 15 });
          // v341: stronger wall-safe knockback on nearby mobs + crisp player knockback away from the hitting mob
          for (const k of mobs) {
            const kx = k.x - player.x, ky = k.y - player.y;
            const kd = Math.hypot(kx, ky) || 1;
            if (kd < 80) knockbackStep(k, k.radius || 17, (kx / kd) * 48, (ky / kd) * 48);
          }
          applyPlayerKnockback(dx, dy, 22);
          // v530: 🐠 수족관 컬렉션 옵션 — 피해반사 (일반 / 일반 8-14 전용 · 랭크 공정 모드 0% 차단)
          try { aquariumReflectStrike(m); } catch (e) {}
          if (hp <= 0) {
            if (handleFatalHit()) return;
          }
        }
      }
    }

    // Pops & floating text
    pops.forEach(p => {
      p.life -= dt;
      if (p.spearArc) { /* v487: 🛡️ 꿀밍 홀리 스피어 궤적 — 물리 이동 없음 (life만 감소) */ }
      else if (p.ring) p.r = p.maxR * (1 - p.life / p.maxLife);
      else if (p.kind === "proj") p.t += dt; // v639: 🎆 기본 공격 발광 투사체 궤적 (위치는 진행도로 계산 · v640 권진아·애만)
      else if (p.kind === "clockRing") p.r = p.maxR * (1 - Math.pow(1 - Math.max(0, p.life / p.maxLife), 2)); // v639: ⏱ 스톱 시계 눈금 파동 링 (ease-out 확장)
      else if (p.kind === "crossSpark" || p.kind === "clockSpoke" || p.kind === "libBurst") { /* v640: ⚡ 고정 좌표 즉발 팝 — 이동 없음 (v639 crossSpark/clockSpoke NaN 방지) */ }
      else if (p.kind === "feather" || p.kind === "shard" || p.kind === "starDust") {
        // v583: 🪶 녹 깃털 파편 — 사방으로 회전하며 흘날려 스르르 소멸 · v639: 애 크리스탈 파편(shard) · 도서관 별가루(starDust) 동일 물리
        p.x += p.vx * dt; p.y += p.vy * dt;
        const damp = Math.pow(0.08, dt);
        p.vx *= damp; p.vy = p.vy * damp + 10 * dt;
        p.rot = (p.rot || 0) + (p.rotV || 0) * dt;
      }
      else if (p.kind === "heart" || p.kind === "star") {
        // v404: 자녀 모드 하트·반짝이 — 둥실둥실 떠오르며 잔잔히 감속 (기존 사각 파편 물리는 그대로)
        p.x += p.vx * dt; p.y += p.vy * dt;
        const damp = Math.pow(p.kind === "heart" ? 0.1 : 0.02, dt);
        p.vx *= damp; p.vy = p.vy * damp - (p.kind === "heart" ? 30 : 10) * dt;
      }
      else if (p.kind === "wind") {
        // v586: 🪶 바람의 질주 — 뒤쪽으로 스치는 바람 줄기
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= Math.pow(0.25, dt); p.vy *= Math.pow(0.25, dt);
      }
      else { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; }
    });
    pops = pops.filter(p => p.life > 0);
    capNokPops(); // v627: 🪶 파티클 폭주 방어 — pops 상한 220개 (초과 시 오래된 앞부분 정리 · 렌더 전용)
    texts.forEach(t => { t.life -= dt; t.y -= 28 * dt; });
    texts = texts.filter(t => t.life > 0);
  }

  // Render
  // Offscreen pre-baked sprite cache (ELIMINATES costly per-frame ctx.filter CPU lag on PC/mobile!)
  const bakedCache = {};
  function getBakedSprite(baseKey, filterStr, variantKey) {
    if (bakedCache[variantKey]) return bakedCache[variantKey];
    const im = imgs[baseKey];
    if (!im || !im.complete || im.naturalWidth === 0) return null;
    const c = document.createElement("canvas");
    c.width = im.naturalWidth;
    c.height = im.naturalHeight;
    const gx = c.getContext("2d");
    gx.filter = filterStr;
    gx.drawImage(im, 0, 0);
    bakedCache[variantKey] = c;
    return c;
  }

  // === v340: Random visual-only weather (clear / cloudy / drizzle / storm / snow) — ZERO gameplay impact ===
  const WEATHERS = {
    clear:   { id: "clear",   name: "맑음",   icon: "☀️" },
    cloudy:  { id: "cloudy",  name: "흐림",   icon: "☁️" },
    drizzle: { id: "drizzle", name: "가랑비", icon: "🌦️" },
    storm:   { id: "storm",   name: "폭우",   icon: "⛈️" },
    snow:    { id: "snow",    name: "눈",     icon: "❄️" },
  };
  const WEATHER_IDS = ["clear", "cloudy", "drizzle", "storm", "snow"];
  let runWeather = "clear";
  let weatherParticles = [];
  let weatherLastNow = 0;
  let lightningTimer = 0;
  let lightningFlash = 0;
  let thunderTimer = 0;
  // === v341: 흐림(cloudy) 뿌연 안개구름 — 2겹 패럴랙스(뒤: 크고 느린 안개 덩어리 / 앞: 작고 빠른 안개 가닥), 연출 전용 ===
  const CLOUDY_HAZE = "rgba(30,41,59,0.10)"; // mild cool overcast tint — keeps floor/enemies/player/boss telegraphs crisp
  const CLOUDY_LAYER_SPECS = [
    { layer: "back",  count: 5, rgb: "203,213,225", rMin: 0.24, rMax: 0.36, spdMin: 0.022, spdMax: 0.032, aMin: 0.14, aMax: 0.18, puffs: 5, spreadX: 0.34, spreadY: 0.12, yMin: 0.12, yMax: 0.84 },
    { layer: "front", count: 7, rgb: "226,232,240", rMin: 0.11, rMax: 0.18, spdMin: 0.040, spdMax: 0.058, aMin: 0.10, aMax: 0.13, puffs: 4, spreadX: 0.20, spreadY: 0.08, yMin: 0.14, yMax: 0.88 },
  ];
  function buildCloudyBanks() {
    const banks = [];
    for (const L of CLOUDY_LAYER_SPECS) {
      for (let i = 0; i < L.count; i++) {
        const puffs = [];
        let extent = 0;
        for (let j = 0; j < L.puffs; j++) {
          const t = L.puffs > 1 ? (j / (L.puffs - 1)) * 2 - 1 : 0; // -1..1 across the bank
          const dx = t * L.spreadX * (0.65 + Math.random() * 0.35) + (Math.random() - 0.5) * 0.05;
          const dy = (Math.random() - 0.5) * 2 * L.spreadY + (1 - Math.abs(t)) * L.spreadY * 0.3;
          const r = L.rMin + Math.random() * (L.rMax - L.rMin);
          const a = L.aMin + Math.random() * (L.aMax - L.aMin);
          puffs.push({ dx, dy, r, a });
          extent = Math.max(extent, Math.abs(dx) + r);
        }
        banks.push({
          layer: L.layer, rgb: L.rgb,
          phase: ((i + Math.random() * 0.6) / L.count) % 1,
          y: L.yMin + Math.random() * (L.yMax - L.yMin),
          speed: L.spdMin + Math.random() * (L.spdMax - L.spdMin),
          extent, // bank half-width in VW units (max |dx| + r) → wrap margin
          bobSpd: 0.22 + Math.random() * 0.3,
          bobPhase: Math.random() * Math.PI * 2,
          bobAmp: 0.005 + Math.random() * 0.007,
          _cx: 0,
          puffs,
        });
      }
    }
    return banks;
  }
  function updateWeatherBadge() {
    const el = document.getElementById("weatherBadge");
    if (!el) return;
    const wid = WEATHERS[runWeather] ? runWeather : "clear";
    const w = WEATHERS[wid];
    el.textContent = `${w.icon} ${weatherNameDisp(wid)}`;
    el.style.borderColor = runWeather === "storm" ? "#93c5fd" : runWeather === "snow" ? "#bae6fd" : runWeather === "drizzle" ? "#7dd3fc" : "#94a3b8";
  }
  function setRunWeather(id) {
    runWeather = WEATHERS[id] ? id : "clear";
    weatherParticles = [];
    weatherLastNow = 0;
    lightningFlash = 0;
    thunderTimer = 0;
    lightningTimer = 0;
    if (runWeather === "drizzle" || runWeather === "storm") {
      const cnt = runWeather === "storm" ? 95 : 38;
      for (let i = 0; i < cnt; i++) weatherParticles.push({ x: Math.random(), y: Math.random(), len: Math.random(), spd: Math.random() });
      if (runWeather === "storm") lightningTimer = 7 + Math.random() * 9; // first flash in 7~16s
    } else if (runWeather === "snow") {
      for (let i = 0; i < 52; i++) weatherParticles.push({ x: Math.random(), y: Math.random(), r: Math.random(), spd: Math.random(), sway: Math.random() * Math.PI * 2, ph: 0.6 + Math.random() * 1.2 });
    } else if (runWeather === "cloudy") {
      weatherParticles = buildCloudyBanks(); // v341: 2 parallax layers of soft misty cloud banks
    }
    updateWeatherBadge();
  }
  function rollRunWeather() {
    if (isKidsModeActive()) { setRunWeather("clear"); return; } // v402: 자녀 모드는 항상 맑음 (어두운 날씨·번개 없음)
    setRunWeather(WEATHER_IDS[Math.floor(Math.random() * WEATHER_IDS.length)]);
  }
  function sfxThunder() {
    if (!soundOn) return;
    if (typeof _isIosAudio !== "undefined" && _isIosAudio && typeof _playIosHtmlSfx === "function") { _playIosHtmlSfx("thunder", UI_SFX_DEF.thunder); return; } // v610: iOS Safari — HTMLAudio 경로
    // gentle low rolling thunder — soft volume, never harsh
    darkNoise(1.1, 0.055, "lowpass", 190, 60, 0);
    darkNoise(1.8, 0.032, "lowpass", 110, 45, 0.12);
    darkTone(58, 1.4, "sine", 0.045, 34, 140, 0.02);
  }
  function drawWeather(now, camX, camY) {
    if (mode === "title") return;
    if (isKidsModeActive()) return; // v402: 자녀 모드는 어두운 비·번개·눈 연출 없이 화사하게
    const w = runWeather;
    if (!WEATHERS[w] || w === "clear") return;
    const wt = now / 1000;
    const wdt = weatherLastNow ? Math.min(0.1, Math.max(0, (now - weatherLastNow) / 1000)) : 0;
    weatherLastNow = now;
    ctx.save();
    if (w === "cloudy") {
      // v341: 뿌연 안개구름 — mild cool overcast haze + 2 parallax layers of overlapping soft radial puffs
      // v438: 안개 덩어리를 화면이 아니라 맵(월드) 좌표에 고정 — 카메라(camX/camY) 이동의 반대 방향으로 흘러 걷는 느낌이 산다
      ctx.fillStyle = CLOUDY_HAZE;
      ctx.fillRect(0, 0, VW, VH);
      const _cmX = (typeof camX === "number" && isFinite(camX)) ? camX : 0;
      const _cmY = (typeof camY === "number" && isFinite(camY)) ? camY : 0;
      const _camZoom = VW <= 600 ? 0.85 : 1.0; // draw()의 camZoom과 동일 — 화면 픽셀 기준 이동량
      for (const p of weatherParticles) {
        const margin = p.extent * VW + 6;          // wrap margin ≥ full bank half-width → wraps fully off-screen
        const spanX = VW + margin * 2;
        const spanY = VH + margin * 2;
        if (!(spanX > 0) || !(spanY > 0)) continue;
        const par = p.layer === "front" ? 0.96 : 0.85; // v438: 뒤/앞 안개 모두 맵에 붙어 카메라를 따라 흐른다
        const wx = p.phase * spanX + wt * p.speed * VW - _cmX * _camZoom * par;     // 바람 + 월드 앵커
        const wy = p.y * spanY - _cmY * _camZoom * par + Math.sin(wt * p.bobSpd + p.bobPhase) * p.bobAmp * VH;
        const cx = ((wx % spanX) + spanX) % spanX - margin;
        const cy = ((wy % spanY) + spanY) % spanY - margin;
        p._cx = cx; p._cy = cy; p._par = par;       // exposed for verified wrap checks (zero cost)
        if (cx + margin < 0 || cx - margin > VW) continue; // bank entirely off-screen
        for (const q of p.puffs) {
          const px = cx + q.dx * VW;
          const py = cy + q.dy * VH;
          const r = q.r * VW;
          if (!(r > 0.5) || px + r < 0 || px - r > VW || py + r < 0 || py - r > VH) continue; // alpha is 0 at radius r → no pop
          // v640: ⚡ 매 프레임 createRadialGradient 제거 → 안개 퍼프 1회 베이크 스프라이트 drawImage (알파 0.01 단위 캐시)
          const _aq = Math.round(q.a * 100) / 100;
          const _ck = "cloud_" + p.rgb + "_" + _aq.toFixed(2);
          ensureGlowSpec(_ck, 64, 0, [[0, `rgba(${p.rgb},${_aq})`], [0.55, `rgba(${p.rgb},${(_aq * 0.5).toFixed(3)})`], [1, `rgba(${p.rgb},0)`]]);
          drawNokGlowSprite(ctx, _ck, px, py, r);
        }
      }
    } else if (w === "drizzle" || w === "storm") {
      const storm = w === "storm";
      ctx.fillStyle = storm ? "rgba(10,16,32,0.28)" : "rgba(15,23,42,0.10)";
      ctx.fillRect(0, 0, VW, VH);
      ctx.lineCap = "round";
      ctx.lineWidth = storm ? 1.15 : 0.8;
      ctx.strokeStyle = storm ? "rgba(191,219,254,0.42)" : "rgba(186,230,253,0.34)";
      ctx.beginPath();
      const fall = storm ? 1.45 : 0.85;
      for (const p of weatherParticles) {
        const prog = (p.y + wt * fall * (0.75 + p.spd * 0.5)) % 1;
        const x = ((p.x + prog * 0.16) % 1) * VW;
        const y = prog * VH;
        const len = storm ? (16 + p.len * 22) : (8 + p.len * 11);
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.20, y - len);
      }
      ctx.stroke();
      // occasional soft tiny ground splash ripples
      const rippleN = storm ? 6 : 4;
      const rippleSpd = storm ? 1.25 : 0.8;
      for (let i = 0; i < rippleN; i++) {
        const cyc = wt * rippleSpd + i * 0.37;
        const ph = cyc % 1;
        const cInt = Math.floor(cyc);
        const rx = (0.08 + (Math.abs(Math.sin((i + 1) * 12.9898 + cInt * 78.233)) % 1) * 0.84) * VW;
        const ry = (0.16 + (Math.abs(Math.sin((i + 1) * 39.346 + cInt * 11.135)) % 1) * 0.76) * VH;
        const rr = 2 + ph * 9;
        ctx.strokeStyle = `rgba(186,230,253,${((1 - ph) * (storm ? 0.30 : 0.26)).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(rx, ry, rr, rr * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (storm) {
        if (mode === "play") {
          if (lightningTimer > 0) lightningTimer -= wdt;
          if (lightningTimer <= 0 && lightningFlash <= 0 && thunderTimer <= 0) {
            lightningFlash = 0.26;                       // crisp flash (s)
            thunderTimer = 0.30 + Math.random() * 0.40;  // delayed low rumble
            lightningTimer = 7 + Math.random() * 9;      // next flash 7~16s later
          }
          if (thunderTimer > 0) {
            thunderTimer -= wdt;
            if (thunderTimer <= 0) { thunderTimer = 0; try { sfxThunder(); } catch (e) {} }
          }
        }
        if (lightningFlash > 0) {
          lightningFlash = Math.max(0, lightningFlash - wdt);
          const fa = Math.min(0.34, lightningFlash * 1.5);
          if (fa > 0.01) {
            ctx.fillStyle = `rgba(219,234,254,${fa.toFixed(3)})`;
            ctx.fillRect(0, 0, VW, VH);
          }
        }
      }
    } else if (w === "snow") {
      ctx.fillStyle = "rgba(148,197,255,0.09)";
      ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = "rgba(248,250,252,0.86)";
      for (const p of weatherParticles) {
        const prog = (p.y + wt * (0.035 + p.spd * 0.05)) % 1;
        const sway = Math.sin(wt * 0.7 * p.ph + p.sway) * 0.035;
        const x = ((((p.x + sway) % 1) + 1) % 1) * VW;
        const y = prog * VH;
        const s = 1.6 + p.r * 2.4;
        ctx.fillRect(x, y, s, s);
      }
    }
    ctx.restore();
  }

  // === v404: 🍢 자녀 모드(고양이동산) 전용 — 빙글빙글 츄르 투척 이펙트 ===
  // 일반·랭크의 턴 언데드 황금 코일 VFX는 손대지 않고, isKidsModeActive()일 때만 이 경로로 그린다.
  const CHURU_WRAP_COLORS = [
    { band: "#f9a8d4", dk: "#ec4899", light: "#fdf2f8", mark: "#ffffff" }, // 0 딸기우유 핑크
    { band: "#86efac", dk: "#16a34a", light: "#f0fdf4", mark: "#ffffff" }, // 1 참치 민트
    { band: "#7dd3fc", dk: "#0284c7", light: "#f0f9ff", mark: "#ffffff" }, // 2 연어 스카이
    { band: "#fdba74", dk: "#ea580c", light: "#fff7ed", mark: "#ffffff" }, // 3 복숭아
    { band: "#c4b5fd", dk: "#7c3aed", light: "#f5f3ff", mark: "#ffffff" }, // 4 포도
    { band: "#fde047", dk: "#ca8a04", light: "#fefce8", mark: "#92400e" }, // 5 골드 (캐러멜 하트)
    { band: "#f472b6", dk: "#be185d", light: "#fff1f2", mark: "#ffffff" }, // 6 로즈
    { band: "#5eead4", dk: "#0d9488", light: "#f0fdfa", mark: "#0f766e" }, // 7 아쿠아 (청록 하트)
  ];
  const churuSpriteCache = {};
  const kidsChuruTierIdx = () => Math.max(0, Math.min(7, (upgLv.turn_undead || 1) - 1));
  function getChuruSprite(tierIdx) {
    const idx = Math.max(0, Math.min(CHURU_WRAP_COLORS.length - 1, tierIdx | 0));
    if (churuSpriteCache[idx]) return churuSpriteCache[idx];
    const f = CHURU_WRAP_COLORS[idx];
    const c = document.createElement("canvas");
    c.width = 24; c.height = 12;
    const g = c.getContext("2d");
    const R = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const K = "#8b5a3c", C = "#fff8ea", C2 = "#f1d7a8", H = "#ffffff", E = "#e8b98a";
    // 둥근 막대 모양 바깥선
    R(2, 1, 19, 10, K);
    R(1, 2, 21, 8, K);
    // 크림색 츄르 본체 + 아래 그늘 + 위 하이라이트
    R(2, 2, 19, 8, C);
    R(2, 8, 19, 2, C2);
    R(3, 2, 17, 1, H);
    // 양 끝 봉지 크림프 결
    R(1, 3, 1, 6, E); R(2, 3, 1, 6, C2);
    R(21, 3, 1, 6, E); R(20, 3, 1, 6, C2);
    // 등급별 파스텔 포장 띠 (가운데 하트 마크 자리)
    R(7, 2, 9, 8, f.band);
    R(8, 2, 7, 1, f.light);
    R(7, 8, 9, 2, f.dk);
    R(7, 2, 1, 6, f.dk); R(15, 2, 1, 6, f.dk);
    // 띠 가운데 포장 하트 마크 (7×5 픽셀)
    R(9, 3, 2, 1, f.mark); R(12, 3, 2, 1, f.mark);
    R(8, 4, 7, 2, f.mark);
    R(9, 6, 5, 1, f.mark);
    R(11, 7, 1, 1, f.mark);
    // 왼쪽 크림 반짝 하이라이트
    R(4, 4, 2, 1, H);
    churuSpriteCache[idx] = c;
    return c;
  }
  // 7×6 픽셀 하트 (W = 하얀 광택)
  const PIXEL_HEART_BMP = [
    ".XX.XX.",
    "XWXXXXX",
    "XWXXXXX",
    ".XXXXX.",
    "..XXX..",
    "...X...",
  ];
  function drawPixelHeart(g, x, y, unit, color) {
    const u = Math.max(1, Math.round(unit) || 2);
    const x0 = Math.round(x - 3.5 * u), y0 = Math.round(y - 3 * u);
    for (let r = 0; r < PIXEL_HEART_BMP.length; r++) {
      const row = PIXEL_HEART_BMP[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === ".") continue;
        g.fillStyle = ch === "W" ? "#fff5f7" : color;
        g.fillRect(x0 + c * u, y0 + r * u, u, u);
      }
    }
  }
  function drawTwinkleStar(g, x, y, arm, color, twinkle) {
    const a = Math.max(2, Math.round(arm * (0.6 + 0.4 * Math.abs(Math.sin(twinkle * 7.2)))));
    const cx = Math.round(x), cy = Math.round(y);
    g.fillStyle = color;
    g.fillRect(cx - 1, cy - a, 2, a * 2 + 2);
    g.fillRect(cx - a, cy - 1, a * 2 + 2, 2);
    g.fillStyle = "#fffdf5";
    g.fillRect(cx - 1, cy - 1, 3, 3);
  }
  // 하트·반짝이 퐁! 버스트 (자녀 모드 전용 — 사각파편 대신 하트·별이 둥실둥실)
  function kidsHeartBurst(x, y, cnt, sc, isKing) {
    const n = Math.max(3, cnt | 0);
    const heartCols = ["#f472b6", "#fb7185", "#fda4af", "#f9a8d4"];
    const starCols = ["#fde047", "#fbcfe8", "#fef08a"];
    for (let i = 0; i < n; i++) {
      const isStar = (i % 3 === 2);
      const ang = -Math.PI / 2 + (i - (n - 1) / 2) * 0.4 + (Math.random() - 0.5) * 0.22;
      const sp = (44 + Math.random() * 54) * (isKing ? 1.15 : 1);
      const life = (isStar ? 0.5 : 0.66) + Math.random() * 0.26;
      pops.push({
        kind: isStar ? "star" : "heart",
        x: x + (Math.random() - 0.5) * (isKing ? 34 : 22),
        y: y - Math.random() * 10,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        size: isStar ? 5 + Math.round(Math.random() * 2) : (Math.random() < 0.3 ? 3 : 2),
        color: isStar ? starCols[i % starCols.length] : heartCols[i % heartCols.length],
        life, maxLife: life,
      });
    }
    pops.push({ ring: true, x, y, r: 6, maxR: 24 + Math.min(3.5, Number(sc) || 1) * 9, life: 0.26, maxLife: 0.26, color: "#fbcfe8" });
  }
  // 빙글빙글 포물선 위치
  function kidsChuruPoint(ox, oy, cx, cy, arcH, u) {
    return { x: ox + (cx - ox) * u, y: oy + (cy - oy) * u - Math.sin(u * Math.PI) * arcH };
  }
  // === v405: 🍢 자녀 모드 만족도 게이지 (일반 고양이 머리 위 파스텔 핑크 하트 바, 0% → 100%) ===
  function kidsChuruMaxHits() {
    // 0~3m 2방 · 3~6m 3방 · 6~9m 4방 · 9~12m 5방 · 12~15m 6방 · 15m+ 7방
    return 2 + Math.floor(Math.max(0, Number(elapsed) || 0) / 180);
  }
  function kidsChuruFillPop(x, y) {
    // 한 방 먹을 때마다 살짝 둥실 올라오는 미니 하트 퐁
    pops.push({
      kind: "heart",
      x: x + (Math.random() - 0.5) * 14,
      y: y - 8,
      vx: (Math.random() - 0.5) * 22,
      vy: -32 - Math.random() * 16,
      size: 2,
      color: "#f472b6",
      life: 0.66, maxLife: 0.66,
    });
  }
  function drawKidsSatisfactionBar(m, kSize, kbob) {
    const fill = Number(m && m.churuFill) || 0;
    if (fill <= 0) return; // 한 대도 안 맞은 고양이는 깔끔하게 숨김 (40+ 고양이도 산만하지 않게)
    const max = Math.max(1, Number(m.churuMax) || kidsChuruMaxHits());
    const ratio = Math.max(0, Math.min(1, fill / max));
    const bump = Math.max(0, Math.min(1, (Number(m.churuBump) || 0) / 0.28));
    const bw = 36;
    const bh = 4 + Math.round(bump * 2);
    const bx = Math.round(m.x - bw / 2);
    const by = Math.round(m.y + (Number(kbob) || 0) - kSize - 2 - bump * 2);
    const fw = Math.max(2, Math.round(bw * ratio));
    ctx.save();
    // 살짝 둥근 다크 + 크림 백킹
    ctx.fillStyle = "rgba(90, 50, 30, 0.55)";
    ctx.fillRect(bx - 1, by - 2, bw + 2, bh + 2);
    ctx.fillRect(bx - 2, by - 1, bw + 4, bh);
    ctx.fillStyle = "rgba(255, 248, 234, 0.94)";
    ctx.fillRect(bx, by - 1, bw, bh);
    ctx.fillRect(bx - 1, by, bw + 2, bh - 2);
    // 파스텔 핑크 → 로즈 만족도 채움
    const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
    grad.addColorStop(0, "#f472b6");
    grad.addColorStop(1, "#fb7185");
    ctx.fillStyle = grad;
    ctx.fillRect(bx + 1, by, Math.max(1, fw - 2), bh - 2);
    ctx.fillRect(bx, by + 1, fw, Math.max(1, bh - 4));
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.fillRect(bx + 2, by + 1, Math.max(1, fw - 4), 1);
    // 바 왼쪽 미니 픽셀 하트
    drawPixelHeart(ctx, bx - 5, by + bh / 2, 1, "#f472b6");
    ctx.restore();
  }
  function drawKidsChuruWhip(w, now) {
    const tierIdx = kidsChuruTierIdx();
    const sp = getChuruSprite(tierIdx);
    const f = CHURU_WRAP_COLORS[tierIdx];
    // 원점(시전자)이 저장돼 있지 않은 항목도 안전하게 플레이어 위치로 대체
    const wx = (typeof player === "object" && player) ? player.x : 0;
    const wy = (typeof player === "object" && player) ? player.y : 0;
    const ox = Number.isFinite(w.ox) ? w.ox : (Number.isFinite(wx) ? wx : 0);
    const oy = Number.isFinite(w.oy) ? w.oy : (Number.isFinite(wy) ? wy : 0);
    const cx = Number.isFinite(w.tx) ? w.tx : ox;
    const cy = Number.isFinite(w.ty) ? w.ty : oy;
    const isKing = !!w.isKing;
    const dur = (Number.isFinite(w.dur) && w.dur > 0.05) ? w.dur : 0.42;
    const holdEnd = (Number.isFinite(w.holdEnd) && w.holdEnd > 0.05) ? Math.min(dur, w.holdEnd) : dur * 0.7;
    const delay = Math.max(0, Math.min(holdEnd - 0.1, Number.isFinite(w.kidsDelay) ? w.kidsDelay : 0));
    const t = Number.isFinite(w.t) ? w.t : 0;
    const flySpan = Math.max(0.06, holdEnd - delay);
    const u = Math.max(0, Math.min(1, (t - delay) / flySpan));
    const dist = Math.hypot(cx - ox, cy - oy);
    const arcH = Math.min(120, (isKing ? 22 : 26) + dist * 0.24);
    const baseScale = (isKing ? 1.72 : 1.48) + Math.min(7, tierIdx) * 0.075;
    const spinDir = (w.kidsSpin === -1) ? -1 : 1;
    const seed = Number.isFinite(w.seed) ? w.seed : 0;

    if (t < holdEnd) {
      // 1) 날아가는 동안: 부드러운 파스텔 크림·스파클 꼬리
      ctx.save();
      for (let k = 5; k >= 1; k--) {
        const uk = u - k * 0.055;
        if (uk <= 0.01) continue;
        const p = kidsChuruPoint(ox, oy, cx, cy, arcH, uk);
        const sz = Math.max(2, Math.round((1 - k / 6.5) * 6));
        ctx.globalAlpha = Math.max(0, Math.min(0.8, (1 - k / 6) * (0.25 + u * 0.65)));
        ctx.fillStyle = (k % 3 === 0) ? f.band : (k % 3 === 1 ? "#fff3c4" : "#ffffff");
        ctx.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz);
        if (k % 2 === 0) {
          ctx.fillStyle = f.light;
          ctx.fillRect(Math.round(p.x + 4), Math.round(p.y - 5), 2, 2);
        }
      }
      ctx.restore();
      // 2) 빙글빙글 도는 츄르 스틱
      const pt = kidsChuruPoint(ox, oy, cx, cy, arcH, u);
      const angle = u * Math.PI * 5 * spinDir;
      const s = baseScale * (0.9 + 0.1 * Math.min(1, u * 6));
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(angle);
      ctx.drawImage(sp, -12 * s, -6 * s, 24 * s, 12 * s);
      ctx.restore();
    } else {
      // 3) 도착 후: 고양이 머리 위에서 통통 튀며 자글자글 — 반짝이 퐁!
      const after = Math.max(0, Math.min(1, (t - holdEnd) / Math.max(0.02, dur - holdEnd)));
      const bounce = Math.sin(after * Math.PI) * 7;
      const wob = Math.sin(after * Math.PI * 4) * 0.3;
      const s = baseScale * (1 + 0.16 * Math.sin(after * Math.PI));
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, 1 - after * after);
      ctx.translate(cx, cy - bounce);
      ctx.rotate(Math.PI * 5 * spinDir + wob);
      ctx.drawImage(sp, -12 * s, -6 * s, 24 * s, 12 * s);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.75 * (1 - after));
      const tw = 0.5 + 0.5 * Math.sin((Number.isFinite(now) ? now : 0) * 0.02 + seed);
      for (let i = 0; i < 4; i++) {
        const aang = (Math.PI * 2 * i) / 4 + seed + after * 1.3;
        const rr = 15 + after * 17 + tw * 3;
        const sx = cx + Math.cos(aang) * rr;
        const sy = cy - 4 + Math.sin(aang) * rr * 0.8;
        ctx.fillStyle = (i % 2) ? "#fde047" : "#f9a8d4";
        ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(Math.round(sx - 1), Math.round(sy - 1), 2, 2);
      }
      ctx.restore();
    }
  }

  // ============================================================
  // v518: 🛡️ 꿀밍(성기사) 홀리 스피어 — 레벨별(Lv.1~8) 날렵한 성광 이펙트 헬퍼
  //   · 전부 빛 색 통일(마법사 턴 언데드 등급색 절대 미사용): 앰버 골드 #f59e0b → 레몬 #fde047/#fef08a → 백금 #fffef5/#ffffff
  //   · 뭉툭한 막대·네모 끝 금지 → 양 끝 0px 테이퍼 초승달 창기 · 마름모 성창 촉 · 예리한 십자 성문/빛 파편
  // ============================================================
  const PAL_LV_STAGE = (lv) => { const n = Math.max(1, Math.round(Number(lv) || 1)); return n <= 2 ? 1 : n <= 5 ? 2 : 3; };
  const PAL_LV_OF = (o) => Math.max(1, Math.min(8, Number(o && o.palLv != null ? o.palLv : (typeof upgLv === "object" && upgLv ? upgLv.turn_undead : 1)) || 1));

  // 양 끝이 0px로 뾰족하게 수렴하는 테이퍼 초승달 창기 (중앙 최대 두께 thick · sin(πt) 폐곡선 폴리곤 fill)
  function drawTaperedArc(g, cx, cy, radius, ang, half, thick, fill, alpha, exp) {
    if (!g || !Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(radius) || !Number.isFinite(ang) || !Number.isFinite(half) || !Number.isFinite(thick)) return;
    const h = Math.abs(half); if (h < 0.002 || !(thick > 0) || !(radius > 0)) return;
    const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1; if (a <= 0) return;
    const N = 20, s0 = ang - h, s1 = ang + h, p = (Number.isFinite(exp) && exp > 0) ? exp : 1;
    g.beginPath();
    for (let i = 0; i <= N; i++) {
      const u = i / N, sa = Math.sin(Math.PI * u);
      const th = (thick * 0.5) * (p === 1 ? sa : Math.pow(sa, p));
      const aa = s0 + (s1 - s0) * u, rr = radius + th;
      const x = cx + Math.cos(aa) * rr, y = cy + Math.sin(aa) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    for (let i = N; i >= 0; i--) {
      const u = i / N, sa = Math.sin(Math.PI * u);
      const th = (thick * 0.5) * (p === 1 ? sa : Math.pow(sa, p));
      const aa = s0 + (s1 - s0) * u, rr = Math.max(0, radius - th);
      g.lineTo(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr);
    }
    g.closePath();
    g.globalAlpha = a; g.fillStyle = fill; g.fill();
  }

  // 뒤쪽(꼬리) 0px → 서서히 살찌는 창대 → 날렵한 마름모 창촉(다이아몬드 팁) 실루엣
  function drawSpearPoly(g, x0, y0, x1, y1, bodyW, headW, headLen, fill, alpha) {
    if (!g || !Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(x1) || !Number.isFinite(y1)) return;
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    if (!(L > 0.5)) return;
    const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1; if (a <= 0) return;
    const ux = dx / L, uy = dy / L, px = -uy, py = ux;
    const bw = Math.max(0, Number(bodyW) || 0), hw = Math.max(0, Number(headW) || 0);
    const hl = Math.max(0, Math.min(Number(headLen) || 0, L * 0.82));
    const sx = x1 - ux * hl, sy = y1 - uy * hl, mx = x0 + (sx - x0) * 0.78, my = y0 + (sy - y0) * 0.78;
    const bw2 = bw * 0.42;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(mx + px * bw2, my + py * bw2);
    g.lineTo(sx + px * bw * 0.5, sy + py * bw * 0.5);
    g.lineTo(sx + px * hw * 0.5, sy + py * hw * 0.5);
    g.lineTo(x1, y1);
    g.lineTo(sx - px * hw * 0.5, sy - py * hw * 0.5);
    g.lineTo(sx - px * bw * 0.5, sy - py * bw * 0.5);
    g.lineTo(mx - px * bw2, my - py * bw2);
    g.closePath();
    g.globalAlpha = a; g.fillStyle = fill; g.fill();
  }

  // 예리한 4갈래 십자 성문(크로스 플레어) — 긴 축 armL · 짧은 축 armS · 중심 inner
  function drawCrossFlare(g, cx, cy, ang, armL, armS, inner, fill, alpha, rot) {
    if (!g || !Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(ang)) return;
    const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1; if (a <= 0) return;
    const L = Math.max(0, Number(armL) || 0), S = Math.max(0, Number(armS) || 0), inn = Math.max(0, Number(inner) || 0);
    if (L <= 0 && S <= 0) return;
    const base = ang + (Number.isFinite(rot) ? rot : 0);
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const aa = base + (i * Math.PI) / 4;
      const rr = (i & 1) ? inn : ((i % 4 === 0) ? L : S);
      const x = cx + Math.cos(aa) * rr, y = cy + Math.sin(aa) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    g.globalAlpha = a; g.fillStyle = fill; g.fill();
  }

  // 위쪽으로 부드럽게 사라지는 수직 백금 빛기둥 (바닥은 살짝 뾰족 · 위는 투명)
  function drawLightPillar(g, cx, baseY, height, halfW, alpha, topHalfRatio) {
    if (!g || !Number.isFinite(cx) || !Number.isFinite(baseY) || !(height > 1) || !(halfW > 0)) return;
    const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1; if (a <= 0) return;
    const topY = baseY - height, tr = Number.isFinite(topHalfRatio) ? Math.max(0.02, topHalfRatio) : 0.35;
    const grad = g.createLinearGradient(cx, baseY, cx, topY);
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.18, "rgba(255,254,245,0.85)");
    grad.addColorStop(0.5, "rgba(254,240,138,0.5)");
    grad.addColorStop(0.82, "rgba(253,224,71,0.18)");
    grad.addColorStop(1, "rgba(253,224,71,0)");
    const bw = halfW, tw = halfW * tr;
    g.beginPath();
    g.moveTo(cx, baseY + bw * 0.55);
    g.lineTo(cx + bw, baseY);
    g.lineTo(cx + tw, topY);
    g.lineTo(cx, topY - tw * 0.9);
    g.lineTo(cx - tw, topY);
    g.lineTo(cx - bw, baseY);
    g.closePath();
    g.globalAlpha = a; g.fillStyle = grad; g.fill();
  }

  // 예리한 방사형 빛 파편/빛줄기 (마름모 촉 니들)
  function drawPalShards(g, cx, cy, count, r0, len, bodyW, headW, alpha, rot0, fillA, fillB) {
    if (!g || !Number.isFinite(cx) || !Number.isFinite(cy)) return;
    const n = Math.max(1, Math.round(Number(count) || 1));
    const a = Number.isFinite(alpha) ? Math.max(0, Math.min(1, alpha)) : 1; if (a <= 0) return;
    const r = Math.max(0, Number(r0) || 0), L = Math.max(1, Number(len) || 1);
    const fA = fillA || "rgba(253,224,71,0.95)", fB = fillB || "rgba(255,254,245,0.98)";
    const base = Number.isFinite(rot0) ? rot0 : 0;
    for (let i = 0; i < n; i++) {
      const aa = base + (i * Math.PI * 2) / n;
      const ca = Math.cos(aa), sa = Math.sin(aa);
      const li = L * ((i % 2 === 0) ? 1 : 0.68);
      drawSpearPoly(g, cx + ca * r, cy + sa * r, cx + ca * (r + li), cy + sa * (r + li), bodyW, headW, li * 0.55, (i % 2 === 0) ? fA : fB, a);
    }
  }

  // === v583: 🪶 녹(nok) 전용 드로잉 헬퍼 ===
  // +x 방향으로 뻗은 빛나는 깃털 1장 (길이 len) — 깃털 발사체·잔상·스택 마커·증발 파편 공용
  function drawNokFeatherShape(g, len, fill = "#f0fdff", stroke = "#67e8f9") {
    if (!g || !(len > 0)) return;
    const L = len;
    g.save();
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(-L * 0.5, 0);
    g.quadraticCurveTo(-L * 0.12, -L * 0.34, L * 0.52, -L * 0.06);
    g.quadraticCurveTo(L * 0.08, L * 0.34, -L * 0.5, 0);
    g.closePath();
    g.fill();
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = Math.max(0.7, L * 0.085);
      g.stroke();
    }
    // 깃축(quill)
    g.strokeStyle = stroke || "#fde68a";
    g.lineWidth = Math.max(0.6, L * 0.07);
    g.beginPath();
    g.moveTo(-L * 0.62, L * 0.02);
    g.lineTo(L * 0.48, -L * 0.02);
    g.stroke();
    g.restore();
  }
  // 몹 머리 위 박힌 깃털 마커 1~4개 — 4스택이면 미세한 떨림 + 반짝임으로 '다음 한 발에 증발!' 예고
  function drawNokStackMarkers(g, m, now) {
    const n = Math.max(0, Math.min(4, m.featherStacks || 0));
    if (!n) return;
    const hot = n >= 4;
    const tremble = hot ? Math.sin(now * 0.06) * 1.3 : 0;
    const baseY = m.y - (m.isGoblin ? 50 : 46);
    g.save();
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 9;
      const x = m.x + off + tremble;
      const y = baseY - Math.abs(off) * 0.22 + Math.sin(now * 0.005 + i) * 1.1;
      g.save();
      g.translate(x, y);
      g.rotate(-Math.PI / 2 + off * 0.05 + (hot ? Math.sin(now * 0.05 + i) * 0.12 : 0));
      // v627: shadowBlur 제거 → 캐시된 시안 글로우 스프라이트 (4스택은 더 크게 · 블러 0)
      drawNokGlowSprite(g, "cyan24", 0, 0, hot ? 13 : 9);
      drawNokFeatherShape(g, 11, hot ? "#ffffff" : "#e0f2fe", hot ? "#fde68a" : "#67e8f9");
      g.restore();
    }
    if (hot) {
      const tw = 0.5 + 0.5 * Math.sin(now * 0.02);
      g.globalAlpha = 0.55 + 0.45 * tw;
      drawCrossFlare(g, m.x + tremble, baseY - 12, 0, 9 + 4 * tw, 6 + 3 * tw, 1.6, "rgba(224,242,254,0.95)", 1);
      drawCrossFlare(g, m.x + tremble, baseY - 12, Math.PI / 2, 7 + 3 * tw, 5 + 2 * tw, 1.2, "rgba(253,230,138,0.95)", 1);
    }
    g.restore();
  }
  // === v586: 🪶 녹 전용 스킬 8종 드로잉 헬퍼 ===
  // 시조의 깃 — 초대형 황금·백색 깃털 (깃결·중심 깃대·황금 외곽선): +x 방향으로 뻗은 1장 (길이 len)
  function drawNokPlumeShape(g, len) {
    if (!g || !(len > 0)) return;
    const L = len;
    g.save();
    // 바깥 황금 글로우 외곽
    g.fillStyle = "rgba(253, 224, 71, 0.42)";
    g.beginPath();
    g.moveTo(-L * 0.56, 0);
    g.quadraticCurveTo(-L * 0.14, -L * 0.42, L * 0.58, -L * 0.07);
    g.quadraticCurveTo(L * 0.10, L * 0.42, -L * 0.56, 0);
    g.closePath();
    g.fill();
    // 백색-금빛 깃날 본체
    g.fillStyle = "#fffbeb";
    g.strokeStyle = "#f59e0b";
    g.lineWidth = Math.max(1.0, L * 0.055);
    g.beginPath();
    g.moveTo(-L * 0.5, 0);
    g.quadraticCurveTo(-L * 0.12, -L * 0.34, L * 0.54, -L * 0.06);
    g.quadraticCurveTo(L * 0.08, L * 0.34, -L * 0.5, 0);
    g.closePath();
    g.fill();
    g.stroke();
    // 깃결 (비스듬한 금빛 결)
    g.strokeStyle = "rgba(245, 158, 11, 0.72)";
    g.lineWidth = Math.max(0.7, L * 0.03);
    for (let k = 1; k <= 6; k++) {
      const tx = -L * 0.42 + (k / 7) * L * 0.86;
      g.beginPath();
      g.moveTo(tx, 0);
      g.lineTo(tx + L * 0.08, -L * 0.17 * (1 - k / 9));
      g.moveTo(tx, 0);
      g.lineTo(tx + L * 0.08, L * 0.17 * (1 - k / 9));
      g.stroke();
    }
    // 중심 깃대 (황금)
    g.strokeStyle = "#d97706";
    g.lineWidth = Math.max(1.2, L * 0.06);
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(-L * 0.62, L * 0.02);
    g.lineTo(L * 0.5, -L * 0.02);
    g.stroke();
    // 깃대 끝 백색 섬광
    g.fillStyle = "rgba(255,255,255,0.95)";
    g.beginPath(); g.arc(L * 0.5, -L * 0.02, Math.max(1.2, L * 0.045), 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // === v627: 🪶 녹 깃털 글로우 스프라이트 캐시 ===
  //   기존: 깃털/파편 1개마다 createRadialGradient(...) + shadowBlur(소프트웨어 블러) → 모바일·iPad Safari 렉
  //   변경: 방사형 글로우를 오프스크린 캔버스에 1회만 굽고 drawImage 로 고속 복사 (비주얼 동일 · shadowBlur 0)
  const NOK_GLOW_SPECS = {
    // key: [반지름, 안쪽 반지름, [[offset, color], ...]]
    plume54: [54, 2, [[0, "rgba(255,255,255,0.95)"], [0.45, "rgba(253,224,71,0.62)"], [1, "rgba(245,158,11,0)"]]],
    feather18: [18, 1, [[0, "rgba(255,255,255,0.92)"], [0.5, "rgba(165,243,252,0.5)"], [1, "rgba(103,232,249,0)"]]],
    chain14: [14, 1, [[0, "rgba(255,255,255,0.92)"], [0.5, "rgba(165,243,252,0.5)"], [1, "rgba(103,232,249,0)"]]],
    cyan24: [24, 0, [[0, "rgba(207,250,254,0.78)"], [0.45, "rgba(103,232,249,0.42)"], [1, "rgba(34,211,238,0)"]]],
    gold24: [24, 0, [[0, "rgba(254,243,199,0.82)"], [0.45, "rgba(253,224,71,0.48)"], [1, "rgba(245,158,11,0)"]]],
    mint24: [24, 0, [[0, "rgba(209,250,229,0.8)"], [0.45, "rgba(52,211,153,0.45)"], [1, "rgba(52,211,153,0)"]]],
    dash26: [26, 2, [[0, "rgba(224,242,254,0.4)"], [0.55, "rgba(103,232,249,0.24)"], [1, "rgba(103,232,249,0)"]]],
    gale26: [26, 2, [[0, "rgba(255,251,235,0.42)"], [0.55, "rgba(253,224,71,0.26)"], [1, "rgba(103,232,249,0)"]]],
    // === v639: 🎆 전 캐릭터 공격·스킬 글로우 스프라이트 확장 (성광 금색 · 시간 시안/골드 · 방어막 에메랄드/하늘 · 비전 화염/오렌지 · 깃털 민트/골드) ===
    //   매 프레임 createRadialGradient 금지 — 전부 오프스크린 1회 베이크 후 drawImage 복사
    holyGold48: [48, 2, [[0, "rgba(255,251,235,0.92)"], [0.45, "rgba(253,224,71,0.55)"], [1, "rgba(245,158,11,0)"]]],
    holyWhite32: [32, 1, [[0, "rgba(255,255,255,0.95)"], [0.5, "rgba(255,251,235,0.5)"], [1, "rgba(253,224,71,0)"]]],
    timeGold32: [32, 1, [[0, "rgba(255,251,235,0.88)"], [0.45, "rgba(253,224,71,0.5)"], [1, "rgba(202,138,4,0)"]]],
    timeCyan32: [32, 1, [[0, "rgba(224,247,255,0.88)"], [0.45, "rgba(103,232,249,0.45)"], [1, "rgba(14,116,144,0)"]]],
    barrierEmerald44: [44, 2, [[0, "rgba(236,254,255,0.75)"], [0.45, "rgba(52,211,153,0.42)"], [1, "rgba(16,185,129,0)"]]],
    barrierSky36: [36, 2, [[0, "rgba(224,242,254,0.8)"], [0.45, "rgba(56,189,248,0.42)"], [1, "rgba(14,165,233,0)"]]],
    arcaneOrange36: [36, 1, [[0, "rgba(255,247,237,0.9)"], [0.45, "rgba(251,146,60,0.5)"], [1, "rgba(234,88,12,0)"]]],
    arcaneGold28: [28, 1, [[0, "rgba(255,251,235,0.9)"], [0.45, "rgba(253,224,71,0.48)"], [1, "rgba(245,158,11,0)"]]],
    mintGold28: [28, 1, [[0, "rgba(236,254,255,0.88)"], [0.42, "rgba(110,231,183,0.45)"], [1, "rgba(52,211,153,0)"]]],
    mirrorViolet32: [32, 1, [[0, "rgba(250,245,255,0.85)"], [0.45, "rgba(192,132,252,0.45)"], [1, "rgba(126,34,206,0)"]]],
    // === v640: ⚡ 전 기기·iOS 렉 근본 제거 — 프레임 루프의 createRadialGradient 37곳을 전부 1회 베이크 스프라이트로 치환 ===
    catPink34: [34, 2, [[0, "rgba(249,168,212,0.42)"], [1, "rgba(249,168,212,0)"]]],
    itemMint34: [34, 2, [[0, "rgba(110,231,183,0.66)"], [1, "rgba(110,231,183,0)"]]],
    dropGold11: [11, 1, [[0, "rgba(253,224,71,0.55)"], [1, "rgba(250,204,21,0)"]]],
    dropGreen14: [14, 1, [[0, "rgba(74,222,128,0.55)"], [1, "rgba(34,197,94,0)"]]],
    dropGold28: [28, 2, [[0, "rgba(253,224,71,0.78)"], [1, "rgba(250,204,21,0)"]]],
    dropRed20: [20, 2, [[0, "rgba(248,113,113,0.65)"], [1, "rgba(220,38,38,0)"]]],
    dropPotion22: [22, 2, [[0, "rgba(224,242,254,0.55)"], [1, "rgba(186,230,253,0)"]]],
    repelGold12: [12, 0, [[0, "rgba(255,251,235,0.8)"], [0.45, "rgba(253,224,71,0.5)"], [1, "rgba(253,224,71,0)"]]],
    lavaGlow64: [64, 2, [[0, "rgba(255,110,30,0.34)"], [1, "rgba(255,60,10,0)"]]],
    brazier58: [58, 4, [[0, "rgba(255,196,86,0.30)"], [1, "rgba(255,110,20,0)"]]],
    playerGold38: [38, 6, [[0, "rgba(253,224,71,0.36)"], [1, "rgba(253,224,71,0)"]]],
    dashCyan40: [40, 4, [[0, "rgba(224,242,254,0.34)"], [0.6, "rgba(103,232,249,0.22)"], [1, "rgba(103,232,249,0)"]]],
    galeGold44: [44, 4, [[0, "rgba(255,251,235,0.36)"], [0.55, "rgba(253,224,71,0.24)"], [1, "rgba(103,232,249,0)"]]],
    plumeGold48: [48, 4, [[0, "rgba(255,251,235,0.44)"], [0.6, "rgba(253,224,71,0.28)"], [1, "rgba(253,224,71,0)"]]],
    phantomGold32: [32, 2, [[0, "rgba(255,251,235,0.55)"], [0.55, "rgba(253,224,71,0.32)"], [1, "rgba(253,224,71,0)"]]],
    titanGold86: [86, 6, [[0, "rgba(253,224,71,0.62)"], [0.65, "rgba(254,240,138,0.26)"], [1, "rgba(253,224,71,0)"]]],
    titanTeal86: [86, 6, [[0, "rgba(45,212,191,0.55)"], [0.65, "rgba(94,234,212,0.22)"], [1, "rgba(45,212,191,0)"]]],
    wingViolet56: [56, 4, [[0, "rgba(250,245,255,0.95)"], [0.42, "rgba(192,132,252,0.58)"], [1, "rgba(168,85,247,0)"]]],
    slowGold62: [62, 8, [[0, "rgba(253,224,71,0.42)"], [1, "rgba(234,179,8,0)"]]],
    kidsGoldAura64: [64, 6, [[0, "rgba(253,224,71,0.36)"], [1, "rgba(253,224,71,0)"]]],
    kidsRainbowAura64: [64, 6, [[0, "rgba(255,241,180,0.36)"], [0.45, "rgba(244,114,182,0.22)"], [1, "rgba(125,211,252,0)"]]],
    mobLaser34: [34, 4, [[0, "rgba(255,65,95,0.52)"], [1, "rgba(220,38,38,0)"]]],
    mobMage30: [30, 4, [[0, "rgba(192,132,252,0.42)"], [1, "rgba(147,51,234,0)"]]],
    bossHard: [78, 8, [[0, "rgba(239,68,68,0.62)"], [1, "rgba(0,0,0,0)"]]],
    bossSky: [78, 8, [[0, "rgba(56,189,248,0.42)"], [1, "rgba(0,0,0,0)"]]],
    bossOrange: [78, 8, [[0, "rgba(249,115,22,0.42)"], [1, "rgba(0,0,0,0)"]]],
    bossGreen: [78, 8, [[0, "rgba(74,222,128,0.42)"], [1, "rgba(0,0,0,0)"]]],
    bossIce: [78, 8, [[0, "rgba(125,211,252,0.58)"], [1, "rgba(0,0,0,0)"]]],
    bossMint: [78, 8, [[0, "rgba(134,239,172,0.55)"], [1, "rgba(0,0,0,0)"]]],
    bossRed: [78, 8, [[0, "rgba(239,68,68,0.82)"], [1, "rgba(0,0,0,0)"]]],
    bossRose: [78, 8, [[0, "rgba(248,113,113,0.42)"], [1, "rgba(0,0,0,0)"]]],
    bhNok64: [64, 5, [[0, "rgba(253,230,138,0.07)"], [0.55, "rgba(103,232,249,0.07)"], [0.86, "rgba(253,224,71,0.11)"], [1, "rgba(103,232,249,0)"]]],
    bhPal64: [64, 12, [[0, "rgba(255,251,235,0.96)"], [0.34, "rgba(253,224,71,0.62)"], [0.72, "rgba(254,240,138,0.24)"], [1, "rgba(253,224,71,0)"]]],
    bhVoid64: [64, 12, [[0, "rgba(0,0,0,0.96)"], [0.32, "rgba(88,28,135,0.68)"], [0.7, "rgba(168,85,247,0.24)"], [1, "rgba(76,29,149,0)"]]],
    hazardLava64: [64, 4, [[0, "rgba(255,240,150,0.85)"], [0.45, "rgba(255,120,30,0.72)"], [1, "rgba(180,30,10,0.25)"]]],
    meteorBoom64: [64, 4, [[0, "rgba(255,250,200,0.95)"], [0.5, "rgba(255,140,30,0.8)"], [1, "rgba(200,40,10,0)"]]],
    spearCore64: [64, 0, [[0, "rgba(255,255,255,0.95)"], [0.45, "rgba(254,240,138,0.55)"], [1, "rgba(253,224,71,0)"]]],
    healMint56: [56, 4, [[0, "rgba(209,250,229,0.42)"], [0.6, "rgba(52,211,153,0.24)"], [1, "rgba(52,211,153,0)"]]],
    arrowGold26: [26, 2, [[0, "rgba(253,224,71,0.5)"], [1, "rgba(250,204,21,0)"]]],
    arrowPink26: [26, 2, [[0, "rgba(249,168,212,0.55)"], [1, "rgba(249,168,212,0)"]]],
    arrowMint26: [26, 2, [[0, "rgba(110,231,183,0.55)"], [1, "rgba(110,231,183,0)"]]],
  };
  // v640: ⚡ 동적(색·알파) 방사형 글로우 스프라이트도 1회만 베이크해 캐시 — 매 프레임 createRadialGradient 0
  function ensureGlowSpec(key, radius, innerR, stops) {
    if (!NOK_GLOW_SPECS[key]) NOK_GLOW_SPECS[key] = [radius, innerR, stops];
    return key;
  }
  // v640: ⚡ 정사각 방사형 마스크 스프라이트(화면 비네트·그레이스 어둠) — 1회 베이크 후 drawImage (프레임당 createRadialGradient 0)
  const radialMaskCache = {};
  function getRadialMaskSprite(key, innerRatio, stops) {
    if (radialMaskCache[key]) return radialMaskCache[key];
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const g = c.getContext("2d");
    if (g) {
      const rg = g.createRadialGradient(64, 64, Math.max(0.01, 64 * innerRatio), 64, 64, 64);
      for (let i = 0; i < stops.length; i++) rg.addColorStop(stops[i][0], stops[i][1]);
      g.fillStyle = rg;
      g.fillRect(0, 0, 128, 128); // 정사각 전체 채움 — 원 밖(모서리)은 마지막 스톱 색으로 이어짐
    }
    radialMaskCache[key] = c;
    return c;
  }
  // v639: 캐릭터별 대표 글로우 스프라이트 키 (검증용 매핑 · 렌더는 drawNokGlowSprite 재사용)
  const VFX639_CHAR_SPRITES = {
    paladin: ["holyGold48", "holyWhite32"],
    kwon: ["timeGold32", "timeCyan32"],
    ae: ["barrierEmerald44", "barrierSky36"],
    lib: ["arcaneOrange36", "arcaneGold28"],
    nok: ["mintGold28", "mintGold28"],
  };
  const nokGlowCache = {};
  function getNokGlowSprite(key) {
    if (nokGlowCache[key]) return nokGlowCache[key];
    const spec = NOK_GLOW_SPECS[key];
    if (!spec) return null;
    const radius = spec[0], innerR = spec[1], stops = spec[2];
    const half = Math.ceil(radius) + 1;
    const c = document.createElement("canvas");
    c.width = half * 2; c.height = half * 2;
    const g = c.getContext("2d");
    if (g) {
      const rg = g.createRadialGradient(half, half, innerR, half, half, radius);
      for (let i = 0; i < stops.length; i++) rg.addColorStop(stops[i][0], stops[i][1]);
      g.fillStyle = rg;
      g.beginPath(); g.arc(half, half, radius, 0, Math.PI * 2); g.fill();
    }
    const spr = { canvas: c, half: half, radius: radius };
    nokGlowCache[key] = spr;
    return spr;
  }
  // (x, y) 중심으로 캐시된 글로우 스프라이트를 drawImage — radius 미지정 시 스프라이트 원래 반지름
  function drawNokGlowSprite(g, key, x, y, radius) {
    const s = getNokGlowSprite(key);
    if (!s) return false;
    const r = radius > 0 ? radius : s.radius;
    const half = s.half * (r / s.radius);
    g.drawImage(s.canvas, x - half, y - half, half * 2, half * 2);
    return true;
  }
  // === v640: ⚡ 권진아 '스톱' 초경량화 — 시계 원판(12눈금·외곽링) 1회 베이크 + 멈춘 몹 잔광 1회 베이크 ===
  let _clockFaceSprite = null;
  function getClockFaceSprite() {
    if (_clockFaceSprite) return _clockFaceSprite;
    const R = 118, half = 124;
    const c = document.createElement("canvas");
    c.width = half * 2; c.height = half * 2;
    const g = c.getContext("2d");
    if (g) {
      g.translate(half, half);
      g.strokeStyle = "rgba(253, 224, 71, 0.85)";
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "rgba(255, 251, 235, 0.6)";
      g.lineWidth = 0.9;
      g.beginPath(); g.arc(0, 0, R * 0.86, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "rgba(254, 240, 138, 0.92)";
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const big = k % 3 === 0;
        const r0 = R * (big ? 0.66 : 0.78), r1 = R * 0.9;
        g.lineWidth = big ? Math.max(1.6, R * 0.035) : Math.max(1, R * 0.02);
        g.beginPath();
        g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
        g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
        g.stroke();
      }
      g.fillStyle = "#fffbeb";
      g.beginPath(); g.arc(0, 0, Math.max(1.4, R * 0.04), 0, Math.PI * 2); g.fill();
    }
    _clockFaceSprite = { canvas: c, half: half, radius: R };
    return _clockFaceSprite;
  }
  let _stopMobSprite = null;
  const STOP_MOB_DRAW_CAP = 16; // v640: 🛑 스톱 중 몹 머리 위 잔광 최대 드로우 수 (몹이 수십 마리 몰려도 비용 고정)
  function getStopMobSprite() {
    if (_stopMobSprite) return _stopMobSprite;
    const half = 18;
    const c = document.createElement("canvas");
    c.width = half * 2; c.height = half * 2;
    const g = c.getContext("2d");
    if (g) {
      drawNokGlowSprite(g, "timeGold32", half, half, 15);
      g.strokeStyle = "rgba(255,251,235,0.95)";
      g.lineWidth = 1.4;
      g.lineCap = "round";
      g.beginPath(); g.moveTo(half - 4, half - 3); g.lineTo(half + 4, half - 3); g.lineTo(half - 4, half + 3); g.lineTo(half + 4, half + 3); g.lineTo(half - 4, half - 3); g.stroke(); // 모래시계 표식
    }
    _stopMobSprite = { canvas: c, half: half };
    return _stopMobSprite;
  }
  // === v640: 📚 분주한도서관 즉발 타격 스프라이트 — 금빛·백금 4각 십자 성광 + 다이아몬드 코어 (1회 베이크 · source-over · drawImage 1회) ===
  let _tuBurstSprite = null;
  function getTuBurstSprite() {
    if (_tuBurstSprite) return _tuBurstSprite;
    const half = 48;
    const c = document.createElement("canvas");
    c.width = half * 2; c.height = half * 2;
    const g = c.getContext("2d");
    if (g) {
      g.translate(half, half);
      // 은은한 황금 후광 — 기존 캐시 글로우 스프라이트를 작고 은은하게(alpha 0.62)만 사용 (추가 그라데이션 0)
      g.globalAlpha = 0.62;
      drawNokGlowSprite(g, "arcaneGold28", 0, 0, 22);
      g.globalAlpha = 1;
      // 가늘고 선명한 4각 십자 성광 + 대각 보조광 (금빛 광살 + 백금 코어 살) — 후광 밖까지 뻗어 또렷한 별 모양
      const ray = (ang, len, w, col) => {
        g.save(); g.rotate(ang);
        g.fillStyle = col;
        g.beginPath(); g.moveTo(0, -len); g.lineTo(w, 0); g.lineTo(0, len); g.lineTo(-w, 0); g.closePath(); g.fill();
        g.restore();
      };
      ray(0, 46, 2.6, "rgba(253,224,71,0.95)");
      ray(Math.PI / 2, 46, 2.6, "rgba(253,224,71,0.95)");
      ray(Math.PI / 4, 21, 1.5, "rgba(251,191,36,0.75)");
      ray(-Math.PI / 4, 21, 1.5, "rgba(251,191,36,0.75)");
      ray(0, 36, 1.6, "rgba(255,251,235,0.98)");
      ray(Math.PI / 2, 36, 1.6, "rgba(255,251,235,0.98)");
      // 중앙 성스러운 다이아몬드 코어 (금테 + 백금 심)
      g.fillStyle = "rgba(245,158,11,0.95)";
      g.beginPath(); g.moveTo(0, -12); g.lineTo(8.5, 0); g.lineTo(0, 12); g.lineTo(-8.5, 0); g.closePath(); g.fill();
      g.fillStyle = "rgba(253,224,71,0.98)";
      g.beginPath(); g.moveTo(0, -9.5); g.lineTo(6.4, 0); g.lineTo(0, 9.5); g.lineTo(-6.4, 0); g.closePath(); g.fill();
      g.fillStyle = "#fffbeb";
      g.beginPath(); g.moveTo(0, -5.8); g.lineTo(3.6, 0); g.lineTo(0, 5.8); g.lineTo(-3.6, 0); g.closePath(); g.fill();
    }
    _tuBurstSprite = { canvas: c, half: half };
    return _tuBurstSprite;
  }
  // === v639: 🎆 공용 이펙트 헬퍼 — 전부 캐시 스프라이트/도형만 사용 (shadowBlur 0 · 매 프레임 그라데이션 0) ===
  // 사방 십자 반짝임 — 캐시 글로우 1회 + 가는 십자 빛살 + 백색 코어
  function drawVfxCrossFlare(g, x, y, size, color, alpha, rot, glowKey) {
    if (!(size > 0) || !(alpha > 0)) return;
    g.save();
    // v640: ⚡ lighter 제거 → source-over + 적정 globalAlpha (WebKit 블렌드 플러시 방지)
    if (glowKey) { g.globalAlpha *= alpha; drawNokGlowSprite(g, glowKey, x, y, size * 0.95); }
    g.globalAlpha *= alpha;
    g.translate(x, y);
    g.rotate(rot || 0);
    g.strokeStyle = color || "#fde68a";
    g.lineCap = "round";
    g.lineWidth = Math.max(1.2, size * 0.14);
    g.beginPath(); g.moveTo(-size, 0); g.lineTo(size, 0); g.moveTo(0, -size); g.lineTo(0, size); g.stroke();
    g.fillStyle = "#ffffff";
    g.beginPath(); g.arc(0, 0, Math.max(1.2, size * 0.22), 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // 반투명 황금 시계 파동 링 — v640: ⚡ 12눈금 루프 제거 · 단순 얇은 금색 원 2개 + 직선 바늘 2개 (source-over · 초경량)
  function drawVfxClockRing(g, x, y, r, alpha, rot, lineW) {
    if (!(r > 2) || !(alpha > 0)) return;
    g.save();
    g.translate(x, y);
    g.rotate(rot || 0);
    g.globalAlpha *= alpha;
    g.strokeStyle = "rgba(253, 224, 71, 0.8)";
    g.lineWidth = lineW || 2;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = "rgba(255, 251, 235, 0.45)";
    g.lineWidth = Math.max(0.9, (lineW || 2) * 0.5);
    g.beginPath(); g.arc(0, 0, r * 0.86, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = "rgba(255, 251, 235, 0.8)";
    g.lineWidth = Math.max(1.1, r * 0.022);
    g.lineCap = "round";
    g.beginPath(); g.moveTo(0, 0); g.lineTo(r * 0.42, -r * 0.12); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-r * 0.16, -r * 0.6); g.stroke();
    g.restore();
  }
  // 육각/원형 반투명 에너지 돔 + 회전 룬 링 (애 앱솔루트 배리어)
  function drawVfxHexDome(g, x, y, r, alpha, rot) {
    if (!(r > 2) || !(alpha > 0)) return;
    g.save();
    g.translate(x, y);
    // v640: ⚡ lighter 제거 → source-over + 적정 globalAlpha
    g.globalAlpha *= alpha;
    drawNokGlowSprite(g, "barrierEmerald44", 0, 0, r * 1.05);
    drawNokGlowSprite(g, "barrierSky36", 0, 0, r * 0.78);
    g.rotate(rot || 0);
    g.strokeStyle = "rgba(167, 243, 208, 0.78)";
    g.lineWidth = 2.2;
    g.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fillStyle = "rgba(52, 211, 153, 0.10)";
    g.fill();
    g.stroke();
    g.strokeStyle = "rgba(186, 230, 253, 0.55)";
    g.lineWidth = 1.4;
    g.beginPath(); g.arc(0, 0, r * 0.72, 0, Math.PI * 2); g.stroke();
    g.rotate(-(rot || 0) * 2.4); // 룬 링은 반대로 회전
    g.fillStyle = "rgba(224, 242, 254, 0.85)";
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const tx = Math.cos(a) * r * 0.72, ty = Math.sin(a) * r * 0.72;
      g.save(); g.translate(tx, ty); g.rotate(a + Math.PI / 2);
      g.fillRect(-1.4, -5, 2.8, 10);
      g.fillRect(-4, -1.4, 8, 2.8);
      g.restore();
    }
    g.restore();
  }
  // v639: 기본 공격 투사체 잔상색 — 캐릭터별 발광 투사체 (권진아 황금 시계 · 애 청록 크리스탈 · 도서관 오렌지 비전 불꽃)
  function emitCharCastProjectile(cid, sx, sy, tx, ty) {
    // v640: 📚 분주한도서관(lib)은 날아가는 투사체 제거 — 몹 위치 즉발 타격(libBurst)만 (판정·밸런스 무변경)
    if (cid !== "kwon" && cid !== "ae") return false;
    pops.push({ kind: "proj", ch: cid, sx: sx, sy: sy, tx: tx, ty: ty - 14, t: 0, dur: cid === "ae" ? 0.12 : 0.15, life: cid === "ae" ? 0.2 : 0.22, maxLife: cid === "ae" ? 0.2 : 0.22 });
    return true;
  }
  // v639: 기본 공격 적중 임팩트 — 캐릭터 개성별 히트 팝 (꿀밍 십자 성광 · 권진아 시계 눈금 · 애 크리스탈 파편 · 도서관 별가루)
  function emitCharHitImpact(cid, x, y) {
    if (cid === "paladin") {
      pops.push({ kind: "crossSpark", x: x, y: y, size: 22, color: "#fde047", glow: "holyGold48", rot: Math.PI / 4, spin: 3, life: 0.24, maxLife: 0.24 });
      return 1;
    }
    if (cid === "kwon") {
      pops.push({ kind: "clockSpoke", x: x, y: y, size: 24, rot: Math.random() * 0.8 - 0.4, life: 0.22, maxLife: 0.22 });
      return 1;
    }
    if (cid === "ae") {
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2, sp = 55 + Math.random() * 50;
        pops.push({ kind: "shard", x: x + (Math.random() - 0.5) * 10, y: y + (Math.random() - 0.5) * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 16, size: 4 + Math.random() * 2.2, rot: a, rotV: (Math.random() - 0.5) * 8, color: i % 2 ? "#7dd3fc" : "#5eead4", life: 0.26 + Math.random() * 0.1, maxLife: 0.36 });
      }
      return 4;
    }
    if (cid === "lib") {
      // v640: 📚 분주한도서관 — 즉발 타격: 1회 베이크 4각 십자 성광(libBurst) + 얇은 황금 링 1개 + 금빛 별가루 2개 (0.22초 · source-over · drawImage 1회)
      pops.push({ kind: "libBurst", x: x, y: y, size: 27, life: 0.22, maxLife: 0.22 });
      pops.push({ ring: true, x: x, y: y, r: 8, maxR: 42, lw: 2, life: 0.22, maxLife: 0.22, color: "rgba(253,224,71,0.72)" });
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2, sp = 44 + Math.random() * 42;
        pops.push({ kind: "starDust", x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8 - 16, size: 2.8 + Math.random() * 1.4, color: i % 2 ? "#fdba74" : "#fde68a", life: 0.2 + Math.random() * 0.04, maxLife: 0.24 });
      }
      return 3;
    }
    return 0;
  }
  // v627: shadowBlur 대체 — 시조의 깃 가벼운 반투명 2겹 알파 헤일로 (블러 0 · 같은 톤의 황금빛 후광)
  function drawNokPlumeHalo(g, len) {
    if (!g || !(len > 0)) return;
    const L = len;
    g.save();
    g.fillStyle = "rgba(253, 224, 71, 0.20)";
    g.beginPath();
    g.moveTo(-L * 0.72, 0);
    g.quadraticCurveTo(-L * 0.12, -L * 0.56, L * 0.74, -L * 0.09);
    g.quadraticCurveTo(L * 0.10, L * 0.56, -L * 0.72, 0);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(253, 224, 71, 0.34)";
    g.beginPath();
    g.moveTo(-L * 0.64, 0);
    g.quadraticCurveTo(-L * 0.12, -L * 0.48, L * 0.66, -L * 0.08);
    g.quadraticCurveTo(L * 0.09, L * 0.48, -L * 0.64, 0);
    g.closePath();
    g.fill();
    g.restore();
  }
  // 날개 올가미 — 속박된 적 발목의 금빛·시안 족쇄 링
  function drawNokSnareShackle(g, m, now) {
    const p = 0.62 + 0.38 * Math.sin(now * 0.02 + (m.id || 0));
    const rx = (m.radius || 16) + 7, ry = rx * 0.42;
    g.save();
    g.translate(m.x, m.y + 2);
    g.strokeStyle = `rgba(253, 224, 71, ${(0.9 * p).toFixed(3)})`;
    g.lineWidth = 2.4;
    g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = `rgba(165, 243, 252, ${(0.85 * p).toFixed(3)})`;
    g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(0, -2, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2); g.stroke();
    // 족쇄 사슬 고리 3개 (금빛·시안 점이 링을 따라 돈다)
    for (let k = 0; k < 3; k++) {
      const a = now * 0.004 + (k / 3) * Math.PI * 2;
      g.fillStyle = k % 2 ? "#fde68a" : "#a5f3fc";
      g.beginPath(); g.arc(Math.cos(a) * rx * 0.86, Math.sin(a) * ry * 0.86, 2.4, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  function draw(now) {
    ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.fillStyle = "#161922";
    ctx.fillRect(0, 0, VW, VH);

    const camZoom = VW <= 600 ? 0.85 : 1.0;
    const viewW = VW / camZoom;
    const viewH = VH / camZoom;
    const camX = player.x - viewW / 2;
    const camY = player.y - viewH / 2;

    // Infinite tiled mossy stone floor
    ctx.save();
    ctx.scale(camZoom, camZoom);
    ctx.translate(-camX, -camY);
    const kidsDraw = isKidsModeActive();
    if (kidsDraw) {
      // v402: 🐾 자녀 모드(고양이동산) — 밝고 화사한 잔디 타일을 카메라 스크롤에 맞춰 무한 반복 (어두운 던전 바닥·틴트 없음)
      const kIm = imgs.kidsBg; // ./assets/ws/cat_hill_bg.jpg?v=402
      const KT = 512;
      ctx.fillStyle = "#a6d579";
      ctx.fillRect(camX - 64, camY - 64, viewW + 128, viewH + 128);
      if (kIm && kIm.complete && kIm.naturalWidth > 0) {
        ctx.save();
        ctx.imageSmoothingEnabled = true; // 부드러운 잔디 배경
        const kx0 = Math.floor((camX - 64) / KT), kx1 = Math.floor((camX + viewW + 64) / KT);
        const ky0 = Math.floor((camY - 64) / KT), ky1 = Math.floor((camY + viewH + 64) / KT);
        for (let ky = ky0; ky <= ky1; ky++) {
          for (let kx = kx0; kx <= kx1; kx++) {
            ctx.drawImage(kIm, kx * KT, ky * KT, KT, KT);
          }
        }
        ctx.restore();
      }
    } else if (isHardModeActive() && hellFloorPattern) {
      // v472: 🔥 하드(불지옥) — hell_floor.jpg 바닥 + 단계별 진홍/유황 틴트
      ctx.fillStyle = hellFloorPattern;
      ctx.fillRect(camX - 192, camY - 192, viewW + 384, viewH + 384);
      ctx.fillStyle = curStage().tint;
      ctx.fillRect(camX - 192, camY - 192, viewW + 384, viewH + 384);
    } else if (floorPattern) {
      ctx.fillStyle = floorPattern;
      ctx.fillRect(camX - 192, camY - 192, viewW + 384, viewH + 384);
      // Dynamic dungeon biome floor tint!
      ctx.fillStyle = curStage().tint;
      ctx.fillRect(camX - 192, camY - 192, viewW + 384, viewH + 384);
    }
    // Stage-themed procedural floor decor objects (zero-lag, deterministic grid!) — v402 자녀 모드에서는 생략 · v472 하드는 불티로 대체
    if (!kidsDraw && !isHardModeActive()) {
      const _si = curStageIdx();
      const _DC = 240;
      const _dx0 = Math.floor(camX / _DC) - 1, _dx1 = Math.floor((camX + viewW) / _DC) + 1;
      const _dy0 = Math.floor(camY / _DC) - 1, _dy1 = Math.floor((camY + viewH) / _DC) + 1;
      ctx.save();
      for (let gy = _dy0; gy <= _dy1; gy++) {
        for (let gx = _dx0; gx <= _dx1; gx++) {
          const h = Math.abs(Math.sin(gx * 157.3 + gy * 283.9) * 41231.5) % 1;
          if (h > 0.56) continue;
          const h2 = Math.abs(Math.sin(gx * 313.7 + gy * 127.1) * 19823.2) % 1;
          const x = gx * _DC + 36 + h2 * (_DC - 72);
          const y = gy * _DC + 36 + ((h * 7.3) % 1) * (_DC - 72);
          if (_si === 0) {
            // 지하감옥: iron chain links & tiny bone/skull
            ctx.fillStyle = "rgba(148,163,184,0.22)";
            ctx.fillRect(x - 14, y - 2, 28, 3);
            ctx.beginPath(); ctx.arc(x - 12, y, 4, 0, Math.PI * 2); ctx.arc(x + 12, y, 4, 0, Math.PI * 2); ctx.fill();
            if (h < 0.22) { ctx.fillStyle = "rgba(226,232,240,0.34)"; ctx.beginPath(); ctx.arc(x, y - 8, 5.5, 0, Math.PI * 2); ctx.fill(); }
          } else if (_si === 1) {
            // 오만한 탑 4층: golden floor rune diamond
            ctx.strokeStyle = "rgba(250,204,21,0.24)"; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(x, y - 16); ctx.lineTo(x + 14, y); ctx.lineTo(x, y + 16); ctx.lineTo(x - 14, y); ctx.closePath(); ctx.stroke();
            ctx.fillStyle = "rgba(253,224,71,0.12)"; ctx.fill();
          } else if (_si === 2) {
            // 상한 탑 8층: scorched ash ring & glowing ember candle
            ctx.fillStyle = "rgba(15,10,8,0.42)";
            ctx.beginPath(); ctx.ellipse(x, y, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = `rgba(251,146,60,${0.45 + 0.25 * Math.sin(now * 0.008 + gx)})`;
            ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
          } else if (_si === 3) {
            // 오만한 탑 6층: toxic moss patch & small bubbles
            ctx.fillStyle = "rgba(74,222,128,0.18)";
            ctx.beginPath(); ctx.ellipse(x, y, 22, 13, h2 * 3, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "rgba(134,239,172,0.26)"; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(x + 6, y - 2, 4 + 2 * Math.sin(now * 0.005 + gy), 0, Math.PI * 2); ctx.stroke();
          } else if (_si === 4) {
            // 얼음동굴: shimmering ice crystal shard cluster
            ctx.fillStyle = "rgba(186,230,253,0.34)";
            ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 7); ctx.lineTo(x - 9, y); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1.1; ctx.stroke();
            ctx.fillStyle = "rgba(125,211,252,0.22)";
            ctx.beginPath(); ctx.moveTo(x + 12, y - 10); ctx.lineTo(x + 18, y + 2); ctx.lineTo(x + 8, y + 5); ctx.closePath(); ctx.fill();
          } else if (_si === 5) {
            // 오만한 탑 9층: crimson floor cracks
            ctx.strokeStyle = "rgba(220,38,38,0.34)"; ctx.lineWidth = 1.8;
            ctx.beginPath(); ctx.moveTo(x - 20, y - 6); ctx.lineTo(x - 4, y + 2); ctx.lineTo(x + 12, y - 8); ctx.lineTo(x + 22, y + 8); ctx.stroke();
          } else {
            // 악마의 사원: glowing demonic ritual circle & lava fissure!
            const p = 0.28 + 0.16 * Math.sin(now * 0.004 + gx + gy);
            if (h < 0.22) {
              ctx.strokeStyle = `rgba(239,68,68,${p})`; ctx.lineWidth = 1.8;
              ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.stroke();
              ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x + 19, y + 11); ctx.lineTo(x - 19, y + 11); ctx.closePath(); ctx.stroke();
            } else {
              ctx.strokeStyle = `rgba(249,115,22,${p + 0.1})`; ctx.lineWidth = 2.4;
              ctx.beginPath(); ctx.moveTo(x - 18, y + 6); ctx.lineTo(x - 2, y - 4); ctx.lineTo(x + 16, y + 9); ctx.stroke();
            }
          }
        }
      }
      // Subtle floating ambient atmosphere particles (snow in Ice Cave, toxic spores, red embers!)
      if (_si === 3 || _si === 4 || _si >= 5) {
        const pCol = _si === 4 ? "rgba(224,242,254,0.68)" : _si === 3 ? "rgba(134,239,172,0.52)" : "rgba(251,146,60,0.62)";
        ctx.fillStyle = pCol;
        const t = now * 0.001;
        for (let i = 0; i < 18; i++) {
          const px = camX + (((i * 97.3 + (_si === 4 ? t * 22 : t * 14)) % viewW) + viewW) % viewW;
          const py = camY + (((i * 63.7 + (_si === 4 ? t * 38 : -t * 32)) % viewH) + viewH) % viewH;
          const pr = _si === 4 ? (1.8 + (i % 3) * 0.8) : (1.5 + (i % 2) * 1.1);
          ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    // v472: 🔥 하드(불지옥) — 화면 아래서 위로 천천히 떠오르는 불티(ember) 파티클 (~25개)
    if (isHardModeActive()) {
      const _et = now * 0.001;
      ctx.save();
      for (let i = 0; i < 25; i++) {
        const spd = 26 + (i % 5) * 9;
        const px = camX + (((i * 89.7 + Math.sin(_et * 0.7 + i) * 30) % viewW) + viewW) % viewW;
        const span = viewH + 40;
        const rawY = ((i * 61.3 - _et * spd) % span + span) % span;
        const py = camY + viewH + 20 - rawY;
        const flick = 0.55 + 0.45 * Math.sin(_et * 6 + i * 1.7);
        const r = (i % 3 === 0 ? 2.4 : 1.7) * (0.8 + 0.4 * flick);
        ctx.fillStyle = i % 4 === 0 ? `rgba(255,220,120,${(0.5 + 0.35 * flick).toFixed(3)})` : `rgba(255,${90 + (i % 3) * 25},30,${(0.42 + 0.32 * flick).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Draw big gothic maze walls in view
    const wx0 = Math.floor(camX / WALL_CELL) - 1;
    const wx1 = Math.floor((camX + viewW) / WALL_CELL) + 1;
    const wy0 = Math.floor(camY / WALL_CELL) - 1;
    const wy1 = Math.floor((camY + viewH) / WALL_CELL) + 1;
    const _hardW = isHardModeActive();
    for (let wy = wy0; wy <= wy1; wy++) {
      for (let wx = wx0; wx <= wx1; wx++) {
        const ws = getMazeWalls(wx, wy);
        for (const w of ws) {
          // Ground drop shadow
          ctx.fillStyle = "rgba(0,0,0,0.48)";
          ctx.fillRect(w.x + 4, w.y + 8, w.w, w.h);
          // Dark outer stone body (v472 하드: 검붉은 흑요석 + 용암 테두리)
          ctx.fillStyle = _hardW ? "#140608" : "#1f2937";
          ctx.fillRect(w.x, w.y - 14, w.w, w.h + 14);
          // Raised brick top face
          ctx.fillStyle = _hardW ? curStage().wallTop : "#374151";
          ctx.fillRect(w.x + 2, w.y - 12, w.w - 4, w.h - 4);
          // Top highlight trim (하드: 용암빛 테두리)
          ctx.fillStyle = _hardW ? curStage().lava : "#4b5563";
          ctx.fillRect(w.x + 2, w.y - 12, w.w - 4, 6);
          // Cracked stone mortar lines
          ctx.fillStyle = _hardW ? "#2a0709" : "#111827";
          if (w.horiz) {
            for (let bx = w.x + 28; bx < w.x + w.w - 10; bx += 32) {
              ctx.fillRect(bx, w.y - 12, 2, w.h + 12);
            }
            ctx.fillRect(w.x, w.y + 6, w.w, 2);
          } else {
            for (let by = w.y + 18; by < w.y + w.h - 8; by += 30) {
              ctx.fillRect(w.x, by, w.w, 2);
            }
            ctx.fillRect(w.x + 16, w.y - 12, 2, w.h + 12);
          }
        }
      }
    }

    // Draw blocking obstacles in view
    const obsList = [];
    const ogx0 = Math.floor(camX / OBS_CELL) - 1;
    const ogx1 = Math.floor((camX + VW) / OBS_CELL) + 1;
    const ogy0 = Math.floor(camY / OBS_CELL) - 1;
    const ogy1 = Math.floor((camY + VH) / OBS_CELL) + 1;
    for (let gy = ogy0; gy <= ogy1; gy++) {
      for (let gx = ogx0; gx <= ogx1; gx++) {
        const ob = getCellObstacle(gx, gy);
        if (ob) obsList.push(ob);
      }
    }

    // v343: 길고양이 & 희귀 고양이 용품 (던전 필드)
    if (strayCat) {
      const sby = Math.sin(now * 0.005 + strayCat.bob) * 2.5;
      const spul = 0.72 + 0.28 * Math.sin(now * 0.006 + strayCat.bob);
      ctx.save();
      // v640: ⚡ 캐시 스프라이트 drawImage (스톱·전투 프레임 최적화)
      ctx.globalAlpha = spul;
      drawNokGlowSprite(ctx, "catPink34", strayCat.x, strayCat.y + 2, 34);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = `rgba(253, 230, 138, ${(0.62 + 0.3 * spul).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(strayCat.x, strayCat.y + 4, 22 + Math.sin(now * 0.006 + strayCat.bob) * 3, 8, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `rgba(249, 168, 212, ${(0.5 + 0.3 * spul).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(strayCat.x, strayCat.y + 4, 30 + Math.sin(now * 0.005 + strayCat.bob + 1.3) * 3, 11, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      const catImg = _ensureCatImg(catSpriteUrl(strayCat.catId));
      if (catImg && catImg.complete && catImg.naturalWidth > 0) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(catImg, strayCat.x - 26, strayCat.y - 52 + sby, 52, 52);
        ctx.restore();
      } else {
        ctx.fillStyle = "#f9a8d4"; ctx.fillRect(strayCat.x - 12, strayCat.y - 22 + sby, 24, 18);
      }
      ctx.save();
      ctx.font = `900 10.5px "Noto Sans KR", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3; ctx.strokeStyle = "#000000";
      ctx.strokeText("길고양이", strayCat.x, strayCat.y - 56 + sby);
      ctx.fillStyle = "#fbcfe8";
      ctx.fillText("길고양이", strayCat.x, strayCat.y - 56 + sby);
      ctx.restore();
    }
    if (rareItem) {
      const rby = Math.sin(now * 0.005 + rareItem.bob) * 2.5;
      const rbp = 0.72 + 0.28 * Math.sin(now * 0.005 + rareItem.bob);
      ctx.save();
      const rBeamH = 320;
      const rOut = ctx.createLinearGradient(rareItem.x, rareItem.y, rareItem.x, rareItem.y - rBeamH);
      rOut.addColorStop(0, `rgba(110, 231, 183, ${(0.42 * rbp).toFixed(3)})`);
      rOut.addColorStop(0.25, `rgba(252, 211, 77, ${(0.22 * rbp).toFixed(3)})`);
      rOut.addColorStop(1, "rgba(110, 231, 183, 0)");
      ctx.fillStyle = rOut;
      ctx.fillRect(rareItem.x - 24, rareItem.y - rBeamH, 48, rBeamH);
      const rCore = ctx.createLinearGradient(rareItem.x, rareItem.y, rareItem.x, rareItem.y - rBeamH * 0.9);
      rCore.addColorStop(0, `rgba(236, 253, 245, ${(0.7 * rbp).toFixed(3)})`);
      rCore.addColorStop(0.35, `rgba(110, 231, 183, ${(0.36 * rbp).toFixed(3)})`);
      rCore.addColorStop(1, "rgba(110, 231, 183, 0)");
      ctx.fillStyle = rCore;
      ctx.fillRect(rareItem.x - 5, rareItem.y - rBeamH * 0.9, 10, rBeamH * 0.9);
      for (let k = 0; k < 7; k++) {
        const cyc = (now * 0.00034 + k * 0.153 + rareItem.bob) % 1;
        const px = rareItem.x + Math.sin(k * 2.3 + now * 0.0017 + rareItem.bob) * (8 + (k % 4) * 5);
        const py = rareItem.y - 6 - cyc * 150;
        const psz = k % 3 === 0 ? 4 : 3;
        ctx.globalAlpha = Math.max(0, Math.sin(cyc * Math.PI)) * 0.85;
        ctx.fillStyle = k % 2 ? "#fde68a" : "#6ee7b7";
        ctx.fillRect(Math.round(px - psz / 2), Math.round(py - psz / 2), psz, psz);
      }
      ctx.restore();
      drawNokGlowSprite(ctx, "itemMint34", rareItem.x, rareItem.y - 12 + rby, 34);
      const itImg = _ensureCatImg(catItemSpriteUrl(rareItem.itemId));
      if (itImg && itImg.complete && itImg.naturalWidth > 0) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(itImg, rareItem.x - 22, rareItem.y - 46 + rby, 44, 44);
        ctx.restore();
      } else {
        ctx.fillStyle = "#6ee7b7"; ctx.fillRect(rareItem.x - 10, rareItem.y - 20 + rby, 20, 16);
      }
      ctx.save();
      ctx.font = `900 10.5px "Noto Sans KR", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3; ctx.strokeStyle = "#000000";
      ctx.strokeText("고양이 용품", rareItem.x, rareItem.y - 50 + rby);
      ctx.fillStyle = "#a7f3d0";
      ctx.fillText("고양이 용품", rareItem.x, rareItem.y - 50 + rby);
      ctx.restore();
    }

    // Draw dropped Talisman Fragments (green gem) & red Skill Books on ground
    for (const dr of drops) {
      const by = Math.sin(now * 0.006 + dr.bob) * 2.5;
      if (dr.type === "gear") {
        const tObj = TU_TIERS[dr.tier] || TU_TIERS[0];
        const col = tObj.color || "#38bdf8";
        const pulse = 0.72 + Math.sin(now * 0.01) * 0.25;
        // Towering vertical light beam shooting up to the sky!
        ctx.save();
        const beamH = 260;
        const bGrad = ctx.createLinearGradient(dr.x, dr.y, dr.x, dr.y - beamH);
        bGrad.addColorStop(0, col);
        bGrad.addColorStop(0.25, col + "bb");
        bGrad.addColorStop(1, col + "00");
        ctx.globalAlpha = 0.55 * pulse;
        ctx.fillStyle = bGrad;
        ctx.fillRect(dr.x - 14, dr.y - beamH, 28, beamH);
        ctx.globalAlpha = 0.85 * pulse;
        ctx.fillRect(dr.x - 5, dr.y - beamH * 0.85, 10, beamH * 0.85);
        // Ground halo ring
        ctx.globalAlpha = 0.75 * pulse;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(dr.x, dr.y + 2, 18 + Math.sin(now * 0.01) * 3, 7, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        // Glowing loot gem/box core
        ctx.fillStyle = col; ctx.fillRect(dr.x - 7, dr.y - 12 + by, 14, 12);
        ctx.fillStyle = "#0f172a"; ctx.fillRect(dr.x - 5, dr.y - 10 + by, 10, 8);
        ctx.fillStyle = col; ctx.fillRect(dr.x - 3, dr.y - 8 + by, 6, 4);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(dr.x - 2, dr.y - 9 + by, 2, 2);
        // Crisp tier + slot label
        ctx.save();
        ctx.font = `900 11px "Noto Sans KR", sans-serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 3.2; ctx.strokeStyle = "#000000";
        const gearLbl = `[${tObj.name}] ${dr.slotName || "장비"}`;
        ctx.strokeText(gearLbl, dr.x, dr.y - 20 + by);
        ctx.fillStyle = col;
        ctx.fillText(gearLbl, dr.x, dr.y - 20 + by);
        ctx.restore();
      } else if (dr.type === "gold") {
        drawNokGlowSprite(ctx, "dropGold11", dr.x, dr.y - 6 + by, 11);
        ctx.fillStyle = "#ca8a04"; ctx.fillRect(dr.x - 4, dr.y - 9 + by, 8, 8);
        ctx.fillStyle = "#facc15"; ctx.fillRect(dr.x - 3, dr.y - 8 + by, 6, 6);
        ctx.fillStyle = "#fef9c3"; ctx.fillRect(dr.x - 2, dr.y - 7 + by, 2, 2);
        ctx.save();
        ctx.font = `900 9.5px "Noto Sans KR", sans-serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 2.6; ctx.strokeStyle = "#000000";
        const gLabel = `골드 ${(dr.amt || 10).toLocaleString()}개`;
        ctx.strokeText(gLabel, dr.x, dr.y - 13 + by);
        ctx.fillStyle = "#fef08a";
        ctx.fillText(gLabel, dr.x, dr.y - 13 + by);
        ctx.restore();
      } else if (dr.type === "frag") {
        drawNokGlowSprite(ctx, "dropGreen14", dr.x, dr.y - 6 + by, 14);
        ctx.fillStyle = "#14532d"; ctx.fillRect(dr.x - 5, dr.y - 10 + by, 10, 10);
        ctx.fillStyle = "#22c55e"; ctx.fillRect(dr.x - 4, dr.y - 9 + by, 8, 8);
        ctx.fillStyle = "#86efac"; ctx.fillRect(dr.x - 3, dr.y - 8 + by, 3, 3);
        ctx.save();
        ctx.font = `900 10px "Noto Sans KR", sans-serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 3; ctx.strokeStyle = "#000000";
        const fragLabel = `탈리스만 조각 ${dr.amt || 1}개`;
        ctx.strokeText(fragLabel, dr.x, dr.y - 16 + by);
        ctx.fillStyle = "#86efac";
        ctx.fillText(fragLabel, dr.x, dr.y - 16 + by);
        ctx.restore();
      } else if (dr.type === "chest") {
        // v333: Tall glowing golden light pillar (gradient amber/gold column + shimmer + ground ring + rising pixel sparkles)
        const beamH = 360;
        const bp = 0.72 + 0.28 * Math.sin(now * 0.0052 + dr.bob);
        const sway = Math.sin(now * 0.0031 + dr.bob * 1.7) * 2.2;
        ctx.save();
        const bOut = ctx.createLinearGradient(dr.x, dr.y, dr.x, dr.y - beamH);
        bOut.addColorStop(0, `rgba(253, 224, 71, ${(0.46 * bp).toFixed(3)})`);
        bOut.addColorStop(0.18, `rgba(250, 204, 21, ${(0.30 * bp).toFixed(3)})`);
        bOut.addColorStop(0.55, `rgba(234, 179, 8, ${(0.13 * bp).toFixed(3)})`);
        bOut.addColorStop(1, "rgba(234, 179, 8, 0)");
        ctx.fillStyle = bOut;
        ctx.fillRect(dr.x - 26, dr.y - beamH, 52, beamH);
        const bCore = ctx.createLinearGradient(dr.x, dr.y, dr.x, dr.y - beamH * 0.92);
        bCore.addColorStop(0, `rgba(254, 249, 195, ${(0.72 * bp).toFixed(3)})`);
        bCore.addColorStop(0.3, `rgba(253, 224, 71, ${(0.42 * bp).toFixed(3)})`);
        bCore.addColorStop(1, "rgba(253, 224, 71, 0)");
        ctx.fillStyle = bCore;
        ctx.fillRect(dr.x - 6 + sway, dr.y - beamH * 0.92, 12, beamH * 0.92);
        // soft shimmer band sweeping up the pillar
        const sh = (now * 0.00042 + dr.bob) % 1;
        const shY = dr.y - 18 - sh * (beamH * 0.8);
        const shG = ctx.createLinearGradient(dr.x, shY - 22, dr.x, shY + 22);
        shG.addColorStop(0, "rgba(254, 249, 195, 0)");
        shG.addColorStop(0.5, `rgba(254, 249, 195, ${(0.30 + 0.16 * bp).toFixed(3)})`);
        shG.addColorStop(1, "rgba(254, 249, 195, 0)");
        ctx.fillStyle = shG;
        ctx.fillRect(dr.x - 22, shY - 22, 44, 44);
        // subtle ground halo rings
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.55 + 0.35 * bp).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(dr.x, dr.y + 3, 22 + Math.sin(now * 0.006 + dr.bob) * 3, 8, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(254, 249, 195, ${(0.35 + 0.25 * bp).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(dr.x, dr.y + 3, 13 + Math.sin(now * 0.006 + dr.bob + 1.4) * 2, 4.6, 0, 0, Math.PI * 2); ctx.stroke();
        // tiny floating golden pixel sparkles drifting upward
        for (let k = 0; k < 8; k++) {
          const cyc = (now * 0.00034 + k * 0.137 + dr.bob) % 1;
          const px = dr.x + Math.sin(k * 2.1 + now * 0.0018 + dr.bob) * (9 + (k % 4) * 5);
          const py = dr.y - 6 - cyc * 170;
          const psz = k % 3 === 0 ? 4 : 3;
          ctx.globalAlpha = Math.max(0, Math.sin(cyc * Math.PI)) * (0.55 + 0.35 * Math.sin(now * 0.011 + k * 1.7));
          ctx.fillStyle = k % 2 ? "#fef08a" : "#fde047";
          ctx.fillRect(Math.round(px - psz / 2), Math.round(py - psz / 2), psz, psz);
        }
        ctx.restore();
        drawNokGlowSprite(ctx, "dropGold28", dr.x, dr.y - 12 + by, 28);
        const cim = imgs.chest;
        if (cim && cim.complete && cim.naturalWidth > 0) {
          ctx.drawImage(cim, dr.x - 16, dr.y - 30 + by, 32, 35);
        } else {
          ctx.fillStyle = "#facc15"; ctx.fillRect(dr.x - 10, dr.y - 18 + by, 20, 14);
        }
        ctx.save();
        ctx.font = `900 10.5px "Noto Sans KR", sans-serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 3; ctx.strokeStyle = "#000000";
        ctx.strokeText("보물상자", dr.x, dr.y - 34 + by);
        ctx.fillStyle = "#fde047";
        ctx.fillText("보물상자", dr.x, dr.y - 34 + by);
        ctx.restore();
      } else {
        drawNokGlowSprite(ctx, "dropRed20", dr.x, dr.y - 7 + by, 20);
        ctx.fillStyle = "#7f1d1d"; ctx.fillRect(dr.x - 7, dr.y - 14 + by, 14, 16);
        ctx.fillStyle = "#ef4444"; ctx.fillRect(dr.x - 5, dr.y - 12 + by, 10, 11);
        ctx.fillStyle = "#fca5a5"; ctx.fillRect(dr.x - 5, dr.y - 12 + by, 3, 11);
        ctx.fillStyle = "#fef08a"; ctx.fillRect(dr.x - 1, dr.y - 9 + by, 5, 2);
        ctx.fillRect(dr.x - 1, dr.y - 6 + by, 5, 2);
        ctx.fillStyle = "#fef2f2"; ctx.fillRect(dr.x - 5, dr.y - 1 + by, 11, 2);
        ctx.save();
        ctx.font = `900 10.5px "Noto Sans KR", sans-serif`;
        ctx.textAlign = "center";
        ctx.lineWidth = 3; ctx.strokeStyle = "#000000";
        ctx.strokeText("스킬북", dr.x, dr.y - 20 + by);
        ctx.fillStyle = "#fca5a5";
        ctx.fillText("스킬북", dr.x, dr.y - 20 + by);
        ctx.restore();
      }
    }

    // Draw dropped Clear White Potions on ground (glowing white-silver bottle)
    for (const pt of potions) {
      const by = Math.sin(now * 0.006 + pt.bob) * 3;
      drawNokGlowSprite(ctx, "dropPotion22", pt.x, pt.y - 8 + by, 22);
      // Cork
      ctx.fillStyle = "#92400e"; ctx.fillRect(pt.x - 3, pt.y - 19 + by, 6, 4);
      // Neck & glass outline
      ctx.fillStyle = "#94a3b8"; ctx.fillRect(pt.x - 4, pt.y - 15 + by, 8, 3);
      ctx.fillStyle = "#334155"; ctx.fillRect(pt.x - 7, pt.y - 12 + by, 14, 13);
      // Clear white glowing liquid
      ctx.fillStyle = "#f8fafc"; ctx.fillRect(pt.x - 5, pt.y - 10 + by, 10, 9);
      ctx.fillStyle = "#bae6fd"; ctx.fillRect(pt.x - 4, pt.y - 6 + by, 8, 4);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(pt.x - 4, pt.y - 9 + by, 2, 4);
      ctx.save();
      ctx.font = `900 10.5px "Noto Sans KR", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3; ctx.strokeStyle = "#000000";
      ctx.strokeText("맑은 하얀 물약", pt.x, pt.y - 25 + by);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText("맑은 하얀 물약", pt.x, pt.y - 25 + by);
      ctx.restore();
    }

    // v572: 🛡️ '성광의 반발' 날아간 궤적 — 얇은 금빛·백색 꼬리 선 + 발광 잔상 점 (몹 뒤에 그려 짐 · 0.32초 페이드아웃)
    if (palRepelTrails.length) {
      ctx.save();
      ctx.lineCap = "round";
      for (const tr of palRepelTrails) {
        const ta = Math.max(0, Math.min(1, tr.life / tr.maxLife));
        // 바깥 금빛 꼬리 선
        ctx.strokeStyle = `rgba(250, 204, 21, ${(0.5 * ta).toFixed(3)})`;
        ctx.lineWidth = 1.2 + 2.8 * ta;
        ctx.beginPath(); ctx.moveTo(tr.px, tr.py); ctx.lineTo(tr.x, tr.y); ctx.stroke();
        // 안쪽 백금빛 코어 선
        ctx.strokeStyle = `rgba(255, 251, 235, ${(0.85 * ta * ta).toFixed(3)})`;
        ctx.lineWidth = 0.7 + 1.2 * ta;
        ctx.beginPath(); ctx.moveTo(tr.px, tr.py); ctx.lineTo(tr.x, tr.y); ctx.stroke();
        // 짧은 금빛·백색 발광 잔상 점
        const trr = 5 + 7 * ta;
        const _rga = ctx.globalAlpha;
        ctx.globalAlpha = _rga * ta;
        drawNokGlowSprite(ctx, "repelGold12", tr.x, tr.y, trr);
        ctx.globalAlpha = _rga;
      }
      ctx.restore();
    }

    // Depth-sorted entities + blocking obstacles (frustum culled for locked 60fps!)
    const list = [
      { type: "p", y: player.y },
      ...mobs.filter(m => m.x > camX - 95 && m.x < camX + VW + 95 && m.y > camY - 105 && m.y < camY + VH + 105).map(m => ({ type: "m", y: m.y, m })),
      ...obsList.map(ob => ({ type: "ob", y: ob.y + 4, ob })),
    ];
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.type === "ob") {
        const ob = it.ob;
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.beginPath(); ctx.ellipse(ob.x, ob.y + 6, ob.r + 5, 9, 0, 0, Math.PI * 2); ctx.fill();
        if (isHardModeActive()) {
          // v472: 🔥 하드 장애물 — 검붉은 흑요석 기둥 + 밑동 용암 발광
          const fl = 0.75 + Math.sin(now * 0.009 + ob.seed) * 0.25;
          ctx.save();
          ctx.globalAlpha = fl;
          drawNokGlowSprite(ctx, "lavaGlow64", ob.x, ob.y - 4, ob.r * 2.0);
          ctx.restore();
          ctx.fillStyle = "#1b0b0d"; ctx.fillRect(ob.x - ob.r, ob.y - ob.r * 2.3, ob.r * 2, ob.r * 2.4);
          ctx.fillStyle = curStage().wallTop; ctx.fillRect(ob.x - ob.r + 4, ob.y - ob.r * 2.2, ob.r * 1.2, ob.r * 2.2);
          ctx.fillStyle = curStage().lava; ctx.fillRect(ob.x - ob.r + 2, ob.y - 7, ob.r * 2 - 4, 5);
        } else if (ob.kind === "pillar") {
          // Cracked broken gothic stone pillar
          ctx.fillStyle = "#374151"; ctx.fillRect(ob.x - 16, ob.y - 42, 32, 48);
          ctx.fillStyle = "#4b5563"; ctx.fillRect(ob.x - 14, ob.y - 40, 20, 44);
          ctx.fillStyle = "#1f2937"; ctx.fillRect(ob.x - 20, ob.y - 4, 40, 10);
          ctx.fillStyle = "#6b7280"; ctx.fillRect(ob.x - 19, ob.y - 46, 38, 8);
          ctx.fillStyle = "#111827"; ctx.fillRect(ob.x - 4, ob.y - 30, 3, 18);
          ctx.fillRect(ob.x - 1, ob.y - 22, 6, 3);
        } else if (ob.kind === "tomb") {
          // Mossy crooked tombstone
          ctx.fillStyle = "#4b5563"; ctx.fillRect(ob.x - 14, ob.y - 26, 28, 30);
          ctx.fillStyle = "#6b7280"; ctx.fillRect(ob.x - 11, ob.y - 32, 22, 8);
          ctx.fillStyle = "#374151"; ctx.fillRect(ob.x - 17, ob.y - 1, 34, 7);
          ctx.fillStyle = "#1f2937"; ctx.fillRect(ob.x - 2, ob.y - 24, 4, 14);
          ctx.fillRect(ob.x - 6, ob.y - 20, 12, 4);
        } else {
          // Blocking iron brazier with flickering firelight
          const fl = 0.8 + Math.sin(now * 0.011 + ob.seed) * 0.2;
          drawNokGlowSprite(ctx, "brazier58", ob.x, ob.y - 16, 58 * fl);
          ctx.fillStyle = "#292524"; ctx.fillRect(ob.x - 13, ob.y - 12, 26, 16);
          ctx.fillStyle = "#57534e"; ctx.fillRect(ob.x - 15, ob.y - 16, 30, 6);
          ctx.fillStyle = "#f97316"; ctx.fillRect(ob.x - 9, ob.y - 26, 18, 11);
          ctx.fillStyle = "#fde047"; ctx.fillRect(ob.x - 5, ob.y - 30 + (fl > 0.9 ? -2 : 0), 10, 10);
        }
        continue;
      }
      if (it.type === "p") {
        // v473: 🛡️ 꿀밍(성기사) 신성한 결계 — 은은한 황금빛 원형 성역(반경 190px) + 천천히 회전하는 룬 링
        // v474: 이중 황금빛 성스러운 룬 결계 링(바깥·안쪽 서로 반대 회전) + 반발/장벽 발동 순간 금빛 충격파 플래시
        if (!kidsDraw && isPaladinChar()) {
          const wr = PALADIN_WARD_RADIUS;
          ctx.save();
          const pulse = 0.85 + 0.15 * Math.sin(now * 0.004);
          // v639: 🎆 매 프레임 createRadialGradient 제거 → 오프스크린 캐시 성광 글로우 스프라이트 (블러 0 · 고속 drawImage · 반투명)
          ctx.save();
          ctx.globalAlpha = 0.16 * pulse;
          drawNokGlowSprite(ctx, "holyGold48", player.x, player.y - 4, wr * 1.02);
          ctx.restore();
          // v639: 금테 성스러운 원진 — 은은한 금색 테두리 광띠
          ctx.strokeStyle = `rgba(253,224,71,${(0.2 * pulse).toFixed(3)})`;
          ctx.lineWidth = 5.5;
          ctx.beginPath(); ctx.arc(player.x, player.y - 4, wr * 0.995, 0, Math.PI * 2); ctx.stroke();
          const _wardHot = Math.max(palRepelFlash > 0 ? palRepelFlash / PALADIN_REPEL_FLASH : 0, palBarrierFlash > 0 ? palBarrierFlash / PALADIN_BARRIER_FLASH : 0);
          ctx.strokeStyle = `rgba(253,224,71,${Math.min(1, 0.42 * pulse + _wardHot * 0.5).toFixed(3)})`;
          ctx.lineWidth = 2 + _wardHot * 1.6;
          ctx.beginPath(); ctx.arc(player.x, player.y - 4, wr, 0, Math.PI * 2); ctx.stroke();
          const rot = now * 0.00045;
          // 바깥 룬 링 (시계 방향 · 12룬 + 큰 십자 룬)
          ctx.strokeStyle = `rgba(254,249,195,${(0.5 * pulse).toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(player.x, player.y - 4, wr * 0.86, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = `rgba(254,249,195,${(0.55 * pulse).toFixed(3)})`;
          for (let k = 0; k < 12; k++) {
            const a = rot + (k / 12) * Math.PI * 2;
            const tx = player.x + Math.cos(a) * wr * 0.86, ty = player.y - 4 + Math.sin(a) * wr * 0.86;
            ctx.save(); ctx.translate(tx, ty); ctx.rotate(a + Math.PI / 2);
            ctx.fillRect(-1.5, -5, 3, 10);
            ctx.fillRect(-4, -1.5, 8, 3);
            ctx.restore();
          }
          // v474: 안쪽 룬 링 (반시계 방향 · 8룬) — 이중 결계
          ctx.strokeStyle = `rgba(253,224,71,${(0.38 * pulse).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(player.x, player.y - 4, wr * 0.68, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = `rgba(253,224,71,${(0.5 * pulse).toFixed(3)})`;
          for (let k = 0; k < 8; k++) {
            const a = -rot * 1.6 + (k / 8) * Math.PI * 2;
            const tx = player.x + Math.cos(a) * wr * 0.68, ty = player.y - 4 + Math.sin(a) * wr * 0.68;
            ctx.save(); ctx.translate(tx, ty); ctx.rotate(a);
            ctx.fillRect(-1.2, -4, 2.4, 8);
            ctx.fillRect(-1.2, -1.2, 7, 2.4);
            ctx.restore();
          }
          // v639: ✝ 십자 룬 회전 — 바깥 룬 링 안쪽을 4개의 큰 십자 룬이 천천히 반대 회전 (성광 금색 · 백색 광채)
          ctx.strokeStyle = `rgba(255,251,235,${(0.62 * pulse).toFixed(3)})`;
          ctx.lineWidth = 1.8;
          ctx.lineCap = "round";
          for (let k = 0; k < 4; k++) {
            const a = -rot * 0.9 + (k / 4) * Math.PI * 2;
            const tx = player.x + Math.cos(a) * wr * 0.77, ty = player.y - 4 + Math.sin(a) * wr * 0.77;
            ctx.save(); ctx.translate(tx, ty); ctx.rotate(a + Math.PI / 2);
            ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke();
            ctx.restore();
          }
          // 장벽이 탄막을 소멸시킨 순간 결계 테두리 반짝임
          if (palBarrierFlash > 0) {
            const fa = Math.max(0, palBarrierFlash / PALADIN_BARRIER_FLASH);
            ctx.strokeStyle = `rgba(255,251,235,${(0.8 * fa).toFixed(3)})`;
            ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.arc(player.x, player.y - 4, wr, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.restore();
        }
        // Shadow
        ctx.fillStyle = "rgba(0,0,0,0.42)";
        ctx.beginPath(); ctx.ellipse(player.x, player.y + 4, isKidsModeActive() ? 36 : 18, isKidsModeActive() ? 13 : 7, 0, 0, Math.PI * 2); ctx.fill(); // v412: 자녀 모드는 그림자도 2배
        // Subtle visible Telekinesis pickup radius aura ring
        if (gLv("telekinesis") > 0) {
          const pr = pickupRadius();
          ctx.save();
          ctx.strokeStyle = "rgba(103, 232, 249, 0.20)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(player.x, player.y - 4, pr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "rgba(103, 232, 249, 0.045)";
          ctx.fill();
          ctx.restore();
        }
        const ch = curChar();
        // Mythic yellow aura sparkles for 권진아
        if (ch.aura) {
          // v640: ⚡ 캐시 스프라이트 drawImage
          drawNokGlowSprite(ctx, "playerGold38", player.x, player.y - 22, 38);
        }
        // Recovery Barrier cyan glow
        if (player.blockGlow > 0) {
          ctx.strokeStyle = `rgba(103,232,249,${player.blockGlow * 2})`;
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(player.x, player.y - 18, 28, 0, Math.PI * 2); ctx.stroke();
        }
        const casting = player.castAnim > 0;
        const _sk = (typeof getActiveSkin === "function") ? getActiveSkin(ch.id) : null;
        let chKey = casting ? ((_sk && _sk.cast) || ch.cast) : ((_sk && _sk.idle) || ch.idle);
        // v585: 🪶 녹 — 발사마다 부채춤 3포즈 순환(cast1 → cast2 → cast3). 로딩 전 폴백: 해당 포즈 → nok_cast.png(cast1) → nok_idle.png
        // v631: 기본 스킨일 때만 3포즈 순환 — 한복·수영복 등 스킨 착용 시 공격 중에도 자기 스킨 cast 유지
        // v632: ⚔️ 기본 캐릭터 4인(꿀밍·권진아·애·도서관)도 기본 스킨일 때만 3포즈 순환 — CHAR_POSE_KEYS[ch.id][poseIdx] · 로딩 전 폴백: 해당 포즈 → cast1 → idle (녹은 기존 nokPoseIdx 그대로)
        const _poseKeys = CHAR_POSE_KEYS[ch.id] || null;
        const _poseIdx = isNokChar() ? nokPoseIdx : charPoseIdx;
        let _basePoseCast = false;
        let _activePoseKeys = null; // v633: 이번 프레임에 고른 3포즈 키 배열 (기본 스킨 = CHAR_POSE_KEYS · 스킨 = SKIN_POSE_KEYS) — 균일 스케일 판정에도 사용
        let _skinPoseCast = false; // v634: 🛡️ 스킨 3포즈(SKIN_POSE_KEYS) 시전 중 — 기본 캐릭터 4인과 같은 미세 스윙 적용용 (녹 스킨은 isNokChar() 분기가 처리)
        if (_poseKeys && casting && (!_sk || _sk.id === "default")) {
          const _poseKey = _poseKeys[_poseIdx] || _poseKeys[0];
          const _poseIm = imgs[_poseKey];
          const _castIm = imgs[_poseKeys[0]];
          if (_poseIm && _poseIm.complete && _poseIm.naturalWidth > 0) chKey = _poseKey;
          else if (_castIm && _castIm.complete && _castIm.naturalWidth > 0) chKey = _poseKeys[0];
          else chKey = ((_sk && _sk.idle) || ch.idle);
          _basePoseCast = !isNokChar();
          _activePoseKeys = _poseKeys;
        }
        // v633: 🪶 녹 '청옥 한복' · '에메랄드 수영복' — 기본 녹과 똑같이 부채춤 3포즈 순환 (스킨별 키 = SKIN_POSE_KEYS[ch.id + "_" + _sk.id] · nokPoseIdx 공유)
        // 로딩 전 폴백: 해당 포즈 → 스킨 cast1 → 스킨 cast(단일) · 스킨에 등록된 3포즈가 없으면 기존처럼 _sk.cast 단일 유지
        const _skinPoseKeys = (_sk && _sk.id !== "default") ? (SKIN_POSE_KEYS[ch.id + "_" + _sk.id] || null) : null;
        if (_skinPoseKeys && casting) {
          const _spKey = _skinPoseKeys[_poseIdx] || _skinPoseKeys[0];
          const _spIm = imgs[_spKey];
          const _spCast = imgs[_skinPoseKeys[0]];
          if (_spIm && _spIm.complete && _spIm.naturalWidth > 0) chKey = _spKey;
          else if (_spCast && _spCast.complete && _spCast.naturalWidth > 0) chKey = _skinPoseKeys[0];
          else chKey = ((_sk && _sk.cast) || ch.cast);
          _activePoseKeys = _skinPoseKeys;
          _skinPoseCast = !isNokChar(); // v634: 🛡️ 꿀밍 스킨 8종 — 기본 꿀밍과 같은 3포즈 미세 스윙 (녹 스킨은 위 isNokChar() 스윙 그대로)
        }
        const im = imgs[chKey];
        // v583: 🪶 녹 '깃털 스텝' 대쉬 잔상 — 시안-화이트·골드 빛나는 깃털이 촤르르 남는다 + 무적 글로우
        if (!kidsDraw && isNokChar() && (nokDashTrail.length || nokDashInvuln > 0)) {
          if (nokDashTrail.length) {
            ctx.save();
            for (const gt of nokDashTrail) {
              const ga = Math.max(0, gt.t / gt.maxT);
              const gx = gt.x, gy = gt.y - 20;
              // v627: 잔상마다 createRadialGradient 제거 → 캐시 스프라이트 (globalAlpha × ga 로 동일 감쇠)
              const _dga = ctx.globalAlpha;
              ctx.globalAlpha = _dga * ga;
              drawNokGlowSprite(ctx, "dash26", gx, gy);
              ctx.globalAlpha = _dga;
              for (let k = 0; k < 2; k++) {
                ctx.save();
                ctx.translate(gx + (k === 0 ? -8 : 7) * (gt.facing || 1), gy - 4 + k * 12 + (1 - ga) * 10);
                ctx.rotate((gt.rot || 0) + (k === 0 ? -0.5 : 0.6) * (gt.facing || 1) + (1 - ga) * 1.2);
                ctx.globalAlpha = 0.82 * ga;
                drawNokFeatherShape(ctx, 12, k === 0 ? "#a5f3fc" : (gt.gold ? "#fde68a" : "#f0fdff"), k === 0 ? "#67e8f9" : "#fef3c7");
                ctx.restore();
              }
            }
            ctx.restore();
          }
          if (nokDashInvuln > 0) {
            const _np = 0.55 + 0.45 * Math.sin(now * 0.03);
            ctx.save();
            ctx.globalAlpha = _np;
            drawNokGlowSprite(ctx, "dashCyan40", player.x, player.y - 18, 40);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = `rgba(165,243,252,${(0.7 * _np).toFixed(3)})`;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.ellipse(player.x, player.y - 16, 26, 34, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
        }
        // v586: 🪶 바람의 질주 — 황금·시안 무적 오라 링 + 이동 잔상(고스트 실루엣)
        if (!kidsDraw && isNokChar() && (nokGaleTrail.length || nokGaleTimer > 0)) {
          if (nokGaleTrail.length && im && im.complete && im.naturalWidth > 0) {
            for (const gt of nokGaleTrail) {
              const ga = Math.max(0, gt.t / gt.maxT);
              ctx.save();
              ctx.globalAlpha = Math.min(0.6, 0.42 * ga + 0.06);
              // v627: 잔상마다 createRadialGradient 제거 → 캐시 스프라이트
              drawNokGlowSprite(ctx, "gale26", gt.x, gt.y - 18);
              ctx.translate(gt.x, gt.y);
              ctx.scale(gt.facing || 1, 1);
              const _gh = 58, _gw = (im.naturalHeight > 0) ? Math.max(24, Math.round(_gh * im.naturalWidth / im.naturalHeight)) : 46;
              ctx.drawImage(im, -_gw / 2, -_gh + 6, _gw, _gh);
              ctx.restore();
            }
          }
          if (nokGaleTimer > 0) {
            const _gp = 0.55 + 0.45 * Math.sin(now * 0.03);
            ctx.save();
            ctx.globalAlpha = _gp;
            drawNokGlowSprite(ctx, "galeGold44", player.x, player.y - 18, 44);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = `rgba(253,224,71,${(0.8 * _gp).toFixed(3)})`;
            ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.ellipse(player.x, player.y - 16, 28, 38, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = `rgba(165,243,252,${(0.65 * _gp).toFixed(3)})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.ellipse(player.x, player.y - 16, 34, 44, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
        }
        // v586: 🪶 시조의 깃 — 지속 중 녹 주변의 황금·백색 깃털 오라 링
        if (!kidsDraw && isNokChar() && nokPlumeTimer > 0) {
          const _pp = 0.5 + 0.5 * Math.sin(now * 0.02);
          ctx.save();
          ctx.globalAlpha = 0.25 + 0.75 * _pp;
          drawNokGlowSprite(ctx, "plumeGold48", player.x, player.y - 20, 48);
          ctx.globalAlpha = 1;
          for (let k = 0; k < 3; k++) {
            const a = now * 0.0016 + (k / 3) * Math.PI * 2;
            ctx.save();
            ctx.translate(player.x + Math.cos(a) * 34, player.y - 26 + Math.sin(a) * 12);
            ctx.rotate(a + Math.PI / 2);
            ctx.globalAlpha = 0.75;
            // v627: shadowBlur 8 제거 → 캐시된 골드 글로우 스프라이트 + 알파 헤일로 (블러 0)
            drawNokGlowSprite(ctx, "gold24", 0, 0, 18);
            drawNokPlumeHalo(ctx, 16);
            drawNokPlumeShape(ctx, 16);
            ctx.restore();
          }
          ctx.restore();
        }
        // v474: 🛡️ 꿀밍 Lv.70 '빛의 환영' — 반짝이는 황금·순백 잔상(애프터이미지) + 은은한 후광 링
        if (!kidsDraw && isPaladinChar() && (palPhantomTrail.length || palPhantomTimer > 0)) {
          if (palPhantomTrail.length && im && im.complete && im.naturalWidth > 0) {
            for (const gt of palPhantomTrail) {
              const ga = Math.max(0, gt.t / gt.maxT);
              ctx.save();
              ctx.globalAlpha = Math.min(0.9, 0.7 * ga + 0.12);
              drawNokGlowSprite(ctx, "phantomGold32", gt.x, gt.y - 18, 32);
              ctx.translate(gt.x, gt.y);
              ctx.scale(gt.facing || 1, 1);
              const _gdh = 58, _gdw = (im.naturalHeight > 0) ? Math.max(24, Math.round(_gdh * im.naturalWidth / im.naturalHeight)) : 46;
              ctx.drawImage(im, -_gdw / 2, -_gdh + 6, _gdw, _gdh);
              ctx.restore();
            }
          }
          if (palPhantomTimer > 0) {
            const hb = 0.55 + 0.45 * Math.sin(now * 0.014);
            ctx.save();
            ctx.strokeStyle = `rgba(253,224,71,${(0.55 * hb).toFixed(3)})`;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(player.x, player.y - 20, 30, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = `rgba(255,251,235,${(0.4 * hb).toFixed(3)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.arc(player.x, player.y - 20, 37 + 3 * hb, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
        }
        if (im && im.complete && im.naturalWidth > 0) {
          ctx.save();
          if (invuln > 0 && !(nokDashInvuln > 0) && !(isNokChar() && nokGaleTimer > 0) && Math.floor(invuln * 14) % 2 === 0) ctx.globalAlpha = 0.52; // v583: 🪶 녹 대쉬 무적 중에는 깜박임 대신 시안 글로우 · v586: 바람의 질주 중에도 깜박임 대신 오라
          let hurtAlpha = player.hurtFlash > 0 ? 1 : 0;
          const bob = Math.sin(player.walkBob) * (casting ? 1 : 2.5);
          // v585: 🪶 녹 3포즈 — cast3 는 부채가 머리 위로 올라가 캔버스가 높으므로 224px 기준 균일 스케일 적용 (몸통 크기·바닥선 동일)
          // v632: ⚔️ 기본 캐릭터 4인 3포즈도 같은 규칙 — 포즈 스프라이트(CHAR_POSE_KEYS)는 캔버스 높이가 224를 넘어도 natH/224 균일 스케일 (몸통 크기·바닥선 동일 · 스킨·idle 은 기존 그대로 1)
          // v633: 🪶 스킨별 3포즈(SKIN_POSE_KEYS)도 같은 균일 스케일 — _activePoseKeys(기본 CHAR_POSE_KEYS 또는 스킨 키 배열)에 든 키면 적용 (녹은 기존처럼 항상)
          const _isPoseSprite = (isNokChar() || !!(_activePoseKeys && _activePoseKeys.indexOf(chKey) !== -1)) && im.naturalHeight > 0;
          const _poseMul = _isPoseSprite ? (im.naturalHeight / CHAR_POSE_REF_H) : 1;
          const dh = Math.round(58 * _poseMul * 100) / 100;
          const _natRatio = (im.naturalHeight > 0) ? (im.naturalWidth / im.naturalHeight) : (46 / 58);
          const dw = Math.max(24, Math.round(dh * _natRatio));
          // Mirror Image: 2 glowing translucent flanking clones!
          if (mirrorTimer > 0) {
            for (const ox of [-48, 48]) {
              // v639: 🎆 분신 주위 은은한 잔상 아우라 + 회전 점선 링 (캐시 글로우 스프라이트 · 반투명 · 매 프레임 그라데이션 0)
              const _ma = 0.5 + 0.5 * Math.sin(now * 0.006 + ox * 0.02);
              const _mFade = Math.min(1, mirrorTimer / 0.5);
              ctx.save();
              ctx.globalAlpha = (0.42 + 0.2 * _ma) * _mFade;
              drawNokGlowSprite(ctx, "mirrorViolet32", player.x + ox, player.y + bob - 26, 34 + 3 * _ma);
              ctx.globalAlpha = 0.55 * _mFade;
              ctx.strokeStyle = "rgba(232,121,249,0.8)";
              ctx.lineWidth = 1.4;
              ctx.beginPath(); ctx.ellipse(player.x + ox, player.y + bob - 2, 20, 7, 0, 0, Math.PI * 2); ctx.stroke();
              ctx.restore();
              ctx.save();
              ctx.globalAlpha = 0.62 + Math.sin(now * 0.015 + ox) * 0.12;
              ctx.translate(player.x + ox, player.y + bob);
              ctx.scale(player.facing, 1);
              ctx.drawImage(im, -dw / 2, -dh + 6, dw, dh);
              ctx.restore();
            }
          }
          const _kidsSpriteMul = isKidsModeActive() ? 2 : 1; // v412: 🐾 자녀 모드 — 플레이어 캐릭터 2배 크기
          ctx.translate(player.x, player.y + bob - (isKidsModeActive() ? 6 : 0)); // v412: 2배 확대 시에도 발이 지면(player.y)에 붙도록 6px 보정
          let _titanScale = _kidsSpriteMul;
          if (titanTimer > 0) {
            const _tEl = TITAN_DUR - titanTimer;
            const _punch = _tEl < 0.12 ? (0.45 + 0.65 * (_tEl / 0.12)) : 1.0;
            const _ease = Math.max(0, titanTimer / TITAN_DUR) * _punch;
            _titanScale = _kidsSpriteMul * (1 + 2.6 * _ease);
            ctx.save();
            ctx.globalAlpha = 0.72 * _ease;
            // v640: ⚡ 캐시 스프라이트(원형)를 타원(86×42)으로 스케일 드로잉 · 점선 → 실선
            ctx.save();
            ctx.translate(0, 2);
            ctx.scale(1, 42 / 86);
            drawNokGlowSprite(ctx, isPaladinChar() ? "titanGold86" : "titanTeal86", 0, 0, 86 * _ease);
            ctx.restore();
            ctx.strokeStyle = isPaladinChar() ? "#fde047" : "#5eead4";
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(0, 4, 68 * _ease, 32 * _ease, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
          if (mode === "dying") {
            const _dProg = Math.min(1, (2.0 - Math.max(0, dyingTimer)) / 0.55);
            ctx.translate(0, 12 * _dProg);
            ctx.rotate(_dProg * Math.PI * 0.48 * (player.facing || 1));
            ctx.globalAlpha = 0.88;
          }
          ctx.scale(player.facing * _titanScale, _titanScale);
          // v585: 🪶 녹 부채춤 — cast 애니메이션 동안 아주 미세한 스윙 기울기 + 살짝 반동 (피벗 = 발밑 · 과하지 않게)
          // v633: 스킨(청옥 한복 · 에메랄드 수영복) 3포즈도 같은 nokPoseIdx 를 쓰므로 이 스윙이 그대로 적용됨 (기본 녹과 동일한 찰랑거림)
          if (isNokChar() && casting) {
            const _sw = Math.sin((1 - Math.max(0, Math.min(1, player.castAnim / 0.22))) * Math.PI);
            ctx.rotate(_sw * (nokPoseIdx === 2 ? -0.05 : 0.06));
            ctx.translate(0, -_sw * 1.2);
          } else if ((_basePoseCast || _skinPoseCast) && casting) {
            // v632: ⚔️ 기본 캐릭터 4인 — 기본 스킨 3포즈 시전 동안만 같은 미세 스윙 (포즈별 기울기만 다르게 · 피벗 = 발밑)
            // v634: 🛡️ 꿀밍 스킨 8종(_skinPoseCast)도 같은 charPoseIdx 기반 미세 스윙 (스킨 3포즈 시전 중에만)
            const _sw = Math.sin((1 - Math.max(0, Math.min(1, player.castAnim / 0.22))) * Math.PI);
            ctx.rotate(_sw * ([0.05, -0.045, 0.06][charPoseIdx] || 0));
            ctx.translate(0, -_sw * 1.2);
          }
          // Archangel Wings (2x larger, multi-feathered radiant wings!)
          // v474: 🛡️ 꿀밍(성기사)은 angel_wing이 '성광의 반발' → 등 뒤 천사 날개를 그리지 않음
          if (gLv("angel_wing") > 0 && !(isPaladinChar() && !isKidsModeActive()) && !(isNokChar() && !isKidsModeActive())) {
            const flap = Math.sin(now * 0.01) * 9;
            ctx.save();
            ctx.globalAlpha = 0.94;
            drawNokGlowSprite(ctx, "wingViolet56", -2, -26, 56);
            for (const dir of [-1, 1]) {
              // Outer primary feathered sweep
              ctx.fillStyle = "#faf5ff";
              ctx.strokeStyle = "#a855f7";
              ctx.lineWidth = 2.0;
              ctx.beginPath();
              ctx.moveTo(dir * 2, -26);
              ctx.quadraticCurveTo(dir * 34, -68 + flap, dir * 60, -34 + flap * 0.8);
              ctx.quadraticCurveTo(dir * 52, -22 + flap * 0.5, dir * 40, -20 + flap * 0.4);
              ctx.quadraticCurveTo(dir * 46, -12 + flap * 0.3, dir * 28, -14 + flap * 0.2);
              ctx.quadraticCurveTo(dir * 16, -8, dir * 2, -14);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              // Inner lavender-gold feather layer
              ctx.fillStyle = "rgba(233, 213, 255, 0.92)";
              ctx.strokeStyle = "#fde68a";
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(dir * 3, -24);
              ctx.quadraticCurveTo(dir * 26, -50 + flap * 0.8, dir * 42, -26 + flap * 0.6);
              ctx.quadraticCurveTo(dir * 22, -14 + flap * 0.2, dir * 3, -15);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          }
          ctx.drawImage(im, -dw / 2, -dh + 6, dw, dh);
          if (hurtAlpha > 0) {
            const hurtIm = getBakedSprite(chKey, "brightness(1.8) sepia(1) hue-rotate(-50deg) saturate(4)", chKey + "_hurt");
            if (hurtIm) {
              ctx.globalAlpha = ctx.globalAlpha * hurtAlpha;
              ctx.drawImage(hurtIm, -dw / 2, -dh + 6, dw, dh);
            }
          }
          ctx.restore();
        }
        // Huge translucent golden hourglass right over the player when Time Slow is ON!
        if (window._slowOn && gLv("time_slow") > 0) {
          const hx = player.x, hy = player.y - 24;
          const hSway = Math.sin(now * 0.004) * 0.06;
          const hPulse = 0.5 + 0.5 * Math.sin(now * 0.007);
          const flow = (now * 0.0012) % 1;
          ctx.save();
          ctx.translate(hx, hy);
          ctx.rotate(hSway);
          ctx.globalAlpha = 0.42 + hPulse * 0.14;
          // v640: ⚡ 캐시 스프라이트 drawImage (매 프레임 createRadialGradient 제거)
          drawNokGlowSprite(ctx, "slowGold62", 0, 0, 62);
          // Glass bulbs
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 3.2;
          ctx.fillStyle = "rgba(254, 249, 195, 0.22)";
          ctx.beginPath();
          ctx.moveTo(-26, -38); ctx.lineTo(26, -38);
          ctx.quadraticCurveTo(24, -12, 4, 0);
          ctx.quadraticCurveTo(24, 12, 26, 38);
          ctx.lineTo(-26, 38);
          ctx.quadraticCurveTo(-24, 12, -4, 0);
          ctx.quadraticCurveTo(-24, -12, -26, -38);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Top & bottom gold caps
          ctx.fillStyle = "#facc15";
          ctx.fillRect(-31, -44, 62, 7);
          ctx.fillRect(-31, 37, 62, 7);
          // Draining top sand + filling bottom sand
          ctx.fillStyle = "rgba(253, 224, 71, 0.85)";
          const topH = 26 * (1 - flow * 0.65);
          ctx.beginPath();
          ctx.moveTo(-18 * (topH / 26), -topH - 4);
          ctx.lineTo(18 * (topH / 26), -topH - 4);
          ctx.lineTo(2, -3);
          ctx.lineTo(-2, -3);
          ctx.closePath();
          ctx.fill();
          const botH = 8 + flow * 20;
          ctx.beginPath();
          ctx.moveTo(-22, 35);
          ctx.lineTo(22, 35);
          ctx.lineTo(12 * (botH / 28), 35 - botH);
          ctx.lineTo(-12 * (botH / 28), 35 - botH);
          ctx.closePath();
          ctx.fill();
          // Falling sand stream
          ctx.strokeStyle = "rgba(254, 240, 138, 0.9)";
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(0, 34); ctx.stroke();
          ctx.restore();
        }
        // Overhead mini red HP bar + player's own nickname (black outline + deep sky blue!)
        {
          const bw = 62, bh = 7;
          const bx = player.x - bw / 2, by = player.y - (isKidsModeActive() ? 120 : 63); // v412: 자녀 모드는 2배 캐릭터 머리 위로
          const ratio = Math.max(0, Math.min(1, hp / Math.max(0.01, maxHp)));
          ctx.save();
          ctx.fillStyle = "rgba(0,0,0,0.78)";
          ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
          ctx.fillStyle = "#3f0d12";
          ctx.fillRect(bx, by, bw, bh);
          ctx.fillStyle = "#ef4444";
          ctx.fillRect(bx, by, bw * ratio, bh);
          ctx.fillStyle = "rgba(255,255,255,0.28)";
          ctx.fillRect(bx, by, bw * ratio, 2);
          const dispName = (typeof getPlayerName === "function" && getPlayerName()) ? getPlayerName() : ch.name;
          const _myTier = (typeof getMyRpTier === "function") ? getMyRpTier() : null;
          const _nFull = _myTier ? (_myTier.gm ? `${_myTier.name} ${dispName}` : `[${_myTier.name}] ${dispName}`) : dispName; // v491: 관리자 → 흰색 [GM] (이중 대괄호 방지)
          ctx.font = `900 11px "Noto Sans KR", sans-serif`;
          ctx.textAlign = "center";
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = "#000000";
          ctx.strokeText(_nFull, player.x, by - 6);
          ctx.fillStyle = _myTier ? _myTier.col : "#0ea5e9";
          ctx.fillText(_nFull, player.x, by - 6);
          ctx.restore();
        }
      } else {
        const m = it.m;
        if (isKidsModeActive() && !m.isGoblin) {
          // ===== v402: 🐾 자녀 모드 — 집고양이 20종(s_01~s_20) · 아기 맹수 4종(s_21~s_24) · 시조의 고양이(boss_ancestor_cat.png) =====
          const isKB = !!m.isKidsBoss;
          const kFinal = isKB && m.isFinal;
          const kSize = isKB ? Math.round(52 * (m.kidsScale || 2.6)) : 52;
          const kfacing = player.x < m.x ? -1 : 1; // 고양이 스프라이트는 오른쪽을 바라봄 → 플레이어를 향하도록 좌우 반전
          const kbob = Math.sin(now * 0.008 + m.bobOff) * (isKB ? (kFinal ? 5 : 3.5) : 2.2);
          if (isKB) {
            // 부드러운 무지개 오라 펄스 (보스) — v640: ⚡ 캐시 스프라이트 drawImage + 알파 펄스
            const ap = 0.5 + 0.5 * Math.sin(now * 0.004);
            const auraR = kSize * (kFinal ? 0.72 : 0.62);
            ctx.save();
            ctx.globalAlpha = kFinal ? (0.83 + 0.17 * ap) : (0.72 + 0.28 * ap);
            drawNokGlowSprite(ctx, kFinal ? "kidsRainbowAura64" : "kidsGoldAura64", m.x, m.y - kSize * 0.45, auraR);
            ctx.restore();
          }
          ctx.fillStyle = "rgba(31, 61, 28, 0.28)";
          ctx.beginPath(); ctx.ellipse(m.x, m.y + 4, kSize * (isKB ? 0.30 : 0.26), kSize * (isKB ? 0.10 : 0.07), 0, 0, Math.PI * 2); ctx.fill();
          let kIm = null;
          if (kFinal) kIm = imgs.bossAncestorCat;
          else if (isKB) kIm = _ensureCatImg(kidsCatSpriteUrl(m.catId || 21));
          else kIm = _ensureCatImg(kidsCatSpriteUrl(m.catId || 1));
          if (kIm && kIm.complete && kIm.naturalWidth > 0) {
            ctx.save();
            ctx.translate(m.x, m.y + kbob);
            const kpop = m.hitFlash > 0 ? 1.08 : 1;
            ctx.scale(kfacing * kpop, kpop);
            ctx.drawImage(kIm, -kSize / 2, -kSize + 6, kSize, kSize);
            ctx.restore();
          } else {
            ctx.fillStyle = "#f59e0b";
            ctx.beginPath(); ctx.arc(m.x, m.y - kSize * 0.3, kSize * 0.28, 0, Math.PI * 2); ctx.fill();
          }
          if (!isKB) drawKidsSatisfactionBar(m, kSize, kbob); // v405: 🍢 일반 고양이 머리 위 만족도 게이지 (0% → 100%)
          if (isKB) {
            // 보스 이름 배너 + HP 바 (밝고 화사한 파스텔 스타일)
            const bw = kFinal ? Math.min(200, Math.max(150, Math.round(kSize * 0.78))) : Math.max(84, Math.min(120, Math.round(kSize * 0.7)));
            const bh = kFinal ? 12 : 8;
            const bx = m.x - bw / 2;
            const by = m.y - kSize - (kFinal ? 12 : 8);
            const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
            ctx.save();
            ctx.fillStyle = "rgba(255, 251, 235, 0.94)";
            ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
            const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
            if (kFinal) { grad.addColorStop(0, "#fb7185"); grad.addColorStop(0.5, "#fbbf24"); grad.addColorStop(1, "#34d399"); }
            else { grad.addColorStop(0, "#f472b6"); grad.addColorStop(1, "#fb923c"); }
            ctx.fillStyle = grad;
            ctx.fillRect(bx, by, bw * ratio, bh);
            ctx.strokeStyle = kFinal ? "#db2777" : "rgba(190, 24, 93, 0.7)";
            ctx.lineWidth = kFinal ? 1.6 : 1.1;
            ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);
            ctx.font = kFinal ? '900 12px "Noto Sans KR", sans-serif' : '900 10px "Noto Sans KR", sans-serif';
            ctx.textAlign = "center";
            ctx.lineWidth = 3.2; ctx.strokeStyle = "#ffffff";
            const kName = bossNameDisp(m.name || "고양이");
            ctx.strokeText(kName, m.x, by - 5);
            ctx.fillStyle = kFinal ? "#be185d" : "#7c2d12";
            ctx.fillText(kName, m.x, by - 5);
            ctx.restore();
          }
          continue;
        }
        const bossSpriteKey = (m.isBoss && !m.hardBoss) ? `boss${Math.min(6, Math.max(0, m.stageTheme ?? 0))}` : null;
        const im = (bossSpriteKey && imgs[bossSpriteKey] && imgs[bossSpriteKey].complete && imgs[bossSpriteKey].naturalWidth > 0)
          ? imgs[bossSpriteKey] : imgs[m.kind];
        const dw = m.hardBoss ? (m.isFinal ? 158 : 108) : (m.isFinal ? 136 : (m.isBoss ? 98 : (m.isGoblin ? 48 : 42)));
        const dh = m.hardBoss ? (m.isFinal ? 172 : 114) : (m.isFinal ? 142 : (m.isBoss ? 104 : (m.isGoblin ? 50 : 48)));
        const face = m.isGoblin ? (player.x > m.x ? 1 : -1) : (player.x < m.x ? 1 : -1); // goblin flees!
        const bob = Math.sin(now * 0.008 + m.bobOff) * (m.isBoss ? 3.5 : (m.isGoblin ? 3.8 : 2));
        if (m.isGoblin) {
          // Sparkling golden halo underneath!
          ctx.save();
          ctx.fillStyle = `rgba(253, 224, 71, ${0.26 + Math.sin(now * 0.015) * 0.1})`;
          ctx.beginPath(); ctx.ellipse(m.x, m.y - 12, 26, 26, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = "rgba(0,0,0,0.38)";
        ctx.beginPath(); ctx.ellipse(m.x, m.y + 4, m.isBoss ? 28 : 15, m.isBoss ? 10 : 5, 0, 0, Math.PI * 2); ctx.fill();
        if (im && im.complete && im.naturalWidth > 0) {
          ctx.save();
          const sp = m.species;
          let drawIm = im;
          if (m.hitFlash > 0) {
            const fk = bossSpriteKey || m.kind;
            drawIm = getBakedSprite(fk, "brightness(3)", `${fk}_flash`) || im;
          } else if (m.isLaser) {
            drawIm = getBakedSprite(m.kind, "hue-rotate(-30deg) saturate(3.2) brightness(1.25)", `${m.kind}_laser`) || im;
          } else if (m.isMage) {
            drawIm = getBakedSprite(m.kind, "hue-rotate(240deg) saturate(2.6) brightness(1.15)", `${m.kind}_mage`) || im;
          } else if (m.isCharger) {
            drawIm = getBakedSprite(m.kind, "hue-rotate(-18deg) saturate(2.4) brightness(1.18)", `${m.kind}_charger`) || im;
          } else if (m.isShield) {
            drawIm = getBakedSprite(m.kind, "hue-rotate(175deg) saturate(1.9) brightness(1.16)", `${m.kind}_shield`) || im;
          } else if (sp === "ghost") {
            ctx.globalAlpha = 0.86;
          } else if (m.isBoss && bossSpriteKey) {
            drawIm = im; // Native crisp dark-fantasy custom boss art!
          }
          if (m.isLaser) {
            drawNokGlowSprite(ctx, "mobLaser34", m.x, m.y - 20, 34);
          } else if (m.isMage) {
            drawNokGlowSprite(ctx, "mobMage30", m.x, m.y - 20, 30);
          } else if (m.isBoss) {
            // v640: ⚡ 보스 오라 — 테마별 캐시 스프라이트 drawImage (매 프레임 createRadialGradient 제거)
            const _bk = m.hardBoss ? "bossHard" : m.stageTheme === 0 ? "bossSky"
              : m.stageTheme === 2 ? "bossOrange"
              : m.stageTheme === 3 ? "bossGreen"
              : m.stageTheme === 4 ? "bossIce"
              : m.stageTheme === 5 ? "bossMint"
              : m.stageTheme === 6 ? "bossRed"
              : "bossRose";
            const auraR = m.isFinal ? 78 : 54;
            drawNokGlowSprite(ctx, _bk, m.x, m.y - (m.isFinal ? 52 : 34), auraR);
          }
          if ((m.isCharger || m.isFinal || m.hardBoss) && m.chargeState === "tele") {
            ctx.save();
            ctx.strokeStyle = "rgba(248, 113, 113, 0.7)";
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y - 12);
            ctx.lineTo(m.x + m.chargeDx * 350, m.y - 12 + m.chargeDy * 350);
            ctx.stroke();
            ctx.restore();
          }
          ctx.translate(m.x, m.y + bob);
          ctx.scale(face, 1);
          ctx.drawImage(drawIm, -dw / 2, -dh + 6, dw, dh);
          ctx.restore();
          if (m.isBoss && m.maxHp > 1) {
            // Sleek number-free HP bar above ALL bosses (mid-bosses & final 데빌로드)!
            const bw = m.isFinal ? 186 : 96;
            const bh = m.isFinal ? 12 : 8;
            const bx = m.x - bw / 2;
            const by = m.y - dh - (m.isFinal ? 14 : 10);
            const ratio = Math.max(0, Math.min(1, m.hp / m.maxHp));
            ctx.save();
            ctx.fillStyle = "rgba(9,6,14,0.92)";
            ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
            const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
            if (m.isFinal) {
              grad.addColorStop(0, "#7f1d1d"); grad.addColorStop(0.5, "#dc2626"); grad.addColorStop(1, "#f97316");
            } else {
              grad.addColorStop(0, "#991b1b"); grad.addColorStop(1, "#ef4444");
            }
            ctx.fillStyle = grad;
            ctx.fillRect(bx, by, bw * ratio, bh);
            ctx.strokeStyle = m.isFinal ? "#fde047" : "rgba(254,202,202,0.85)";
            ctx.lineWidth = m.isFinal ? 1.6 : 1.1;
            ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4);
            ctx.font = m.isFinal ? '900 10.5px "Noto Sans KR", sans-serif' : '900 9px "Noto Sans KR", sans-serif';
            ctx.textAlign = "center";
            ctx.fillStyle = m.isFinal ? "#fef08a" : "#f8fafc";
            // v628: ⚡ 보스 HP바 이름 텍스트 shadowBlur 4 제거 (매 프레임 소프트웨어 블러 → 0 · 흰 글자 대비로 충분)
            ctx.fillText(m.name || "보스", m.x, by - 5);
            ctx.restore();
          } else if (m.isShield && m.maxHp > 1) {
            const bw = 34, bh = 4.5, bx = m.x - bw / 2, by = m.y - dh - 2;
            ctx.fillStyle = "rgba(15,23,42,0.85)";
            ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
            ctx.fillStyle = "#38bdf8";
            ctx.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), bh);
            ctx.strokeStyle = "#e0f2fe";
            ctx.lineWidth = 0.8;
            ctx.strokeRect(bx - 1, by - 1, bw + 2, bh + 2);
          } else if (isHardModeActive() && m.maxHp > 1) {
            // v474: 🔥 하드 일반 몹 랜덤 HP — 머리 위 작고 깔끔한 빨간 체력바 (maxHp >= 2인 몹은 항상 살짝 표시)
            const bw = Math.max(16, Math.min(34, 12 + m.maxHp * 5)), bh = 3.5, bx = m.x - bw / 2, by = m.y - dh - 1;
            ctx.fillStyle = "rgba(15,23,42,0.82)";
            ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
            ctx.fillStyle = "#ef4444";
            ctx.fillRect(bx, by, bw * Math.max(0, m.hp / m.maxHp), bh);
            ctx.strokeStyle = "rgba(254,202,202,0.9)";
            ctx.lineWidth = 0.7;
            ctx.strokeRect(bx - 1, by - 1, bw + 2, bh + 2);
          }
        }
        // v583: 🪶 녹 — 몹 머리 위 박힌 깃털 마커 (1~4스택 시안-화이트 · 4스택 떨림+반짝임 예고)
        if (!m.isBoss && (m.featherStacks || 0) > 0) drawNokStackMarkers(ctx, m, now);
        // v586: 🪶 날개 올가미 — 속박된 적 발목의 금빛·시안 족쇄 링
        if ((m.snareT || 0) > 0) drawNokSnareShackle(ctx, m, now);
      }
    }

    // Draw ✝️ 홍해의 십자가 (rose-pink & molten-gold gothic parting beams!)
    if (redSeaCross) {
      const rsc = redSeaCross;
      const _rsA = (al) => rsc.pal ? `rgba(253,224,71,${al})` : `rgba(244,114,182,${al})`; // v472: 꿀밍 홀리 크로스 = 순백·황금
      const fadeIn = Math.min(1, rsc.t / 0.16);
      const fadeOut = Math.min(1, (rsc.dur - rsc.t) / 0.38);
      const alpha = Math.max(0, Math.min(fadeIn, fadeOut)) * 0.45;
      const pulse = 1 + Math.sin(rsc.t * 16) * 0.06;
      const hw = (rsc.curHw || rsc.hw) * pulse;
      const reach = 560;
      ctx.save();
      ctx.globalAlpha = alpha;
      const gH = ctx.createLinearGradient(0, rsc.y - hw, 0, rsc.y + hw);
      gH.addColorStop(0, _rsA(0));
      gH.addColorStop(0.2, _rsA(0.38));
      gH.addColorStop(0.5, (rsc.pal ? "rgba(255,251,235,0.82)" : "rgba(255,241,242,0.82)"));
      gH.addColorStop(0.8, _rsA(0.38));
      gH.addColorStop(1, _rsA(0));
      ctx.fillStyle = gH;
      ctx.fillRect(rsc.x - reach, rsc.y - hw, reach * 2, hw * 2);

      const gV = ctx.createLinearGradient(rsc.x - hw, 0, rsc.x + hw, 0);
      gV.addColorStop(0, _rsA(0));
      gV.addColorStop(0.2, _rsA(0.38));
      gV.addColorStop(0.5, (rsc.pal ? "rgba(255,251,235,0.82)" : "rgba(255,241,242,0.82)"));
      gV.addColorStop(0.8, _rsA(0.38));
      gV.addColorStop(1, _rsA(0));
      ctx.fillStyle = gV;
      ctx.fillRect(rsc.x - hw, rsc.y - reach, hw * 2, reach * 2);

      ctx.strokeStyle = "rgba(253,224,71,0.82)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(rsc.x - reach, rsc.y - hw + 2); ctx.lineTo(rsc.x + reach, rsc.y - hw + 2);
      ctx.moveTo(rsc.x - reach, rsc.y + hw - 2); ctx.lineTo(rsc.x + reach, rsc.y + hw - 2);
      ctx.moveTo(rsc.x - hw + 2, rsc.y - reach); ctx.lineTo(rsc.x - hw + 2, rsc.y + reach);
      ctx.moveTo(rsc.x + hw - 2, rsc.y - reach); ctx.lineTo(rsc.x + hw - 2, rsc.y + reach);
      ctx.stroke();

      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(rsc.x - reach, rsc.y - 4, reach * 2, 8);
      ctx.fillRect(rsc.x - 4, rsc.y - reach, 8, reach * 2);

      // Ornate central gothic cathedral cross emblem drawing in!
      const drawP = Math.min(1, rsc.t / 0.55);
      const drawE = 1 - Math.pow(1 - drawP, 3);
      ctx.translate(rsc.x, rsc.y);
      // Rotating outer halo medallion
      ctx.save();
      ctx.rotate(rsc.t * 1.1);
      ctx.strokeStyle = "rgba(253,224,71,0.85)";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(28, hw * 0.62), 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = rsc.pal ? "rgba(254,249,195,0.75)" : "rgba(249,168,212,0.75)";
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-Math.max(20, hw * 0.44), -Math.max(20, hw * 0.44), Math.max(40, hw * 0.88), Math.max(40, hw * 0.88));
      ctx.restore();
      // Crisp drawn gothic cross (vertical + horizontal arms with pointed tips)
      const armV = 66 * drawE, armH = 48 * drawE, cw = 8.5;
      ctx.fillStyle = "rgba(255,250,240,0.96)";
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -armV - 14 * drawE);
      ctx.lineTo(cw, -armV); ctx.lineTo(cw, -cw);
      ctx.lineTo(armH, -cw); ctx.lineTo(armH + 12 * drawE, 0); ctx.lineTo(armH, cw);
      ctx.lineTo(cw, cw); ctx.lineTo(cw, armV + 18 * drawE);
      ctx.lineTo(0, armV + 34 * drawE);
      ctx.lineTo(-cw, armV + 18 * drawE); ctx.lineTo(-cw, cw);
      ctx.lineTo(-armH, cw); ctx.lineTo(-armH - 12 * drawE, 0); ctx.lineTo(-armH, -cw);
      ctx.lineTo(-cw, -cw); ctx.lineTo(-cw, -armV);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Radiant rose core gem
      ctx.fillStyle = rsc.pal ? "#fde047" : "#f472b6";
      ctx.beginPath(); ctx.arc(0, 0, 7.5 * drawE, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(0, 0, 3.5 * drawE, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Draw 안식의 블랙홀 (swirling void vortex!) — v472: 꿀밍(bh.pal)은 세이크리드 볼텍스(황금·백색 성광 마법진) · v586: 🪶 녹(bh.nok)은 깃털 가시 장판
    for (const bh of blackHoles) {
      if (bh.nok) {
        // v586: 🪶 깃털 가시 — 바닥 시안-골드 장판 링 + 솟아오른 깃털 가시 고리
        // v631: 시야 개선 — 반투명(0.35)·장판 은은하게·깔끔한 링 1겹+내곽 1겹·가시 최대 12개 컴팩트·가시별 글로우 제거·시각 반지름 0.65 (물리 판정 bh.r 무변경)
        const nfade = Math.min(1, bh.life / 0.45, (bh.maxLife - bh.life + 0.08) / 0.28);
        const Rz = bh.r * 0.65;
        ctx.save();
        ctx.translate(bh.x, bh.y);
        ctx.globalAlpha = nfade * 0.35;
        // v640: ⚡ 바닥 시안-골드 장판 — 캐시 스프라이트 drawImage (매 프레임 createRadialGradient 0)
        drawNokGlowSprite(ctx, "bhNok64", 0, 0, Rz);
        // v640: 장판 링 — 점선 → 실선 얇은 골드 링 1겹 + 내곽 시안 링 1겹 (setLineDash 0)
        ctx.strokeStyle = "rgba(253, 224, 71, 0.62)";
        ctx.lineWidth = 1.5 + bh.scale * 0.1;
        ctx.beginPath(); ctx.arc(0, 0, Rz * 0.96, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(165, 243, 252, 0.30)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, Rz * 0.72, 0, Math.PI * 2); ctx.stroke();
        // 솟아오른 깃털 가시 고리 — 장판 테두리 둘레에 위로 뻗은 시안·골드 깃털 가시 (v631: 최대 12개 · 컴팩트한 길이 · 가시별 글로우 제거)
        const nSpikes = Math.max(6, Math.min(12, Math.round(6 + bh.scale * 0.8)));
        for (let k = 0; k < nSpikes; k++) {
          const a = (k / nSpikes) * Math.PI * 2 + bh.rot * 0.35;
          const px2 = Math.cos(a) * Rz * 0.9, py2 = Math.sin(a) * Rz * 0.9 * 0.78; // 살짝 눕힌 원근
          const wob = 0.5 + 0.5 * Math.sin(now * 0.006 + k * 1.7);
          const len = (Rz * 0.18 + 8 + bh.scale * 1.2) * (0.85 + 0.20 * wob);
          ctx.save();
          ctx.translate(px2, py2);
          ctx.rotate(-Math.PI / 2 + Math.sin(a) * 0.5 + (k % 2 ? 0.12 : -0.12));
          // v631: 가시별 drawNokGlowSprite 글로우 제거 (반투명 상태에서 뭉개짐 방지 + 성능 개선)
          drawNokFeatherShape(ctx, len, k % 2 ? "#fef3c7" : "#cffafe", k % 2 ? "#f59e0b" : "#22d3ee");
          ctx.restore();
        }
        ctx.restore();
        continue;
      }
      const fade = Math.min(1, bh.life / 0.45, (bh.maxLife - bh.life + 0.08) / 0.28);
      const vr = bh.r * 0.58; // Slimmer visual size for visibility; physics pull radius stays bh.r * 1.15!
      ctx.save();
      ctx.translate(bh.x, bh.y);
      ctx.globalAlpha = fade * 0.85;
      // v640: ⚡ Outer gravity field — 캐시 스프라이트 drawImage
      drawNokGlowSprite(ctx, bh.pal ? "bhPal64" : "bhVoid64", 0, 0, vr);
      // Swirling accretion arcs
      ctx.rotate(bh.rot);
      for (let a = 0; a < 3; a++) {
        if (bh.pal) ctx.strokeStyle = a % 2 === 0 ? "rgba(253, 224, 71, 0.85)" : "rgba(255, 255, 255, 0.78)";
        else ctx.strokeStyle = a % 2 === 0 ? "rgba(216, 180, 254, 0.72)" : "rgba(147, 51, 234, 0.62)";
        ctx.lineWidth = 1.6 + bh.scale * 0.22;
        ctx.beginPath();
        ctx.arc(0, 0, vr * (0.42 + a * 0.17), a * 2.1, a * 2.1 + 1.9);
        ctx.stroke();
      }
      if (bh.pal) {
        // v473: 🌟 세이크리드 볼텍스 — 외곽(8각 별·눈금)·내부(십자 룬) 이중 황금 마법진이 서로 반대 방향으로 부드럽게 회전 (은은한 광채 · 시야 방해 X)
        // 외곽 링: 현재 +bh.rot 회전 위에 -2.2×bh.rot 추가 → 순 역회전 (반시계)
        ctx.save();
        ctx.rotate(-bh.rot * 2.2);
        ctx.strokeStyle = "rgba(254, 249, 195, 0.6)";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(0, 0, vr * 0.84, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, vr * 0.72, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(253, 224, 71, 0.5)";
        ctx.lineWidth = 1.05;
        for (let sq = 0; sq < 2; sq++) {
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a2 = sq * (Math.PI / 4) + (k / 4) * Math.PI * 2;
            const px2 = Math.cos(a2) * vr * 0.72, py2 = Math.sin(a2) * vr * 0.72;
            if (k === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
          }
          ctx.closePath(); ctx.stroke();
        }
        for (let k = 0; k < 8; k++) {
          const a2 = (k / 8) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(Math.cos(a2) * vr * 0.72, Math.sin(a2) * vr * 0.72); ctx.lineTo(Math.cos(a2) * vr * 0.86, Math.sin(a2) * vr * 0.86); ctx.stroke();
        }
        ctx.restore();
        // 내부 십자 룬 링: 현재 +bh.rot 회전 위에 +1.2×bh.rot 추가 → 순 정회전 (시계 · 외곽과 반대)
        ctx.save();
        ctx.rotate(bh.rot * 1.2);
        ctx.strokeStyle = "rgba(255, 251, 235, 0.68)";
        ctx.lineWidth = 1.05;
        ctx.beginPath(); ctx.arc(0, 0, vr * 0.46, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const a2 = (k / 4) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(Math.cos(a2) * vr * 0.3, Math.sin(a2) * vr * 0.3); ctx.lineTo(Math.cos(a2) * vr * 0.46, Math.sin(a2) * vr * 0.46); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(Math.cos(a2 + 0.4) * vr * 0.38, Math.sin(a2 + 0.4) * vr * 0.38); ctx.lineTo(Math.cos(a2 + 0.4) * vr * 0.46, Math.sin(a2 + 0.4) * vr * 0.46); ctx.stroke();
        }
        ctx.restore();
      }
      // Event horizon core (꿀밍: 백색 성광 코어)
      ctx.fillStyle = bh.pal ? "#fffbeb" : "#05010d";
      ctx.beginPath(); ctx.arc(0, 0, Math.max(8, vr * 0.26), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = bh.pal ? "rgba(253, 224, 71, 0.95)" : "rgba(233, 213, 255, 0.82)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }

    // v472: 🔥 하드 위험지대 — 용암 장판 / 지옥 메테오 경고·폭발·잔불
    for (const hz of hardHazards) {
      const pulse = 0.7 + 0.3 * Math.sin(now * 0.012);
      if (hz.type === "lava") {
        if (hz.t < hz.warnDur) {
          const pr = Math.min(1, hz.t / hz.warnDur);
          ctx.save();
          ctx.strokeStyle = `rgba(255,80,40,${(0.5 + 0.5 * pr).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = `rgba(255,60,20,${(0.12 + 0.16 * pr).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r * pr, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else {
          const left = Math.max(0, (hz.warnDur + hz.dur - hz.t) / hz.dur);
          const rr = hz.r * (0.9 + 0.1 * pulse);
          ctx.save();
          ctx.globalAlpha = pulse;
          drawNokGlowSprite(ctx, "hazardLava64", hz.x, hz.y, rr);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = `rgba(255,170,60,${(0.8 * pulse).toFixed(3)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(hz.x, hz.y, rr, 0, Math.PI * 2); ctx.stroke();
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2 + now * 0.001;
            const fx = hz.x + Math.cos(a) * rr * 0.45, fy = hz.y + Math.sin(a) * rr * 0.45;
            ctx.fillStyle = `rgba(255,${140 + (k % 2) * 60},40,${(0.55 + 0.3 * Math.sin(now * 0.02 + k)).toFixed(3)})`;
            ctx.beginPath(); ctx.ellipse(fx, fy - 8 - 4 * pulse, 7, 13 * pulse, 0, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      } else if (hz.type === "meteor") {
        if (!hz.exploded) {
          const pr = Math.min(1, hz.t / hz.warnDur);
          ctx.save();
          ctx.strokeStyle = `rgba(255,150,40,${(0.55 + 0.45 * Math.abs(Math.sin(pr * Math.PI * 6))).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = `rgba(255,120,20,${(0.10 + 0.2 * pr).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r * (0.3 + 0.7 * pr), 0, Math.PI * 2); ctx.fill();
          const my2 = hz.y - (1 - pr) * 220;
          const mg = ctx.createLinearGradient(hz.x + 40, my2 - 60, hz.x, my2);
          mg.addColorStop(0, "rgba(255,150,40,0)");
          mg.addColorStop(1, "rgba(255,240,150,0.95)");
          ctx.strokeStyle = mg; ctx.lineWidth = 7; ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(hz.x + 40, my2 - 60); ctx.lineTo(hz.x, my2); ctx.stroke();
          ctx.restore();
        } else {
          const bt = hz.t - hz.warnDur;
          if (bt < hz.boom) {
            const p = bt / hz.boom;
            ctx.save();
            ctx.globalAlpha = 1 - p;
            drawNokGlowSprite(ctx, "meteorBoom64", hz.x, hz.y, hz.r * (1.3 + p * 0.4));
            ctx.restore();
          } else {
            const et = Math.max(0, Math.min(1, (bt - hz.boom) / hz.ember));
            const er = hz.r * 0.85;
            ctx.save();
            ctx.fillStyle = `rgba(255,90,20,${(0.35 * (1 - et) * pulse).toFixed(3)})`;
            ctx.beginPath(); ctx.arc(hz.x, hz.y, er, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = `rgba(255,150,50,${(0.5 * (1 - et)).toFixed(3)})`;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(hz.x, hz.y, er * (0.4 + 0.6 * (1 - et)), 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    // Draw stage-themed ranged magic orbs
    for (const b of ebolts) {
      const bc = b.col || "#c084fc";
      // v640: ⚡ 색별 1회 베이크 스프라이트 drawImage (매 프레임 createRadialGradient 0)
      const _ek = "ebolt_" + bc;
      ensureGlowSpec(_ek, 16, 1, [[0, "#ffffff"], [0.45, bc], [1, "rgba(0,0,0,0)"]]);
      drawNokGlowSprite(ctx, _ek, b.x, b.y, 13);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(b.x, b.y, 4.2, 0, Math.PI * 2); ctx.fill();
    }

    // Draw wall-piercing straight laser telegraphs & beams (on top of walls!)
    for (const lz of lasers) {
      const ex = lz.x + Math.cos(lz.ang) * lz.len;
      const ey = lz.y + Math.sin(lz.ang) * lz.len;
      ctx.save();
      if (lz.phase === "tele") {
        const prog = 1 - Math.max(0, lz.t / lz.maxTele);
        const blink = 0.45 + 0.55 * Math.abs(Math.sin(prog * Math.PI * 8));
        ctx.strokeStyle = `rgba(255, 55, 85, ${(0.35 + prog * 0.55) * blink})`;
        ctx.lineWidth = 2 + prog * 4;
        ctx.beginPath(); ctx.moveTo(lz.x, lz.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.fillStyle = `rgba(255, 110, 130, ${0.5 + prog * 0.5})`;
        ctx.beginPath(); ctx.arc(lz.x, lz.y, 6 + prog * 6, 0, Math.PI * 2); ctx.fill();
      } else {
        const a = Math.max(0, lz.t / 0.36);
        ctx.lineCap = "round";
        ctx.strokeStyle = `rgba(239, 68, 68, ${a * 0.45})`;
        ctx.lineWidth = 68 * a + 16;
        ctx.beginPath(); ctx.moveTo(lz.x, lz.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = `rgba(255, 90, 110, ${a * 0.9})`;
        ctx.lineWidth = 36 * a + 8;
        ctx.beginPath(); ctx.moveTo(lz.x, lz.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
        ctx.lineWidth = 14 * a + 4;
        ctx.beginPath(); ctx.moveTo(lz.x, lz.y); ctx.lineTo(ex, ey); ctx.stroke();
      }
      ctx.restore();
    }

    // Golden Coil Lines directly on monster body ("휘리릭 → 잠깐 텀 → 팡!")
    for (const w of whips) {
      if (isKidsModeActive()) { drawKidsChuruWhip(w, now); continue; } // v404: 자녀 모드 전용 — 빙글빙글 츄르 투척 (일반·랭크 코일 VFX는 아래 그대로)
      if (w.pal) {
        // v518: 🛡️ 꿀밍 — 홀리 스피어(레벨별 Lv.1~8 날렵한 성광 성창 낙하) · 디바인 저지먼트(백금 빛기둥 심판)
        const cx0 = w.tx, cy0 = w.ty;
        const st = PAL_LV_STAGE(PAL_LV_OF(w)); // 1: Lv.1~2 · 2: Lv.3~5 · 3: Lv.6~8
        const jd = !!w.judgment;
        const sz = jd ? 1.65 : 1; // 저지먼트는 광역기 — 성광 품질 유지한 채 스케일 확대
        const prog = Math.max(0, Math.min(1, w.t / Math.max(0.01, w.holdEnd)));
        const fadeP = Math.max(0, 1 - Math.max(0, w.t - w.holdEnd) / Math.max(0.01, w.dur - w.holdEnd));
        const land = Math.max(0, Math.min(1, (w.t - w.holdEnd) / Math.max(0.01, w.dur - w.holdEnd)));
        const landed = prog >= 1 && w.hit;
        ctx.save();
        // 낙하 성창 궤적: 위쪽 꼬리는 0px로 뾰족하게 사라지고 ↓ 아래 창촉은 날카로운 다이아몬드(마름모)
        const topY = cy0 - (jd ? 320 : 230);
        const tipY = jd ? cy0 : topY + (cy0 - topY) * prog;
        const wide = (jd ? 16 : 9) * (st === 1 ? 1 : st === 2 ? 1.15 : 1.32);
        const fallA = fadeP * (jd ? (0.55 + 0.45 * (1 - land)) : 1);
        if (fadeP > 0) {
          const span = Math.max(1, tipY - topY);
          const gr = ctx.createLinearGradient(cx0, topY, cx0, Math.max(topY + 1, tipY));
          gr.addColorStop(0, "rgba(253,224,71,0)");
          gr.addColorStop(0.45, st === 1 ? "rgba(253,224,71,0.75)" : "rgba(254,240,138,0.85)");
          gr.addColorStop(1, "rgba(255,254,245,0.98)");
          // 1) 외곽 앰버 골드 헤일로 (넓고 부드러운 성광)
          drawSpearPoly(ctx, cx0, topY, cx0, tipY, wide * (st === 1 ? 2.1 : st === 2 ? 2.5 : 3.0) * sz, wide * (st === 1 ? 4.4 : st === 2 ? 5.4 : 6.6) * sz, span * 0.52, "rgba(245,158,11,0.42)", 0.55 * fallA);
          // 2) 골드→레몬 창대 + 날카로운 마름모 촉
          drawSpearPoly(ctx, cx0, topY, cx0, tipY, wide * 1.15 * sz, wide * (st === 1 ? 2.5 : st === 2 ? 3.1 : 3.9) * sz, span * (st === 1 ? 0.4 : 0.46), gr, 0.92 * fallA);
          // 3) 백금 화이트 코어 (쨍한 심)
          drawSpearPoly(ctx, cx0, topY + span * 0.3, cx0, tipY, wide * 0.5 * sz, wide * (st === 1 ? 1.15 : st === 2 ? 1.45 : 1.8) * sz, span * 0.34, "rgba(255,255,255,0.98)", 1 * fallA);
          // 2단계 이상: 양엘을 뒤따르는 보조 성광날 (이중/삼중 날렵함)
          if (st >= 2) {
            const sideOff = wide * 0.95 * sz, tl0 = topY + span * 0.14;
            const tl1 = Math.max(tl0 + 1, tipY - span * (st === 3 ? 0.3 : 0.2));
            drawSpearPoly(ctx, cx0 + sideOff, tl0, cx0 + sideOff, tl1, wide * 0.42 * sz, wide * 1.1 * sz, span * 0.3, "rgba(254,240,138,0.8)", 0.6 * fallA);
            drawSpearPoly(ctx, cx0 - sideOff, tl0, cx0 - sideOff, tl1, wide * 0.42 * sz, wide * 1.1 * sz, span * 0.3, "rgba(254,240,138,0.8)", 0.6 * fallA);
          }
          if (st === 3) {
            // 3단계: 창 주변 수직 백금 광휘(낙하 궤적 자체가 빛기둥) + 예리한 별빛 파편 흔적
            drawLightPillar(ctx, cx0, tipY, span, wide * 2.6 * sz, 0.34 * fallA, 0.18);
            for (let i = 0; i < 6; i++) {
              const yy = tipY - span * (0.12 + i * 0.13);
              const off = wide * (1.35 + (i % 3) * 0.75) * ((i % 2 === 0) ? 1 : -1) * sz;
              drawSpearPoly(ctx, cx0 + off, yy - 9, cx0 + off * 1.15, yy + 11, 1.3, 3.4, 10, "rgba(254,240,138,0.85)", 0.55 * fallA);
            }
          }
          // 창끝 십자 섬광(착지 직전까지 성창 촉을 선명하게)
          const tipFl = (st === 1 ? 10 : st === 2 ? 15 : 21) * sz;
          drawCrossFlare(ctx, cx0, tipY, -Math.PI / 2, tipFl * 1.25, tipFl * 0.8, tipFl * 0.2, "rgba(253,224,71,0.95)", 0.9 * fallA);
          drawCrossFlare(ctx, cx0, tipY, -Math.PI / 2, tipFl * 0.7, tipFl * 0.42, tipFl * 0.12, "rgba(255,255,255,0.98)", 1 * fallA);
        }
        // 착탄 성광 폭발 — 레벨 3단계별 진화
        if (landed) {
          const eOut = 1 - Math.pow(1 - land, 2); // 빠르게 퍼지고 천천히 멎는 확장
          const out = Math.max(0, 1 - land);       // 페이드아웃
          const ring = (rad, lw, col, al) => {
            if (!(rad > 0) || !(al > 0)) return;
            ctx.globalAlpha = Math.max(0, Math.min(1, al)); ctx.strokeStyle = col; ctx.lineWidth = lw;
            ctx.beginPath(); ctx.arc(cx0, cy0, rad, 0, Math.PI * 2); ctx.stroke();
          };
          if (st === 1) {
            // Lv.1~2: 단일 착탄 링 + 작은 십자 섬광
            ring((14 + 26 * eOut) * sz, 2.4, "rgba(253,224,71,0.9)", out);
            ring((8 + 14 * eOut) * sz, 1.4, "rgba(255,254,245,0.9)", out * 0.9);
            drawCrossFlare(ctx, cx0, cy0, -Math.PI / 2, (10 + 8 * eOut) * sz, (7 + 5 * eOut) * sz, (2.1 + 1.2 * eOut) * sz, "rgba(253,224,71,0.95)", out);
            drawCrossFlare(ctx, cx0, cy0, -Math.PI / 2, (6 + 5 * eOut) * sz, (4 + 3 * eOut) * sz, 1.2 * sz, "rgba(255,255,255,0.98)", out);
          } else if (st === 2) {
            // Lv.3~5: 이중 성광 링 + 회전하지 않는 예리한 십자 성문 + 빛 파편 6개
            ring((16 + 40 * eOut) * sz, 3.0, "rgba(245,158,11,0.85)", out);
            ring((10 + 26 * eOut) * sz, 1.8, "rgba(253,224,71,0.95)", out);
            ring((6 + 12 * eOut) * sz, 1.2, "rgba(255,254,245,0.95)", out);
            drawCrossFlare(ctx, cx0, cy0, -Math.PI / 2, (30 + 22 * eOut) * sz, (19 + 12 * eOut) * sz, (3.4 + 1.4 * eOut) * sz, "rgba(253,224,71,0.92)", out);
            drawCrossFlare(ctx, cx0, cy0, -Math.PI / 2, (17 + 13 * eOut) * sz, (10 + 7 * eOut) * sz, (1.8 + 0.8 * eOut) * sz, "rgba(255,255,255,0.98)", out);
            drawPalShards(ctx, cx0, cy0, 6, (9 + 20 * eOut) * sz, 22 * sz, 2.0, 5.2, out * 0.95, Math.PI / 6);
          } else {
            // Lv.6~8: 삼중 확장 링 + 대형 십자 성문(루나 크로스) + 수직 백금 빛기둥 폭발 + 방사형 빛줄기/별빛 파편 12개
            ring((20 + 56 * eOut) * sz, 3.6, "rgba(245,158,11,0.85)", out);
            ring((13 + 38 * eOut) * sz, 2.4, "rgba(253,224,71,0.95)", out);
            ring((8 + 22 * eOut) * sz, 1.5, "rgba(254,240,138,0.95)", out);
            ring((4 + 10 * eOut) * sz, 1.2, "rgba(255,255,255,0.98)", out);
            drawCrossFlare(ctx, cx0, cy0, -Math.PI / 2, (46 + 34 * eOut) * sz, (30 + 20 * eOut) * sz, (5.0 + 2.0 * eOut) * sz, "rgba(253,224,71,0.92)", out);
            drawCrossFlare(ctx, cx0, cy0, -Math.PI / 2, (27 + 20 * eOut) * sz, (16 + 12 * eOut) * sz, (2.8 + 1.2 * eOut) * sz, "rgba(254,240,138,0.98)", out);
            drawCrossFlare(ctx, cx0, cy0, -Math.PI / 2, (15 + 11 * eOut) * sz, (9 + 7 * eOut) * sz, (1.5 + 0.7 * eOut) * sz, "rgba(255,255,255,1)", out);
            drawCrossFlare(ctx, cx0, cy0, -Math.PI / 4, (14 + 10 * eOut) * sz, (8 + 6 * eOut) * sz, 1.2 * sz, "rgba(254,240,138,0.9)", out * 0.85);
            drawLightPillar(ctx, cx0, cy0, (120 + 60 * eOut) * (jd ? 1.5 : 1), (20 + 6 * eOut) * sz, out * 0.95, 0.2);
            drawLightPillar(ctx, cx0, cy0, (170 + 70 * eOut) * (jd ? 1.5 : 1), (9 + 3 * eOut) * sz, out * 0.9, 0.1);
            drawPalShards(ctx, cx0, cy0, 12, (14 + 30 * eOut) * sz, 30 * sz, 2.4, 6.4, out * 0.95, Math.PI / 12);
            drawPalShards(ctx, cx0, cy0, 12, (8 + 18 * eOut) * sz, 16 * sz, 1.4, 3.4, out * 0.9, Math.PI / 12 + Math.PI / 12, "#fffef5");
          }
          // 강한 백금 코어 섬광 (착탄 직후)
          if (out > 0.02) {
            const cr = (st === 1 ? 16 : st === 2 ? 24 : 34) * sz;
            ctx.globalAlpha = Math.min(1, out * 1.2);
            drawNokGlowSprite(ctx, "spearCore64", cx0, cy0, cr);
          }
        }
        ctx.restore();
        continue; // v473/518: 🛡️ 꿀밍 홀리 스피어 Lv.1~8 전 단계 — 아래 마법사 턴 언데드 코일(등급색)·원형 링 분기로 흘러가지 않게 차단
      }
      const tier = curTuTier();
      const sc = tier.scale;
      const tm = mobs.find(m => m.id === w.targetId);
      const isBossT = tm && tm.isBoss;
      const rad = (isBossT ? 30 : 18) * sc;
      const hSpan = (isBossT ? 58 : 38) * sc;
      const cx = w.tx;
      const cy = w.ty;
      const inWrap = w.t < w.wrapDur;
      const inHold = w.t >= w.wrapDur && w.t < w.holdEnd;
      // Soft faint targeting tether from wizard to primary Turn Undead target
      if (!w.isChain && !w.isKing) {
        const sx = player.x + (player.facing || 1) * 12;
        const sy = player.y - 24;
        const mx = (sx + cx) * 0.5;
        const my = (sy + cy) * 0.5 - Math.min(26, Math.hypot(cx - sx, cy - sy) * 0.14);
        const fade = Math.max(0, 1 - (w.t / Math.max(0.01, w.dur)));
        ctx.save();
        ctx.lineCap = "round";
        ctx.strokeStyle = tier.color;
        ctx.globalAlpha = 0.28 * fade;
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, cx, cy); ctx.stroke();
        ctx.strokeStyle = "#fffbe6";
        ctx.globalAlpha = 0.26 * fade;
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, cx, cy); ctx.stroke();
        ctx.restore();
      }
      const wrapP = Math.min(1, w.t / w.wrapDur);
      const fade = inWrap || inHold ? 1 : Math.max(0, 1 - (w.t - w.holdEnd) / (w.dur - w.holdEnd));

      ctx.save();
      ctx.globalAlpha = fade;
      // Tremble slightly during suspense beat ("잠깐의 텀")
      const jitter = inHold ? Math.sin(w.t * 95) * 1.6 : 0;
      ctx.lineWidth = (inHold ? 3.5 : 3) * (0.85 + sc * 0.25);
      ctx.lineCap = "square";
      ctx.strokeStyle = !w.hit && w.t >= w.holdEnd
        ? "#f87171"
        : w.pal
          ? (inHold ? "#fef9c3" : "#fde047")
          : inHold
            ? tier.glow
            : tier.color;

      // Draw crisp helical coil wrapping tightly from bottom to top of the mob!
      const totalPts = 22;
      const drawPts = Math.max(2, Math.floor(totalPts * wrapP));
      ctx.beginPath();
      for (let i = 0; i <= drawPts; i++) {
        const u = i / totalPts; // 0 (feet) -> 1 (head)
        const ang = u * Math.PI * 4.2 + w.seed + (inHold ? (w.t - w.wrapDur) * 6 : 0);
        const rx = rad * (1.0 - 0.14 * Math.abs(u - 0.5));
        const px = cx + jitter + Math.cos(ang) * rx;
        const py = cy + (hSpan * 0.45) - u * hSpan + Math.sin(ang) * 4.5 * sc;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Tier-colored outline glow during hold beat
      if (inHold) {
        ctx.strokeStyle = tier.color;
        ctx.lineWidth = 1.8 * (0.85 + sc * 0.2);
        ctx.beginPath();
        ctx.arc(cx, cy, rad + 3 * sc, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // v583: 🪶 녹 부채 깃털 투사체 — 빛나는 깃털 본체 + 시안-화이트·골드 잔상 꼬리
    // v586: plume(시조의 깃 = 초대형 황금·백색 깃털 + 황금 잔상 꼬리) · chain(흩날리는 미니 연쇄 깃털) · mini(작게)
    if (nokFeathers.length) {
      ctx.save();
      for (const f of nokFeathers) {
        if (f.trail.length > 1) {
          ctx.lineCap = "round";
          for (let i = 0; i < f.trail.length - 1; i++) {
            const p0 = f.trail[i], p1 = f.trail[i + 1];
            const ta = (i + 1) / f.trail.length;
            if (f.plume) {
              ctx.strokeStyle = i % 2 === 0 ? `rgba(253,224,71,${(0.66 * ta).toFixed(3)})` : `rgba(255,251,235,${(0.86 * ta).toFixed(3)})`;
              ctx.lineWidth = 2.4 + 8.0 * ta;
            } else if (f.chain) {
              ctx.strokeStyle = i % 2 === 0 ? `rgba(253,230,138,${(0.5 * ta).toFixed(3)})` : `rgba(165,243,252,${(0.8 * ta).toFixed(3)})`;
              ctx.lineWidth = 1.0 + 2.6 * ta;
            } else {
              ctx.strokeStyle = i % 2 === 0 ? `rgba(253,230,138,${(0.5 * ta).toFixed(3)})` : `rgba(165,243,252,${(0.8 * ta).toFixed(3)})`;
              ctx.lineWidth = 1 + 3.4 * ta;
            }
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          }
        }
        ctx.save();
        ctx.translate(f.x, f.y);
        if (f.plume) {
          // 시조의 깃 — 초대형 황금·백색 깃발 본체 + 황금 글로우
          // v627: 매 프레임 createRadialGradient 제거 → 캐시된 글로우 스프라이트 drawImage (비주얼 동일)
          drawNokGlowSprite(ctx, "plume54", 0, 0);
          ctx.rotate(f.ang || 0);
          // v627: shadowBlur 14 제거 → 가벼운 반투명 2겹 알파 헤일로 (블러 0)
          drawNokPlumeHalo(ctx, 66);
          drawNokPlumeShape(ctx, 66);
          ctx.restore();
          continue;
        }
        // v627: 매 발 createRadialGradient 제거 → 캐시된 글로우 스프라이트 drawImage (시안 18 · 연쇄 14, 비주얼 동일)
        drawNokGlowSprite(ctx, f.chain ? "chain14" : "feather18", 0, 0);
        ctx.rotate(f.ang || 0);
        if (f.chain) drawNokFeatherShape(ctx, 14, "#cffafe", "#22d3ee");
        else drawNokFeatherShape(ctx, 15, "#f0fdff", "#67e8f9");
        ctx.restore();
      }
      ctx.restore();
    }

    // v586: 🪶 깃털 폭풍 — 화면 전체를 쏟아지는 시안 깃털 비
    if (nokStormFx.length) {
      ctx.save();
      for (const f of nokStormFx) {
        const fa = Math.min(1, f.t / 0.08 + 0.35) * Math.max(0, Math.min(1, (f.life - f.t) / 0.25));
        if (fa <= 0) continue;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.globalAlpha = Math.max(0, fa);
        // v627: shadowBlur 8 제거 → 캐시된 글로우 스프라이트 1회 drawImage + 선명한 깃털 (비주얼 동일)
        drawNokGlowSprite(ctx, f.gold ? "gold24" : "cyan24", 0, 0, (f.size || 24) * 0.5 + 9);
        drawNokFeatherShape(ctx, f.size, f.gold ? "#fef3c7" : "#cffafe", f.gold ? "#f59e0b" : "#22d3ee");
        ctx.restore();
      }
      ctx.restore();
    }

    // v586: 🪶 날개 올가미 — 녹 몸에서 퍼져나가는 깃털 실 (동심원 파동 + 방사형 실)
    if (nokSnareWave) {
      const w = nokSnareWave;
      const wFade = w.t >= w.dur ? Math.max(0, 1 - w.fade / NOK_SNARE_FADE) : 1;
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.globalAlpha = Math.max(0, wFade) * (w.t >= w.dur ? 0.6 : 1);
      // 동심원 파동 링 3겹
      ctx.strokeStyle = "rgba(253, 230, 138, 0.85)";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, w.r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(165, 243, 252, 0.7)";
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(4, w.r - 5), 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(253, 230, 138, 0.28)";
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(0, 0, w.r * 0.66, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, w.r * 0.33, 0, Math.PI * 2); ctx.stroke();
      // 방사형 깃털 실 28가닥
      for (let k = 0; k < 28; k++) {
        const a = (k / 28) * Math.PI * 2 + 0.05;
        ctx.strokeStyle = k % 2 === 0 ? "rgba(253, 230, 138, 0.5)" : "rgba(165, 243, 252, 0.46)";
        ctx.lineWidth = k % 4 === 0 ? 1.5 : 1.0;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * w.r * 0.42, Math.sin(a) * w.r * 0.42);
        ctx.lineTo(Math.cos(a) * w.r, Math.sin(a) * w.r);
        ctx.stroke();
      }
      ctx.restore();
    }

    // v586: 🪶 깃털 거두기 — 몹에게서 녹에게 곱선으로 빨려드는 민트빛 깃털 + 힐 링
    if (nokRecallFx.length) {
      ctx.save();
      const rx1 = player.x, ry1 = player.y - 20;
      for (const f of nokRecallFx) {
        if (f.t < 0) continue;
        const u = Math.max(0, Math.min(1, f.t / f.dur));
        const mx = (f.sx + rx1) / 2, my = (f.sy + ry1) / 2;
        const dx = rx1 - f.sx, dy = ry1 - f.sy;
        const len = Math.hypot(dx, dy) || 1;
        const cx = mx + (-dy / len) * f.curve, cy = my + (dx / len) * f.curve;
        const a1 = (1 - u) * (1 - u), b1 = 2 * (1 - u) * u, c1 = u * u;
        const fx2 = a1 * f.sx + b1 * cx + c1 * rx1, fy2 = a1 * f.sy + b1 * cy + c1 * ry1;
        const ex = 2 * (1 - u) * (cx - f.sx) + 2 * u * (rx1 - cx), ey = 2 * (1 - u) * (cy - f.sy) + 2 * u * (ry1 - cy);
        ctx.save();
        ctx.translate(fx2, fy2);
        ctx.rotate(Math.atan2(ey, ex));
        ctx.globalAlpha = Math.min(1, (1 - u) * 2.2 + 0.25);
        // v627: shadowBlur 7 제거 → 캐시된 민트 글로우 스프라이트 + 선명한 깃털 (비주얼 동일)
        const _rlen = 11 + 5 * (1 - u);
        drawNokGlowSprite(ctx, "mint24", 0, 0, _rlen * 0.5 + 8);
        drawNokFeatherShape(ctx, _rlen, "#d1fae5", "#34d399");
        ctx.restore();
      }
      ctx.restore();
    }
    if (nokHealFlash > 0) {
      const ha = Math.min(1, nokHealFlash / 0.5);
      ctx.save();
      ctx.globalAlpha = ha;
      drawNokGlowSprite(ctx, "healMint56", player.x, player.y - 20, 56);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = `rgba(110,231,183,${(0.85 * ha).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(player.x, player.y - 18, 30 + (1 - ha) * 28, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // v639: ⏱ 권진아 '스톱' 지속 연출 — v640: ⚡ 초경량화 (clockFaceSprite 1회 베이크 drawImage + 직선 바늘 2개 · 멈춘 몹 잔광 최대 16마리 상한 · source-over)
    if (!kidsDraw && stopTimer > 0) {
      const _sa = Math.min(1, stopTimer / 0.4);
      // 1) 바닥의 반투명 황금 시계 원판 (반경 118px) — 1회 베이크한 clockFaceSprite drawImage 1회 + 단순 직선 바늘 2개
      const _cfs = getClockFaceSprite();
      ctx.save();
      ctx.globalAlpha = 0.45 * _sa;
      ctx.translate(player.x, player.y - 10);
      ctx.rotate(-now * 0.0004);
      if (_cfs) ctx.drawImage(_cfs.canvas, -_cfs.half, -_cfs.half, _cfs.half * 2, _cfs.half * 2);
      ctx.strokeStyle = "rgba(255,251,235,0.9)";
      ctx.lineCap = "round";
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(118 * 0.42, -118 * 0.12); ctx.stroke();
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-118 * 0.16, -118 * 0.6); ctx.stroke();
      ctx.restore();
      // 2) 멈춘 적 머리 위 정지 잔광 — 1회 베이크 stopMobSprite drawImage · 최대 16마리 상한 (봇 다수 몰려도 비용 고정)
      ctx.save();
      const _sms = getStopMobSprite();
      let _smN = 0;
      for (const m of mobs) {
        if (_smN >= STOP_MOB_DRAW_CAP) break;
        if (m.x < camX - 40 || m.x > camX + viewW + 40 || m.y < camY - 60 || m.y > camY + viewH + 60) continue;
        const hy = m.y - (m.isBoss ? 56 : (m.isFinal ? 66 : 38));
        const hg = 0.55 + 0.35 * Math.sin(now * 0.01 + (m.id || 0));
        ctx.globalAlpha = 0.72 * _sa * hg;
        if (_sms) ctx.drawImage(_sms.canvas, m.x - _sms.half, hy - _sms.half, _sms.half * 2, _sms.half * 2);
        _smN++;
      }
      ctx.restore();
    }
    // v639: 🛡 애 '앱솔루트 배리어' 지속 연출 — 반투명 육각 에너지 돔 + 회전 룬 링 (플레이어 중심 · 캐시 스프라이트만)
    if (!kidsDraw && barrierTimer > 0) {
      const _ba = Math.min(1, barrierTimer / 0.35);
      const _bp = 0.86 + 0.14 * Math.sin(now * 0.008);
      drawVfxHexDome(ctx, player.x, player.y - 20, 40 + 2 * _bp, _ba * (0.72 + 0.16 * _bp), now * 0.0009);
    }

    // Crisp pixel pop bursts ("팡!") + chain lightning links
    // v627: 렌더 직전 상한 보정 — 한 프레임에 폭주한 pops 도 220개까지만 그림 (앞부분 = 오래된 팝 정리)
    capNokPops();
    for (const p of pops) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      if (p.spearArc) {
        // v518: 🛡️ 꿀밍 홀리 스피어 — 레벨별(Lv.1~8) 날렵한 성광 창기(양 끝 0px 테이퍼 초승달) + 다이아몬드 성창 촉 + 십자 섬광/별빛 파편
        //   Lv.1~2: 단일 창기 · Lv.3~5: 이중 창기 + 십자 섬광 · Lv.6~8: 삼중 창기 + 별빛 파편 (전부 빛 색·등급색 미사용)
        const prog = 1 - Math.max(0, p.life) / Math.max(0.01, p.maxLife);
        const grow = Math.min(1, Math.max(0, prog) * 3.2);
        const fade = a * a;
        const ox = p.x, oy = p.y, ang = p.ang, R = p.r;
        const st = PAL_LV_STAGE(PAL_LV_OF(p));
        const ca = Math.cos(ang), sa = Math.sin(ang);
        // --- 1) 초승달 창기(테이퍼 아크) — 반경 R(120px)이 실제 사거리와 정확히 일치 ---
        const half = (st === 1 ? 0.46 : st === 2 ? 0.54 : 0.62) * grow;
        if (st === 3) {
          // Lv.6~8: 외곽 앰버 헤일로 + 삼중 테이퍼 초승달 창기 + 안쪽 고속 잔상
          drawTaperedArc(ctx, ox, oy, R + 2, ang, Math.min(1.05, half * 1.05), 26, "rgba(245,158,11,0.5)", 0.32 * fade, 1.4);
          drawTaperedArc(ctx, ox, oy, R, ang, half, 17, "rgba(245,158,11,0.95)", 0.62 * fade);
          drawTaperedArc(ctx, ox, oy, R - 1.5, ang, half * 0.97, 10, "rgba(253,224,71,0.98)", 0.85 * fade);
          drawTaperedArc(ctx, ox, oy, R - 3, ang, half * 0.9, 5.2, "rgba(254,240,138,0.98)", 0.95 * fade);
          drawTaperedArc(ctx, ox, oy, R - 4.5, ang, half * 0.82, 2.2, "rgba(255,255,255,1)", 1 * fade);
          drawTaperedArc(ctx, ox, oy, R - 10, ang, half * 0.56, 3.2, "rgba(255,254,245,0.9)", 0.7 * fade);
        } else if (st === 2) {
          // Lv.3~5: 앰버 골드 + 이중 테이퍼 창기 + 안쪽 고속 흰금 슬래시
          drawTaperedArc(ctx, ox, oy, R, ang, half, 15, "rgba(245,158,11,0.95)", 0.5 * fade);
          drawTaperedArc(ctx, ox, oy, R - 1, ang, half * 0.96, 8.5, "rgba(253,224,71,0.98)", 0.85 * fade);
          drawTaperedArc(ctx, ox, oy, R - 2.5, ang, half * 0.9, 4.2, "rgba(254,240,138,0.98)", 0.95 * fade);
          drawTaperedArc(ctx, ox, oy, R - 3.5, ang, half * 0.8, 2.0, "rgba(255,254,245,1)", 1 * fade);
          drawTaperedArc(ctx, ox, oy, R - 8, ang, half * 0.5, 2.6, "rgba(255,254,245,0.9)", 0.7 * fade);
        } else {
          // Lv.1~2: 기본 순수 황금 단일 테이퍼 초승달 창기
          drawTaperedArc(ctx, ox, oy, R, ang, half, 12, "rgba(245,158,11,0.95)", 0.5 * fade);
          drawTaperedArc(ctx, ox, oy, R - 1, ang, half * 0.96, 6.6, "rgba(253,224,71,0.98)", 0.85 * fade);
          drawTaperedArc(ctx, ox, oy, R - 2.5, ang, half * 0.9, 2.6, "rgba(255,254,245,1)", 1 * fade);
        }
        // --- 2) 창 줄기: 뒤쪽 0px → 날카로운 마름모 창촉 (실제 찌르는 속도감) ---
        const tipD = R * Math.min(1, 0.15 + Math.max(0, prog) * 4);
        const bx = ox + ca * R * 0.12, by = oy + sa * R * 0.12;
        const tx = ox + ca * tipD, ty = oy + sa * tipD;
        const bodyW = st === 1 ? 5.2 : st === 2 ? 7.4 : 9.6;
        const headW = st === 1 ? 13 : st === 2 ? 19 : 25;
        const headLen = st === 1 ? 15 : st === 2 ? 21 : 28;
        drawSpearPoly(ctx, bx, by, tx, ty, bodyW * 1.35, headW * 1.3, headLen * 1.15, "rgba(245,158,11,0.85)", 0.55 * fade);
        drawSpearPoly(ctx, bx, by, tx, ty, bodyW, headW, headLen, "rgba(253,224,71,0.98)", 0.95 * fade);
        drawSpearPoly(ctx, bx + ca * bodyW * 0.4, by + sa * bodyW * 0.4, tx, ty, bodyW * 0.42, headW * 0.45, headLen * 0.7, "rgba(255,254,245,1)", 1 * fade);
        if (st >= 2) {
          // 양옆 보조 성광날 (이중/삼중 창날)
          const pxn = -sa, pyn = ca, midD = Math.max(R * 0.2, tipD * 0.72), sw = st === 3 ? 2.6 : 2.0;
          const sd = st === 3 ? 9 : 7;
          drawSpearPoly(ctx, ox + ca * R * 0.22 + pxn * 3.5, oy + sa * R * 0.22 + pyn * 3.5, ox + ca * midD + pxn * sd, oy + sa * midD + pyn * sd, sw, sw * 2.2, 10, "rgba(254,240,138,0.9)", 0.7 * fade);
          drawSpearPoly(ctx, ox + ca * R * 0.22 - pxn * 3.5, oy + sa * R * 0.22 - pyn * 3.5, ox + ca * midD - pxn * sd, oy + sa * midD - pyn * sd, sw, sw * 2.2, 10, "rgba(254,240,138,0.9)", 0.7 * fade);
        }
        // --- 3) 창끝 십자 섬광 스파클 (사거리 120px 지점) ---
        if (tipD >= R * 0.98) {
          const gx = ox + ca * R, gy = oy + sa * R;
          const sp = (st === 1 ? 7 : st === 2 ? 13 : 20) + (st === 1 ? 5 : st === 2 ? 9 : 14) * (1 - prog);
          drawCrossFlare(ctx, gx, gy, ang, sp * 1.25, sp * 0.85, sp * 0.2, "rgba(253,224,71,0.95)", 0.95 * fade);
          drawCrossFlare(ctx, gx, gy, ang, sp * 0.75, sp * 0.48, sp * 0.13, "rgba(255,254,245,1)", 1 * fade);
          if (st === 3) drawCrossFlare(ctx, gx, gy, ang, sp * 0.55, sp * 0.4, sp * 0.1, "rgba(255,255,255,1)", 0.9 * fade, Math.PI / 4);
        }
        // --- 4) Lv.6~8: 창기 뒤로 흩어지는 예리한 별빛 파편 6개 ---
        if (st === 3 && grow > 0.35) {
          for (let i = 0; i < 6; i++) {
            const aa = ang + (i - 2.5) * 0.1;
            const rr0 = R * (0.62 + 0.3 * Math.max(0, prog)) - (i % 2) * 9;
            const sl = 11 + (i % 3) * 4;
            drawSpearPoly(ctx, ox + Math.cos(aa) * rr0, oy + Math.sin(aa) * rr0, ox + Math.cos(aa) * (rr0 + sl), oy + Math.sin(aa) * (rr0 + sl), 1.4, 3.4, sl * 0.55, (i % 2 === 0) ? "rgba(254,240,138,0.95)" : "rgba(255,254,245,0.98)", 0.7 * fade);
          }
        }
      } else if (p.bolt) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        const mx = (p.x1 + p.x2) / 2 + (Math.random() - 0.5) * 14;
        const my = (p.y1 + p.y2) / 2 + (Math.random() - 0.5) * 14;
        ctx.lineTo(mx, my);
        ctx.lineTo(p.x2, p.y2);
        ctx.stroke();
      } else if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.lw || 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === "proj") {
        // v640: 🎆 기본 공격 투사체 — 권진아 황금 시계 · 애 청록 크리스탈만 (📚 분주한도서관은 즉발 타격 libBurst — 날아가는 투사체 없음)
        const u = Math.max(0, Math.min(1, (p.t || 0) / p.dur));
        const hx = p.sx + (p.tx - p.sx) * u, hy = p.sy + (p.ty - p.sy) * u;
        // v640: ⚡ lighter 제거 → source-over
        // 꼬리 잔상 3점 (뒤 → 앞, 점점 작고 흐리게)
        for (let k = 3; k >= 1; k--) {
          const uu = Math.max(0, u - k * 0.11);
          const tx2 = p.sx + (p.tx - p.sx) * uu, ty2 = p.sy + (p.ty - p.sy) * uu;
          ctx.globalAlpha = a * (1 - k * 0.22);
          if (p.ch === "kwon") drawNokGlowSprite(ctx, "timeGold32", tx2, ty2, 9 - k);
          else if (p.ch === "ae") drawNokGlowSprite(ctx, "timeCyan32", tx2, ty2, 8 - k);
        }
        ctx.globalAlpha = a;
        if (p.ch === "kwon") {
          drawNokGlowSprite(ctx, "timeGold32", hx, hy, 16);
          ctx.strokeStyle = "rgba(255,251,235,0.95)";
          ctx.lineWidth = 2;
          ctx.lineCap = "round";
          const ha = now * 0.02 + u * 5;
          ctx.beginPath(); ctx.moveTo(hx - Math.cos(ha) * 8, hy - Math.sin(ha) * 8); ctx.lineTo(hx + Math.cos(ha) * 8, hy + Math.sin(ha) * 8); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(hx - Math.cos(ha + 1.9) * 5, hy - Math.sin(ha + 1.9) * 5); ctx.lineTo(hx, hy); ctx.stroke();
          ctx.fillStyle = "#fffbeb"; ctx.beginPath(); ctx.arc(hx, hy, 2.4, 0, Math.PI * 2); ctx.fill();
        } else if (p.ch === "ae") {
          drawNokGlowSprite(ctx, "barrierSky36", hx, hy, 17);
          ctx.save(); ctx.translate(hx, hy); ctx.rotate(now * 0.012 + 0.78);
          ctx.fillStyle = "rgba(207,250,254,0.95)"; ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 0); ctx.lineTo(0, 8); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      } else if (p.kind === "libBurst") {
        // v640: 📚 분주한도서관 즉발 타격 — 1회 베이크 4각 십자 성광 스프라이트 drawImage 1회 (source-over · 0.22초 번쩍 후 소멸)
        const _tb = getTuBurstSprite();
        if (_tb) {
          const _prog = 1 - a;
          const _sz = (p.size || 30) * (0.72 + 0.42 * Math.min(1, _prog * 2.2));
          ctx.globalAlpha = Math.min(1, a * 1.2);
          ctx.drawImage(_tb.canvas, p.x - _sz, p.y - _sz, _sz * 2, _sz * 2);
        }
      } else if (p.kind === "crossSpark") {
        // v639: ✨ 가벼운 십자 반짝임 — 녹 깃털 적중(민트-골드) · 꿀밍 성광 히트 팝(금색+백색)
        const spin = (p.rot || 0) + (p.spin || 0) * (1 - a);
        drawVfxCrossFlare(ctx, p.x, p.y, (p.size || 10) * (0.55 + 0.45 * a), p.color || "#fde68a", Math.min(1, a * 1.15), spin, p.glow || null);
      } else if (p.kind === "clockSpoke") {
        // v639: ⏱ 권진아 기본 공격 히트 — 작은 시계 발광 팝 (황금 글로우 + 4방향 눈금) · v640: ⚡ source-over
        ctx.save();
        ctx.translate(p.x, p.y);
        drawNokGlowSprite(ctx, "timeGold32", 0, 0, p.size * (0.7 + 0.5 * (1 - a)));
        ctx.rotate(p.rot || 0);
        ctx.strokeStyle = "rgba(255,251,235,0.9)";
        ctx.lineWidth = 1.8;
        ctx.lineCap = "round";
        for (let k = 0; k < 4; k++) {
          const ang = (k / 4) * Math.PI * 2;
          ctx.beginPath(); ctx.moveTo(Math.cos(ang) * p.size * 0.36, Math.sin(ang) * p.size * 0.36); ctx.lineTo(Math.cos(ang) * p.size * 0.62, Math.sin(ang) * p.size * 0.62); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(p.size * 0.34, -p.size * 0.1); ctx.stroke();
        ctx.fillStyle = "#fffbeb"; ctx.beginPath(); ctx.arc(0, 0, 2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.kind === "shard") {
        // v639: 💠 애 기본 공격 히트 — 청록·하늘 크리스탈 파편 · v640: ⚡ source-over
        ctx.save();
        ctx.translate(p.x, p.y);
        drawNokGlowSprite(ctx, "barrierSky36", 0, 0, p.size * 1.7);
        ctx.rotate(p.rot || 0);
        ctx.fillStyle = p.color || "#7dd3fc";
        ctx.beginPath(); ctx.moveTo(0, -p.size * 1.5); ctx.lineTo(p.size * 0.72, 0); ctx.lineTo(0, p.size * 1.5); ctx.lineTo(-p.size * 0.72, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.beginPath(); ctx.moveTo(0, -p.size * 1.5); ctx.lineTo(p.size * 0.3, 0); ctx.lineTo(0, p.size * 0.35); ctx.lineTo(-p.size * 0.3, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.kind === "starDust") {
        // v639: ✦ 도서관 기본 공격 히트 — 오렌지·골드 별가루 · v640: ⚡ source-over
        ctx.save();
        ctx.translate(p.x, p.y);
        drawNokGlowSprite(ctx, "arcaneGold28", 0, 0, p.size * 2.1);
        ctx.rotate((p.rot || 0) + 0.78);
        ctx.fillStyle = p.color || "#fde68a";
        const s = p.size;
        ctx.beginPath();
        ctx.moveTo(0, -s * 1.7); ctx.lineTo(s * 0.42, -s * 0.42); ctx.lineTo(s * 1.7, 0); ctx.lineTo(s * 0.42, s * 0.42);
        ctx.lineTo(0, s * 1.7); ctx.lineTo(-s * 0.42, s * 0.42); ctx.lineTo(-s * 1.7, 0); ctx.lineTo(-s * 0.42, -s * 0.42);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.kind === "clockRing") {
        // v639: ⏱ 권진아 '스톱' 발동 — 반투명 황금 시계 눈금 파동 링 (시야 안전)
        drawVfxClockRing(ctx, p.x, p.y, p.r, a * 0.9, (1 - a) * 1.4, 2.4);
      } else if (p.kind === "wind") {
        // v586: 🪶 바람의 질주 — 뒤쪽으로 스치는 황금·시안 바람 줄기
        ctx.strokeStyle = "rgba(253, 230, 138, 0.85)";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
        ctx.stroke();
        ctx.strokeStyle = "rgba(165, 243, 252, 0.7)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x + 1.5, p.y - 2);
        ctx.lineTo(p.x - p.vx * 0.03 + 1.5, p.y - p.vy * 0.03 - 2);
        ctx.stroke();
      } else if (p.kind === "feather") {
        // v583: 🪶 녹 깃털 파편/잔상 — 회전하며 흘날려 스르르 소멸
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        // v627: shadowBlur 6 제거 → 작은 캐시 글로우 1회 drawImage + 선명한 깃털 도형 (초고속)
        const _plen = (p.size || 3.5) * 2.7;
        const _pgold = (p.color === "#fde68a" || p.color === "#fffbeb");
        drawNokGlowSprite(ctx, _pgold ? "gold24" : "cyan24", 0, 0, _plen * 0.5 + 5);
        drawNokFeatherShape(ctx, _plen, p.color || "#a5f3fc", p.color === "#fde68a" ? "#fef3c7" : "#67e8f9");
        ctx.restore();
      } else if (p.kind === "heart") {
        // v404: 자녀 모드 하트 퐁! (픽셀 하트가 살랑살랑 떠오름)
        drawPixelHeart(ctx, p.x + Math.sin(p.life * 9) * 1.6, p.y, p.size, p.color);
      } else if (p.kind === "star") {
        // v404: 자녀 모드 반짝이 퐁!
        drawTwinkleStar(ctx, p.x, p.y, p.size, p.color, p.life / p.maxLife);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
      }
      ctx.restore();
    }

    // Floating combat texts
    ctx.textAlign = "center";
    for (const t of texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.font = `900 ${t.size}px "Noto Sans KR", sans-serif`;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "#000000";
      ctx.strokeText(t.txt, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.txt, t.x, t.y);
      ctx.restore();
    }
    ctx.restore();

    // v616: 🔦 복귀 1.0초 그레이스 — 화면 강한 어둠(0.72) + 플레이어 스포트라이트 컷아웃 + 크리스프 황금 링 게이지 (화면 좌표 · 텍스트/박스 없음)
    if (_resumeGraceT > 0 && mode === "play") {
      ctx.save();
      const _gRem = Math.max(0, Math.min(1, _resumeGraceT));
      // 마지막 0.18초 동안만 부드럽게 걷힘 — 그 전까지는 0.72 로 진하게 유지
      const _gLin = Math.min(1, _resumeGraceT / 0.18);
      const _gFade = _gLin * _gLin * (3 - 2 * _gLin);
      const _psx = (player.x - camX) * camZoom; // 플레이어 실제 렌더 화면 좌표 (카메라 중심 = 화면 한가운데)
      const _psy = (player.y - camY) * camZoom;
      const _gRingR = 34 * camZoom;
      // 1) v640: ⚡ 강한 어둠 오버레이 — 1회 베이크한 마스크 스프라이트 drawImage + 바깥 영역 단색 채움 (매 프레임 createRadialGradient 0)
      const _gOuter = _gRingR * 4.4;
      const _gMask = getRadialMaskSprite("graceDim", _gRingR / _gOuter, [[0, "rgba(0,0,0,0)"], [0.26, "rgba(0,0,0,0.10)"], [0.62, "rgba(0,0,0,0.46)"], [1, "rgba(0,0,0,0.72)"]]);
      ctx.save();
      ctx.globalAlpha = _gFade;
      ctx.drawImage(_gMask, _psx - _gOuter, _psy - _gOuter, _gOuter * 2, _gOuter * 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(0,0,0,${(0.72 * _gFade).toFixed(3)})`;
      const _gx0 = _psx - _gOuter, _gx1 = _psx + _gOuter, _gy0 = _psy - _gOuter, _gy1 = _psy + _gOuter;
      if (_gy0 > 0) ctx.fillRect(0, 0, VW, Math.min(VH, _gy0));
      if (_gy1 < VH) ctx.fillRect(0, Math.max(0, _gy1), VW, VH - Math.max(0, _gy1));
      const _gry0 = Math.max(0, _gy0), _gry1 = Math.min(VH, _gy1);
      if (_gry1 > _gry0) {
        if (_gx0 > 0) ctx.fillRect(0, _gry0, Math.min(VW, _gx0), _gry1 - _gry0);
        if (_gx1 < VW) { const _rx = Math.max(0, _gx1); ctx.fillRect(_rx, _gry0, VW - _rx, _gry1 - _gry0); }
      }
      ctx.restore();
      // 2) 스포트라이트 가장자리의 황금 링 — 남은 시간만큼 12시부터 시계방향으로 줄어듦 (살짝 두껍게 + 은은한 바깥 광채)
      ctx.lineCap = "round";
      ctx.strokeStyle = `rgba(255,255,255,${(0.20 * _gFade).toFixed(3)})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(_psx, _psy, _gRingR, 0, Math.PI * 2); ctx.stroke();
      // v628: ⚡ shadowBlur 12 제거 → 넓은 반투명 골드 스트로크(9px·0.30)로 은은한 광채 대체 (블러 0 · 호는 그대로)
      ctx.strokeStyle = `rgba(245,196,81,${(0.30 * _gFade).toFixed(3)})`;
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(_psx, _psy, _gRingR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * _gRem); ctx.stroke();
      ctx.strokeStyle = `rgba(245,196,81,${(0.98 * _gFade).toFixed(3)})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(_psx, _psy, _gRingR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * _gRem); ctx.stroke();
      ctx.strokeStyle = `rgba(255,241,196,${(0.85 * _gFade).toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(_psx, _psy, _gRingR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * _gRem); ctx.stroke();
      ctx.restore();
    }

    // v583: 🪶 녹 5스택 증발 — 찰나의 시안-화이트 플래시 (은은한 화면 섬광)
    if (nokEvapFlash > 0) {
      const _fa = Math.min(1, nokEvapFlash / 0.22);
      ctx.save();
      ctx.fillStyle = `rgba(207,250,254,${(0.15 * _fa).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
      ctx.restore();
    }
    // v586: 🪶 시조의 깃 적중 — 큰 황금-백색 플래시 (은은한 화면 섬광)
    if (nokPlumeHitFlash > 0) {
      const _pfa = Math.min(1, nokPlumeHitFlash / 0.22);
      ctx.save();
      ctx.fillStyle = `rgba(254,240,138,${(0.11 * _pfa).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
      ctx.restore();
    }

    // Subtle touch joystick overlay
    if (joy.active && mode === "play") {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(joy.sx, joy.sy, 44, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.34)";
      ctx.beginPath(); ctx.arc(joy.sx + joy.dx * 34, joy.sy + joy.dy * 34, 18, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Dramatic golden flash overlay on King Turn Undead!
    if (kingFlash > 0) {
      ctx.save();
      // v404: 자녀 모드(대왕 츄르 파티)는 따뜻한 파스텔 핑크-골드 글로우로 (일반·랭크 플래시는 그대로)
      if (isKidsModeActive()) {
        const _kfA = Math.min(0.34, kingFlash * 0.82);
        const _kfG = ctx.createLinearGradient(0, 0, 0, VH);
        _kfG.addColorStop(0, `rgba(255, 190, 221, ${_kfA})`);
        _kfG.addColorStop(1, `rgba(255, 228, 150, ${_kfA})`);
        ctx.fillStyle = _kfG;
      } else if (isPaladinChar()) {
        // v472: 🛡️ 꿀밍 디바인 저지먼트 — 순백·황금 심판의 섬광
        const _kfA2 = Math.min(0.4, kingFlash * 0.9);
        const _kfG2 = ctx.createLinearGradient(0, 0, 0, VH);
        _kfG2.addColorStop(0, `rgba(255, 255, 240, ${_kfA2})`);
        _kfG2.addColorStop(1, `rgba(253, 224, 71, ${_kfA2})`);
        ctx.fillStyle = _kfG2;
      } else if (isNokChar()) {
        // v586: 🪶 녹 깃털 폭증 — 시안·화이트 바람 섬광
        const _kfA3 = Math.min(0.32, kingFlash * 0.8);
        const _kfG3 = ctx.createLinearGradient(0, 0, 0, VH);
        _kfG3.addColorStop(0, `rgba(207, 250, 254, ${_kfA3})`);
        _kfG3.addColorStop(1, `rgba(103, 232, 249, ${_kfA3})`);
        ctx.fillStyle = _kfG3;
      } else {
        ctx.fillStyle = `rgba(254, 240, 138, ${Math.min(0.45, kingFlash)})`;
      }
      ctx.fillRect(0, 0, VW, VH);
      ctx.restore();
    }
    if (stopTimer > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(139, 92, 246, 0.16)";
      ctx.fillRect(0, 0, VW, VH);
      ctx.font = "900 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,0.85)";
      ctx.strokeText(`STOP ${stopTimer.toFixed(1)}s`, VW / 2, 118);
      ctx.fillStyle = "#e9d5ff";
      ctx.fillText(`STOP ${stopTimer.toFixed(1)}s`, VW / 2, 118);
      ctx.restore();
    }
    if (mirrorTimer > 0) {
      ctx.save();
      ctx.font = "900 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,0.85)";
      ctx.strokeText(`MIRROR ${mirrorTimer.toFixed(1)}s`, VW / 2, 146);
      ctx.fillStyle = "#e879f9";
      ctx.fillText(`MIRROR ${mirrorTimer.toFixed(1)}s`, VW / 2, 146);
      ctx.restore();
    }
    // Golden Goblin mini HP + off-screen directional pointer!
    const gob = mobs.find(m => m.isGoblin);
    if (gob) {
      const gx = gob.x - camX, gy = gob.y - camY;
      if (gx >= 24 && gx <= VW - 24 && gy >= 24 && gy <= VH - 24) {
        ctx.save();
        ctx.font = "900 10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#000";
        ctx.strokeText(`황금 고블린 (${gob.hp}/${gob.maxHp}) ${Math.ceil(gob.despawnT)}s`, gx, gy - 54);
        ctx.fillStyle = "#fde047";
        ctx.fillText(`황금 고블린 (${gob.hp}/${gob.maxHp}) ${Math.ceil(gob.despawnT)}s`, gx, gy - 54);
        ctx.restore();
      } else {
        const ang = Math.atan2(gy - VH / 2, gx - VW / 2);
        const px = Math.max(26, Math.min(VW - 26, VW / 2 + Math.cos(ang) * (VW * 0.42)));
        const py = Math.max(76, Math.min(VH - 78, VH / 2 + Math.sin(ang) * (VH * 0.42)));
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = "#fde047";
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
    // v333: Off-screen Treasure Chest directional arrows (crisp golden pointers clamped inside the viewport edge)
    for (const dr of drops) {
      if (dr.type !== "chest") continue;
      const sx = (dr.x - camX) * camZoom;
      const sy = (dr.y - camY) * camZoom;
      const padX = 34, padY = 94;
      if (sx >= padX && sx <= VW - padX && sy >= padY && sy <= VH - padY) continue; // on-screen: the light pillar shows it
      const cxs = VW / 2, cys = VH / 2;
      const dxs = sx - cxs, dys = sy - cys;
      const tEdge = Math.min((cxs - padX) / Math.max(0.001, Math.abs(dxs)), (cys - padY) / Math.max(0.001, Math.abs(dys)));
      const ax = cxs + dxs * tEdge, ay = cys + dys * tEdge;
      const ang = Math.atan2(dys, dxs);
      const ap = 0.78 + 0.22 * Math.sin(now * 0.009 + dr.bob);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.globalAlpha = ap;
      drawNokGlowSprite(ctx, "arrowGold26", 0, 0, 26);
      ctx.globalAlpha = 1;
      ctx.rotate(ang);
      const asc = 0.92 + 0.1 * ap;
      ctx.scale(asc, asc);
      // crisp golden pointer arrow with dark outline
      ctx.beginPath();
      ctx.moveTo(15, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3.5, 0); ctx.lineTo(-8, 10); ctx.closePath();
      ctx.fillStyle = "#fde047";
      ctx.fill();
      ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.strokeStyle = "#2a1c02";
      ctx.stroke();
      // dark-outlined diamond pip tucked inside the arrow
      ctx.beginPath();
      ctx.moveTo(2.5, 0); ctx.lineTo(-1.5, -3.2); ctx.lineTo(-5.5, 0); ctx.lineTo(-1.5, 3.2); ctx.closePath();
      ctx.fillStyle = "#fef9c3";
      ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = "#3b2703";
      ctx.stroke();
      ctx.restore();
    }
    // v343: Off-screen directional arrows — stray cat (soft pink #f9a8d4) & rare cat item (mint #6ee7b7)
    const _v343Arrows = [];
    if (strayCat) _v343Arrows.push({ x: strayCat.x, y: strayCat.y, bob: strayCat.bob, col: "#f9a8d4", col2: "#fdf2f8", edge: "#4a1029", glow: "rgba(249, 168, 212,", glowKey: "arrowPink26" });
    if (rareItem) _v343Arrows.push({ x: rareItem.x, y: rareItem.y, bob: rareItem.bob, col: "#6ee7b7", col2: "#ecfdf5", edge: "#064e3b", glow: "rgba(110, 231, 183,", glowKey: "arrowMint26" });
    for (const tg of _v343Arrows) {
      const sx = (tg.x - camX) * camZoom;
      const sy = (tg.y - camY) * camZoom;
      const padX = 34, padY = 94;
      if (sx >= padX && sx <= VW - padX && sy >= padY && sy <= VH - padY) continue;
      const cxs = VW / 2, cys = VH / 2;
      const dxs = sx - cxs, dys = sy - cys;
      const tEdge = Math.min((cxs - padX) / Math.max(0.001, Math.abs(dxs)), (cys - padY) / Math.max(0.001, Math.abs(dys)));
      const ax = cxs + dxs * tEdge, ay = cys + dys * tEdge;
      const ang = Math.atan2(dys, dxs);
      const ap = 0.78 + 0.22 * Math.sin(now * 0.009 + tg.bob);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.globalAlpha = ap;
      drawNokGlowSprite(ctx, tg.glowKey, 0, 0, 26);
      ctx.globalAlpha = 1;
      ctx.rotate(ang);
      const asc = 0.92 + 0.1 * ap;
      ctx.scale(asc, asc);
      ctx.beginPath();
      ctx.moveTo(15, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3.5, 0); ctx.lineTo(-8, 10); ctx.closePath();
      ctx.fillStyle = tg.col;
      ctx.fill();
      ctx.lineWidth = 2.6; ctx.lineJoin = "round"; ctx.strokeStyle = tg.edge;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2.5, 0); ctx.lineTo(-1.5, -3.2); ctx.lineTo(-5.5, 0); ctx.lineTo(-1.5, 3.2); ctx.closePath();
      ctx.fillStyle = tg.col2;
      ctx.fill();
      ctx.lineWidth = 1.4; ctx.strokeStyle = tg.edge;
      ctx.stroke();
      ctx.restore();
    }
    // v639: 🛡 애 앱솔루트 배리어 — 화면 고정 원형 링을 삭제하고 월드 공간의 육각 돔(drawVfxHexDome · 플레이어 중심)으로 이동
    ctx.restore();
    // Dramatic crimson vignette while fallen hero lies on floor (2.0s before Game Over artwork!) — v640: ⚡ 0.05 단위 베이크 마스크 drawImage
    if (mode === "dying") {
      const _dp = Math.min(1, (2.0 - Math.max(0, dyingTimer)) / 0.8);
      const _dQ = Math.round(_dp * 20) / 20;
      const _dInner = Math.min(VW, VH) * 0.16, _dOuter = Math.max(VW, VH) * 0.68;
      const _dKey = "dying_" + (isKidsModeActive() ? "k" : "n") + "_" + _dQ.toFixed(2) + "_" + Math.round(_dInner / _dOuter * 1000);
      const _dCol = isKidsModeActive() ? `rgba(244,114,182,${(0.14 + _dQ * 0.12).toFixed(3)})` : `rgba(127,29,29,${(0.42 + _dQ * 0.36).toFixed(3)})`;
      const _dm = getRadialMaskSprite(_dKey, _dInner / _dOuter, [[0, "rgba(0,0,0,0)"], [1, _dCol]]);
      ctx.drawImage(_dm, VW * 0.5 - _dOuter, VH * 0.5 - _dOuter, _dOuter * 2, _dOuter * 2);
    }
    // Radiant golden victory aura while celebrating CLEAR (2.0s before CLEAR artwork!) — v640: ⚡ 베이크 마스크 drawImage
    if (mode === "clearing") {
      const _cp = Math.min(1, (2.0 - Math.max(0, clearingTimer)) / 0.9);
      const _cQ = Math.round(_cp * 20) / 20;
      const _cInner = Math.min(VW, VH) * 0.08, _cOuter = Math.max(VW, VH) * 0.72;
      const _cKey = "clearing_" + _cQ.toFixed(2) + "_" + Math.round(_cInner / _cOuter * 1000);
      const _cm = getRadialMaskSprite(_cKey, _cInner / _cOuter, [[0, `rgba(254,240,138,${(0.18 + _cQ * 0.22).toFixed(3)})`], [1, `rgba(202,138,4,${(0.12 + _cQ * 0.34).toFixed(3)})`]]);
      ctx.drawImage(_cm, VW * 0.5 - _cOuter, VH * 0.5 - _cOuter, _cOuter * 2, _cOuter * 2);
    }
    // v340: Visual-only weather overlay (drawn beneath canvas HUD so minimap/TOP3/banners stay crisp)
    try { drawWeather(now, camX, camY); } catch (e) {}
    // Tactical corner radar minimap (walls, player, mobs, bosses, golden goblin, rare drops)
    if (mode === "play" || mode === "pause") {
      // Dramatic Full-Screen Center Banner when Final Boss 데빌로드 spawns!
      if (finalBannerTimer > 0 && mode === "play") {
        const p = finalBannerTimer / 3.2;
        const alpha = p > 0.85 ? (1 - p) / 0.15 : (p < 0.25 ? p / 0.25 : 1);
        const _bk = isKidsModeActive(); // v402: 자녀 모드는 밝고 화사한 배너
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle = _bk ? "rgba(255, 247, 237, 0.74)" : "rgba(25, 0, 4, 0.56)";
        ctx.fillRect(0, VH * 0.36, VW, VH * 0.24);
        ctx.fillStyle = _bk ? "#f472b6" : "#ef4444";
        ctx.fillRect(0, VH * 0.36, VW, 3);
        ctx.fillRect(0, VH * 0.60 - 3, VW, 3);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        // v628: ⚡ 최종보스 배너 텍스트 shadowBlur 16 제거 (외곽선 strokeText 가 이미 있어 선명함 유지)
        ctx.font = '900 13px "Noto Sans KR", sans-serif';
        ctx.fillStyle = _bk ? "#be185d" : "#fca5a5";
        ctx.fillText(_bk ? "고 양 이   동 산" : "악 마 의   사 원", VW / 2, VH * 0.435);
        const fs = Math.min(34, Math.max(22, Math.floor(VW * 0.072)));
        ctx.font = `900 ${fs}px "Noto Sans KR", sans-serif`;
        ctx.lineWidth = 6;
        ctx.strokeStyle = _bk ? "#ffffff" : "#2a0202";
        ctx.strokeText(finalBannerText || T("최종보스 데빌로드 등장!", "Final Boss Devil Lord appears!"), VW / 2, VH * 0.505);
        ctx.fillStyle = _bk ? "#db2777" : "#fde047";
        ctx.fillText(finalBannerText || T("최종보스 데빌로드 등장!", "Final Boss Devil Lord appears!"), VW / 2, VH * 0.505);
        ctx.restore();
      }
      const mmSize = Math.max(82, Math.min(104, Math.round(VW * 0.24)));
      const mmX = VW - mmSize - 10;
      const mmY = 108;
      // v406: ⏩ 속도 버튼 — 미니맵 출력 여부와 무관하게 항상 표시 (자녀 모드는 HUD 바로 아래 · 일반·랭크는 기존 미니맵 위 그대로)
      const _spBtn = document.getElementById("speedBtn");
      if (_spBtn) {
        // v628: ⚡ 매 프레임 같은 style 쓰기/레이아웃 읽기 방지 — 값이 바뀔 때만 반영
        const _spKid = isKidsModeActive();
        let _spTop = (mmY - 27) + "px";
        if (_spKid) {
          const _hudEl = document.getElementById("hud");
          const _hudBottom = _hudEl ? ((_hudEl.offsetTop || 0) + (_hudEl.offsetHeight || 0)) : 86;
          _spTop = (_hudBottom + 6) + "px";
        }
        const _spSig = mmSize + "|" + _spTop;
        // v629: ⚡ display가 none(로비 복귀·게임오버·낚시 퇴장 등)으로 바뀐 뒤 같은 크기로 재진입해도 반드시 다시 표시
        if (_wsSpdBtnSig !== _spSig || _spBtn.style.display !== "block") {
          _wsSpdBtnSig = _spSig;
          _spBtn.style.display = "block";
          _spBtn.style.left = ""; // v629: 낚시 모드(left/zIndex 111)에서 돌아온 뒤 일반 배치로 원복
          _spBtn.style.zIndex = "22";
          _spBtn.style.right = "10px";
          _spBtn.style.width = mmSize + "px";
          _spBtn.style.top = _spTop;
        }
      }
      // v405: 🐾 자녀 모드 — 미니맵 완전 숨김 (일반·랭크는 기존 그대로)
      if (!isKidsModeActive()) {
        const mmR = 1100; // world radius shown on minimap
        const mmScale = (mmSize * 0.5) / mmR;
        const mmCx = mmX + mmSize * 0.5;
        const mmCy = mmY + mmSize * 0.5;

        ctx.save();
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(mmX, mmY, mmSize, mmSize, 10);
        else ctx.rect(mmX, mmY, mmSize, mmSize);
        ctx.fillStyle = "rgba(9, 13, 22, 0.72)";
        ctx.fill();
        ctx.save();
        ctx.clip();

        // Subtle crosshair guides
        ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(mmCx, mmY); ctx.lineTo(mmCx, mmY + mmSize);
        ctx.moveTo(mmX, mmCy); ctx.lineTo(mmX + mmSize, mmCy);
        ctx.stroke();

        // Maze walls in range
        ctx.fillStyle = "rgba(148, 163, 184, 0.44)";
        const mwx0 = Math.floor((player.x - mmR) / WALL_CELL);
        const mwx1 = Math.floor((player.x + mmR) / WALL_CELL);
        const mwy0 = Math.floor((player.y - mmR) / WALL_CELL);
        const mwy1 = Math.floor((player.y + mmR) / WALL_CELL);
        for (let wy = mwy0; wy <= mwy1; wy++) {
          for (let wx = mwx0; wx <= mwx1; wx++) {
            const ws = getMazeWalls(wx, wy);
            for (const w of ws) {
              const rx = mmCx + (w.x - player.x) * mmScale;
              const ry = mmCy + (w.y - player.y) * mmScale;
              const rw = Math.max(1.5, w.w * mmScale);
              const rh = Math.max(1.5, w.h * mmScale);
              ctx.fillRect(rx, ry, rw, rh);
            }
          }
        }

        // Notable drops (chest, book, potion)
        const pulse = 0.65 + 0.35 * Math.sin(now * 0.01);
        for (const dr of drops) {
          if (dr.type !== "chest" && dr.type !== "book" && dr.type !== "potion") continue;
          const dx = (dr.x - player.x) * mmScale;
          const dy = (dr.y - player.y) * mmScale;
          if (Math.abs(dx) > mmSize * 0.5 || Math.abs(dy) > mmSize * 0.5) continue;
          ctx.fillStyle = dr.type === "gear"
            ? ((TU_TIERS[dr.tier] && TU_TIERS[dr.tier].color) || "#38bdf8")
            : dr.type === "chest"
              ? `rgba(250, 204, 21, ${pulse.toFixed(2)})`
              : dr.type === "book"
                ? "#f87171"
                : "#e2e8f0";
          const sz = (dr.type === "chest" || dr.type === "gear") ? 4.2 : 2.3;
          ctx.fillRect(mmCx + dx - sz * 0.5, mmCy + dy - sz * 0.5, sz, sz);
        }

        // Monsters (normal / boss / golden goblin)
        for (const m of mobs) {
          const dx = (m.x - player.x) * mmScale;
          const dy = (m.y - player.y) * mmScale;
          const edge = mmSize * 0.5 - 3;
          if (m.isGoblin) {
            const gx = mmCx + Math.max(-edge, Math.min(edge, dx));
            const gy = mmCy + Math.max(-edge, Math.min(edge, dy));
            ctx.fillStyle = "#fde047";
            ctx.strokeStyle = "#000";
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(gx, gy, 3.2 + pulse * 0.9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          } else if (m.boss) {
            const bx = mmCx + Math.max(-edge, Math.min(edge, dx));
            const by = mmCy + Math.max(-edge, Math.min(edge, dy));
            ctx.fillStyle = "#fb7185";
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(bx, by, 3.6 + pulse * 0.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          } else {
            if (Math.abs(dx) > mmSize * 0.5 || Math.abs(dy) > mmSize * 0.5) continue;
            ctx.fillStyle = m.ranged ? "#c084fc" : "#ef4444";
            ctx.fillRect(mmCx + dx - 1.1, mmCy + dy - 1.1, 2.2, 2.2);
          }
        }

        // Player dot in exact center
        ctx.fillStyle = "#38bdf8";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(mmCx, mmCy, 3.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        ctx.restore();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(mmX, mmY, mmSize, mmSize, 10);
        else ctx.rect(mmX, mmY, mmSize, mmSize);
        ctx.stroke();

      }
      // Unmistakable Mythic yellow Time Slow vignette + clock dial + badge when ON
      if (window._slowOn && gLv("time_slow") > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);
        const sPct = 70 + Math.round(((Math.max(1, gLv("time_slow")) - 1) / 9) * 20);
        ctx.save();
        // 1) v640: ⚡ Golden-amber edge vignette — 0.05 단위 베이크 마스크 스프라이트 drawImage (매 프레임 createRadialGradient 0)
        const vigR = Math.hypot(VW, VH) * 0.56;
        const _pq = Math.round(pulse * 20) / 20;
        const _vInner = Math.min(VW, VH) * 0.24;
        const _vKey = "slowVig_" + _pq.toFixed(2) + "_" + Math.round(_vInner / vigR * 1000);
        const _vm = getRadialMaskSprite(_vKey, _vInner / vigR, [[0, "rgba(253,224,71,0)"], [0.7, `rgba(234,179,8,${(0.08 + _pq * 0.06).toFixed(3)})`], [1, `rgba(180,83,9,${(0.32 + _pq * 0.14).toFixed(3)})`]]);
        ctx.drawImage(_vm, VW * 0.5 - vigR, VH * 0.5 - vigR, vigR * 2, vigR * 2);
        // 2) Crisp pulsing Mythic gold frame border
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.58 + pulse * 0.30).toFixed(2)})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(0, 0, VW, VH);
        // 3) Subtle rotating clock dial around screen center
        const cx = VW * 0.5, cy = VH * 0.5, cr = Math.min(VW, VH) * 0.36;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.14 + pulse * 0.08).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.08 + pulse * 0.05).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(0, 0, cr - 8, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * (cr - 14), Math.sin(ang) * (cr - 14));
          ctx.lineTo(Math.cos(ang) * cr, Math.sin(ang) * cr);
          ctx.stroke();
        }
        const hAng = (now * 0.0008) - Math.PI * 0.5;
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.22 + pulse * 0.10).toFixed(3)})`;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(hAng) * cr * 0.72, Math.sin(hAng) * cr * 0.72); ctx.stroke();
        ctx.restore();
        // Big wide #slowBanner is shown right above HP bar in #hud
        ctx.restore();
      }

      // v577: 👥 인게임 우측 ● 동접 목록 — 일반·하드·랭크·집사 4모드 모두 표시 (v406 자녀 모드 숨김 가드 제거)
      //   우측 미니맵 바로 아래(mmX, mmY + mmSize + 6 · 폭 mmSize)에 공용 렌더러로 그림 — 집사 모드는 미니맵이 없어도 같은 자리(속도 버튼 아래)
      //   0명이면 그리지 않음 · 최대 8명 + '외 N명' · [모드] 필 + 닉네임
      try {
        if (typeof drawLivePlayersOverlay === "function") {
          window.__liveOverlayMeta = drawLivePlayersOverlay(ctx, mmX, mmY + mmSize + 6, mmSize);
        }
      } catch (e) {}

      // v406: 🐾 자녀 모드 — TOP 3 미니 랭킹 박스 완전 숨김 (일반·랭크는 기존 그대로) · v577 그대로 유지
      if (!isKidsModeActive()) {
        // In-game Left: Overall TOP 3 leaderboard (deduplicated: 1 personal-best per nickname!)
        const rawTop = (window._lastRanks || []).slice().sort(comparePlayRanks);
        const seenTop = new Set();
        const top3 = [];
        for (const r of rawTop) {
          const pn = (r && r.playerName ? String(r.playerName).trim() : "");
          if (pn && pn !== "익명") {
            if (seenTop.has(pn)) continue;
            seenTop.add(pn);
          }
          top3.push(r);
          if (top3.length >= 3) break;
        }
        if (top3.length) {
          // v629: 🏆 HUD가 두 줄로 접히는 기기에서 '일반 TOP 3' 제목이 골드 줄과 겹치지 않게 HUD 실제 하단 아래로 배치 (0.4초 스로틀 측정 캐시)
          if (now - _wsTop3HudAt > 400) {
            _wsTop3HudAt = now;
            const _hudM = document.getElementById("hud");
            _wsTop3HudBottom = _hudM ? ((_hudM.offsetTop || 0) + (_hudM.offsetHeight || 0)) : 0;
          }
          const tx = 10, ty = Math.max(108, Math.round(_wsTop3HudBottom) + 6), tw = 114;
          const th = 16 + top3.length * 14;
          ctx.save();
          ctx.fillStyle = "rgba(15, 23, 42, 0.68)";
          ctx.strokeStyle = "rgba(250, 204, 21, 0.42)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(tx, ty, tw, th, 7);
          else ctx.rect(tx, ty, tw, th);
          ctx.fill(); ctx.stroke();
          ctx.font = `900 9px "Noto Sans KR", sans-serif`;
          ctx.textAlign = "left";
          ctx.fillStyle = "#fde047";
          ctx.fillText(isRankedRun() ? "랭크 TOP 3" : isKidsModeActive() ? "집사 TOP 3" : isHardModeActive() ? "🔥 하드 TOP 3" : "일반 TOP 3", tx + 6, ty + 11);
          const meds = ["🥇", "🥈", "🥉"];
          ctx.font = `800 8.5px "Noto Sans KR", sans-serif`;
          top3.forEach((r, idx) => {
            const rawT = (r.playerName || "").trim();
            const isG = !rawT || rawT === "익명";
            const nm = isG ? "Guest" : String(rawT).slice(0, 5);
            const tm = `${Math.floor((r.time || 0) / 60)}:${String(Math.floor((r.time || 0) % 60)).padStart(2, "0")}`;
            ctx.fillStyle = isG ? "#94a3b8" : (idx === 0 ? "#fef08a" : (idx === 1 ? "#e2e8f0" : "#fdba74"));
            ctx.fillText(`${meds[idx]} ${nm}`, tx + 5, ty + 24 + idx * 14);
            ctx.textAlign = "right";
            ctx.fillStyle = "#cbd5e1";
            ctx.fillText(tm, tx + tw - 5, ty + 24 + idx * 14);
            ctx.textAlign = "left";
          });
          ctx.restore();
        }
      }

      // In-game Bottom-Left: Lineage-style read-only live global chat (last 3 lines!)
      const cMsgs = (window._chatMsgs || []).slice(-3);
      if (cMsgs.length) {
        const cw = Math.min(250, Math.round(VW * 0.66));
        const ch = 10 + cMsgs.length * 14;
        const cx = 8, cy = VH - 54 - ch - TICKER_CHAT_LIFT; // v387: lifted 20px for the dedicated gold ticker strip below
        ctx.save();
        ctx.fillStyle = "rgba(2, 6, 23, 0.48)";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(cx, cy, cw, ch, 6);
        else ctx.rect(cx, cy, cw, ch);
        ctx.fill();
        ctx.font = `800 9.5px "Noto Sans KR", sans-serif`;
        ctx.textAlign = "left";
        cMsgs.forEach((m, idx) => {
          const rawN = (m.nick || "").trim();
          const isGN = !rawN || rawN === "익명";
          const dispN = isGN ? "Guest" : rawN.slice(0, 7);
          const line = `${dispN}: ${String(m.msg || "").slice(0, 26)}`;
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = "rgba(0,0,0,0.85)";
          ctx.strokeText(line, cx + 6, cy + 14 + idx * 14);
          ctx.fillStyle = isGN ? "#94a3b8" : (idx === cMsgs.length - 1 ? "#ecfdf5" : "#cbd5e1");
          ctx.fillText(line, cx + 6, cy + 14 + idx * 14);
        });
        ctx.restore();
      }
      // v387: dedicated gold marquee ticker strip right underneath the 3-line chat (canvas · pointer-events none)
      try { drawTickerCanvas(ctx, VW, VH); } catch (e) {}
      ctx.restore();
    }
  }

  let lastT = performance.now();
  let gameSpeed = 1;
  let rankedSpeedOnly = false; // v590: 랭크(공정 모드)는 1.5× · 2×만 선택 가능(1×·3× 차단) — v581(1.5·2·3×)을 대체
  // v590: ⚡ 전 모드 3× 제거 — 일반/하드/집사/낚시 = 1× → 1.5× → 2× → 1× · 랭크 = 1.5× → 2× → 1.5×
  //   저장값 보정: 2× 초과(3× 등)는 2×로 클램프 · 랭크에서 1.5× 미만(1× 등)은 1.5×로 클램프
  const SPEED_CYCLE_NORMAL = [1, 1.5, 2];
  const SPEED_CYCLE_RANKED = [1.5, 2];
  function normalizeGameSpeed(sp, rankedOnly) {
    const n = Number(sp);
    if (!isFinite(n)) return rankedOnly ? 1.5 : 1;
    if (rankedOnly) return n < 1.5 ? 1.5 : (n > 2 ? 2 : (n === 1.5 ? 1.5 : 2));
    if (n <= 1) return 1;
    if (n === 1.5) return 1.5;
    return 2;
  }
  function nextGameSpeed(cur, rankedOnly) {
    const cyc = rankedOnly ? SPEED_CYCLE_RANKED : SPEED_CYCLE_NORMAL;
    const c = normalizeGameSpeed(cur, rankedOnly);
    return cyc[(cyc.indexOf(c) + 1) % cyc.length];
  }
  try { gameSpeed = normalizeGameSpeed(Number(localStorage.getItem("ws_speed_v1")), false); } catch (e) {}
  const speedBtnEl = document.getElementById("speedBtn");
  const syncSpeedBtn = () => {
    if (!speedBtnEl) return;
    gameSpeed = normalizeGameSpeed(gameSpeed, rankedSpeedOnly); // v590: 랭크 외 3×→2× · 랭크 1×→1.5× / 3×→2× 보정
    speedBtnEl.removeAttribute("aria-disabled");
    speedBtnEl.style.cursor = "pointer";
    speedBtnEl.style.opacity = "1";
    speedBtnEl.style.color = "#fef08a";
    speedBtnEl.textContent = gameSpeed === 2 ? "🔥 2×" : gameSpeed === 1.5 ? "⏩ 1.5×" : "⏩ 1×";
    speedBtnEl.style.background = gameSpeed === 2 ? "rgba(185,28,28,0.95)" : gameSpeed === 1.5 ? "rgba(180,83,9,0.95)" : "rgba(15,23,42,0.92)";
    speedBtnEl.style.borderColor = gameSpeed === 2 ? "#fca5a5" : gameSpeed === 1.5 ? "#fde047" : "rgba(250,204,21,0.88)";
    speedBtnEl.style.boxShadow = gameSpeed === 2 ? "0 0 14px rgba(239,68,68,0.75)" : gameSpeed === 1.5 ? "0 0 12px rgba(250,204,21,0.6)" : "0 4px 12px rgba(0,0,0,0.55)";
  };
  function cycleGameSpeed() {
    gameSpeed = nextGameSpeed(gameSpeed, rankedSpeedOnly);
    try { localStorage.setItem("ws_speed_v1", String(gameSpeed)); } catch (er) {}
    syncSpeedBtn();
    return gameSpeed;
  }
  syncSpeedBtn();
  if (speedBtnEl) {
    speedBtnEl.addEventListener("pointerdown", e => {
      e.preventDefault(); e.stopPropagation();
      // v590: 랭크는 1.5 → 2 → 1.5 · 일반/하드/집사/낚시는 1 → 1.5 → 2 → 1 (3× 없음)
      cycleGameSpeed();
    });
  }
  let hudClock = 0;
  // v628: ⚡ 렌더 경량화 상태 — 비플레이(로비·모달) 중 캔버스 재그리기 생략 · speedBtn 스타일 캐시
  let _wsSpdBtnSig = "";
  let _wsTop3HudBottom = 0, _wsTop3HudAt = -1e9; // v629: 🏆 TOP 3 박스 y 계산용 HUD 하단 캐시
  let _wsSkipDrawMode = null;
  let _wsDrawCount = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    try {
      try { tickerTick(); } catch (e) {}
      try { syncBgm(); } catch (e) {} // v402: 자녀 모드 BGM은 play 상태에서만 재생 · pause/result/title/모드전환 시 즉시 정지
      // v611: 🛡️ 복귀 1.0초 그레이스 — 모달/일시정지 → play 전이 감지 (중앙 1곳 · 개별 모달 핸들러 무수정)
      if (_prevPlayMode !== mode) {
        if (mode === "play" && _prevPlayMode !== "title" && _prevPlayMode !== "result" && _prevPlayMode !== "gameover" && _prevPlayMode !== "dying" && _prevPlayMode !== "clearing" && _prevPlayMode !== "" && elapsed > 0.2) {
          const _pauseResume = _prevPlayMode === "pause";
          // pause(수동 일시정지) 는 5초에 1번만 · level/tali/기타 오버레이는 항상 1.0초
          // v619: 🛡️ 복귀 1초 멈춤 토글 — OFF(기본)면 그레이스 미지급(즉시 부드럽게 복귀) · ON 일 때만 기존 v616 연출
          if (isResumeGraceOn() && (!_pauseResume || (now - _lastPauseGraceAt) >= 5000)) {
            _resumeGraceT = 1.0;
            if (_pauseResume) _lastPauseGraceAt = now;
          }
        }
        _prevPlayMode = mode;
        try { syncPerfBodyClasses(); } catch (e) {} // v628: ⚡ mode 전이 → body.ws-in-game 갱신 (로비 숨김 시 로비 애니메이션 일시정지)
      }
      if (mode === "dying") {
        dyingTimer -= dt;
        if (shake > 0) shake = Math.max(0, shake - dt * 16);
        if (dyingTimer <= 0) {
          dyingTimer = 0;
          finishGame(false);
        }
      } else if (mode === "clearing") {
        clearingTimer -= dt;
        if (shake > 0) shake = Math.max(0, shake - dt * 16);
        if (clearingTimer <= 0) {
          clearingTimer = 0;
          finishGame(true);
        }
      } else if (mode === "play") {
        if (_resumeGraceT > 0) {
          // v611: 🛡️ 복귀 1.0초 그레이스 — 실시간 dt 로만 감소 (gameSpeed 미적용) · update() 생략으로 몹·탄·스폰·피해·쿨·게임시계(elapsed) 완전 정지 · draw() 는 계속
          _resumeGraceT = Math.max(0, _resumeGraceT - dt);
        } else {
        const subSteps = gameSpeed === 1 ? 1 : 2; // v590: 1×=1 · 1.5×=2(0.75dt) · 2×=2(1dt) — 3× 없음
        const subDt = (dt * gameSpeed) / subSteps;
        for (let step = 0; step < subSteps; step++) {
          if (mode !== "play") break;
          update(subDt);
        }
        hudClock += dt;
        if (hudClock >= 0.09) { hudClock = 0; syncHUD(); }
        }
      }
      // v628: ⚡ 비(非)플레이 상태(로비·레벨업·일시정지·결과 등)는 정지 화면이므로 캔버스 재그리기 생략 — 전이/리사이즈 때 1회만
      if (mode === "play" || mode === "dying" || mode === "clearing") {
        _wsSkipDrawMode = null;
        _wsCanvasDirty = false;
        draw(now);
        _wsDrawCount++;
      } else if (_wsCanvasDirty || _wsSkipDrawMode !== mode) {
        _wsSkipDrawMode = mode;
        _wsCanvasDirty = false;
        draw(now);
        _wsDrawCount++;
      }
    } catch (err) {
      console.error("loop error:", err);
      try { ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0); } catch (e) {}
    }
    requestAnimationFrame(loop);
  }
