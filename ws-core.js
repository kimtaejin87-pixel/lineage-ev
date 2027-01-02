/*! ws-core.js — v461 · wizard-survivor.html 에서 원본 순서 그대로 분리한 클래식 스크립트 (전역 스코프 공유 · 동작 무변경)
 *    소스 구간: wizard-survivor.html v460 원본 3916–7716행
 *    내용: 코어: 초기화·KO/EN i18n·캐릭터/스킨·버튼 클릭 집계·강제 새로고침·자녀 모드 플래그·제로백 상수·실시간 플레이중/대기실 프레즌스·대전대기 캐시·주간 보상 안내·직소 런처·공유 보상·랭킹 비교/주간 보상·컬렉션 랭킹·층별 헬퍼·득템 출처 배지·자녀 스킬/보스/BGM·UI SFX·터치 스파크·런 텔레메트리 카운터·영구 골드/스킬트리 클라우드 저장·일반/랭크 규칙·보호소 데이터/공개 스냅샷
 */
  // === v530: 🐠 수족관 컬렉션 옵션 '피해반사' — 단일 상수 블록 (수치/방식 조정은 이 4줄만 바꾸면 전부 반영) ===
  //   적용: 일반 · 일반 8-14 · 집사 모드 / 랭크(공정 모드)에서는 isMetaBonusDisabled() 로 0% 완전 차단
  //   풀컬렉(물고기 24 + 장식 10 = 34종) = 34 × 0.001 = 0.034 = 3.4% 반사 확률
  const AQ_REFLECT_PER_FISH = 0.001;   // 물고기 1종당 피해반사 확률 (+0.1%)
  const AQ_REFLECT_PER_ITEM = 0.001;   // 수족관 장식 1종당 피해반사 확률 (+0.1%)
  const AQ_REFLECT_MODE = "chance_instant"; // 피격 시 확률 발동 → 공격자 즉사 (보스는 안전한 소량 피해)
  const AQ_REFLECT_BOSS_DMG = 5;       // 보스 반사 피해 (안전한 소량 고정 피해)
  const AQ_REFLECT_STATUS_LABEL = "피해반사"; // 표시용 명칭 (KO)
  const RANK_KEY = "wizard_survivor_top5_v2";
  const RANK_KEY_RANKED = "wizard_survivor_top5_ranked_v1";
  const RANK_KEY_KIDS = "wizard_survivor_top5_kids_v1"; // v402: 🐾 자녀 모드 전용 랭킹 (일반·랭크와 완전 분리)
  const RANK_KEY_HARD = "wizard_survivor_top5_hard_v1"; // v472: 🔥 하드(불지옥) 전용 랭킹 (일반·랭크·집사와 완전 분리)
  const RANK_KEY_FISHING = "wizard_survivor_top5_fishing_v1"; // v533: 🎣 낚시 모드 주간 랭킹 로컬 캐시 (/weekly_ranks_fishing)

  // === v472: 🔥 하드(불지옥) · 🛡️ 꿀밍(성기사) 테섭 스위치 — 이 두 줄만 false 로 바꾸면 전 유저 즉시 오픈! ===
  //   false 가 되면 꿀밍은 10,000,000G 영구 해금, 하드는 일반 1회 클리어 시 해금으로 자연 전환된다.
  const HARD_MODE_ADMIN_ONLY = false;  // v485: 🔥 하드(불지옥) 전 유저 정식 오픈 — 일반 1회 클리어 시 해금 (기존 소급 해금 로직 유지)
  const HARD_MODE_MAINTENANCE = false;  // v519: 🔓 일반 8-14 정식 오픈 — 점검 해제 · 일반 1-7 클리어자(normalCleared)만 입장 가능 (미클리어자 잠금 유지 · 기존 normalCleared/hardCleared·weekly_ranks_hard 무변경)
  const PALADIN_ADMIN_ONLY = false;    // v485: 🛡️ 꿀밍(성기사) 전 유저 정식 오픈
  const PALADIN_FREE_UNLOCK = true;    // v498: 🔓 꿀밍(성기사) 골드 해금 제거 — 전 유저 무료 즉시 오픈 (기존 unlockedChars 세이브 필드는 호환 유지)
  const PALADIN_PRICE = PALADIN_FREE_UNLOCK ? 0 : 10000000; // v498: 무료 오픈 시 0 (기존 10,000,000G 해금가)
  const RANK_EXCLUDED_NICKS = ["관리자", "요로시쿠"]; // v472: 랭킹 제출(업로드) 제외 · v491: 관리자 계정 추가 (요로시쿠도 안전하게 제외 유지!) — 로컬 플레이·테스트 기록·클리어 판정은 정상!
  const V472_ADMIN_NICKS = ["관리자"]; // v491: 관리자 계정으로 전환 (테섭 오픈 시 관리자 전용)
  function isRankExcludedNick(nick) {
    const n = String(nick == null ? "" : nick).trim().toLowerCase();
    if (!n) return false;
    return RANK_EXCLUDED_NICKS.some(x => String(x).trim().toLowerCase() === n);
  }
  function isV472Admin() {
    try {
      const nick = (typeof getPlayerName === "function" ? getPlayerName() : "").trim();
      return !!nick && V472_ADMIN_NICKS.indexOf(nick) !== -1;
    } catch (e) { return false; }
  }
  // 🔥 하드(불지옥) 모드 진입 가능 여부
  function isHardModeAdmin() { return isV472Admin(); }
  // v520: 게스트/익명/빈 닉네임 판별 — 이런 닉네임은 랭킹 기록으로 일반 1-7 클리어(8-14 해금)를 인정하지 않는다
  function isGuestOrAnonNick(nick) {
    const n = String(nick == null ? "" : nick).trim().toLowerCase();
    return !n || n === "익명" || n === "guest" || n === "게스트";
  }
  // v472 steering: 기존 일반 랭킹 기록에 본인 닉네임의 클리어(clear===1/cleared===true)가 있으면 자동으로 normalCleared 인정 (소급 해금)
  // v520: '본인 닉네임'과 정확히 일치하는 '일반 1-7' 클리어 기록만 인정 — 게스트/익명/빈 닉네임 · 남의 기록 · 8-14(하드) 기록은 제외
  function findNormalClearRecordFromRanks() {
    try {
      const myNick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
      if (isGuestOrAnonNick(myNick)) return null;
      const pools = [];
      try { if (window._weeklyRanks && Array.isArray(window._weeklyRanks.normal)) pools.push(window._weeklyRanks.normal); } catch (e) {}
      try { const lr = loadRanks("normal"); if (Array.isArray(lr)) pools.push(lr); } catch (e) {}
      for (const pool of pools) {
        for (const r of pool) {
          if (!r) continue;
          const pn = String(r.playerName || "").trim();
          if (pn !== myNick) continue;
          const cleared = r.clear === 1 || r.clear === true || r.clear === "1" || r.cleared === true || r.cleared === 1 || r.finalKilled === true;
          if (cleared && !rankIsHardEntry(r)) return r; // v519: 일반 8-14(하드) 클리어는 일반 1-7 클리어로 인정하지 않음
        }
      }
    } catch (e) {}
    return null;
  }
  function syncNormalClearedFlag() {
    try {
      if (!meta) return false;
      if (meta.normalCleared === true) return true;
      // v520: 랭킹 기록으로 세팅되는 경우에도 본인 닉네임(게스트/익명/빈 값 제외)의 일반 1-7 클리어만 인정
      const rec = findNormalClearRecordFromRanks();
      if (rec) {
        meta.normalCleared = true;
        try { saveMetaLocal(); } catch (e) {}
        try { if (typeof pushMetaToCloud === "function") pushMetaToCloud(); } catch (e) {}
        return true;
      }
    } catch (e) {}
    return false;
  }
  function isHardModeUnlockedByClear() {
    if (HARD_MODE_ADMIN_ONLY && isHardModeAdmin()) return true;
    try { if (meta && meta.normalCleared === true) return true; } catch (e) {}
    try { if (syncNormalClearedFlag()) return true; } catch (e) {}
    // v520 hotfix: 전체 랭킹(loadRanks("normal"))의 남의 클리어 기록으로 전원(게스트 포함) 해금되던 버그 제거 —
    //       랭킹 기반 소급 해금은 위 syncNormalClearedFlag() → findNormalClearRecordFromRanks()(본인 닉네임만) 경로로만.
    return false;
  }
  function isHardModeMaintenance() { return HARD_MODE_MAINTENANCE === true; }
  function isHardModeAllowed() {
    if (HARD_MODE_MAINTENANCE) return false; // v488: 🔧 점검 중 — 전원(관리자 포함) 입장 전면 차단
    if (HARD_MODE_ADMIN_ONLY && isHardModeAdmin()) return true;
    if (HARD_MODE_ADMIN_ONLY) return false;
    return isHardModeUnlockedByClear();
  }
  function isHardModeSoonLock() { return HARD_MODE_ADMIN_ONLY && !isHardModeAdmin(); }
  // 🛡️ 꿀밍(성기사) 선택·해금 가능 여부
  function isPaladinAdmin() { return isV472Admin(); }
  function isPaladinUnlocked() {
    if (PALADIN_ADMIN_ONLY && isPaladinAdmin()) return true;
    if (PALADIN_FREE_UNLOCK) return true; // v498: 무료 오픈 — 게스트·일반·골드 0원도 즉시 해금
    try { return !!(meta && meta.unlockedChars && meta.unlockedChars.paladin); } catch (e) { return false; }
  }
  function isPaladinSelectable() {
    if (PALADIN_ADMIN_ONLY && isPaladinAdmin()) return true;
    if (PALADIN_ADMIN_ONLY) return false;
    if (PALADIN_FREE_UNLOCK) return true; // v498: 무료 오픈 — 전 유저 즉시 선택 가능
    return isPaladinUnlocked();
  }
  function isPaladinSoonLock() { return PALADIN_ADMIN_ONLY && !isPaladinAdmin(); }
  function unlockPaladin() { // v498: PALADIN_FREE_UNLOCK 시 골드 차감 없이 즉시 true (기존 10,000,000G 해금 로직은 플래그 off 시 유지)
    if ((PALADIN_ADMIN_ONLY && isPaladinAdmin()) || isPaladinUnlocked()) return true;
    if (PALADIN_ADMIN_ONLY) return false;
    if (PALADIN_FREE_UNLOCK) return true;
    const g = Math.max(0, Math.floor(Number(meta.gold) || 0));
    if (g < PALADIN_PRICE) return false;
    meta.gold = g - PALADIN_PRICE;
    if (!meta.unlockedChars || typeof meta.unlockedChars !== "object") meta.unlockedChars = {};
    meta.unlockedChars.paladin = true;
    saveMetaLocal();
    try { if (typeof pushMetaToCloud === "function") pushMetaToCloud(); } catch (e) {}
    return true;
  }
  const isPaladinChar = () => selectedCharId === "paladin";
  const PALADIN_WARD_RADIUS = 190; // v473: 🛡️ 신성한 결계 반경 190px (v472 150px → 상향)
  const PALADIN_WARD_SLOW = 0.35;  // v568: 기존 ×0.40(실제 60% 감속) → ×0.35(실제 65% 감속) +5%p 버프 · 이전 UI "40% 슬로우"는 속도 배수 표기 혼선이었음 (v483 ×0.40 · v473 ×0.50)
  const PALADIN_DMG_TAKEN_MUL = 0.70; // v624: 🛡️ 꿀밍 저거너트 — 받는 데미지 -30% (v481 -20% → v533 -25% → v561 -30% → v568 버프 → v624 -30%)
  const PALADIN_BASE_RANGE = 130;  // v574: 기본 사거리 130px (v474 120px → v568 125px → v574 상향 · 마법사 3캐릭 320px 유지, v497 340→320)
  // v485: 🛡️ 꿀밍(성기사) 기본 스탯 — 기본 최대 체력 10(3+7) · 기본 재생 +0.1/초 · 이동속도 -40%(×0.60, v568) · 시전 간격 ×1.5385(시속 -35%, v568) · 체인 사거리 135px
  const PALADIN_BASE_HP_BONUS = 7;   // v476: 법사 3 대비 +7 → 기본 최대 체력 10 (기존 +2 → +7)
  const PALADIN_BASE_REGEN = 0.10;   // v483: 기본 체력 재생 +0.1/초 (메디테이션·보호소 재생에 합산)
  const PALADIN_MOVE_MUL = 0.60;     // v568: 이동속도 -40% (holy_walk·신발·스킬트리 배수 계산 후 마지막에 ×0.60 · v481 ×0.50)
  const PALADIN_CAST_INTERVAL_MUL = +(1 / 0.65).toFixed(4); // v568: 시전 속도 -35% = 공격 간격 ×1.5385 (v485 -40% ×1.6667) (마법사 3캐릭·집사 모드 1)
  const PALADIN_CHAIN_RANGE = 135;  // v481: 체인 홀리 스피어 번짐 사거리 270px → 절반 135px (마법사 3캐릭·집사 모드 270px)
  // === v474: 🛡️ 꿀밍(성기사) 전용 리워크 수치 (마법사 3캐릭·집사 모드 100% 무변경) ===
  const PALADIN_REPEL_INTERVAL = 0.5;   // Lv.40 전설 '성광의 반발' — 결계 안 0.5초마다 판정
  const PALADIN_REPEL_RADIUS = 160;     // v478: 일반 몹 넉백 거리 160px (기존 110px → 상향)
  const PALADIN_REPEL_KBCD = 3.0;       // 재넉백 쿨 3초 (m.kbCd)
  const PALADIN_REPEL_BOSS_PER_LV = 0.4; // 보스 고정 성광 피해 = lv × 0.4 (Lv.1 0.4 → Lv.20 8.0 · × 파괴의 가호)
  const PALADIN_BARRIER_RECHARGE = 3.0; // v568: Lv.50 신화 '성광의 장벽' — 최대 1+lv개 · 개당 3초 자동 복구 (v474 5초 → v568 3초)
  const PALADIN_PHANTOM_DUR = 8.0;      // Lv.70 유일 '빛의 환영' — 8초 지속
  const PALADIN_PHANTOM_EVADE = 0.40;   // 회피율 +40% (v481)
  const PALADIN_PHANTOM_EVADE_CAP = 0.85; // 회피율 상한 85%
  const PALADIN_PHANTOM_CD = 110;       // 쿨 110초 (쿨감 적용 · v481)
  const PALADIN_REPEL_FLASH = 0.42;     // 반발 발동 순간 결계 금빛 충격파 플래시 지속(연출)
  // === v572: 🛡️ '성광의 반발' 물리 넉백(0.28초 ease-out) · 날아간 궤적 연출 상수 ===
  const PALADIN_REPEL_KB_DUR = 0.28;      // 물리 넉백 지속(초) — ∫ speed·(1−t/T) dt = 160px (순간이동 제거)
  const PALADIN_REPEL_TRAIL_STEP = 0.03;  // 날아간 궤적 잔상 방출 간격(초)
  const PALADIN_REPEL_TRAIL_LIFE = 0.32;  // 궤적 잔상 페이드아웃(초)
  const PALADIN_REPEL_TRAIL_MAX = 120;    // 궤적 잔상 최대 개수 상한
  const PALADIN_REPEL_TXT_MAX = 2;        // 0.5초 틱당 금빛 '반발!' 텍스트 최대 개수
  const PALADIN_BARRIER_FLASH = 0.5;    // 장벽 탄막 소멸 순간 결계 테두리 반짝임 지속(연출)

  // === v583: 🪶 신캐 '녹(nok)' 1차 플레이테스트 빌드 — 관리자/테스트 계정 베타 오픈 ===
  //   ★ v597: 🪶 신캐 '녹(nok)' 정식 무료 출시 — NOK_BETA_ADMIN_ONLY = false → 전 유저 선택·플레이 가능
  //   ★ (이전 v583~v596 베타: 관리자 · 요로시쿠 · 개빡고수 테스트 계정 3개만 가능)
  //   ★ isCharComingSoon / isNokSelectable / isNokSoonLock 이 이 한 줄로 전 유저 오픈 상태가 된다
  const NOK_BETA_ADMIN_ONLY = false;
  const NOK_BETA_ADMIN_NICKS = ["관리자", "요로시쿠", "개빡고수"];
  // 확정 사양 (v583)
  const NOK_BASE_RANGE = 350;        // 원거리 기본 사거리 350px
  const NOK_MOVE_MUL = 1.00;         // v593: 이동속도 +20% → 0% (기본과 동일 · 법사 3인·꿀밍 무변경)
  const NOK_MIN_SHOTS = 3;           // v589: 🪶 깃털 부채 발사 수 3발 고정 (Lv.1~Lv.8 랜덤 없음)
  const NOK_MAX_TARGETS = 3;         // v589: 🪶 깃털 부채 최대 3발 고정 (사거리 내 적이 모자라면 가까운 적에게 여러 발)
  const NOK_FEATHER_STACK_MAX = 5;   // 깃털 5스택 도달 시 증발 (스택 0 리셋 + HP -1)
  const NOK_FEATHER_SPEED = 560;     // 깃털 비행 속도(px/s)
  const NOK_BOSS_DMG = 0.3;          // 보스: 스택 없이 깃털 1발당 고정 0.3 데미지 (× 파괴의 가호)
  const NOK_SIG_BASE_CD = 10;        // v636: 특수 '깃털 스텝' 기본 쿨타임 10초 (v604 8초 → v636 10초 · 아이오니아 ×0.70 → 7초)
  const NOK_DASH_DIST = 180;         // 깃털 스텝 이동 거리 180px
  const NOK_DASH_DUR = 0.20;         // ease-out 슬라이드 지속(약 0.18~0.22초)
  const NOK_DASH_INVULN = 0.6;       // 무적 시간 0.6초 (피격·탄막 완전 무적)
  const NOK_DASH_TRAIL_LIFE = 0.36;  // 대쉬 깃털 잔상 페이드아웃(초)
  const NOK_DASH_TRAIL_MAX = 40;     // 대쉬 잔상 최대 개수 상한
  // === v586: 🪶 녹(nok) 15종 스킬 개편 — 기본 스펙 + 전용 8종 수치 (다른 4캐릭·자녀 모드 100% 무변경) ===
  const NOK_BASE_HP_BONUS = 0;       // v593: 초기 체력 2 → 3 (장비·판금 장화 보너스는 그대로 가산)
  const NOK_DMG_TAKEN_MUL = 1.5;     // v636: 🪶 녹 받는 데미지 +50% (v598 1.2 → v599 1.5 → v624 1.4 → v636 1.5 · 꿀밍 0.70배의 반대 컨셉)
  const LIB_DMG_TAKEN_MUL = 1.2;     // v599: 📚 분주한도서관(lib) 받는 데미지 1.2배 (자녀 모드 제외 · 일반/하드/랭크) — 꿀밍 0.70 · 애 0.90 · 권진아 0.90 · 도서관 1.2 · 녹 1.5
  const AE_DMG_TAKEN_MUL = 0.90;     // v619: 🛡️ 애(ae) 받는 데미지 10% 감소 (×0.90 · 자녀 모드 제외 · 일반/하드/랭크) — 꿀밍 0.70 · 애 0.90 · 권진아 0.90 · 도서관 1.2 · 녹 1.5
  const KWON_DMG_TAKEN_MUL = 0.90;   // v624: ⏱️ 권진아(kwon) 받는 데미지 10% 감소 (×0.90 · 자녀 모드 제외 · 일반/하드/랭크)
  const NOK_ASPD_MUL = 1.76;         // v614: 기본 공격(시전) 속도 +60% → +76% (castInterval() ÷ 1.76)
  const NOK_STORM_CD_MAX = 30;       // 깃털 폭풍 기본 쿨 30초 (Lv.1) → Lv.21 10초
  const NOK_STORM_CD_MIN = 10;       // 깃털 폭풍 최소 쿨 10초
  const NOK_STORM_MAX_LV = 21;       // 깃털 폭풍 최대 레벨 (Lv.1 30초 · 레벨당 -1초)
  const NOK_CHAIN_MIN = 3;           // 흩날리는 깃털 연쇄 최소 인원 (Lv.1)
  const NOK_CHAIN_MAX = 33;          // 흩날리는 깃털 연쇄 최대 인원 (Lv.50)
  const NOK_CHAIN_RANGE = 270;       // 흩날리는 깃털 연쇄 탐색 반경(px · 마법사 체인과 동일)
  const NOK_THORN_TICK = 0.2;        // 깃털 가시 장판 스택 틱 간격(초)
  const NOK_RECALL_CD = 50;          // 깃털 거두기 쿨타임(초 · 쿨감 적용 · 수동 전용)
  const NOK_RECALL_HEAL_BASE = 0.004; // v614: 🪶 깃털 거두기 초기 회복량 — 깃털 1개당 = 0.004 + 0.001 × Lv (Lv.1 0.005 · Lv.10 0.014 · Lv.20 0.024)
  const NOK_RECALL_HEAL_PER_LV = 0.001; // 깃털 1개당 체력 회복 = 0.001 × Lv (Lv.20 → 0.020)
  const NOK_SNARE_CD = 50;           // 날개 올가미 쿨타임(초 · 쿨감 적용 · HP 소모 없음)
  const NOK_SNARE_DUR_MIN = 1.0;     // 날개 올가미 Lv.1 속박 1.0초
  const NOK_SNARE_DUR_MAX = 2.0;     // 날개 올가미 Lv.10 속박 2.0초
  const NOK_SNARE_RADIUS = 600;      // 깃털 실이 퍼지는 최대 반경(px · 거의 맵 전체)
  const NOK_SNARE_EXPAND = 0.85;     // 깃털 실이 최대 반경까지 퍼지는 시간(초 · 약간 느리게)
  const NOK_SNARE_FADE = 0.45;       // 파동이 퍼진 뒤 잔상이 사라지는 시간(초)
  const NOK_GALE_CD = 60;            // v636: 바람의 질주 쿨타임(초 · 쿨감 적용 · 50 → 60)
  const NOK_GALE_DUR = 3.0;          // 바람의 질주 무적 + 2배속 지속(초)
  const NOK_GALE_SPEED_MUL = 2.0;    // 바람의 질주 이동속도 배수
  const NOK_PLUME_CD = 80;           // v636: 시조의 깃 쿨타임(초 · 쿨감 적용 · 60 → 80)
  const NOK_PLUME_DUR = 10.0;        // 시조의 깃 지속(초)
  const NOK_PLUME_STACKS = 5;        // 시조의 깃 1회 적중 시 깃털 스택 (+5 → 일반/하드 몹 즉시 증발)
  const NOK_PLUME_BOSS_MUL = 5;      // 시조의 깃 보스 피해 = 0.3 × 5 = 1.5 (× 파괴의 가호)
  const WIZARD_BASE_RANGE = 310;     // v583: 법사 3인(분주한도서관·권진아·애) 기본 사거리 320 → 310px (꿀밍 130px 무변경)
  // === v585: 🪶 녹 부채춤 3포즈 순환 ===
  const NOK_POSE_KEYS = ["nokCast", "nokCast2", "nokCast3"]; // 0=cast1 · 1=cast2 · 2=cast3 (castNokAttack 발사마다 +1)
  const NOK_POSE_REF_H = 224;        // 포즈 스프라이트 공통 기준 높이(px) — cast3 처럼 캔버스가 높아도 몸통 스케일·바닥선 동일
  // === v632: ⚔️ 기본 캐릭터 4인(꿀밍·권진아·애·분주한도서관) 3포즈 공격 모션 순환 ===
  const CHAR_POSE_KEYS = {
    paladin: ["paladinCast", "paladinCast2", "paladinCast3"], // 꿀밍 — cast1(찌르기) → cast2(창 들어올리기) → cast3(대각 내려베기)
    kwon: ["kwonCast", "kwonCast2", "kwonCast3"],             // 권진아 — cast1 → cast2(지팡이 들어올리기) → cast3(휘두르기)
    ae: ["aeCast", "aeCast2", "aeCast3"],                     // 애 — cast1 → cast2(지팡이 시전) → cast3(방어막 전개)
    lib: ["wizCast", "wizCast2", "wizCast3"],                 // 분주한도서관 — cast1 → cast2(지팡이 들어올리기) → cast3(내려 휘두르기)
    nok: ["nokCast", "nokCast2", "nokCast3"],                 // 녹 — 기존 부채춤 3포즈 그대로 (nokPoseIdx · v585 동작 유지)
  };
  const CHAR_POSE_REF_H = 224;       // v632: 포즈 스프라이트 공통 기준 높이(px) — 캔버스가 224보다 높아도(머리 위 무기·글로우) natH/224 균일 스케일로 몸통 크기·바닥선 유지
  // === v633: 🪶 녹 스킨별 3포즈 부채춤 순환 (기본 녹과 동일한 cast1 → cast2 → cast3 · nokPoseIdx 공유) ===
  // 키 = 캐릭터id + "_" + 스킨id → [cast1, cast2, cast3] 키 이름. 여기에 스킨을 추가하면 draw() 가 자동으로 3포즈 순환시킨다.
  const SKIN_POSE_KEYS = {
    nok_hanbok: ["nokHanbokCast", "nokHanbokCast2", "nokHanbokCast3"], // 녹 청옥 한복 — v633: cast2 · cast3 추가
    nok_swim: ["nokSwimCast", "nokSwimCast2", "nokSwimCast3"],         // 녹 에메랄드 수영복 — v633: cast2 · cast3 추가
    nok_phantom: ["nokPhantomCast", "nokPhantomCast2", "nokPhantomCast3"], // v642: 🎩 녹 '괴도 턱시도' 3포즈 부채춤 — cast1 → cast2 → cast3
    // === v634: 🛡️ 꿀밍(성기사) 전체 공개 스킨 8종 — 기본 꿀밍과 동일한 3포즈 순환 (cast1 → cast2 → cast3 · charPoseIdx 공유 · 숨김 catbutler 제외) ===
    paladin_santa: ["paladinSantaCast", "paladinSantaCast2", "paladinSantaCast3"],         // 산타 복장
    paladin_beggar: ["paladinBeggarCast", "paladinBeggarCast2", "paladinBeggarCast3"],     // 거지 성기사
    paladin_pajama: ["paladinPajamaCast", "paladinPajamaCast2", "paladinPajamaCast3"],     // 파자마
    paladin_school: ["paladinSchoolCast", "paladinSchoolCast2", "paladinSchoolCast3"],     // 교복
    paladin_hanbok: ["paladinHanbokCast", "paladinHanbokCast2", "paladinHanbokCast3"],     // 한복
    paladin_fishing: ["paladinFishingCast", "paladinFishingCast2", "paladinFishingCast3"], // 낚시꾼
    paladin_quokka: ["paladinQuokkaCast", "paladinQuokkaCast2", "paladinQuokkaCast3"],     // 막구 쿼카 인형탈
    paladin_swim: ["paladinSwimCast", "paladinSwimCast2", "paladinSwimCast3"],             // 네이비 수영복
    // === v635: ⏱️ 권진아 전체 스킨 8종 — 기본 권진아와 동일한 3포즈 순환 (cast1 → cast2 → cast3 · charPoseIdx 공유) ===
    kwon_santa: ["kwonSantaCast", "kwonSantaCast2", "kwonSantaCast3"],         // 산타 복장
    kwon_beggar: ["kwonBeggarCast", "kwonBeggarCast2", "kwonBeggarCast3"],     // 각설이 사제
    kwon_pajama: ["kwonPajamaCast", "kwonPajamaCast2", "kwonPajamaCast3"],     // 토끼 파자마
    kwon_school: ["kwonSchoolCast", "kwonSchoolCast2", "kwonSchoolCast3"],     // 세일러 교복
    kwon_hanbok: ["kwonHanbokCast", "kwonHanbokCast2", "kwonHanbokCast3"],     // 궁중 아씨 한복
    kwon_swim: ["kwonSwimCast", "kwonSwimCast2", "kwonSwimCast3"],             // 버건디 수영복
    kwon_catbutler: ["kwonCatbutlerCast", "kwonCatbutlerCast2", "kwonCatbutlerCast3"], // 고양이 집사
    kwon_quokka: ["kwonQuokkaCast", "kwonQuokkaCast2", "kwonQuokkaCast3"],     // 막구 쿼카 인형탈
    // === v637: 🛡️ 애 전체 스킨 8종 — 기본 애와 동일한 3포즈 순환 (cast1 → cast2 → cast3 · charPoseIdx 공유) ===
    ae_santa: ["aeSantaCast", "aeSantaCast2", "aeSantaCast3"],         // 산타 복장
    ae_beggar: ["aeBeggarCast", "aeBeggarCast2", "aeBeggarCast3"],     // 꼬마 각설이
    ae_pajama: ["aePajamaCast", "aePajamaCast2", "aePajamaCast3"],     // 곰돌이 파자마
    ae_school: ["aeSchoolCast", "aeSchoolCast2", "aeSchoolCast3"],     // 꼬마 학생복
    ae_hanbok: ["aeHanbokCast", "aeHanbokCast2", "aeHanbokCast3"],     // 색동 한복
    ae_swim: ["aeSwimCast", "aeSwimCast2", "aeSwimCast3"],             // 오리튜브 바캉스
    ae_catbutler: ["aeCatbutlerCast", "aeCatbutlerCast2", "aeCatbutlerCast3"], // 고양이 집사
    ae_quokka: ["aeQuokkaCast", "aeQuokkaCast2", "aeQuokkaCast3"],     // 막구 쿼카 인형탈
    // === v638: 📚 분주한도서관(도서관) 전체 스킨 9종 — 기본 도서관과 동일한 3포즈 순환 (cast1 → cast2 → cast3 · charPoseIdx 공유) ===
    lib_santa: ["wizSantaCast", "wizSantaCast2", "wizSantaCast3"],           // 산타 복장
    lib_beggar: ["wizBeggarCast", "wizBeggarCast2", "wizBeggarCast3"],       // 거지 마법사
    lib_pajama: ["wizPajamaCast", "wizPajamaCast2", "wizPajamaCast3"],       // 별빛 파자마
    lib_school: ["wizSchoolCast", "wizSchoolCast2", "wizSchoolCast3"],       // 블레이저 교복
    lib_hanbok: ["wizHanbokCast", "wizHanbokCast2", "wizHanbokCast3"],       // 갓 선비 도포
    lib_swim: ["wizSwimCast", "wizSwimCast2", "wizSwimCast3"],               // 블랙 수영복
    lib_catbutler: ["wizCatbutlerCast", "wizCatbutlerCast2", "wizCatbutlerCast3"], // 고양이 집사
    lib_phantom: ["wizPhantomCast", "wizPhantomCast2", "wizPhantomCast3"],   // 괴도 턱시도
    lib_quokka: ["wizQuokkaCast", "wizQuokkaCast2", "wizQuokkaCast3"],       // 막구 쿼카 인형탈
  };
  function isNokBetaAdmin() {
    try {
      const nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
      return !!nick && NOK_BETA_ADMIN_NICKS.indexOf(nick) !== -1;
    } catch (e) { return false; }
  }
  function isNokSelectable() { return !NOK_BETA_ADMIN_ONLY || isNokBetaAdmin(); }
  function isNokSoonLock() { return NOK_BETA_ADMIN_ONLY && !isNokBetaAdmin(); }
  // 녹은 베타 플래그에 따라 동적으로 '출시 예정' 잠금이 갈린다 (다른 캐릭터의 comingSoon 은 그대로)
  function isCharComingSoon(c) { return !!(c && (c.id === "nok" ? isNokSoonLock() : c.comingSoon)); }
  const isNokChar = () => selectedCharId === "nok";
  const isLibChar = () => selectedCharId === "lib"; // v599: 📚 분주한도서관 받는 피해 1.2배 분기용
  const isAeChar = () => selectedCharId === "ae"; // v619: 🛡️ 애(ae) 받는 피해 0.90 분기용 (자녀 모드 제외는 hitDmg 가드)
  const isKwonChar = () => selectedCharId === "kwon"; // v624: ⏱️ 권진아(kwon) 받는 피해 0.90 분기용 (자녀 모드 제외는 hitDmg 가드)
  let _nokAccessPrev = null;
  function refreshNokAccessUI() {
    const sel = isNokSelectable();
    if (_nokAccessPrev === sel) return sel;
    _nokAccessPrev = sel;
    if (!sel && selectedCharId === "nok") selectedCharId = "paladin"; // v599: 폴백 기본 캐릭터 꿀밍
    try { renderCharGrid(); } catch (e) {}
    try { const pm = document.getElementById("charPickerModal"); if (pm && pm.classList.contains("open") && typeof renderCharPickerModal === "function") renderCharPickerModal(); } catch (e) {}
    return sel;
  }
  const app = document.getElementById("app");
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  let VW = 390, VH = 780, curDpr = 1;
  // v628: ⚡ 캔버스 픽셀 면적 안전 상한 — 아이패드 프로 등 대형 화면에서 dpr 2(2.8M px) 과열/병목 방지
  // v640: ⚡ 전 기기·iOS 렌더 픽셀 상한 — 캔버스 DPR 을 1.5 이하로 제한 (3× iPhone / iPad Pro 포함 · UI DOM 폰트·아이콘 선명도는 그대로)
  const MAX_CANVAS_PIXELS = 1650000; // ≈1.6M px (초대형 태블릿 2차 상한 · 일반 스마트폰은 DPR 1.5 상한이 먼저 적용)
  const MAX_CANVAS_DPR = 1.5; // v640: ⚡ 캔버스 DPR 안전 상한 (3× iPhone · iPad Pro 포함)
  let _wsCanvasDirty = true; // v628: 비(非)플레이 상태에서 캔버스 draw 생략 중 — 리사이즈/복귀 때 1회 강제 재그리기 플래그
  function computeCanvasDpr(w, h, rawDpr) {
    const base = Math.max(1, Math.min(MAX_CANVAS_DPR, Number(rawDpr) || 1));
    const ww = Math.max(300, Math.round(Number(w) || 0));
    const hh = Math.max(400, Math.round(Number(h) || 0));
    const area = ww * hh;
    if (area * base * base <= MAX_CANVAS_PIXELS) return base;
    const fit = Math.sqrt(MAX_CANVAS_PIXELS / area);
    const q = Math.floor(Math.max(1, Math.min(base, fit)) * 20) / 20; // 0.05 단위 내림 (최소 1)
    return Math.max(1, q);
  }
  function resize() {
    const r = app.getBoundingClientRect();
    VW = Math.max(300, Math.round(r.width));
    VH = Math.max(400, Math.round(r.height));
    const dpr = computeCanvasDpr(VW, VH, window.devicePixelRatio || 1);
    curDpr = dpr;
    canvas.width = Math.round(VW * dpr);
    canvas.height = Math.round(VH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    _wsCanvasDirty = true;
  }
  window.addEventListener("resize", resize);
  resize();

  // === v384: KO/EN i18n — Phase 1 core gameplay UI (no reload · KO mode 100% identical to v383) ===
  /* v384-i18n:start */
  const LANG_KEY = "ws_lang";
  function detectLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === "ko" || saved === "en") return saved;
    } catch (e) {}
    let nav = "";
    try { nav = String((typeof navigator !== "undefined" && navigator && navigator.language) || "").toLowerCase(); } catch (e) {}
    return nav.indexOf("ko") === 0 ? "ko" : "en";
  }
  let LANG = detectLang();
  const T = (ko, en) => (LANG === "en" ? en : ko);

  const CHARS_EN = {
    lib:  { name: "Lib",  sig: "Mirror Image" },
    kwon: { name: "Kwon", sig: "Stop" },
    ae:   { name: "Ae",   sig: "Absolute Barrier" },
    paladin: { name: "Kkulming", sig: "Sacred Ward" },
    nok: { name: "Nok", sig: "Feather Step" }, // v583: 🪶 녹 시그니처 스킬명 '깃털 스텝' (EN: Feather Step)
  };
  const SIG_EN = { "미러 이미지": "Mirror Image", "스톱": "Stop", "앱솔루트 배리어": "Absolute Barrier", "신성한 결계": "Sacred Ward" };
  const BOOT_EN = {
    tank:    { name: "Plated Greaves",      tag: "HP",     desc: "Max HP +3" },
    cdr:     { name: "Ionian Boots",        tag: "CDR",    desc: "Special Spell · King Turn cooldown -30%" }, // v533: -30% 너프
    acc:     { name: "Wizard's Shoes",      tag: "ACC",    desc: "Insta-Kill +30% (starts at Lv.10)" },
    spd:     { name: "Berserker's Greaves", tag: "SPD",    desc: "Cast speed +100% (starts at Lv.10)" },
    move:    { name: "Boots of Swiftness",  tag: "MOVE",   desc: "Move speed +100% (starts at Lv.10)" },
    evade:   { name: "Hermes' Step",        tag: "DR",     desc: "Damage taken -20% (starts at Lv.10)" },
    magnet:  { name: "Magnetic Boots",      tag: "PICKUP", desc: "Pickup radius +420px (starts at Lv.10)" },
    coupang: { name: "Coupang Boots",       tag: "IRL",    desc: "Stop grinding and go buy real shoes" },
  };
  const UPG_EN = {
    turn_undead: "Turn Undead",
    enchant_acc: "Enchant Accuracy",
    adv_spirit:  "Advance Spirit",
    holy_walk:   "Holy Walk",
    immune_harm: "Immune to Harm",
    rec_barrier: "Recovery Barrier",
    king_cd:     "King Turn Undead",
    telekinesis: "Telekinesis",
    meditation:  "Meditation",
    chain_turn:  "Chain Turn Undead",
    black_hole:  "Black Hole of Rest",
    angel_wing:  "Archangel's Wings",
    time_slow:   "Time Slow",
    red_sea:     "Red Sea Cross",
    titan:       "Titan Descent",
  };
  const TU_TIER_EN = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic", "Transcend", "Unique"];
  const STAGE_EN = ["Underground Cellar", "Tower of Pride 4F", "Tower of Rot 8F", "Tower of Pride 6F", "Ice Cavern", "Tower of Pride 9F", "Devil's Temple"];
  const BOSS_EN = {
    "지하감옥의 원혼": "Wraith of the Cellar",
    "오만한 탑 4층 해골 기사": "Pride Tower 4F Skeleton Knight",
    "상한 탑 8층 처형인": "Rotting Tower 8F Executioner",
    "오만한 탑 6층 부패의 군주": "Pride Tower 6F Lord of Decay",
    "얼음동굴의 여왕": "Ice Cavern Queen",
    "좀비드래곤킹": "Zombie Dragon King",
    "데빌로드": "Devil Lord",
    "아기 호랑이": "Baby Tiger",
    "아기 사자": "Baby Lion",
    "아기 눈표범": "Baby Snow Leopard",
    "아기 치타": "Baby Cheetah",
    "시조의 고양이": "Ancestor Cat",
  };
  const WEATHER_EN = { clear: "Clear", cloudy: "Cloudy", drizzle: "Drizzle", storm: "Storm", snow: "Snow" };
  const SKILL_TAG_EN = { "공격": "Attack", "강화": "Chain", "패시브": "Passive", "고급": "Uncommon", "전설": "Legendary", "신화": "Mythic", "초월": "Transcend", "유일": "Unique" };
  const LOOT_SRC_EN = { "보물상자": "Chest", "합성": "Synth", "뽑기": "Gacha", "드랍": "Drop" };

  const charNameDisp = (c) => (LANG === "en" && CHARS_EN[c && c.id]) ? CHARS_EN[c.id].name : (c ? c.name : "");
  const charSigDisp  = (c) => (LANG === "en" && CHARS_EN[c && c.id]) ? CHARS_EN[c.id].sig  : (c ? c.sigName : "");
  // v475: 캐릭터 변경 카드 맨 밑줄 설명 통일 (중거리/근거리 · 핵심 특성 · v497 마법사=중거리·꿀밍=근거리) — KO/EN
  const charTraitDisp = (c) => (LANG === "en" && c && c.traitEn) ? c.traitEn : (c ? (c.trait || "") : "");
  // v476: 🛡️ 꿀밍(성기사) 기본 효과 안내 — 캐릭터 변경 카드 · 해금 확인창 · 툴팁 공용 (KO/EN)
  const PALADIN_BASE_EFFECT_KO = "체력 10 · 피격 -30% · 재생 +0.1/초 · 이속 -40% · 시속 -35% · 사거리 130px · 결계 190px 65% 슬로우";
  const PALADIN_BASE_EFFECT_EN = "HP 10 · Dmg -30% · Regen +0.1/s · Speed -40% · Cast -35% · Range 130px · Ward 190px 65% Slow";
  const paladinBaseEffectDisp = () => LANG === "en" ? PALADIN_BASE_EFFECT_EN : PALADIN_BASE_EFFECT_KO;
  // v495: 🛡️ 꿀밍 해금 확인창(#palUnlockModal) 전용 콘셉트 문구 — 수치 없는 2줄 안내 (KO/EN, '\n' 으로 줄 구분)
  const PALADIN_UNLOCK_DESC_KO = "✨ 단단한 방패와 신성한 결계로 적을 늦추며 버티는 성기사!\n전용 빛 속성 스킬 · 상시 슬로우 결계 · 높은 체력과 회복력";
  const PALADIN_UNLOCK_DESC_EN = "✨ A sturdy paladin who slows foes with a sacred ward!\nUnique light skills · Always-on slow ward · High HP & regen";
  const paladinUnlockDescDisp = () => LANG === "en" ? PALADIN_UNLOCK_DESC_EN : PALADIN_UNLOCK_DESC_KO;
  function charSigFromRaw(raw) { return (LANG === "en" && SIG_EN[raw]) ? SIG_EN[raw] : raw; }
  // v571: 랭킹 부제 — 고유 스킬명 대신 캐릭터 이름 표시 (신기록 스킬명·구기록 캐릭터명·charId 모두 대응 · KO/EN)
  function charNameFromRaw(raw, id) {
    try {
      let ch = id ? (CHARS.find(c => c.id === id) || null) : null;
      if (!ch && raw) ch = CHARS.find(c => c.name === raw || c.sigName === raw || c.id === raw) || null;
      if (ch) return charNameDisp(ch);
    } catch (e) {}
    return raw || "분주한도서관";
  }
  function bootDisp(b) {
    if (!b) return b;
    const e = LANG === "en" ? BOOT_EN[b.id] : null;
    const d = e ? { name: e.name, tag: e.tag, desc: e.desc } : { name: b.name, tag: b.tag, desc: b.desc };
    // v586: 🪶 녹(nok) 한정 — '마법사의 신발' 설명만 명중률 문구로 치환 (다른 캐릭·자녀 모드 문구 그대로)
    // v587: 🚨 로드 시점(renderRankList→bootNameDisp 등)엔 isKidsModeActive(5711행 const)·runMode(5707행 let)가 아직 초기화 전(TDZ) —
    //   typeof 도 TDZ 에선 throw 되므로 try/catch 로 안전 판정 (로드 중 runMode 는 항상 일반 → kids=false)
    if (b.id === "acc") {
      let _kidsNow = false, _nokNow = false;
      try { _kidsNow = (typeof isKidsModeActive === "function") && !!isKidsModeActive(); } catch (err) { _kidsNow = false; }
      try { _nokNow = (typeof isNokChar === "function") && !!isNokChar(); } catch (err) { _nokNow = false; }
      if (!_kidsNow && _nokNow) {
        d.desc = LANG === "en" ? "Accuracy +30% (starts at Eagle Eye Lv.10)" : "명중률 +30% (매의 눈 Lv.10으로 시작)";
      }
    }
    return d;
  }
  function bootNameDisp(b) { const d = bootDisp(b); return d ? d.name : ""; }
  function upgNameDisp(u) { return (LANG === "en" && UPG_EN[u && u.id]) ? UPG_EN[u.id] : (u ? u.name : ""); }
  function tuTierDisp(idx) {
    const i = Math.max(0, Math.min(7, Number(idx) || 0));
    if (LANG === "en") return TU_TIER_EN[i];
    try { return (typeof TU_TIERS !== "undefined" && TU_TIERS[i]) ? TU_TIERS[i].name : ""; } catch (e) { return ""; }
  }
  function skillTagDisp(tag) { return LANG === "en" ? (SKILL_TAG_EN[tag] || tag) : tag; }
  function stageNameDisp(idx, fallback) {
    if (LANG === "en" && STAGE_EN[idx]) return STAGE_EN[idx];
    if (typeof fallback === "string" && fallback) return fallback;
    try { return (typeof STAGES !== "undefined" && STAGES[idx]) ? STAGES[idx].name : ""; } catch (e) { return ""; }
  }
  function bossNameDisp(nm) { return (LANG === "en" && BOSS_EN[nm]) ? BOSS_EN[nm] : nm; }
  function weatherNameDisp(id) {
    if (LANG === "en") return WEATHER_EN[id] || id;
    try { return (typeof WEATHERS !== "undefined" && WEATHERS[id]) ? WEATHERS[id].name : id; } catch (e) { return id; }
  }
  function rpTierDisp(ti) { return (LANG === "en" && ti && ti.nameEn) ? ti.nameEn : ((ti && ti.name) || ""); }
  function lootSrcDisp(tag) { return LANG === "en" ? (LOOT_SRC_EN[tag] || tag) : tag; }

  function _setTxt(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
  function _setPlaceholder(id, txt) { const el = document.getElementById(id); if (el) el.placeholder = txt; }
  function _setHtml(id, html) { const el = document.getElementById(id); if (el) el.innerHTML = html; }
  function _setAriaLabel(id, val) { const el = document.getElementById(id); if (el && el.setAttribute) el.setAttribute("aria-label", val); }

  function _syncLangToggleUI() {
    const ko = document.getElementById("langKoBtn");
    const en = document.getElementById("langEnBtn");
    const onS = { borderColor: "#e2b96f", background: "linear-gradient(180deg,#3d2f18,#241b0d)", color: "#fef3c7", opacity: "1", boxShadow: "0 0 8px rgba(226,185,111,0.45)" };
    const offS = { borderColor: "transparent", background: "transparent", color: "#b8ad96", opacity: "0.55", boxShadow: "none" };
    [[ko, LANG !== "en"], [en, LANG === "en"]].forEach(([el, on]) => {
      if (!el) return;
      if (el.setAttribute) el.setAttribute("aria-pressed", on ? "true" : "false");
      if (el.classList) el.classList.toggle("active", on);
      if (el.style) { const s = on ? onS : offS; el.style.borderColor = s.borderColor; el.style.background = s.background; el.style.color = s.color; el.style.opacity = s.opacity; el.style.boxShadow = s.boxShadow; }
    });
    // v426: gate KR/EN pill sync (class-based)
    const gko = document.getElementById("gateLangKoBtn");
    const gen = document.getElementById("gateLangEnBtn");
    [[gko, LANG !== "en"], [gen, LANG === "en"]].forEach(([el, on]) => {
      if (!el) return;
      if (el.setAttribute) el.setAttribute("aria-pressed", on ? "true" : "false");
      if (el.classList) el.classList.toggle("active", on);
    });
  }

  function applyLang() {
    try { document.documentElement.lang = LANG === "en" ? "en" : "ko"; } catch (e) {}
    try { document.title = LANG === "en" ? "Wizard Survivor" : "마법사 서바이버"; } catch (e) {}
    _syncLangToggleUI();

    // ---- Title screen ----
    _setTxt("titleLogoTxt", T("마법사 서바이버", "Wizard Survivor"));
    _setTxt("titleCreditText", T("제작 : 굿가이즈 김태진 & AI피클", "Created by GoodGuys Kim Taejin & AI Pickle"));
    _setTxt("titlePickleInstallBtn", T("피클 설치하기", "Get Pickle"));
    _setTxt("titleYoutubeTxt", T("유튜브 채널", "YouTube"));
    _setAriaLabel("titleYoutubeBtn", T("유튜브 채널", "YouTube channel"));
    _setTxt("startBtn", T("일반", "Normal")); // v535: 모드 표시 이름 통일 — 일반 1-7 → 일반
    _setTxt("rankedStartBtn", T("랭크", "Ranked"));
    _setTxt("kidsStartBtn", T("집사", "Butler"));
    _setTxt("rankRuleTxt", T("랭크: 장비·스킬·가호·컬렉 미적용", "Ranked: No Meta"));
    // v591: 6-button lobby row — stacked icon + label spans (🎲 주사위 + 기존 5버튼)
    const _menuHtml = (id, ico, ko, en) => _setHtml(id, `<span class="g-ico">${ico}</span><span class="g-lbl">${T(ko, en)}</span>`);
    _setTxt("diceMenuLbl", T("주사위", "Dice")); // v591: 🎲 주사위 버튼 라벨 (innerHTML 재기록 없이 배지 #diceTicketBadge 유지)
    _menuHtml("openEquipBtn", "🎒", "장비", "Gear");
    _menuHtml("openTreeBtn", "🌳", "스킬트리", "Skill Tree");
    _menuHtml("openBlessBtn", "🔮", "가호", "Blessings");
    _menuHtml("openCatRoomBtn", "🏠", "우리집", "My Home"); // v529: 로비 버튼 '🐱 고양이방' → '🏠 우리집' (4방 허브 모달 진입)
    _setHtml("openMarketTxt", `<span class="g-ico">🏷️</span><span class="g-lbl">${T("거래소", "Market")}</span>`);
    _setTxt("openCardFlipBtn", T("짝맞추기", "Pair Up"));
    _setTxt("openZerobackBtn", T("제로백", "0-100"));
    _setTxt("openFbBtn", T("한줄평", "Guestbook"));
    _setTxt("openPatchTxt", T("패치노트", "Patch Notes")); // v571: 버튼 라벨 전용 span (미확인 레드닷 #patchUnreadDot 유지)
    // v642: 패치노트 최상단 요약(KO/EN) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v641는 접힘으로 이동)
    _setTxt("patchV642Head", T("v642 업데이트", "v642 Update"));
    _setHtml("patchV642Body", LANG === "en"
      ? "• <b>New Skin</b> — Nok 'Phantom Tuxedo' added"
      : "• <b>신규 스킨</b> — 녹 '괴도 턱시도' 추가");
    // v641: 패치노트 요약(KO/EN · v642 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v640는 접힘으로 이동)
    _setTxt("patchV641Head", T("v641 업데이트", "v641 Update"));
    _setHtml("patchV641Body", LANG === "en"
      ? "• <b>Past Weekly Ranking</b> — Compact 5-mode overview with top week pager"
      : "• <b>지난 주 랭킹 개편</b> — 5개 모드 한눈에 보기 및 상단 주차 이동 버튼 추가");
    // v640: 패치노트 요약(KO/EN · v641 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v639는 접힘으로 이동)
    _setTxt("patchV640Head", T("v640 업데이트", "v640 Update"));
    _setHtml("patchV640Body", LANG === "en"
      ? "• <b>Performance</b> — Optimized Stop/combat frame rate and refined Turn Undead instant hit effect"
      : "• <b>렉 개선</b> — 스톱·전투 화면 프레임 최적화, 턴언데드 즉발 타격 이펙트 개선");
    // v639: 패치노트 요약(KO/EN · v640 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v638은 접힘으로 이동)
    _setTxt("patchV639Head", T("v639 업데이트", "v639 Update"));
    _setHtml("patchV639Body", LANG === "en"
      ? "• <b>VFX & Sound</b> — Upgraded attack/skill effects and sound effects for all characters"
      : "• <b>이펙트·사운드 개편</b> — 전 캐릭터 공격·스킬 이펙트 및 효과음 업그레이드");
    // v638: 패치노트 요약(KO/EN · v639 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v637은 접힘으로 이동)
    _setTxt("patchV638Head", T("v638 업데이트", "v638 Update"));
    _setHtml("patchV638Body", LANG === "en"
      ? "• <b>Attack Motion</b> — Added 3-pose attack animations for all Busy Library skins (all characters complete!)"
      : "• <b>공격 모션 개편</b> — 분주한도서관 전 스킨 3포즈 공격 모션 추가 (전 캐릭터 완성!)");
    // v637: 패치노트 요약(KO/EN · v638 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v636은 접힘으로 이동)
    _setTxt("patchV637Head", T("v637 업데이트", "v637 Update"));
    _setHtml("patchV637Body", LANG === "en"
      ? "• <b>Attack Motion</b> — Added 3-pose attack animations for all Ae skins"
      : "• <b>공격 모션 개편</b> — 애 전 스킨 3포즈 공격 모션 추가");
    // v636: 패치노트 요약(KO/EN · v637 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v635는 접힘으로 이동)
    _setTxt("patchV636Head", T("v636 업데이트", "v636 Update"));
    _setHtml("patchV636Body", LANG === "en"
      ? "• <b>Nok Balance</b> — Adjusted damage taken and skill cooldowns"
      : "• <b>녹 밸런스 조정</b> — 받는 피해 및 일부 스킬 쿨타임 조정");
    // v635: 패치노트 요약(KO/EN · v636 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v634는 접힘으로 이동)
    _setTxt("patchV635Head", T("v635 업데이트", "v635 Update"));
    _setHtml("patchV635Body", LANG === "en"
      ? "• <b>Attack Motion</b> — Added 3-pose attack animations for all Kwon Jin-ah skins"
      : "• <b>공격 모션 개편</b> — 권진아 전 스킨 3포즈 공격 모션 추가");
    // v634: 패치노트 요약(KO/EN · v635 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v633은 접힘으로 이동)
    _setTxt("patchV634Head", T("v634 업데이트", "v634 Update"));
    _setHtml("patchV634Body", LANG === "en"
      ? "• <b>Attack Motion</b> — Added 3-pose attack animations for all Kkulming skins"
      : "• <b>공격 모션 개편</b> — 꿀밍 전 스킨 3포즈 공격 모션 추가");
    // v633: 패치노트 요약(KO/EN · v634 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v632는 접힘으로 이동)
    _setTxt("patchV633Head", T("v633 업데이트", "v633 Update"));
    _setHtml("patchV633Body", LANG === "en"
      ? "• <b>Attack Motion</b> — Added 3-pose fan dance animations for Nok's Jade Hanbok and Emerald Swimsuit"
      : "• <b>공격 모션 개편</b> — 녹 청옥 한복·에메랄드 수영복 3포즈 부채춤 추가");
    // v632: 패치노트 요약(KO/EN · v633 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v631은 접힘으로 이동)
    _setTxt("patchV632Head", T("v632 업데이트", "v632 Update"));
    _setHtml("patchV632Body", LANG === "en"
      ? "• <b>Attack Motion</b> — Added 3-pose attack animations for 4 base characters"
      : "• <b>공격 모션 개편</b> — 기본 캐릭터 4인 3포즈 공격 모션 추가");
    // v631: 패치노트 요약(KO/EN · v632 접힘 #patchOldDetails 안) — 초간략 2줄 (숫자·수치·버전괄호 없음 · v630은 접힘으로 이동)
    _setTxt("patchV631Head", T("v631 업데이트", "v631 Update"));
    _setHtml("patchV631Body", LANG === "en"
      ? "• <b>Visibility</b> — Reduced size and opacity of Nok's Feather Thorn effect<br>• <b>Bug fix</b> — Fixed Nok skins reverting to default outfit while attacking"
      : "• <b>시야 개선</b> — 녹 깃털 가시 이펙트 크기 축소·반투명화<br>• <b>오류 수정</b> — 녹 스킨 착용 시 공격 중 기본 의상으로 바뀌던 문제 해결");
    // v630: 패치노트 요약(KO/EN · v631 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v628은 접힘으로 이동)
    _setTxt("patchV630Head", T("v630 업데이트", "v630 Update"));
    _setHtml("patchV630Body", LANG === "en"
      ? "• <b>2 New Skins</b> — Kkulming Navy Swimsuit · Nok Emerald Swimsuit"
      : "• <b>신규 스킨 2종</b> — 꿀밍 네이비 수영복 · 녹 에메랄드 수영복");
    // v628: 패치노트 요약(KO/EN · v630 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v627은 접힘으로 이동)
    _setTxt("patchV628Head", T("v628 업데이트", "v628 Update"));
    _setHtml("patchV628Body", LANG === "en"
      ? "• <b>Performance</b> — Smoother rendering across screens and dice"
      : "• <b>성능 최적화</b> — 전체 화면·애니메이션·주사위 끊김 개선");
    // v627: 패치노트 요약(KO/EN · v628 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v626은 접힘으로 이동)
    _setTxt("patchV627Head", T("v627 업데이트", "v627 Update"));
    _setHtml("patchV627Body", LANG === "en"
      ? "• <b>Performance</b> — Reduced lag on Nok feather effects"
      : "• <b>성능 최적화</b> — 녹 깃털 이펙트 끊김 개선");
    // v626: 패치노트 요약(KO/EN · v628 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v625는 접힘으로 이동)
    _setTxt("patchV626Head", T("v626 업데이트", "v626 Update"));
    _setHtml("patchV626Body", LANG === "en"
      ? "• <b>Ranking alerts</b> — Chat alert when a board leader changes"
      : "• <b>랭킹 알림 추가</b> — 각 랭킹 일위 교체 시 채팅창 알림");
    // v625: 패치노트 요약(KO/EN · v626 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v624는 접힘으로 이동)
    _setTxt("patchV625Head", T("v625 업데이트", "v625 Update"));
    _setHtml("patchV625Body", LANG === "en"
      ? "• <b>New skin</b> — Nok Jade Hanbok skin, postcard, and puzzle added"
      : "• <b>신규 스킨 추가</b> — 녹 청옥 한복 스킨·엽서·퍼즐 추가");
    // v624: 패치노트 요약(KO/EN · v625 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v622는 접힘으로 이동)
    _setTxt("patchV624Head", T("v624 업데이트", "v624 Update"));
    _setHtml("patchV624Body", LANG === "en"
      ? "• <b>Character balance</b> — Adjusted damage taken for Kkulming, Kwon Jin-ah, and Nok"
      : "• <b>캐릭터 밸런스 조정</b> — 꿀밍·권진아·녹 받는 피해 조정");
    // v622: 패치노트 요약(KO/EN · v624 접힘 #patchOldDetails 안) — 초간략 1줄 (숫자·수치·버전괄호 없음 · v620은 접힘으로 이동)
    _setTxt("patchV622Head", T("v622 업데이트", "v622 Update"));
    _setHtml("patchV622Body", LANG === "en"
      ? "• <b>Fishing balance</b> — Lowered fishing boss HP · Increased bait duration"
      : "• <b>낚시 밸런스 조정</b> — 낚시 보스 체력 하향 · 떡밥 지속 시간 상향");
    // v620: 패치노트 요약(KO/EN · v624 접힘 #patchOldDetails 안) — 초간략 4줄 (숫자·수치·버전괄호 없음 · v614는 접힘으로 이동)
    _setTxt("patchV620Head", T("v620 업데이트", "v620 Update"));
    _setHtml("patchV620Body", LANG === "en"
      ? "• <b>Ae balance</b> — Increased Absolute Barrier duration and defense<br>• <b>Resume pause toggle</b> — Toggle on or off in pause and skill select<br>• <b>Nok postcard added</b> — Added to skin viewer and jigsaw puzzle<br>• <b>First visit &amp; launch</b> — KakaoTalk external browser and start glow"
      : "• <b>애 밸런스 조정</b> — 앱솔루트 배리어 지속시간 및 방어력 상향<br>• <b>복귀 준비 토글 추가</b> — 일시정지·스킬 선택창에서 켜고 끄기 가능<br>• <b>녹 엽서 추가</b> — 스킨 엽서 보기·직소 퍼즐에 추가<br>• <b>첫 방문·접속 개선</b> — 카톡 외부 브라우저 이동 및 시작 안내");
    // v614: 패치노트 요약(KO/EN · v624 접힘 #patchOldDetails 안) — 초간략 2줄 (숫자·수치·버전괄호 없음)
    _setTxt("patchV614Head", T("v614 업데이트", "v614 Update"));
    _setHtml("patchV614Body", LANG === "en"
      ? "• <b>Ash Castle fix</b> — Fixed getting trapped on map transition<br>• <b>Nok balance</b> — Buffed Feather Recall, Feather Storm, and base attack speed"
      : "• <b>재의 성 버그 수정</b> — 맵 전환 시 갇히던 문제 해결<br>• <b>녹 밸런스 조정</b> — 깃털 거두기·깃털 폭풍·기본 공격 속도 상향");
    // v608: 패치노트 요약(KO/EN · v614 접힘 #patchOldDetails 안) — 초간략 3줄 (숫자·수치·버전괄호 없음 · v602는 접힘으로 이동)
    _setTxt("patchV608Head", T("v608 업데이트", "v608 Update"));
    _setHtml("patchV608Body", LANG === "en"
      ? "• <b>Nok balance</b> — Shorter dodge dash cooldown<br>• <b>Collection ranking</b> — Combined aquarium like count<br>• <b>Audio stability</b> — Improved iPhone sound effect playback"
      : "• <b>녹 밸런스 조정</b> — 회피 대쉬 쿨타임 단축<br>• <b>컬렉션 랭킹 개선</b> — 수족관 좋아요 합산 표시<br>• <b>사운드 안정화</b> — 아이폰 환경 효과음 재생 개선");
    // v602: 패치노트 요약(KO/EN · v608 접힘 #patchOldDetails 안) — 초간략 3줄 (숫자·수치·버전괄호 없음)
    _setTxt("patchV602Head", T("v602 업데이트", "v602 Update"));
    _setHtml("patchV602Body", LANG === "en"
      ? "• <b>Devlog comic</b> — New episode added and per-episode view count<br>• <b>Skill buttons</b> — Added cooldown fill gauge<br>• <b>Black hole</b> — Spawns in random directions all around"
      : "• <b>제작일지 만화</b> — 새 에피소드 추가 및 화별 조회수 표시<br>• <b>스킬 버튼 개선</b> — 쿨타임 게이지 표시<br>• <b>블랙홀 방향 개선</b> — 전 방향 무작위 생성");
    // v599: 패치노트 요약(KO/EN · v602 접힘 #patchOldDetails 안) — 초간략 3줄 (숫자·수치·버전괄호 없음)
    _setTxt("patchV599Head", T("v599 업데이트", "v599 Update"));
    _setHtml("patchV599Body", LANG === "en"
      ? "• <b>Difficulty indicator</b> — Added difficulty pips and reordered characters<br>• <b>Default character</b> — Paladin starts selected on the lobby screen<br>• <b>Busy Library balance</b> — Increased damage taken"
      : "• <b>캐릭터 난이도 표시</b> — 난이도 표시 및 배치 순서 조정<br>• <b>기본 캐릭터 변경</b> — 첫 화면 캐릭터를 꿀밍으로 변경<br>• <b>분주한도서관 밸런스 조정</b> — 받는 피해 증가");
    // v597: 패치노트 최상단 요약(KO/EN) — 초간략 4줄 (수치·버전괄호 없음 · 녹 정식 무료 출시)
    _setTxt("patchV597Head", T("v597 업데이트", "v597 Update"));
    _setHtml("patchV597Body", LANG === "en"
      ? "• <b>New character Nok</b> — Free unlock · unique skills &amp; Feather Step<br>• <b>Special skill button</b> — Fixed above Talisman · enlarged<br>• <b>Lobby &amp; ranking</b> — Cleaner top bar · your rank badge · top 3 &amp; Show more<br>• <b>Audio fix</b> — Rebuilt SFX playback path"
      : "• <b>신규 캐릭터 녹</b> — 무료 해금 · 전용 스킬과 깃털 스텝 추가<br>• <b>특수 스킬 버튼</b> — 탈리스만 바로 위 고정 · 크기 확대<br>• <b>로비 · 랭킹 개편</b> — 상단 정리 · 내 순위 표시 · 상위 3위와 더 보기<br>• <b>효과음 개선</b> — 사운드 재생 구조 개편");
    // v582: 패치노트 최상단 요약(KO/EN) — 초간략 5줄 (숫자·수치·버전괄호 없음)
    _setTxt("patchV582Head", T("v582 업데이트", "v582 Update"));
    _setHtml("patchV582Body", LANG === "en"
      ? "• <b>In-game online list</b> improved<br>• <b>Rare cat &amp; fish</b> odds adjusted<br>• <b>Market listing</b> category tabs added<br>• <b>Ranked speed</b> selector added<br>• <b>Fisher blessing</b> &amp; bait improved"
      : "• <b>인게임 동접</b> 표시 개선<br>• <b>희귀 고양이·물고기</b> 확률 조정<br>• <b>거래소 등록</b> 카테고리 탭 분리<br>• <b>랭크 배속</b> 선택 기능 추가<br>• <b>낚시꾼의 가호</b> · 떡밥 개선");
    // v576: 패치노트 접힘 영역 최상단 요약(KO/EN) — 초간략 4줄 (숫자·버전괄호 없음)
    _setTxt("patchV576Head", T("v576 업데이트", "v576 Update"));
    _setHtml("patchV576Body", LANG === "en"
      ? "• Kkulming <b>Hanbok skin</b> &amp; range up<br>• <b>Radiant Repulsion</b> effect &amp; sound added<br>• <b>Fishing</b> radar &amp; timer screen overhaul<br>• Lobby <b>SFX volume</b> improved"
      : "• 꿀밍 <b>한복 스킨</b> &amp; 사거리 상향<br>• <b>성광의 반발</b> 연출·효과음 추가<br>• <b>낚시</b> 레이더·타이머 화면 개편<br>• 로비 <b>효과음 볼륨</b> 개선");
    // v576: 구버전 패치노트 접기 라벨(KO/EN)
    _setTxt("patchOldSummary", T("지난 패치노트 보기", "Show older patch notes"));
    // v571: 패치노트 요약(KO/EN) — v576 초간략 압축(숫자·세부 괄호 제거 · 5줄)
    _setTxt("patchV571Head", T("v571 연말 대형 업데이트", "v571 Year-End Update"));
    _setHtml("patchV571Body", LANG === "en"
      ? "• <b>Ranking</b> improvements (run details · glow effects · character names)<br>• <b>Adopt out</b> &amp; <b>Ancestor</b> unlock<br>• <b>Ticker reservation queue</b> added<br>• <b>Aquarium</b> UI unified · <b>Kkulming</b> buff<br>• <b>Kwon</b> renewal &amp; convenience upgrades"
      : "• <b>랭킹</b> 개선 (기록 보기 · 발광 효과 · 캐릭터명)<br>• <b>입양 보내기</b> &amp; <b>시조</b> 해금<br>• <b>전광판 예약 대기</b> 추가<br>• <b>수족관</b> UI 통일 · <b>꿀밍</b> 버프<br>• <b>권진아</b> 리뉴얼 &amp; 편의 개선");
    // v456: 패치노트 최상단 요약(KO/EN) — 가격·수치·버전 등 내부 디테일 없이 헤드라인만
    _setTxt("patchV456Head", T("⚔️ 1:1 대전 & 신규 주사위", "⚔️ 1v1 PvP & New Dice"));
    _setHtml("patchV456Body", LANG === "en"
      ? "• <b>1v1 Five Dice</b> · <b>Golden / Cat Dice</b> added<br>• <b>Unified mailbox</b> · <b>Blessing of the Cat</b> opened<br>• Weekly ranking rewards overhaul"
      : "• <b>1:1 파이브 다이스</b> · <b>황금/고양이 주사위</b> 추가<br>• <b>통합 우편함</b> · <b>고양이의 가호</b> 오픈<br>• 주간 랭킹 보상 개편");
    // v562: 패치노트 최상단 요약(KO/EN) — 헤드라인만
    _setTxt("patchV562Head", T("🍽️ 오늘 뭐 먹지? 주사위 & 밸런스 조정", "🍽️ What to Eat? Dice & Balance"));
    _setHtml("patchV562Body", LANG === "en"
      ? "• New <b>What to Eat? Dice</b> launched<br>• Hero balance tuning · Fishing improvements<br>• Chat unread alert · UI cleanup"
      : "• 신규 <b>오늘 뭐 먹지? 주사위</b> 출시<br>• 캐릭터 밸런스 조정 · 낚시 개선<br>• 채팅 안 읽음 알림 · UI 정리");
    // v542: 패치노트 최상단 요약(KO/EN) — 헤드라인만
    _setTxt("patchV542Head", T("🎣 낚시 모드 오픈 & 수족관", "🎣 Fishing Mode & Aquarium"));
    _setHtml("patchV542Body", LANG === "en"
      ? "• New <b>Fishing Mode</b> &amp; <b>Aquarium</b> opened<br>• Kkulming <b>Santa · Angler skins</b> · Devlog comic added<br>• Ranking overhaul &amp; bug fixes"
      : "• 신규 <b>낚시 모드</b> &amp; <b>수족관</b> 오픈<br>• 꿀밍 <b>산타·낚시꾼 스킨</b> · 제작일지 만화 추가<br>• 랭킹 개편 및 오류 수정");
    // v524: 패치노트 최상단 요약(KO/EN) — 헤드라인만
    _setTxt("patchV524Head", T("🎨 전면 리뉴얼 & 하드 오픈", "🎨 Full Visual Renewal & Hard Open"));
    _setHtml("patchV524Body", LANG === "en"
      ? "• Full renewal of character dots &amp; watercolor postcards<br>• Kkulming free unlock · <b>Hard Mode</b> split open<br>• Mode select overhaul &amp; convenience upgrades"
      : "• 캐릭터 도트·엽서 수채화풍 전면 리뉴얼<br>• 꿀밍 무료 오픈 · <b>하드 모드</b> 분리 오픈<br>• 모드 선택 개편 및 편의 개선");
    // v486: 패치노트 최상단 요약(KO/EN) — 헤드라인만
    _setTxt("patchV486Head", T("🛡️ 성기사 꿀밍 & 하드 불지옥 정식 오픈", "🛡️ Paladin Kkulming & Hard Hell Open"));
    _setHtml("patchV486Body", LANG === "en"
      ? "• New class Paladin <b>Kkulming</b> released<br>• <b>Hard (Hellfire)</b> &amp; <b>Golden Blessing</b> opened<br>• Lobby &amp; market improvements"
      : "• 신규 직업 성기사 <b>꿀밍</b> 출시<br>• <b>하드(불지옥)</b> · <b>황금의 가호</b> 오픈<br>• 로비·거래소 개선");
    // v470: 패치노트 최상단 요약(KO/EN) — 헤드라인만
    _setTxt("patchV470Head", T("✨ 콜라보 스킨 & 고양이 집 확장", "✨ Collab Skins & Cat Rooms"));
    _setHtml("patchV470Body", LANG === "en"
      ? "• <b>Makgu's Game World</b> collab skins added<br>• Fantasy &amp; Space cat rooms expanded<br>• Dice · PvP · market convenience upgrades"
      : "• <b>막구의 게임세상</b> 콜라보 스킨 추가<br>• 판타지·우주 고양이 집 확장<br>• 주사위·대전·거래소 편의 개선");
    // v426: gate + lobby topbar labels
    _setTxt("changeAccountBtn", T("로그아웃", "Logout"));
    _setTxt("openChatTxt", T("채팅", "Chat"));
    _setAriaLabel("openChatBtn", T("전체채팅", "Global Chat"));
    _setAriaLabel("mailboxBtn", T("우편함", "Mailbox"));
    _setTxt("mailboxTitle", T("📬 우편함", "📬 Mailbox"));
    _setTxt("mailboxClaimAllBtn", T("모두 받기", "Claim All"));
    _setTxt("mailboxCloseBtn", T("닫기", "Close"));
    _setAriaLabel("mailboxCloseXBtn", T("닫기", "Close"));
    _setTxt("gateStartBtn", T("시작하기", "START"));
    _setTxt("gateGuestBtn", T("게스트로 바로 시작", "Play as Guest"));
    // v550: ⚠️ 게스트 미저장 안내 확인 모달 (KO/EN)
    _setTxt("guestConfirmTitle", T("⚠️ 게스트 플레이 안내", "⚠️ Guest Mode Notice"));
    _setTxt("guestConfirmBody", T("게스트로 플레이하면 기록·재화·스킨·아이템이 저장되지 않습니다.\n계정으로 로그인하면 안전하게 저장돼요.", "Progress, gold, skins, and items are NOT saved in Guest Mode.\nSign in with an account to keep your data safe."));
    _setTxt("guestConfirmCancelBtn", T("취소 (로그인하기)", "Cancel (Sign in)"));
    _setTxt("guestConfirmOkBtn", T("그래도 시작", "Play as Guest"));
    _setAriaLabel("gateLangKoBtn", T("한국어", "Korean"));
    _setAriaLabel("gateLangEnBtn", "English");
    _setPlaceholder("playerNameInput", T("닉네임", "Nickname"));
    _setPlaceholder("playerPinInput", T("PIN (4자리)", "PIN (4 digits)"));
    _setTxt("loadSaveBtn", T("불러오기", "Load"));
    _setTxt("resumeRunBtn", T("🔄 이어하기", "🔄 Resume"));
    _setAriaLabel("discardResumeBtn", T("이어하기 삭제", "Discard saved run"));
    _setTxt("titleGoldLbl", T("골드", "Gold"));
    _setTxt("titleTicketLbl", T("스킨권", "Tickets"));
    _setTxt("titleTicketUnit", T("장", ""));
    _setTxt("titleChuruLbl", T("츄르", "Churu"));
    _setTxt("titleChuruUnit", T("개", ""));
    _setTxt("titleShoutTicketLbl", T("확성기권", "Megaphone"));
    _setTxt("titleShoutTicketUnit", T("장", ""));
    _setTxt("lobbyStartOpenTxt", T("게임 시작", "START"));
    _setTxt("modeSelectTitle", T("모드 선택", "SELECT MODE"));
    // v521: 모드 선택 4단 그룹 라벨 (메인게임 · 서브게임 · 미니게임 · 대전게임)
    _setTxt("modeGroupMain", T("메인게임", "Main Games"));
    _setTxt("modeGroupSub", T("서브게임", "Sub Games"));
    _setTxt("modeGroupMini", T("미니게임", "Mini Games"));
    _setTxt("modeGroupPvp", T("대전게임", "PvP Games"));
    _setAriaLabel("modeSelectCloseBtn", T("닫기", "Close"));
    // v521: 🎣 서브게임 '낚시' — v533 정식 출시(LIVE) · 꿀밍 + 낚시꾼 스킨 착용 시 입장
    _setTxt("fishingSoonName", T("낚시", "Fishing"));
    _setAriaLabel("fishingSoonBtn", T("낚시", "Fishing"));
    // v522: 📚 서브게임 '독서' (출시예정)
    _setTxt("readingSoonName", T("독서", "Reading"));
    _setTxt("readingSoonBadge", T("출시예정", "Soon"));
    _setAriaLabel("readingSoonBtn", T("독서 · 출시예정", "Reading · Coming soon"));
    // v451: ⚔️ 1:1 실시간 대전 (출시예정) 3종
    _setTxt("pvpOmokName", T("오목", "Omok"));
    _setTxt("pvpFiveDiceName", T("파이브 다이스", "5 Dice"));
    _setTxt("pvpCard15Name", T("1~5 카드", "1~5 Card"));
    _setTxt("pvpOmokBadge", T("출시예정", "Soon"));
    _setTxt("pvpCard15Badge", T("출시예정", "Soon"));
    _setAriaLabel("pvpOmokBtn", T("오목 · 출시예정", "Omok · Coming soon"));
    _setAriaLabel("pvpFiveDiceBtn", T("파이브 다이스", "5 Dice")); // v453: 파이브 다이스 정식 출시
    _setAriaLabel("pvpCard15Btn", T("1~5 카드 · 출시예정", "1~5 Card · Coming soon"));
    try { if (typeof applyPvpLang === "function") applyPvpLang(); } catch (e) {}
    try { if (typeof updateFishingLang === "function") updateFishingLang(); } catch (e) {} // v533: 🎣 낚시 모드 KO/EN 라벨
    _setTxt("lobbyChatTitle", T("실시간 채팅", "Live Chat"));
    _setTxt("lobbyChatFoldBtn", T("접기 ▼", "Hide ▼"));
    _setPlaceholder("chatInput", T("메시지 입력...", "Type a message..."));
    _setTxt("chatSendBtn", T("전송", "Send"));
    try { if (typeof updateLobbyChatLive === "function") updateLobbyChatLive(); } catch (e) {}
    try { if (typeof renderChatList === "function") renderChatList(); } catch (e) {}
    _setTxt("candySupportSub", T("작은 응원이 큰 힘이 됩니다", "Your support keeps the game going"));
    _setTxt("candySupportMain", T("🍬 사탕 100원 사주기", "🍬 Buy Dev a Candy (₩100 · KakaoPay)"));
    _setTxt("openSupportersTxt", T("후원해주신 분들", "Supporters"));
    _setTxt("titleCoupangTxt", T("🛒 쿠팡으로 장보고 개발자 응원해주기", "🛒 Support via Coupang"));
    // v513: 🛒 쿠팡 파트너스 대가성 문구 — 대문·로비 최상단 배너 (KO/EN)
    // v514: 🛒 문구 <span>만 갱신해 우측 🛒 쿠팡 버튼(.cp-top-btn)이 사라지지 않게 보존
    const _coupangTopNote = T("[광고] 이 게임은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.", "[Ad] As a Coupang Partners associate, we earn a commission from qualifying purchases.");
    _setTxt("gateCoupangNote", _coupangTopNote);
    _setTxt("titleCoupangNote", _coupangTopNote);
    _setTxt("gateCoupangTopBtn", T("🛒 쿠팡", "🛒 Coupang"));
    _setTxt("titleCoupangTopBtn", T("🛒 쿠팡", "🛒 Coupang"));
    // v515: ✨ 대문 로그인창 하단 미니멀 골드 무료·무광고 안내 (KO/EN)
    _setTxt("gateFreeNote", T("완전 무료 게임 · 플레이 방해 광고 절대 없음", "100% Free Game · Zero Forced Ads"));
    _setTxt("titleHintTxt", T("화면 터치 드래그로 이동 (PC: 방향키 / WASD)", "Drag to move (PC: Arrow keys / WASD)"));
    try { document.querySelectorAll('[data-open-past-week="1"]').forEach(el => { el.textContent = T("◀ 지난 주", "◀ Last Week"); }); } catch (e) {}
    try { document.querySelectorAll('[data-rank-rule-hint="1"]').forEach(el => { el.textContent = T("클리어·중간보스 최단 시간 우선 · 동률 킬 순", "Clear / fastest mid-boss time first · ties by kills"); }); } catch (e) {}
    try {
      // v534: 메인 · 서브 · 미니 · 장비 · 컬렉션 (EN: Main · Sub · Mini · Gear · Coll.) — 모드 선택 구조와 1:1 통일
      const rmMap = { main: ["메인", "Main"], sub: ["서브", "Sub"], rp: ["미니", "Mini"], gear: ["장비", "Gear"], skin: ["컬렉션", "Coll."], loot: ["득템", "Loot"], fishing: ["🎣 낚시", "🎣 Fishing"] };
      document.querySelectorAll('[data-rank-tabs="1"] button[data-rm]').forEach(btn => { const m = rmMap[btn.getAttribute("data-rm")]; if (m) btn.textContent = T(m[0], m[1]); });
      const rbMap = { normal: ["일반", "Normal"], hard: ["하드", "Hard"], ranked: ["랭크", "Ranked"], kids: ["집사", "Butler"], fishing: ["낚시", "Fishing"] }; // v534: 메인 서브탭 3종
      document.querySelectorAll('[data-rank-board-tabs="1"] button[data-rb]').forEach(btn => { const m = rbMap[btn.getAttribute("data-rb")]; if (m) btn.textContent = T(m[0], m[1]); });
      const rsbMap = { kids: ["집사", "Butler"], fishing: ["낚시", "Fishing"] }; // v534: 서브 서브탭 2종
      document.querySelectorAll('[data-sub-rank-tabs="1"] button[data-rsb]').forEach(btn => { const m = rsbMap[btn.getAttribute("data-rsb")]; if (m) btn.textContent = T(m[0], m[1]); });
      document.querySelectorAll('[data-weekly-reward-banner="1"]').forEach(el => { el.textContent = T("🏆 주간 보상: 1위 5주사위 3개 · 2위 2개 · 3위 1개 · 4~10위 4주사위 1개 · 11~30위 3주사위 1개", "🏆 Weekly rewards: 1st 5-dice ×3 · 2nd ×2 · 3rd ×1 · 4–10th 4-dice ×1 · 11–30th 3-dice ×1"); });
    } catch (e) {}

    // ---- HUD / pause / result / splash static labels ----
    _setTxt("slowToggleTxt", T("⏳ 슬로우", "⏳ Slow"));
    _setTxt("sigFabTxt", T("✨ 특수", "✨ Special"));
    // v476: 초기 버튼 라벨도 isPaladinChar() 분기 — 꿀밍은 디바인 / 홀리크로스 / 빛의환영
    _setTxt("kingFabTxt", isNokChar() ? T("🪶 폭풍", "🪶 Storm") : isPaladinChar() ? T("⚡ 디바인", "⚡ Divine") : T("⚡ 왕턴", "⚡ King Turn"));
    _setTxt("redSeaFabTxt", isNokChar() ? T("💨 질주", "💨 Gale") : isPaladinChar() ? T("✝️ 홀리크로스", "✝️ Holy Cross") : T("✝️ 홍해", "✝️ Red Sea"));
    _setTxt("titanFabTxt", isNokChar() ? T("🪶 시조", "🪶 Plume") : isPaladinChar() ? T("✨ 빛의환영", "✨ Phantom") : T("✨ 거신", "✨ Titan"));
    _setTxt("taliFabTxt", T("탈리스만", "Talisman"));
    _setTxt("pauseTitle", T("일시정지", "Paused"));
    _setTxt("resumeBtn", T("계속하기", "Resume"));
    _setTxt("quitBtn", T("타이틀로", "Quit to Title"));
    _setTxt("resTimeLbl", T("생존 시간", "Time"));
    _setTxt("resKillsLbl", T("처치 수", "Kills"));
    _setTxt("resLvLbl", T("최종 레벨", "Level"));
    _setTxt("resGoldLbl", T("획득 골드", "Gold"));
    _setTxt("resTicketsLbl", T("획득 스킨권 (5분당 1장)", "Skin Tickets (1 per 5 min)"));
    _setTxt("retryBtn", T("다시 시작", "Play Again"));
    _setTxt("toTitleBtn", T("타이틀로", "Title"));
    _setTxt("lvSubTxt", T("강화 1개를 골라 주세요", "Choose 1 upgrade"));
    _setTxt("gameOverSplashHint", T("화면을 터치하면 결과를 바로 볼 수 있어요", "Tap to see results"));
    _setTxt("clearSplashHint", T("화면을 터치하면 결과를 바로 볼 수 있어요", "Tap to see results"));
    _setTxt("enterLoadingTitle", T("던전에 진입 중...", "Entering dungeon..."));
    _setTxt("enterLoadingHint", T("화면을 터치하면 바로 시작할 수 있어요", "Tap to start right away"));
    _setTxt("pastWeekTitle", T("🏆 지난 주간 랭킹 (TOP 3)", "🏆 Last Week's Ranking (TOP 3)"));
    _setTxt("pastWeekSubTxt", T("매주 일 0시 초기화 · TOP 3 보관", "Resets Sun 00:00 KST · Top 3 kept"));
    // v641: 모달이 열려 있는 중 언어가 바뀌면 현재 주차를 즉시 다시 그림 (캐시 사용 · 재요청 0)
    try { if (_pastWeekState && document.getElementById("pastWeekScreen")?.classList.contains("open")) renderPastWeekCurrent(); } catch (e) {}
    // v447: 🎁 주간 랭킹 보상 안내 모달
    _setTxt("weeklyRewardInfoTitle", T("🎁 주간 랭킹 보상", "🎁 Weekly Ranking Rewards"));
    _setTxt("weeklyRewardInfoSub", T("일반 · 하드 · 랭크 · 집사 · 낚시 동일", "Same for Normal · Hard · Ranked · Butler · Fishing")); // v535: 하드 독립 보드 추가 — 5개 보드 동일 지급
    _setTxt("wriRank1", T("1위", "1st")); _setTxt("wriName1", T("5주사위 3개", "5-dice ×3"));
    _setTxt("wriRank2", T("2위", "2nd")); _setTxt("wriName2", T("5주사위 2개", "5-dice ×2"));
    _setTxt("wriRank3", T("3위", "3rd")); _setTxt("wriName3", T("5주사위 1개", "5-dice ×1"));
    _setTxt("wriRank4", T("4~10위", "4–10th")); _setTxt("wriName4", T("4주사위 1개", "4-dice ×1"));
    _setTxt("wriRank5", T("11~30위", "11–30th")); _setTxt("wriName5", T("3주사위 1개", "3-dice ×1"));
    _setTxt("weeklyRewardInfoCloseBtn", T("닫기", "Close"));
    _setAriaLabel("closeWeeklyRewardInfoBtn", T("닫기", "Close"));
    _setAriaLabel("weeklyRewardInfoBtn", T("주간 랭킹 보상 안내", "Weekly ranking rewards"));
    // Cat rescue popup (static defaults; live text is re-rendered on open)
    _setTxt("catRescueTitle", T("🐈 길고양이를 만났어요!", "🐈 You found a stray cat!"));
    _setTxt("catRescueMsg", T("사료를 주면 절반의 확률로 임시보호소에 입주해요!", "Feed for a 50% chance to rescue! Churu is 100%!"));
    _setTxt("catRescueOwn", T("보유 중", "Owned"));
    _setTxt("catRescueGold", T("💰 보유 골드: 0 G", "💰 Gold: 0 G"));
    try { if (typeof _catRescueBtnHtml === "function") _setHtml("catRescueBtns", _catRescueBtnHtml()); } catch (e) {}

    // ---- Mode / weather badges (live values) ----
    let ranked = false, _kidsLang = false;
    try { ranked = (typeof isRankedRun === "function") ? !!isRankedRun() : false; _kidsLang = (typeof isKidsModeActive === "function") ? !!isKidsModeActive() : false; } catch (e) {}
    _setTxt("runModeBadge", ranked ? T("랭크", "RANKED") : _kidsLang ? T("집사 모드", "BUTLER") : T("일반", "NORMAL"));
    _setTxt("resModeBadge", ranked ? T("🏆 랭크 게임", "🏆 Ranked Mode") : _kidsLang ? T("🐾 집사 모드", "🐾 Butler Mode") : T("⚔️ 일반 게임", "⚔️ Normal Mode"));
    let wId = "clear";
    try { if (typeof runWeather !== "undefined" && runWeather) wId = runWeather; } catch (e) {}
    let wIcon = "☀️";
    try { if (typeof WEATHERS !== "undefined" && WEATHERS[wId]) wIcon = WEATHERS[wId].icon; } catch (e) {}
    _setTxt("weatherBadge", `${wIcon} ${weatherNameDisp(wId)}`);

    // ---- Re-render dynamic Phase 1 widgets in the active language ----
    try { if (typeof updateRunModeBadge === "function") updateRunModeBadge(); } catch (e) {}
    try { if (typeof updateWeatherBadge === "function") updateWeatherBadge(); } catch (e) {}
    try { if (typeof renderCharGrid === "function") renderCharGrid(); } catch (e) {}
    try { if (typeof refreshJigsawBtn === "function") refreshJigsawBtn(); } catch (e) {}
    try { if (typeof renderLivePlayersBox === "function") renderLivePlayersBox(); } catch (e) {}
    try { if (typeof renderMyWeeklyBar === "function") renderMyWeeklyBar(); } catch (e) {}
    try { if (typeof updateWeeklyRankTitle === "function") updateWeeklyRankTitle(); } catch (e) {}
    try { if (typeof updateShareRecordBtnLabel === "function") updateShareRecordBtnLabel(); } catch (e) {}
    try { if (typeof refreshResumeBar === "function") refreshResumeBar(); } catch (e) {}
    try {
      if (typeof renderRankList === "function" && typeof loadRanks === "function") {
        const cur = (window._lastRanks && window._lastRanks.length) ? window._lastRanks : ((typeof rankDisplayListForBoard === "function") ? rankDisplayListForBoard(window._rankBoard || "normal") : loadRanks(window._rankBoard || "normal"));
        renderRankList("rankList", cur);
        renderRankList("resRankList", cur);
      }
    } catch (e) {}
    // v563: 🔍 그 판 정보 구경하기 모달이 열려 있으면 현재 언어로 다시 그림
    try { if (window._rankDetailCur && document.getElementById("rankDetailModal")?.classList.contains("open")) openRankDetail(window._rankDetailCur.listId, window._rankDetailCur.idx); } catch (e) {}
    // v387: gold ticker static texts + queue (market / inquiry) rebuilt in the active language
    try { if (typeof applyTickerLang === "function") applyTickerLang(); } catch (e) {}
    // v388: devlog button + modal title/entries in the active language
    try { if (typeof applyDevlogLang === "function") applyDevlogLang(); } catch (e) {}
    // v391: pre-run spec summary modal (normal mode) in the active language
    try { if (typeof applyPreRunSpecLang === "function") applyPreRunSpecLang(); } catch (e) {}
    // v402: 🐾 자녀 모드 버튼·랭킹 탭 노출/언어 갱신
    try { if (typeof refreshKidsModeAccessUI === "function") refreshKidsModeAccessUI(); } catch (e) {}
    // v418: 🏎️ 제로백측정 버튼·랭킹 탭 노출/언어 갱신
    try { if (typeof refreshZerobackAccessUI === "function") refreshZerobackAccessUI(); } catch (e) {}
    // v445: 🎲 황금 주사위 모달·버튼 언어 갱신
    try { if (typeof applyDiceLang === "function") applyDiceLang(); } catch (e) {}
    // v529: 🏠 우리집 모달 라벨·제목(KO/EN · 방문 모드 제목 포함) 갱신 — ws-social.js 정의
    try { if (typeof updateMyHomeLang === "function") updateMyHomeLang(); } catch (e) {}
    // v530: 🐠 수족관 라벨·방 이름·도감 제목·토스트 갱신 — ws-social.js 정의
    try { if (typeof updateAquariumLang === "function") updateAquariumLang(); } catch (e) {}
    // v532: 🏷️ 거래소 필터 탭 라벨(KO/EN: 전체·🏠 우리집·스킨·스킨권·거래완료) 갱신 — ws-social.js 정의
    try { if (typeof updateMarketLang === "function") updateMarketLang(); } catch (e) {}
    // v567: 🐾 입양 보내기 · 👑 시조의 고양이/물고기 라벨 갱신 — ws-social.js 정의
    try { if (typeof updateAdoptOutLang === "function") updateAdoptOutLang(); } catch (e) {}
    // v619: 🛡️ 복귀 1초 멈춤 토글 라벨(KO/EN · ON/OFF) 동기화
    try { if (typeof syncResumeGraceToggle === "function") syncResumeGraceToggle(); } catch (e) {}
  }

  function setLang(lang) {
    const next = lang === "en" ? "en" : "ko";
    LANG = next;
    try { localStorage.setItem(LANG_KEY, next); } catch (e) {}
    applyLang();
  }
  function _bindLangToggle() {
    const ko = document.getElementById("langKoBtn");
    const en = document.getElementById("langEnBtn");
    if (ko) ko.addEventListener("click", () => setLang("ko"));
    if (en) en.addEventListener("click", () => setLang("en"));
    // v426: gate KR/EN buttons share the same language state
    const gko = document.getElementById("gateLangKoBtn");
    const gen = document.getElementById("gateLangEnBtn");
    if (gko) gko.addEventListener("click", () => setLang("ko"));
    if (gen) gen.addEventListener("click", () => setLang("en"));
  }
  // === v619: 🛡️ 복귀 1초 멈춤 ON/OFF 토글 (기본 OFF) — localStorage "ws_resume_grace_on" === "1" 일 때만 ON ===
  const RESUME_GRACE_KEY = "ws_resume_grace_on";
  function isResumeGraceOn() {
    try { return localStorage.getItem(RESUME_GRACE_KEY) === "1"; } catch (e) { return false; }
  }
  function syncResumeGraceToggle() {
    const on = isResumeGraceOn();
    const lbl = T(on ? "복귀 1초 멈춤 · ON" : "복귀 1초 멈춤 · OFF", on ? "1s Resume Pause · ON" : "1s Resume Pause · OFF");
    // v621: 🎚️ 로비 제거 → 레벨업/스킬 선택창(#levelScreen) 버튼과 동기화
    ["pauseGraceToggleBtn", "levelGraceToggleBtn"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = lbl;
      try { el.setAttribute("aria-pressed", on ? "true" : "false"); } catch (e) {}
      try { el.classList.toggle("on", on); } catch (e) {}
    });
  }
  function toggleResumeGrace() {
    const next = !isResumeGraceOn();
    try { localStorage.setItem(RESUME_GRACE_KEY, next ? "1" : "0"); } catch (e) {}
    // OFF 로 끄는 즉시 남아 있던 그레이스도 제거 (복귀 직후 바로 끈 경우 고정 방지)
    if (!next) { try { if (typeof _resumeGraceT !== "undefined") _resumeGraceT = 0; } catch (e) {} }
    syncResumeGraceToggle();
    return next;
  }
  /* v384-i18n:end */

  // 3 Playable Characters + v472 4th Character 꿀밍(성기사) + Skins (purely cosmetic)
  // v472: job(직업) · trait(한 줄 특성) — 캐릭터 변경 팝업의 직업 필터 탭(전체/마법사/성기사)이 이 job 으로 무한 확장된다
  const CHAR_JOBS = [
    { id: "all",     name: "전체",   nameEn: "All" },
    { id: "wizard",  name: "마법사", nameEn: "Wizard" },
    { id: "paladin", name: "성기사", nameEn: "Paladin" },
    { id: "ranger",  name: "신녀", nameEn: "Shrine Maiden" },
  ];
  // v598: ⚔️ 난이도 오름차순 정렬 — 꿀밍(paladin) → 권진아(kwon) → 애(ae) → 분주한도서관(lib) → 녹(nok)
  //   (저장된 selectedCharId · 스킨 · 통계 · unlocks · RANK_EXCLUDED_NICKS 는 전부 id 키 기준 그대로)
  const CHARS = [
    { id: "paladin", job: "paladin", name: "꿀밍",     idle: "paladinIdle", cast: "paladinCast", perk: "신성한 결계", sigName: "신성한 결계", sigIcon: "✨", aura: false, trait: "근거리 · 슬로우",   traitEn: "Melee · Slow",    img: "./assets/ws/paladin_idle.png?v=642" },
    { id: "kwon", job: "wizard", name: "권진아",       idle: "kwonIdle", cast: "kwonCast", perk: "스톱",          sigName: "스톱",          sigIcon: "⏱️", aura: true,  trait: "중거리 · 시간정지", traitEn: "Mid-range · Time Stop",  img: "./assets/ws/kwon_idle.png?v=642" },
    { id: "ae",   job: "wizard", name: "애",           idle: "aeIdle",   cast: "aeCast",   perk: "앱솔루트 배리어", sigName: "앱솔루트 배리어", sigIcon: "🛡️", aura: false, trait: "중거리 · 보호막",   traitEn: "Mid-range · Barrier",    img: "./assets/ws/ae_idle.png?v=642" },
    { id: "lib",  job: "wizard", name: "분주한도서관", idle: "wizIdle",  cast: "wizCast",  perk: "미러 이미지",    sigName: "미러 이미지",    sigIcon: "👥", aura: false, trait: "중거리 · 분신",     traitEn: "Mid-range · Clone",      img: "./assets/ws/wiz_idle.png?v=642" },
    { id: "nok", job: "ranger", name: "녹", idle: "nokIdle", cast: "nokCast", perk: "깃털 스텝", sigName: "깃털 스텝", sigIcon: "🪶", aura: false, comingSoon: false, trait: "원거리 · 다중공격", traitEn: "Ranged · Multi-hit", img: "./assets/ws/nok_idle.png?v=642" }, // v597: 🪶 신캐 녹 정식 무료 출시 (comingSoon: false · v583 특수 스킬명 '깃털 스텝')
  ];
  // === v598: ⚔️ 캐릭터 난이도 표시 — ◆ 다이아 5칸(채움 = 단계) + 한 단어 라벨 (KO/EN) ===
  //   ※ 설명·괄호·부가 문구 절대 없음! 스킨 선택 버튼 바로 위(#heroShowcase)에만 표시
  //   색: 쉬움 mint #34d399 · 보통 gold #f5c451 · 어려움 orange #fb923c · 매우 어려움 rose #fb7185 (빈 칸 rgba(255,255,255,0.22))
  const CHAR_DIFFICULTY = {
    paladin: { level: 1, label: "쉬움",      labelEn: "Easy",      tier: "easy"   },
    kwon:    { level: 2, label: "보통",      labelEn: "Normal",    tier: "normal" },
    ae:      { level: 2, label: "보통",      labelEn: "Normal",    tier: "normal" },
    lib:     { level: 3, label: "어려움",    labelEn: "Hard",      tier: "orange" }, // v599: ◆◆◆◇◇ 어려움(Hard) — 앰버 오렌지 #fb923c
    nok:     { level: 4, label: "매우 어려움", labelEn: "Very Hard", tier: "hard"   },
  };
  function charDifficultyOf(c) {
    const id = (c && typeof c === "object") ? c.id : c;
    return CHAR_DIFFICULTY[id] || CHAR_DIFFICULTY.lib;
  }
  function charDifficultyHtml(c) {
    const d = charDifficultyOf(c);
    const lv = Math.max(0, Math.min(5, Number(d.level) || 0));
    let pips = "";
    for (let i = 0; i < 5; i++) pips += `<span class="hero-diff-pip ${i < lv ? "on" : "off"}">${i < lv ? "◆" : "◇"}</span>`;
    const label = LANG === "en" ? d.labelEn : d.label;
    return `<div class="hero-show-diff diff-${d.tier}" id="heroDiffRow" data-char="${(c && c.id) || ""}" data-level="${lv}" role="img" aria-label="${label}"><span class="hero-diff-pips" aria-hidden="true">${pips}</span> <span class="hero-diff-label">${label}</span></div>`;
  }
  const SKINS = {
    lib: [
      { id: "default", name: "기본 스킨",   price: 0,  idle: "wizIdle",      cast: "wizCast",      img: "./assets/ws/wiz_idle.png?v=642" },
      { id: "santa",   name: "산타 복장",   price: 10,  idle: "wizSantaIdle", cast: "wizSantaCast", img: "./assets/ws/wiz_santa_idle.png?v=642" },
      { id: "beggar",  name: "거지 마법사", price: 5,  idle: "wizBeggarIdle", cast: "wizBeggarCast", img: "./assets/ws/wiz_beggar_idle.png?v=642" },
      { id: "pajama",  name: "별빛 파자마", price: 10, idle: "wizPajamaIdle",cast: "wizPajamaCast",img: "./assets/ws/wiz_pajama_idle.png?v=642" },
      { id: "school",  name: "블레이저 교복", price: 10, idle: "wizSchoolIdle", cast: "wizSchoolCast", img: "./assets/ws/wiz_school_idle.png?v=642" },
      { id: "hanbok",  name: "갓 선비 도포",  price: 10, idle: "wizHanbokIdle",  cast: "wizHanbokCast",  img: "./assets/ws/wiz_hanbok_idle.png?v=642" },
      { id: "swim",    name: "블랙 수영복",   price: 15, idle: "wizSwimIdle",   cast: "wizSwimCast",   img: "./assets/ws/wiz_swim_idle.png?v=642" },
      { id: "catbutler", name: "고양이 집사", price: 15, idle: "wizCatbutlerIdle", cast: "wizCatbutlerCast", img: "./assets/ws/wiz_catbutler_idle.png?v=642" },
      { id: "phantom", name: "괴도 턱시도", nameEn: "Phantom Tuxedo", price: 20, idle: "wizPhantomIdle", cast: "wizPhantomCast", img: "./assets/ws/wiz_phantom_idle.png?v=642" }, // v546: 🎩 도서관 '괴도·턱시도' 프리미엄 스킨 (20장 · 정식 상시)
      { id: "quokka", name: "막구 쿼카 인형탈", price: 20, collab: true, idle: "wizQuokkaIdle", cast: "wizQuokkaCast", img: "./assets/ws/wiz_quokka_idle.png?v=642" },
    ],
    kwon: [
      { id: "default", name: "기본 스킨",   price: 0,  idle: "kwonIdle",      cast: "kwonCast",      img: "./assets/ws/kwon_idle.png?v=642" },
      { id: "santa",   name: "산타 복장",   price: 10,  idle: "kwonSantaIdle", cast: "kwonSantaCast", img: "./assets/ws/kwon_santa_idle.png?v=642" },
      { id: "beggar",  name: "각설이 사제", price: 5,  idle: "kwonBeggarIdle", cast: "kwonBeggarCast", img: "./assets/ws/kwon_beggar_idle.png?v=642" },
      { id: "pajama",  name: "토끼 파자마", price: 10, idle: "kwonPajamaIdle",cast: "kwonPajamaCast",img: "./assets/ws/kwon_pajama_idle.png?v=642" },
      { id: "school",  name: "세일러 교복", price: 10, idle: "kwonSchoolIdle", cast: "kwonSchoolCast", img: "./assets/ws/kwon_school_idle.png?v=642" },
      { id: "hanbok",  name: "궁중 아씨 한복", price: 10, idle: "kwonHanbokIdle", cast: "kwonHanbokCast", img: "./assets/ws/kwon_hanbok_idle.png?v=642" },
      { id: "swim",    name: "버건디 수영복", price: 15, idle: "kwonSwimIdle",  cast: "kwonSwimCast",   img: "./assets/ws/kwon_swim_idle.png?v=642" },
      { id: "catbutler", name: "고양이 집사", price: 15, idle: "kwonCatbutlerIdle", cast: "kwonCatbutlerCast", img: "./assets/ws/kwon_catbutler_idle.png?v=642" },
      { id: "quokka", name: "막구 쿼카 인형탈", price: 20, collab: true, idle: "kwonQuokkaIdle", cast: "kwonQuokkaCast", img: "./assets/ws/kwon_quokka_idle.png?v=642" },
    ],
    paladin: [
      { id: "default", name: "기본 스킨", price: 0, idle: "paladinIdle", cast: "paladinCast", img: "./assets/ws/paladin_idle.png?v=642" },
      { id: "santa",   name: "산타 복장", nameEn: "Santa Outfit", price: 10, idle: "paladinSantaIdle", cast: "paladinSantaCast", img: "./assets/ws/paladin_santa_idle.png?v=642" }, // v527: 🎅 산타 성기사 스킨 (10장 · 산타 시리즈 · 기본 다음 순서)
      { id: "beggar",  name: "거지 성기사", nameEn: "Beggar Paladin", price: 5, idle: "paladinBeggarIdle", cast: "paladinBeggarCast", img: "./assets/ws/paladin_beggar_idle.png?v=642" }, // v520: 🪣 거지 성기사 스킨 (5장 · 거지 시리즈)
      { id: "pajama",  name: "파자마", nameEn: "Pajamas", price: 10, idle: "paladinPajamaIdle", cast: "paladinPajamaCast", img: "./assets/ws/paladin_pajama_idle.png?v=642" }, // v545: 🛌 파자마 스킨 (10장 · 파자마 시리즈)
      { id: "school",  name: "교복", nameEn: "School Uniform", price: 10, idle: "paladinSchoolIdle", cast: "paladinSchoolCast", img: "./assets/ws/paladin_school_idle.png?v=642" }, // v550: 🎓 교복 스킨 (10장 · 교복 시리즈)
      { id: "hanbok",  name: "한복", nameEn: "Hanbok", price: 10, idle: "paladinHanbokIdle", cast: "paladinHanbokCast", img: "./assets/ws/paladin_hanbok_idle.png?v=642" }, // v574: 👘 한복 스킨 (10장 · 한복 시리즈)
      { id: "fishing", name: "낚시꾼", nameEn: "Angler", price: 15, idle: "paladinFishingIdle", cast: "paladinFishingCast", img: "./assets/ws/paladin_fishing_idle.png?v=642" }, // v528: 🎣 낚시꾼 스킨 (15장 · 고양이 집사 카운터파트)
      { id: "swim", name: "네이비 수영복", nameEn: "Navy Swimsuit", price: 15, idle: "paladinSwimIdle", cast: "paladinSwimCast", img: "./assets/ws/paladin_swim_idle.png?v=642" }, // v630: 🏖️ 꿀밍 '네이비 수영복' 스킨 (15장 · 수영복 시리즈)
      { id: "catbutler", name: "고양이 집사", price: 15, hidden: true, idle: "paladinCatbutlerIdle", cast: "paladinCatbutlerCast", img: "./assets/ws/paladin_catbutler_idle.png?v=642" }, // v482: 상점 숨김 (엽서·직소 26단계는 유지)
      { id: "quokka", name: "막구 쿼카 인형탈", price: 20, collab: true, idle: "paladinQuokkaIdle", cast: "paladinQuokkaCast", img: "./assets/ws/paladin_quokka_idle.png?v=642" },
    ],
    ae: [
      { id: "default", name: "기본 스킨",     price: 0,  idle: "aeIdle",      cast: "aeCast",      img: "./assets/ws/ae_idle.png?v=642" },
      { id: "santa",   name: "산타 복장",     price: 10,  idle: "aeSantaIdle", cast: "aeSantaCast", img: "./assets/ws/ae_santa_idle.png?v=642" },
      { id: "beggar",  name: "꼬마 각설이",   price: 5,  idle: "aeBeggarIdle", cast: "aeBeggarCast", img: "./assets/ws/ae_beggar_idle.png?v=642" },
      { id: "pajama",  name: "곰돌이 파자마", price: 10, idle: "aePajamaIdle",cast: "aePajamaCast",img: "./assets/ws/ae_pajama_idle.png?v=642" },
      { id: "school",  name: "꼬마 학생복",   price: 10, idle: "aeSchoolIdle", cast: "aeSchoolCast", img: "./assets/ws/ae_school_idle.png?v=642" },
      { id: "hanbok",  name: "색동 한복",     price: 10, idle: "aeHanbokIdle",  cast: "aeHanbokCast",  img: "./assets/ws/ae_hanbok_idle.png?v=642" },
      { id: "swim",    name: "오리튜브 바캉스", price: 15, idle: "aeSwimIdle",  cast: "aeSwimCast",   img: "./assets/ws/ae_swim_idle.png?v=642" },
      { id: "catbutler", name: "고양이 집사", price: 15, idle: "aeCatbutlerIdle", cast: "aeCatbutlerCast", img: "./assets/ws/ae_catbutler_idle.png?v=642" },
      { id: "quokka", name: "막구 쿼카 인형탈", price: 20, collab: true, idle: "aeQuokkaIdle", cast: "aeQuokkaCast", img: "./assets/ws/ae_quokka_idle.png?v=642" },
    ],
    nok: [
      { id: "default", name: "기본 스킨", nameEn: "Default", cost: 0, free: true, img: "./assets/ws/nok_idle.png?v=642", idle: "nokIdle", cast: "nokCast" },
      { id: "hanbok", name: "청옥 한복", nameEn: "Jade Hanbok", price: 10, idle: "nokHanbokIdle", cast: "nokHanbokCast", img: "./assets/ws/nok_hanbok_idle.png?v=642" }, // v625: 👘 녹 첫 스킨 '청옥 한복' (10장 · 한복 시리즈)
      { id: "swim", name: "에메랄드 수영복", nameEn: "Emerald Swimsuit", price: 15, idle: "nokSwimIdle", cast: "nokSwimCast", img: "./assets/ws/nok_swim_idle.png?v=642" }, // v630: 🏖️ 녹 '에메랄드 수영복' 스킨 (15장 · 수영복 시리즈)
      { id: "phantom", name: "괴도 턱시도", nameEn: "Phantom Tuxedo", price: 20, idle: "nokPhantomIdle", cast: "nokPhantomCast", img: "./assets/ws/nok_phantom_idle.png?v=642" }, // v642: 🎩 녹 '괴도 턱시도' 신규 프리미엄 스킨 (20장 · 3포즈 · 엽서 · 직소 38단계)
    ],
  };
  let selectedCharId = "paladin"; // v599: 기본 첫 표시 캐릭터 = 꿀밍(성기사) — 저장된 선택이 없는 신규·게스트용 ("lib" → "paladin" · 기존 저장값/이어하기는 그대로)
  let skinModalCharId = "lib";
  const curChar = () => CHARS.find(c => c.id === selectedCharId) || CHARS[0];
  function _safeMeta() {
    try { return (typeof meta === "object" && meta) ? meta : null; } catch (e) { return null; }
  }
  function getEquippedSkinId(cid) {
    const m = _safeMeta();
    const eq = (m && m.equippedSkins && m.equippedSkins[cid]) || "default";
    const sk = (SKINS[cid] || []).find(s => s.id === eq);
    // v482: hidden 스킨(예: 꿀밍 고양이 집사)은 착용 상태여도 기본 스킨으로 폴백 (ownedSkins 기록은 보존)
    return (sk && !sk.hidden) ? eq : "default";
  }
  // v482: 로드 시 숨김 처리된 스킨을 착용 중이면 기본 스킨으로 폴백 (구매/소유 기록 ownedSkins 는 삭제하지 않음)
  function normalizeHiddenEquippedSkins(eq) {
    const out = (eq && typeof eq === "object") ? eq : {};
    Object.keys(out).forEach(cid => {
      const sk = (SKINS[cid] || []).find(s => s.id === out[cid]);
      if (sk && sk.hidden) out[cid] = "default";
    });
    return out;
  }
  // v350: 유료 스킨 중복 보유 허용 — ownedSkins[key]는 개수(정수). 구버전 true는 1개로 호환
  function skinOwnedCount(key) {
    const m = _safeMeta();
    const v = (m && m.ownedSkins && typeof m.ownedSkins === "object") ? m.ownedSkins[key] : 0;
    if (v === true) return 1;
    return Math.max(0, Math.floor(Number(v) || 0));
  }
  function isSkinOwned(cid, sid) {
    if (sid === "default") return true;
    return skinOwnedCount(`${cid}_${sid}`) > 0;
  }
  // v355: 유료 스킨 컬렉션 — 고유 유료 스킨 1종당 쿨감 0.1% (랭크 제외, 중복 보유·기본 스킨 제외)
  function uniquePaidSkinCount() {
    let n = 0;
    Object.keys(SKINS).forEach(cid => {
      (SKINS[cid] || []).forEach(sk => {
        if (sk.hidden) return; // v482: 숨김 스킨은 컬렉션 카운트에서 제외
        if (sk.price > 0 && isSkinOwned(cid, sk.id)) n++;
      });
    });
    return n;
  }
  function totalPaidSkinCount() {
    let n = 0;
    Object.keys(SKINS).forEach(cid => {
      (SKINS[cid] || []).forEach(sk => { if (!sk.hidden && sk.price > 0) n++; });
    });
    return n;
  }
  const skinCdr = () => isMetaBonusDisabled() ? 1.0 : Math.max(0.5, 1 - uniquePaidSkinCount() * 0.001); // v430: 랭크(공정 모드)에서만 스킨 컬렉션 쿨감 보너스 없음 · 일반·자녀 모드 적용
  function getActiveSkin(cid) {
    const sid = getEquippedSkinId(cid);
    const list = SKINS[cid] || [];
    if (sid !== "default" && isSkinOwned(cid, sid)) {
      return list.find(s => s.id === sid) || list[0];
    }
    return list[0];
  }
  function openSkinModal(cid) {
    // v500: 출시 예정 캐릭터(녹) 스킨 버튼 — selectedCharId/모달 오염 없이 토스트만
    const _soonC = CHARS.find(x => x.id === cid);
    if (_soonC && isCharComingSoon(_soonC)) { if (typeof showToast === "function") showToast(T("출시 예정인 캐릭터예요!", "Coming soon!")); return; } // v583: 녹은 베타 관리자만 통과
    // v494: 잠긴 꿀밍 스킨 버튼 — selectedCharId 오염 없이 해금 확인/출시 예정 안내
    if (cid === "paladin" && !isPaladinSelectable()) {
      if (isPaladinSoonLock()) { if (typeof showToast === "function") showToast(T("출시 예정인 캐릭터예요!", "This character is coming soon!")); }
      else openPalUnlockModal();
      return;
    }
    skinModalCharId = cid;
    selectedCharId = cid;
    _heroSetPreview(null);
    renderCharGrid();
    renderSkinModal();
    const scr = document.getElementById("skinScreen");
    if (scr) scr.classList.add("open");
  }
  function renderSkinModal() {
    const c = CHARS.find(x => x.id === skinModalCharId) || CHARS[0];
    const ttl = document.getElementById("skinModalTitle");
    if (ttl) ttl.textContent = `👗 ${charSigDisp(c)} ${T("스킨", "Skins")}`;
    const tkEl = document.getElementById("skinTicketAmt");
    const m = _safeMeta();
    const tickets = Math.max(0, Math.floor(Number((m && m.skinTickets) || 0)));
    if (tkEl) tkEl.textContent = tickets.toLocaleString();
    const colEl = document.getElementById("skinCollectionLine");
    if (colEl) {
      const paidOwned = uniquePaidSkinCount();
      const paidTotal = totalPaidSkinCount();
      colEl.textContent = `✨ 유료 스킨 컬렉션 ${paidOwned}/${paidTotal} · 쿨감 ${paidOwned > 0 ? "-" : ""}${(paidOwned * 0.1).toFixed(1)}% (랭크 제외)`;
    }
    const grid = document.getElementById("skinGrid");
    if (!grid) return;
    const collabGrid = document.getElementById("skinCollabGrid");
    const gridRoots = collabGrid ? [grid, collabGrid] : [grid];
    const qsa = (sel) => { const out = []; gridRoots.forEach(r => r.querySelectorAll(sel).forEach(x => out.push(x))); return out; };
    const eqId = getEquippedSkinId(c.id);
    // v469: ✨ 기간한정 콜라보 스킨 하단 4칸 분리 — 상단 4×4(16칸) 상시 스킨 + 구분선/라벨 + 하단 4×1(4칸) 콜라보
    //       SKINS 항목의 collab: true 플래그로만 분리 렌더 (구매·착용·엽서·컬렉션·쿨감·거래소 데이터/동작은 v468과 동일)
    const SKIN_SLOT_TOTAL = 16;        // 상단 상시 스킨 4×4
    const SKIN_COLLAB_SLOT_TOTAL = 4;  // 하단 콜라보 4×1
    const allList = (SKINS[c.id] || []).filter(s => !s.hidden).slice().sort((a, b) => (a.price || 0) - (b.price || 0)); // v482: hidden 스킨은 상점에서 숨김
    const list = allList.filter(s => !s.collab);
    const collabList = allList.filter(s => !!s.collab);
    const collabLbl = document.getElementById("skinCollabLabel");
    if (collabLbl) collabLbl.textContent = T("✨ 기간한정 콜라보 스킨 · ~1/9까지", "✨ Limited Collab Skins · Until Jan 9");
    const skinCardHtml = (s) => {
      const owned = isSkinOwned(c.id, s.id);
      const active = owned && eqId === s.id;
      // v350: 중복 보유 시 ×N 배지
      const dupCnt = (owned && s.id !== "default") ? skinOwnedCount(`${c.id}_${s.id}`) : 0;
      const dupBadge = dupCnt >= 2 ? `<span style="position:absolute;top:2px;left:3px;padding:0 4px;border-radius:999px;background:rgba(15,23,42,0.92);border:1px solid rgba(253,186,116,0.7);color:#fed7aa;font-size:8.6px;font-weight:900;line-height:1.45;z-index:2;">×${dupCnt}</span>` : "";
      const previewHtml = owned
        ? `<img src="${s.img}" alt="${s.name}" style="height:30px;max-height:30px;max-width:100%;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 3px 4px rgba(0,0,0,0.65));" />`
        : `<div style="width:34px;height:34px;border-radius:8px;border:1.5px dashed rgba(226,185,111,0.5);background:rgba(15,23,42,0.85);display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:900;color:#e2b96f;">?</div>`;
      const btnHtml = active
        ? `<button type="button" disabled style="width:100%;padding:3px 2px;border-radius:6px;border:1px solid #34d399;background:rgba(16,185,129,0.22);color:#a7f3d0;font-size:9.5px;font-weight:900;line-height:1.15;white-space:nowrap;">✓ 착용중</button>`
        : owned
          ? `<button type="button" data-skin-equip="${s.id}" style="width:100%;padding:3px 2px;border-radius:6px;border:1px solid #e2b96f;background:#273247;color:#fef3c7;font-size:9.5px;font-weight:900;line-height:1.15;cursor:pointer;white-space:nowrap;">착용</button>`
          : `<button type="button" data-skin-buy="${s.id}" style="width:100%;padding:3px 2px;border-radius:6px;border:1px solid ${tickets >= s.price ? "#e2b96f" : "#475569"};background:${tickets >= s.price ? "linear-gradient(180deg,#b45309,#78350f)" : "#1e293b"};color:${tickets >= s.price ? "#fef3c7" : "#94a3b8"};font-size:9.5px;font-weight:900;line-height:1.15;cursor:pointer;white-space:nowrap;">🎫 ${s.price}장</button>`;
      // v360: 엽서 이미지가 있는 스킨만 🖼️ 버튼 표시 (한복 스킨은 엽서 미제작)
      // v468: 막구 쿼카 인형탈 엽서 3종은 직소 퍼즐(24단계)에 넣지 않고 스킨 상점 엽서 보기 전용(SKIN_EXTRA_POSTCARDS)으로 인식
      let hasPostcard = false;
      try {
        const pcFile = `${c.id}_${s.id}.jpg`;
        hasPostcard = (Array.isArray(JIGSAW_POSTCARDS) && JIGSAW_POSTCARDS.indexOf(pcFile) >= 0)
          || (Array.isArray(SKIN_EXTRA_POSTCARDS) && SKIN_EXTRA_POSTCARDS.indexOf(pcFile) >= 0);
      } catch (e) {}
      const postcardBtnHtml = (owned && hasPostcard)
        ? `<button type="button" data-skin-postcard="${s.id}" aria-label="엽서 보기" title="엽서 보기" style="position:absolute;top:-2px;right:-2px;width:21px;height:21px;padding:0;border-radius:6px;border:1px solid rgba(226,185,111,0.6);background:rgba(19,27,44,0.96);color:#e2b96f;font-size:10.5px;font-weight:900;cursor:pointer;line-height:1;display:flex;align-items:center;justify-content:center;">🖼️</button>`
        : "";
      // v469: 콜라보 스킨은 은은한 골드/하늘빛 테두리·배경 강조 (상시 스킨 마크업은 v468 그대로)
      const isCollab = !!s.collab;
      const cardBorder = isCollab ? (active ? "#fde68a" : "rgba(125,211,252,0.62)") : (active ? "#e2b96f" : "rgba(226,185,111,0.32)");
      const cardBg = isCollab ? "linear-gradient(180deg,#20305a,#111c36)" : "linear-gradient(180deg,#1b263b,#111929)";
      const cardNameColor = isCollab ? "#fef3c7" : "#f8f3e6";
      return `
        <div class="skin-card${isCollab ? " skin-card-collab" : ""}"${isCollab ? ' data-skin-collab="1"' : ""} style="position:relative;min-width:0;aspect-ratio:1/1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:2px 3px 3px;box-sizing:border-box;overflow:hidden;background:${cardBg};border:1.5px solid ${cardBorder};border-radius:10px;">
          ${dupBadge}
          <div class="skin-card-title" title="${s.name}" style="flex:0 0 auto;max-width:100%;font-size:9px;font-weight:900;color:${cardNameColor};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.2;letter-spacing:-0.02em;">${s.name}</div>
          <div class="skin-card-preview" style="position:relative;width:100%;height:30px;flex:0 0 30px;display:flex;align-items:center;justify-content:center;">
            ${previewHtml}
            ${postcardBtnHtml}
          </div>
          <div class="skin-card-actions" style="flex:0 0 auto;width:100%;display:flex;">${btnHtml}</div>
        </div>
      `;
    };
    const cardsHtml = list.map(skinCardHtml).join("");
    const collabCardsHtml = collabList.map(skinCardHtml).join("");
    const placeholdersHtml = Array.from({ length: Math.max(0, SKIN_SLOT_TOTAL - list.length) }, () => `
        <div data-skin-soon="1" style="min-width:0;aspect-ratio:1/1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:4px 3px;box-sizing:border-box;overflow:hidden;border:1.5px dashed rgba(100,116,139,0.45);border-radius:10px;background:repeating-linear-gradient(135deg,rgba(15,23,42,0.86) 0 5px,rgba(11,17,30,0.92) 5px 10px);cursor:pointer;">
          <div style="font-size:19px;font-weight:900;color:#475569;line-height:1;text-shadow:0 1px 0 #0b1220;">🔒</div>
          <div style="font-size:9px;font-weight:800;color:#64748b;white-space:nowrap;letter-spacing:-0.02em;line-height:1.15;">출시 예정</div>
        </div>
    `).join("");
    // v469: 하단 콜라보 잠금 칸 — 은은한 골드/하늘빛 점선 테두리 · 🔒 + 콜라보 + 출시 예정
    const collabPlaceholdersHtml = Array.from({ length: Math.max(0, SKIN_COLLAB_SLOT_TOTAL - collabList.length) }, () => `
        <div data-skin-soon="1" data-skin-collab-soon="1" class="skin-card-collab-soon" style="min-width:0;aspect-ratio:1/1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px 3px;box-sizing:border-box;overflow:hidden;border:1.5px dashed rgba(125,211,252,0.42);border-radius:10px;background:repeating-linear-gradient(135deg,rgba(18,30,56,0.88) 0 5px,rgba(11,19,38,0.94) 5px 10px);cursor:pointer;">
          <div style="font-size:18px;font-weight:900;color:#64748b;line-height:1;text-shadow:0 1px 0 #0b1220;">🔒</div>
          <div style="font-size:8.5px;font-weight:900;color:#7dd3fc;white-space:nowrap;letter-spacing:-0.01em;line-height:1.1;">콜라보</div>
          <div style="font-size:9px;font-weight:800;color:#94a3b8;white-space:nowrap;letter-spacing:-0.02em;line-height:1.1;">출시 예정</div>
        </div>
    `).join("");
    grid.innerHTML = cardsHtml + placeholdersHtml;
    if (collabGrid) collabGrid.innerHTML = collabCardsHtml + collabPlaceholdersHtml;
    else grid.innerHTML += collabCardsHtml + collabPlaceholdersHtml;
    qsa("[data-skin-soon]").forEach(el => {
      el.addEventListener("click", () => showToast(el.hasAttribute("data-skin-collab-soon") ? T("🔒 콜라보 스킨 출시 예정이에요!", "🔒 Collab skin coming soon!") : "🔒 출시 예정인 스킨이에요!"));
    });
    qsa("[data-skin-postcard]").forEach(b => {
      b.addEventListener("click", () => {
        const sid = b.dataset.skinPostcard;
        if (!isSkinOwned(c.id, sid)) return;
        const sk = (SKINS[c.id] || []).find(x => x.id === sid);
        if (!sk) return;
        const scr = document.getElementById("postcardScreen");
        const ttl = document.getElementById("postcardTitle");
        const img = document.getElementById("postcardImg");
        if (ttl) ttl.textContent = `🖼️ ${c.sigName} · ${sk.name}`;
        if (img) img.src = `./assets/ws/postcards/${c.id}_${sk.id}.jpg?v=642`;
        if (scr) scr.classList.add("open");
      });
    });
    qsa("[data-skin-equip]").forEach(b => {
      b.addEventListener("click", () => {
        if (!meta.equippedSkins || typeof meta.equippedSkins !== "object") meta.equippedSkins = {};
        meta.equippedSkins[c.id] = b.dataset.skinEquip;
        saveMetaLocal();
        pushMetaToCloud();
        renderCharGrid();
        renderSkinModal();
        showToast("스킨을 착용했어요!");
      });
    });
    qsa("[data-skin-buy]").forEach(b => {
      b.addEventListener("click", () => {
        const sid = b.dataset.skinBuy;
        const sk = (SKINS[c.id] || []).find(x => x.id === sid);
        if (!sk) return;
        const curT = Math.max(0, Math.floor(Number(meta.skinTickets) || 0));
        if (curT < sk.price) { showToast(`스킨권이 ${sk.price - curT}장 부족해요!`); return; }
        meta.skinTickets = curT - sk.price;
        if (!meta.ownedSkins || typeof meta.ownedSkins !== "object") meta.ownedSkins = {};
        // v350: 중복 보유 허용 — 기존 개수 + 1
        meta.ownedSkins[`${c.id}_${sk.id}`] = skinOwnedCount(`${c.id}_${sk.id}`) + 1;
        if (!meta.equippedSkins || typeof meta.equippedSkins !== "object") meta.equippedSkins = {};
        meta.equippedSkins[c.id] = sk.id;
        saveMetaLocal();
        pushMetaToCloud();
        if (typeof syncPowerRank === "function") syncPowerRank();
        renderCharGrid();
        renderSkinModal();
        if (typeof sfx !== "undefined" && sfx.taliOk) sfx.taliOk();
        showToast(`🎁 [${sk.name}] 획득 & 자동 착용!`);
      });
    });
  }
  const _closeSkinBtn = document.getElementById("closeSkinBtn");
  if (_closeSkinBtn) _closeSkinBtn.addEventListener("click", () => document.getElementById("skinScreen")?.classList.remove("open"));
  const _pcScreen = document.getElementById("postcardScreen");
  const _closePcBtn = document.getElementById("closePostcardBtn");
  if (_closePcBtn) _closePcBtn.addEventListener("click", () => _pcScreen?.classList.remove("open"));
  if (_pcScreen) _pcScreen.addEventListener("click", (e) => { if (e.target === _pcScreen) _pcScreen.classList.remove("open"); });

  // v383: passive button click-count telemetry (Firebase RTDB atomic increment · non-blocking · no reward/UI · silent fail)
  const FB_CLICKS_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/metrics/clicks";
  const BTN_CLICK_KEYS = ["pickle", "youtube", "donate", "coupang", "coupang_boots", "coupang_churu", "coupang_fishing", "coupang_food_dice", "share_record", "share_shelter"]; // v415: 공유하기 버튼 클릭 즉시 집계 · v533: coupang_fishing(낚시 모드 쿠팡 낚싯대) · v556: coupang_food_dice(오늘 뭐 먹지? 주사위 결과 쿠팡 링크)
  // v533: 🎣 낚시 모드 쿠팡 낚싯대 링크 — 기본은 기존 COUPANG_URL 연결 (별도 링크로 교체 시 이 한 줄만 변경)
  const COUPANG_URL = "https://link.coupang.com/a/jMItV0qNxY";
  const COUPANG_FISHING_URL = COUPANG_URL;
  function trackBtnClick(key) {
    try {
      // v396: allow silent sponsor-ad click keys (`ad_${safeKey}`) through the same non-visible click tracker
      if (BTN_CLICK_KEYS.indexOf(key) === -1 && !(typeof key === "string" && /^ad_[a-z0-9_]+$/.test(key))) return;
      const kstDate = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      const payload = { total: { ".sv": { increment: 1 } }, [kstDate]: { ".sv": { increment: 1 } } };
      const p = fetch(`${FB_CLICKS_BASE}/${key}.json`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      });
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (e) {}
  }

  // v510: 🎯 캐릭터 픽률 집계 (판 시작 시 1회 · Firebase RTDB atomic increment · non-blocking · silent fail)
  const FB_CHAR_PICKS_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/metrics/char_picks";
  function logCharPick(mode, charId) {
    try {
      const _m = String(mode || "normal").toLowerCase().replace(/[^a-z0-9_-]/g, "") || "normal";
      const _c = String(charId || "lib").toLowerCase().replace(/[^a-z0-9_-]/g, "") || "lib";
      const kstDate = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      const p = fetch(`${FB_CHAR_PICKS_BASE}/${kstDate}/${_m}/${_c}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ".sv": { increment: 1 } }),
        keepalive: true,
      });
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (e) {}
  }

  // v517: 📣 유저 전광판 사용량 집계 (등록 성공 직후 1회 · Firebase RTDB atomic increment · non-blocking · silent fail · 관리자/요로시쿠 제외)
  const FB_MARQUEE_METRICS_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/metrics/marquee";
  function logMarqueeUse(nick) {
    try {
      const _n = String(nick == null ? "" : nick).trim() || "익명";
      if (typeof isRankExcludedNick === "function" && isRankExcludedNick(_n)) return; // 관리자·요로시쿠(테섭) 제외
      const kstDate = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      const _key = (typeof safeNickKey === "function" ? safeNickKey(_n) : encodeURIComponent(_n.toLowerCase()).replace(/%/g, "_").replace(/[.#$[\]/]/g, "_").slice(0, 48));
      const _body = JSON.stringify({ ".sv": { increment: 1 } });
      const _urls = [
        `${FB_MARQUEE_METRICS_BASE}/total.json`,                     // 전체 누적
        `${FB_MARQUEE_METRICS_BASE}/${kstDate}/total.json`,          // 날짜별 누적 (KST)
        `${FB_MARQUEE_METRICS_BASE}/${kstDate}/byNick/${_key}.json`, // 날짜별 유저 사용 횟수
      ];
      for (let i = 0; i < _urls.length; i++) {
        const p = fetch(_urls[i], {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: _body,
          keepalive: true,
        });
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    } catch (e) {}
  }

  // v544: 🎲 주사위 굴리기 횟수 집계 (실제 굴림 1회분 = 티켓 1장 소모 기준 · Firebase RTDB atomic increment · non-blocking · silent fail · 관리자/요로시쿠 제외)
  //   경로: /metrics/dice_rolls/{YYYY-MM-DD(KST)}/{kind} · /metrics/dice_rolls/{YYYY-MM-DD}/total · /metrics/dice_rolls/total
  //   kind: "food" · "fish" · "cat" · "3" · "4" · "5" (v556: food = 오늘 뭐 먹지? 주사위 · 황금 주사위는 보유 주사위 개수 · 구버전 "2"는 v556에서 자동 환불)
  const FB_DICE_ROLLS_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/metrics/dice_rolls";
  function logDiceRoll(kind, count) {
    try {
      const _k = String(kind == null ? "" : kind).toLowerCase().replace(/[^a-z0-9_-]/g, "");
      const _c = Math.max(1, Math.floor(Number(count) || 1));
      if (!_k) return;
      const _nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
      if (typeof isRankExcludedNick === "function" && isRankExcludedNick(_nick)) return; // 관리자·요로시쿠(테섭) 제외
      const kstDate = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
      const _body = JSON.stringify({ ".sv": { increment: _c } });
      const _urls = [
        `${FB_DICE_ROLLS_BASE}/${kstDate}/${_k}.json`, // 날짜별 · 종류별
        `${FB_DICE_ROLLS_BASE}/${kstDate}/total.json`, // 날짜별 누적 (KST)
        `${FB_DICE_ROLLS_BASE}/total.json`,            // 전체 누적
      ];
      for (let i = 0; i < _urls.length; i++) {
        const p = fetch(_urls[i], {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: _body,
          keepalive: true,
        });
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    } catch (e) {}
  }

  // Supporters Popup (live from Firebase /supporters.json)
  const FB_SUPPORTERS_URL = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/supporters.json";
  function _escSup(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]));
  }
  async function openSupportersModal() {
    const scr = document.getElementById("supportersScreen");
    const box = document.getElementById("supportersList");
    if (!scr || !box) return;
    box.innerHTML = `<div style="text-align:center;color:#94a3b8;font-size:12px;padding:18px 0;">불러오는 중...</div>`;
    scr.classList.add("open");
    try {
      const r = await fetch(FB_SUPPORTERS_URL, { cache: "no-store" });
      const data = r.ok ? await r.json() : null;
      const rawList = Array.isArray(data)
        ? data.filter(Boolean)
        : (data && typeof data === "object" ? Object.values(data).filter(Boolean) : []);
      const _supDateKey = (it) => {
        if (!it || typeof it !== "object") return 0;
        if (it.ts) return Number(it.ts) || 0;
        const m = String(it.note || "").match(/(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
        if (!m) return 0;
        return Number(`${m[1]}${m[2].padStart(2, "0")}${m[3].padStart(2, "0")}`);
      };
      const list = rawList.slice().sort((a, b) => _supDateKey(b) - _supDateKey(a));
      if (!list.length) {
        box.innerHTML = `<div style="text-align:center;color:#cbd5e1;font-size:12px;padding:22px 10px;background:rgba(15,23,42,0.75);border:1px dashed rgba(226,185,111,0.35);border-radius:10px;line-height:1.5;">아직 첫 번째 사탕 후원자를 기다리고 있어요 🍬<br><span style="font-size:10.5px;color:#94a3b8;">후원 시 닉네임을 남겨주시면 이곳에 소중히 올려드려요!</span></div>`;
        return;
      }
      // v590: 좌측 번호 역순 표시 — 목록 정렬(최신순)은 그대로 두고 번호만 list.length → 1 (예: 7, 6, … 1)
      box.innerHTML = list.map((it, idx) => {
        const nick = typeof it === "string" ? it : (it.name || it.nick || "익명 후원자");
        const amtRaw = (typeof it === "object" && it.amount != null && it.amount !== "") ? it.amount : null;
        const amtTxt = amtRaw == null ? "" : (typeof amtRaw === "number" ? `${amtRaw.toLocaleString()}원` : String(amtRaw));
        const note = typeof it === "object" && it.note ? String(it.note) : "";
        return `<div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid rgba(244,114,182,0.32);background:rgba(15,23,42,0.88);">
          <span style="font-size:12px;font-weight:900;color:#f472b6;min-width:22px;text-align:center;">${list.length - idx}</span>
          <div style="flex:1;min-width:0;">
            <div style="font-size:12.5px;font-weight:900;color:#fef3c7;">${_escSup(nick)}</div>
            ${note ? `<div style="font-size:10.5px;color:#b8ad96;">${_escSup(note)}</div>` : ""}
          </div>
          ${amtTxt ? `<span style="font-size:12px;font-weight:900;color:#fde047;white-space:nowrap;">${_escSup(amtTxt)}</span>` : `<span style="font-size:13px;">🍬</span>`}
        </div>`;
      }).join("");
    } catch (e) {
      box.innerHTML = `<div style="text-align:center;color:#fca5a5;font-size:12px;padding:18px 0;">목록을 불러오지 못했어요. 잠시 후 다시 열어 주세요.</div>`;
    }
  }
  const _openSupBtn = document.getElementById("openSupportersBtn");
  const _closeSupBtn = document.getElementById("closeSupportersBtn");
  const _supScreen = document.getElementById("supportersScreen");
  if (_openSupBtn) _openSupBtn.addEventListener("click", openSupportersModal);
  if (_closeSupBtn) _closeSupBtn.addEventListener("click", () => _supScreen?.classList.remove("open"));
  if (_supScreen) _supScreen.addEventListener("click", (e) => { if (e.target === _supScreen) _supScreen.classList.remove("open"); });
  const _candyBtn = document.getElementById("candySupportBtn");
  const _candyQrScreen = document.getElementById("candyQrScreen");
  const _closeCandyQrBtn = document.getElementById("closeCandyQrBtn");
  const _isMobileUA = () => /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent || "");
  if (_candyBtn && _candyQrScreen) {
    _candyBtn.addEventListener("click", (e) => {
      if (!_isMobileUA()) {
        e.preventDefault();
        _candyQrScreen.classList.add("open");
      }
    });
  }
  if (_closeCandyQrBtn) _closeCandyQrBtn.addEventListener("click", () => _candyQrScreen?.classList.remove("open"));
  if (_candyQrScreen) _candyQrScreen.addEventListener("click", (e) => { if (e.target === _candyQrScreen) _candyQrScreen.classList.remove("open"); });
  // v383: 버튼 클릭 집계 배선 (비차단 · 보상 없음 · 실패는 조용히 무시)
  const _wireBtnClick = (el, key) => { if (el) el.addEventListener("click", () => trackBtnClick(key)); };
  _wireBtnClick(document.getElementById("titlePickleInstallBtn"), "pickle");
  _wireBtnClick(document.getElementById("titleYoutubeBtn"), "youtube");
  _wireBtnClick(_candyBtn, "donate");
  _wireBtnClick(document.getElementById("candyQrLink"), "donate");
  _wireBtnClick(document.getElementById("titleCoupangBtn"), "coupang");
  // === v472: 새 로비 — 대표 캐릭터 1명 크게(#heroShowcase) + 캐릭터 변경 팝업(#charPickerModal) ===
  // v494: 쇼케이스 좌우 화살표(‹/›) 캐릭터 전환 + 발 밑 단일 "스킨 선택" 버튼 · 잠긴 꿀밍은 미리보기만(selectedCharId 무변경)
  let _heroPreviewId = null;
  function _heroSetPreview(cid) {
    _heroPreviewId = cid || null;
    try { window._previewCharId = _heroPreviewId; } catch (e) {}
  }
  function _heroShowcaseChar() {
    // 잠긴 캐릭(비관리자 paladin 등)이 저장된 선택으로 남아 있으면 기본 캐릭으로 폴백
    if (selectedCharId === "paladin" && !isPaladinSelectable()) selectedCharId = "lib";
    if (selectedCharId === "nok" && !isNokSelectable()) selectedCharId = "paladin"; // v500→v583: 녹은 베타 관리자만 선택 상태 가능 (일반 유저는 절대 선택 상태가 될 수 없음) · v599: 폴백 기본 캐릭터 꿀밍
    return curChar();
  }
  function _heroDisplayChar() {
    if (_heroPreviewId) {
      const p = CHARS.find(x => x.id === _heroPreviewId);
      if (p) return p;
    }
    return _heroShowcaseChar();
  }
  function _isHeroLockedChar(c) {
    return !!(c && (isCharComingSoon(c) || (c.id === "paladin" && (isPaladinSoonLock() || !isPaladinSelectable()))));
  }
  function _heroStepChar(dir) {
    const base = _heroPreviewId ? _heroPreviewId : _heroShowcaseChar().id;
    let idx = CHARS.findIndex(x => x.id === base);
    if (idx < 0) idx = 0;
    const n = CHARS.length;
    const target = CHARS[((idx + (dir < 0 ? -1 : 1)) % n + n) % n];
    if (!target) return;
    // v500: 출시 예정 캐릭터(녹)는 미리보기만 — selectedCharId 오염 0 (startGame 시 실제 선택 캐릭터로 시작)
    if (isCharComingSoon(target)) {
      _heroSetPreview(target.id);
      renderCharGrid();
      try { _heroPulseCast(1); } catch (e) {} // v496: 화살표 전환 직후 즉시 공격 모션 1회
      return;
    }
    // v498: 꿀밍 무료 오픈 — 잠금/미리보기 분기 없이 일반 캐릭터와 동일하게 즉시 선택
    _heroSetPreview(null);
    selectedCharId = target.id;
    try { refreshKidsModeAccessUI(); } catch (e) {}
    renderCharGrid();
    try { _heroPulseCast(1); } catch (e) {} // v496: 화살표 전환 직후 즉시 공격 모션 1회
  }
  function _heroOpenLockInfo() {
    const _hc = _heroDisplayChar();
    if (_hc && isCharComingSoon(_hc)) { if (typeof showToast === "function") showToast(T("출시 예정인 캐릭터예요!", "Coming soon!")); return; }
    if (isPaladinSoonLock()) { if (typeof showToast === "function") showToast(T("출시 예정인 캐릭터예요!", "This character is coming soon!")); return; }
    openPalUnlockModal();
  }
  // === v496: 로비 쇼케이스(#heroShowcase) 대기(호흡/흔들림) + 주기적 공격(cast) 모션 연출 ===
  //  - 로비가 보일 때만(mode === "title" && #titleScreen.open && !document.hidden) 약 3.5초마다 idle→cast 1~2회 스왑
  //  - 화살표 전환(_heroStepChar) 직후 · 캐릭터 그림(.hero-show-art) 직접 탭 시 즉시 cast 1회
  //  - cast 이미지 없음/로드 실패 시 조용히 idle 유지 (깨진 아이콘 금지)
  const _HERO_CAST_MS = 220;
  const _HERO_CAST_GAP_MS = 160;
  const _HERO_IDLE_DELAY_MS = 3500;
  let _heroAnimToken = 0;
  let _heroCastSeq = 0;
  let _heroCurInfo = { idle: "", cast: "" };
  const _heroImgState = new Map(); // cast URL → "loading" | "ok" | "err"

  function _heroClearAnimTimer() {
    try {
      if (window._heroAnimTimer) {
        clearTimeout(window._heroAnimTimer);
        clearInterval(window._heroAnimTimer);
      }
    } catch (e) {}
    window._heroAnimTimer = null;
  }
  function _heroCancelAnim() {
    _heroAnimToken++;
    _heroClearAnimTimer();
  }
  function _heroScheduleAnim(fn, ms, token) {
    _heroClearAnimTimer();
    window._heroAnimTimer = setTimeout(() => {
      window._heroAnimTimer = null;
      if (token !== _heroAnimToken) return;
      fn(token);
    }, ms);
  }
  function _heroIsLobbyVisible() {
    try {
      if (document.hidden) return false;
      const ts = document.getElementById("titleScreen");
      if (!ts || !ts.classList.contains("open")) return false;
      return (typeof mode === "undefined") ? true : mode === "title";
    } catch (e) { return false; }
  }
  function _heroPreloadCast(url, key) {
    if (!url) return;
    try {
      if (key && imgs[key] && imgs[key].complete && imgs[key].naturalWidth > 0) {
        _heroImgState.set(url, "ok");
        return;
      }
    } catch (e) {}
    const st = _heroImgState.get(url);
    if (st === "ok" || st === "err" || st === "loading") return;
    _heroImgState.set(url, "loading");
    const im = new Image();
    im.onload = () => _heroImgState.set(url, (im.naturalWidth > 0) ? "ok" : "err");
    im.onerror = () => _heroImgState.set(url, "err");
    im.src = url; // 첫 스왑 때 깜빡임 0 — 미리 캐시
  }
  function _heroCanCast() {
    return !!(_heroCurInfo.idle && _heroCurInfo.cast && _heroImgState.get(_heroCurInfo.cast) === "ok");
  }
  function _heroApplyCast(on) {
    const host = document.getElementById("heroShowcase");
    const art = host ? host.querySelector(".hero-show-art") : null;
    const img = art ? art.querySelector("img") : null;
    if (!art || !img) return;
    const info = _heroCurInfo;
    if (on) {
      if (!_heroCanCast()) return;
      art.classList.remove("casting");
      if (img.getAttribute("src") !== info.cast) img.src = info.cast;
      void art.offsetWidth; // 팝 애니메이션 재시작
      art.classList.add("casting");
    } else {
      art.classList.remove("casting");
      if (info.idle && img.getAttribute("src") !== info.idle) img.src = info.idle;
    }
  }
  function _heroRunCastSeq(times, token, done) {
    let n = 0;
    const finish = () => {
      _heroApplyCast(false);
      if (typeof done === "function") done();
    };
    const step = () => {
      if (token !== _heroAnimToken) return;
      if (n >= times) { finish(); return; }
      if (!_heroIsLobbyVisible() || !_heroCanCast()) { finish(); return; }
      n++;
      _heroApplyCast(true);
      _heroScheduleAnim(() => {
        if (token !== _heroAnimToken) return;
        _heroApplyCast(false);
        if (n < times) _heroScheduleAnim(step, _HERO_CAST_GAP_MS, token);
        else finish();
      }, _HERO_CAST_MS, token);
    };
    step();
  }
  function _heroAutoLoop(token) {
    if (token !== _heroAnimToken) return;
    if (!_heroIsLobbyVisible() || !_heroCanCast()) {
      // 로비 밖이면 1.5초 뒤 재확인(모션 없음) · cast 준비 안 됐으면 다음 주기까지 idle 유지
      _heroScheduleAnim(t => _heroAutoLoop(t), _heroIsLobbyVisible() ? _HERO_IDLE_DELAY_MS : 1500, token);
      return;
    }
    _heroCastSeq = (_heroCastSeq + 1) % 2; // 번갈아 1회 → 2회
    const times = _heroCastSeq === 0 ? 1 : 2;
    _heroRunCastSeq(times, token, () => {
      _heroScheduleAnim(t => _heroAutoLoop(t), _HERO_IDLE_DELAY_MS, token); // v530: t → token (미정의 t ReferenceError 수정)
    });
  }
  function _heroRestartAuto(delay) {
    _heroCancelAnim();
    const token = _heroAnimToken;
    _heroScheduleAnim(t => _heroAutoLoop(t), delay == null ? _HERO_IDLE_DELAY_MS : delay, token);
  }
  function _heroPulseCast(times) {
    if (!_heroIsLobbyVisible() || !_heroCanCast()) return;
    _heroCancelAnim();
    const token = _heroAnimToken;
    _heroRunCastSeq(times || 1, token, () => {
      _heroScheduleAnim(t => _heroAutoLoop(t), _HERO_IDLE_DELAY_MS, token); // v530: t → token (미정의 t ReferenceError 수정)
    });
  }
  function _heroSetupAnim(idleUrl, castUrl, castKey) {
    _heroCurInfo = { idle: idleUrl || "", cast: castUrl || "" };
    _heroPreloadCast(_heroCurInfo.cast, castKey);
    _heroRestartAuto(_HERO_IDLE_DELAY_MS);
  }
  function _charJobDisp(c) {
    const j = CHAR_JOBS.find(x => x.id === (c && c.job)) || CHAR_JOBS[0];
    return LANG === "en" ? j.nameEn : j.name;
  }
  function renderCharGrid() {
    const host = document.getElementById("heroShowcase");
    if (!host) return;
    const c = _heroDisplayChar();
    const sk = getActiveSkin(c.id);
    const dispImg = (sk && sk.img) ? sk.img : c.img;
    // v500: 좌우 커버플로우 캐러셀 — 현재 표시 캐릭터 기준 이전/다음 캐릭터 반투명 미리보기
    const _peekImgOf = (cc) => { const s2 = cc ? getActiveSkin(cc.id) : null; return (s2 && s2.img) ? s2.img : (cc ? cc.img : ""); };
    const curIdx = Math.max(0, CHARS.findIndex(x => x.id === c.id));
    const prevChar = CHARS[(curIdx - 1 + CHARS.length) % CHARS.length];
    const nextChar = CHARS[(curIdx + 1) % CHARS.length];
    const prevPeekImg = _peekImgOf(prevChar);
    const nextPeekImg = _peekImgOf(nextChar);
    const castKey = (sk && sk.cast) || c.cast || "";
    let castImg = "";
    try { castImg = (castKey && srcs && srcs[castKey]) ? srcs[castKey] : ""; } catch (e) { castImg = ""; }
    const jobName = escHtml(_charJobDisp(c));
    const diffRow = charDifficultyHtml(c); // v598: ⚔️ 스킨 선택 버튼 바로 위 난이도 표시 (캐러셀 전환 · 모달 선택 · KO/EN 자동 갱신)
    const lockedPal = _isHeroLockedChar(c);
    let lockBtn = "";
    if (lockedPal) {
      const lockTxt = isCharComingSoon(c)
        ? `⏳ ${T("출시 예정", "Coming Soon")}`
        : (isPaladinSoonLock()
          ? T("🔒 출시 예정", "🔒 Coming Soon")
          : `🔒 ${PALADIN_PRICE.toLocaleString()}G ${T("해금", "Unlock")}`);
      lockBtn = `<button type="button" class="hero-show-lock" id="heroLockBtn">${escHtml(lockTxt)}</button>`;
    }
    host.innerHTML = `
      <span class="hero-corner hero-corner-tl" aria-hidden="true"></span>
      <span class="hero-corner hero-corner-tr" aria-hidden="true"></span>
      <span class="hero-corner hero-corner-bl" aria-hidden="true"></span>
      <span class="hero-corner hero-corner-br" aria-hidden="true"></span>
      <div class="hero-show-badge-row" id="heroBadgeRow" role="button" tabindex="0"><span class="hero-show-rule hero-show-rule-l" aria-hidden="true"></span><span class="hero-job-badge hero-job-${c.job}">${jobName}</span><span class="hero-show-rule hero-show-rule-r" aria-hidden="true"></span></div>
      <div class="hero-show-name" id="openCharPickerBtn" role="button" tabindex="0">${escHtml(charNameDisp(c))}</div>
      <div class="hero-show-sub">${escHtml(charSigDisp(c))} · ${escHtml(charTraitDisp(c))}</div>
      <div class="hero-show-stage">
        <button type="button" class="hero-show-arrow hero-show-arrow-prev" id="heroPrevBtn" aria-label="${escHtml(T("이전 캐릭터", "Previous character"))}">‹</button>
        <div class="hero-show-art"><img src="${dispImg}" alt="${escHtml(charNameDisp(c))}" draggable="false" /></div>
        <button type="button" class="hero-show-arrow hero-show-arrow-next" id="heroNextBtn" aria-label="${escHtml(T("다음 캐릭터", "Next character"))}">›</button>
        <img class="hero-show-peek hero-peek-prev" src="${prevPeekImg}" alt="" data-step="-1" draggable="false" />
        <img class="hero-show-peek hero-peek-next" src="${nextPeekImg}" alt="" data-step="1" draggable="false" />
      </div>
      ${lockBtn}
      ${diffRow}
      <button type="button" class="hero-btn hero-btn-skin hero-skin-solo" data-open-skin="${c.id}">${T("스킨 선택", "Skins")}</button>
    `;
    host.querySelectorAll("[data-open-skin]").forEach(btn => {
      btn.addEventListener("click", (e) => { e.stopPropagation(); openSkinModal(btn.dataset.openSkin); });
    });
    const openPicker = () => openCharPickerModal();
    ["#openCharPickerBtn", "#heroBadgeRow"].forEach(sel => {
      const el = host.querySelector(sel);
      if (!el) return;
      el.addEventListener("click", openPicker);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPicker(); } });
    });
    const prevB = host.querySelector("#heroPrevBtn");
    const nextB = host.querySelector("#heroNextBtn");
    if (prevB) prevB.addEventListener("click", (e) => { e.stopPropagation(); _heroStepChar(-1); });
    if (nextB) nextB.addEventListener("click", (e) => { e.stopPropagation(); _heroStepChar(1); });
    // v500: 좌우 커버플로우 peek 이미지 탭 시에도 이전/다음 캐릭터 전환
    host.querySelectorAll(".hero-show-peek").forEach(pk => {
      pk.addEventListener("click", (e) => { e.stopPropagation(); _heroStepChar(Number(pk.dataset.step) < 0 ? -1 : 1); });
    });
    const lb = host.querySelector("#heroLockBtn");
    if (lb) lb.addEventListener("click", (e) => { e.stopPropagation(); _heroOpenLockInfo(); });
    // v496: 로비 쇼케이스 대기/공격 모션 — 그림 직접 탭 시 즉시 cast 1회 · cast 로드 실패 시 조용히 idle 복귀
    const artEl = host.querySelector(".hero-show-art");
    if (artEl) {
      artEl.addEventListener("click", (e) => { e.stopPropagation(); try { _heroPulseCast(1); } catch (err) {} });
      const artImg = artEl.querySelector("img");
      if (artImg) artImg.addEventListener("error", () => {
        try {
          if (_heroCurInfo.cast && artImg.getAttribute("src") === _heroCurInfo.cast) {
            _heroImgState.set(_heroCurInfo.cast, "err");
            artEl.classList.remove("casting");
            if (_heroCurInfo.idle) artImg.src = _heroCurInfo.idle;
          }
        } catch (err) {}
      });
    }
    try { _heroSetupAnim(dispImg, castImg, castKey); } catch (err) {}
  }
  // === v472: 캐릭터 변경 팝업 — 직업 필터 탭(전체·마법사·성기사) + 2열 스크롤 카드 그리드 ===
  let charPickerJob = "all";
  function openCharPickerModal() {
    charPickerJob = "all";
    renderCharPickerModal();
    const scr = document.getElementById("charPickerModal");
    if (scr) scr.classList.add("open");
  }
  function closeCharPickerModal() {
    const scr = document.getElementById("charPickerModal");
    if (scr) scr.classList.remove("open");
  }
  function renderCharPickerModal() {
    const tabs = document.getElementById("charJobTabs");
    const grid = document.getElementById("charPickerGrid");
    if (!tabs || !grid) return;
    tabs.innerHTML = CHAR_JOBS.map(j => `<button type="button" data-job="${j.id}" class="${charPickerJob === j.id ? "active" : ""}">${escHtml(LANG === "en" ? j.nameEn : j.name)}</button>`).join("");
    tabs.querySelectorAll("button").forEach(b => b.addEventListener("click", () => { charPickerJob = b.dataset.job; renderCharPickerModal(); }));
    const list = CHARS.filter(c => charPickerJob === "all" || c.job === charPickerJob);
    grid.innerHTML = list.map(c => {
      const sk = getActiveSkin(c.id);
      const dispImg = (sk && sk.img) ? sk.img : c.img;
      const jobName = escHtml(_charJobDisp(c));
      const isSel = c.id === selectedCharId;
      let lock = "";
      if (isCharComingSoon(c)) {
        lock = `<div class="cp-lock cp-lock-soon">⏳ ${T("출시 예정", "Coming Soon")}</div>`;
      } else if (c.id === "paladin") {
        if (isPaladinSoonLock()) lock = `<div class="cp-lock cp-lock-soon">🔒 ${T("출시 예정", "Coming Soon")}</div>`;
        else if (!isPaladinSelectable()) lock = `<div class="cp-lock cp-lock-gold">🔒 ${PALADIN_PRICE.toLocaleString()}G ${T("해금", "Unlock")}</div>`;
      }
      return `<button type="button" class="char-pick-card${isSel ? " active" : ""}${lock ? " locked" : ""}" data-cid="${c.id}"${c.id === "paladin" ? ` title="${escHtml(paladinBaseEffectDisp())}"` : ""}>
        <div class="cp-top"><span class="hero-job-badge hero-job-${c.job}">${jobName}</span>${isSel ? `<span class="cp-sel">✓ ${T("선택됨", "Selected")}</span>` : ""}</div>
        <div class="cp-art"><img src="${dispImg}" alt="${escHtml(charNameDisp(c))}" draggable="false" /></div>
        <div class="cp-name">${escHtml(charNameDisp(c))}</div>
        <div class="cp-sig">${escHtml(charSigDisp(c))}</div>
        <div class="cp-trait">${escHtml(charTraitDisp(c))}</div>
        ${lock}
      </button>`;
    }).join("");
    grid.querySelectorAll(".char-pick-card").forEach(card => {
      card.addEventListener("click", () => onPickCharCard(card.dataset.cid));
    });
  }
  // v476: 🛡️ 꿀밍 해금 확인 모달 — 기본 효과 안내 + 1,000만G 해금 확인 (해금 전에도 효과를 한눈에)
  function _renderPalUnlockModal() {
    const eff = document.getElementById("palUnlockEff");
    const pr = document.getElementById("palUnlockPrice");
    const img = document.getElementById("palUnlockImg");
    const ttl = document.getElementById("palUnlockTitle");
    const okB = document.getElementById("palUnlockOkBtn");
    const noB = document.getElementById("palUnlockCancelBtn");
    if (ttl) ttl.textContent = T("🛡️ 꿀밍 (성기사)", "🛡️ Kkulming (Paladin)");
    if (img) img.src = "./assets/ws/paladin_idle.png?v=642";
    if (eff) eff.innerHTML = escHtml(paladinUnlockDescDisp()).replace(/\n/g, "<br>"); // v495: 콘셉트 문구 2줄 안내
    const g = Math.max(0, Math.floor(Number(meta && meta.gold) || 0));
    if (pr) pr.textContent = T(`해금 가격 ${PALADIN_PRICE.toLocaleString()}G · 보유 골드 ${g.toLocaleString()}G`, `Unlock ${PALADIN_PRICE.toLocaleString()}G · Your gold ${g.toLocaleString()}G`);
    if (okB) okB.textContent = T("해금하기", "Unlock");
    if (noB) noB.textContent = T("취소", "Cancel");
  }
  function openPalUnlockModal() {
    _renderPalUnlockModal();
    const m = document.getElementById("palUnlockModal");
    if (m) m.classList.add("open");
  }
  function closePalUnlockModal() {
    const m = document.getElementById("palUnlockModal");
    if (m) m.classList.remove("open");
  }
  function confirmPalUnlock() {
    const c = CHARS.find(x => x.id === "paladin");
    if (!c) return false;
    if (!isPaladinSelectable() && !unlockPaladin()) {
      if (typeof showToast === "function") showToast(T(`골드가 부족해요! (${PALADIN_PRICE.toLocaleString()}G 필요)`, `Not enough gold! (${PALADIN_PRICE.toLocaleString()}G needed)`));
      _renderPalUnlockModal();
      return false;
    }
    closePalUnlockModal();
    selectedCharId = "paladin";
    _heroSetPreview(null);
    try { if (typeof sfx !== "undefined" && sfx.taliOk) sfx.taliOk(); } catch (e) {}
    renderCharGrid();
    renderCharPickerModal();
    closeCharPickerModal();
    if (typeof showToast === "function") showToast(T(`대표 캐릭터: ${charNameDisp(c)}`, `Main character: ${charNameDisp(c)}`));
    try { refreshKidsModeAccessUI(); } catch (e) {}
    return true;
  }
  function onPickCharCard(cid) {
    const c = CHARS.find(x => x.id === cid);
    if (!c) return;
    if (isCharComingSoon(c)) { if (typeof showToast === "function") showToast(T("출시 예정인 캐릭터예요!", "Coming soon!")); return; } // v500→v583: 녹 — 베타 관리자만 선택 가능 (일반 유저 모달/선택 오염 0)
    if (cid === "paladin") {
      if (isPaladinSoonLock()) { if (typeof showToast === "function") showToast(T("출시 예정인 캐릭터예요!", "This character is coming soon!")); return; }
      if (!isPaladinSelectable()) { openPalUnlockModal(); return; } // v476: 해금 확인창(기본 효과·가격) 먼저 표시
    }
    selectedCharId = cid;
    _heroSetPreview(null);
    try { if (typeof sfx !== "undefined" && sfx.taliOk) sfx.taliOk(); } catch (e) {}
    renderCharGrid();
    renderCharPickerModal();
    closeCharPickerModal();
    if (typeof showToast === "function") showToast(T(`대표 캐릭터: ${charNameDisp(c)}`, `Main character: ${charNameDisp(c)}`));
    try { refreshKidsModeAccessUI(); } catch (e) {}
  }
  (function bindCharPickerV472() {
    if (typeof document === "undefined" || !document.addEventListener) return;
    document.getElementById("charPickerCloseBtn")?.addEventListener("click", closeCharPickerModal);
    const scr = document.getElementById("charPickerModal");
    if (scr) scr.addEventListener("click", (e) => { if (e.target === scr) closeCharPickerModal(); });
    // v476: 꿀밍 해금 확인 모달 버튼·바깥 클릭 닫기
    document.getElementById("palUnlockCloseBtn")?.addEventListener("click", closePalUnlockModal);
    document.getElementById("palUnlockCancelBtn")?.addEventListener("click", closePalUnlockModal);
    document.getElementById("palUnlockOkBtn")?.addEventListener("click", confirmPalUnlock);
    const pm = document.getElementById("palUnlockModal");
    if (pm) pm.addEventListener("click", (e) => { if (e.target === pm) closePalUnlockModal(); });
  })();
  // 초기 1회 렌더는 escHtml 등 뒤쪽 선언이 초기화된 뒤(타이머 0ms)에 실행 — 로드 직후 TDZ 방지
  setTimeout(() => { try { renderCharGrid(); } catch (e) {} }, 0);

  // Load sprites
  const imgs = {};
  const srcs = {
    floor: "./assets/ws/floor.jpg",
    wizIdle: "./assets/ws/wiz_idle.png?v=642",
    wizCast: "./assets/ws/wiz_cast.png?v=642",
    // === v632: ⚔️ 분주한도서관 3포즈 공격 모션 — cast2 · cast3 ===
    wizCast2: "./assets/ws/wiz_cast2.png?v=642",
    wizCast3: "./assets/ws/wiz_cast3.png?v=642",
    wizSantaIdle: "./assets/ws/wiz_santa_idle.png?v=642",
    wizSantaCast: "./assets/ws/wiz_santa_cast.png?v=642",
    // === v638: 📚 분주한도서관 '산타 복장' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    wizSantaCast2: "./assets/ws/wiz_santa_cast2.png?v=642",
    wizSantaCast3: "./assets/ws/wiz_santa_cast3.png?v=642",
    wizPajamaIdle: "./assets/ws/wiz_pajama_idle.png?v=642",
    wizPajamaCast: "./assets/ws/wiz_pajama_cast.png?v=642",
    // === v638: 📚 분주한도서관 '별빛 파자마' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    wizPajamaCast2: "./assets/ws/wiz_pajama_cast2.png?v=642",
    wizPajamaCast3: "./assets/ws/wiz_pajama_cast3.png?v=642",
    wizSchoolIdle: "./assets/ws/wiz_school_idle.png?v=642",
    wizSchoolCast: "./assets/ws/wiz_school_cast.png?v=642",
    // === v638: 📚 분주한도서관 '블레이저 교복' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    wizSchoolCast2: "./assets/ws/wiz_school_cast2.png?v=642",
    wizSchoolCast3: "./assets/ws/wiz_school_cast3.png?v=642",
    wizBeggarIdle: "./assets/ws/wiz_beggar_idle.png?v=642",
    wizBeggarCast: "./assets/ws/wiz_beggar_cast.png?v=642",
    // === v638: 📚 분주한도서관 '거지 마법사' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    wizBeggarCast2: "./assets/ws/wiz_beggar_cast2.png?v=642",
    wizBeggarCast3: "./assets/ws/wiz_beggar_cast3.png?v=642",
    wizSwimIdle: "./assets/ws/wiz_swim_idle.png?v=642",
    wizSwimCast: "./assets/ws/wiz_swim_cast.png?v=642",
    // === v638: 📚 분주한도서관 '블랙 수영복' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    wizSwimCast2: "./assets/ws/wiz_swim_cast2.png?v=642",
    wizSwimCast3: "./assets/ws/wiz_swim_cast3.png?v=642",
    wizHanbokIdle: "./assets/ws/wiz_hanbok_idle.png?v=642",
    wizHanbokCast: "./assets/ws/wiz_hanbok_cast.png?v=642",
    // === v638: 📚 분주한도서관 '갓 선비 도포' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    wizHanbokCast2: "./assets/ws/wiz_hanbok_cast2.png?v=642",
    wizHanbokCast3: "./assets/ws/wiz_hanbok_cast3.png?v=642",
    wizCatbutlerIdle: "./assets/ws/wiz_catbutler_idle.png?v=642",
    wizCatbutlerCast: "./assets/ws/wiz_catbutler_cast.png?v=642",
    // === v638: 📚 분주한도서관 '고양이 집사' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    wizCatbutlerCast2: "./assets/ws/wiz_catbutler_cast2.png?v=642",
    wizCatbutlerCast3: "./assets/ws/wiz_catbutler_cast3.png?v=642",
    wizQuokkaIdle: "./assets/ws/wiz_quokka_idle.png?v=642",
    wizQuokkaCast: "./assets/ws/wiz_quokka_cast.png?v=642",
    // === v638: 📚 분주한도서관 '막구 쿼카 인형탈' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    wizQuokkaCast2: "./assets/ws/wiz_quokka_cast2.png?v=642",
    wizQuokkaCast3: "./assets/ws/wiz_quokka_cast3.png?v=642",
    wizPhantomIdle: "./assets/ws/wiz_phantom_idle.png?v=642",
    wizPhantomCast: "./assets/ws/wiz_phantom_cast.png?v=642",
    // === v638: 📚 분주한도서관 '괴도 턱시도' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    wizPhantomCast2: "./assets/ws/wiz_phantom_cast2.png?v=642",
    wizPhantomCast3: "./assets/ws/wiz_phantom_cast3.png?v=642",
    kwonIdle: "./assets/ws/kwon_idle.png?v=642",
    kwonCast: "./assets/ws/kwon_cast.png?v=642",
    // === v632: ⚔️ 권진아 3포즈 공격 모션 — cast2 · cast3 ===
    kwonCast2: "./assets/ws/kwon_cast2.png?v=642",
    kwonCast3: "./assets/ws/kwon_cast3.png?v=642",
    kwonSantaIdle: "./assets/ws/kwon_santa_idle.png?v=642",
    kwonSantaCast: "./assets/ws/kwon_santa_cast.png?v=642",
    // === v635: ⏱️ 권진아 '산타 복장' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    kwonSantaCast2: "./assets/ws/kwon_santa_cast2.png?v=642",
    kwonSantaCast3: "./assets/ws/kwon_santa_cast3.png?v=642",
    kwonPajamaIdle: "./assets/ws/kwon_pajama_idle.png?v=642",
    kwonPajamaCast: "./assets/ws/kwon_pajama_cast.png?v=642",
    // === v635: ⏱️ 권진아 '토끼 파자마' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    kwonPajamaCast2: "./assets/ws/kwon_pajama_cast2.png?v=642",
    kwonPajamaCast3: "./assets/ws/kwon_pajama_cast3.png?v=642",
    kwonSchoolIdle: "./assets/ws/kwon_school_idle.png?v=642",
    kwonSchoolCast: "./assets/ws/kwon_school_cast.png?v=642",
    // === v635: ⏱️ 권진아 '세일러 교복' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    kwonSchoolCast2: "./assets/ws/kwon_school_cast2.png?v=642",
    kwonSchoolCast3: "./assets/ws/kwon_school_cast3.png?v=642",
    kwonBeggarIdle: "./assets/ws/kwon_beggar_idle.png?v=642",
    kwonBeggarCast: "./assets/ws/kwon_beggar_cast.png?v=642",
    // === v635: ⏱️ 권진아 '각설이 사제' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    kwonBeggarCast2: "./assets/ws/kwon_beggar_cast2.png?v=642",
    kwonBeggarCast3: "./assets/ws/kwon_beggar_cast3.png?v=642",
    kwonSwimIdle: "./assets/ws/kwon_swim_idle.png?v=642",
    kwonSwimCast: "./assets/ws/kwon_swim_cast.png?v=642",
    // === v635: ⏱️ 권진아 '버건디 수영복' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    kwonSwimCast2: "./assets/ws/kwon_swim_cast2.png?v=642",
    kwonSwimCast3: "./assets/ws/kwon_swim_cast3.png?v=642",
    kwonHanbokIdle: "./assets/ws/kwon_hanbok_idle.png?v=642",
    kwonHanbokCast: "./assets/ws/kwon_hanbok_cast.png?v=642",
    // === v635: ⏱️ 권진아 '궁중 아씨 한복' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    kwonHanbokCast2: "./assets/ws/kwon_hanbok_cast2.png?v=642",
    kwonHanbokCast3: "./assets/ws/kwon_hanbok_cast3.png?v=642",
    kwonCatbutlerIdle: "./assets/ws/kwon_catbutler_idle.png?v=642",
    kwonCatbutlerCast: "./assets/ws/kwon_catbutler_cast.png?v=642",
    // === v635: ⏱️ 권진아 '고양이 집사' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    kwonCatbutlerCast2: "./assets/ws/kwon_catbutler_cast2.png?v=642",
    kwonCatbutlerCast3: "./assets/ws/kwon_catbutler_cast3.png?v=642",
    kwonQuokkaIdle: "./assets/ws/kwon_quokka_idle.png?v=642",
    kwonQuokkaCast: "./assets/ws/kwon_quokka_cast.png?v=642",
    // === v635: ⏱️ 권진아 '막구 쿼카 인형탈' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    kwonQuokkaCast2: "./assets/ws/kwon_quokka_cast2.png?v=642",
    kwonQuokkaCast3: "./assets/ws/kwon_quokka_cast3.png?v=642",
    aeIdle: "./assets/ws/ae_idle.png?v=642",
    aeCast: "./assets/ws/ae_cast.png?v=642",
    // === v632: ⚔️ 애 3포즈 공격 모션 — cast2 · cast3 ===
    aeCast2: "./assets/ws/ae_cast2.png?v=642",
    aeCast3: "./assets/ws/ae_cast3.png?v=642",
    aeSantaIdle: "./assets/ws/ae_santa_idle.png?v=642",
    aeSantaCast: "./assets/ws/ae_santa_cast.png?v=642",
    // === v637: 🛡️ 애 '산타 복장' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    aeSantaCast2: "./assets/ws/ae_santa_cast2.png?v=642",
    aeSantaCast3: "./assets/ws/ae_santa_cast3.png?v=642",
    aePajamaIdle: "./assets/ws/ae_pajama_idle.png?v=642",
    aePajamaCast: "./assets/ws/ae_pajama_cast.png?v=642",
    // === v637: 🛡️ 애 '곰돌이 파자마' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    aePajamaCast2: "./assets/ws/ae_pajama_cast2.png?v=642",
    aePajamaCast3: "./assets/ws/ae_pajama_cast3.png?v=642",
    aeSchoolIdle: "./assets/ws/ae_school_idle.png?v=642",
    aeSchoolCast: "./assets/ws/ae_school_cast.png?v=642",
    // === v637: 🛡️ 애 '꼬마 학생복' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    aeSchoolCast2: "./assets/ws/ae_school_cast2.png?v=642",
    aeSchoolCast3: "./assets/ws/ae_school_cast3.png?v=642",
    aeBeggarIdle: "./assets/ws/ae_beggar_idle.png?v=642",
    aeBeggarCast: "./assets/ws/ae_beggar_cast.png?v=642",
    // === v637: 🛡️ 애 '꼬마 각설이' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    aeBeggarCast2: "./assets/ws/ae_beggar_cast2.png?v=642",
    aeBeggarCast3: "./assets/ws/ae_beggar_cast3.png?v=642",
    aeSwimIdle: "./assets/ws/ae_swim_idle.png?v=642",
    aeSwimCast: "./assets/ws/ae_swim_cast.png?v=642",
    // === v637: 🛡️ 애 '오리튜브 바캉스' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    aeSwimCast2: "./assets/ws/ae_swim_cast2.png?v=642",
    aeSwimCast3: "./assets/ws/ae_swim_cast3.png?v=642",
    aeHanbokIdle: "./assets/ws/ae_hanbok_idle.png?v=642",
    aeHanbokCast: "./assets/ws/ae_hanbok_cast.png?v=642",
    // === v637: 🛡️ 애 '색동 한복' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    aeHanbokCast2: "./assets/ws/ae_hanbok_cast2.png?v=642",
    aeHanbokCast3: "./assets/ws/ae_hanbok_cast3.png?v=642",
    aeCatbutlerIdle: "./assets/ws/ae_catbutler_idle.png?v=642",
    aeCatbutlerCast: "./assets/ws/ae_catbutler_cast.png?v=642",
    // === v637: 🛡️ 애 '고양이 집사' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    aeCatbutlerCast2: "./assets/ws/ae_catbutler_cast2.png?v=642",
    aeCatbutlerCast3: "./assets/ws/ae_catbutler_cast3.png?v=642",
    aeQuokkaIdle: "./assets/ws/ae_quokka_idle.png?v=642",
    aeQuokkaCast: "./assets/ws/ae_quokka_cast.png?v=642",
    // === v637: 🛡️ 애 '막구 쿼카 인형탈' 3포즈 공격 모션 — cast2(지팡이 들어올리기) · cast3(휘두르기) ===
    aeQuokkaCast2: "./assets/ws/ae_quokka_cast2.png?v=642",
    aeQuokkaCast3: "./assets/ws/ae_quokka_cast3.png?v=642",
    skel: "./assets/ws/skel.png",
    zombie: "./assets/ws/zombie.png",
    ghost: "./assets/ws/ghost.png",
    armed_skel: "./assets/ws/armed_skel.png",
    yeti: "./assets/ws/yeti.png",
    zombie_dragon: "./assets/ws/zombie_dragon.png",
    black_demon: "./assets/ws/black_demon.png",
    goldGoblin: "./assets/ws/gold_goblin.png",
    chest: "./assets/ws/chest.png",
    boss: "./assets/ws/boss.png",
    boss0: "./assets/ws/bosses/wraith.png",
    boss1: "./assets/ws/bosses/knight.png",
    boss2: "./assets/ws/bosses/exec.png",
    boss3: "./assets/ws/bosses/lord.png",
    boss4: "./assets/ws/bosses/icequeen.png",
    boss5: "./assets/ws/bosses/zdragon.png",
    boss6: "./assets/ws/bosses/devil.png",
    kidsBg: "./assets/ws/cat_hill_bg.jpg?v=402",
    bossAncestorCat: "./assets/ws/boss_ancestor_cat.png?v=402",
    // === v472: 🛡️ 4번 신캐릭 꿀밍(성기사) 스프라이트 + 🔥 하드(불지옥) 바닥·지옥 몹 7종 ===
    paladinIdle: "./assets/ws/paladin_idle.png?v=642",
    paladinCast: "./assets/ws/paladin_cast.png?v=642",
    // === v632: ⚔️ 꿀밍 3포즈 공격 모션 — cast2 · cast3 ===
    paladinCast2: "./assets/ws/paladin_cast2.png?v=642",
    paladinCast3: "./assets/ws/paladin_cast3.png?v=642",
    // === v473: 🛡️ 꿀밍(성기사) 신규 스킨 2종 스프라이트 4종 ===
    paladinCatbutlerIdle: "./assets/ws/paladin_catbutler_idle.png?v=642",
    paladinCatbutlerCast: "./assets/ws/paladin_catbutler_cast.png?v=642",
    paladinQuokkaIdle: "./assets/ws/paladin_quokka_idle.png?v=642",
    paladinQuokkaCast: "./assets/ws/paladin_quokka_cast.png?v=642",
    // === v634: 🛡️ 꿀밍 '막구 쿼카 인형탈' 3포즈 공격 모션 — cast2(창 들어올리기) · cast3(대각 내려베기) ===
    paladinQuokkaCast2: "./assets/ws/paladin_quokka_cast2.png?v=642",
    paladinQuokkaCast3: "./assets/ws/paladin_quokka_cast3.png?v=642",
    // === v520: 🪣 꿀밍(성기사) '거지 성기사' 스킨 스프라이트 2종 ===
    paladinBeggarIdle: "./assets/ws/paladin_beggar_idle.png?v=642",
    paladinBeggarCast: "./assets/ws/paladin_beggar_cast.png?v=642",
    // === v634: 🛡️ 꿀밍 '거지 성기사' 3포즈 공격 모션 — cast2(창 들어올리기) · cast3(대각 내려베기) ===
    paladinBeggarCast2: "./assets/ws/paladin_beggar_cast2.png?v=642",
    paladinBeggarCast3: "./assets/ws/paladin_beggar_cast3.png?v=642",
    // === v527: 🎅 꿀밍(성기사) '산타 성기사' 스킨 스프라이트 2종 ===
    paladinSantaIdle: "./assets/ws/paladin_santa_idle.png?v=642",
    paladinSantaCast: "./assets/ws/paladin_santa_cast.png?v=642",
    // === v634: 🛡️ 꿀밍 '산타 복장' 3포즈 공격 모션 — cast2(창 들어올리기) · cast3(대각 내려베기) ===
    paladinSantaCast2: "./assets/ws/paladin_santa_cast2.png?v=642",
    paladinSantaCast3: "./assets/ws/paladin_santa_cast3.png?v=642",
    // === v528: 🎣 꿀밍(성기사) '낚시꾼' 스킨 스프라이트 2종 ===
    paladinFishingIdle: "./assets/ws/paladin_fishing_idle.png?v=642",
    paladinFishingCast: "./assets/ws/paladin_fishing_cast.png?v=642",
    // === v634: 🛡️ 꿀밍 '낚시꾼' 3포즈 공격 모션 — cast2(창 들어올리기) · cast3(대각 내려베기) ===
    paladinFishingCast2: "./assets/ws/paladin_fishing_cast2.png?v=642",
    paladinFishingCast3: "./assets/ws/paladin_fishing_cast3.png?v=642",
    // === v545: 🛌 꿀밍(성기사) '파자마' 스킨 스프라이트 2종 ===
    paladinPajamaIdle: "./assets/ws/paladin_pajama_idle.png?v=642",
    paladinPajamaCast: "./assets/ws/paladin_pajama_cast.png?v=642",
    // === v634: 🛡️ 꿀밍 '파자마' 3포즈 공격 모션 — cast2(창 들어올리기) · cast3(대각 내려베기) ===
    paladinPajamaCast2: "./assets/ws/paladin_pajama_cast2.png?v=642",
    paladinPajamaCast3: "./assets/ws/paladin_pajama_cast3.png?v=642",
    // === v550: 🎓 꿀밍(성기사) '교복' 스킨 스프라이트 2종 ===
    paladinSchoolIdle: "./assets/ws/paladin_school_idle.png?v=642",
    paladinSchoolCast: "./assets/ws/paladin_school_cast.png?v=642",
    // === v634: 🛡️ 꿀밍 '교복' 3포즈 공격 모션 — cast2(창 들어올리기) · cast3(대각 내려베기) ===
    paladinSchoolCast2: "./assets/ws/paladin_school_cast2.png?v=642",
    paladinSchoolCast3: "./assets/ws/paladin_school_cast3.png?v=642",
    // === v574: 👘 꿀밍(성기사) '한복' 스킨 스프라이트 2종 ===
    paladinHanbokIdle: "./assets/ws/paladin_hanbok_idle.png?v=642",
    paladinHanbokCast: "./assets/ws/paladin_hanbok_cast.png?v=642",
    // === v634: 🛡️ 꿀밍 '한복' 3포즈 공격 모션 — cast2(창 들어올리기) · cast3(대각 내려베기) ===
    paladinHanbokCast2: "./assets/ws/paladin_hanbok_cast2.png?v=642",
    paladinHanbokCast3: "./assets/ws/paladin_hanbok_cast3.png?v=642",
    // === v630: 🏖️ 꿀밍(성기사) '네이비 수영복' 스킨 스프라이트 2종 ===
    paladinSwimIdle: "./assets/ws/paladin_swim_idle.png?v=642",
    paladinSwimCast: "./assets/ws/paladin_swim_cast.png?v=642",
    // === v634: 🛡️ 꿀밍 '네이비 수영복' 3포즈 공격 모션 — cast2(창 들어올리기) · cast3(대각 내려베기) ===
    paladinSwimCast2: "./assets/ws/paladin_swim_cast2.png?v=642",
    paladinSwimCast3: "./assets/ws/paladin_swim_cast3.png?v=642",
    // === v500: 🪶 신캐 녹(원거리 · 출시 예정) 스프라이트 ===
    nokIdle: "./assets/ws/nok_idle.png?v=642",
    nokCast: "./assets/ws/nok_cast.png?v=642",
    // === v585: 🪶 녹 부채춤 3포즈 — cast2(내려베기) · cast3(머리 위 크게 휘두르기) ===
    nokCast2: "./assets/ws/nok_cast2.png?v=642",
    nokCast3: "./assets/ws/nok_cast3.png?v=642",
    // === v625: 👘 녹 첫 스킨 '청옥 한복' 스프라이트 2종 ===
    nokHanbokIdle: "./assets/ws/nok_hanbok_idle.png?v=642",
    nokHanbokCast: "./assets/ws/nok_hanbok_cast.png?v=642",
    // === v633: 🪶 녹 '청옥 한복' 3포즈 부채춤 — cast2(부채 내려 휘두르기) · cast3(머리 위 크게 휘두르기) ===
    nokHanbokCast2: "./assets/ws/nok_hanbok_cast2.png?v=642",
    nokHanbokCast3: "./assets/ws/nok_hanbok_cast3.png?v=642",
    // === v630: 🏖️ 녹 '에메랄드 수영복' 스킨 스프라이트 2종 ===
    nokSwimIdle: "./assets/ws/nok_swim_idle.png?v=642",
    nokSwimCast: "./assets/ws/nok_swim_cast.png?v=642",
    // === v633: 🪶 녹 '에메랄드 수영복' 3포즈 부채춤 — cast2(부채 내려 휘두르기) · cast3(머리 위 크게 휘두르기) ===
    nokSwimCast2: "./assets/ws/nok_swim_cast2.png?v=642",
    nokSwimCast3: "./assets/ws/nok_swim_cast3.png?v=642",
    // === v642: 🎩 녹 '괴도 턱시도' 신규 스킨 스프라이트 4종 (idle · 3포즈 부채춤) ===
    nokPhantomIdle: "./assets/ws/nok_phantom_idle.png?v=642",
    nokPhantomCast: "./assets/ws/nok_phantom_cast.png?v=642",
    nokPhantomCast2: "./assets/ws/nok_phantom_cast2.png?v=642",
    nokPhantomCast3: "./assets/ws/nok_phantom_cast3.png?v=642",
    hellFloor: "./assets/ws/hell_floor.jpg?v=642",
    hell_imp: "./assets/ws/hell/hell_imp.png?v=642",
    hell_lava_skel: "./assets/ws/hell/hell_lava_skel.png?v=642",
    hell_flame_knight: "./assets/ws/hell/hell_flame_knight.png?v=642",
    hell_ash_wraith: "./assets/ws/hell/hell_ash_wraith.png?v=642",
    hell_blood_fiend: "./assets/ws/hell/hell_blood_fiend.png?v=642",
    hell_red_dragon: "./assets/ws/hell/hell_red_dragon.png?v=642",
    hell_lord: "./assets/ws/hell/hell_lord.png?v=642",
  };
  let floorPattern = null;
  let hellFloorPattern = null; // v472: 🔥 하드(불지옥) 바닥 패턴 (hell_floor.jpg)
  Object.entries(srcs).forEach(([k, s]) => {
    const im = new Image();
    im.onload = () => {
      if (k === "floor") floorPattern = ctx.createPattern(im, "repeat");
      if (k === "hellFloor") hellFloorPattern = ctx.createPattern(im, "repeat"); // v472
      _wsCanvasDirty = true; // v628: 비플레이 중 이미지 로드 완료 → 다음 프레임 1회 재그리기 (스프라이트/바닥 반영)
    };
    im.src = s;
    imgs[k] = im;
  });

  // Global Leaderboard Top 5 (Firebase Realtime DB + localStorage fallback!)
  const APP_VER = 642; // v642: 🎩 녹 신규 스킨 '괴도 턱시도' (20장 · 3포즈 · 엽서 · 직소 38단계)
  const FB_VER_URL = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/meta/version.json";
  // v424: 🛡️ 자동 강제 새로고침 무한 루프 차단 — ?v=latest 로 이미 열려 있거나, 이 세션에서 같은 버전으로 이미 이동했거나,
  // 직전 이동 뒤 60초가 안 지났으면 절대 다시 옮기지 않는다 (최대 1회 자동 이동 보장)
  const FORCE_REFRESH_VER_KEY = "ws_force_refresh_ver";
  const FORCE_REFRESH_TS_KEY = "ws_force_refresh_ts";
  const FORCE_REFRESH_COOLDOWN_MS = 60000;
  async function checkForceRefresh() {
    try {
      const res = await fetch(FB_VER_URL, { cache: "no-store" });
      if (!res.ok) return;
      const latest = Number(await res.json());
      if (!Number.isFinite(latest) || latest <= APP_VER) return;
      // 현재 URL 의 ?v= (캐시 우회 파라미터). 없거나 숫자가 아니면 NaN → 아직 목표 버전으로 이동하지 않은 상태
      let urlV = NaN;
      try { urlV = Number(new URLSearchParams(location.search).get("v")); } catch (e) {}
      // 가드 1: 이미 ?v=latest 이상으로 열려 있으면 옮기지 않는다 (캐시가 옛 HTML 을 줘도 여기서 루프 종료)
      if (Number.isFinite(urlV) && urlV >= latest) return;
      // 세션 재시도 기록 읽기 (저장소가 막힌 컨텍스트면 NaN 유지 → 아래 URL 가드가 최후 방어)
      let lastTriedVer = NaN;
      let lastTriedTs = NaN;
      try {
        const sv = sessionStorage.getItem(FORCE_REFRESH_VER_KEY);
        const st = sessionStorage.getItem(FORCE_REFRESH_TS_KEY);
        if (sv != null && sv !== "") lastTriedVer = Number(sv);
        if (st != null && st !== "") lastTriedTs = Number(st);
      } catch (e) {}
      // 가드 2: 이 탭/세션에서 이미 latest 로 이동을 시도했으면 다시 옮기지 않는다
      if (Number.isFinite(lastTriedVer) && lastTriedVer >= latest) return;
      // 가드 3: 직전 자동 이동 뒤 60초가 지나지 않았으면 옮기지 않는다 (빠른 연속 버전 상승에도 안전)
      if (Number.isFinite(lastTriedTs) && Date.now() - lastTriedTs < FORCE_REFRESH_COOLDOWN_MS) return;
      // 여기까지 왔으면 이동 조건 충족 — 먼저 재시도 기록을 남긴다
      let stored = false;
      try {
        sessionStorage.setItem(FORCE_REFRESH_VER_KEY, String(latest));
        sessionStorage.setItem(FORCE_REFRESH_TS_KEY, String(Date.now()));
        stored = true;
      } catch (e) {}
      // 저장에 성공했거나, 저장소가 막혀 기록을 못 남겼어도 URL ?v= 가 아직 latest 가 아니면 이동한다
      // (저장소가 막힌 경우에도 다음 로드의 URL 이 ?v=latest 가 되어 가드 1에서 최대 1회로 멈춘다)
      if (stored || !(Number.isFinite(urlV) && urlV >= latest)) {
        location.replace(location.pathname + "?v=" + latest);
      }
    } catch (e) {}
  }
  checkForceRefresh();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") checkForceRefresh();
  });

  const FB_WEEKLY_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/weekly_ranks";
  const FB_WEEKLY_RANKED_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/weekly_ranks_ranked";
  const FB_WEEKLY_KIDS_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/weekly_ranks_kids"; // v402: 🐾 자녀 모드 전용 주간 랭킹 (일반·랭크와 완전 분리)
  const FB_WEEKLY_HARD_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/weekly_ranks_hard"; // v472: 🔥 하드(불지옥) 전용 주간 랭킹 (/weekly_ranks_hard)
  const FB_WEEKLY_FISHING_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/weekly_ranks_fishing"; // v533: 🎣 낚시 모드 전용 주간 랭킹 (/weekly_ranks_fishing)
  function getWeekSundayKey(offsetWeeks = 0, nowMs = Date.now()) { // v623: nowMs 선택 인자 (카운트다운 검증용 · 기본 Date.now())
    const nowK = new Date(nowMs + 9 * 3600 * 1000);
    const day = nowK.getUTCDay(); // 0=Sun .. 6=Sat
    const sun = new Date(nowK.getTime() - (day - offsetWeeks * 7) * 86400000);
    return sun.toISOString().slice(0, 10);
  }
  function formatWeekRangeFromSunKey(sunKey) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(sunKey);
    if (!m) return sunKey;
    const sun = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    const sat = new Date(sun.getTime() + 6 * 86400000);
    const f = d => `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
    return `${f(sun)}~${f(sat)}`;
  }
  const normRankBoard = (b) => (b === "ranked" ? "ranked" : b === "kids" ? "kids" : b === "hard" ? "hard" : b === "fishing" ? "fishing" : "normal"); // v472: normal | ranked | kids | hard · v533: fishing
  const getWeekBoardBase = (board) => { const b = normRankBoard(board); return b === "ranked" ? FB_WEEKLY_RANKED_BASE : b === "kids" ? FB_WEEKLY_KIDS_BASE : b === "hard" ? FB_WEEKLY_HARD_BASE : b === "fishing" ? FB_WEEKLY_FISHING_BASE : FB_WEEKLY_BASE; };
  const getFbRanksUrl = (board) => `${getWeekBoardBase(board || window._rankBoard || "normal")}/${getWeekSundayKey(0)}.json`;

  // === v402: 🐾 자녀 모드 (고양이동산 / Cat Hill Kids Mode) — 3번째 게임 모드 · v409 정식 오픈 ===
  // v409: 정식 오픈 — 누구나 버튼·랭킹 탭이 보이고, 고양이 집사 스킨 착용 시 해금
  const KIDS_MODE_ADMIN_ONLY = false;
  const KIDS_MODE_ADMIN_NICKS = ["관리자"]; // v491: 관리자 계정으로 전환
  const KIDS_MODE_UNLOCK_TOAST = "고양이 집사 스킨 착용 시 해금됩니다!";
  function isKidsModeAllowed() {
    if (isPaladinChar()) return false; // v482: 꿀밍(성기사)은 집사 모드 입장 불가
    if (KIDS_MODE_ADMIN_ONLY) {
      try {
        const nick = (typeof getPlayerName === "function" ? getPlayerName() : "").trim();
        return !!nick && KIDS_MODE_ADMIN_NICKS.indexOf(nick) !== -1;
      } catch (e) { return false; }
    }
    try { const sk = getActiveSkin(curChar().id); return !!(sk && sk.id === "catbutler"); } catch (e) { return false; }
  }
  function isKidsModeButtonVisible() { return !KIDS_MODE_ADMIN_ONLY || isKidsModeAllowed(); }
  function refreshKidsModeAccessUI() {
    const show = isKidsModeButtonVisible();
    const kb = document.getElementById("kidsStartBtn");
    if (kb) kb.style.display = show ? "" : "none"; // v426: grid/flex 스타일 유지 — 표시는 CSS에 맡김
    document.querySelectorAll('[data-rank-board-tabs="1"] button[data-rb="kids"]').forEach(tab => { tab.style.display = show ? "" : "none"; });
    // v406: 자녀 모드 버튼이 보이는 계정(요로시쿠)만 타이틀 모드 버튼 3개를 한 줄로 압축 (⚔️ 일반 · 🏆 랭크 · 🐾 자녀) — 그 외 계정은 기존 2버튼 그대로
    const mRow = document.getElementById("modeRow");
    if (mRow && mRow.classList) mRow.classList.toggle("mode-row-3", show);
    _setTxt("startBtn", T("일반", "Normal")); // v535: 일반 1-7 → 일반
    _setTxt("rankedStartBtn", T("랭크", "Ranked"));
    _setTxt("kidsStartBtn", T("집사", "Butler"));
    try { refreshV472AccessUI(); } catch (e) {}
    try { if (typeof refreshFishingAccessUI === "function") refreshFishingAccessUI(); } catch (e) {} // v533: 🎣 낚시 관리자 베타 / 오픈 상태
    return show;
  }
  // === v472: 🔥 하드 버튼 상태(출시 예정 / 일반 클리어 해금 / 활성) 갱신 ===
  function refreshV472AccessUI() {
    const btn = document.getElementById("hardStartBtn");
    const txt = document.getElementById("hardStartBtnTxt");
    const badge = document.getElementById("hardStartBtnBadge");
    if (txt) txt.textContent = T("하드", "Hard"); // v535: 표시 이름 통일 — 일반 8-14 → 하드 (내부 키 runMode="hard" 유지)
    if (btn && badge) {
      btn.classList.remove("soon-lock", "clear-lock", "maint-lock");
      if (HARD_MODE_MAINTENANCE) {
        btn.classList.add("maint-lock");
        badge.style.display = "inline-block";
        badge.textContent = T("점검 중", "Maintenance");
        btn.setAttribute("aria-label", T("하드 · 점검 중", "Hard · Maintenance"));
      } else if (isHardModeSoonLock()) {
        btn.classList.add("soon-lock");
        badge.style.display = "inline-block";
        badge.textContent = T("출시 예정", "Coming Soon");
        btn.setAttribute("aria-label", T("하드 · 출시 예정", "Hard · Coming Soon"));
      } else if (!isHardModeAllowed()) {
        btn.classList.add("clear-lock");
        badge.style.display = "inline-block";
        badge.textContent = T("🔒 일반 클리어 해금", "🔒 Clear Normal");
        btn.setAttribute("aria-label", T("하드 · 일반 클리어 해금", "Hard · Clear Normal to unlock"));
      } else {
        badge.style.display = "none";
        badge.textContent = "";
        btn.setAttribute("aria-label", T("하드", "Hard"));
      }
    }
    if (selectedCharId === "paladin" && !isPaladinSelectable()) selectedCharId = "lib";
    if (selectedCharId === "nok" && !isNokSelectable()) selectedCharId = "paladin"; // v500→v583: 출시 예정 캐릭터(녹) 폴백 (베타 관리자만 통과) · v599: 폴백 기본 캐릭터 꿀밍
    return { hardAllowed: isHardModeAllowed(), hardSoon: isHardModeSoonLock(), hardMaintenance: HARD_MODE_MAINTENANCE, paladinSelectable: isPaladinSelectable() };
  }
  // === v418: 🏎️ 제로백측정 — v420 정식 출시 (ZEROBACK_ADMIN_ONLY = false · 모든 플레이어 공개) · 관리자 한정 게이트 코드는 플래그로만 유지 ===
  const ZEROBACK_ADMIN_ONLY = false; // v420: 정식 출시 — 전체 공개
  const ZEROBACK_ADMIN_NICKS = ["관리자"]; // v491: 관리자 계정으로 전환
  function isZerobackAdmin() {
    if (!ZEROBACK_ADMIN_ONLY) return true;
    try {
      const nick = (typeof getPlayerName === "function" ? getPlayerName() : "").trim().toLowerCase();
      return !!nick && ZEROBACK_ADMIN_NICKS.indexOf(nick) !== -1;
    } catch (e) { return false; }
  }
  function refreshZerobackAccessUI() {
    const ok = isZerobackAdmin();
    const btn = document.getElementById("openZerobackBtn");
    if (btn) btn.style.display = ok ? "" : "none";
    document.querySelectorAll('[data-mini-rank-tabs="1"] button[data-mrt="zeroback"]').forEach(b => { b.style.display = ok ? "" : "none"; });
    const pcRow = document.getElementById("titlePostcardRow");
    if (pcRow && pcRow.classList) pcRow.classList.toggle("zb-3btn", ok);
    if (!ok) {
      if (window._miniRankTab === "zeroback") {
        window._miniRankTab = "puzzle";
        try { if (typeof renderRankList === "function") { renderRankList("rankList", window._lastRanks || []); renderRankList("resRankList", window._lastRanks || []); } } catch (e) {}
      }
      const scr = document.getElementById("zerobackScreen");
      if (scr && scr.classList && scr.classList.contains("open") && typeof closeZeroback === "function") closeZeroback(true);
    }
    try { if (typeof zbApplyStaticTexts === "function") zbApplyStaticTexts(); } catch (e) {}
    try { if (typeof updateTickerShoutTicketUI === "function") updateTickerShoutTicketUI(); } catch (e) {}
    return ok;
  }
  const FB_PLAYS_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/plays";
  const FB_LIVE_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/live";
  const LIVE_SID = "p" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  let liveActive = false;
  let liveMode = ""; // v457: 마지막으로 발행한 /live presence mode (닫기 시 해당 모드만 정리)
  function clearLivePresence(onlyModes) {
    if (!liveActive) return;
    if (Array.isArray(onlyModes) && liveMode && !onlyModes.includes(liveMode)) return;
    liveActive = false;
    liveMode = "";
    try { fetch(`${FB_LIVE_BASE}/${LIVE_SID}.json`, { method: "DELETE", keepalive: true }).catch(() => {}); } catch (e) {}
  }
  let specSid = null;
  let specTimer = null;
  let liveCacheMap = {};
  function closeSpecWatch() {
    specSid = null;
    if (specTimer) { clearInterval(specTimer); specTimer = null; }
  }
  function renderLobbySpecModal(sid, p) { // v552: 전역 중복 이름 정리 — 로비 실시간 관전 스펙창 전용 (이전 renderSpecModal · ws-game.js 인게임 스펙창과 이름 충돌 방지)
    const scr = document.getElementById("synthResScreen");
    const ttl = document.getElementById("synthResTitle");
    const body = document.getElementById("synthResBody");
    const btn = document.getElementById("synthResCloseBtn");
    if (!scr || !ttl || !body || !btn) return;
    if (!p) {
      ttl.textContent = "📡 실시간 관전";
      body.innerHTML = `<div style="padding:18px 8px;text-align:center;color:#94a3b8;font-size:13px;font-weight:800;">플레이가 종료되었거나 연결이 끊겼어요.</div>`;
    } else {
      const tm = `${String(Math.floor((p.time || 0) / 60)).padStart(2, "0")}:${String((p.time || 0) % 60).padStart(2, "0")}`;
      const hpPct = p.maxHp > 0 ? Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100)) : 0;
      const nm = escHtml(p.nick || "익명");
      const ch = escHtml(p.char || "-");
      const bt = escHtml(p.boot || "-");
      const st = escHtml(p.stage || "");
      ttl.textContent = `📡 ${nm} 관전 중`;
      body.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:8px;width:100%;font-size:12.5px;font-weight:800;">
          <div style="display:flex;justify-content:space-between;color:#93c5fd;">
            <span>${p.isPuzzle ? `🧩 ${p.stage || 1}단계 퍼즐 (${p.locked || 0}/${p.total || 20})` : `${ch}${bt && bt !== "-" ? ` · ${bt}` : ""}`}</span>
            <span style="color:#fde047;">${st ? st + " · " : ""}${tm}</span>
          </div>
          <div style="position:relative;height:18px;background:#1e293b;border:1.5px solid #ef4444;border-radius:6px;overflow:hidden;">
            <div style="height:100%;width:${hpPct.toFixed(1)}%;background:linear-gradient(90deg,#dc2626,#f87171);transition:width 0.25s;"></div>
            <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:11px;color:#fff;text-shadow:0 1px 2px #000;">HP ${(p.hp ?? 0).toFixed(1)} / ${p.maxHp ?? 2}</div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;text-align:center;">
            <div style="background:rgba(15,23,42,0.85);border:1px solid #334155;border-radius:8px;padding:6px 4px;"><div style="font-size:10px;color:#94a3b8;">레벨</div><div style="color:#e9d5ff;font-size:14px;">Lv.${p.lv || 1}</div></div>
            <div style="background:rgba(15,23,42,0.85);border:1px solid #334155;border-radius:8px;padding:6px 4px;"><div style="font-size:10px;color:#94a3b8;">${p.runMode === "kids" ? "마리" : "킬"}</div><div style="color:#fde047;font-size:14px;">${(p.kills || 0).toLocaleString()}</div></div>
            <div style="background:rgba(15,23,42,0.85);border:1px solid #334155;border-radius:8px;padding:6px 4px;"><div style="font-size:10px;color:#94a3b8;">골드</div><div style="color:#4ade80;font-size:14px;">${(p.gold || 0).toLocaleString()}</div></div>
          </div>
          <div style="background:rgba(15,23,42,0.85);border:1px solid #334155;border-radius:8px;padding:7px 9px;display:flex;flex-wrap:wrap;justify-content:center;gap:4px 10px;font-size:11.5px;color:#e2e8f0;">
            <span>즉사율 <b style="color:#fde047;">${p.tc ?? "-"}%</b></span>
            <span>시속 <b style="color:#fde047;">${p.spd ?? "-"}%</b></span>
            <span>이속 <b style="color:#fde047;">${p.mv ?? "-"}%</b></span>
            <span>회피 <b style="color:#fde047;">${p.ev ?? "-"}%</b></span>
            <span>무효 <b style="color:#fde047;">${p.blk ?? "-"}%</b></span>
            <span>감뎀 <b style="color:#c4b5fd;">-${p.dr ?? 0}%</b></span>
          </div>
          <div style="text-align:center;font-size:10px;color:#64748b;">● 3초마다 자동 갱신</div>
        </div>`;
    }
    scr.style.display = "flex";
    btn.onclick = () => { closeSpecWatch(); scr.style.display = "none"; };
  }
  async function openSpecWatch(sid) {
    closeSpecWatch();
    specSid = sid;
    renderLobbySpecModal(sid, liveCacheMap[sid] || null);
    const poll = async () => {
      if (specSid !== sid) return;
      try {
        const res = await fetch(`${FB_LIVE_BASE}/${sid}.json`, { cache: "no-store" });
        const d = res.ok ? await res.json() : null;
        if (!d || (Date.now() - (d.ts || 0) >= 25000)) {
          renderLobbySpecModal(sid, null);
          closeSpecWatch();
        } else {
          liveCacheMap[sid] = d;
          renderLobbySpecModal(sid, d);
        }
      } catch (e) {}
    };
    specTimer = setInterval(poll, 3000);
    poll();
  }
  async function syncLivePlayers() {
    try {
      const res = await fetch(`${FB_LIVE_BASE}.json`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const nowMs = Date.now();
      const active = [];
      liveCacheMap = {};
      if (data && typeof data === "object") {
        for (const [sid, p] of Object.entries(data)) {
          if (p && typeof p === "object" && (nowMs - (p.ts || 0) < 25000)) {
            liveCacheMap[sid] = p;
            active.push({ sid, ...p });
          }
        }
      }
      window._lastLiveActive = active;
      renderLivePlayersBox();
      try { refreshPvpQueue(false); } catch (e) {} // v453: · 대전대기 Z 함께 갱신 (v455: 공유 캐시 경유)
    } catch (e) {}
  }
  function renderLivePlayersBox() {
    const active = window._lastLiveActive || [];
    try { updateLobbyChatLive(); } catch (e) {}
    try { layoutLobbyChatFloat(); } catch (e) {}
    const box = document.getElementById("livePlayersBox");
    if (!box) return;
    if (!active.length) {
      box.innerHTML = `<span style="color:#94a3b8;">● ${lobbyHeaderText(0)}</span>${pvpWaitChipHtml()}`;
      bindPvpQueueStatBtn();
      return;
    }
    const arrow = window._liveExpanded ? "▴" : "▾";
    const toggleBtn = `<button type="button" id="liveToggleBtn" style="font:inherit;background:rgba(20,83,45,0.75);border:1.5px solid #4ade80;color:#86efac;border-radius:999px;padding:4px 12px;font-size:11px;font-weight:900;cursor:pointer;touch-action:manipulation;">● ${lobbyHeaderText(active.length)} ${arrow}</button>`;
    if (!window._liveExpanded) {
      box.innerHTML = toggleBtn + pvpWaitChipHtml();
    } else {
      const modePill = (p) => {
        if (p.mode === "puzzle" || p.isPuzzle) return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #c4b5fd;background:rgba(76,29,149,0.88);color:#c4b5fd;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("퍼즐", "Puzzle")}</span>`;
        if (p.mode === "cardflip") return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #22d3ee;background:rgba(8,51,68,0.9);color:#67e8f9;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("카드", "Card")}</span>`;
        if (p.mode === "zeroback") return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #fb923c;background:rgba(124,45,18,0.9);color:#fdba74;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("제로백", "0-100")}</span>`;
        if (p.mode === "dice") return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #fbbf24;background:rgba(120,53,15,0.9);color:#fbbf24;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("🎲 주사위", "🎲 Dice")}</span>`; // v457: 황금·고양이 주사위 통합
        if (p.mode === "home") return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #fbbf24;background:linear-gradient(135deg, rgba(180,83,9,0.94) 0%, rgba(190,24,93,0.86) 100%);color:#fff7ed;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("🏠 우리집", "🏠 My Home")}</span>`; // v531: 🏠 우리집(내방·고양이방·수족관) 플레이중 — 따뜻한 홈 골드/코랄
        if (p.mode === "pvp") return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #fbbf24;background:rgba(127,29,29,0.9);color:#fde68a;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("⚔️ 대전", "⚔️ PvP")}</span>`; // v457
        if (p.mode === "fishing") return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #7dd3fc;background:rgba(12,74,110,0.92);color:#e0f2fe;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("🎣 낚시", "🎣 Fishing")}</span>`; // v533: 🎣 낚시 모드 플레이중
        if (p.runMode === "ranked") return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #fbbf24;background:rgba(120,53,15,0.9);color:#fbbf24;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("랭크", "Ranked")}</span>`;
        if (p.runMode === "kids") return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #f9a8d4;background:rgba(157,23,77,0.9);color:#fbcfe8;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("🐾 집사", "🐾 Butler")}</span>`;
        if (p.runMode === "hard") return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #fca5a5;background:rgba(127,29,29,0.92);color:#fecaca;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("🔥 하드", "🔥 Hard")}</span>`; // v535: 표시 이름 통일 — 일반 8-14 → 하드
        return `<span style="display:inline-block;padding:1px 5px;border-radius:999px;border:1px solid #93c5fd;background:rgba(12,74,110,0.9);color:#93c5fd;font-size:9.5px;font-weight:900;line-height:1.15;letter-spacing:0.02em;vertical-align:middle;margin-right:2px;">${T("일반", "Normal")}</span>`;
      };
      const chips = active.map(p => {
        const nm = escHtml((p.nick || "익명").slice(0, 8));
        const tm = `${String(Math.floor((p.time || 0) / 60)).padStart(2, "0")}:${String((p.time || 0) % 60).padStart(2, "0")}`;
        if (p.mode === "puzzle" || p.isPuzzle) {
          return `<button type="button" data-spec-sid="${escHtml(p.sid)}" style="font:inherit;background:rgba(120,53,15,0.78);border:1px solid rgba(253,224,71,0.72);border-radius:999px;padding:3px 8px;color:#fef3c7;cursor:pointer;touch-action:manipulation;">${modePill(p)}🧩 ${nm} ${T(`${p.stage || 1}단계`, `Stage ${p.stage || 1}`)} (${p.locked || 0}/${p.total || 20})</button>`;
        }
        if (p.mode === "cardflip") { // v435: 🃏 짝맞추기 칩
          const m = Math.max(0, Math.floor(Number(p.matched) || 0));
          const tt = Math.max(1, Math.floor(Number(p.total) || 10));
          const st = p.state || "";
          const stTxt = st === "won" ? T(`완료 ${m}/${tt}쌍`, `Done ${m}/${tt}`)
            : st === "lost" ? T(`${m}/${tt}쌍 실패`, `${m}/${tt} missed`)
            : st === "play" ? T(`${m}/${tt}쌍`, `${m}/${tt}`)
            : T("준비", "Ready");
          return `<button type="button" data-spec-sid="${escHtml(p.sid)}" data-minigame="cardflip" style="font:inherit;background:rgba(8,51,68,0.72);border:1px solid rgba(34,211,238,0.68);border-radius:999px;padding:3px 8px;color:#cffafe;cursor:pointer;touch-action:manipulation;">${modePill(p)}🃏 ${nm} ${stTxt}</button>`;
        }
        if (p.mode === "zeroback") { // v435: 🏎️ 제로백 칩
          const st = p.state || p.phase || "";
          const kmh = Math.max(0, Math.min(100, Math.round(Number(p.kmh) || 0)));
          const ms = Math.max(0, Math.round(Number(p.ms) || 0));
          const stTxt = st === "racing" ? `${kmh} km/h`
            : st === "finished" ? (ms > 0 ? T(`완주 ${(ms / 1000).toFixed(1)}초`, `Done ${(ms / 1000).toFixed(1)}s`) : T("완주", "Done"))
            : T("준비", "Ready");
          return `<button type="button" data-spec-sid="${escHtml(p.sid)}" data-minigame="zeroback" style="font:inherit;background:rgba(124,45,18,0.72);border:1px solid rgba(251,146,60,0.68);border-radius:999px;padding:3px 8px;color:#ffedd5;cursor:pointer;touch-action:manipulation;">${modePill(p)}🏎️ ${nm} ${stTxt}</button>`;
        }
        if (p.mode === "dice") { // v457: 🎲 황금 · 고양이 주사위 통합 칩 (같은 앰버/골드 필 · 닉네임만)
          const txt = T(`🎲 주사위 ${nm}`, `🎲 Dice ${nm}`);
          return `<button type="button" data-spec-sid="${escHtml(p.sid)}" data-minigame="dice" style="font:inherit;background:rgba(120,53,15,0.78);border:1px solid rgba(253,224,71,0.78);border-radius:999px;padding:3px 8px;color:#fef3c7;cursor:pointer;touch-action:manipulation;">${txt}</button>`;
        }
        if (p.mode === "pvp") { // v457: ⚔️ 1:1 파이브 다이스 대전 칩
          const stakeTxt = (() => { try { return pvpStakeLabel(p.stake, false); } catch (e) { return Math.max(0, Math.floor(Number(p.stake) || 0)).toLocaleString() + "G"; } })();
          const txt = T(`⚔️ 대전 ${nm} ${escHtml(stakeTxt)}`, `⚔️ PvP ${nm} ${escHtml(stakeTxt)}`);
          return `<button type="button" data-spec-sid="${escHtml(p.sid)}" data-minigame="pvp" style="font:inherit;background:rgba(127,29,29,0.78);border:1px solid rgba(251,191,36,0.78);border-radius:999px;padding:3px 8px;color:#fde68a;cursor:pointer;touch-action:manipulation;">${txt}</button>`;
        }
        if (p.mode === "home") { // v531: 🏠 우리집(내방·고양이방·수족관)에 들어가 있는 동안 — 따뜻한 홈 골드/코랄 칩(🎲 주사위 칩과 같은 크기/여백) + 🏠 우리집 필 + 닉네임만
          const txt = `${modePill(p)}${nm}`;
          return `<button type="button" data-spec-sid="${escHtml(p.sid)}" data-minigame="home" style="font:inherit;background:linear-gradient(135deg, rgba(146,64,14,0.80) 0%, rgba(159,18,57,0.74) 100%);border:1px solid rgba(251,146,60,0.80);border-radius:999px;padding:3px 8px;color:#ffedd5;cursor:pointer;touch-action:manipulation;">${txt}</button>`;
        }
        if (p.mode === "fishing") { // v533: 🎣 낚시 모드 — 바다 블루 칩 · S단계 · 낚시 성공 X/Y
          const stg = Math.max(1, Math.min(7, Math.floor(Number(p.stage) || 1)));
          const caught = Math.max(0, Math.floor(Number(p.caught) || 0));
          const tgt = Math.max(1, Math.floor(Number(p.target) || 1));
          const txt = `${modePill(p)}${nm} S${stg} ${caught}/${tgt}`;
          return `<button type="button" data-spec-sid="${escHtml(p.sid)}" data-minigame="fishing" style="font:inherit;background:rgba(8,51,68,0.78);border:1px solid rgba(125,211,252,0.78);border-radius:999px;padding:3px 8px;color:#e0f2fe;cursor:pointer;touch-action:manipulation;">${txt}</button>`;
        }
        if (p.runMode === "hard") {
          // v472: 🔥 하드 플레이중 칩 — 레드 강조 배지 (🔥 하드 닉네임 / EN 🔥 Hard 닉네임)
          const hTxt = T(`🔥 하드 ${nm}`, `🔥 Hard ${nm}`); // v535: 표시 이름 통일 — 일반 8-14 → 하드
          return `<button type="button" data-spec-sid="${escHtml(p.sid)}" style="font:inherit;background:rgba(127,29,29,0.86);border:1.5px solid #f87171;border-radius:999px;padding:3px 8px;color:#fecaca;font-weight:900;cursor:pointer;touch-action:manipulation;box-shadow:0 0 8px rgba(239,68,68,0.5);">${hTxt} Lv.${p.lv || 1} ${tm} 👁</button>`;
        }
        return `<button type="button" data-spec-sid="${escHtml(p.sid)}" style="font:inherit;background:rgba(20,83,45,0.72);border:1px solid rgba(74,222,128,0.68);border-radius:999px;padding:3px 8px;color:#dcfce7;cursor:pointer;touch-action:manipulation;">${modePill(p)}${nm} Lv.${p.lv || 1} ${tm} 👁</button>`;
      }).join("");
      box.innerHTML = `${toggleBtn}${pvpWaitChipHtml()}<div style="width:100%;display:flex;flex-wrap:wrap;justify-content:center;gap:4px;max-height:110px;overflow-y:auto;margin-top:4px;padding:2px 0;">${chips}</div>`;
    }
    const tb = document.getElementById("liveToggleBtn");
    if (tb) {
      tb.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        window._liveExpanded = !window._liveExpanded;
        renderLivePlayersBox();
      };
    }
    bindPvpQueueStatBtn();
    box.querySelectorAll("[data-spec-sid]").forEach(btn => {
      btn.onclick = () => {
        if (btn.getAttribute("data-minigame")) { // v435: 카드·제로백은 던전 관전 모달 대신 안내 토스트 · v457: 주사위·대전도 같은 안내
          try {
            const mg = btn.getAttribute("data-minigame");
            if (mg === "dice" || mg === "pvp") showToast(T("미니게임은 관전을 지원하지 않아요", "Dice games cannot be spectated"));
            else if (mg === "home") showToast(T("🏠 우리집은 관전을 지원하지 않아요", "🏠 My Home cannot be spectated")); // v531
            else if (mg === "fishing") showToast(T("🎣 낚시는 관전을 지원하지 않아요", "🎣 Fishing cannot be spectated")); // v533
            else showToast(T("미니게임은 관전을 지원하지 않아요", "Spectating is not available for mini-games"));
          } catch (e) {}
          return;
        }
        openSpecWatch(btn.getAttribute("data-spec-sid"));
      };
    });
  }

  // === v577: 👥 인게임 우측 ● 동접 목록 — 공용 활동 메타 (로비 renderLivePlayersBox 와 동일한 11종 활동 모드) ===
  //   반환: [라벨(KO/EN), 배지 배경색, 배지 글자색]
  function liveActivityMeta(p) {
    const o = (p && typeof p === "object") ? p : {};
    if (o.mode === "puzzle" || o.isPuzzle) return [T("퍼즐", "Puzzle"), "#4c1d95", "#c4b5fd"];
    if (o.mode === "cardflip") return [T("카드", "Card"), "#083344", "#67e8f9"];
    if (o.mode === "zeroback") return [T("제로백", "0-100"), "#7c2d12", "#fdba74"];
    if (o.mode === "dice") return [T("주사위", "Dice"), "#78350f", "#fbbf24"];
    if (o.mode === "home") return [T("우리집", "Home"), "#92400e", "#ffedd5"];
    if (o.mode === "pvp") return [T("대전", "PvP"), "#7f1d1d", "#fde68a"];
    if (o.mode === "fishing") return [T("낚시", "Fish"), "#0c4a6e", "#e0f2fe"];
    if (o.runMode === "ranked") return [T("랭크", "Rank"), "#78350f", "#fbbf24"];
    if (o.runMode === "kids") return [T("집사", "Butler"), "#9d174d", "#fbcfe8"];
    if (o.runMode === "hard") return [T("하드", "Hard"), "#7f1d1d", "#fecaca"];
    return [T("일반", "Norm"), "#0c4a6e", "#93c5fd"];
  }
  // === v577: 👥 인게임 캔버스 공용 렌더러 — 전투(ws-game.js) · 낚시(ws-fishing.js) 모두 호출 ===
  //   · 데이터: window._lastLiveActive || [] · 0명이면 그리지 않음
  //   · 최대 8명(.slice(0, 8)) · total > 8 이면 맨 아래 '외 N명' / '+N more' (작게 회색)
  //   · 헤더: '● 동접 N명' / '● Live N' (초록 #4ade80)
  //   · 각 행: 컬러 미니 라운드 필 [모드] (8px bold) + 닉네임(#e2e8f0 · 최대 폭 초과 시 … 말줄임 · 박스 오른쪽 넘침 0)
  //   · 박스: rgba(15,23,42,0.72) + 테두리 rgba(74,222,128,0.42) + 라운드 7px
  //   · opts.maxBottom / opts.maxHeight 가 있으면 그 높이 안에 들어가는 만큼만 행 표시(나머지는 '외 N명') — 낚시 하단 안전 클램프
  const LIVE_OVERLAY_MAX_ROWS = 8;
  const LIVE_OVERLAY_ROW_H = 13;
  const LIVE_OVERLAY_HEADER_H = 12;
  const LIVE_OVERLAY_MORE_H = 11;
  const LIVE_OVERLAY_PAD_Y = 4;
  const LIVE_OVERLAY_PAD_X = 5;
  const LIVE_OVERLAY_RADIUS = 7;
  const LIVE_OVERLAY_BG = "rgba(15,23,42,0.72)";
  const LIVE_OVERLAY_BORDER = "rgba(74,222,128,0.42)";
  const LIVE_OVERLAY_HEADER_COLOR = "#4ade80";
  const LIVE_OVERLAY_NICK_COLOR = "#e2e8f0";
  const LIVE_OVERLAY_MORE_COLOR = "#94a3b8";
  const LIVE_OVERLAY_PILL_H = 11;
  const LIVE_OVERLAY_PILL_FONT = 8;
  const LIVE_OVERLAY_NICK_FONT = 8.5;
  const LIVE_OVERLAY_HEADER_FONT = 9;
  const LIVE_OVERLAY_MORE_FONT = 8;
  const LIVE_OVERLAY_FAM = `"Noto Sans KR", "Apple SD Gothic Neo", sans-serif`;
  function liveOverlayBoxHeight(rowsShown, total) {
    const k = Math.max(0, Math.floor(Number(rowsShown) || 0));
    const tot = Math.max(0, Math.floor(Number(total) || 0));
    return LIVE_OVERLAY_PAD_Y * 2 + LIVE_OVERLAY_HEADER_H + k * LIVE_OVERLAY_ROW_H + ((k < tot) ? LIVE_OVERLAY_MORE_H : 0);
  }
  // 텍스트가 maxW 안에 들어오도록 실측 후 '…' 말줄임 (박스 밖 넘침 0)
  function _liveOverlayFitText(ctx, text, maxW) {
    const s = String(text == null ? "" : text);
    if (maxW <= 0) return "";
    if (!ctx || typeof ctx.measureText !== "function") return s;
    if ((ctx.measureText(s).width || 0) <= maxW) return s;
    const ell = "…";
    for (let n = s.length - 1; n >= 1; n--) {
      const t = s.slice(0, n) + ell;
      if ((ctx.measureText(t).width || 0) <= maxW) return t;
    }
    return ((ctx.measureText(ell).width || 0) <= maxW) ? ell : "";
  }
  function drawLivePlayersOverlay(ctx, x, y, width, opts) {
    const active = (typeof window !== "undefined" && Array.isArray(window._lastLiveActive)) ? window._lastLiveActive : [];
    const total = active.length;
    const meta = { drawn: false, total, shown: 0, more: 0, rows: [], x, y, left: x, top: y, right: x + (Number(width) || 0), bottom: y, w: Number(width) || 0, h: 0, headerText: "", moreText: "" };
    if (!ctx || total <= 0) return meta;
    const w = Math.max(48, Math.round(Number(width) || 0));
    const o = (opts && typeof opts === "object") ? opts : {};
    let maxH = Infinity;
    if (typeof o.maxHeight === "number" && isFinite(o.maxHeight)) maxH = Math.min(maxH, o.maxHeight);
    if (typeof o.maxBottom === "number" && isFinite(o.maxBottom)) maxH = Math.min(maxH, o.maxBottom - y);
    let n = Math.min(total, LIVE_OVERLAY_MAX_ROWS);
    while (n > 0 && liveOverlayBoxHeight(n, total) > maxH) n--;
    if (n <= 0) return meta;
    const rows = active.slice(0, n);
    const more = total - n;
    const h = liveOverlayBoxHeight(n, total);
    ctx.save();
    // 박스 배경 + 은은한 초록 테두리
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, LIVE_OVERLAY_RADIUS); else ctx.rect(x, y, w, h);
    ctx.fillStyle = LIVE_OVERLAY_BG;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = LIVE_OVERLAY_BORDER;
    ctx.stroke();
    // 박스 바깥으로 글자가 절대 나가지 않도록 박스 안쪽으로 클립
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, LIVE_OVERLAY_RADIUS); else ctx.rect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.clip();
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.lineJoin = "round";
    const innerW = w - LIVE_OVERLAY_PAD_X * 2;
    // 헤더: ● 동접 N명 / ● Live N
    const headerText = T(`● 동접 ${total}명`, `● Live ${total}`);
    ctx.font = `900 ${LIVE_OVERLAY_HEADER_FONT}px ${LIVE_OVERLAY_FAM}`;
    ctx.fillStyle = LIVE_OVERLAY_HEADER_COLOR;
    ctx.fillText(_liveOverlayFitText(ctx, headerText, innerW), x + LIVE_OVERLAY_PAD_X, y + LIVE_OVERLAY_PAD_Y + LIVE_OVERLAY_HEADER_H / 2 + 0.5);
    // 행: [모드] 필 + 닉네임 (Lv · 시간 없음)
    const rowsMeta = [];
    for (let i = 0; i < rows.length; i++) {
      const p = rows[i] || {};
      const rowTop = y + LIVE_OVERLAY_PAD_Y + LIVE_OVERLAY_HEADER_H + i * LIVE_OVERLAY_ROW_H;
      const cy = rowTop + LIVE_OVERLAY_ROW_H / 2 + 0.5;
      const m = liveActivityMeta(p);
      const label = String(m[0] == null ? "" : m[0]);
      const bg = m[1], fg = m[2];
      // 컬러 미니 라운드 필 [모드] — 8px bold
      ctx.font = `900 ${LIVE_OVERLAY_PILL_FONT}px ${LIVE_OVERLAY_FAM}`;
      const tw = (typeof ctx.measureText === "function") ? (ctx.measureText(label).width || 0) : (label.length * LIVE_OVERLAY_PILL_FONT);
      const pillW = Math.min(innerW, Math.max(LIVE_OVERLAY_PILL_H, Math.ceil(tw) + 5));
      const pillH = LIVE_OVERLAY_PILL_H;
      const px = x + LIVE_OVERLAY_PAD_X, py = cy - pillH / 2;
      ctx.save();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(px, py, pillW, pillH, pillH / 2); else ctx.rect(px, py, pillW, pillH);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1;
      ctx.strokeStyle = fg;
      ctx.stroke();
      ctx.restore();
      ctx.font = `900 ${LIVE_OVERLAY_PILL_FONT}px ${LIVE_OVERLAY_FAM}`;
      ctx.fillStyle = fg;
      ctx.textAlign = "left";
      ctx.fillText(_liveOverlayFitText(ctx, label, Math.max(0, pillW - 4)), px + 2.5, cy + 0.5);
      // 닉네임 (#e2e8f0 · 넘치면 … 말줄임)
      const nickX = px + pillW + 3;
      const nickMaxW = Math.max(0, (x + w - LIVE_OVERLAY_PAD_X) - nickX);
      const rawNick = (p.nick != null && String(p.nick).trim()) ? String(p.nick).trim() : T("익명", "Guest");
      ctx.font = `800 ${LIVE_OVERLAY_NICK_FONT}px ${LIVE_OVERLAY_FAM}`;
      ctx.fillStyle = LIVE_OVERLAY_NICK_COLOR;
      const nickText = _liveOverlayFitText(ctx, rawNick, nickMaxW);
      if (nickMaxW > 0 && nickText) ctx.fillText(nickText, nickX, cy + 0.5);
      rowsMeta.push({ nick: rawNick, nickText, nickShown: nickText, label, bg, fg, x: px, y: rowTop, w: innerW, h: LIVE_OVERLAY_ROW_H, cy: cy - 0.5, pillX: px, pillY: py, pillW, pillH, nickX, nickMaxW });
    }
    // 외 N명 / +N more — 맨 아래 한 줄 작게 회색
    let moreText = "";
    if (more > 0) {
      const moreTop = y + LIVE_OVERLAY_PAD_Y + LIVE_OVERLAY_HEADER_H + n * LIVE_OVERLAY_ROW_H;
      const mcy = moreTop + LIVE_OVERLAY_MORE_H / 2 + 0.5;
      moreText = T(`외 ${more}명`, `+${more} more`);
      ctx.font = `700 ${LIVE_OVERLAY_MORE_FONT}px ${LIVE_OVERLAY_FAM}`;
      ctx.fillStyle = LIVE_OVERLAY_MORE_COLOR;
      ctx.textAlign = "center";
      ctx.fillText(_liveOverlayFitText(ctx, moreText, innerW), x + w / 2, mcy);
      ctx.textAlign = "left";
    }
    ctx.restore();
    meta.drawn = true; meta.total = total; meta.shown = n; meta.more = more; meta.rows = rowsMeta;
    meta.headerText = headerText; meta.moreText = moreText;
    meta.w = w; meta.h = h; meta.right = x + w; meta.bottom = y + h;
    return meta;
  }
  window.__ws577 = {
    LIVE_OVERLAY_MAX_ROWS, LIVE_OVERLAY_ROW_H, LIVE_OVERLAY_HEADER_H, LIVE_OVERLAY_MORE_H, LIVE_OVERLAY_PAD_Y, LIVE_OVERLAY_PAD_X, LIVE_OVERLAY_RADIUS,
    LIVE_OVERLAY_BG, LIVE_OVERLAY_BORDER, LIVE_OVERLAY_HEADER_COLOR, LIVE_OVERLAY_NICK_COLOR, LIVE_OVERLAY_MORE_COLOR, LIVE_OVERLAY_PILL_H,
    LIVE_OVERLAY_PILL_FONT, LIVE_OVERLAY_NICK_FONT, LIVE_OVERLAY_HEADER_FONT, LIVE_OVERLAY_MORE_FONT,
    liveActivityMeta, liveOverlayBoxHeight, drawLivePlayersOverlay,
    getLastMeta: () => (window.__liveOverlayMeta || null),
  };
  // === v435: 🃏 카드 · 🏎️ 제로백 실시간 플레이중 표시 — 미니게임 화면이 열려 있으면 /live 에 presence 발행 ===
  function _liveNickNow() {
    try {
      const n = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
      return n || "익명";
    } catch (e) { return "익명"; }
  }
  function _cardFlipLivePayload() {
    const cf = cardFlip;
    const m = Math.max(0, Math.floor(Number(cf.pairs) || 0));
    const total = CARD_FLIP_PAIRS;
    const state = cf.resolved ? (m >= total ? "won" : "lost") : (cf.locked ? "peek" : "play");
    let time = 0;
    if (cf.resolved && cf.lastTimeMs > 0) time = Math.floor(cf.lastTimeMs / 1000);
    else if (cf.startedAt > 0) {
      const np = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      time = Math.floor(Math.max(0, np - cf.startedAt) / 1000);
    }
    const ts = Date.now();
    return { nick: _liveNickNow(), mode: "cardflip", state, matched: m, total, attempts: Math.max(0, Math.floor(Number(cf.attempts) || 0)), time, updatedAt: ts, ts, sid: LIVE_SID };
  }
  function _zerobackLivePayload() {
    const st = zb.state || "picker";
    const speed = st === "finished" ? 100 : Math.max(0, Number(zb.speed) || 0);
    const ms = st === "finished" ? Math.max(0, Math.round(Number(zb.finishMs) || 0)) : Math.max(0, Math.round(Number(zb.elapsedMs) || 0));
    const cid = Math.max(1, Math.min(24, Math.floor(Number(zb.catId) || 1)));
    const catDef = (typeof CAT_BY_ID !== "undefined" && CAT_BY_ID[cid]) ? CAT_BY_ID[cid] : null;
    const ts = Date.now();
    return { nick: _liveNickNow(), mode: "zeroback", state: st, phase: st, kmh: Math.round(speed * 10) / 10, cat: catDef ? catDef.name : "", catId: cid, ms, time: Math.floor(ms / 1000), updatedAt: ts, ts, sid: LIVE_SID };
  }
  // === v531: 🏠 우리집 실시간 플레이중 표시 — 단일 헬퍼 isMyHomeLiveActive() ===
  //   "우리집으로 통일": 내방 · 고양이방 · 수족관 · 서재(추후 추가될 #myRoomModal / #studyRoomModal 포함) 가운데
  //   하나라도 열려 있으면 전부 같은 mode:"home"(🏠 우리집 / EN 🏠 My Home) 하나로만 발행한다.
  //   방 안에서 도감·수조 피커 같은 하위 창을 열어도 본 모달이 열려 있으므로 유지, 전부 닫히면 즉시 해제/기존 모드 복귀.
  const HOME_LIVE_MODAL_IDS = ["myHomeModal", "catShelterScreen", "catRoomModal", "aquariumModal", "myRoomModal", "studyRoomModal"]; // 고양이방 실제 id = catShelterScreen (catRoomModal 은 별칭 방어) · 내방/서재 추후 모달 id 선반영
  function isMyHomeLiveActive() {
    try {
      return HOME_LIVE_MODAL_IDS.some(id => { const m = document.getElementById(id); return !!(m && m.classList && m.classList.contains("open")); });
    } catch (e) { return false; }
  }
  function _homeLiveActiveNow() { return isMyHomeLiveActive(); }
  function _homeLivePayload() {
    const ts = Date.now();
    return { nick: _liveNickNow(), mode: "home", updatedAt: ts, ts, sid: LIVE_SID };
  }
  let _homeLiveReleaseTimer = 0;
  function syncHomeLivePresence() { // 모달 열기/닫기 직후 즉시 호출 — 열림: home 발행 · 전부 닫힘: 다른 모드 복귀 또는 즉시 해제
    try {
      if (isMyHomeLiveActive()) {
        if (_homeLiveReleaseTimer) { clearTimeout(_homeLiveReleaseTimer); _homeLiveReleaseTimer = 0; }
        publishMinigameLive();
        return true;
      }
      if (liveActive && liveMode === "home") {
        // 같은 호출 스택에서 다른 방 모달이 곧바로 열리는 경우(우리집 → 고양이방/수족관)를 합쳐 정리 1회만
        if (_homeLiveReleaseTimer) clearTimeout(_homeLiveReleaseTimer);
        _homeLiveReleaseTimer = setTimeout(() => {
          _homeLiveReleaseTimer = 0;
          try {
            if (isMyHomeLiveActive()) { publishMinigameLive(); return; }
            if (liveActive && liveMode === "home") { if (!publishMinigameLive()) clearLivePresence(); }
          } catch (e) {}
        }, 0);
      }
      return false;
    } catch (e) { return false; }
  }
  function _diceLiveActiveNow() {
    try {
      if (!diceSession) return false;
      const m = document.getElementById("diceRollModal");
      return !!(m && m.classList.contains("open"));
    } catch (e) { return false; }
  }
  function _diceLivePayload() { // v457: 🎲 황금 · 🐾 고양이 주사위 굴리는 중 표시 · v531: 🐟 물고기 주사위 포함 · v556: 🍽️ 오늘 뭐 먹지? 주사위(food) 포함 (로비 칩은 🎲 주사위 통합)
    const s = diceSession || {};
    const ts = Date.now();
    const isCat = !!s.cat;
    const isFish = !!s.fish;
    const isFood = !!s.food;
    const cnt = (isCat || isFish || isFood) ? 3 : Math.max(1, Math.min(5, Math.floor(Number(s.count) || 3)));
    return { nick: _liveNickNow(), mode: "dice", sub: isFood ? "food" : (isFish ? "fish" : (isCat ? "cat" : "gold")), count: cnt, state: s.done ? "done" : (s.rolling ? "rolling" : "idle"), updatedAt: ts, ts, sid: LIVE_SID };
  }
  function _pvpLiveActiveNow() {
    try {
      if (!pvp || (pvp.phase !== "room" && pvp.phase !== "result") || !pvp.roomId) return false;
      const rm = document.getElementById("pvpRoomModal");
      return !!(rm && rm.classList.contains("open"));
    } catch (e) { return false; }
  }
  // === v533: 🎣 낚시 모드 실시간 플레이중(presence mode:"fishing") ===
  function _fishingLiveActiveNow() {
    try {
      const scr = document.getElementById("fishingScreen");
      if (!scr || !scr.classList || !scr.classList.contains("open")) return false;
      if (typeof window !== "undefined" && window.__ws533 && typeof window.__ws533.isLiveActive === "function") return !!window.__ws533.isLiveActive();
      return true;
    } catch (e) { return false; }
  }
  function _fishingLivePayload() {
    const ts = Date.now();
    let info = {};
    try { if (typeof window !== "undefined" && window.__ws533 && typeof window.__ws533.liveInfo === "function") info = window.__ws533.liveInfo() || {}; } catch (e) {}
    return { nick: _liveNickNow(), mode: "fishing", stage: Math.max(1, Math.floor(Number(info.stage) || 1)), caught: Math.max(0, Math.floor(Number(info.caught) || 0)), target: Math.max(1, Math.floor(Number(info.target) || 1)), state: info.state || "play", updatedAt: ts, ts, sid: LIVE_SID };
  }
  function _pvpLivePayload() { // v457: ⚔️ 1:1 파이브 다이스 대전 중 표시
    const ts = Date.now();
    const stake = Math.max(0, Math.floor(Number((pvp && pvp.room && pvp.room.stake) || (pvp && pvp.stake)) || 0));
    return { nick: _liveNickNow(), mode: "pvp", stake, updatedAt: ts, ts, sid: LIVE_SID };
  }
  function publishMinigameLive() {
    try {
      if (typeof mode !== "undefined" && (mode === "play" || mode === "level" || mode === "skill" || mode === "tali" || mode === "chest")) return false; // 던전 하트비트 우선
      let payload = null;
      if (isMyHomeLiveActive()) payload = _homeLivePayload(); // v531: 🏠 우리집(내방·고양이방·수족관·서재) 하나로 통일
      else if (_diceLiveActiveNow()) payload = _diceLivePayload();
      else if (_pvpLiveActiveNow()) payload = _pvpLivePayload();
      else if (_fishingLiveActiveNow()) payload = _fishingLivePayload(); // v533: 🎣 낚시 모드
      else if (cardFlip.open) payload = _cardFlipLivePayload();
      else if (zb.state && zb.state !== "closed") payload = _zerobackLivePayload();
      if (!payload) return false;
      if (typeof document !== "undefined" && document.hidden) { clearLivePresence(); return true; }
      liveActive = true;
      liveMode = payload.mode || "";
      fetch(`${FB_LIVE_BASE}/${LIVE_SID}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(() => {});
      return true;
    } catch (e) { return false; }
  }
  function pushLiveHeartbeat() {
    if (typeof mode !== "undefined" && (mode === "play" || mode === "level" || mode === "skill" || mode === "tali" || mode === "chest")) {
      liveActive = true;
      liveMode = "run";
      const nick = (typeof getPlayerName === "function" && getPlayerName()) ? getPlayerName() : "익명";
      const chName = (typeof curChar === "function" && curChar()) ? curChar().name : "";
      const btName = (typeof selectedBoot === "string" && typeof BOOT_LIST !== "undefined") ? (BOOT_LIST.find(b => b.id === selectedBoot)?.name || "") : "";
      const stName = (typeof isKidsModeActive === "function" && isKidsModeActive()) ? "고양이동산" : ((typeof curStage === "function" && curStage()) ? curStage().name : "");
      const payload = {
        nick,
        char: chName,
        boot: btName,
        stage: stName,
        runMode: (typeof isRankedRun === "function" && isRankedRun()) ? "ranked" : (typeof isKidsModeActive === "function" && isKidsModeActive()) ? "kids" : (typeof isHardModeActive === "function" && isHardModeActive()) ? "hard" : "normal", // v342: live list [일반]/[랭크] badge · v402 [자녀] · v472 [하드]
        lv: typeof lv === "number" ? lv : 1,
        kills: typeof kills === "number" ? kills : 0,
        gold: typeof runGold === "number" ? runGold : 0,
        time: typeof elapsed === "number" ? Math.floor(elapsed) : 0,
        hp: typeof hp === "number" ? Number(hp.toFixed(1)) : 0,
        maxHp: typeof maxHp === "number" ? maxHp : 2,
        tc: typeof turnChance === "function" ? Math.round(turnChance() * 100) : 0,
        spd: typeof castInterval === "function" ? Math.round((0.50 / castInterval()) * 100) : 100,
        mv: typeof moveSpeed === "function" ? Math.round((moveSpeed() / 160) * 100) : 100,
        ev: typeof evadeChance === "function" ? Math.round(evadeChance() * 100) : 0,
        blk: typeof blockChance === "function" ? Math.round(blockChance() * 100) : 0,
        dr: typeof dmgReduce === "function" ? Math.round(dmgReduce() * 1000) / 10 : 0,
        ts: Date.now(),
      };
      fetch(`${FB_LIVE_BASE}/${LIVE_SID}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(() => {});
    } else if (!publishMinigameLive()) {
      clearLivePresence();
    }
    syncLivePlayers();
  }
  window.addEventListener("pagehide", clearLivePresence);
  setInterval(pushLiveHeartbeat, 8000);
  syncLivePlayers();

  // === v385: 대기실(타이틀) 인원 표시 — /lobby_online/{sid}.json (15초 하트비트 · 45초 유효 · 닉네임/목록 없이 숫자만) ===
  /* v385-lobby:start */
  const FB_LOBBY_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/lobby_online";
  const LOBBY_HB_MS = 15000;
  const LOBBY_TTL_MS = 45000;
  let lobbyActive = false;
  window._lobbyCount = 0;
  function isInLobbyNow() {
    try {
      if (typeof mode !== "undefined" && mode !== "title") return false;
      if (typeof _enterLoadingActive !== "undefined" && _enterLoadingActive) return false;
      const ts = document.getElementById("titleScreen");
      return !!(ts && ts.classList && ts.classList.contains("open"));
    } catch (e) { return false; }
  }
  function countLobbyOnline(data, nowMs) {
    const now = (typeof nowMs === "number") ? nowMs : Date.now();
    let n = 0;
    if (data && typeof data === "object") {
      for (const k of Object.keys(data)) {
        const v = data[k];
        if (v && typeof v === "object" && typeof v.ts === "number" && isFinite(v.ts) && (now - v.ts) < LOBBY_TTL_MS && (now - v.ts) > -LOBBY_TTL_MS) n++;
      }
    }
    return n;
  }
  function lobbyHeaderText(activeCount) {
    const ac = Math.max(0, Math.floor(Number(activeCount) || 0));
    const lc = Math.max(0, Math.floor(Number(window._lobbyCount) || 0));
    return T(`플레이중 ${ac}명 · 대기실 ${lc}명`, `Playing ${ac} · Lobby ${lc}`);
  }
  // v437: 플로팅 실시간 채팅 헤더 표시 — ● 게임중 X · 대기실 Y (실시간 카운터와 동적 동기화)
  function lobbyChatLiveText(activeCount) {
    const _acRaw = (typeof activeCount === "number") ? activeCount : ((window._lastLiveActive || []).length);
    const ac = Math.max(0, Math.floor(Number(_acRaw) || 0));
    const lc = Math.max(0, Math.floor(Number(window._lobbyCount) || 0));
    return `● ${T(`게임중 ${ac} · 대기실 ${lc}`, `Playing ${ac} · Lobby ${lc}`)}`;
  }
  function updateLobbyChatLive() {
    const txt = lobbyChatLiveText();
    const el = document.getElementById("lobbyChatLive");
    if (el) el.textContent = txt;
    const el2 = document.getElementById("pvpLobbyChatLive"); // v459: 대전 로비 내장 채팅도 같은 실시간 카운터 공유
    if (el2) el2.textContent = txt;
  }
  // === v453: ⚔️ 대전대기 Z — /pvp_queue 전체(모든 게임 · 모든 판돈 합산)에서 활성 대기 인원 집계 ===
  //   활성 기준: !entry.roomId && 0 <= (now - entry.ts) < 15000 (PVP_QUEUE_STALE_MS 와 동일)
  // === v455: 공유 캐시(_pvpQueueCache) — 상태바 · 모드 선택 배지 · 판돈 로비 대기자 · 대기방 목록이 모두 이 하나의 데이터를 읽는다 ===
  //   갱신 경로: syncLivePlayers(8s) · syncLobbyOnline(15s) · 대기열 입장/취소/매칭 · 모달 열기(+ 열려 있는 동안만 3s)
  //   같은 틱에 몰린 호출은 in-flight 합류 + 최소 간격 캐시로 묶어 중복 요청 폭주를 막는다.
  const FB_PVP_QUEUE_URL = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/pvp_queue.json";
  const PVP_QUEUE_CACHE_MIN_MS = 2500;
  const PVP_MODAL_REFRESH_MS = 3000;
  window._pvpWaitCount = 0;
  window._pvpQueueCache = { data: null, at: 0, waitCount: 0 };
  let _pvpQueueFetching = null;
  var _pvpModalRefreshTimer = 0;
  var _pvpQueueListSig = "";

  // 활성 대기자 목록 (모든 게임 · 모든 판돈) — [{ game, stake, stakeKey, id, nick, ts, key }] · 가장 오래 기다린 순
  function listPvpWaiters(data, nowMs) {
    const now = (typeof nowMs === "number") ? nowMs : Date.now();
    const STALE_MS = 15000;
    const out = [];
    const seen = new Set();
    if (data && typeof data === "object") {
      for (const g of Object.keys(data)) {
        const gm = data[g];
        if (!gm || typeof gm !== "object") continue;
        for (const st of Object.keys(gm)) {
          const sm = gm[st];
          if (!sm || typeof sm !== "object") continue;
          for (const k of Object.keys(sm)) {
            const e = sm[k];
            if (!e || typeof e !== "object") continue;
            if (e.roomId) continue;
            const ts = Number(e.ts);
            if (!isFinite(ts)) continue;
            const age = now - ts;
            if (age < 0 || age >= STALE_MS) continue;
            const id = String(e.id || (g + "/" + st + "/" + k));
            if (seen.has(id)) continue;
            seen.add(id);
            out.push({ game: String(g), stake: Math.max(0, Math.floor(Number(st) || 0)), stakeKey: String(st), id, nick: String(e.nick || "Guest"), ts, key: g + "/" + st + "/" + k });
          }
        }
      }
    }
    out.sort((a, b) => a.ts - b.ts);
    return out;
  }
  function countPvpWait(data, nowMs) {
    return listPvpWaiters(data, nowMs).length;
  }
  function pvpActiveWaiters(nowMs) {
    const c = window._pvpQueueCache;
    return listPvpWaiters(c && c.data, (typeof nowMs === "number") ? nowMs : Date.now());
  }
  function applyPvpQueueCache(data, nowMs) {
    const now = (typeof nowMs === "number") ? nowMs : Date.now();
    const waitCount = countPvpWait(data, now);
    window._pvpQueueCache = { data, at: now, waitCount };
    window._pvpWaitCount = waitCount;
    try { renderLivePlayersBox(); } catch (e) {}
    try { if (typeof renderPvpQueueUi === "function") renderPvpQueueUi(now); } catch (e) {}
  }
  async function refreshPvpQueue(force) {
    const c = window._pvpQueueCache;
    const now = Date.now();
    if (!force && c && c.at && (now - c.at) < PVP_QUEUE_CACHE_MIN_MS) {
      // 아직 신선한 캐시 → 재요청 없이 화면만 현재 시각으로 다시 그림 (15초 지난 항목 자동 제거)
      try { if (typeof renderPvpQueueUi === "function") renderPvpQueueUi(now); } catch (e) {}
      return c;
    }
    if (_pvpQueueFetching) {
      try { await _pvpQueueFetching; } catch (e) {}
      if (!force) return window._pvpQueueCache;
    }
    const p = (async () => {
      try {
        const res = await fetch(FB_PVP_QUEUE_URL, { cache: "no-store" });
        if (!res.ok) return; // 실패 시 기존 캐시 유지
        const data = await res.json();
        applyPvpQueueCache(data, Date.now());
      } catch (e) {} // 실패 시 기존 캐시 유지
    })();
    _pvpQueueFetching = p;
    try { await p; } catch (e) {} finally { if (_pvpQueueFetching === p) _pvpQueueFetching = null; }
    return window._pvpQueueCache;
  }
  async function syncPvpWaitCount() {
    return refreshPvpQueue(true);
  }
  function pvpWaitChipHtml() {
    const z = Math.max(0, Math.floor(Number(window._pvpWaitCount) || 0));
    const hot = z > 0;
    const label = T(`대전대기 ${z}명`, `PvP Wait ${z}`);
    return `<button type="button" id="pvpQueueStatBtn" class="${hot ? "hot" : ""}" data-pvp-queue-open="1" aria-label="${escHtml(T(`1:1 실시간 대전 대기 ${z}명 — 대기방 보기`, `PvP wait ${z} — view waiting rooms`))}">· ${escHtml(label)}</button>`;
  }
  function bindPvpQueueStatBtn() {
    const qsb = document.getElementById("pvpQueueStatBtn");
    if (!qsb) return;
    qsb.onclick = (e) => {
      if (e && e.preventDefault) e.preventDefault();
      if (e && e.stopPropagation) e.stopPropagation();
      try { openPvpQueueListModal(); } catch (err) {} // v455: 대기방 목록 모달 (#pvpQueueListModal)
    };
  }
  // 대기방 목록 · 판돈 로비 · 모드 선택이 열려 있는 동안에만 3초 갱신 (닫히면 즉시 정지 · 백그라운드 폴링 없음)
  function pvpLiveModalOpen() {
    const isOpen = (id) => { const el = document.getElementById(id); return !!(el && el.classList && el.classList.contains("open")); };
    return isOpen("pvpQueueListModal") || isOpen("pvpLobbyModal") || isOpen("modeSelectModal");
  }
  function startPvpModalRefresh() {
    if (_pvpModalRefreshTimer) return;
    _pvpModalRefreshTimer = setInterval(() => {
      if (!pvpLiveModalOpen()) { stopPvpModalRefreshIfIdle(); return; }
      if (typeof document !== "undefined" && document.hidden) return;
      refreshPvpQueue(false);
    }, PVP_MODAL_REFRESH_MS);
  }
  function stopPvpModalRefreshIfIdle() {
    if (pvpLiveModalOpen()) return;
    if (_pvpModalRefreshTimer) { clearInterval(_pvpModalRefreshTimer); _pvpModalRefreshTimer = 0; }
  }
  function leaveLobbyPresence() {
    if (!lobbyActive) return;
    lobbyActive = false;
    try { fetch(`${FB_LOBBY_BASE}/${LIVE_SID}.json`, { method: "DELETE", keepalive: true }).catch(() => {}); } catch (e) {}
  }
  function applyLobbyOnlineData(data, nowMs) {
    window._lobbyCount = countLobbyOnline(data, nowMs);
    return window._lobbyCount;
  }
  async function syncLobbyOnline() {
    try {
      const res = await fetch(`${FB_LOBBY_BASE}.json`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      applyLobbyOnlineData(data, Date.now());
      if (typeof renderLivePlayersBox === "function") renderLivePlayersBox();
      try { refreshPvpQueue(false); } catch (e) {} // v453: · 대전대기 Z 함께 갱신 (v455: 공유 캐시 경유)
      // v455: 🏷️ 거래소 정산대금 레드닷 — 기존 15초 로비 틱에 얹어 조용히 갱신 (닉네임 있을 때만 · 별도 폴링 루프 없음)
      try { if (typeof refreshMarketPayouts === "function" && typeof marketNick === "function" && marketNick()) refreshMarketPayouts(); } catch (e) {}
    } catch (e) {}
  }
  function lobbyHeartbeat() {
    if (isInLobbyNow() && !(typeof document !== "undefined" && document.hidden)) {
      lobbyActive = true;
      try {
        fetch(`${FB_LOBBY_BASE}/${LIVE_SID}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ts: Date.now() }),
        }).catch(() => {});
      } catch (e) {}
      syncLobbyOnline();
    } else {
      leaveLobbyPresence();
    }
  }
  setInterval(lobbyHeartbeat, LOBBY_HB_MS);
  window.addEventListener("pagehide", leaveLobbyPresence);
  window.addEventListener("beforeunload", leaveLobbyPresence);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) leaveLobbyPresence();
    else lobbyHeartbeat();
  });
  /* v385-lobby:end */
  function updateWeeklyRankTitle() {
    const nowK = new Date(Date.now() + 9 * 3600 * 1000);
    const day = nowK.getUTCDay(); // 0=Sun .. 6=Sat
    const sun = new Date(nowK.getTime() - day * 86400000);
    const sat = new Date(sun.getTime() + 6 * 86400000);
    const fmt = d => `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
    const _wbKey = rankDisplayBoard(window._rankBoard);
    // v534: 메인 = 일반 1-7 · 일반 8-14 · 랭크 / 서브 = 집사 · 낚시
    const boardLabel = _wbKey === "ranked" ? T("랭크", "Ranked") : _wbKey === "kids" ? T("집사 모드", "Butler") : _wbKey === "fishing" ? T("낚시", "Fishing") : _wbKey === "hard" ? T("하드", "Hard") : T("일반", "Normal"); // v535: 표시 이름 통일 — 일반 / 하드
    const txt = LANG === "en" ? `${boardLabel} Ranking TOP 100 (${fmt(sun)}~${fmt(sat)})` : `${boardLabel} 순위표 TOP 100 (${fmt(sun)}~${fmt(sat)})`;
    document.querySelectorAll('[data-weekly-title="1"]').forEach(el => { el.textContent = txt; });
    // v437: 랭킹 서브바 주간 날짜 범위 (예: 12/27~1/2 · 메인/서브 탭에서만 표시 · 미니게임 탭 등에서는 숨김)
    // v623: ⏳ 마감 카운트다운 — 즉시 1회 갱신 + 1초 타이머 등록(중복 등록 방지 가드)
    paintWeeklyRankRange();
    ensureWeeklyRankCountdownTimer();
  }
  // === v623: ⏳ 주간 랭킹 마감 실시간 카운트다운 (매주 일요일 00:00:00 KST 초기화 = 이번 주 일요일 키 + 7일) ===
  //   24시간 이상: `12/27~1/2 · 마감 D-3 13:32` (EN `Ends D-3 13:32`) · 24시간 미만: `12/27~1/2 · 마감 13:32:10` + .rank-week-urgent
  const RANK_WEEK_MS = 7 * 86400000;
  const RANK_URGENT_MS = 86400000; // 24시간 미만 → 초 단위 + 금색~주황 강조
  let _rankCountdownTimer = null;
  function weeklyRankRemainMs(nowMs) {
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(getWeekSundayKey(0, now));
    // 이번 주 일요일 00:00:00 KST(UTC 기준 -9h) + 7일 = 다음 일요일 00:00:00 KST = 마감(초기화) 시각
    let remainMs = m ? (Date.UTC(+m[1], +m[2] - 1, +m[3]) - 9 * 3600000 + RANK_WEEK_MS - now) : 0;
    if (!(remainMs > 0)) remainMs = 0; // 음수 방지
    if (remainMs > RANK_WEEK_MS - 1) remainMs = RANK_WEEK_MS - 1; // 일요일 00:00:00 정각(새 주 시작 순간)은 D-6 23:59 로 표시
    return remainMs;
  }
  function weeklyRankCountdown(nowMs, lang) {
    const now = (typeof nowMs === "number" && isFinite(nowMs)) ? nowMs : Date.now();
    const en = ((lang || LANG) === "en");
    const range = formatWeekRangeFromSunKey(getWeekSundayKey(0, now));
    const remainMs = weeklyRankRemainMs(now);
    const p2 = (n) => (n < 10 ? "0" + n : "" + n);
    if (remainMs < RANK_URGENT_MS) {
      const sec = Math.floor(remainMs / 1000);
      const hh = Math.floor(sec / 3600), mm = Math.floor(sec / 60) % 60, ss = sec % 60;
      return { text: `${range} · ${en ? "Ends" : "마감"} ${p2(hh)}:${p2(mm)}:${p2(ss)}`, urgent: true };
    }
    const days = Math.floor(remainMs / 86400000);
    const hh = Math.floor(remainMs / 3600000) % 24, mm = Math.floor(remainMs / 60000) % 60;
    return { text: `${range} · ${en ? "Ends" : "마감"} D-${days} ${p2(hh)}:${p2(mm)}`, urgent: false };
  }
  function paintWeeklyRankRange(nowMs) {
    const _wr = document.getElementById("rankWeekRange");
    if (!_wr) return null;
    const _mode = window._rankMode || "main";
    if (_mode === "main" || _mode === "sub") {
      const _cd = weeklyRankCountdown(nowMs, LANG);
      if (_wr.textContent !== _cd.text) _wr.textContent = _cd.text;
      if (_wr.classList.contains("rank-week-urgent") !== !!_cd.urgent) _wr.classList.toggle("rank-week-urgent", !!_cd.urgent);
      _wr.style.display = "";
      return _cd;
    }
    if (_wr.textContent !== "") _wr.textContent = "";
    if (_wr.classList.contains("rank-week-urgent")) _wr.classList.remove("rank-week-urgent");
    _wr.style.display = "none";
    return null;
  }
  function ensureWeeklyRankCountdownTimer() {
    if (_rankCountdownTimer != null) return _rankCountdownTimer; // 중복 등록 방지 가드
    _rankCountdownTimer = setInterval(() => {
      if (document.hidden) return; // 탭 숨김 중에는 DOM 갱신 스킵
      try { paintWeeklyRankRange(); } catch (e) {}
    }, 1000);
    return _rankCountdownTimer;
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    try { paintWeeklyRankRange(); } catch (e) {}
  });
  function updateRankBoardTabsUI() {
    const mode = window._rankMode || "main";
    const board = rankDisplayBoard(window._rankBoard);
    const isMain = mode === "main";              // v534: 메인 서브탭 — 일반 1-7 · 일반 8-14 · 랭크
    const isSub = mode === "sub";                // v534: 서브 서브탭 — 집사 · 낚시
    const isPlayBoard = isMain || isSub;
    document.querySelectorAll('[data-rank-board-tabs="1"]').forEach(el => { el.style.display = isMain ? "flex" : "none"; });
    document.querySelectorAll('[data-sub-rank-tabs="1"]').forEach(el => { el.style.display = isSub ? "flex" : "none"; });
    document.querySelectorAll('[data-weekly-reward-banner="1"]').forEach(el => { el.style.display = isPlayBoard ? "block" : "none"; });
    document.querySelectorAll('[data-rank-rule-hint="1"]').forEach(el => { el.style.display = isPlayBoard ? "block" : "none"; });
    document.querySelectorAll('[data-rank-board-tabs="1"] button[data-rb]').forEach(btn => {
      const rb = normRankBoard(btn.getAttribute("data-rb"));
      const active = rb === board;
      btn.style.borderColor = active ? (rb === "ranked" ? "#fde68a" : rb === "kids" ? "#f9a8d4" : rb === "hard" ? "#fca5a5" : rb === "fishing" ? "#7dd3fc" : "#38bdf8") : "rgba(148,163,184,0.35)";
      btn.style.background = active ? (rb === "ranked" ? "linear-gradient(180deg,#b45309,#78350f)" : rb === "kids" ? "linear-gradient(180deg,#be185d,#831843)" : rb === "hard" ? "linear-gradient(180deg,#b91c1c,#7f1d1d)" : rb === "fishing" ? "linear-gradient(180deg,#0369a1,#0c4a6e)" : "linear-gradient(180deg,#0369a1,#0c4a6e)") : "#172033";
      btn.style.color = active ? "#fff" : "#cbd5e1";
    });
    document.querySelectorAll('[data-sub-rank-tabs="1"] button[data-rsb]').forEach(btn => {
      const rsb = btn.getAttribute("data-rsb") || "";
      const active = rsb === board;
      btn.style.borderColor = active ? (rsb === "kids" ? "#f9a8d4" : "#7dd3fc") : "rgba(148,163,184,0.35)";
      btn.style.background = active ? (rsb === "kids" ? "linear-gradient(180deg,#be185d,#831843)" : "linear-gradient(180deg,#0369a1,#0c4a6e)") : "#172033";
      btn.style.color = active ? "#fff" : "#cbd5e1";
    });
    // v405: 자녀 모드 랭킹 탭에서는 "동률 마리 순" (일반·랭크는 기존 그대로) · v533: 낚시 탭 규칙 안내
    document.querySelectorAll('[data-rank-rule-hint="1"]').forEach(el => { el.textContent = (board === "kids") ? T("클리어·중간보스 최단 시간 우선 · 동률 마리 순", "Clear / fastest mid-boss time first · ties by fed") : (board === "fishing") ? T("클리어 우선 · 스테이지 높은 순 · 총 낚시 성공 많은 순", "Clear first · higher stage · most total catches") : T("클리어·중간보스 최단 시간 우선 · 동률 킬 순", "Clear / fastest mid-boss time first · ties by kills"); });
    updateWeeklyRankTitle();
  }
  updateRankBoardTabsUI();
  // =====================================================================
  // v641: 🏆 지난 주간 랭킹 — 1주 페이지네이션 (기본 = 가장 최근 마감 주 = 지난주 · 상단 ◀ 기간 ▶ 주차 이동 · 5개 모드 한눈에)
  //   · #pastWeekList 에는 선택된 "딱 1주"만 렌더링 (지지난주 이하 세로 누적 없음)
  //   · 모달이 열려 있는 동안만 데이터를 메모리에 캐시 → ◀ / ▶ 전환은 재요청 0으로 즉시
  // =====================================================================
  let _pastWeekState = null; // { norm, ranked, kids, hard, fishing, curKey, keys: [...최신순], idx }
  let _pastWeekReqSeq = 0;   // 늦게 도착한 이전 요청이 새로 연 모달을 덮어쓰지 않도록 하는 토큰
  const _pastWeekMedals = ["🥇", "🥈", "🥉"];
  function closePastWeekModal() {
    document.getElementById("pastWeekScreen")?.classList.remove("open");
    _pastWeekReqSeq++;
    _pastWeekState = null; // v641: 닫으면 캐시 폐기 — 다음에 열 때 최신 주차 데이터로 다시 불러옴
  }
  function paintPastWeekNav() {
    const navEl = document.getElementById("pastWeekNav");
    const prevBtn = document.getElementById("pastWeekPrevBtn");
    const nextBtn = document.getElementById("pastWeekNextBtn");
    const rangeEl = document.getElementById("pastWeekRange");
    const st = _pastWeekState;
    if (!navEl || !prevBtn || !nextBtn || !rangeEl) return;
    if (!st || !st.keys.length) { navEl.style.display = "none"; return; }
    navEl.style.display = "flex";
    const idx = st.idx, n = st.keys.length, wk = st.keys[idx];
    const prevOff = idx >= n - 1; // ◀ = 더 이전 주 (idx + 1)
    const nextOff = idx <= 0;     // ▶ = 더 최근 마감 주 (idx - 1)
    prevBtn.disabled = prevOff;
    nextBtn.disabled = nextOff;
    const onSty = (b) => { b.style.opacity = "1"; b.style.borderColor = "#f59e0b"; b.style.color = "#fde68a"; b.style.background = "rgba(120,53,15,0.55)"; b.style.cursor = "pointer"; };
    const offSty = (b) => { b.style.opacity = "0.28"; b.style.borderColor = "#475569"; b.style.color = "#94a3b8"; b.style.background = "rgba(30,41,59,0.55)"; b.style.cursor = "default"; };
    if (prevOff) offSty(prevBtn); else onSty(prevBtn);
    if (nextOff) offSty(nextBtn); else onSty(nextBtn);
    const badge = idx === 0
      ? `<span style="display:inline-flex;align-items:center;padding:0 5px;border-radius:999px;border:1px solid #f59e0b;background:rgba(120,53,15,0.55);color:#fde68a;font-size:8.5px;font-weight:900;line-height:1.55;letter-spacing:-0.01em;">${T("지난주", "Last week")}</span>`
      : "";
    rangeEl.innerHTML = `<span>📅 ${formatWeekRangeFromSunKey(wk)}</span>${badge}`;
  }
  function stepPastWeek(delta) {
    const st = _pastWeekState;
    if (!st || !st.keys.length) return;
    const ni = Math.max(0, Math.min(st.keys.length - 1, st.idx + delta));
    if (ni === st.idx) return;
    st.idx = ni;
    renderPastWeekCurrent(); // 캐시된 데이터로 즉시 전환 (재요청 0)
  }
  function pastWeekBoardBlock(src, label, color, unit = T("킬", " kills")) {
    const rows = (src && typeof src === "object") ? sortTop5(Object.values(src)).slice(0, 3) : [];
    const body = rows.length ? rows.map((r, i) => {
      const nm = escHtml(r.playerName || "익명");
      const tm = fmtTime(r.time || 0);
      const kl = Number(r.kills || 0).toLocaleString();
      const lvv = Number(r.lv || 1);
      return `<div class="pw-row" style="display:flex;align-items:center;justify-content:space-between;gap:5px;padding:2px 5px;border-radius:6px;background:rgba(15,23,42,0.82);border:1px solid rgba(148,163,184,0.2);font-size:9.5px;line-height:1.25;">
            <div style="display:flex;align-items:center;gap:4px;min-width:0;flex:1 1 auto;overflow:hidden;"><span>${_pastWeekMedals[i] || (i + 1)}</span><strong style="color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${nm}</strong>${stageBadgeHtml(r)}</div>
            <div style="color:#fde68a;font-weight:800;white-space:nowrap;flex:0 0 auto;">${tm} <span style="color:#94a3b8;font-weight:600;">· ${kl}${unit} · Lv.${lvv}</span></div>
          </div>`;
    }).join("") : `<div style="font-size:9.5px;color:#64748b;text-align:center;padding:2px;line-height:1.25;">${T("기록 없음", "No record")}</div>`;
    return `<div class="pw-board" style="padding:4px 6px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid ${color};display:flex;flex-direction:column;gap:2px;">
          <div style="font-size:9.5px;font-weight:900;color:${color};line-height:1.2;">${label}</div>
          ${body}
        </div>`;
  }
  // v641: 🎣 낚시 랭킹 TOP 3 (클리어 → 스테이지 → 총 낚시 성공) — 기존 sortFishingRanks · fishingStageBadgeInfo · fishingRankCatchesOf 그대로
  function pastWeekFishBlock(src) {
    const rows = (src && typeof src === "object") ? sortFishingRanks(Object.values(src)).slice(0, 3) : [];
    const body = rows.length ? rows.map((r, i) => {
      const nm = escHtml((r.playerName || "익명").trim() || "익명");
      const fb = fishingStageBadgeInfo(r);
      return `<div class="pw-row" style="display:flex;align-items:center;justify-content:space-between;gap:5px;padding:2px 5px;border-radius:6px;background:rgba(15,23,42,0.82);border:1px solid rgba(148,163,184,0.2);font-size:9.5px;line-height:1.25;">
            <div style="display:flex;align-items:center;gap:4px;min-width:0;flex:1 1 auto;overflow:hidden;"><span>${_pastWeekMedals[i] || (i + 1)}</span><strong style="color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${nm}</strong><span style="display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;padding:1px 6px;border-radius:999px;border:1px solid ${fb.fg};background:${fb.bg};color:${fb.fg};font-size:10px;font-weight:900;line-height:1.25;">${fb.text}</span></div>
            <div style="color:#7dd3fc;font-weight:800;white-space:nowrap;flex:0 0 auto;">🎣 ${fishingRankCatchesOf(r)}${T("회", "")}</div>
          </div>`;
    }).join("") : `<div style="font-size:9.5px;color:#64748b;text-align:center;padding:2px;line-height:1.25;">${T("기록 없음", "No record")}</div>`;
    return `<div class="pw-board" style="padding:4px 6px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid #7dd3fc;display:flex;flex-direction:column;gap:2px;">
          <div style="font-size:9.5px;font-weight:900;color:#7dd3fc;line-height:1.2;">${T("🎣 낚시", "🎣 Fishing")}</div>
          ${body}
        </div>`;
  }
  function renderPastWeekCurrent() {
    const st = _pastWeekState;
    const listEl = document.getElementById("pastWeekList");
    if (!st || !listEl || !st.keys.length) return;
    paintPastWeekNav();
    const wk = st.keys[st.idx];
    listEl.innerHTML = `<div class="pw-week" style="display:flex;flex-direction:column;gap:4px;">
          ${pastWeekBoardBlock(filterRankMapBoard(st.norm[wk], "normal"), T("⚔️ 일반", "⚔️ Normal"), "#38bdf8")}
          ${pastWeekBoardBlock(filterRankMapBoard(st.hard[wk], "hard"), T("🔥 하드", "🔥 Hard"), "#f87171")}
          ${pastWeekBoardBlock(st.ranked[wk], T("🏆 랭크", "🏆 Ranked"), "#fde68a")}
          ${pastWeekBoardBlock(st.kids[wk], T("🐾 집사", "🐾 Butler"), "#f472b6", T("마리", " fed"))}
          ${pastWeekFishBlock(st.fishing[wk])}
        </div>`;
  }
  async function openPastWeekModal() {
    const scr = document.getElementById("pastWeekScreen");
    const listEl = document.getElementById("pastWeekList");
    if (!scr || !listEl) return;
    scr.classList.add("open");
    const reqSeq = ++_pastWeekReqSeq;
    _pastWeekState = null; // v641: 열 때마다 새로 불러와 캐시 시작 (◀/▶ 전환은 캐시로 즉시 · 재요청 0)
    paintPastWeekNav();
    listEl.innerHTML = `<div style="text-align:center;color:#94a3b8;font-size:11.5px;padding:14px 0;">${T("불러오는 중...", "Loading...")}</div>`;
    try {
      const curKey = getWeekSundayKey(0);
      const [rn, rr, rk, rh, rf] = await Promise.all([
        fetch(`${FB_WEEKLY_BASE}.json`, { cache: "no-store" }),
        fetch(`${FB_WEEKLY_RANKED_BASE}.json`, { cache: "no-store" }),
        fetch(`${FB_WEEKLY_KIDS_BASE}.json`, { cache: "no-store" }),
        fetch(`${FB_WEEKLY_HARD_BASE}.json`, { cache: "no-store" }).catch(() => null), // v519: 지난 주 일반 통합에 8-14(하드) 머지
        fetch(`${FB_WEEKLY_FISHING_BASE}.json`, { cache: "no-store" }).catch(() => null), // v534: 🎣 서브 낚시 지난 주
      ]);
      if (reqSeq !== _pastWeekReqSeq) return; // 그 사이 닫혔거나 다시 열림 → 이 결과는 버림
      const dn = rn.ok ? await rn.json() : null;
      const dr = rr.ok ? await rr.json() : null;
      const dk = rk.ok ? await rk.json() : null;
      const dh = (rh && rh.ok) ? await rh.json() : null;
      const df = (rf && rf.ok) ? await rf.json() : null;
      if (reqSeq !== _pastWeekReqSeq) return;
      const norm = (dn && typeof dn === "object") ? dn : {};
      const ranked = (dr && typeof dr === "object") ? dr : {};
      const kids = (dk && typeof dk === "object") ? dk : {};
      const hard = (dh && typeof dh === "object") ? dh : {};
      const fishing = (df && typeof df === "object") ? df : {};
      const pastKeys = Array.from(new Set([...Object.keys(norm), ...Object.keys(ranked), ...Object.keys(kids), ...Object.keys(hard), ...Object.keys(fishing)]))
        .filter(k => k < curKey && ((norm[k] && typeof norm[k] === "object") || (ranked[k] && typeof ranked[k] === "object") || (kids[k] && typeof kids[k] === "object") || (hard[k] && typeof hard[k] === "object") || (fishing[k] && typeof fishing[k] === "object")))
        .sort().reverse();
      if (!pastKeys.length) {
        _pastWeekState = { norm, ranked, kids, hard, fishing, curKey, keys: [], idx: 0 };
        paintPastWeekNav();
        listEl.innerHTML = `<div style="text-align:center;color:#94a3b8;font-size:11.5px;padding:18px 8px;line-height:1.5;">${T("아직 지난 주간 랭킹 기록이 없어요.<br>매주 일요일 0시에 자동으로 1~3위가 보관돼요!", "No past weekly ranking yet.<br>Top 3 are archived every Sunday 00:00 KST!")}</div>`;
        return;
      }
      // v641: 기본 인덱스 0 = 가장 최근 마감 주(지난주) · 선택된 딱 1주만 렌더링
      _pastWeekState = { norm, ranked, kids, hard, fishing, curKey, keys: pastKeys, idx: 0 };
      renderPastWeekCurrent();
    } catch (e) {
      if (reqSeq !== _pastWeekReqSeq) return;
      _pastWeekState = null;
      paintPastWeekNav();
      listEl.innerHTML = `<div style="text-align:center;color:#fca5a5;font-size:11.5px;padding:16px 0;">${T("불러오기에 실패했어요. 잠시 후 다시 시도해 주세요.", "Failed to load. Please try again shortly.")}</div>`;
    }
  }
  document.querySelectorAll("[data-open-past-week=\"1\"]").forEach(btn => btn.addEventListener("click", openPastWeekModal));
  document.getElementById("pastWeekPrevBtn")?.addEventListener("click", () => stepPastWeek(1));
  document.getElementById("pastWeekNextBtn")?.addEventListener("click", () => stepPastWeek(-1));
  document.getElementById("closePastWeekBtn")?.addEventListener("click", closePastWeekModal);
  // v447: 🎁 주간 랭킹 보상 안내 모달 (랭킹 서브바 🎁 버튼)
  function openWeeklyRewardInfoModal() { const m = document.getElementById("weeklyRewardInfoModal"); if (m) m.classList.add("open"); }
  function closeWeeklyRewardInfoModal() { const m = document.getElementById("weeklyRewardInfoModal"); if (m) m.classList.remove("open"); }
  document.getElementById("weeklyRewardInfoBtn")?.addEventListener("click", openWeeklyRewardInfoModal);
  document.getElementById("closeWeeklyRewardInfoBtn")?.addEventListener("click", closeWeeklyRewardInfoModal);
  document.getElementById("weeklyRewardInfoCloseBtn")?.addEventListener("click", closeWeeklyRewardInfoModal);
  document.getElementById("weeklyRewardInfoModal")?.addEventListener("click", (e) => { if (e.target === e.currentTarget) closeWeeklyRewardInfoModal(); });

  // === Jigsaw Puzzle 38-Stage Launcher & Live Puzzle Ranks (v371: 고양이 집사 엽서 3종 → v473: 꿀밍 엽서 2종 추가로 26단계 → v520: 꿀밍 거지 성기사 엽서 추가로 27단계 → v527: 꿀밍 산타 성기사 엽서 추가로 28단계 → v528: 꿀밍 낚시꾼 엽서 추가로 29단계 → v545: 꿀밍 파자마 엽서 추가로 30단계 → v546: 도서관 괴도 엽서 추가로 31단계 → v550: 꿀밍 교복 엽서 추가로 32단계 → v574: 꿀밍 한복 엽서 추가로 33단계 → v615: 녹 기본 엽서 추가로 34단계 → v625: 녹 '청옥 한복' 엽서 추가로 35단계 → v630: 꿀밍 '네이비 수영복'·녹 '에메랄드 수영복' 엽서 추가로 37단계 → v642: 녹 '괴도 턱시도' 엽서 추가로 38단계) ===
  const JIGSAW_ENTRY_COST = 0; // v338: 엽서 직소 퍼즐 입장료 무료 (0G)
  const JIGSAW_STAGES = [
    { c: 4, r: 5, rw: 1 }, { c: 4, r: 5, rw: 1 }, { c: 4, r: 6, rw: 1 }, { c: 4, r: 6, rw: 1 }, { c: 5, r: 6, rw: 1 },
    { c: 5, r: 7, rw: 2 }, { c: 5, r: 7, rw: 2 }, { c: 5, r: 7, rw: 2 }, { c: 6, r: 7, rw: 2 }, { c: 6, r: 7, rw: 2 },
    { c: 6, r: 8, rw: 3 }, { c: 6, r: 8, rw: 3 }, { c: 7, r: 8, rw: 3 }, { c: 7, r: 8, rw: 3 },
    { c: 7, r: 9, rw: 4 }, { c: 7, r: 9, rw: 4 }, { c: 8, r: 9, rw: 4 }, { c: 8, r: 10, rw: 5 },
    { c: 8, r: 10, rw: 5 }, { c: 9, r: 10, rw: 6 }, { c: 9, r: 10, rw: 6 },
    { c: 9, r: 10, rw: 7 }, { c: 9, r: 10, rw: 7 }, { c: 10, r: 10, rw: 8 },
    { c: 10, r: 10, rw: 8 }, { c: 10, r: 10, rw: 8 }, // v473: 25·26단계 (꿀밍 엽서 기본·집사 추가 · 최종 10×10 · 보상 8장 쌍)
    { c: 10, r: 10, rw: 8 }, // v520: 27단계 (꿀밍 거지 성기사 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 99→107장)
    { c: 10, r: 10, rw: 8 }, // v527: 28단계 (꿀밍 산타 성기사 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 107→115장)
    { c: 10, r: 10, rw: 8 }, // v528: 29단계 (꿀밍 낚시꾼 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 115→123장)
    { c: 10, r: 10, rw: 8 }, // v545: 30단계 (꿀밍 파자마 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 123→131장)
    { c: 10, r: 10, rw: 8 }, // v546: 31단계 (도서관 괴도 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 131→139장)
    { c: 10, r: 10, rw: 8 }, // v550: 32단계 (꿀밍 교복 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 139→147장)
    { c: 10, r: 10, rw: 8 }, // v574: 33단계 (꿀밍 한복 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 147→155장)
    { c: 10, r: 10, rw: 8 }, // v615: 34단계 (녹 기본 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 155→163장)
    { c: 10, r: 10, rw: 8 }, // v625: 35단계 (녹 '청옥 한복' 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 163→171장)
    { c: 10, r: 10, rw: 8 }, // v630: 36단계 (꿀밍 '네이비 수영복' 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 171→179장)
    { c: 10, r: 10, rw: 8 }, // v630: 37단계 (녹 '에메랄드 수영복' 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 179→187장)
    { c: 10, r: 10, rw: 8 }, // v642: 38단계 (녹 '괴도 턱시도' 엽서 · 10×10 100조각 · 보상 8장 · 총 보상 187→195장)
  ];
  const JIGSAW_POSTCARDS = [
    "lib_default.jpg","lib_swim.jpg","lib_school.jpg","lib_pajama.jpg","lib_santa.jpg","lib_beggar.jpg",
    "kwon_default.jpg","kwon_swim.jpg","kwon_school.jpg","kwon_pajama.jpg","kwon_santa.jpg","kwon_beggar.jpg",
    "ae_default.jpg","ae_swim.jpg","ae_school.jpg","ae_pajama.jpg","ae_santa.jpg","ae_beggar.jpg",
    "lib_hanbok.jpg","kwon_hanbok.jpg","ae_hanbok.jpg",
    "lib_catbutler.jpg","kwon_catbutler.jpg","ae_catbutler.jpg",
    "paladin_default.jpg","paladin_catbutler.jpg", // v473: 꿀밍 엽서 2장 추가 → 26단계 (쿼카는 아래 SKIN_EXTRA_POSTCARDS 전용 · 퍼즐 제외)
    "paladin_beggar.jpg", // v520: 꿀밍 '거지 성기사' 엽서 추가 → 27단계
    "paladin_santa.jpg", // v527: 꿀밍 '산타 성기사' 엽서 추가 → 28단계
    "paladin_fishing.jpg", // v528: 꿀밍 '낚시꾼' 엽서 추가 → 29단계
    "paladin_pajama.jpg", // v545: 꿀밍 '파자마' 엽서 추가 → 30단계
    "lib_phantom.jpg", // v546: 도서관 '괴도 턱시도' 엽서 추가 → 31단계
    "paladin_school.jpg", // v550: 꿀밍 '교복' 엽서 추가 → 32단계
    "paladin_hanbok.jpg", // v574: 꿀밍 '한복' 엽서 추가 → 33단계
    "nok_default.jpg", // v615: 🪶 녹 '기본' 스킨 엽서 추가 → 34단계
    "nok_hanbok.jpg", // v625: 👘 녹 '청옥 한복' 스킨 엽서 추가 → 35단계
    "paladin_swim.jpg", // v630: 🏖️ 꿀밍 '네이비 수영복' 스킨 엽서 추가 → 36단계
    "nok_swim.jpg", // v630: 🏖️ 녹 '에메랄드 수영복' 스킨 엽서 추가 → 37단계
    "nok_phantom.jpg", // v642: 🎩 녹 '괴도 턱시도' 스킨 엽서 추가 → 38단계
  ];
  // v468: 🦫 막구 쿼카 인형탈 엽서 3종 — 스킨 상점 '🖼️ 엽서 보기' 전용 (사용자 지시: 엽서 직소 퍼즐에는 넣지 않음)
  // v473: 🛡️ 꿀밍 쿼카 화남 ver. 엽서도 동일 규칙으로 직소 퍼즐 제외 (paladin_quokka.jpg)
  const SKIN_EXTRA_POSTCARDS = ["lib_quokka.jpg","kwon_quokka.jpg","ae_quokka.jpg","paladin_quokka.jpg"];
  const JIGSAW_TOTAL_STAGES = JIGSAW_POSTCARDS.length;
  const JIGSAW_TOTAL_REWARD = JIGSAW_STAGES.reduce((s, x) => s + (Number(x.rw) || 0), 0);
  // v520: 기존 유저의 짧은 jigsawOrder(예: 26장 시절)를 재셔플하지 않고 — 기존 순서는 그대로 두고
  //       빠진 엽서(신규 paladin_beggar.jpg)만 맨 뒤에 덧붙인다. 이미 클리어한 1~26단계의 엽서·보상·jigsawCleared 보존.
  // v527: paladin_santa.jpg 도 같은 규칙으로 맨 뒤(index 27)에 append — 기존 27장 순서·1~27단계 클리어 유지.
  // v528: paladin_fishing.jpg 도 같은 규칙으로 맨 뒤(index 28)에 append — 기존 28장 순서·1~28단계 클리어 유지.
  // v545: paladin_pajama.jpg 도 같은 규칙으로 맨 뒤(index 29)에 append — 기존 29장 순서·1~29단계 클리어 유지.
  // v546: lib_phantom.jpg 도 같은 규칙으로 맨 뒤(index 30)에 append — 기존 30장 순서·1~30단계 클리어 유지.
  // v550: paladin_school.jpg 도 같은 규칙으로 맨 뒤(index 31)에 append — 기존 31장 순서·1~31단계 클리어 유지.
  // v574: paladin_hanbok.jpg 도 같은 규칙으로 맨 뒤(index 32)에 append — 기존 32장 순서·1~32단계 클리어 유지.
  // v615: nok_default.jpg 도 같은 규칙으로 맨 뒤(index 33)에 append — 기존 33장 순서·1~33단계 클리어 유지.
  // v625: nok_hanbok.jpg 도 같은 규칙으로 맨 뒤(index 34)에 append — 기존 34장 순서·1~34단계 클리어 유지.
  // v630: paladin_swim.jpg · nok_swim.jpg 도 같은 규칙으로 맨 뒤(index 35·36)에 append — 기존 35장 순서·1~35단계 클리어 유지.
  // v642: nok_phantom.jpg 도 같은 규칙으로 맨 뒤(index 37)에 append — 기존 37장 순서·1~37단계 클리어 유지.
  function normalizeJigsawOrder(arr) {
    if (!Array.isArray(arr)) return null;
    const out = [];
    const seen = new Set();
    for (const f of arr) {
      if (typeof f === "string" && JIGSAW_POSTCARDS.indexOf(f) >= 0 && !seen.has(f)) { out.push(f); seen.add(f); }
    }
    for (const f of JIGSAW_POSTCARDS) { if (!seen.has(f)) { out.push(f); seen.add(f); } }
    return out;
  }
  function getJigsawState() {
    if (!Array.isArray(meta.jigsawOrder)) {
      const a = JIGSAW_POSTCARDS.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      meta.jigsawOrder = a;
      saveMetaLocal();
    } else {
      const norm = normalizeJigsawOrder(meta.jigsawOrder);
      if (norm && (norm.length !== meta.jigsawOrder.length || norm.some((f, i) => f !== meta.jigsawOrder[i]))) {
        meta.jigsawOrder = norm;
        saveMetaLocal();
      }
    }
    if (!Array.isArray(meta.jigsawCleared)) meta.jigsawCleared = [];
    const nextStage = (() => {
      for (let st = 1; st <= JIGSAW_TOTAL_STAGES; st++) if (!meta.jigsawCleared.includes(st)) return st;
      return 0;
    })();
    return { cleared: meta.jigsawCleared.length, nextStage };
  }
  function refreshJigsawBtn() {
    getJigsawState();
    const txt = document.getElementById("openJigsawBtnTxt");
    if (txt) txt.textContent = T("퍼즐", "Puzzle"); // v437: 모드 선택 모달 주얼 버튼 라벨 (진행도는 퍼즐 모달에서 표시)
  }
  async function syncPuzzleRanks() {
    try {
      const res = await fetch("https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/puzzle_ranks.json", { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      window._puzzleRanks = (d && typeof d === "object") ? Object.values(d) : [];
      if (window._rankMode === "rp") renderRankList("rankList", loadRanks());
    } catch (e) {}
  }
  document.getElementById("openJigsawBtn")?.addEventListener("click", () => {
    const { cleared, nextStage } = getJigsawState();
    const body = document.getElementById("jigsawInfoBody");
    const enterBtn = document.getElementById("enterJigsawBtn");
    if (nextStage === 0) {
      body.innerHTML = `<div style="text-align:center;color:#fde047;font-weight:900;font-size:14px;">🏆 전 ${JIGSAW_TOTAL_STAGES}단계 올클리어 완료!</div><div style="text-align:center;color:#94a3b8;font-size:11.5px;margin-top:4px;">모든 엽서 퍼즐을 완성했어요! (총 보상 스킨권 ${JIGSAW_TOTAL_REWARD}장)</div>`;
      enterBtn.disabled = true; enterBtn.style.opacity = "0.45"; enterBtn.textContent = "올클리어";
    } else {
      const cfg = JIGSAW_STAGES[nextStage - 1];
      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;"><span>다음 단계</span><strong style="color:#fde047;">${nextStage}단계 / ${JIGSAW_TOTAL_STAGES}단계 (${cleared}/${JIGSAW_TOTAL_STAGES} 완료)</strong></div>
        <div style="display:flex;justify-content:space-between;"><span>퍼즐 난이도</span><strong>${cfg.c}×${cfg.r} (${cfg.c * cfg.r}조각)</strong></div>
        <div style="display:flex;justify-content:space-between;"><span>입장료</span><strong style="color:#4ade80;">무료 (0G)</strong></div>
        <div style="display:flex;justify-content:space-between;"><span>클리어 보상</span><strong style="color:#f472b6;">🎟️ 스킨권 +${cfg.rw}장</strong></div>`;
      enterBtn.disabled = false;
      enterBtn.style.opacity = "1";
      enterBtn.textContent = "무료 입장";
    }
    document.getElementById("jigsawInfoScreen")?.classList.add("open");
  });
  ["closeJigsawInfoBtn", "cancelJigsawBtn"].forEach(id => {
    document.getElementById(id)?.addEventListener("click", () => {
      document.getElementById("jigsawInfoScreen")?.classList.remove("open");
    });
  });
  document.getElementById("enterJigsawBtn")?.addEventListener("click", async () => {
    const { nextStage } = getJigsawState();
    if (!nextStage) return;
    location.href = `./jigsaw.html?v=642&stage=${nextStage}`;
  });
  setTimeout(() => { refreshJigsawBtn(); syncPuzzleRanks(); }, 150);

  const kstDateKey = () => {
    const d = new Date(Date.now() + 9 * 3600 * 1000);
    return d.toISOString().slice(0, 10);
  };
  // v334: Daily share reward — +5 skin tickets, up to 3 times per day (KST)
  // v447: 공유 보상에 3개 주사위 1개도 함께 지급 (스킨권 5장 + 3주사위 1개 · 하루 3회 제한 유지)
  const SHARE_REWARD_MAX = 3;
  const SHARE_REWARD_TICKETS = 5;
  const SHARE_REWARD_DICE = 1;
  let shareBtnLabelTimer = null;
  function getShareRewardState() {
    const today = kstDateKey();
    const sameDay = !!(meta && meta.shareRewardDate === today);
    const count = sameDay ? Math.max(0, Math.min(SHARE_REWARD_MAX, Math.floor(Number(meta.shareRewardCount) || 0))) : 0;
    return { today, count, rem: Math.max(0, SHARE_REWARD_MAX - count) };
  }
  function getShareRecordBtnLabel() {
    const st = getShareRewardState();
    return st.rem > 0
      ? T(`🎁 공유: 스킨권 ${SHARE_REWARD_TICKETS}장+3주사위 ${SHARE_REWARD_DICE}개 (오늘 ${st.rem}/${SHARE_REWARD_MAX})`, `🎁 Share: ${SHARE_REWARD_TICKETS} Skin Tickets + ${SHARE_REWARD_DICE} 3-dice (${st.rem}/${SHARE_REWARD_MAX} left today)`)
      : T(`📤 내 기록 공유하기 (오늘 ${SHARE_REWARD_MAX}/${SHARE_REWARD_MAX} 완료)`, `📤 Share my record (${SHARE_REWARD_MAX}/${SHARE_REWARD_MAX} done today)`);
  }
  function updateShareRecordBtnLabel() {
    if (shareBtnLabelTimer) { clearTimeout(shareBtnLabelTimer); shareBtnLabelTimer = null; }
    const b = document.getElementById("shareRecordBtn");
    if (b) b.textContent = getShareRecordBtnLabel();
  }
  function showShareBtnTempLabel(msg, ms = 1800) {
    const b = document.getElementById("shareRecordBtn");
    if (b) b.textContent = msg;
    if (shareBtnLabelTimer) clearTimeout(shareBtnLabelTimer);
    shareBtnLabelTimer = setTimeout(() => { shareBtnLabelTimer = null; updateShareRecordBtnLabel(); }, ms);
  }
  function grantShareReward(btn) {
    const st = getShareRewardState();
    if (st.rem <= 0) { updateShareRecordBtnLabel(); return false; }
    const nextCount = st.count + 1;
    // v448: 공유 보상은 직접 지급하지 않고 '📬 우편함'으로 발송 (수동 받기 · 하루 3회 상한 유지)
    meta.shareRewardDate = st.today;
    meta.shareRewardCount = nextCount;
    saveMetaLocal();
    if (typeof pushMetaToCloud === "function") pushMetaToCloud();
    try {
      mailboxEnqueue({
        title: "공유 보상",
        msg: `오늘의 공유 보상 (${nextCount}/${SHARE_REWARD_MAX})`,
        gold: 0,
        skinTickets: SHARE_REWARD_TICKETS,
        diceTickets: { "3": SHARE_REWARD_DICE },
        ts: Date.now(),
      });
    } catch (e) {}
    try { updateMailboxBadge(); } catch (e) {}
    try { updateDiceFreeBadge(); } catch (e) {}
    try { updateDiceSelectUI(); } catch (e) {}
    const msg = T(`📬 공유 보상(스킨권 ${SHARE_REWARD_TICKETS}장 + 3주사위 ${SHARE_REWARD_DICE}개)이 우편함에 도착했어요!`, `📬 Share reward (${SHARE_REWARD_TICKETS} Skin Tickets + ${SHARE_REWARD_DICE} 3-dice) is in your mailbox!`);
    const btnMsg = T(`📬 우편함 도착 (${nextCount}/${SHARE_REWARD_MAX})`, `📬 In mailbox (${nextCount}/${SHARE_REWARD_MAX})`);
    showShareBtnTempLabel(btnMsg, 1800);
    if (typeof showToast === "function") showToast(msg);
    try { triggerJuice("success", btn || document.getElementById("shareRecordBtn")); } catch (e) {}
    return true;
  }
  function updateRunModeBadge() {
    const ranked = isRankedRun();
    const kids = isKidsModeActive();
    const hard = isHardModeActive();
    const hb = document.getElementById("runModeBadge");
    if (hb) {
      hb.textContent = ranked ? T("랭크", "RANKED") : kids ? T("집사 모드", "BUTLER") : hard ? T("하드", "HARD") : T("일반", "NORMAL"); // v535: 표시 이름 통일 — 일반 / 하드
      // v342: in-game mode badge — larger, high-contrast pill (랭크: amber/gold · 일반: sky blue · v402 자녀 모드: pink · v472 하드: crimson)
      hb.style.borderColor = ranked ? "#fde68a" : kids ? "#fbcfe8" : hard ? "#fca5a5" : "#7dd3fc";
      hb.style.background = ranked ? "linear-gradient(180deg,#b45309,#78350f)" : kids ? "linear-gradient(180deg,#db2777,#9d174d)" : hard ? "linear-gradient(180deg,#b91c1c,#7f1d1d)" : "linear-gradient(180deg,#0369a1,#0c4a6e)";
      hb.style.color = ranked ? "#fef3c7" : kids ? "#fff1f7" : hard ? "#fee2e2" : "#e0f2fe";
      hb.style.boxShadow = ranked ? "0 0 11px rgba(251,191,36,0.7),0 1px 3px rgba(0,0,0,0.6)" : kids ? "0 0 11px rgba(244,114,182,0.7),0 1px 3px rgba(0,0,0,0.6)" : hard ? "0 0 11px rgba(239,68,68,0.7),0 1px 3px rgba(0,0,0,0.6)" : "0 0 9px rgba(56,189,248,0.55),0 1px 3px rgba(0,0,0,0.6)";
      hb.style.fontSize = "12.5px";
      hb.style.padding = "3px 9px";
    }
    const rb = document.getElementById("resModeBadge");
    if (rb) {
      rb.textContent = ranked ? T("🏆 랭크 게임", "🏆 Ranked Mode") : kids ? T("🐾 집사 모드", "🐾 Butler Mode") : hard ? T("🔥 하드", "🔥 Hard") : T("⚔️ 일반", "⚔️ Normal"); // v535: 표시 이름 통일 — 일반 / 하드
      rb.style.borderColor = ranked ? "#fde68a" : kids ? "#fbcfe8" : hard ? "#fca5a5" : "#38bdf8";
      rb.style.background = ranked ? "rgba(120,53,15,0.45)" : kids ? "rgba(157,23,77,0.45)" : hard ? "rgba(127,29,29,0.55)" : "rgba(14,116,144,0.35)";
      rb.style.color = ranked ? "#fef3c7" : kids ? "#fce7f3" : hard ? "#fecaca" : "#bae6fd";
    }
  }
  async function syncPlayCount() {
    try {
      const res = await fetch(FB_PLAYS_BASE + ".json", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      let total = 0, today = 0;
      const tk = kstDateKey();
      if (data && typeof data === "object") {
        for (const [k, v] of Object.entries(data)) {
          if (v && typeof v === "object") {
            const c = Object.keys(v).length;
            total += c;
            if (k === tk) today = c;
          }
        }
      }
      total += 37; // seed prior 37 uncounted runs (43 ranks - 6 tracked plays)
      const el = document.getElementById("playCountTxt");
      if (el) el.textContent = `TODAY ${today.toLocaleString()} · TOTAL ${total.toLocaleString()}`;
    } catch (e) {}
  }
  function bumpPlayCount(mode) {
    const tk = kstDateKey();
    fetch(`${FB_PLAYS_BASE}/${tk}.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mode ? { t: 1, m: mode } : { t: 1 }), // v460: 미니게임은 m 기록 (기존 { t: 1 } 과 100% 호환 · syncPlayCount 는 키 개수만 셈)
    })
      .then(() => syncPlayCount())
      .catch(() => {});
  }
  syncPlayCount();
  fetchSideRanks("rp");
  // === v519: 🔥 일반 1-7 · 일반 8-14 개편 — 통합 랭킹 · 스테이지 배지 헬퍼 ===
  //   내부 키는 호환을 위해 그대로: runMode="hard" · HARD_STAGES · HARD_BOSS_SCHEDULE · normalCleared/hardCleared · RANK_KEY_HARD · FB weekly_ranks_hard
  //   화면에는 "일반 8-14"(스테이지 8~14)로 표기하고, 일반 랭킹 탭 하나에 1-7 · 8-14 기록을 통합 표시한다.
  const STAGE_BADGE_STYLES = {
    1:  { bg: "#1e293b", fg: "#64748b" },
    2:  { bg: "#172554", fg: "#60a5fa" },
    3:  { bg: "#172554", fg: "#38bdf8" },
    4:  { bg: "#14532d", fg: "#4ade80" },
    5:  { bg: "#083344", fg: "#22d3ee" },
    6:  { bg: "#3b0764", fg: "#c084fc" },
    7:  { bg: "#451a03", fg: "#f59e0b" },
  };
  const HARD_STAGE_BADGE_STYLES = {
    8:  { bg: "#450a0a", fg: "#f87171", glow: "" },
    9:  { bg: "#431407", fg: "#fb923c", glow: "" },
    10: { bg: "#4c0519", fg: "#fb7185", glow: "" },
    11: { bg: "#500724", fg: "#f43f5e", glow: "" },
    12: { bg: "#581c87", fg: "#e879f9", glow: "" },
    13: { bg: "#7f1d1d", fg: "#f59e0b", glow: "" },
    14: { bg: "#450a0a", fg: "#facc15", glow: "0 0 6px rgba(248,113,113,0.65)" },
  };
  function rankDisplayBoard(b) { return normRankBoard(b); } // v534: 메인 서브탭 분리 표시 — 일반 1-7(normal) · 일반 8-14(hard) · 랭크(ranked) · 집사(kids) · 낚시(fishing)
  function rankIsHardEntry(r) {
    if (!r || typeof r !== "object") return false;
    if (r.isHardRun === true || r.isHard === true || r.runMode === "hard") return true;
    const sn = Math.floor(Number(r.stageNum));
    return Number.isFinite(sn) && sn >= 8;
  }
  function rankEstStageIdx(r) { // 0..6 — 기존 기록 호환: bossKills(있으면) 또는 시간(180초당 1단계)으로 안전 추정
    const bk = Number(r && r.bossKills);
    if (r && r.bossKills !== null && r.bossKills !== undefined && Number.isFinite(bk) && bk >= 0) return Math.min(6, Math.floor(bk));
    const t = Number(r && r.time);
    if (Number.isFinite(t) && t >= 0) return Math.min(6, Math.floor(t / 180));
    return 0;
  }
  function rankStageNum(r) { // 1..14 — stageNum 있으면 그대로, 없으면 clear · bossKills · time 으로 추정 (클리어=7/14)
    const hard = rankIsHardEntry(r);
    const sn = Math.floor(Number(r && r.stageNum));
    const clear = !!(r && (r.clear === 1 || r.clear === true || r.clear === "1" || r.cleared === true || r.cleared === 1));
    if (hard) {
      if (Number.isFinite(sn) && sn >= 8 && sn <= 14) return sn;
      return clear ? 14 : 8 + rankEstStageIdx(r);
    }
    if (Number.isFinite(sn) && sn >= 1 && sn <= 7) return sn;
    return clear ? 7 : 1 + rankEstStageIdx(r);
  }
  function normalizeRankEntry(r, hardHint) {
    if (!r || typeof r !== "object") return r;
    const e = Object.assign({}, r);
    const hard = hardHint === true || rankIsHardEntry(e);
    e.isHardRun = hard;
    e.stageNum = rankStageNum(hard ? Object.assign({}, e, { isHardRun: true }) : e);
    if (hard) e.stageOffset = 7;
    return e;
  }
  function mergeNormalRanks(listA, listB) { // v535: 일반·하드 완전 분리로 미사용 (기존 호환용으로만 보존) — 일반 1-7 + 하드(8-14) 통합 정렬
    const out = [];
    (Array.isArray(listA) ? listA : []).forEach(r => { if (r && typeof r === "object") out.push(normalizeRankEntry(r, false)); });
    (Array.isArray(listB) ? listB : []).forEach(r => { if (r && typeof r === "object") out.push(normalizeRankEntry(r, true)); });
    return sortTop5(out);
  }
  function mergeRankMapsForDisplay(normalMap, hardMap) { // v535: 일반·하드 완전 분리로 미사용 (기존 호환용으로만 보존) — Firebase 주차 맵 → 통합 맵
    const out = {};
    let k = 0;
    if (normalMap && typeof normalMap === "object") for (const v of Object.values(normalMap)) { if (v && typeof v === "object") out["n" + (k++)] = normalizeRankEntry(v, false); }
    if (hardMap && typeof hardMap === "object") for (const v of Object.values(hardMap)) { if (v && typeof v === "object") out["h" + (k++)] = normalizeRankEntry(v, true); }
    return out;
  }
  // v535: 📊 주간 랭킹 주차 맵을 보드별로 읽을 때 필터링 — 일반 = hard 아닌 기록만 · 하드 = hard(8-14) 기록만 (기존 데이터 삭제·수정 없음)
  function filterRankMapBoard(map, boardId) {
    const out = {};
    if (!map || typeof map !== "object") return out;
    const wantHard = boardId === "hard";
    let k = 0;
    for (const v of Object.values(map)) {
      if (!v || typeof v !== "object") continue;
      if (rankIsHardEntry(v) !== wantHard) continue;
      out[(wantHard ? "h" : "n") + (k++)] = normalizeRankEntry(v, wantHard);
    }
    return out;
  }
  function stageBadgeInfo(r) {
    // v519: 전 모드 스테이지 배지 — "클리어" 글자 절대 미포함: S1~S7 · ★ S7 · 🔥 S8~🔥 S14 · 👑 S14
    const hard = rankIsHardEntry(r);
    const clear = !!(r && (r.clear === 1 || r.clear === true || r.clear === "1" || r.cleared === true || r.cleared === 1));
    const sn = rankStageNum(r);
    if (hard) {
      if (sn >= 14 && clear) return { text: "👑 S14", bg: "#2a080c", fg: "#fde047", glow: "0 0 7px rgba(253,224,71,0.65)", hard: true, stageNum: 14 };
      const st = HARD_STAGE_BADGE_STYLES[sn] || HARD_STAGE_BADGE_STYLES[14];
      return { text: `🔥 S${sn}`, bg: st.bg, fg: st.fg, glow: st.glow || "", hard: true, stageNum: sn };
    }
    if (sn >= 7 && clear) return { text: "★ S7", bg: "#422006", fg: "#facc15", glow: "0 0 6px rgba(250,204,21,0.55)", hard: false, stageNum: 7 };
    const st = STAGE_BADGE_STYLES[sn] || STAGE_BADGE_STYLES[1];
    return { text: `S${sn}`, bg: st.bg, fg: st.fg, glow: "", hard: false, stageNum: sn };
  }
  function stageBadgeHtml(r) {
    const b = stageBadgeInfo(r);
    const glowCss = b.glow ? `box-shadow:${b.glow};` : "";
    return `<span class="stage-badge" data-stage="${b.stageNum}" style="display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;padding:1px 6px;border-radius:999px;border:1px solid ${b.fg};background:${b.bg};color:${b.fg};font-size:10px;font-weight:900;line-height:1.25;letter-spacing:-0.02em;white-space:nowrap;vertical-align:middle;margin-left:4px;${glowCss}">${b.text}</span>`;
  }
  // === v359: 통합 플레이 랭킹 비교자 — 클리어(clear=1)는 항상 미클리어보다 상위 · 둘 다 클리어면 최단 시간 우선 ===
  // === v361: 미클리어는 중간보스 처치 수 우선 → 같으면 그 중간보스를 더 빨리 잡은 사람 우선 → 동률 킬 수 순 ===
  // === v519: 일반 통합 랭킹 우선순위 — ① 14 클리어(빠른 시간) ② 14→8 미클리어(스테이지↑ → 보스↑ → 마지막보스 빠른 시간 → 킬↑) ③ 7 클리어(빠른 시간) ④ 7→1 미클리어(기존 일반 기준) ===
  // (랭킹 목록·중복 제거·RP 티어·TOP 3·지난 주 순위 등 모든 플레이 랭킹 정렬이 이 하나의 기준을 쓴다)
  function comparePlayRanks(a, b) {
    const A = a || {}, B = b || {};
    const ah = rankIsHardEntry(A), bh = rankIsHardEntry(B);
    const ac = A.clear ? 1 : 0, bc = B.clear ? 1 : 0;
    const ag = ah ? (ac ? 0 : 1) : (ac ? 2 : 3);
    const bg = bh ? (bc ? 0 : 1) : (bc ? 2 : 3);
    if (ag !== bg) return ag - bg;
    if (ag === 0 || ag === 2) { // 클리어(14 또는 7) = 빠른 클리어 시간 순 → 킬 순
      return ((Number(A.time) || 999999) - (Number(B.time) || 999999)) || ((Number(B.kills) || 0) - (Number(A.kills) || 0));
    }
    if (ag === 1) { // 14 → 8 미클리어 = 도달 스테이지 높은 순 → 보스 처치 수 → 마지막 보스 처치 시각 → 킬 수
      const as = rankStageNum(A), bs = rankStageNum(B);
      if (as !== bs) return bs - as;
      const ab = Number(A.bossKills) || 0, bb = Number(B.bossKills) || 0;
      if (ab !== bb) return bb - ab;
      if (ab > 0) {
        const c = (Number(A.lastBossTime) || 999999) - (Number(B.lastBossTime) || 999999);
        if (c !== 0) return c;
      }
      return ((Number(B.kills) || 0) - (Number(A.kills) || 0)) || ((Number(B.time) || 0) - (Number(A.time) || 0));
    }
    // ag === 3: 7 → 1 미클리어 — 기존 일반 랭킹 정렬 기준 그대로
    const ab = Number(A.bossKills) || 0, bb = Number(B.bossKills) || 0;
    if (ab !== bb) return bb - ab;
    if (ab > 0) {
      const c = (Number(A.lastBossTime) || 999999) - (Number(B.lastBossTime) || 999999);
      if (c !== 0) return c;
    }
    return ((Number(B.kills) || 0) - (Number(A.kills) || 0)) || ((Number(B.time) || 0) - (Number(A.time) || 0));
  }
  function sortTop5(arr) {
    const sorted = arr
      .filter(r => r && typeof r.time === "number" && typeof r.kills === "number")
      .sort(comparePlayRanks);
    const seen = new Set();
    const out = [];
    for (const r of sorted) {
      const pn = (r.playerName ? String(r.playerName).trim() : "");
      if (pn && pn !== "익명") {
        if (seen.has(pn)) continue;
        seen.add(pn);
      }
      out.push(r);
      if (out.length >= 100) break;
    }
    return out;
  }
  function readRankKey(key) {
    try { const a = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  // === v533: 🎣 낚시 주간 랭킹 (/weekly_ranks_fishing) — ① 클리어(시조의 물고기 처치) ② 스테이지 높은 순 ③ 총 낚시 성공 많은 순 ===
  function fishingRankClearOf(r) { return !!(r && (r.clear === true || r.clear === 1 || r.clear === "1" || r.cleared === true || r.cleared === 1)); }
  function fishingRankStageOf(r) { return Math.max(1, Math.min(7, Math.floor(Number(r && (r.stage != null ? r.stage : r.stageNum)) || 1))); }
  function fishingRankCatchesOf(r) { return Math.max(0, Math.floor(Number(r && (r.totalCatches != null ? r.totalCatches : r.runCatches)) || 0)); }
  function normalizeFishingRankEntry(r) {
    if (!r || typeof r !== "object") return null;
    const e = Object.assign({}, r);
    e.clear = fishingRankClearOf(r) ? 1 : 0;
    e.stage = fishingRankStageOf(r);
    e.totalCatches = fishingRankCatchesOf(r);
    e.runMode = "fishing";
    return e;
  }
  function compareFishingRanks(a, b) {
    const A = a || {}, B = b || {};
    const ac = fishingRankClearOf(A) ? 1 : 0, bc = fishingRankClearOf(B) ? 1 : 0;
    if (ac !== bc) return bc - ac; // ① 클리어 우선
    const as = fishingRankStageOf(A), bs = fishingRankStageOf(B);
    if (as !== bs) return bs - as; // ② 스테이지 높은 순
    const at = fishingRankCatchesOf(A), bt = fishingRankCatchesOf(B);
    if (at !== bt) return bt - at; // ③ 총 낚시 성공 많은 순
    return (Number(A.ts) || 0) - (Number(B.ts) || 0);
  }
  function sortFishingRanks(arr) {
    const sorted = (Array.isArray(arr) ? arr : []).filter(r => r && typeof r === "object").map(normalizeFishingRankEntry).filter(Boolean).sort(compareFishingRanks);
    const seen = new Set(); const out = [];
    for (const r of sorted) {
      const pn = (r.playerName ? String(r.playerName).trim() : "");
      if (pn && pn !== "익명") { if (seen.has(pn)) continue; seen.add(pn); }
      out.push(r);
      if (out.length >= 100) break;
    }
    return out;
  }
  // 낚시 랭킹 스테이지 배지 — v519 통일 규칙(클리어 글씨 없이 간결): S1~S7 · 시조의 물고기 처치 → 👑 S7
  function fishingStageBadgeInfo(r) {
    const cl = fishingRankClearOf(r);
    const sn = fishingRankStageOf(r);
    if (cl) return { text: "👑 S7", bg: "#2a080c", fg: "#fde047", glow: "0 0 7px rgba(253,224,71,0.65)", stageNum: 7, clear: true };
    const st = STAGE_BADGE_STYLES[sn] || STAGE_BADGE_STYLES[1];
    return { text: `S${sn}`, bg: st.bg, fg: st.fg, glow: "", stageNum: sn, clear: false };
  }
  function fishingStageBadgeHtml(r) {
    const b = fishingStageBadgeInfo(r);
    const glowCss = b.glow ? `box-shadow:${b.glow};` : "";
    return `<span class="stage-badge fish-stage-badge" data-stage="${b.stageNum}" style="display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;padding:1px 6px;border-radius:999px;border:1px solid ${b.fg};background:${b.bg};color:${b.fg};font-size:10px;font-weight:900;line-height:1.25;letter-spacing:-0.02em;white-space:nowrap;vertical-align:middle;margin-left:4px;${glowCss}">${b.text}</span>`;
  }
  // v534: 🏆 서브 탭 + 낚시 보드일 때만 낚시 랭킹 뷰 (기존 _rankMode "fishing" 호환 포함)
  function isFishingRankView() {
    return ((window._rankMode || "main") === "sub" || window._rankMode === "fishing") && rankDisplayBoard(window._rankBoard) === "fishing";
  }
  function saveFishingRank(entry) {
    try {
      const norm = normalizeFishingRankEntry(entry);
      if (!norm) return [];
      const arr = sortFishingRanks(readRankKey(RANK_KEY_FISHING).concat([norm]));
      try { localStorage.setItem(RANK_KEY_FISHING, JSON.stringify(arr)); } catch (e) {}
      window._weeklyRanks = window._weeklyRanks || { normal: [], ranked: [], kids: [], hard: [], fishing: [] };
      window._weeklyRanks.fishing = arr;
      window._fishingRanks = arr;
      if (isFishingRankView()) { // v534: 서브 탭 + 낚시 보드일 때만 낚시 랭킹 표시
        window._lastRanks = arr;
        renderRankList("rankList", arr);
        renderRankList("resRankList", arr);
      }
      if (isRankExcludedNick(entry && entry.playerName)) return arr; // 관리자·요로시쿠 제외 (라이브 랭킹 오염 0)
      const body = JSON.stringify(Object.assign({}, norm, { ts: Date.now() }));
      fetch(getFbRanksUrl("fishing"), { method: "POST", headers: { "Content-Type": "application/json" }, body })
        .then((res) => {
          if (isFishingRankView()) syncFishingRankList(["rankList", "resRankList"]);
          // v626: 👑 낚시 랭킹 저장 성공 직후 TOP 1 확인 → 1위 교체 시 채팅 금색 알림 (ws-fishing.js 훅 · 실패해도 저장 유지)
          try { if (res && res.ok) { if (typeof afterFishingRankSaved === "function") afterFishingRankSaved(); else queueRankLeaderCheck("fishing"); } } catch (e) {}
        })
        .catch(() => {});
      return arr;
    } catch (e) { return []; }
  }
  // v533: 🎣 낚시 랭킹 탭(로비 [data-rank-tabs] 의 득템 자리) 렌더 + 원격 동기화
  function fishingRankListHtml(rawList, listId) {
    const fr = sortFishingRanks(rawList || []);
    window._rankEntries = window._rankEntries || {}; // v563: 🔍 행 클릭 → 그 판 정보 구경하기 (표시 목록 저장)
    if (listId) window._rankEntries[listId] = { board: "fishing", list: fr.slice(0, 100) };
    if (!fr.length) return `<div class="rank-row empty" style="justify-content:center;color:#94a3b8;">${T("아직 낚시 랭킹 기록이 없어요!", "No fishing ranking yet!")}</div>`;
    // v554: 🏷️ 낚시 랭킹 티어 딱지 — 낚시 보드 자체 순위(i + 1) 기준 (일반·하드·집사·랭크 보드와 동일 규칙 · 관리자 [GM] · 게스트 없음 · 채팅은 v535 일반 기준 유지)
    return fr.slice(0, 100).map((r, i) => {
      const med = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : String(i + 1);
      const pnRaw = (r.playerName || "").trim();
      const isGuest = !pnRaw || pnRaw === "익명";
      const pn = isGuest ? "Guest" : escHtml(pnRaw);
      const tInfo = isGuest ? null : (isRankAdminBadgeNick(pnRaw) ? RANK_GM_BADGE : rpTierInfo(i + 1));
      const tBadge = tierBadgeHtml(tInfo);
      const badge = fishingStageBadgeHtml(r);
      const catches = fishingRankCatchesOf(r);
      return `<div class="rank-row fish-rank-row rank-row-detail" data-fish-rank-row="1" data-rank-detail="1" data-rank-list="${escHtml(listId || "rankList")}" data-rank-i="${i}" style="grid-template-columns:28px 1fr auto;gap:4px;align-items:center;">
        <span class="rank-num">${med}</span>
        <span style="display:flex;align-items:center;min-width:0;white-space:nowrap;line-height:15px;color:${isGuest ? "#94a3b8" : "#f8fafc"};font-weight:${isGuest ? "800" : "900"};">${tBadge}<span class="rank-nick" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${pn}</span>${badge}</span>
        <span style="color:#7dd3fc;font-weight:900;font-size:10.5px;white-space:nowrap;">🎣 ${T("총", "Total")} ${catches}${T("회", "")}<span class="rank-detail-eye" aria-hidden="true">🔍</span></span>
      </div>`;
    }).join("");
  }
  async function syncFishingRankList(targetIds) {
    try {
      const res = await fetch(getFbRanksUrl("fishing"), { cache: "no-store" });
      const data = (res && res.ok) ? await res.json().catch(() => null) : null;
      const raw = (!data || typeof data !== "object") ? [] : Object.values(data);
      const list = sortFishingRanks(raw.length ? raw : readRankKey(RANK_KEY_FISHING));
      window._fishingRanks = list;
      window._weeklyRanks = window._weeklyRanks || { normal: [], ranked: [], kids: [], hard: [], fishing: [] };
      window._weeklyRanks.fishing = list;
      try { localStorage.setItem(RANK_KEY_FISHING, JSON.stringify(list)); } catch (e) {}
      if (isFishingRankView()) {
        for (const tid of (targetIds || ["rankList", "resRankList"])) {
          const el = document.getElementById(tid);
          if (el) { el.innerHTML = fishingRankListHtml(list, tid); try { applyRankListCollapse(tid); } catch (e) {} }
        }
      }
    } catch (e) {}
  }
  function loadRanks(board = window._rankBoard || "normal") {
    try {
      const _b = rankDisplayBoard(board);
      if (_b === "fishing") return sortFishingRanks(readRankKey(RANK_KEY_FISHING)); // v533: 🎣 낚시 랭킹
      if (_b === "hard") return sortTop5(readRankKey(RANK_KEY_HARD).map(r => normalizeRankEntry(r, true)).filter(r => rankIsHardEntry(r))); // v535: 하드 단독 보드
      if (_b === "normal") {
        // v535: 일반 단독 보드 — 하드(8-14) 기록은 끌어오지 않고 제외 (기존 RANK_KEY 에 섞인 하드 기록도 읽을 때 필터)
        const a = readRankKey(RANK_KEY).map(r => normalizeRankEntry(r, false)).filter(r => r && !rankIsHardEntry(r));
        return sortTop5(a);
      }
      const key = _b === "ranked" ? RANK_KEY_RANKED : RANK_KEY_KIDS;
      return readRankKey(key).map(r => normalizeRankEntry(r, false));
    } catch (e) { return []; }
  }
  // v534: 🏆 메인 서브탭 표시 목록 — 일반 1-7(normal) = 통합 목록에서 1-7 기록만 · 일반 8-14(hard) = 8-14 기록만 · 집사/낚시/랭크 = 해당 보드
  function rankDisplayListForBoard(b) {
    const bb = rankDisplayBoard(b);
    window._weeklyRanks = window._weeklyRanks || { normal: [], ranked: [], kids: [], hard: [], fishing: [] };
    const wr = window._weeklyRanks;
    if (bb === "normal") {
      const src = (Array.isArray(wr.normal) && wr.normal.length) ? wr.normal : loadRanks("normal");
      return (src || []).filter(r => !rankIsHardEntry(r));
    }
    if (bb === "hard") {
      const src = (Array.isArray(wr.hard) && wr.hard.length) ? wr.hard : loadRanks("hard");
      return (src || []).filter(r => rankIsHardEntry(r));
    }
    if (bb === "fishing") {
      const src = (Array.isArray(wr.fishing) && wr.fishing.length) ? wr.fishing : loadRanks("fishing");
      return sortFishingRanks(src || []);
    }
    const key = bb === "ranked" ? "ranked" : "kids";
    const src = (Array.isArray(wr[key]) && wr[key].length) ? wr[key] : loadRanks(key);
    return sortTop5((src || []).map(r => normalizeRankEntry(r, false)));
  }
  async function syncGlobalRanks(targetIds = ["rankList"], board = window._rankBoard || "normal") {
    const b = rankDisplayBoard(board);
    try {
      window._weeklyRanks = window._weeklyRanks || { normal: [], ranked: [], kids: [], hard: [], fishing: [] };
      let list;
      if (b === "fishing") { // v533: 🎣 낚시 랭킹 = /weekly_ranks_fishing (클리어 → 스테이지 → 총 낚시 성공)
        const res = await fetch(getFbRanksUrl("fishing"), { cache: "no-store" });
        const data = (res && res.ok) ? await res.json().catch(() => null) : null;
        const raw = (!data || typeof data !== "object") ? [] : Object.values(data);
        list = sortFishingRanks(raw);
        window._weeklyRanks.fishing = list;
        try { localStorage.setItem(RANK_KEY_FISHING, JSON.stringify(list)); } catch (e) {}
      } else if (b === "normal" || b === "hard") {
        // v535: 일반·하드를 완전히 다른 게임처럼 분리 — 일반 = weekly_ranks 중 hard 아닌 기록만 · 하드 = weekly_ranks_hard 중 hard 기록만
        //   (기존 weekly_ranks 에 섞여 있는 하드 기록은 삭제하지 않고 읽을 때 필터로 제외 · 서로 머지하지 않음)
        const weekKey = getWeekSundayKey(0);
        const [rn, rh] = await Promise.all([
          fetch(`${FB_WEEKLY_BASE}/${weekKey}.json`, { cache: "no-store" }).catch(() => null),
          fetch(`${FB_WEEKLY_HARD_BASE}/${weekKey}.json`, { cache: "no-store" }).catch(() => null),
        ]);
        const dn = (rn && rn.ok) ? await rn.json().catch(() => null) : null;
        const dh = (rh && rh.ok) ? await rh.json().catch(() => null) : null;
        const nRaw = (dn && typeof dn === "object") ? Object.values(dn).map(r => normalizeRankEntry(r, false)) : [];
        const hRaw = (dh && typeof dh === "object") ? Object.values(dh).map(r => normalizeRankEntry(r, true)) : [];
        const nList = sortTop5(nRaw.filter(r => r && !rankIsHardEntry(r)));
        const hList = sortTop5(hRaw.filter(r => r && rankIsHardEntry(r)));
        window._weeklyRanks.normal = nList;
        window._weeklyRanks.hard = hList;
        // v555: 🚑 일반 주간 랭킹 도착 즉시 상단바·주간바·실시간 채팅 티어를 캐시/로딩([아이언]) → 실제 티어로 스냅
        try { if (typeof refreshLobbyTopbar === "function") refreshLobbyTopbar(); } catch (e) {}
        try { if (typeof renderMyWeeklyBar === "function") renderMyWeeklyBar(); } catch (e) {}
        try { if (typeof renderChatList === "function") renderChatList(); } catch (e) {}
        try { syncNormalClearedFlag(); } catch (e) {} // v472: 일반 클리어 기록 발견 시 meta.normalCleared 자동 캐싱 (하드 소급 해금)
        try { localStorage.setItem(RANK_KEY, JSON.stringify(nList)); } catch (e) {}
        try { localStorage.setItem(RANK_KEY_HARD, JSON.stringify(hList)); } catch (e) {}
        list = (b === "hard") ? hList : nList;
      } else {
        const res = await fetch(getFbRanksUrl(b), { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const raw = (!data || typeof data !== "object") ? [] : Object.values(data);
        list = sortTop5(raw.map(r => normalizeRankEntry(r, false)));
        window._weeklyRanks[b] = list;
        try { localStorage.setItem(b === "ranked" ? RANK_KEY_RANKED : RANK_KEY_KIDS, JSON.stringify(list)); } catch (e) {}
      }
      if (b === "normal" && isFishingRankView()) { // v552: 일반 티어 맵 갱신 시 낚시 랭킹 티어 딱지 즉시 재렌더 (채팅 티어와 동일 규칙)
        const _fd = rankDisplayListForBoard("fishing");
        for (const tid of ["rankList", "resRankList"]) renderRankList(tid, _fd);
      }
      if (rankDisplayBoard(window._rankBoard) === b) {
        const disp = rankDisplayListForBoard(b); // v534: 서브탭별 표시 목록 (일반 1-7 / 일반 8-14 분리)
        window._lastRanks = disp;
        for (const tid of targetIds) renderRankList(tid, disp);
      }
    } catch (e) {}
  }
  function saveRank(entry) {
    const srcBoard = normRankBoard(entry && entry.runMode);
    const isHard = srcBoard === "hard"; // 내부 키 runMode="hard" 유지 (표시 이름만 하드)
    const rawEntry = Object.assign({}, entry, { runMode: srcBoard, isHardRun: isHard });
    if (isHard) rawEntry.stageOffset = 7;
    rawEntry.stageNum = rankStageNum(rawEntry); // 일반 = 1~7 (클리어 7) · 하드 = 8~14 (클리어 14)
    // v535: 일반·하드를 완전히 다른 게임처럼 분리 저장 — 일반 = RANK_KEY / weekly_ranks · 하드 = RANK_KEY_HARD / weekly_ranks_hard (서로 섞지 않음)
    const board = srcBoard;
    window._weeklyRanks = window._weeklyRanks || { normal: [], ranked: [], kids: [], hard: [], fishing: [] };
    let top;
    if (isHard) {
      const hArr = readRankKey(RANK_KEY_HARD).map(r => normalizeRankEntry(r, true)).filter(r => r && typeof r === "object");
      hArr.push(rawEntry);
      top = sortTop5(hArr);
      try { localStorage.setItem(RANK_KEY_HARD, JSON.stringify(top)); } catch (e) {}
      window._weeklyRanks.hard = top;
    } else if (board === "normal") {
      const nArr = readRankKey(RANK_KEY).map(r => normalizeRankEntry(r, false)).filter(r => r && typeof r === "object" && !rankIsHardEntry(r));
      nArr.push(rawEntry);
      top = sortTop5(nArr);
      try { localStorage.setItem(RANK_KEY, JSON.stringify(top)); } catch (e) {}
      window._weeklyRanks.normal = top;
    } else {
      const arr = loadRanks(board);
      arr.push(rawEntry);
      top = sortTop5(arr);
      try { localStorage.setItem(board === "ranked" ? RANK_KEY_RANKED : RANK_KEY_KIDS, JSON.stringify(top)); } catch (e) {}
      window._weeklyRanks[board] = top;
    }
    // v472: 요로시쿠(테섭 계정)는 모든 랭킹 제출(업로드)에서 즉시 차단 — 로컬 기록·클리어 판정은 그대로!
    if (isRankExcludedNick(entry && entry.playerName)) return top;
    // Push live to shared Firebase Realtime Database & refresh global TOP 100 (board by runMode)
    const postBody = JSON.stringify(Object.assign({}, rawEntry, { runMode: isHard ? "hard" : board, ts: Date.now() }));
    fetch(getFbRanksUrl(board), { method: "POST", headers: { "Content-Type": "application/json" }, body: postBody })
      .then((res) => {
        if (rankDisplayBoard(window._rankBoard) === board) syncGlobalRanks(["rankList", "resRankList"], board);
        // v626: 👑 서버 저장 성공 직후 해당 보드 TOP 1 확인 → 1위 교체 시 채팅 금색 알림 (실패해도 랭킹 저장은 유지)
        try { if (res && res.ok && typeof queueRankLeaderCheck === "function") queueRankLeaderCheck(board); } catch (e) {}
      })
      .catch(() => {});
    return top;
  }
  // ============================================================
  // v626: 👑 10개 랭킹 보드 1위 교체 → 실시간 채팅 금색 시스템 알림
  //   · /meta/rank_leaders/{boardId} 에 현재 1위 { nick, weekKey?(주간 보드만), ts } 기록 (단일 진실 소스)
  //   · 1위가 다른 닉네임으로 바뀐 순간에만 ETag(if-match) 원자적 갱신 + 채팅 1건 POST (도배 0)
  //   · 기록 없음 = 조용히 시드(알림 X) · 같은 닉네임 갱신 = 알림 0 · 빈값/Guest/익명/관리자/요로시쿠 제외
  // ============================================================
  const FB_RANK_LEADERS_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/meta/rank_leaders";
  const FB_RANK_CHAT_URL = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/chat.json";
  const FB_RANK_ROOT = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app";
  const RANK_LEADER_BOARDS = {
    normal:   { label: "일반",   labelEn: "Normal",     weekly: true  },
    hard:     { label: "하드",   labelEn: "Hard",       weekly: true  },
    ranked:   { label: "랭크",   labelEn: "Ranked",     weekly: true  },
    kids:     { label: "집사",   labelEn: "Butler",     weekly: true  },
    fishing:  { label: "낚시",   labelEn: "Fishing",    weekly: true  },
    puzzle:   { label: "퍼즐",   labelEn: "Puzzle",     weekly: false },
    card:     { label: "카드",   labelEn: "Cards",      weekly: false },
    zeroback: { label: "제로백", labelEn: "0-100",      weekly: false },
    gear:     { label: "장비",   labelEn: "Gear",       weekly: false },
    skin:     { label: "컬렉션", labelEn: "Collection", weekly: false },
  };
  function _rankLeaderEligibleNick(nick) {
    const n = String(nick == null ? "" : nick).trim();
    if (!n) return "";
    if (typeof isGuestOrAnonNick === "function" && isGuestOrAnonNick(n)) return "";
    if (typeof isRankExcludedNick === "function" && isRankExcludedNick(n)) return "";
    if (typeof isRankAdminBadgeNick === "function" && isRankAdminBadgeNick(n)) return "";
    return n;
  }
  // 보드별 서버 데이터를 그 보드의 실제 랭킹 정렬 그대로 읽어 TOP 1 닉네임을 돌려준다 (제외 닉네임은 건너뜀)
  async function _fetchRankBoardLeader(boardId, weekKey) {
    try {
      const def = RANK_LEADER_BOARDS[boardId];
      if (!def) return "";
      const wk = def.weekly ? String(weekKey || getWeekSundayKey(0)) : "";
      let list = [];
      if (boardId === "normal" || boardId === "hard") {
        const isH = boardId === "hard";
        const res = await fetch(`${isH ? FB_WEEKLY_HARD_BASE : FB_WEEKLY_BASE}/${wk}.json`, { cache: "no-store" });
        if (!res || !res.ok) return "";
        const data = await res.json().catch(() => null);
        const raw = (data && typeof data === "object") ? Object.values(data) : [];
        list = sortTop5(raw.filter(r => r && typeof r === "object").filter(r => rankIsHardEntry(r) === isH).map(r => normalizeRankEntry(r, isH)));
      } else if (boardId === "ranked" || boardId === "kids") {
        const res = await fetch(`${boardId === "ranked" ? FB_WEEKLY_RANKED_BASE : FB_WEEKLY_KIDS_BASE}/${wk}.json`, { cache: "no-store" });
        if (!res || !res.ok) return "";
        const data = await res.json().catch(() => null);
        const raw = (data && typeof data === "object") ? Object.values(data) : [];
        list = sortTop5(raw.map(r => normalizeRankEntry(r, false)));
      } else if (boardId === "fishing") {
        const res = await fetch(`${FB_WEEKLY_FISHING_BASE}/${wk}.json`, { cache: "no-store" });
        if (!res || !res.ok) return "";
        const data = await res.json().catch(() => null);
        const raw = (data && typeof data === "object") ? Object.values(data) : [];
        list = sortFishingRanks(raw);
      } else if (boardId === "puzzle") {
        const res = await fetch(`${FB_RANK_ROOT}/puzzle_ranks.json`, { cache: "no-store" });
        if (!res || !res.ok) return "";
        const data = await res.json().catch(() => null);
        const raw = (data && typeof data === "object") ? Object.values(data) : [];
        list = raw.filter(r => r && typeof r === "object").sort((a, b) => ((Number(b.stage) || 0) - (Number(a.stage) || 0)) || ((Number(a.time) || 99999) - (Number(b.time) || 99999)));
      } else if (boardId === "card") {
        const res = await fetch(`${FB_RANK_ROOT}/cardflip_ranks.json`, { cache: "no-store" });
        if (!res || !res.ok) return "";
        const data = await res.json().catch(() => null);
        const raw = (data && typeof data === "object") ? Object.values(data) : [];
        list = (typeof zbSortCardRanks === "function") ? zbSortCardRanks(raw) : raw.filter(r => r && typeof r === "object" && typeof r.timeMs === "number" && isFinite(r.timeMs)).sort((a, b) => (a.timeMs - b.timeMs) || ((Number(a.ts) || 0) - (Number(b.ts) || 0)));
      } else if (boardId === "zeroback") {
        const res = await fetch(`${FB_RANK_ROOT}/zeroback_ranks.json`, { cache: "no-store" });
        if (!res || !res.ok) return "";
        const data = await res.json().catch(() => null);
        const raw = (data && typeof data === "object") ? Object.values(data) : [];
        list = (typeof zbSortRanks === "function") ? zbSortRanks(raw) : raw;
      } else if (boardId === "gear") {
        const res = await fetch(`${FB_RANK_ROOT}/power_ranks.json`, { cache: "no-store" });
        if (!res || !res.ok) return "";
        const data = await res.json().catch(() => null);
        const raw = (data && typeof data === "object") ? Object.values(data) : [];
        list = raw.filter(r => r && typeof r === "object").sort((a, b) => ((Number(b.score) || 0) - (Number(a.score) || 0)) || ((Number(b.ts) || 0) - (Number(a.ts) || 0)));
      } else if (boardId === "skin") {
        const res = await fetch(`${FB_RANK_ROOT}/skin_ranks.json`, { cache: "no-store" });
        if (!res || !res.ok) return "";
        const data = await res.json().catch(() => null);
        const raw = (data && typeof data === "object") ? Object.values(data) : [];
        list = raw.filter(Boolean).map(normCollectionRank).filter(Boolean).sort(collectionRankCmp);
      }
      const useNickField = (boardId === "card" || boardId === "zeroback" || boardId === "gear" || boardId === "skin");
      for (let i = 0; i < list.length; i++) {
        const r = list[i];
        if (!r || typeof r !== "object") continue;
        const n = _rankLeaderEligibleNick(useNickField ? (r.nick != null ? r.nick : r.playerName) : r.playerName);
        if (n) return n;
      }
      return "";
    } catch (e) { return ""; }
  }
  async function _postRankLeaderChat(boardId, def, nick, boardLabel) {
    try {
      const en = (typeof LANG !== "undefined" && LANG === "en");
      const label = en ? (def.labelEn || def.label) : (boardLabel || def.label);
      const msg = en
        ? `👑 [${label}] New #1! ${nick} has claimed the throne!`
        : `👑 [${label}] 새 1위 탄생! ${nick}님이 왕좌를 차지했습니다!`;
      const res = await fetch(FB_RANK_CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nick: "랭킹", msg, ts: Date.now(), sys: true, rankLeader: true, board: boardId }),
      });
      return !!(res && res.ok);
    } catch (e) { return false; }
  }
  // 보드 1위 교체 확인 + 알림 (중앙 1곳 정의) — 저장 성공 뒤 호출. 실패해도 원래 저장을 절대 막지 않는다.
  async function checkAndAnnounceRankLeader(boardId, boardLabel, newLeaderNick, weekKey) {
    try {
      const def = RANK_LEADER_BOARDS[boardId];
      if (!def) return false;
      const nick = _rankLeaderEligibleNick(newLeaderNick);
      if (!nick) return false;
      const wk = def.weekly ? String(weekKey || getWeekSundayKey(0)) : "";
      const url = `${FB_RANK_LEADERS_BASE}/${boardId}.json`;
      let prev = null, etag = "";
      try {
        const res = await fetch(url, { cache: "no-store", headers: { "X-Firebase-ETag": "true" } });
        if (res && res.ok) {
          prev = await res.json().catch(() => null);
          etag = (res.headers && typeof res.headers.get === "function") ? (res.headers.get("ETag") || "") : "";
        }
      } catch (e) {}
      const hasPrev = !!(prev && typeof prev === "object" && String(prev.nick || "").trim());
      const prevNick = hasPrev ? String(prev.nick).trim() : "";
      const prevWeek = hasPrev ? String(prev.weekKey || "") : "";
      if (hasPrev && prevNick === nick && (!def.weekly || prevWeek === wk)) return false; // 같은 1위 — 자기 기록 갱신은 조용히
      const payload = { nick, ts: Date.now() };
      if (def.weekly) payload.weekKey = wk;
      const headers = { "Content-Type": "application/json" };
      if (etag) headers["if-match"] = etag; // 동시 교체 시 한 클라이언트만 성공 (412 = 다른 곳에서 먼저 갱신 → 알림 생략)
      let putRes = null;
      try { putRes = await fetch(url, { method: "PUT", headers, body: JSON.stringify(payload) }); } catch (e) { return false; }
      if (!putRes || !putRes.ok) return false;
      if (!hasPrev) return true; // 최초 시드 — 조용히 저장 (알림 X)
      if (prevNick === nick) return true; // 주차만 바뀐 같은 1위 — 조용히 갱신
      await _postRankLeaderChat(boardId, def, nick, boardLabel);
      return true;
    } catch (e) { return false; }
  }
  // 저장 성공 직후 호출하는 진입점 — 서버 TOP 1 을 다시 읽어 checkAndAnnounceRankLeader 로 넘긴다 (보드별 1초 디바운스)
  const _rankLeaderCheckTimers = {};
  function queueRankLeaderCheck(boardId, weekKey) {
    try {
      const def = RANK_LEADER_BOARDS[boardId];
      if (!def) return false;
      if (_rankLeaderCheckTimers[boardId]) clearTimeout(_rankLeaderCheckTimers[boardId]);
      _rankLeaderCheckTimers[boardId] = setTimeout(() => {
        _rankLeaderCheckTimers[boardId] = 0;
        try {
          _fetchRankBoardLeader(boardId, weekKey).then(n => {
            if (!n) return false;
            return checkAndAnnounceRankLeader(boardId, def.label, n, weekKey);
          }).catch(() => {});
        } catch (e) {}
      }, 1000);
      return true;
    } catch (e) { return false; }
  }
  // Load latest global rankings immediately on page open! (v535: 일반 = weekly_ranks 중 일반 기록만 · 하드 = weekly_ranks_hard 중 하드 기록만)
  syncGlobalRanks(["rankList"]);

  // === v446: Weekly ranking rewards — 지난 주 (prevWeekKey) 일반·랭크·집사 각 1~30위 황금 주사위 자동 지급 (1회) ===
  // 1위 5주사위×3 · 2위 5주사위×2 · 3위 5주사위×1 · 4~10위 4주사위×1 · 11~30위 3주사위×1 (31위 이하 없음)
  const WEEKLY_REWARD_MIN_WEEK = "2026-12-27"; // 이 규칙이 생긴 주(2026-12-27 시작 주)부터만 지급 — 이전 주 소급 지급 없음
  let _weeklyRewardChecking = false;
  function weeklyDiceRewardForRank(rank) {
    const r = Math.floor(Number(rank) || 0);
    if (r === 1) return { face: 5, count: 3 };
    if (r === 2) return { face: 5, count: 2 };
    if (r === 3) return { face: 5, count: 1 };
    if (r >= 4 && r <= 10) return { face: 4, count: 1 };
    if (r >= 11 && r <= 30) return { face: 3, count: 1 };
    return null;
  }
  function computeWeeklyTopN(data, maxN, compareFn) {
    const limit = Math.max(1, Math.floor(Number(maxN) || 30));
    const raw = (data && typeof data === "object") ? Object.values(data) : [];
    const cmp = (typeof compareFn === "function") ? compareFn : comparePlayRanks; // v534: 낚시 보드는 클리어→스테이지→총 낚시 성공 정렬
    const sorted = raw.filter(r => r && typeof r === "object")
      .sort(cmp);
    const seen = new Set();
    const out = [];
    for (const r of sorted) {
      const pn = (r.playerName ? String(r.playerName).trim() : "");
      if (!pn || pn === "익명" || pn === "Guest") continue;
      if (seen.has(pn)) continue;
      seen.add(pn);
      out.push(r);
      if (out.length >= limit) break;
    }
    return out;
  }
  function computeWeeklyTop3(data) { return computeWeeklyTopN(data, 3); }
  // v529: 랭킹표 닉네임 우측 주사위 보상 아이콘 제거(사용자 요청 "주사위 지워") — 호환용으로 함수는 남기되 항상 빈 문자열
  //   주간 랭킹 보상 우편 지급(weeklyDiceRewardForRank · checkWeeklyRankingRewards)은 그대로 유지
  function weeklyRewardDiceIconsHtml(rank) {
    void rank;
    return "";
  }
  async function checkWeeklyRankingRewards() {
    if (_weeklyRewardChecking) return;
    const myNick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
    if (!myNick || myNick === "익명" || myNick === "Guest") return;
    const prevKey = getWeekSundayKey(-1); // 주의: getWeekSundayKey(offset)는 양수=다음 주, 음수=이전 주 (2026-12-27(일) 기준 -1 → 2026-12-20)
    if (prevKey < WEEKLY_REWARD_MIN_WEEK) return; // retroactive payout blocked for weeks before this feature
    if (!meta.claimedWeeklyRewards || typeof meta.claimedWeeklyRewards !== "object") meta.claimedWeeklyRewards = {};
    const boards = [
      // v535: 일반·하드를 완전히 다른 게임처럼 분리 — 5개 독립 보드 (중복 방지 키 normal_/hard_/ranked_/kids_/fishing_ + 주차)
      { id: "normal", label: "일반", labelEn: "Normal", url: `${FB_WEEKLY_BASE}/${prevKey}.json`, filter: (r) => !rankIsHardEntry(r) }, // 일반 = weekly_ranks 중 hard(8-14) 아닌 기록만
      { id: "hard", label: "하드", labelEn: "Hard", url: `${FB_WEEKLY_HARD_BASE}/${prevKey}.json`, filter: (r) => rankIsHardEntry(r) }, // 하드 = weekly_ranks_hard 중 hard(8-14) 기록만 (독립 보상)
      { id: "ranked", label: "랭크", labelEn: "Ranked", url: `${FB_WEEKLY_RANKED_BASE}/${prevKey}.json` },
      { id: "kids", label: "집사", labelEn: "Butler", url: `${FB_WEEKLY_KIDS_BASE}/${prevKey}.json` }, // v446: 🐾 집사 주간 랭킹도 동일 주사위 보상
      { id: "fishing", label: "낚시", labelEn: "Fishing", url: `${FB_WEEKLY_FISHING_BASE}/${prevKey}.json`, compare: compareFishingRanks }, // v534: 🎣 서브 낚시도 동일 주간 보상 (클리어→스테이지→총 낚시 성공 정렬 · 중복 방지 키 fishing_{주차})
    ];
    _weeklyRewardChecking = true;
    try {
      const granted = [];
      for (const b of boards) {
        const claimKey = `${b.id}_${prevKey}`;
        if (meta.claimedWeeklyRewards[claimKey]) continue;
        let data = null;
        try {
          const res = await fetch(b.url, { cache: "no-store" });
          if (res.ok) data = await res.json();
        } catch (e) { continue; }
        if (!data || typeof data !== "object") continue;
        if (typeof b.filter === "function") { // v535: 보드별 필터 — 일반은 하드 기록 제외 · 하드는 하드 기록만 (다른 보드 기록을 끌어오지 않음)
          const kept = {};
          for (const k of Object.keys(data)) {
            const v = data[k];
            if (v && typeof v === "object" && b.filter(v)) kept[k] = v;
          }
          data = kept;
        }
        const top = computeWeeklyTopN(data, 30, b.compare);
        const idx = top.findIndex(r => String(r.playerName || "").trim() === myNick);
        if (idx < 0) continue;
        const rw = weeklyDiceRewardForRank(idx + 1);
        if (!rw) continue;
        meta.claimedWeeklyRewards[claimKey] = true;
        // v448: 주간 랭킹 보상은 직접 지급하지 않고 '📬 우편함'으로 발송 (수동 받기)
        try {
          mailboxEnqueue({
            title: "주간 랭킹 보상",
            msg: `지난 주 ${b.label} 랭킹 ${idx + 1}위`,
            gold: 0,
            skinTickets: 0,
            diceTickets: { [String(rw.face)]: rw.count },
            ts: Date.now(),
          });
        } catch (e) {}
        granted.push({ label: b.label, labelEn: b.labelEn, rank: idx + 1, face: rw.face, count: rw.count });
      }
      if (granted.length) {
        saveMetaLocal();
        if (typeof pushMetaToCloud === "function") pushMetaToCloud();
        if (typeof updateDiceFreeBadge === "function") updateDiceFreeBadge();
        if (typeof updateDiceSelectUI === "function") updateDiceSelectUI();
        if (typeof updateMailboxBadge === "function") updateMailboxBadge();
        showToast(granted.map(g => T(`📬 지난 주 ${g.label} ${g.rank}위 보상이 우편함에 도착했어요!`, `📬 Last week ${g.labelEn} #${g.rank} reward is in your mailbox!`)).join(" · "));
      }
    } catch (e) {} finally {
      _weeklyRewardChecking = false;
    }
  }
  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  }
  const NICK_KEY = "ws_player_name_v1";
  const escHtml = s => String(s || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const getPlayerName = () => {
    const inp = document.getElementById("playerNameInput");
    const v = (inp ? inp.value : "").trim().slice(0, 10);
    if (v) {
      // v450: 로그인 게이트가 열려 있는 동안에는 입력값을 로컬 캐시(NICK_KEY)로 다시 저장하지 않는다
      //       (로그아웃 직후 렌더 루프의 getPlayerName() 호출이 삭제한 NICK_KEY를 되살리지 않게)
      try {
        const gate = document.getElementById("loginGateScreen");
        if (!(gate && gate.classList && gate.classList.contains("open"))) localStorage.setItem(NICK_KEY, v);
      } catch (e) {}
      return v;
    }
    try { return (localStorage.getItem(NICK_KEY) || "").trim().slice(0, 10); } catch (e) { return ""; }
  };
  (() => {
    try {
      const saved = localStorage.getItem(NICK_KEY);
      const inp = document.getElementById("playerNameInput");
      if (saved && inp) inp.value = saved;
    } catch (e) {}
  })();

  const BOOT_LIST = [
    { id: "tank",  name: "판금 장화",       tag: "탱",   desc: "최대 체력 +3개 추가", col: "#cbd5e1",
      img: "./assets/ws/boots/tank.jpg?v=325" },
    { id: "cdr",   name: "아이오니아 장화", tag: "쿨감", desc: "특수 스펠 · 광역기 쿨타임 -30%", col: "#38bdf8", // v533: -30% 너프
      img: "./assets/ws/boots/cdr.jpg?v=325" },
    { id: "acc",   name: "마법사의 신발",   tag: "명중", desc: "즉사 성공률 +30% (Lv.10으로 시작)", col: "#818cf8",
      img: "./assets/ws/boots/acc.jpg?v=325" },
    { id: "spd",   name: "광전사의 군화",   tag: "시속", desc: "시전 속도 +100% (Lv.10으로 시작)", col: "#f87171",
      img: "./assets/ws/boots/spd.jpg?v=325" },
    { id: "move",  name: "신속의 장화",     tag: "이속", desc: "이동 속도 +100% (Lv.10으로 시작)", col: "#2dd4bf",
      img: "./assets/ws/boots/move.jpg?v=325" },
    { id: "evade", name: "헤르메스의 발걸음", tag: "감뎀", desc: "받는 피해 -20% (Lv.10으로 시작)", col: "#4ade80",
      img: "./assets/ws/boots/evade.jpg?v=325" },
    { id: "magnet", name: "자석달린 장화",  tag: "자석", desc: "획득 반경 +420px (Lv.10으로 시작)", col: "#f472b6",
      img: "./assets/ws/boots/magnet.jpg?v=325" },
    { id: "coupang", name: "쿠팡 신발",    tag: "현실", desc: "게임 그만하고 실제 신발 사러가기", col: "#f87171",
      img: "./assets/ws/equip/boots.jpg?v=325", easter: true, url: "https://link.coupang.com/a/jMItV0qNxY",
      note: "[광고] 이 게임은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다." },
  ];
  // v384: boot selection cards (KO/EN — Coupang Boots stays visible in both languages)
  // v490: 쿠팡 신발 포함 8종을 매 오픈마다 완전 랜덤 순서로 (Fisher-Yates 셔플 — 원본 BOOT_LIST는 불변)
  function buildBootCardsHtml() {
    const list = BOOT_LIST.slice();
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list.map(b => {
      const bd = bootDisp(b);
      return `
      <button class="choice-card skill" type="button" data-boot="${b.id}" style="border-color:${b.col};padding:7px 9px;${b.easter ? "background:linear-gradient(180deg,#3a1717,#1a1014);box-shadow:0 4px 0 rgba(0,0,0,0.45),0 0 12px rgba(248,113,113,0.32);" : ""}">
        <div class="c-badge" style="width:36px;height:36px;min-width:36px;padding:0;overflow:hidden;border-color:${b.col};background:#0f1422;"><img src="${b.img}" alt="" style="width:100%;height:100%;object-fit:cover;display:block;image-rendering:pixelated;" /></div>
        <div class="c-body">
          ${b.easter ? `<div style="font-size:9.5px;font-weight:800;color:#fde047;margin-bottom:2px;line-height:1.3;word-break:keep-all;">${b.note}</div>` : ""}
          <div class="c-title"><span style="color:${b.col};">${bd.name}</span><span class="c-lv">${bd.tag}</span></div>
          <div class="c-desc">${bd.desc}</div>
        </div>
      </button>
    `;
    }).join("");
  }

  // === v405: 🍢 자녀 모드(고양이동산) 전용 — 츄르 선택 6종 (신발 선택 대체) ===
  const KIDS_CHURU_NOTE_EN = "[Ad] As a Coupang Partners associate, we earn a commission from qualifying purchases.";
  const CHURU_LIST = [
    { id: "strawberry", name: "🍓 딸기 츄르", enName: "🍓 Strawberry Churu", tag: "성공률", enTag: "Success",
      desc: "츄르 성공률 Lv.10으로 시작!", enDesc: "Start with Churu Accuracy Lv.10", col: "#f472b6", sprite: 0 },
    { id: "tuna", name: "🐟 참치 츄르", enName: "🐟 Tuna Churu", tag: "속도", enTag: "Speed",
      desc: "츄르투척 속도 Lv.10으로 시작!", enDesc: "Start with Churu Throw Speed Lv.10", col: "#38bdf8", sprite: 2 },
    { id: "chicken", name: "🐔 닭가슴살 츄르", enName: "🐔 Chicken Churu", tag: "체력", enTag: "HP",
      desc: "체력 +2 (하트 5 → 7)", enDesc: "Max HP +2 (5 → 7)", col: "#fb923c", sprite: 3 },
    { id: "cheese", name: "🧀 치즈 츄르", enName: "🧀 Cheese Churu", tag: "파티", enTag: "Party",
      desc: "대왕 츄르 파티 쿨타임 -35%", enDesc: "King Churu Party cooldown -35%", col: "#facc15", sprite: 5 },
    { id: "shrimp", name: "🦐 새우 츄르", enName: "🦐 Shrimp Churu", tag: "이속", enTag: "Move",
      desc: "이동속도 Lv.10으로 시작!", enDesc: "Start with Move Speed Lv.10", col: "#f472b6", sprite: 6 },
    { id: "coupang", name: "🛒 쿠팡 츄르", enName: "🛒 Coupang Churu", tag: "현실", enTag: "Real",
      desc: "우리집 고양이한테나 츄르 사주기", enDesc: "Buy real Churu for my cat", col: "#f87171", sprite: 7,
      easter: true, url: "https://link.coupang.com/a/jMItV0qNxY", note: "[광고] 이 게임은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다." },
  ];
  function kidsChuruDef(id) { return CHURU_LIST.find(c => c.id === id) || null; }
  function churuDisp(c) {
    if (!c) return c;
    return LANG === "en" ? { name: c.enName, tag: c.enTag, desc: c.enDesc } : { name: c.name, tag: c.tag, desc: c.desc };
  }
  const churuIconCache = {};
  function getChuruIconUrl(idx) {
    const k = idx | 0;
    if (churuIconCache[k] !== undefined) return churuIconCache[k];
    let url = "";
    try {
      const sp = getChuruSprite(k); // v404 픽셀 츄르 스틱(24×12)과 동일한 팔레트
      if (sp && typeof sp.toDataURL === "function") url = sp.toDataURL("image/png");
    } catch (e) { url = ""; }
    churuIconCache[k] = url;
    return url;
  }
  function buildChuruCardsHtml() {
    return CHURU_LIST.map(c => {
      const cd = churuDisp(c);
      const iconUrl = getChuruIconUrl(c.sprite);
      return `
      <button class="choice-card churu-card skill${c.easter ? " easter" : ""}" type="button" data-churu="${c.id}" style="border-color:${c.col};">
        <div class="c-badge" style="border-color:${c.col};color:${c.col};">
          ${iconUrl ? `<img class="churu-pix" src="${iconUrl}" alt="" />` : `<span>🍢</span>`}
        </div>
        <div class="c-body">
          ${c.easter ? `<div class="churu-note">${T(c.note, KIDS_CHURU_NOTE_EN)}</div>` : ""}
          <div class="c-title"><span style="color:${c.col};">${cd.name}</span><span class="churu-tag">${cd.tag}</span></div>
          <div class="c-desc">${cd.desc}</div>
          ${c.easter ? `<div class="churu-url">🔗 link.coupang.com</div>` : ""}
        </div>
      </button>
    `;
    }).join("");
  }
  function resetChoicesWrap(wrap) {
    const w = wrap || document.getElementById("choicesWrap");
    if (!w || !w.style) return;
    if (w.classList) w.classList.remove("churu-grid");
    w.style.display = "flex";
    w.style.flexDirection = "column";
    w.style.gridTemplateColumns = "";
    w.style.gap = "9px";
    // v405: 츄르 선택 모달이 바꾼 부제목을 기본값으로 되돌림 (일반 신발 선택 등 다른 모달에 잔류 방지)
    _setTxt("lvSubTxt", T("강화 1개를 골라 주세요", "Choose 1 upgrade"));
    // v406: 츄르 선택 모달 배경 아트웍 해제 — 일반·랭크 모달 배경으로 원복
    const _lvScrR = document.getElementById("levelScreen");
    if (_lvScrR && _lvScrR.classList) _lvScrR.classList.remove("kids-churu");
  }

  window._rankMode = "main";
  window._miniRankTab = "puzzle"; // v418: 🏆 미니게임 랭킹 서브탭 (puzzle | card | zeroback[])
  window._cardRanks = []; // v418: 🃏 카드 랭킹 (최단 클리어)
  window._zerobackRanks = []; // v418: 🏎️ 제로백 랭킹 (v420 정식 출시 — 전체 공개)
  window._rankBoard = "normal"; // "normal" | "ranked" | "kids" (v402) | "hard" (v472) weekly ranking board
  window._weeklyRanks = { normal: [], ranked: [], kids: [], hard: [], fishing: [] }; // v535: hard 독립 보드 포함
  window._lastRanks = [];
  window._lootRanks = [];
  window._gearRanks = [];
  window._goldRanks = [];
  const GEAR_SCORE_BY_TIER = [3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000];
  function calcEquippedScore() {
    if (typeof meta !== "object" || !meta || !meta.equipped) return { score: 0, count: 0, topTier: -1 };
    let score = 0, count = 0, topTier = -1;
    for (const sl of (typeof EQUIP_SLOTS !== "undefined" ? EQUIP_SLOTS : [])) {
      const tr = meta.equipped[sl.id];
      if (typeof tr === "number" && tr >= 0) {
        score += GEAR_SCORE_BY_TIER[Math.min(7, tr)] || 100;
        count++;
        if (tr > topTier) topTier = tr;
      }
    }
    return { score, count, topTier };
  }
  function calcSkinScore() {
    const owned = (typeof meta === "object" && meta && meta.ownedSkins && typeof meta.ownedSkins === "object") ? meta.ownedSkins : {};
    let score = 0, count = 0;
    Object.keys(SKINS).forEach(cid => {
      (SKINS[cid] || []).forEach(sk => {
        if (sk.price > 0 && owned[`${cid}_${sk.id}`]) {
          score += Number(sk.price) || 0;
          count++;
        }
      });
    });
    return { score, count };
  }
  // v343: 컬렉션 랭킹 점수 = 보유 스킨(기본 스킨 3종 포함, 최대 27) + 고양이(최대 24) + 용품(최대 10) + 물고기(최대 24) + 수족관 장식(최대 10) · 각 1점 (최대 95점 · v371 고양이 집사 3종 반영 · v400 아기 맹수 4종 반영 · v468 막구 쿼카 인형탈 3종 반영 · v532 물고기·수족관 장식 합산)
  function calcCollectionInfo() {
    let skins = 0;
    Object.keys(SKINS).forEach(cid => {
      const _ch = CHARS.find(c => c.id === cid);
      if (_ch && _ch.comingSoon) return; // v500: 출시 예정 캐릭터(녹) 스킨은 컬렉션 집계 제외 (v583: 베타 관리자도 동일 제외 — 컬렉션 점수/랭킹 계산 무변경)
      (SKINS[cid] || []).forEach(sk => {
        if (isSkinOwned(cid, sk.id)) skins++;
      });
    });
    const cats = (typeof uniqueCatCount === "function") ? uniqueCatCount() : 0;
    const catItems = (typeof uniqueCatItemCount === "function") ? uniqueCatItemCount() : 0;
    const fish = (typeof uniqueFishCount === "function") ? uniqueFishCount() : 0; // v532: 🐟 물고기 24종
    const aqItems = (typeof uniqueAqItemCount === "function") ? uniqueAqItemCount() : 0; // v532: 🏺 수족관 장식 10종
    return { skins, cats, catItems, fish, aqItems, score: skins + cats + catItems + fish + aqItems };
  }
  // Legacy(스킨 count/price만 있던 기록)도 점수 = 스킨 개수로 매끄럽게 환산 — v532: fish/aqItems 없는 구버전 레코드는 0으로 하위 호환
  function normCollectionRank(r) {
    if (!r || typeof r !== "object") return null;
    const isNew = (r.skins !== undefined || r.cats !== undefined || r.catItems !== undefined || r.fish !== undefined || r.aqItems !== undefined);
    const skins = Math.max(0, Math.floor(Number(isNew ? r.skins : r.count) || 0));
    const cats = Math.max(0, Math.floor(Number(r.cats) || 0));
    const catItems = Math.max(0, Math.floor(Number(r.catItems) || 0));
    const fish = Math.max(0, Math.floor(Number(r.fish) || 0)); // v532: 🐟 물고기 (구버전 레코드 → 0)
    const aqItems = Math.max(0, Math.floor(Number(r.aqItems) || 0)); // v532: 🏺 수족관 장식 (구버전 레코드 → 0)
    let score;
    if (isNew) score = skins + cats + catItems + fish + aqItems; // v532: 5종 합산
    else score = skins;
    return Object.assign({}, r, { skins, cats, catItems, fish, aqItems, score, colScore: score });
  }
  function collectionRankCmp(a, b) {
    return (Number(b.score) - Number(a.score)) || ((Number(a.ts) || 0) - (Number(b.ts) || 0)) || String(a.nick || "").localeCompare(String(b.nick || ""));
  }
  let _lastColRankSig = "";
  async function syncPowerRank() {
    const nick = (typeof getPlayerName === "function" && getPlayerName()) ? getPlayerName() : "";
    if (!nick || typeof meta !== "object" || !meta) return;
    if (isRankExcludedNick(nick)) return; // v472: 요로시쿠(테섭) — 컬렉션·장비 랭킹 제출 차단
    const key = typeof safeNickKey === "function" ? safeNickKey(nick) : encodeURIComponent(nick).replace(/%/g, "_");
    // v364: 닉네임 소유권(PIN) 확인 실패 시 랭킹(skin_ranks·power_ranks) 덮어쓰기 생략 — 조용히 스킵
    try {
      const own = await verifyNickOwnership(nick);
      if (!own || !own.ok) return;
    } catch (e) { return; }
    const colInfo = calcCollectionInfo();
    _lastColRankSig = `${colInfo.skins}_${colInfo.cats}_${colInfo.catItems}_${colInfo.fish}_${colInfo.aqItems}`; // v532: 🐟 물고기 · 🏺 수족관 장식 포함
    if (colInfo.score > 0 && !isRankExcludedNick(nick)) {
      try {
        const _skinRes = await fetch(`https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/skin_ranks/${key}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nick, score: colInfo.score, skins: colInfo.skins, cats: colInfo.cats, catItems: colInfo.catItems, fish: colInfo.fish, aqItems: colInfo.aqItems, ts: Date.now() }), // v532: fish · aqItems 저장
        });
        // v626: 👑 컬렉션 랭킹 저장 성공 직후 1위 교체 확인 → 채팅 금색 알림 (실패해도 저장 유지)
        try { if (_skinRes && _skinRes.ok && typeof queueRankLeaderCheck === "function") queueRankLeaderCheck("skin"); } catch (e) {}
      } catch (e) {}
    }
    const { score, count, topTier } = calcEquippedScore();
    if (count <= 0 || score <= 0) return;
    try {
      const _gearRes = await fetch(`https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/power_ranks/${key}.json`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nick, score, count, topTier, ts: Date.now() }),
      });
      // v626: 👑 장비(전투력) 랭킹 저장 성공 직후 1위 교체 확인 → 채팅 금색 알림 (실패해도 저장 유지)
      try { if (_gearRes && _gearRes.ok && typeof queueRankLeaderCheck === "function") queueRankLeaderCheck("gear"); } catch (e) {}
    } catch (e) {}
  }
  // v349: 스킨 거래(등록·취소·구매) 직후 컬렉션 랭크(skin_ranks) 동기화 — 내용이 그대로면 saveMetaLocal()의 직전 전송과 중복하지 않음
  async function syncSkinRanks() {
    if (typeof syncShelterSnapshot === "function") syncShelterSnapshot();
    const colInfo = calcCollectionInfo();
    const sig = `${colInfo.skins}_${colInfo.cats}_${colInfo.catItems}_${colInfo.fish}_${colInfo.aqItems}`; // v532: 🐟 물고기 · 🏺 수족관 장식 포함
    if (sig === _lastColRankSig) return;
    return syncPowerRank();
  }
  async function recordLootRank(slotName, tier, src) {
    if (typeof tier !== "number" || tier < 2) return; // 희귀(2)+만 기록!
    const nick = (typeof getPlayerName === "function" && getPlayerName()) ? getPlayerName() : "익명";
    if (isRankExcludedNick(nick)) return; // v472: 요로시쿠(테섭) — 득템 랭킹 제출 차단
    try {
      await fetch("https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/loot_ranks.json", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nick, slotName, tier, src: src || "드랍", ts: Date.now() }),
      });
    } catch (e) {}
  }
  async function fetchSideRanks(mode) {
    const base = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app";
    try {
      if (mode === "loot") {
        const res = await fetch(`${base}/loot_ranks.json`, { cache: "no-store" });
        const d = res.ok ? await res.json() : null;
        window._lootRanks = d && typeof d === "object"
          ? Object.values(d).filter(Boolean).filter(r => Number(r.tier) >= 4).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 100)
          : [];
      } else if (mode === "gear") {
        const res = await fetch(`${base}/power_ranks.json`, { cache: "no-store" });
        const d = res.ok ? await res.json() : null;
        window._gearRanks = d && typeof d === "object"
          ? Object.values(d).filter(Boolean).sort((a, b) => ((b.score || 0) - (a.score || 0)) || ((b.ts || 0) - (a.ts || 0))).slice(0, 100)
          : [];
      } else if (mode === "skin") {
        const [res, lres, ares] = await Promise.all([
          fetch(`${base}/skin_ranks.json`, { cache: "no-store" }),
          fetch(`${base}/shelter_likes.json`, { cache: "no-store" }).catch(() => null),
          fetch(`${base}/aquarium_likes.json`, { cache: "no-store" }).catch(() => null), // v606: 🐟 수족관 좋아요 합산
        ]);
        const d = res.ok ? await res.json() : null;
        window._skinRanks = d && typeof d === "object"
          ? Object.values(d).filter(Boolean).map(normCollectionRank).filter(Boolean).sort(collectionRankCmp).slice(0, 100)
          : [];
        // v350: 방 좋아요 수 (❤️ 배지) — { key: count }
        try {
          const ld = (lres && lres.ok) ? await lres.json() : null;
          const lm = {};
          if (ld && typeof ld === "object") {
            Object.keys(ld).forEach(k => {
              const ent = ld[k];
              const cnt = (ent && typeof ent === "object") ? Number(ent.count) : Number(ent);
              if (cnt > 0) lm[k] = Math.floor(cnt);
            });
          }
          window._shelterLikes = lm;
        } catch (e) { window._shelterLikes = window._shelterLikes || {}; }
        // v606: 🐟 수족관 좋아요 수 — /aquarium_likes.json 도 같은 { key: { count, voters } } 스키마
        try {
          const ad = (ares && ares.ok) ? await ares.json() : null;
          const am = {};
          if (ad && typeof ad === "object") {
            Object.keys(ad).forEach(k => {
              const ent = ad[k];
              const cnt = (ent && typeof ent === "object") ? Number(ent.count) : Number(ent);
              if (cnt > 0) am[k] = Math.floor(cnt);
            });
          }
          window._aquariumLikes = am;
        } catch (e) { window._aquariumLikes = window._aquariumLikes || {}; }
      } else if (mode === "rp") {
        // v418: 🏆 미니게임 랭킹 — 퍼즐(기존) · 카드(최단 클리어) · 제로백(관리자만 fetch · 전부 평생 영구)
        const [sr, pr, pzr, cdr] = await Promise.all([
          fetch(`${base}/season_rp.json`, { cache: "no-store" }),
          fetch(`${base}/play_rp.json`, { cache: "no-store" }),
          fetch(`${base}/puzzle_ranks.json`, { cache: "no-store" }).catch(() => null),
          fetch(`${base}/cardflip_ranks.json`, { cache: "no-store" }).catch(() => null),
        ]);
        const sd = sr.ok ? await sr.json() : null;
        const pd = pr.ok ? await pr.json() : null;
        window._seasonRp = (sd && typeof sd === "object") ? sd : {};
        window._playRp = (pd && typeof pd === "object") ? pd : {};
        try {
          const pzd = (pzr && pzr.ok) ? await pzr.json() : null;
          if (pzd && typeof pzd === "object") window._puzzleRanks = Object.values(pzd).filter(Boolean);
        } catch (e) {}
        try {
          const cdd = (cdr && cdr.ok) ? await cdr.json() : null;
          window._cardRanks = (cdd && typeof cdd === "object") ? Object.values(cdd).filter(Boolean) : [];
        } catch (e) { window._cardRanks = window._cardRanks || []; }
        if (typeof isZerobackAdmin === "function" && isZerobackAdmin()) {
          try {
            const zr = await fetch(`${base}/zeroback_ranks.json`, { cache: "no-store" });
            const zd = zr.ok ? await zr.json() : null;
            window._zerobackRanks = (zd && typeof zd === "object") ? Object.values(zd).filter(Boolean) : [];
          } catch (e) { window._zerobackRanks = window._zerobackRanks || []; }
        } else {
          window._zerobackRanks = []; // v418: 비관리자는 제로백 랭킹을 아예 조회하지 않음
        }
      }
    } catch (e) {}
    renderRankList("rankList", window._lastRanks || []);
    renderRankList("resRankList", window._lastRanks || []);
  }
  function weeklyRpForRank(rank) {
    if (rank === 1) return 300;
    if (rank === 2) return 220;
    if (rank === 3) return 170;
    if (rank >= 4 && rank <= 10) return 130 - (rank - 4) * 10; // 130..70
    if (rank >= 11 && rank <= 30) return 60 - (rank - 11);     // 60..41
    if (rank >= 31 && rank <= 100) return Math.max(1, Math.round(35 - (rank - 31) * (34 / 69))); // 35..1
    return 0;
  }
  function rpTierInfo(rank, hard = false) {
    // v472: 🔥 하드 랭킹 탭에서는 모든 티어 앞에 [H] 표시 ([H]아이언 ~ [H]챌린저)
    const H = hard ? "[H]" : "";
    if (rank === 1)              return { key: "challenger", name: H + "챌린저",   nameEn: H + "Challenger", col: "#fb7185", bg: "rgba(244,63,94,0.22)", hard: !!hard };
    if (rank <= 3)               return { key: "master",     name: H + "마스터",   nameEn: H + "Master",     col: "#c084fc", bg: "rgba(192,132,252,0.20)", hard: !!hard };
    if (rank <= 10)              return { key: "diamond",    name: H + "다이아",   nameEn: H + "Diamond",    col: "#38bdf8", bg: "rgba(56,189,248,0.20)", hard: !!hard };
    if (rank <= 20)              return { key: "platinum",   name: H + "플래티넘", nameEn: H + "Platinum",   col: "#2dd4bf", bg: "rgba(45,212,191,0.18)", hard: !!hard };
    if (rank <= 40)              return { key: "gold",       name: H + "골드",     nameEn: H + "Gold",       col: "#facc15", bg: "rgba(250,204,21,0.18)", hard: !!hard };
    if (rank <= 60)              return { key: "silver",     name: H + "실버",     nameEn: H + "Silver",     col: "#cbd5e1", bg: "rgba(203,213,225,0.15)", hard: !!hard };
    if (rank <= 80)              return { key: "bronze",     name: H + "브론즈",   nameEn: H + "Bronze",     col: "#f59e0b", bg: "rgba(217,119,6,0.16)", hard: !!hard };
    return { key: "iron", name: H + "아이언", nameEn: H + "Iron", col: "#64748b", bg: "rgba(100,116,139,0.18)", hard: !!hard };
  }
  // === v491: 🤍 관리자 전용 흰색 GM 딱지 — 티어 딱지 자리에 같은 크기·여백으로 순백색 담백 표시 (왕관·이모지·네온·금빛 없음 · 일반 티어 딱지 100% 무변경 · v558: [GM] → GM 대괄호 제거) ===
  const RANK_ADMIN_BADGE_NICKS = ["관리자"];
  const RANK_GM_BADGE = { key: "gm", name: "GM", nameEn: "GM", col: "#ffffff", bg: "rgba(255,255,255,0.10)", gm: true }; // v558: 대괄호 제거 → GM
  function isRankAdminBadgeNick(nick) {
    const n = String(nick == null ? "" : nick).trim();
    if (!n) return false;
    return RANK_ADMIN_BADGE_NICKS.some(x => String(x).trim() === n);
  }
  // === v552: 공용 티어 딱지 HTML 헬퍼 — 채팅 · 일반/하드/집사/랭크/낚시 랭킹 · 내 주간바 · 상단바가 이 하나의 클래스(tier-badge)를 공유 ===
  //   등급별 발광/펄스/시머 효과는 ws-style.css 의 .tier-badge.tier-<key> 규칙이 담당 (색은 인라인 --tb-col / --tb-bg 변수 · 텍스트는 기존처럼 선명하게)
  function tierBadgeClass(tInfo, extra) {
    if (!tInfo) return "";
    const key = tInfo.gm ? "gm" : (tInfo.key || "iron");
    return "tier-badge tier-" + key + (extra ? " " + extra : "");
  }
  function tierBadgeHtml(tInfo, extra) {
    if (!tInfo) return "";
    const cls = tierBadgeClass(tInfo, extra);
    return `<span class="${cls}" style="--tb-col:${tInfo.col};--tb-bg:${tInfo.bg};border-color:${tInfo.col};background:${tInfo.bg};color:${tInfo.col};">${escHtml(rpTierDisp(tInfo))}</span>`;
  }
  // === v437: 공용 티어 헬퍼 — 이번 주 '일반' 랭킹 순위만으로 산정 (상단바·랭킹표·실시간 채팅 100% 동일) ===
  // (_seasonRp · 플레이시간 RP 미사용 · comparePlayRanks 정렬 후 닉네임 중복 제거 · 1..N → rpTierInfo(rank) · 미기록은 아이언)
  function getNormalWeekRanksForTier() {
    try {
      const wr = window._weeklyRanks && window._weeklyRanks.normal;
      if (Array.isArray(wr) && wr.length) return wr;
    } catch (e) {}
    try {
      if (normRankBoard(window._rankBoard) === "normal" && Array.isArray(window._lastRanks)) {
        const lr0 = window._lastRanks.filter(r => r && !rankIsHardEntry(r));
        if (lr0.length) return lr0;
      }
    } catch (e) {}
    // v555: 🚑 Firebase 주간 랭킹 도착 전/실패 시 localStorage 캐시(일반 보드) 폴백 — 로딩 중 전원 [아이언] 깜빡임 방지
    try {
      const lr = loadRanks("normal");
      if (Array.isArray(lr) && lr.length) { const nlr = lr.filter(r => r && !rankIsHardEntry(r)); if (nlr.length) return nlr; }
    } catch (e) {}
    return [];
  }
  function buildNormalTierMap() {
    const raw = getNormalWeekRanksForTier().slice().sort(comparePlayRanks);
    const seen = new Set();
    const map = {}; // nick -> { rank, info }
    let rk = 0;
    for (const r of raw) {
      const pn = (r && r.playerName ? String(r.playerName).trim() : "");
      if (!pn || pn === "익명" || seen.has(pn)) continue;
      seen.add(pn); rk++;
      if (rk > 100) break;
      map[pn] = { rank: rk, info: rpTierInfo(rk) };
    }
    return map;
  }
  function getRpTierForNick(nick) {
    const n = String(nick == null ? "" : nick).trim();
    if (!n || n === "익명" || n.toLowerCase() === "guest") return null;
    if (isRankAdminBadgeNick(n)) return RANK_GM_BADGE; // v491: 관리자 → 흰색 [GM] 딱지
    const m = buildNormalTierMap();
    return (m[n] && m[n].info) ? m[n].info : rpTierInfo(999); // 81위+ 또는 미기록 → 아이언
  }
  async function bumpPlayRp(nick, addSec) {
    try {
      const pn = String(nick || "").trim();
      const s = Math.floor(Number(addSec) || 0);
      if (!pn || pn === "익명" || s < 5) return;
      if (isRankExcludedNick(pn)) return; // v472: 요로시쿠(테섭) — 플레이 RP 랭킹 제출 차단
      const base = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app";
      const key = typeof safeNickKey === "function" ? safeNickKey(pn) : encodeURIComponent(pn).replace(/%/g, "_");
      const url = `${base}/play_rp/${key}.json`;
      let prev = 0;
      const r0 = await fetch(url, { cache: "no-store" });
      if (r0.ok) {
        const d0 = await r0.json();
        if (d0 && typeof d0 === "object") prev = Math.max(0, Math.floor(Number(d0.sec) || 0));
      }
      const next = { nick: pn, sec: prev + s, ts: Date.now() };
      const r1 = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      if (r1.ok) {
        window._playRp = Object.assign({}, window._playRp || {});
        window._playRp[key] = next;
        renderMyWeeklyBar();
      }
    } catch (e) {}
  }
  function addPlayRpToMap(map) {
    return; // Playtime RP removed per v244; tiers use pure skill/ranking RP only!
    const pr = window._playRp;
    if (!pr || typeof pr !== "object") return;
    for (const [k, v] of Object.entries(pr)) {
      if (!v || typeof v !== "object") continue;
      const pn = v.nick ? String(v.nick).trim() : k;
      if (!pn || pn === "익명") continue;
      const pt = Math.floor(Math.max(0, Number(v.sec) || 0) / 600);
      if (pt > 0) map[pn] = (Number(map[pn]) || 0) + pt;
    }
  }
  function getMyRpTier() {
    const myNick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
    if (!myNick || myNick === "익명") return rpTierInfo(999);
    if (isRankAdminBadgeNick(myNick)) return RANK_GM_BADGE; // v491: 관리자 → 흰색 [GM] 딱지
    // v535: 채팅·상단바·인게임 이름표의 티어 딱지는 항상 일반(normal · runMode !== "hard") 랭킹 기준 — 하드 기록은 섞지 않는다
    return getRpTierForNick(myNick) || rpTierInfo(999);
  }
  // v472: 🔥 하드 주간 랭킹 기준 [H] 티어 맵 (닉별 1..100위)
  function buildHardTierMap() {
    try {
      const wr = window._weeklyRanks && window._weeklyRanks.hard;
      const raw = (Array.isArray(wr) && wr.length) ? wr.slice().sort(comparePlayRanks) : [];
      const seen = new Set();
      const map = {};
      let rk = 0;
      for (const r of raw) {
        const pn = (r && r.playerName ? String(r.playerName).trim() : "");
        if (!pn || pn === "익명" || seen.has(pn)) continue;
        seen.add(pn); rk++;
        if (rk > 100) break;
        map[pn] = { rank: rk, info: rpTierInfo(rk, true) };
      }
      return map;
    } catch (e) { return {}; }
  }
  function renderMyWeeklyBar() {
    if (typeof refreshLobbyTopbar === "function") { try { refreshLobbyTopbar(); } catch (e) {} } // v426: topbar 닉네임 + RP 티어 배지 동기화
    const el = document.getElementById("myWeeklyBar");
    if (!el) return;
    const myNick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
    const ti = getMyRpTier();
    const badge = tierBadgeHtml(ti, "tier-badge--mine"); // v552: 공용 티어 딱지 헬퍼(등급별 발광 클래스 포함)
    if (!myNick || myNick === "익명") {
      el.innerHTML = `${badge}<span style="color:#94a3b8;font-weight:800;">Guest</span> · <span style="color:#94a3b8;">${T("닉네임 입력 시 랭킹·기록 표시", "Enter a nickname to show ranking & records")}</span>`;
      return;
    }
    const rawMain = (window._lastRanks || []).slice().sort(comparePlayRanks);
    const seen = new Set();
    let myRec = null, myRank = 0, rk = 0;
    const rpMap = Object.assign({}, window._seasonRp || {});
    for (const r of rawMain) {
      const pn = (r && r.playerName ? String(r.playerName).trim() : "");
      if (!pn || pn === "익명" || seen.has(pn)) continue;
      seen.add(pn); rk++;
      if (rk <= 100) rpMap[pn] = (Number(rpMap[pn]) || 0) + weeklyRpForRank(rk);
      if (pn === myNick) { myRec = r; myRank = rk; }
    }
    addPlayRpToMap(rpMap);
    const rpList = Object.entries(rpMap).map(([nick, pt]) => ({ nick, pt: Number(pt) || 0 })).filter(x => x.pt > 0).sort((a, b) => b.pt - a.pt);
    const rpIdx = rpList.findIndex(x => x.nick === myNick);
    const totalLine = `<div style="line-height:1.35;">${badge}<b style="color:#f8fafc;">${escHtml(myNick)}</b></div>`;
    const _wbKey2 = normRankBoard(window._rankBoard);
    const boardLabel = _wbKey2 === "ranked" ? T("랭크", "Ranked") : _wbKey2 === "kids" ? T("집사 모드", "Butler") : _wbKey2 === "hard" ? T("하드", "Hard") : _wbKey2 === "fishing" ? T("낚시", "Fishing") : T("일반", "Normal"); // v535: 메인·서브 서브탭 라벨 (일반 / 하드)
    if (_wbKey2 === "fishing") { // v534: 🎣 낚시 보드는 클리어·스테이지·총 낚시 성공 기준 표시
      const fList = (window._lastRanks || []).slice();
      const fi = fList.findIndex(r => String((r && r.playerName) || "").trim() === myNick);
      const fRec = fi >= 0 ? fList[fi] : null;
      const fLine = fRec
        ? (LANG === "en"
            ? `<div style="line-height:1.35;color:#cbd5e1;">Weekly ${boardLabel} <b style="color:#7dd3fc;">#${fi + 1}</b> · S${fishingRankStageOf(fRec)} · ${fishingRankCatchesOf(fRec)} catches${fishingRankClearOf(fRec) ? " · 👑" : ""}</div>`
            : `<div style="line-height:1.35;color:#cbd5e1;">주간 ${boardLabel} <b style="color:#7dd3fc;">#${fi + 1}위</b> · S${fishingRankStageOf(fRec)} · 총 ${fishingRankCatchesOf(fRec)}회${fishingRankClearOf(fRec) ? " · 👑" : ""}</div>`)
        : T(`<div style="line-height:1.35;color:#94a3b8;">주간 ${boardLabel} 기록 없음 (첫 도전 대기!)</div>`, `<div style="line-height:1.35;color:#94a3b8;">No weekly ${boardLabel} record yet (first run awaits!)</div>`);
      el.innerHTML = totalLine + fLine;
      return;
    }
    const _wkUnitEn = _wbKey2 === "kids" ? " fed" : " kills"; // v405: 자녀 모드 랭킹은 "마리"
    const _wkUnitKo = _wbKey2 === "kids" ? "마리" : "킬";
    const wkLine = myRec
      ? (LANG === "en"
          ? `<div style="line-height:1.35;color:#cbd5e1;">Weekly ${boardLabel} <b style="color:#7dd3fc;">#${myRank}</b> · ${fmtTime(myRec.time)} · ${myRec.kills}${_wkUnitEn} · Lv.${myRec.lv}</div>`
          : `<div style="line-height:1.35;color:#cbd5e1;">주간 ${boardLabel} <b style="color:#7dd3fc;">#${myRank}위</b> · ${fmtTime(myRec.time)} · ${myRec.kills}${_wkUnitKo} · Lv.${myRec.lv}</div>`)
      : T(`<div style="line-height:1.35;color:#94a3b8;">주간 ${boardLabel} 기록 없음 (첫 도전 대기!)</div>`, `<div style="line-height:1.35;color:#94a3b8;">No weekly ${boardLabel} record yet (first run awaits!)</div>`);
    el.innerHTML = totalLine + wkLine;
  }
  // Rank delta badges: ▲N (red), ▼N (blue), NEW! (gold) compared to previous local snapshot
  window._rankBaseCache = window._rankBaseCache || {};
  function getRankDeltaMap(mode, orderedNicks) {
    try {
      const nicks = orderedNicks.filter(n => n && n !== "익명" && n !== "Guest");
      if (!nicks.length) return {};
      const curMap = {};
      nicks.forEach((n, idx) => { if (curMap[n] === undefined) curMap[n] = idx; });
      if (!window._rankBaseCache[mode]) {
        const key = `ws_rank_prev_v1_${mode}`;
        let prev = null;
        try {
          const raw = localStorage.getItem(key);
          if (raw) prev = JSON.parse(raw);
        } catch (e) {}
        if (prev && prev.map && typeof prev.map === "object") {
          window._rankBaseCache[mode] = prev.map;
          // Refresh stored baseline only when previous snapshot is > 10 minutes old
          if (!prev.ts || (Date.now() - prev.ts) > 10 * 60 * 1000) {
            try { localStorage.setItem(key, JSON.stringify({ ts: Date.now(), map: curMap })); } catch (e) {}
          }
        } else {
          // First ever visit: store current ranking silently so it doesn't spam NEW!
          window._rankBaseCache[mode] = curMap;
          try { localStorage.setItem(key, JSON.stringify({ ts: Date.now(), map: curMap })); } catch (e) {}
        }
      }
      const base = window._rankBaseCache[mode] || {};
      const res = {};
      Object.keys(curMap).forEach(n => {
        if (base[n] === undefined) res[n] = { kind: "new" };
        else {
          const diff = base[n] - curMap[n];
          if (diff > 0) res[n] = { kind: "up", n: diff };
          else if (diff < 0) res[n] = { kind: "down", n: Math.abs(diff) };
        }
      });
      return res;
    } catch (e) { return {}; }
  }
  function rankDeltaHtml(delta) {
    if (!delta) return "";
    if (delta.kind === "new") return `<span style="color:#fde047;font-size:8.5px;font-weight:900;margin-left:3px;white-space:nowrap;">NEW!</span>`;
    if (delta.kind === "up") return `<span style="color:#f87171;font-size:8.5px;font-weight:900;margin-left:3px;white-space:nowrap;">▲${delta.n}</span>`;
    if (delta.kind === "down") return `<span style="color:#60a5fa;font-size:8.5px;font-weight:900;margin-left:3px;white-space:nowrap;">▼${delta.n}</span>`;
    return "";
  }
  // v375: 득템 출처 배지 — 저장된 원문(r.src / r.source)을 짧은 한글 태그로 정규화 (드랍 · 보물상자 · 합성 · 뽑기)
  function lootSrcTag(r) {
    const raw = String((r && (r.src || r.source || r.from || "")) || "").trim();
    if (!raw) return "";
    if (/보물|상자|슬롯|chest|slot/i.test(raw)) return "보물상자";
    if (/합성|synth/i.test(raw)) return "합성";
    if (/뽑기|가챠|gacha|pull/i.test(raw)) return "뽑기";
    if (/드랍|보스|필드|몹|drop|boss/i.test(raw)) return "드랍";
    return raw.slice(0, 6);
  }
  function lootSrcBadge(r) {
    const tag = lootSrcTag(r);
    if (!tag) return "";
    const tagDisp = lootSrcDisp(tag);
    const st = tag === "보물상자" ? { col: "#fde047", bd: "rgba(250,204,21,0.6)", bg: "rgba(120,53,15,0.55)" }
      : tag === "합성" ? { col: "#6ee7b7", bd: "rgba(52,211,153,0.6)", bg: "rgba(6,78,59,0.55)" }
      : tag === "뽑기" ? { col: "#d8b4fe", bd: "rgba(168,85,247,0.6)", bg: "rgba(59,7,100,0.55)" }
      : tag === "드랍" ? { col: "#e2e8f0", bd: "rgba(148,163,184,0.55)", bg: "rgba(51,65,85,0.6)" }
      : { col: "#cbd5e1", bd: "rgba(148,163,184,0.45)", bg: "rgba(30,41,59,0.6)" };
    return `<span style="display:inline-block;padding:0 4px;border-radius:5px;border:1px solid ${st.bd};background:${st.bg};color:${st.col};font-size:8px;font-weight:900;line-height:1.5;letter-spacing:-0.02em;white-space:nowrap;vertical-align:middle;">${escHtml(tagDisp)}</span>`;
  }
  // === v594: 🏆 로비 랭킹 상위 3위 기본 표시 + 더 보기 ▾ / 접기 ▴ 토글 (내부 스크롤 제거 · 전 탭 공통) ===
  // === v595: 펼침 상한 30위 — 더 보기 ▾ 로 펼쳐도 1~30위까지만 표시 (31위 이상은 항상 숨김 · 전 탭/결과화면 공통) ===
  const RANK_COLLAPSE_TOP = 3;
  const RANK_EXPAND_CAP = 30; // v595: 펼침 상한 (31위 이상 숨김)
  let _rankListExpanded = false;
  function resetRankListCollapse() { _rankListExpanded = false; }
  function toggleRankListCollapse() { _rankListExpanded = !_rankListExpanded; return _rankListExpanded; }
  function isRankListExpanded() { return !!_rankListExpanded; }
  function rankListNeedsMoreToggle(total) { return (Number(total) || 0) > RANK_COLLAPSE_TOP; }
  function rankListVisibleCount(total, expanded) {
    const n = Math.max(0, Math.floor(Number(total) || 0));
    return expanded ? Math.min(n, RANK_EXPAND_CAP) : Math.min(n, RANK_COLLAPSE_TOP); // v595: 접힘 3위 · 펼침 최대 30위
  }
  function rankListToggleText(expanded, lang) {
    const en = (lang === "en" || lang === "ko") ? (lang === "en") : (typeof LANG !== "undefined" && LANG === "en");
    return expanded ? (en ? "Show less ▴" : "접기 ▴") : (en ? "Show more ▾" : "더 보기 ▾");
  }
  function rankListRowExtraClass(index, expanded) {
    if (index < RANK_COLLAPSE_TOP) return "";
    if (index >= RANK_EXPAND_CAP) return "rank-row-extra rank-row-over"; // v595: 31위 이상은 펼쳐도 숨김
    return "rank-row-extra" + (expanded ? " rank-row-extra-open" : "");
  }
  function applyRankListCollapse(id) {
    if (id !== "rankList" && id !== "resRankList") return;
    const el = document.getElementById(id);
    if (!el) return;
    const oldBtn = el.querySelector ? el.querySelector("[data-rank-more-toggle]") : null;
    if (oldBtn && oldBtn.remove) oldBtn.remove();
    const kids = (el.children && el.children.length) ? Array.prototype.slice.call(el.children) : [];
    const rows = kids.filter(n => n && n.classList && n.classList.contains("rank-row") && !n.classList.contains("empty"));
    for (let i = 0; i < rows.length; i++) {
      const extra = i >= RANK_COLLAPSE_TOP;
      const over = i >= RANK_EXPAND_CAP; // v595: 31위 이상 — 펼침 상태여도 항상 숨김
      rows[i].classList.toggle("rank-row-extra", extra);
      rows[i].classList.toggle("rank-row-over", over);
      rows[i].classList.toggle("rank-row-extra-open", extra && !over && _rankListExpanded);
    }
    if (!rankListNeedsMoreToggle(rows.length)) return;
    if (typeof document.createElement !== "function") return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "rank-more-toggle";
    btn.setAttribute("data-rank-more-toggle", "1");
    btn.setAttribute("aria-expanded", _rankListExpanded ? "true" : "false");
    btn.textContent = rankListToggleText(_rankListExpanded);
    btn.addEventListener("click", () => {
      toggleRankListCollapse();
      try { applyRankListCollapse("rankList"); } catch (e) {}
      try { applyRankListCollapse("resRankList"); } catch (e) {}
    });
    el.appendChild(btn);
  }
  function renderRankList(id, rawList) {
    const r = renderRankListInner(id, rawList);
    try { applyRankListCollapse(id); } catch (e) {}
    return r;
  }
  function renderRankListInner(id, rawList) {
    const mode = window._rankMode || "main";
    if (Array.isArray(rawList) && (mode === "main" || mode === "sub")) {
      window._lastRanks = rawList;
      window._weeklyRanks = window._weeklyRanks || { normal: [], ranked: [], kids: [], hard: [], fishing: [] };
      // v534: 정규 보드 캐시(_weeklyRanks)는 syncGlobalRanks/saveRank 가 관리 — 서브탭 필터 목록으로 덮어쓰지 않음
    }
    if (typeof renderMyWeeklyBar === "function") renderMyWeeklyBar();
    if (typeof updateRankBoardTabsUI === "function") updateRankBoardTabsUI();
    try { if (id === "rankList" && typeof renderChatList === "function") renderChatList(); } catch (e) {} // v437: 주간 일반 랭킹 갱신 시 채팅 티어 배지 즉시 동기화
    document.querySelectorAll("[data-rank-tabs] button[data-rm]").forEach(btn => {
      const active = btn.getAttribute("data-rm") === mode;
      // v426: royal navy + gold ranking tab palette (matches lobby mockup)
      btn.style.borderColor = active ? "#fbbf24" : "rgba(148,163,184,0.22)";
      btn.style.background = active ? "rgba(245,158,11,0.18)" : "rgba(5,9,20,0.85)";
      btn.style.color = active ? "#fde68a" : "#94a3b8";
    });
    // v427: 미니게임 서브탭(퍼즐·카드·제로백)을 종합의 일반·랭크·자녀와 같은 서브바 자리·스타일로 동기화
    if (typeof zbSyncMiniRankTabsUI === "function") { try { zbSyncMiniRankTabsUI(); } catch (e) {} }
    const el = document.getElementById(id);
    if (!el) return;
    if (mode === "rp") {
      // v418: 🏆 미니게임 랭킹 (🧩 퍼즐 · 🃏 카드 · 🏎️ 제로백[관리자 전용]) — zbRenderMiniRank 로 위임
      if (typeof zbRenderMiniRank === "function") zbRenderMiniRank(el);
      return;
    }
    if (mode === "loot") {
      const lr = (window._lootRanks || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
      if (!lr.length) { el.innerHTML = `<div class="rank-row empty" style="justify-content:center;color:#94a3b8;">${T("아직 전설+ 득템 기록이 없어요!", "No legendary+ loot yet!")}</div>`; return; }
      const fmtLootTime = (ts) => {
        if (!ts) return "-";
        const dt = new Date(Number(ts));
        const mm = String(dt.getMonth() + 1).padStart(2, "0");
        const dd = String(dt.getDate()).padStart(2, "0");
        const hh = String(dt.getHours()).padStart(2, "0");
        const mi = String(dt.getMinutes()).padStart(2, "0");
        return `${mm}/${dd} ${hh}:${mi}`;
      };
      el.innerHTML = lr.slice(0, 50).map((r) => {
        const isDia = /💎|다이아/.test(String(r.slotName || ""));
        const _tierIdx = (typeof TU_TIERS !== "undefined" && TU_TIERS[r.tier]) ? r.tier : 4;
        const tCol = isDia ? "#38bdf8" : ((typeof TU_TIERS !== "undefined" && TU_TIERS[_tierIdx]) ? TU_TIERS[_tierIdx].color : "#c084fc");
        const tName = isDia ? T("다이아", "Diamond") : tuTierDisp(_tierIdx);
        const srcBadge = lootSrcBadge(r);
        return `<div class="rank-row" style="grid-template-columns:auto 1fr auto;gap:6px;">
          <span style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;"><span style="color:#94a3b8;font-size:9.5px;font-weight:700;white-space:nowrap;">${fmtLootTime(r.ts)}</span>${srcBadge}</span>
          <span style="color:#f8fafc;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(r.nick || "익명")}</span>
          <span style="color:${tCol};font-weight:900;font-size:10.5px;white-space:nowrap;max-width:150px;overflow:hidden;text-overflow:ellipsis;">[${tName}] ${escHtml(r.slotName || "")}</span>
        </div>`;
      }).join("");
      return;
    }
    if (mode === "gear") {
      const gr = window._gearRanks || [];
      if (!gr.length) { el.innerHTML = `<div class="rank-row empty" style="justify-content:center;color:#94a3b8;">${T("아직 착용 장비 랭킹이 없어요!", "No gear ranking yet!")}</div>`; return; }
      const dMap = getRankDeltaMap("gear", gr.slice(0, 50).map(x => (x.nick || "").trim()));
      el.innerHTML = gr.slice(0, 50).map((r, i) => {
        const med = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : String(i + 1);
        const tObj = (typeof TU_TIERS !== "undefined" && TU_TIERS[r.topTier]) ? TU_TIERS[r.topTier] : { color: "#cbd5e1" };
        const rn = (r.nick || "").trim();
        return `<div class="rank-row" style="grid-template-columns:28px 1fr auto;">
          <span class="rank-num">${med}</span>
          <span style="color:#f8fafc;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(rn || "익명")}${rankDeltaHtml(dMap[rn])}</span>
          <span style="color:${tObj.color};font-weight:900;font-size:10.5px;">${T(`${Number(r.score || 0).toLocaleString()}점`, `${Number(r.score || 0).toLocaleString()} pts`)}</span>
        </div>`;
      }).join("");
      return;
    }
    if (mode === "skin") {
      const mr = window._skinRanks || [];
      if (!mr.length) { el.innerHTML = `<div class="rank-row empty" style="justify-content:center;color:#94a3b8;">${T("아직 컬렉션 랭킹이 없어요!", "No collection ranking yet!")}</div>`; return; }
      const dMap = getRankDeltaMap("skin", mr.slice(0, 50).map(x => (x.nick || "").trim()));
      const likesMap = (window._shelterLikes && typeof window._shelterLikes === "object") ? window._shelterLikes : {};
      const aqLikesMap = (window._aquariumLikes && typeof window._aquariumLikes === "object") ? window._aquariumLikes : {}; // v606: 🐟 수족관 좋아요 합산
      el.innerHTML = mr.slice(0, 50).map((r, i) => {
        const med = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : String(i + 1);
        const rn = (r.nick || "").trim();
        const c = normCollectionRank(r) || { score: 0, skins: 0, cats: 0, catItems: 0, fish: 0, aqItems: 0 };
        const cFish = Math.max(0, Math.floor(Number(c.fish) || 0)); // v532: 🐟 물고기
        const cAqItems = Math.max(0, Math.floor(Number(c.aqItems) || 0)); // v532: 🏺 수족관 장식
        // v532: 컬렉션 랭킹 초간결 아이콘 표기 — 👕 스킨 · 🐱 고양이(+용품) · 🐟 물고기(+수족관 장식)
        // 추후 서재 오픈 시 📚 책 권수(books)를 같은 배열 끝에 이어 붙인다 (미오픈 동안 0은 숨김)
        const _colBooks = 0; // TODO(서재): 책 보유 수 연결 시 교체
        const _colIcons = [`👕${c.skins}`, `🐱${c.cats + c.catItems}`, `🐟${cFish + cAqItems}`].concat(_colBooks > 0 ? [`📚${_colBooks}`] : []);
        const _colIconText = _colIcons.join(" ");
        const _colIconTitle = T(`스킨 ${c.skins} / 고양이 ${c.cats + c.catItems} / 물고기 ${cFish + cAqItems}`, `Skins ${c.skins} / Cats ${c.cats + c.catItems} / Fish ${cFish + cAqItems}`);
        const sk = rn ? safeNickKey(rn) : "";
        const likeCnt = rn ? Math.max(0, Math.floor(Number(likesMap[sk]) || 0) + Math.floor(Number(aqLikesMap[sk]) || 0)) : 0; // v606: 고양이방 ❤️ + 수족관 ❤️ 합산
        const likeBadge = likeCnt > 0 ? ` <span style="color:#f472b6;font-size:9px;font-weight:900;white-space:nowrap;">❤️ ${likeCnt}</span>` : "";
        const visitAttr = rn ? ` data-visit-nick="${escHtml(rn)}"` : "";
        const visitBtn = rn ? `<button type="button" data-visit-nick="${escHtml(rn)}" style="font:inherit;padding:3px 5px;border-radius:6px;border:1px solid rgba(196,181,253,0.65);background:rgba(30,27,75,0.8);color:#ddd6fe;font-size:9px;font-weight:900;cursor:pointer;white-space:nowrap;">${T("🏠 구경", "🏠 Visit Room")}</button>` : "";
        return `<div class="rank-row"${visitAttr} style="grid-template-columns:28px 1fr auto auto;gap:4px;align-items:center;cursor:${rn ? "pointer" : "default"};" title="${rn ? escHtml(rn) + T("님의 고양이방 구경하기", "'s Cat Room") : ""}">
          <span class="rank-num">${med}</span>
          <span style="color:#f8fafc;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escHtml(rn || "익명")}${likeBadge}${rankDeltaHtml(dMap[rn])}</span>
          <span style="color:#f472b6;font-weight:900;font-size:10.5px;text-align:right;line-height:1.2;white-space:nowrap;"><b style="color:#fde68a;font-size:11.5px;">${T(`${c.score}점`, `${c.score} pts`)}</b> <span title="${escHtml(_colIconTitle)}" style="color:#cbd5e1;font-size:9.5px;font-weight:800;white-space:nowrap;">${_colIconText}</span></span>
          ${visitBtn}
        </div>`;
      }).join("");
      return;
    }
    if ((mode === "sub" || mode === "fishing") && rankDisplayBoard(window._rankBoard) === "fishing") { // v533/v534: 서브 → 🎣 낚시 랭킹 — 클리어 → 스테이지 → 총 낚시 성공 많은 순 · S1~S7 / 👑 S7 배지
      el.innerHTML = fishingRankListHtml(rawList || [], id);
      return;
    }
    const rawMain = (rawList || []).slice().sort(comparePlayRanks);
    const seenNick = new Set();
    const list = [];
    for (const r of rawMain) {
      const pn = (r && r.playerName ? String(r.playerName).trim() : "");
      if (pn && pn !== "익명") {
        if (seenNick.has(pn)) continue;
        seenNick.add(pn);
      }
      list.push(r);
    }
    const rows = [];
    const total = Math.min(100, list.length); // v427: 미기록 빈줄(최소 5줄) 채우기 제거 — 기록이 적으면 있는 만큼만, 없으면 안내 한 줄
    // v440: 티어 배지 — 현재 표시 중인 탭(일반·랭크·집사) 보드의 자체 순위(i+1) 기준 (상단바·채팅은 이번 주 일반 순위 유지)
    const _rkB = rankDisplayBoard(window._rankBoard);
    window._rankEntries = window._rankEntries || {}; // v563: 🔍 행 클릭 → 그 판 정보 구경하기 (표시 목록 저장)
    window._rankEntries[id] = { board: _rkB, list: list.slice(0, total) };
    const mainDMap = getRankDeltaMap(_rkB === "ranked" ? "main_ranked" : _rkB === "kids" ? "main_kids" : _rkB === "hard" ? "main_hard" : "main", list.slice(0, 100).map(x => (x && x.playerName ? String(x.playerName).trim() : "")));
    if (!total) {
      el.innerHTML = `<div class="rank-row empty" style="justify-content:center;color:#94a3b8;">${T("아직 랭킹 기록이 없어요!", "No ranking records yet!")}</div>`;
      return;
    }
    for (let i = 0; i < total; i++) {
      const r = list[i];
      if (r) {
        const _rawCn = r.charName || "분주한도서관";
        const cn = escHtml(charNameFromRaw(_rawCn, r.charId)); // v571: 부제에 고유 스킬명 대신 캐릭터 이름 표시 (KO/EN)
        const rawPn = (r.playerName || "").trim();
        const isGuest = !rawPn || rawPn === "익명";
        const pn = isGuest ? "Guest" : escHtml(rawPn);
        const bObj = r.bootId ? BOOT_LIST.find(b => b.id === r.bootId) : null;
        const _bNameDisp = r.bootName ? (() => { const bf = BOOT_LIST.find(x => x.name === r.bootName); return bf ? bootNameDisp(bf) : r.bootName; })() : "";
        const bTag = bObj
          ? `<span style="display:inline-flex;align-items:center;gap:2px;color:${bObj.col};font-size:9.5px;font-weight:700;margin-left:4px;"><img src="${bObj.img}" alt="" style="width:13px;height:13px;border-radius:3px;object-fit:cover;image-rendering:pixelated;display:inline-block;" />${escHtml(bootNameDisp(bObj))}</span>`
          : (r.bootName ? `<span style="color:#cbd5e1;font-size:9.5px;margin-left:4px;">${escHtml(_bNameDisp)}</span>` : "");
        const _isHardBoard = _rkB === "hard"; // v519: 하드 전용 탭 제거 → 일반 통합에서는 false (8-14 항목은 스테이지 배지로 구분)
        const _tInfo = isGuest ? null : (isRankAdminBadgeNick(rawPn) ? RANK_GM_BADGE : rpTierInfo(i + 1, _isHardBoard)); // v491: 관리자 → 흰색 [GM]
        const _tBadge = tierBadgeHtml(_tInfo); // v552: 공용 티어 딱지 헬퍼(등급별 발광 클래스 포함)
        const _stageBadge = stageBadgeHtml(r); // v519: 전 모드(일반·랭크·집사) 스테이지 배지 — S1~S7 · ★ S7 · 🔥 S8~S14 · 👑 S14
        const topLine = `<span style="display:flex;align-items:center;min-width:0;white-space:nowrap;line-height:15px;color:${isGuest ? "#94a3b8" : "#f8fafc"};font-weight:${isGuest ? "800" : "900"};">${_tBadge}<span class="rank-nick" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${pn}${isGuest ? "" : rankDeltaHtml(mainDMap[rawPn])}</span>${_stageBadge}</span>`;
        // v366: 랭킹 행에서 보스 처치 배지 제거 (정렬은 comparePlayRanks 유지)
        const subLine = `<div style="display:flex;align-items:center;flex-wrap:wrap;gap:2px;line-height:1.15;margin-top:1px;"><span style="color:#38bdf8;font-size:9.5px;font-weight:700;">${cn}</span>${bTag}<span class="rank-detail-eye" aria-hidden="true">🔍</span></div>`;
        const rankBadge = `${i + 1}`;
        const _kIdxKids = _rkB === "kids"; // v405: 자녀 모드 랭킹은 "마리" (EN: fed)
        const _kIdxTxt = _kIdxKids ? T(`${r.kills}마리`, `${r.kills} fed`) : T(`${r.kills}킬`, `${r.kills} kills`);
        rows.push(`<div class="rank-row rank-row-detail" data-rank-detail="1" data-rank-list="${escHtml(id)}" data-rank-i="${i}"><span class="rank-num">${rankBadge}</span><span class="rank-char" style="display:flex;flex-direction:column;line-height:1.15;">${topLine}${subLine}</span><span class="rank-time">${fmtTime(r.time)}</span><span class="rank-kill">${_kIdxTxt}</span><span class="rank-lv">Lv.${r.lv}</span></div>`);
      }
    }
    el.innerHTML = rows.join("");
  }
  // === v563: 🔍 랭킹 그 판 정보 구경하기 — 랭킹 행을 누르면 그 판의 날짜·스탯·스킬·가호·장비를 모달로 표시 ===
  //   · 모든 보드(일반·하드·랭크·집사·낚시) 공용 · 기존 옛 기록은 ts 날짜 + 안내 문구 · 새 기록(v563+)은 snap 상세 빌드
  const RANK_DETAIL_MODES = {
    normal:  { ko: "일반", en: "Normal",  ico: "⚔️" },
    hard:    { ko: "하드", en: "Hard",    ico: "🔥" },
    ranked:  { ko: "랭크", en: "Ranked",  ico: "🏅" },
    kids:    { ko: "집사", en: "Butler",  ico: "🐾" },
    fishing: { ko: "낚시", en: "Fishing", ico: "🎣" },
  };
  const RANK_DETAIL_RODS = {
    motor:    { ko: "전동 낚싯대",   en: "Electric Rod",  ico: "🔋" },
    delicate: { ko: "섬세한 낚싯대", en: "Delicate Rod",  ico: "🪶" },
    light:    { ko: "가벼운 낚싯대", en: "Light Rod",     ico: "🪁" },
    coupang:  { ko: "쿠팡 낚싯대",   en: "Coupang Rod",   ico: "🛒" },
  };
  const RANK_DETAIL_FISH_SKILLS = {
    acc:  { ko: "섬세한 낚시",   en: "Delicate Fishing", ico: "🎯" },
    spd:  { ko: "재빠른 낚시",   en: "Quick Fishing",    ico: "💨" },
    move: { ko: "보트 엔진 강화", en: "Boat Engine",     ico: "🚤" },
  };
  const RANK_DETAIL_BAIT_TIERS = [
    { ko: "일반", en: "Common" }, { ko: "고급", en: "Uncommon" }, { ko: "희귀", en: "Rare" }, { ko: "영웅", en: "Epic" },
    { ko: "전설", en: "Legendary" }, { ko: "신화", en: "Mythic" }, { ko: "유일", en: "Unique" },
  ];
  const RANK_DETAIL_TALI = {
    acc:   { ko: "마법 명중", en: "Accuracy" },
    spd:   { ko: "시전 속도", en: "Cast Speed" },
    move:  { ko: "이동 속도", en: "Move Speed" },
    evade: { ko: "회피 확률", en: "Evade" },
  };
  const RANK_DETAIL_BLESS = {
    d: { ko: "파괴의 가호",   en: "Blessing of Destruction", col: "#7dd3fc" },
    j: { ko: "심판의 가호",   en: "Blessing of Judgment",    col: "#e9d5ff" },
    i: { ko: "환영의 가호",   en: "Blessing of Illusion",    col: "#86efac" },
    v: { ko: "공허의 가호",   en: "Blessing of the Void",    col: "#d8b4fe" },
    c: { ko: "고양이의 가호", en: "Blessing of the Cat",     col: "#f9a8d4" },
    g: { ko: "황금의 가호",   en: "Blessing of Gold",        col: "#fde047" },
    f: { ko: "낚시꾼의 가호", en: "Blessing of the Fisher",  col: "#67e8f9" },
  };
  // ts → KST "YYYY-MM-DD HH:MM" (시간대 독립 계산 · 옛 기록에도 ts 가 있으면 그대로 표시)
  function fmtRankTsKst(ts) {
    const n = Number(ts);
    if (!Number.isFinite(n) || n <= 0) return "-";
    const d = new Date(n + 9 * 3600 * 1000);
    const p2 = v => String(v).padStart(2, "0");
    return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
  }
  function rankDetailNumStr(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return "";
    return String(Math.round(n * 10) / 10);
  }
  function rankDetailIntStr(v) {
    const n = Math.max(0, Math.round(Number(v) || 0));
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function rankDetailBoardOf(entry, board) {
    const b = normRankBoard(board || window._rankBoard || "normal");
    if (RANK_DETAIL_MODES[b]) return b;
    const rm = (entry && entry.runMode) ? normRankBoard(entry.runMode) : "";
    return RANK_DETAIL_MODES[rm] ? rm : "normal";
  }
  function rankDetailSkillName(id, board, charId) {
    if (board === "kids" && typeof KIDS_SKILL_META !== "undefined" && KIDS_SKILL_META[id]) return LANG === "en" ? KIDS_SKILL_META[id].en : KIDS_SKILL_META[id].name;
    if (charId === "paladin" && typeof PALADIN_SKILL_META !== "undefined" && PALADIN_SKILL_META[id]) return LANG === "en" ? PALADIN_SKILL_META[id].en : PALADIN_SKILL_META[id].name;
    if (charId === "nok" && typeof NOK_SKILL_META !== "undefined" && NOK_SKILL_META[id]) return LANG === "en" ? NOK_SKILL_META[id].en : NOK_SKILL_META[id].name; // v586: 🪶 녹 전용 스킬명
    const u = (typeof UPGRADES !== "undefined") ? UPGRADES.find(x => x.id === id) : null;
    if (u) return LANG === "en" ? (UPG_EN[id] || u.name) : u.name;
    return String(id);
  }
  function buildRankDetailHtml(entry, rank, board) {
    const e = (entry && typeof entry === "object") ? entry : {};
    const b = rankDetailBoardOf(e, board);
    const isFishing = b === "fishing";
    const isKids = b === "kids";
    const rk = Math.max(1, Math.floor(Number(rank) || 1));
    const rawPn = String(e.playerName == null ? "" : e.playerName).trim();
    const isGuest = !rawPn || rawPn === "익명";
    const pnDisp = isGuest ? "Guest" : escHtml(rawPn);
    const tInfo = isGuest ? null : (isRankAdminBadgeNick(rawPn) ? RANK_GM_BADGE : rpTierInfo(rk, b === "hard"));
    const tBadge = tierBadgeHtml(tInfo);
    const modeDef = RANK_DETAIL_MODES[b] || RANK_DETAIL_MODES.normal;
    const clear = isFishing ? fishingRankClearOf(e) : !!(e.clear === 1 || e.clear === true || e.clear === "1" || e.cleared === true || e.cleared === 1);
    const modeChip = `<span class="rd-chip rd-mode">${modeDef.ico} ${escHtml(T(modeDef.ko, modeDef.en))}</span>`;
    const statusChip = isFishing
      ? (clear ? `<span class="rd-chip rd-status rd-win">🏆 ${T("시조의 물고기 처치", "Ancestor Fish defeated")}</span>` : `<span class="rd-chip rd-status rd-lose">🎣 ${T("낚시 종료", "Fishing Over")}</span>`)
      : (clear ? `<span class="rd-chip rd-status rd-win">🏆 ${T("클리어", "Clear")}</span>` : `<span class="rd-chip rd-status rd-lose">💀 ${T("게임 오버", "Game Over")}</span>`);
    const stageBadge = isFishing ? fishingStageBadgeHtml(e) : stageBadgeHtml(e);
    const snap = (e.snap && typeof e.snap === "object") ? e.snap : null;

    const head = `<div class="rd-head">
      <div class="rd-rank">#${rk}</div>
      <div class="rd-who">
        <div class="rd-name-row">${tBadge}<span class="rd-name">${pnDisp}</span></div>
        <div class="rd-tags">${modeChip}${statusChip}${stageBadge}</div>
      </div>
    </div>
    <div class="rd-date">🕒 ${escHtml(fmtRankTsKst(e.ts))} <span class="rd-kst">KST</span></div>`;

    const rows = [];
    const addRow = (k, v) => { if (v !== "" && v != null) rows.push(`<div class="rd-row"><span class="rd-k">${k}</span><span class="rd-v">${v}</span></div>`); };
    const cid = (typeof e.charId === "string" && CHARS.some(c => c.id === e.charId)) ? e.charId : (isFishing ? "paladin" : "");
    const chObj = cid ? CHARS.find(c => c.id === cid) : null;
    const sid = (typeof e.skinId === "string" && e.skinId) ? e.skinId : (isFishing ? "fishing" : "default");
    const skObj = cid ? (SKINS[cid] || []).find(s => s.id === sid) : null;
    const skinDisp = skObj ? ((LANG === "en" && skObj.nameEn) ? skObj.nameEn : skObj.name) : "";
    const charDisp = chObj ? charNameDisp(chObj) : (typeof e.charName === "string" ? (LANG === "en" ? charSigFromRaw(e.charName) : e.charName) : "");
    addRow("🧙 " + T("캐릭터", "Hero"), escHtml([charDisp, skinDisp].filter(Boolean).join(" · ")));

    if (!isFishing) {
      let equipLine = "";
      if (isKids) {
        const cd = (typeof e.bootId === "string" && e.bootId) ? kidsChuruDef(e.bootId) : null;
        equipLine = cd ? churuDisp(cd).name : (typeof e.bootName === "string" ? e.bootName : "");
        addRow("🍢 " + T("츄르", "Churu"), escHtml(equipLine));
      } else {
        const bObj = (typeof e.bootId === "string" && e.bootId) ? BOOT_LIST.find(x => x.id === e.bootId) : null;
        if (bObj) equipLine = bootNameDisp(bObj);
        else if (typeof e.bootName === "string" && e.bootName) {
          const bf = BOOT_LIST.find(x => x.name === e.bootName);
          equipLine = bf ? bootNameDisp(bf) : e.bootName;
        }
        addRow("👟 " + T("장화", "Boots"), escHtml(equipLine));
      }
      addRow("⏱️ " + T("생존 시간", "Survived"), escHtml(fmtTime(Number(e.time) || 0)));
      const kv = Math.max(0, Math.floor(Number(e.kills) || 0));
      addRow("💀 " + (isKids ? T("배부른 고양이", "Fed") : T("처치 수", "Kills")), escHtml(isKids ? T(`${kv}마리`, `${kv} fed`) : T(`${kv}킬`, `${kv} kills`)));
      addRow("⭐ " + T("최종 레벨", "Level"), escHtml(`Lv.${Math.max(1, Math.floor(Number(e.lv) || 1))}`));
      const bk = Math.max(0, Math.floor(Number(e.bossKills) || 0));
      const lbt = Number(e.lastBossTime) || 0;
      if (Number(e.clear) === 1) {
        // v564: 클리어 기록은 최종 보스 클리어 시간(실제 클리어 타임)을 표시 — 중간보스 lastBossTime 아님
        addRow("👑 " + T("최종 보스 클리어", "Final Boss Clear"), escHtml(fmtTime(Number(e.time) || 0)));
      } else {
        let bossTxt = `${bk}`;
        if (bk > 0 && lbt > 0) bossTxt += ` · ${T("마지막 ", "last ")}${fmtTime(lbt)}`;
        addRow("👑 " + T("중간보스 처치", "Mid-bosses"), escHtml(bossTxt));
      }
    } else {
      const rodDef = (snap && snap.rod) ? RANK_DETAIL_RODS[snap.rod] : null;
      if (rodDef) addRow("🎣 " + T("낚싯대", "Rod"), escHtml(`${rodDef.ico} ${LANG === "en" ? rodDef.en : rodDef.ko}`));
      addRow("🌊 " + T("도달 스테이지", "Stage reached"), escHtml(`S${fishingRankStageOf(e)} / 7`));
      const tc = fishingRankCatchesOf(e);
      addRow("🎣 " + T("총 낚시", "Total catches"), escHtml(T(`${tc}회`, `${tc}`)));
      addRow("📘 " + T("스킬북", "Skill books"), escHtml(T(`${Math.max(0, Math.floor(Number(e.books) || 0))}권`, `${Math.max(0, Math.floor(Number(e.books) || 0))}`)));
      addRow("📙 " + T("황금 스킬북", "Golden books"), escHtml(String(Math.max(0, Math.floor(Number(e.golden) || 0)))));
      if (snap && Number(snap.time) > 0) addRow("⏱️ " + T("플레이 시간", "Play time"), escHtml(fmtTime(Number(snap.time) || 0)));
    }
    if (snap && snap.gold != null && Number.isFinite(Number(snap.gold))) {
      addRow("💰 " + T("획득 골드", "Gold earned"), `<b style="color:#fde047;">+${escHtml(rankDetailIntStr(snap.gold))}G</b>`);
    }
    const coreCard = `<div class="rd-card-box">${rows.join("")}</div>`;

    const secs = [];
    if (snap) {
      if (isFishing) {
        const chips = [];
        const sk = (snap.skills && typeof snap.skills === "object") ? snap.skills : {};
        ["acc", "spd", "move"].forEach(k => {
          const lv = Math.floor(Number(sk[k]) || 0);
          if (lv > 0) { const d = RANK_DETAIL_FISH_SKILLS[k]; chips.push(`<span class="rd-tag rd-skill">${d.ico} ${escHtml(LANG === "en" ? d.en : d.ko)} <b>Lv.${lv}</b></span>`); }
        });
        const bt = Math.max(0, Math.min(6, Math.floor(Number(snap.bait) || 0)));
        const btd = RANK_DETAIL_BAIT_TIERS[bt];
        if (bt > 0 && btd) chips.push(`<span class="rd-tag rd-bait">🍤 ${escHtml(T(`떡밥 [${btd.ko}]`, `Chum [${btd.en}]`))}</span>`);
        if (chips.length) secs.push(`<div class="rd-sec"><div class="rd-sec-t">✨ ${T("낚시 스킬", "Fishing Skills")}</div><div class="rd-tags-wrap">${chips.join("")}</div></div>`);
        const dr = (snap.drops && typeof snap.drops === "object") ? snap.drops : null;
        if (dr) {
          const dch = [];
          dch.push(`<span class="rd-tag rd-drop">🐟 ${T("물고기", "Fish")} <b>${Math.max(0, Math.floor(Number(dr.fish) || 0))}</b></span>`);
          dch.push(`<span class="rd-tag rd-drop">🏺 ${T("장식", "Decor")} <b>${Math.max(0, Math.floor(Number(dr.deco) || 0))}</b></span>`);
          dch.push(`<span class="rd-tag rd-drop">🎲 ${T("주사위", "Dice")} <b>${Math.max(0, Math.floor(Number(dr.dice) || 0))}</b></span>`);
          secs.push(`<div class="rd-sec"><div class="rd-sec-t">🎁 ${T("드랍 요약", "Drops")}</div><div class="rd-tags-wrap">${dch.join("")}</div></div>`);
        }
      } else {
        const st = (snap.stats && typeof snap.stats === "object") ? snap.stats : null;
        if (st) {
          const tiles = [];
          const addTile = (labelKo, labelEn, key, unit) => {
            if (st[key] == null || !Number.isFinite(Number(st[key]))) return;
            tiles.push(`<div class="rd-stat"><span class="rd-stat-k">${escHtml(T(labelKo, labelEn))}</span><b class="rd-stat-v">${escHtml(rankDetailNumStr(st[key]) + unit)}</b></div>`);
          };
          addTile("최대 HP", "Max HP", "maxHp", "");
          addTile("즉사율", "Insta-Kill", "ohko", "%");
          addTile("시속", "Cast Speed", "cast", "%");
          addTile("이속", "Move Speed", "move", "%");
          addTile("회피", "Evade", "evade", "%");
          addTile("무효", "Negate", "block", "%");
          addTile("감뎀", "Dmg Reduce", "dr", "%");
          if (tiles.length) secs.push(`<div class="rd-sec"><div class="rd-sec-t">📊 ${T("최종 스탯", "Final Stats")}</div><div class="rd-stats">${tiles.join("")}</div></div>`);
        }
        const upgObj = (snap.upg && typeof snap.upg === "object") ? snap.upg : {};
        const upgArr = Object.keys(upgObj).filter(k => Number(upgObj[k]) > 0).sort((a, c) => (Number(upgObj[c]) - Number(upgObj[a])) || String(a).localeCompare(String(c)));
        if (upgArr.length) {
          const chips = upgArr.map(k => `<span class="rd-tag rd-skill">${escHtml(rankDetailSkillName(k, b, cid))} <b>Lv.${Math.floor(Number(upgObj[k]) || 0)}</b></span>`);
          secs.push(`<div class="rd-sec"><div class="rd-sec-t">✨ ${T("스킬", "Skills")}</div><div class="rd-tags-wrap">${chips.join("")}</div></div>`);
        }
        const taliObj = (snap.tali && typeof snap.tali === "object") ? snap.tali : {};
        const taliArr = Object.keys(taliObj).filter(k => Number(taliObj[k]) > 0).sort((a, c) => (Number(taliObj[c]) - Number(taliObj[a])) || String(a).localeCompare(String(c)));
        if (taliArr.length) {
          const chips = taliArr.map(k => {
            const d = RANK_DETAIL_TALI[k] || { ko: k, en: k };
            return `<span class="rd-tag rd-tali">🔮 ${escHtml(T(d.ko, d.en))} <b>Lv.${Math.floor(Number(taliObj[k]) || 0)}</b></span>`;
          });
          secs.push(`<div class="rd-sec"><div class="rd-sec-t">🔮 ${T("탈리스만", "Talismans")}</div><div class="rd-tags-wrap">${chips.join("")}</div></div>`);
        }
        const blObj = (snap.bless && typeof snap.bless === "object") ? snap.bless : {};
        const blKeys = ["d", "j", "i", "v", "c", "g", "f"].filter(k => Number(blObj[k]) > 0);
        if (blKeys.length) {
          const chips = blKeys.map(k => {
            const d = RANK_DETAIL_BLESS[k] || { ko: k, en: k, col: "#cbd5e1" };
            return `<span class="rd-tag rd-bless" style="color:${d.col};border-color:${d.col};">${escHtml(T(d.ko, d.en))} <b>+${Math.floor(Number(blObj[k]) || 0)}</b></span>`;
          });
          secs.push(`<div class="rd-sec"><div class="rd-sec-t">🛡️ ${T("가호", "Blessings")}</div><div class="rd-tags-wrap">${chips.join("")}</div></div>`);
        }
        if (snap.hits != null || snap.blk != null) {
          const h = Math.max(0, Math.floor(Number(snap.hits) || 0)), bl = Math.max(0, Math.floor(Number(snap.blk) || 0));
          secs.push(`<div class="rd-fun">💥 ${T("피격", "Hits taken")} <b>${h}</b> · 🛡️ ${T("피해 무효", "Negates")} <b>${bl}</b></div>`);
        }
      }
    } else {
      secs.push(`<div class="rd-legacy">📜 ${T("상세 빌드(스킬·스탯·가호)는 v563 이후 기록부터 저장됩니다.", "Detailed build info (skills, stats, blessings) is saved starting from v563.")}</div>`);
    }
    return head + coreCard + secs.join("");
  }
  function openRankDetail(listId, idx) {
    try {
      const box = (window._rankEntries || {})[listId];
      if (!box || !Array.isArray(box.list)) return false;
      const i = Number(idx);
      const entry = box.list[i];
      if (!entry || !Number.isFinite(i)) return false;
      const modal = document.getElementById("rankDetailModal");
      const body = document.getElementById("rankDetailBody");
      if (!modal || !body) return false;
      const title = document.getElementById("rankDetailTitle");
      if (title) title.textContent = "🔍 " + T("그 판 정보 구경하기", "Run Detail");
      const xb = document.getElementById("rankDetailCloseBtn");
      if (xb) xb.setAttribute("aria-label", T("닫기", "Close"));
      const cb = document.getElementById("rankDetailCloseBtn2");
      if (cb) cb.textContent = T("닫기", "Close");
      body.innerHTML = buildRankDetailHtml(entry, i + 1, box.board);
      window._rankDetailCur = { listId, idx: i };
      modal.classList.add("open");
      modal.scrollTop = 0;
      return true;
    } catch (e) { return false; }
  }
  function closeRankDetail() {
    try { document.getElementById("rankDetailModal")?.classList.remove("open"); } catch (e) {}
    window._rankDetailCur = null;
  }
  document.querySelectorAll("#rankList, #resRankList").forEach(listEl => {
    listEl.addEventListener("click", (e) => {
      const t = (e.target instanceof Element) ? e.target.closest("[data-rank-detail]") : null;
      if (!t) return;
      const lid = t.getAttribute("data-rank-list") || listEl.id || "rankList";
      const i = Number(t.getAttribute("data-rank-i"));
      if (Number.isFinite(i)) openRankDetail(lid, i);
    });
  });
  document.getElementById("rankDetailCloseBtn")?.addEventListener("click", closeRankDetail);
  document.getElementById("rankDetailCloseBtn2")?.addEventListener("click", closeRankDetail);
  document.getElementById("rankDetailModal")?.addEventListener("click", (e) => { if (e.target === document.getElementById("rankDetailModal")) closeRankDetail(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && window._rankDetailCur) closeRankDetail(); });
  const DIFFS = {
    easy:    { name: "쉬움",   spawnMul: 1.00, mobSpdMul: 1.00, bossSpdMul: 1.00 },
    normal:  { name: "보통",   spawnMul: 1.00, mobSpdMul: 1.00, bossSpdMul: 1.00 },
    hell:    { name: "지옥",   spawnMul: 1.00, mobSpdMul: 1.00, bossSpdMul: 1.00 },
    inferno: { name: "불지옥", spawnMul: 1.00, mobSpdMul: 1.00, bossSpdMul: 1.00 },
  };
  let selectedDiff = "normal";
  const curDiff = () => DIFFS[selectedDiff] || DIFFS.normal;
  document.querySelectorAll("#diffRow .diff-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      selectedDiff = btn.dataset.diff;
      document.querySelectorAll("#diffRow .diff-btn").forEach(b => b.classList.toggle("active", b === btn));
    });
  });

  renderRankList("rankList", loadRanks());
  document.getElementById("playerNameInput")?.addEventListener("input", () => { if (typeof renderMyWeeklyBar === "function") renderMyWeeklyBar(); });
  document.getElementById("playerNameInput")?.addEventListener("change", () => { if (typeof checkWeeklyRankingRewards === "function") checkWeeklyRankingRewards(); if (typeof syncShelterSnapshot === "function") syncShelterSnapshot(); });
  document.getElementById("playerNameInput")?.addEventListener("blur", () => { if (typeof checkWeeklyRankingRewards === "function") checkWeeklyRankingRewards(); if (typeof syncShelterSnapshot === "function") syncShelterSnapshot(); });

  // 8-Tier Turn Undead Grade System (color + VFX scale + hidden +2% per upgrade!)
  const TU_TIERS = [
    { lv: 1, name: "일반", color: "#f8fafc", glow: "#e2e8f0", scale: 1.00 },
    { lv: 2, name: "고급", color: "#4ade80", glow: "#bbf7d0", scale: 1.22 },
    { lv: 3, name: "희귀", color: "#60a5fa", glow: "#bfdbfe", scale: 1.46 },
    { lv: 4, name: "영웅", color: "#f87171", glow: "#fecaca", scale: 1.74 },
    { lv: 5, name: "전설", color: "#c084fc", glow: "#e9d5ff", scale: 2.04 },
    { lv: 6, name: "신화", color: "#fde047", glow: "#fef08a", scale: 2.36 },
    { lv: 7, name: "초월", color: "#f472b6", glow: "#fbcfe8", scale: 2.68 },
    { lv: 8, name: "유일", color: "#2dd4bf", glow: "#99f6e4", scale: 3.05 },
  ];
  const curTuTier = () => TU_TIERS[Math.max(0, Math.min(7, (upgLv.turn_undead || 1) - 1))];

  // Pure Skills (9 total, including 8-tier Turn Undead!)
  const UPGRADES = [
    { id: "turn_undead", kind: "skill", maxLv: 8, short: "턴언데드", name: "턴 언데드", icon: "턴", desc: () => T("등급·이펙트·시속 +10%/단·보스딜 상승", "Tier · effect · cast speed +10%/lv · boss dmg up") },
    { id: "enchant_acc", kind: "skill", maxLv: 10, short: "어큐러시",  name: "인챈트 어큐러시", icon: "명중", desc: nxt => { const curP = Math.min(100, Math.round(turnChance() * 100)); const nxtP = Math.min(100, Math.round((turnChance() + 0.03) * 100)); return isNokChar() ? T(`명중률 +3%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curP}% → ${nxtP}%</span>`, `Accuracy +3%/lv · now <span style="color:#fde047;font-weight:900;">${curP}% → ${nxtP}%</span>`) : T(`즉사 성공률 +3%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curP}% → ${nxtP}%</span>`, `Insta-Kill +3%/lv · now <span style="color:#fde047;font-weight:900;">${curP}% → ${nxtP}%</span>`); } },
    { id: "adv_spirit",  kind: "skill", maxLv: 10, short: "어드밴스",  name: "어드밴스 스피릿", icon: "속도", desc: nxt => { const curS = Math.round((0.50 / castInterval()) * 100); const nxtS = curS + 10; return T(`시전 속도 +10%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curS}% → ${nxtS}%</span>`, `Cast speed +10%/lv · now <span style="color:#fde047;font-weight:900;">${curS}% → ${nxtS}%</span>`); } },
    { id: "holy_walk",   kind: "skill", maxLv: 10, short: "홀리워크",  name: "홀리 워크",       icon: "이동", desc: nxt => { const curM = Math.round((moveSpeed() / (119 * GLOBAL_PACE)) * 100); const nxtM = curM + 10; return T(`이동 속도 +10%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curM}% → ${nxtM}%</span>`, `Move speed +10%/lv · now <span style="color:#fde047;font-weight:900;">${curM}% → ${nxtM}%</span>`); } },
    { id: "immune_harm", kind: "skill", maxLv: 10, short: "이뮨투함",  name: "이뮨 투 함",      icon: "감뎀", desc: nxt => { const curD = Math.round(dmgReduce() * 100); const nxtD = Math.min(30, Math.round((dmgReduce() + 0.02) * 100)); return T(`피격 데미지 -2%/단 · 현재 <span style="color:#fde047;font-weight:900;">-${curD}% → -${nxtD}%</span>`, `Damage taken -2%/lv · now <span style="color:#fde047;font-weight:900;">-${curD}% → -${nxtD}%</span>`); } },
    { id: "rec_barrier", kind: "skill", maxLv: 10, short: "리커버리",  name: "리커버리 배리어", icon: "무효", desc: nxt => { const curB = Math.round(blockChance() * 100); const nxtB = Math.min(40, Math.round((blockChance() + 0.02) * 100)); return T(`피해 무효 +2%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curB}% → ${nxtB}%</span>`, `Damage negate +2%/lv · now <span style="color:#fde047;font-weight:900;">${curB}% → ${nxtB}%</span>`); } },
    { id: "king_cd",     kind: "skill", maxLv: 45, short: "왕턴언데드", name: "왕 턴 언데드",     icon: "쿨감", desc: nxt => { const curC = fmtCd(kingMaxCd()); const _palCdMul = (!isKidsModeActive() && isPaladinChar()) ? 2 : 1; const nxtC = fmtCd(Math.max(1, Math.round((55 - Math.max(0, Math.min(45, nxt) - 1)) * _palCdMul * bootCdr() * eqCdr() * skinCdr() * 10) / 10)); return nxt <= 1 ? T(`맵 전체 즉사 습득 · 쿨 <span style="color:#fde047;font-weight:900;">${nxtC}초</span>`, `Map-wide instant kill unlocked · CD <span style="color:#fde047;font-weight:900;">${nxtC}s</span>`) : T(`왕 턴 쿨타임 · 현재 <span style="color:#fde047;font-weight:900;">${curC}초 → ${nxtC}초</span>`, `King Turn cooldown · now <span style="color:#fde047;font-weight:900;">${curC}s → ${nxtC}s</span>`); } },
    { id: "telekinesis", kind: "skill", maxLv: 10, short: "텔레키네시스", name: "텔레키네시스", icon: "흡수", desc: nxt => { const curR = pickupRadius(); const nxtR = 44 + nxt * 42; return T(`획득 반경 +42px/단 · 현재 <span style="color:#fde047;font-weight:900;">${curR}px → ${nxtR}px</span>`, `Pickup radius +42px/lv · now <span style="color:#fde047;font-weight:900;">${curR}px → ${nxtR}px</span>`); } },
    { id: "meditation",  kind: "skill", maxLv: 10, short: "메디테이션",  name: "메디테이션",   icon: "재생", desc: nxt => { const curH = (0.01 + gLv("meditation") * 0.01 + gLv("angel_wing") * 0.025).toFixed(3).replace(/0$/, ""); const nxtH = (0.01 + nxt * 0.01 + gLv("angel_wing") * 0.025).toFixed(3).replace(/0$/, ""); return T(`초당 체력 +0.01/단 · 현재 <span style="color:#fde047;font-weight:900;">${curH} → ${nxtH}/초</span>`, `HP regen +0.01/sec/lv · now <span style="color:#fde047;font-weight:900;">${curH} → ${nxtH}/sec</span>`); } },
    { id: "chain_turn",  kind: "skill", maxLv: 50, short: "체인턴",    name: "체인 턴 언데드",  icon: "연쇄", desc: lv => { const mn = 2 + Math.floor(((lv - 1) / 49) * 1); const mx = 4 + Math.round(((lv - 1) / 49) * 29); return T(`즉사 성공 시 주변 ${mn}~${mx}명 연쇄`, `On insta-kill, chains to ${mn}~${mx} nearby`); } },
    { id: "black_hole",  kind: "skill", maxLv: 30, short: "블랙홀",    name: "안식의 블랙홀",   icon: "소멸", desc: lv => { const cnt = 1 + Math.floor(((lv - 1) / 29) * 2); const ms = 1 + Math.floor(((lv - 1) / 29) * 9); return T(`주변 ${cnt}개 · 크기 1~${ms} 블랙홀 소환`, `Summons ${cnt} black hole${cnt > 1 ? "s" : ""} (size 1~${ms})`); } },
    { id: "angel_wing",  kind: "skill", maxLv: 20, short: "대천사날개", name: "대천사의 날개",   icon: "날개", desc: lv => T(`초당 체력 +${(lv * 0.025).toFixed(3).replace(/0$/, "")} 재생 · 등 뒤 빛의 날개`, `HP regen +${(lv * 0.025).toFixed(3).replace(/0$/, "")}/sec · wings of light behind you`) },
    { id: "time_slow",   kind: "skill", maxLv: 10, short: "타임슬로우", name: "타임 슬로우",     icon: "시간", desc: lv => { const sp = 70 + Math.round(((lv - 1) / 9) * 20); const mySp = 50 + Math.round(((lv - 1) / 9) * 10); return T(`몹·탄막 ${sp}% · 내 이속 ${mySp}% 슬로우 (수동 해제 불가) · 초당 HP -30% · HP 2 해제 + 쿨 5초`, `Slows mobs & bullets ${sp}% · your speed ${mySp}% (can't cancel) · HP -30%/sec · ends at 2 HP · 5s CD`); } },
    { id: "red_sea",     kind: "skill", maxLv: 1, short: "홍해십자가", name: "홍해의 십자가",   icon: "십자", desc: () => T("3초 내 몸 추종 · 10px→480px 대확장+탄막 소멸 · 쿨 20초", "Follows you for 3s · expands 10px→480px + clears bullets · 20s CD") },
    { id: "titan",       kind: "skill", maxLv: 1, short: "거신강림",   name: "거신 강림",       icon: "거신", desc: () => T("즉시 3.6배+초장거리 밀기 · 5초간 복귀하며 체력+1 · 보스딜 1.5배 · 쿨 60초", "Instant 3.6× + long-range push · returns over 5s with +1 HP · 1.5× boss dmg · 60s CD") },
  ];
  const gMaxLv = u => { if (u && !isKidsModeActive() && isNokChar() && typeof NOK_SKILL_META !== "undefined" && NOK_SKILL_META[u.id] && NOK_SKILL_META[u.id].maxLv) return NOK_SKILL_META[u.id].maxLv; return u ? (u.maxLv || 5) : 5; }; // v586: 🪶 녹 전용 스킬 최대 레벨(깃털 폭풍 Lv.21) 반영

  // === v402: 🐾 자녀 모드 전용 스킬 이름·설명 (isKidsModeActive()일 때만 활성 — 일반·랭크 이름/설명은 100% 그대로!) ===
  const KIDS_SKILL_META = {
    turn_undead: { name: "츄르투척", short: "츄르투척", en: "Churu Throw", icon: "츄르" },
    enchant_acc: { name: "츄르 성공률", short: "츄르성공", en: "Churu Accuracy", icon: "츄르" },
    adv_spirit:  { name: "츄르투척 속도", short: "츄르속도", en: "Churu Throw Speed", icon: "속도" },
    holy_walk:   { name: "이동속도", short: "이동속도", en: "Move Speed", icon: "이동" },
    immune_harm: { name: "고양이보호갑옷", short: "보호갑옷", en: "Cat Armor", icon: "감뎀" },
    rec_barrier: { name: "고양이흘리기", short: "흘리기", en: "Cat Shed", icon: "무효" },
    king_cd:     { name: "대왕 츄르 파티", short: "대왕 츄르", en: "King Churu Party", icon: "쿨감" },
    telekinesis: { name: "수집반경", short: "수집반경", en: "Pickup Radius", icon: "흡수" },
    meditation:  { name: "자동체력회복", short: "자동회복", en: "Auto HP Regen", icon: "재생" },
    chain_turn:  { name: "줄줄이 츄르", short: "줄줄이", en: "Churu Chain", icon: "연쇄" },
    black_hole:  { name: "보호소로 직행", short: "보호소", en: "To the Shelter", icon: "소멸" },
    angel_wing:  { name: "왕 자동체력회복", short: "왕 회복", en: "Royal HP Regen", icon: "날개" },
    time_slow:   { name: "신중한 간식타임", short: "간식타임", en: "Snack Time", icon: "시간" },
    red_sea:     { name: "조금만 떨어져 얘들아", short: "조금만", en: "Step Back, Kids", icon: "십자" },
    titan:       { name: "파워 급식모드", short: "급식모드", en: "Power Feeding", icon: "거신" },
  };
  const KIDS_SKILL_DESC = {
    turn_undead: () => T("츄르 등급·이펙트·속도 +10%/단 · 보스에게 더 세게!", "Churu tier · effect · speed +10%/lv · stronger vs boss"),
    enchant_acc: () => { const curP = Math.min(100, Math.round(turnChance() * 100)); const nxtP = Math.min(100, Math.round((turnChance() + 0.03) * 100)); return T(`츄르 성공률 +3%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curP}% → ${nxtP}%</span>`, `Churu accuracy +3%/lv · now <span style="color:#fde047;font-weight:900;">${curP}% → ${nxtP}%</span>`); },
    adv_spirit:  () => { const curS = Math.round((0.50 / castInterval()) * 100); const nxtS = curS + 10; return T(`츄르투척 속도 +10%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curS}% → ${nxtS}%</span>`, `Churu throw speed +10%/lv · now <span style="color:#fde047;font-weight:900;">${curS}% → ${nxtS}%</span>`); },
    holy_walk:   () => { const curM = Math.round((moveSpeed() / (119 * GLOBAL_PACE * KIDS_PACE)) * 100); const nxtM = curM + 10; return T(`이동속도 +10%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curM}% → ${nxtM}%</span>`, `Move speed +10%/lv · now <span style="color:#fde047;font-weight:900;">${curM}% → ${nxtM}%</span>`); },
    immune_harm: () => { const curD = Math.round(dmgReduce() * 100); const nxtD = Math.min(30, Math.round((dmgReduce() + 0.02) * 100)); return T(`고양이보호갑옷 · 받는 피해 -2%/단 · 현재 <span style="color:#fde047;font-weight:900;">-${curD}% → -${nxtD}%</span>`, `Cat armor · damage taken -2%/lv · now <span style="color:#fde047;font-weight:900;">-${curD}% → -${nxtD}%</span>`); },
    rec_barrier: () => { const curB = Math.round(blockChance() * 100); const nxtB = Math.min(40, Math.round((blockChance() + 0.02) * 100)); return T(`고양이흘리기 · 가끔 털이 흘러 피해 무효 +2%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curB}% → ${nxtB}%</span>`, `Cat shed · damage negate +2%/lv · now <span style="color:#fde047;font-weight:900;">${curB}% → ${nxtB}%</span>`); },
    king_cd:     (nxt) => { const curC = fmtCd(kingMaxCd()); const nxtC = fmtCd(Math.max(1, Math.round((55 - Math.max(0, Math.min(45, nxt) - 1)) * bootCdr() * eqCdr() * skinCdr() * kidsChuruCdr() * 10) / 10)); return nxt <= 1 ? T(`대왕 츄르 파티 습득 · 쿨 <span style="color:#fde047;font-weight:900;">${nxtC}초</span>`, `King Churu Party unlocked · CD <span style="color:#fde047;font-weight:900;">${nxtC}s</span>`) : T(`대왕 츄르 파티 쿨타임 · 현재 <span style="color:#fde047;font-weight:900;">${curC}초 → ${nxtC}초</span>`, `King Churu Party cooldown · now <span style="color:#fde047;font-weight:900;">${curC}s → ${nxtC}s</span>`); },
    telekinesis: (nxt) => { const curR = pickupRadius(); const nxtR = 44 + nxt * 42; return T(`수집반경 +42px/단 · 현재 <span style="color:#fde047;font-weight:900;">${curR}px → ${nxtR}px</span>`, `Pickup radius +42px/lv · now <span style="color:#fde047;font-weight:900;">${curR}px → ${nxtR}px</span>`); },
    meditation:  (nxt) => { const curH = (0.01 + gLv("meditation") * 0.01 + gLv("angel_wing") * 0.025).toFixed(3).replace(/0$/, ""); const nxtH = (0.01 + nxt * 0.01 + gLv("angel_wing") * 0.025).toFixed(3).replace(/0$/, ""); return T(`자동체력회복 · 초당 체력 +0.01/단 · 현재 <span style="color:#fde047;font-weight:900;">${curH} → ${nxtH}/초</span>`, `Auto HP regen +0.01/sec/lv · now <span style="color:#fde047;font-weight:900;">${curH} → ${nxtH}/sec</span>`); },
    chain_turn:  (lv) => { const mn = 2 + Math.floor(((lv - 1) / 49) * 1); const mx = 4 + Math.round(((lv - 1) / 49) * 29); return T(`츄르 성공 시 주변 ${mn}~${mx}마리에게 줄줄이 츄르!`, `On Churu hit, chains to ${mn}~${mx} nearby cats!`); },
    black_hole:  (lv) => { const cnt = 1 + Math.floor(((lv - 1) / 29) * 2); const ms = 1 + Math.floor(((lv - 1) / 29) * 9); return T(`보호소로 직행 · 주변 ${cnt}곳 · 크기 1~${ms}로 고양이들을 모셔요`, `To the Shelter · ${cnt} spot(s), size 1~${ms} gently gathers cats`); },
    angel_wing:  (lv) => T(`왕 자동체력회복 · 초당 체력 +${(lv * 0.025).toFixed(3).replace(/0$/, "")} 재생 · 등 뒤 빛의 날개`, `Royal auto HP regen +${(lv * 0.025).toFixed(3).replace(/0$/, "")}/sec · wings of light`),
    time_slow:   (lv) => { const sp = 70 + Math.round(((lv - 1) / 9) * 20); const mySp = 50 + Math.round(((lv - 1) / 9) * 10); return T(`고양이·공 ${sp}% · 내 이속 ${mySp}% 느려짐 (수동 해제 불가) · 초당 HP -30% · HP 2 해제 + 쿨 5초`, `Cats & balls ${sp}% slower · your speed ${mySp}% (can't cancel) · HP -30%/sec · ends at 2 HP · 5s CD`); },
    red_sea:     () => T("조금만 떨어져 얘들아 · 3초간 고양이들을 바깥으로 밀어내고 공 소멸 · 쿨 20초", "Step Back, Kids · 3s gentle push outward + clears balls · 20s CD"),
    titan:       () => T("파워 급식모드 · 즉시 3.6배로 밀어내기 · 5초간 복귀하며 체력+1 · 보스딜 1.5배 · 쿨 60초", "Power Feeding · instant 3.6× push · returns over 5s with +1 HP · 1.5× boss dmg · 60s CD"),
  };
  // === v472: 🛡️ 4번 신캐릭 꿀밍(성기사) 전용 스킬 이름·설명 (꿀밍 플레이 시에만 치환 — 기존 3캐릭 이름/연출 100% 그대로!) ===
  const PALADIN_SKILL_META = {
    turn_undead: { name: "홀리 스피어",       short: "홀리스피어", en: "Holy Spear", icon: "창" },
    king_cd:     { name: "디바인 저지먼트", short: "디바인",     en: "Divine Judgment", icon: "심판" },
    chain_turn:  { name: "체인 홀리 스피어", short: "체인스피어", en: "Chain Holy Spear", icon: "연쇄" }, // v473: 체인 턴 언데드 → 체인 홀리 스피어
    angel_wing:  { name: "성광의 반발",       short: "반발",       en: "Radiant Repulsion", icon: "반발" }, // v474: 대천사의 날개 → 성광의 반발
    time_slow:   { name: "성광의 장벽",       short: "장벽",       en: "Barrier of Sacred Light", icon: "장벽" }, // v474: 타임 슬로우 → 성광의 장벽
    red_sea:     { name: "홀리 크로스",       short: "홀리크로스", en: "Holy Cross", icon: "십자" },
    titan:       { name: "빛의 환영",         short: "빛의환영",   en: "Phantom of Light", icon: "환영" }, // v474: 홀리 아바타 → 빛의 환영
    black_hole:  { name: "세이크리드 볼텍스", short: "볼텍스",     en: "Sacred Vortex", icon: "성광" },
    // v476: 공통 패시브 7종 리네임 (KO/EN + short)
    enchant_acc: { name: "신성한 집중",       short: "집중",       en: "Sacred Focus", icon: "명중" },
    adv_spirit:  { name: "신속의 축복",       short: "축복",       en: "Blessing of Haste", icon: "속도" },
    holy_walk:   { name: "성기사의 행군",     short: "행군",       en: "Paladin's March", icon: "이동" },
    immune_harm: { name: "철벽의 방패",       short: "철벽",       en: "Iron Shield", icon: "감뎀" },
    rec_barrier: { name: "빛의 수호막",       short: "수호막",     en: "Light Aegis", icon: "무효" },
    telekinesis: { name: "신성한 인력",       short: "인력",       en: "Sacred Pull", icon: "흡수" },
    meditation:  { name: "성스러운 기도",     short: "기도",       en: "Sacred Prayer", icon: "재생" },
  };
  const PALADIN_SKILL_DESC = {
    turn_undead: () => T(`사거리 ${PALADIN_BASE_RANGE}px · 등급·이펙트·시속 +10%/단·보스딜 상승`, `Range ${PALADIN_BASE_RANGE}px · tier · effect · cast speed +10%/lv · boss dmg up`), // v568: 기본 사거리 상수 참조(125px)
    meditation: (nxt) => { const curH = (0.01 + PALADIN_BASE_REGEN + gLv("meditation") * 0.01).toFixed(3).replace(/0$/, ""); const nxtH = (0.01 + PALADIN_BASE_REGEN + nxt * 0.01).toFixed(3).replace(/0$/, ""); return T(`자동체력회복 · 초당 체력 +0.01/단 · 현재 <span style="color:#fde047;font-weight:900;">${curH} → ${nxtH}/초</span>`, `Auto HP regen +0.01/sec/lv · now <span style="color:#fde047;font-weight:900;">${curH} → ${nxtH}/sec</span>`); }, // v474: 꿀밍은 날개 재생 없음 · v476: 기본 재생 합산 표기 · v483: 기본 재생 +0.1/초(PALADIN_BASE_REGEN) 참조
    angel_wing: (lv) => T(`결계(190px) 안 0.5초마다 일반 몹 ${10 + lv}% 확률 160px 넉백(재넉백 쿨 3초) · 보스 ${(lv * 0.4).toFixed(1)} 성광 피해`, `Every 0.5s inside ward (190px): ${10 + lv}% chance to knock normal mobs back 160px (3s CD) · ${(lv * 0.4).toFixed(1)} boss dmg`), // v478: 확률 11~30% · 넉백 160px
    time_slow: (lv) => T(`결계(190px) 테두리 탄막 100% 소멸 · 최대 ${1 + lv}개 · 개당 ${PALADIN_BARRIER_RECHARGE}초 자동 복구`, `Auto-erases enemy bullets at ward edge (190px) · max ${1 + lv} charges · ${PALADIN_BARRIER_RECHARGE}s recharge each`), // v568: 복구 시간 상수 참조(3초) · v474: 성광의 장벽 (Lv.1 2개 → Lv.10 11개)
    chain_turn: (lv) => { const mn = 2 + Math.floor(((lv - 1) / 49) * 1); const mx = 4 + Math.round(((lv - 1) / 49) * 29); return T(`즉사 성공 시 주변 ${mn}~${mx}명 성창 연쇄`, `On insta-kill, chained spears strike ${mn}~${mx} nearby`); },
    king_cd: (nxt) => { const curC = fmtCd(kingMaxCd()); const nxtC = fmtCd(Math.max(1, Math.round((55 - Math.max(0, Math.min(45, nxt) - 1)) * 2 * bootCdr() * eqCdr() * skinCdr() * 10) / 10)); return nxt <= 1 ? T(`하늘에서 심판의 빛기둥이 쏟아짐 · 쿨 <span style="color:#fde047;font-weight:900;">${nxtC}초</span>`, `Pillars of judgment rain from the sky · CD <span style="color:#fde047;font-weight:900;">${nxtC}s</span>`) : T(`디바인 저지먼트 쿨타임 · 현재 <span style="color:#fde047;font-weight:900;">${curC}초 → ${nxtC}초</span>`, `Divine Judgment cooldown · now <span style="color:#fde047;font-weight:900;">${curC}s → ${nxtC}s</span>`); },
    red_sea: () => T("3초 내 몸 추종 · 10px→480px 성광 십자가 · 0.5초마다 몹 즉사+보스 100 피해(총 600) · 탄막 소멸 · 쿨 100초", "Follows you for 3s · 10px→480px sacred cross · every 0.5s insta-kills mobs + 100 boss dmg (600 total) · clears bullets · 100s CD"),
    titan: () => T("8초간 회피율 +40% (최대 85%) · 황금 잔상 · 쿨 110초", "+40% evasion for 8s (max 85%) · golden afterimages · 110s CD"), // v481: 빛의 환영 (+40% · 쿨 110초)
    black_hole: (lv) => { const cnt = 1 + Math.floor(((lv - 1) / 29) * 2); const ms = 1 + Math.floor(((lv - 1) / 29) * 9); return T(`주변 ${cnt}곳 · 크기 1~${ms} 회전 성광 마법진 소환 · 0.85초마다 범위 내 몹 폭발`, `Summons ${cnt} rotating sacred circle(s) (size 1~${ms}) · bursts enemies every 0.85s`); },
  };
  // === v586: 🪶 신녀 '녹(nok)' 전용 15종 스킬 메타·설명 (isNokChar() && !isKidsModeActive() 일 때만 적용 — 다른 4캐릭·자녀 모드 이름/설명 100% 무변경) ===
  const NOK_SKILL_META = {
    // 공통 7종 (효과 기존 동일 · 녹 전용 명칭)
    enchant_acc: { name: "매의 눈",        short: "매의눈",     en: "Eagle Eye",           icon: "명중" },
    adv_spirit:  { name: "가벼운 손목",    short: "가벼운손목", en: "Light Wrist",         icon: "속도" },
    holy_walk:   { name: "기민한 발걸음",  short: "기민한걸음", en: "Nimble Steps",        icon: "이동" },
    immune_harm: { name: "깃털 장막",      short: "깃털장막",   en: "Feather Veil",        icon: "감뎀" },
    rec_barrier: { name: "유연한 몸짓",    short: "유연한몸짓", en: "Graceful Evade",      icon: "무효" },
    telekinesis: { name: "역엔트로피",     short: "역엔트로피", en: "Reverse Entropy",     icon: "흡수" },
    meditation:  { name: "차분한 자세",    short: "차분한자세", en: "Calm Stance",         icon: "재생" },
    // 전용 8종 (이름 + 실제 메커니즘 + 이펙트)
    turn_undead: { name: "깃털 부채",      short: "깃털부채",   en: "Feather Fan",         icon: "부채" },
    king_cd:     { name: "깃털 폭풍",      short: "깃털폭풍",   en: "Feather Storm",       icon: "폭풍", maxLv: NOK_STORM_MAX_LV },
    chain_turn:  { name: "흩날리는 깃털",  short: "흩날깃털",   en: "Scattering Feathers", icon: "연쇄" },
    black_hole:  { name: "깃털 가시",      short: "깃털가시",   en: "Feather Thorns",      icon: "가시" },
    angel_wing:  { name: "깃털 거두기",    short: "깃털거두기", en: "Feather Recall",      icon: "거두기" },
    time_slow:   { name: "날개 올가미",    short: "날개올가미", en: "Wing Snare",          icon: "올가미" },
    red_sea:     { name: "바람의 질주",    short: "바람질주",   en: "Gale Dash",           icon: "질주" },
    titan:       { name: "시조의 깃",      short: "시조의깃",   en: "Primeval Plume",      icon: "시조" },
  };
  const NOK_SKILL_DESC = {
    turn_undead: () => T("시속 +10%/단 · 보스딜 상승", "cast speed +10%/lv · boss dmg up"), // v592: 업그레이드로 변하는 것만 표시(사거리·3발 고정 문구 제거)
    enchant_acc: (nxt) => { const curP = Math.min(100, Math.round(turnChance() * 100)); const nxtP = Math.min(100, Math.round((turnChance() + 0.03) * 100)); return T(`명중률 +3%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curP}% → ${nxtP}%</span>`, `Accuracy +3%/lv · now <span style="color:#fde047;font-weight:900;">${curP}% → ${nxtP}%</span>`); },
    adv_spirit:  () => { const curS = Math.round((0.50 / castInterval()) * 100); const nxtS = curS + 10; return T(`시전 속도 +10%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curS}% → ${nxtS}%</span>`, `Cast speed +10%/lv · now <span style="color:#fde047;font-weight:900;">${curS}% → ${nxtS}%</span>`); },
    holy_walk:   () => { const curM = Math.round((moveSpeed() / (119 * GLOBAL_PACE)) * 100); const nxtM = curM + 10; return T(`이동 속도 +10%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curM}% → ${nxtM}%</span>`, `Move speed +10%/lv · now <span style="color:#fde047;font-weight:900;">${curM}% → ${nxtM}%</span>`); },
    immune_harm: () => { const curD = Math.round(dmgReduce() * 100); const nxtD = Math.min(30, Math.round((dmgReduce() + 0.02) * 100)); return T(`피격 데미지 -2%/단 · 현재 <span style="color:#fde047;font-weight:900;">-${curD}% → -${nxtD}%</span>`, `Damage taken -2%/lv · now <span style="color:#fde047;font-weight:900;">-${curD}% → -${nxtD}%</span>`); },
    rec_barrier: () => { const curB = Math.round(blockChance() * 100); const nxtB = Math.min(40, Math.round((blockChance() + 0.02) * 100)); return T(`피해 무효 +2%/단 · 현재 <span style="color:#fde047;font-weight:900;">${curB}% → ${nxtB}%</span>`, `Damage negate +2%/lv · now <span style="color:#fde047;font-weight:900;">${curB}% → ${nxtB}%</span>`); },
    telekinesis: () => { const curR = pickupRadius(); const nxtR = 44 + (gLv("telekinesis") + 1) * 42; return T(`획득 반경 +42px/단 · 현재 <span style="color:#fde047;font-weight:900;">${curR}px → ${nxtR}px</span>`, `Pickup radius +42px/lv · now <span style="color:#fde047;font-weight:900;">${curR}px → ${nxtR}px</span>`); },
    meditation:  () => { const curH = (0.01 + gLv("meditation") * 0.01).toFixed(2); const nxtH = (0.01 + (gLv("meditation") + 1) * 0.01).toFixed(2); return T(`초당 체력 +0.01/단 · 현재 <span style="color:#fde047;font-weight:900;">${curH} → ${nxtH}/초</span>`, `HP regen +0.01/sec/lv · now <span style="color:#fde047;font-weight:900;">${curH} → ${nxtH}/sec</span>`); },
    king_cd:     (nxt) => { const curC = fmtCd(kingMaxCd()); const nxtC = fmtCd(nokStormCdAt(nxt)); return nxt <= 1 ? T(`맵 전체 깃털 폭풍 · 100% 적중 · 쿨 <span style="color:#fde047;font-weight:900;">${nxtC}초</span>`, `Map-wide feather storm · 100% hit · CD <span style="color:#fde047;font-weight:900;">${nxtC}s</span>`) : T(`깃털 폭풍 쿨타임 · 현재 <span style="color:#fde047;font-weight:900;">${curC}초 → ${nxtC}초</span>`, `Feather Storm cooldown · now <span style="color:#fde047;font-weight:900;">${curC}s → ${nxtC}s</span>`); },
    chain_turn:  (lv) => { const mn = NOK_CHAIN_MIN; const mx = NOK_CHAIN_MIN + Math.round(((lv - 1) / 49) * (NOK_CHAIN_MAX - NOK_CHAIN_MIN)); return T(`평타 깃털 적중 시 주변 ${mn}~${mx}명에게 연쇄 깃털`, `On feather hit, chains to ${mn}~${mx} nearby`); },
    black_hole:  (lv) => { const cnt = 1 + Math.floor(((lv - 1) / 29) * 2); const ms = 1 + Math.floor(((lv - 1) / 29) * 9); return T(`바닥 ${cnt}곳 · 크기 1~${ms} 깃털 가시 장판 · 0.2초마다 스택 +1`, `Summons ${cnt} feather-thorn field${cnt > 1 ? "s" : ""} (size 1~${ms}) · stack +1 every 0.2s`); },
    angel_wing:  (lv) => T(`수동 전용 · 쿨 ${fmtCd(nokRecallMaxCd())}초 · 박힌 깃털 전부 회수 + 체력 회복 (깃털 1개당 ${(NOK_RECALL_HEAL_BASE + NOK_RECALL_HEAL_PER_LV * lv).toFixed(3)} HP)`, `Manual only · ${fmtCd(nokRecallMaxCd())}s CD · recall all stuck feathers + heal (${(NOK_RECALL_HEAL_BASE + NOK_RECALL_HEAL_PER_LV * lv).toFixed(3)} HP each)`), // v614: 🪶 깃털 거두기 초기 회복량 0.004 + 0.001 × Lv
    time_slow:   (lv) => { const dur = NOK_SNARE_DUR_MIN + ((lv - 1) / 9) * (NOK_SNARE_DUR_MAX - NOK_SNARE_DUR_MIN); return T(`쿨 ${fmtCd(nokSnareMaxCd())}초 · 깃털 실이 퍼지며 닿은 적 ${dur.toFixed(1)}초 속박 (HP 소모 없음)`, `${fmtCd(nokSnareMaxCd())}s CD · feather threads snare touched foes for ${dur.toFixed(1)}s (no HP cost)`); },
    red_sea:     () => T(`쿨 ${fmtCd(nokGaleMaxCd())}초 · 3초간 무적(피격·탄막·레이저·장판) + 이동속도 2배`, `${fmtCd(nokGaleMaxCd())}s CD · 3s invulnerable (hits · bullets · laser · zones) + 2× move speed`),
    titan:       () => { const pbd = Math.round(NOK_BOSS_DMG * NOK_PLUME_BOSS_MUL * nokFanLv() * 100) / 100; return T(`쿨 ${fmtCd(nokPlumeMaxCd())}초 · 10초간 평타가 거대 깃털로 변신 · 1발 5스택(즉시 증발) · 보스 ${pbd}딜`, `${fmtCd(nokPlumeMaxCd())}s CD · 10s giant feathers · 5 stacks per hit (instant evap) · boss ${pbd} dmg`); }, // v588: 🪶 시조의 깃 보스딜도 깃털 부채 레벨 비율 반영
  };
  function upgName(u) {
    if (!u) return "";
    if (isKidsModeActive()) {
      const km = KIDS_SKILL_META[u.id];
      if (km) return LANG === "en" ? km.en : km.name;
    }
    if (isPaladinChar()) {
      const pm = PALADIN_SKILL_META[u.id];
      if (pm) return LANG === "en" ? pm.en : pm.name;
    }
    if (isNokChar()) {
      const nm = NOK_SKILL_META[u.id];
      if (nm) return LANG === "en" ? nm.en : nm.name;
    }
    return LANG === "en" ? upgNameDisp(u) : u.name;
  }
  function upgShortName(u) {
    if (!u) return "";
    if (isKidsModeActive()) {
      const km = KIDS_SKILL_META[u.id];
      if (km) return LANG === "en" ? km.en : km.short;
    }
    if (isPaladinChar()) {
      const pm = PALADIN_SKILL_META[u.id];
      if (pm) return LANG === "en" ? pm.en : pm.short;
    }
    if (isNokChar()) {
      const nm = NOK_SKILL_META[u.id];
      if (nm) return LANG === "en" ? nm.en : nm.short;
    }
    return u.short || u.name;
  }
  function upgDesc(u, nxt) {
    if (isKidsModeActive()) {
      const kd = KIDS_SKILL_DESC[u.id];
      if (kd) return kd(nxt);
    }
    if (isPaladinChar()) {
      const pd = PALADIN_SKILL_DESC[u.id];
      if (pd) return pd(nxt);
    }
    if (isNokChar()) {
      const nd = NOK_SKILL_DESC[u.id];
      if (nd) return nd(nxt);
    }
    return u.desc(nxt);
  }

  // 5-Stage Dungeon Themes (every 3 minutes: map tint + mob species + mini-boss/final boss!)
  const STAGES = [
    { name: "지하감옥",      mob: "ghost",        tint: "rgba(18, 42, 62, 0.36)",  wallTop: "#334155", wallMid: "#1e293b" },
    { name: "오만한 탑 4층", mob: "skel",         tint: "rgba(58, 42, 18, 0.22)",  wallTop: "#57534e", wallMid: "#292524" },
    { name: "상한 탑 8층",   mob: "armed_skel",   tint: "rgba(74, 28, 16, 0.28)",  wallTop: "#7c2d12", wallMid: "#431407" },
    { name: "오만한 탑 6층", mob: "zombie",       tint: "rgba(22, 54, 24, 0.34)",  wallTop: "#365314", wallMid: "#1a2e05" },
    { name: "얼음동굴",      mob: "yeti",          tint: "rgba(56, 150, 210, 0.32)", wallTop: "#7dd3fc", wallMid: "#0c4a6e" },
    { name: "오만한 탑 9층", mob: "zombie_dragon", tint: "rgba(110, 12, 24, 0.42)",  wallTop: "#dc2626", wallMid: "#450a0a" },
    { name: "악마의 사원",   mob: "black_demon",   tint: "rgba(155, 10, 18, 0.50)",  wallTop: "#ef4444", wallMid: "#3b0606" },
  ];
  let bossKills = 0;
  let lastBossTime = 0; // v361: 마지막으로 중간보스를 처치한 시각(초) — 미클리어 랭킹 동률 시 빠른 처치 우선
  // === v472: 🔥 일반 (하드) — 빨간 불지옥 7단계 맵·몹·보스 ===
  //   map: 하드 전용 지형 키 (ws-game.js getMazeWalls / getCellObstacle 가 이 키로 7패턴 지형을 만든다)
  //   dmgMul: 받는 접촉·탄막·보스 데미지 배수 · spdMul: 적 몹·보스 이동속도 배수 · patCdMul: 보스 패턴 쿨 배수
  // v474: 🔥 하드 중간맛 버프 — 스폰 물량은 v472/v473 그대로, spdMul·dmgMul·patCdMul 상향(patCdMul 역전 버그 수정: 단계 오를수록 감소) + 단계별 일반 몹 랜덤 HP(hpRange)
  const HARD_STAGES = [
    { name: "지옥의 문",   mob: "hell_imp",          tint: "rgba(150, 22, 12, 0.30)", wallTop: "#5b1616", wallMid: "#1a0709", map: "gate",      dmgMul: 2.0, spdMul: 1.20, patCdMul: 0.80, hpRange: [1, 2], lava: "#ff5a2a" },
    { name: "유황 협곡",   mob: "hell_lava_skel",    tint: "rgba(170, 96, 10, 0.30)", wallTop: "#7c2d12", wallMid: "#2a1006", map: "zigzag",    dmgMul: 2.2, spdMul: 1.24, patCdMul: 0.77, hpRange: [1, 2], lava: "#ffb020" },
    { name: "용암 광산",   mob: "hell_flame_knight", tint: "rgba(180, 40, 10, 0.34)", wallTop: "#8a2a12", wallMid: "#2c0a08", map: "pillars",   dmgMul: 2.5, spdMul: 1.28, patCdMul: 0.74, hpRange: [1, 3], lava: "#ff6a22" },
    { name: "재의 성",     mob: "hell_ash_wraith",   tint: "rgba(105, 30, 32, 0.36)", wallTop: "#4b2a2a", wallMid: "#180a0d", map: "cross",     dmgMul: 2.7, spdMul: 1.32, patCdMul: 0.70, hpRange: [1, 4], lava: "#ff7a45" },
    { name: "피의 제단",   mob: "hell_blood_fiend",  tint: "rgba(150, 12, 30, 0.40)", wallTop: "#7f1d1d", wallMid: "#26060b", map: "altar",     dmgMul: 3.0, spdMul: 1.36, patCdMul: 0.67, hpRange: [2, 4], lava: "#ff3b5c" },
    { name: "심연의 화로", mob: "hell_red_dragon",   tint: "rgba(160, 36, 8, 0.42)", wallTop: "#9a3412", wallMid: "#2e0c06", map: "barricade", dmgMul: 3.2, spdMul: 1.40, patCdMul: 0.63, hpRange: [2, 5], lava: "#ff7b1a" },
    { name: "지옥의 왕좌", mob: "hell_lord",         tint: "rgba(170, 10, 16, 0.48)", wallTop: "#b91c1c", wallMid: "#2b0508", map: "arena",     dmgMul: 3.5, spdMul: 1.45, patCdMul: 0.60, hpRange: [3, 6], lava: "#ff4218" },
  ];
  // 하드 보스 스케줄 (일반과 같은 3/6/9/12/15/18/21분 — 같은 타임라인, 보상은 일반과 동일 · v474 HP 상향)
  const HARD_BOSS_SCHEDULE = [
    { time: 180,  hp: 140,   name: "지옥문 파수꾼", stage: 0, final: false },
    { time: 360,  hp: 420,   name: "유황 해골 기사", stage: 1, final: false },
    { time: 540,  hp: 1100,  name: "용암 집행관",   stage: 2, final: false },
    { time: 720,  hp: 2700,  name: "재의 군주",     stage: 3, final: false },
    { time: 900,  hp: 6800,  name: "피의 대사제",   stage: 4, final: false },
    { time: 1080, hp: 15500, name: "지옥 드래곤",   stage: 5, final: false },
    { time: 1260, hp: 32000, name: "헬로드",        stage: 6, final: true  },
  ];
  const curStageList = () => (isHardModeActive() ? HARD_STAGES : STAGES);
  const curBossSchedule = () => (isHardModeActive() ? HARD_BOSS_SCHEDULE : (isKidsModeActive() ? KIDS_BOSS_SCHEDULE : BOSS_SCHEDULE));
  const curStageIdx = () => Math.min(6, bossKills);
  const curStage = () => curStageList()[curStageIdx()];
  let lastStageIdx = -1;

  // Boss schedule: 3~18 min themed mid-bosses + 21 min final raid boss (데빌로드!)
  const BOSS_SCHEDULE = [
    { time: 180,  hp: 60,   name: "지하감옥의 원혼",          stage: 0, final: false },
    { time: 360,  hp: 160,   name: "오만한 탑 4층 해골 기사",   stage: 1, final: false },
    { time: 540,  hp: 400,  name: "상한 탑 8층 처형인",       stage: 2, final: false },
    { time: 720,  hp: 900,  name: "오만한 탑 6층 부패의 군주", stage: 3, final: false },
    { time: 900,  hp: 2000, name: "얼음동굴의 여왕",          stage: 4, final: false },
    { time: 1080, hp: 4000, name: "좀비드래곤킹",             stage: 5, final: false },
    { time: 1260, hp: 7000, name: "데빌로드",                stage: 6, final: true  },
  ];
  // v402: 🐾 자녀 모드 보스 스케줄 — 3/6/9/12분 아기 맹수 4종 + 15분 시조의 고양이 (HP는 일반 중간보스 흐름을 그대로 따라 테스트·튜닝이 쉬움)
  const KIDS_BOSS_SCHEDULE = [
    { time: 180, hp: 60,   name: "아기 호랑이",   catId: 21, kidsScale: 2.6, final: false },
    { time: 360, hp: 160,  name: "아기 사자",     catId: 22, kidsScale: 2.8, final: false },
    { time: 540, hp: 400,  name: "아기 눈표범",   catId: 23, kidsScale: 3.0, final: false },
    { time: 720, hp: 900,  name: "아기 치타",     catId: 24, kidsScale: 3.2, final: false },
    { time: 900, hp: 2000, name: "시조의 고양이", catId: 0,  kidsScale: 5.0, final: true  },
  ];

  // Dark, heavy, eerie Gothic Web Audio SFX
  let actx = null;
  let noiseBuf = null;
  let soundOn = true;
  // v592: 🔊 iOS Safari 오디오 인터럽트(백그라운드·카톡·잠금·통화) 대응 상태
  let _audioNeedsGesture = false;         // 인터럽트/복귀 후 다음 사용자 제스처에서 재언락이 필요한 상태
  let _audioInterruptResumeTried = false; // 인터럽트 상태에서 제스처 resume 을 이미 한 번 시도했는지
  let _audioResumeTriedAt = 0;            // 마지막 제스처 resume 시도 시각(ms)
  let _actxRecreateAt = 0;                // 마지막 AudioContext 재생성 시각(ms) — 컨텍스트 남발 방지 디바운스
  let _sfxUnlockAt = 0;                   // 마지막 unlockSfxAudio 실행 시각(ms)
  let _sfxUnlockReset = false;            // 인터럽트/복귀 리셋으로 재언락이 필요한 상태(연속 제스처 스로틀 면제)
  // Eerie Gothic Dungeon BGM (MP3 loop, unlocked on first user gesture)
  const bgm = new Audio("assets/ws/bgm_eerie.mp3?v=2");
  bgm.loop = true;
  bgm.volume = 0.20;
  bgm.preload = "auto";
  // === v402: 🐾 자녀 모드(고양이동산) 전용 BGM · 츄르투척 SFX — 자녀 모드에서만 재생 (일반·랭크 오디오는 그대로) ===
  const kidsBgm = new Audio("assets/ws/sfx/cat_hill_bgm.mp3?v=402");
  kidsBgm.loop = true;
  kidsBgm.volume = 0.30; // SFX 뒤에 잔잔히 깔리는 볼륨
  kidsBgm.preload = "auto";
  // === v430: 🎵 타이틀 화면 BGM (잔잔한 달빛 루프 · 기본 볼륨 0.28) — 첫 제스처에 재생 · 게임 진입 시 페이드아웃 · 타이틀/게이트 복귀 시 페이드인 ===
  const titleBgm = document.getElementById("titleBgmAudio");
  if (titleBgm) {
    titleBgm.loop = true;
    titleBgm.preload = "auto";
    titleBgm.volume = 0;
  }
  const TITLE_BGM_VOL = 0.08;     // v431: 잔잔한 배경 분위기 — 폰 스피커에서도 아주 작게
  let _titleBgmUnlocked = false;  // iOS Safari: 첫 사용자 제스처 안에서 재생 허용을 받음
  let _titleBgmWant = false;      // 논리적 재생 의도 (페이드 중 포함)
  let _titleBgmTimer = 0;         // 볼륨 페이드 인터벌 id
  let _titleBgmStopping = false;  // 페이드아웃 후 pause 대기 중
  function _titleBgmTargetOn() {
    if (!titleBgm || !soundOn) return false;
    const gate = document.getElementById("loginGateScreen");
    const ts = document.getElementById("titleScreen");
    const gateOpen = !!(gate && gate.classList.contains("open"));
    const titleOpen = !!(ts && ts.classList.contains("open"));
    if (!gateOpen) return false;                         // v431: 첫 게이트에서만 재생
    if (titleOpen) return false;                         // v431: 로비(타이틀) 진입 시 정지 · 게임 중·결과 화면·던전 등
    if (mode !== "title") return false;                 // 플레이/레벨업/일시정지/결과 상태
    const cf = document.getElementById("cardFlipScreen");
    if (cf && cf.classList.contains("open")) return false; // 🃏 엽서 짝맞추기 진입 시 일시정지
    const zb = document.getElementById("zerobackScreen");
    if (zb && zb.classList.contains("open")) return false; // 🏎️ 제로백 진입 시 일시정지
    try { if (_enterLoadingActive) return false; } catch (e) {} // 던전 진입 로딩 화면 중 일시정지
    return true;
  }
  function _titleBgmFadeTo(target, ms, done) {
    if (!titleBgm) return;
    if (_titleBgmTimer) { clearInterval(_titleBgmTimer); _titleBgmTimer = 0; }
    const from = Math.max(0, Math.min(1, Number(titleBgm.volume) || 0));
    if (Math.abs(target - from) < 0.001) {
      try { titleBgm.volume = Math.max(0, Math.min(1, target)); } catch (e) {}
      if (typeof done === "function") { try { done(); } catch (e) {} }
      return;
    }
    const t0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    const dur = Math.max(16, ms || 400);
    _titleBgmTimer = setInterval(() => {
      const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      const p = Math.min(1, (now - t0) / dur);
      const e = p * p * (3 - 2 * p); // smoothstep
      const v = from + (target - from) * e;
      try { titleBgm.volume = Math.max(0, Math.min(1, v)); } catch (err) {}
      if (p >= 1) {
        clearInterval(_titleBgmTimer); _titleBgmTimer = 0;
        if (typeof done === "function") { try { done(); } catch (err) {} }
      }
    }, 30);
  }
  function _titleBgmPlayNow() {
    if (!titleBgm) return;
    _titleBgmStopping = false;
    _titleBgmWant = true;
    try {
      if (!titleBgm.paused) { _titleBgmFadeTo(TITLE_BGM_VOL, 450); return; } // 이미 재생 중 → 볼륨만 맞춤
      const p = titleBgm.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (!_titleBgmWant) return; // 재생 직후 게임 진입 등으로 정지 요청이 오면 페이드인 생략
          _titleBgmUnlocked = true;
          _titleBgmFadeTo(TITLE_BGM_VOL, 450);
        }).catch(() => {
          // 자동재생 거부 등은 조용히 무시 — 다음 사용자 제스처에서 다시 시도
          _titleBgmWant = false;
          _titleBgmUnlocked = false;
        });
      } else {
        _titleBgmUnlocked = true;
        _titleBgmFadeTo(TITLE_BGM_VOL, 450);
      }
    } catch (err) {
      _titleBgmWant = false;
      _titleBgmUnlocked = false;
    }
  }
  function _titleBgmFadeOutNow() {
    if (!titleBgm) return;
    _titleBgmWant = false;
    if (titleBgm.paused) {
      if (_titleBgmTimer) { clearInterval(_titleBgmTimer); _titleBgmTimer = 0; }
      _titleBgmStopping = false;
      try { titleBgm.volume = 0; } catch (err) {}
      return;
    }
    if (_titleBgmStopping) return;
    _titleBgmStopping = true;
    _titleBgmFadeTo(0, 320, () => {
      _titleBgmStopping = false;
      if (_titleBgmWant) return; // 도중에 다시 재생 요청됨
      try { titleBgm.pause(); } catch (err) {}
    });
  }
  function syncTitleBgm() {
    if (!titleBgm) return;
    if (!soundOn) { // 🔇 음소거 — 즉시 정지
      _titleBgmWant = false;
      _titleBgmStopping = false;
      if (_titleBgmTimer) { clearInterval(_titleBgmTimer); _titleBgmTimer = 0; }
      try { titleBgm.volume = 0; } catch (e) {}
      if (!titleBgm.paused) { try { titleBgm.pause(); } catch (e) {} }
      return;
    }
    const want = _titleBgmTargetOn();
    if (want) {
      if (!_titleBgmUnlocked) return; // 첫 사용자 제스처 전에는 play() 시도 안 함
      if (_titleBgmWant && !titleBgm.paused) return;
      _titleBgmPlayNow();
    } else {
      if (_titleBgmWant || (!titleBgm.paused && !_titleBgmStopping)) _titleBgmFadeOutNow();
    }
  }
  function titleBgmGestureUnlock() {
    // iOS Safari: pointerdown/touchstart/click 제스처 핸들러 안에서 직접 play() 호출해야 허용됨
    if (!titleBgm || !soundOn) return;
    if (!_titleBgmTargetOn()) return;
    if (_titleBgmUnlocked && _titleBgmWant && !titleBgm.paused) return;
    _titleBgmUnlocked = true;
    _titleBgmPlayNow();
  }
  ["loginGateScreen", "titleScreen"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    ["pointerdown", "touchstart", "click"].forEach((ev) => el.addEventListener(ev, titleBgmGestureUnlock, { passive: true }));
  });
  window.__ws430 = {
    TITLE_BGM_VOL, titleBgmGestureUnlock, syncTitleBgm,
    getState: () => ({
      titleBgmPaused: titleBgm ? titleBgm.paused : null,
      titleBgmVolume: titleBgm ? Math.round(titleBgm.volume * 1000) / 1000 : null,
      titleBgmTime: titleBgm ? Math.round((titleBgm.currentTime || 0) * 100) / 100 : null,
      unlocked: _titleBgmUnlocked, want: _titleBgmWant, targetOn: _titleBgmTargetOn(), soundOn, mode,
    }),
  };
  const KIDS_SFX_FILES = { churuThrow: "assets/ws/sfx/churu_throw.wav?v=402", churuHappy: "assets/ws/sfx/churu_happy.wav?v=402" };
  // v596: 🔊 자녀 모드 SFX 도 Web Audio 단일 경로 — <audio> 풀(pool) 제거 · SFX_DEF 와 동일한 vol·gap 설정만 사용
  const KIDS_SFX_DEF = { churuThrow: { vol: 0.55, gap: 65 }, churuHappy: { vol: 0.50, gap: 95 } };
  // === v609: 🔊 로비/UI·낚시 합성 효과음 iOS HTMLAudio 경로 — v607 까지 Web Audio 오실레이터(darkTone/darkNoise/_tone)로만 나던 소리를 iOS 에서도 <audio>.play() 로 재생 ===
  // === v610: 🔊 남은 합성 효과음 전체 추가 — 녹 6종 · 꿀밍 반발 · 천둥 · 카지노 12종 · 고양이 15종 · 축복 텐션 · 제로백 8종 (같은 UI_SFX_FILES/UI_SFX_DEF 에 등록 · 풀 상한 66종 × 2 = 132) ===
  //   - WAV 는 기존 합성식의 피치·엔벨로프·로우패스를 그대로 렌더한 정적 파일(22050Hz mono 16bit · assets/ws/sfx/ui_*.wav · fish_*.wav) · 진폭은 합성 결과 그대로 베이크했으므로 volume = 1.0
  //   - 이름은 SFX_DEF 와 분리(UI_SFX_FILES · UI_SFX_DEF) — 비 iOS 는 기존 Web Audio 경로 그대로 · raw 프리페치 대상에도 추가되지 않음
  //   - 스로틀은 기존 _uiSfxGate / fishingSfxGate 를 그대로 사용 (cfg.gap 은 UI_SFX_DEF 참고값)
  const UI_SFX_FILES = {
    uiClick: "assets/ws/sfx/ui_click.wav?v=1",
    uiOpen: "assets/ws/sfx/ui_open.wav?v=1",
    uiClose: "assets/ws/sfx/ui_close.wav?v=1",
    uiConfirm: "assets/ws/sfx/ui_confirm.wav?v=1",
    uiSuccess: "assets/ws/sfx/ui_success.wav?v=1",
    uiBigWin: "assets/ws/sfx/ui_bigwin.wav?v=1",
    uiFail: "assets/ws/sfx/ui_fail.wav?v=1",
    fishCatch: "assets/ws/sfx/fish_catch.wav?v=1",
    fishFail: "assets/ws/sfx/fish_fail.wav?v=1",
    fishRare: "assets/ws/sfx/fish_rare.wav?v=1",
    // v610: 남은 합성 효과음 전체 — 녹 6종 · 꿀밍 반발 · 천둥 · 카지노 12종 · 고양이 15종 · 축복 텐션 · 제로백 8종
    nokEvap: "assets/ws/sfx/nok_evap.wav?v=1",
    nokDash: "assets/ws/sfx/nok_dash.wav?v=1",
    nokGale: "assets/ws/sfx/nok_gale.wav?v=1",
    nokRecall: "assets/ws/sfx/nok_recall.wav?v=1",
    nokSnare: "assets/ws/sfx/nok_snare.wav?v=1",
    nokPlume: "assets/ws/sfx/nok_plume.wav?v=1",
    palRepel: "assets/ws/sfx/pal_repel.wav?v=1",
    thunder: "assets/ws/sfx/thunder.wav?v=1",
    casinoSpin0: "assets/ws/sfx/casino_spin_0.wav?v=1",
    casinoSpin1: "assets/ws/sfx/casino_spin_1.wav?v=1",
    casinoSpin2: "assets/ws/sfx/casino_spin_2.wav?v=1",
    casinoSpin3: "assets/ws/sfx/casino_spin_3.wav?v=1",
    casinoStop0: "assets/ws/sfx/casino_stop_0.wav?v=1",
    casinoStop1: "assets/ws/sfx/casino_stop_1.wav?v=1",
    casinoStop2: "assets/ws/sfx/casino_stop_2.wav?v=1",
    casinoReach: "assets/ws/sfx/casino_reach.wav?v=1",
    casinoMiss: "assets/ws/sfx/casino_miss.wav?v=1",
    casinoWin: "assets/ws/sfx/casino_win.wav?v=1",
    casinoRev: "assets/ws/sfx/casino_rev.wav?v=1",
    casinoJackpot: "assets/ws/sfx/casino_jackpot.wav?v=1",
    catMeow0: "assets/ws/sfx/cat_meow_0.wav?v=1",
    catMeow1: "assets/ws/sfx/cat_meow_1.wav?v=1",
    catMeow2: "assets/ws/sfx/cat_meow_2.wav?v=1",
    catMeow3: "assets/ws/sfx/cat_meow_3.wav?v=1",
    catMeow4: "assets/ws/sfx/cat_meow_4.wav?v=1",
    catPurr0: "assets/ws/sfx/cat_purr_0.wav?v=1",
    catPurr1: "assets/ws/sfx/cat_purr_1.wav?v=1",
    catPurr2: "assets/ws/sfx/cat_purr_2.wav?v=1",
    catPurr3: "assets/ws/sfx/cat_purr_3.wav?v=1",
    catPurr4: "assets/ws/sfx/cat_purr_4.wav?v=1",
    catPurr5: "assets/ws/sfx/cat_purr_5.wav?v=1",
    catPurr6: "assets/ws/sfx/cat_purr_6.wav?v=1",
    catSuccess: "assets/ws/sfx/cat_success.wav?v=1",
    catFail: "assets/ws/sfx/cat_fail.wav?v=1",
    blessTension: "assets/ws/sfx/bless_tension.wav?v=1",
    zbBeep: "assets/ws/sfx/zb_beep.wav?v=1",
    zbGo: "assets/ws/sfx/zb_go.wav?v=1",
    zbPerfect: "assets/ws/sfx/zb_perfect.wav?v=1",
    zbDabo: "assets/ws/sfx/zb_dabo.wav?v=1",
    zbGood: "assets/ws/sfx/zb_good.wav?v=1",
    zbOk: "assets/ws/sfx/zb_ok.wav?v=1",
    zbBad: "assets/ws/sfx/zb_bad.wav?v=1",
    zbFinish: "assets/ws/sfx/zb_finish.wav?v=1",
    // v639: 🎆 캐릭터별 공격·시그니처 SFX 9종 — Web Audio 합성을 그대로 베이크한 정적 WAV (iOS HTMLAudio 경로 전용)
    atkPal:  "assets/ws/sfx/atk_pal.wav?v=642",
    atkKwon: "assets/ws/sfx/atk_kwon.wav?v=642",
    atkAe:   "assets/ws/sfx/atk_ae.wav?v=642",
    atkLib:  "assets/ws/sfx/atk_lib.wav?v=642",
    atkNok:  "assets/ws/sfx/atk_nok.wav?v=642",
    sigPal:  "assets/ws/sfx/sig_pal.wav?v=642",
    sigKwon: "assets/ws/sfx/sig_kwon.wav?v=642",
    sigAe:   "assets/ws/sfx/sig_ae.wav?v=642",
    sigLib:  "assets/ws/sfx/sig_lib.wav?v=642",
  };
  const UI_SFX_DEF = {
    uiClick:   { vol: 1.0, gap: 45 },
    uiOpen:    { vol: 1.0, gap: 70 },
    uiClose:   { vol: 1.0, gap: 120 },
    uiConfirm: { vol: 1.0, gap: 80 },
    uiSuccess: { vol: 1.0, gap: 110 },
    uiBigWin:  { vol: 1.0, gap: 160 },
    uiFail:    { vol: 1.0, gap: 120 },
    fishCatch: { vol: 1.0, gap: 55 },
    fishFail:  { vol: 1.0, gap: 110 },
    fishRare:  { vol: 1.0, gap: 180 },
    // v610: 남은 합성 효과음 전체 (진폭 베이크 → vol 1.0 · gap 은 참고값)
    nokEvap:   { vol: 1.0, gap: 40 },
    nokDash:   { vol: 1.0, gap: 80 },
    nokGale:   { vol: 1.0, gap: 110 },
    nokRecall: { vol: 1.0, gap: 80 },
    nokSnare:  { vol: 1.0, gap: 90 },
    nokPlume:  { vol: 1.0, gap: 160 },
    palRepel:  { vol: 1.0, gap: 200 },
    thunder:   { vol: 1.0, gap: 900 },
    casinoSpin0: { vol: 1.0, gap: 60 },
    casinoSpin1: { vol: 1.0, gap: 60 },
    casinoSpin2: { vol: 1.0, gap: 60 },
    casinoSpin3: { vol: 1.0, gap: 60 },
    casinoStop0: { vol: 1.0, gap: 70 },
    casinoStop1: { vol: 1.0, gap: 70 },
    casinoStop2: { vol: 1.0, gap: 70 },
    casinoReach:   { vol: 1.0, gap: 120 },
    casinoMiss:    { vol: 1.0, gap: 120 },
    casinoWin:     { vol: 1.0, gap: 150 },
    casinoRev:     { vol: 1.0, gap: 150 },
    casinoJackpot: { vol: 1.0, gap: 200 },
    catMeow0: { vol: 1.0, gap: 70 },
    catMeow1: { vol: 1.0, gap: 70 },
    catMeow2: { vol: 1.0, gap: 70 },
    catMeow3: { vol: 1.0, gap: 70 },
    catMeow4: { vol: 1.0, gap: 70 },
    catPurr0: { vol: 1.0, gap: 90 },
    catPurr1: { vol: 1.0, gap: 90 },
    catPurr2: { vol: 1.0, gap: 90 },
    catPurr3: { vol: 1.0, gap: 90 },
    catPurr4: { vol: 1.0, gap: 90 },
    catPurr5: { vol: 1.0, gap: 90 },
    catPurr6: { vol: 1.0, gap: 90 },
    catSuccess: { vol: 1.0, gap: 120 },
    catFail:    { vol: 1.0, gap: 120 },
    blessTension: { vol: 1.0, gap: 400 },
    zbBeep:    { vol: 1.0, gap: 80 },
    zbGo:      { vol: 1.0, gap: 120 },
    zbPerfect: { vol: 1.0, gap: 60 },
    zbDabo:    { vol: 1.0, gap: 80 },
    zbGood:    { vol: 1.0, gap: 60 },
    zbOk:      { vol: 1.0, gap: 60 },
    zbBad:     { vol: 1.0, gap: 80 },
    zbFinish:  { vol: 1.0, gap: 200 },
    // v639: 🎆 캐릭터별 공격·시그니처 SFX 9종 (합성 진폭 × 마스터 0.82 베이크 → vol 1.0 · gap 은 SFX639_GAPS 와 동일)
    atkPal:  { vol: 1.0, gap: 60 },
    atkKwon: { vol: 1.0, gap: 55 },
    atkAe:   { vol: 1.0, gap: 55 },
    atkLib:  { vol: 1.0, gap: 55 },
    atkNok:  { vol: 1.0, gap: 60 },
    sigPal:  { vol: 1.0, gap: 180 },
    sigKwon: { vol: 1.0, gap: 180 },
    sigAe:   { vol: 1.0, gap: 180 },
    sigLib:  { vol: 1.0, gap: 180 },
  };
  function playKidsSfx(name) {
    // v596: HTMLAudio 풀 제거 → SFX_DEF 11종과 동일한 playSfxBuffer(Web Audio AudioBuffer + GainNode) 단일 경로
    playSfxBuffer(name);
  }
  function unlockKidsBgmGesture() {
    // iOS Safari: 사용자 제스처 안에서 한 번 재생/정지해 두면 이후 rAF에서도 play() 허용
    if (!soundOn) return;
    try {
      kidsBgm.muted = true;
      const p = kidsBgm.play();
      if (p && p.then) p.then(() => { kidsBgm.pause(); try { kidsBgm.currentTime = 0; } catch (e) {} kidsBgm.muted = false; }).catch(() => { kidsBgm.muted = false; });
      else { kidsBgm.pause(); kidsBgm.muted = false; }
    } catch (e) { try { kidsBgm.muted = false; } catch (e2) {} }
  }
  function syncBgm() {
    try { syncTitleBgm(); } catch (e) {} // v430: 타이틀 BGM — 타이틀·게이트에서만 재생, 게임 진입 시 페이드아웃
    const _kidsBgmOn = (typeof isKidsModeActive === "function") && isKidsModeActive();
    if (_kidsBgmOn) {
      // 자녀 모드: 고양이동산 전용 BGM은 (자녀 모드 && play 상태 && 음소거 아님)일 때만 루프 재생
      if (!bgm.paused) bgm.pause();
      const wantKids = soundOn && mode === "play";
      if (wantKids) {
        if (kidsBgm.paused) kidsBgm.play().catch(() => {});
      } else if (!kidsBgm.paused) {
        kidsBgm.pause(); // 일시정지·레벨업·결과·타이틀·모드 전환 시 정지
      }
      return;
    }
    if (!kidsBgm.paused) kidsBgm.pause(); // 일반·랭크: 자녀 모드 BGM 정지
    if (!soundOn || mode === "title" || mode === "gameover") {
      bgm.pause();
      return;
    }
    if (bgm.paused) bgm.play().catch(() => {});
  }
  // v592: 🔊 iOS Safari 오디오 재언락 헬퍼 — 인터럽트/백그라운드 복귀 뒤 다음 사용자 제스처에서 Web Audio 재언락 (v596: HTMLAudio SFX 풀 제거)
  function _markAudioNeedsReunlock() {
    _sfxUnlockReset = true;
    _audioNeedsGesture = true;
  }
  function _onAudioCtxStateChange(ctx) {
    try {
      if (!ctx || ctx !== actx) return;
      const st = String(ctx.state || "");
      if (st === "interrupted") {
        // iOS Safari: 통화·카톡·잠금·백그라운드로 오디오 세션 중단 → 다음 제스처에서 재언락
        _markAudioNeedsReunlock();
        _audioInterruptResumeTried = false;
      } else if (st === "running") {
        _audioNeedsGesture = false;
        _audioInterruptResumeTried = false;
      } else if (st === "closed") {
        _markAudioNeedsReunlock();
      }
    } catch (e) {}
  }
  function _attachAudioStateWatcher(ctx) {
    if (!ctx) return;
    try {
      if (typeof ctx.addEventListener === "function") {
        ctx.addEventListener("statechange", () => _onAudioCtxStateChange(ctx));
      } else {
        ctx.onstatechange = () => _onAudioCtxStateChange(ctx);
      }
    } catch (e) {}
  }
  function _makeAudioContext() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    let ctx = null;
    try { ctx = new AC(); } catch (e) { return null; }
    if (!ctx) return null;
    actx = ctx;
    _attachAudioStateWatcher(ctx);
    try {
      // Reusable dark noise buffer for heavy thuds/crackle/whip hiss
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.4));
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { noiseBuf = null; }
    // v596: 새 컨텍스트 — 이전 디코딩 버퍼 폐기 후 raw ArrayBuffer 캐시에서 즉시 재디코딩 (추가 네트워크 0)
    try { _resetSfxDecoded(); _preloadSfxBuffers(); } catch (e) {}
    return ctx;
  }
  function _recreateAudioContext() {
    // v592: 닫혔거나 제스처로도 안 풀리는 컨텍스트만 교체 (0.8초 디바운스로 남발 방지)
    const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    if (now - _actxRecreateAt < 800) return actx;
    _actxRecreateAt = now;
    const old = actx;
    actx = null;
    try { if (old && typeof old.close === "function") { const p = old.close(); if (p && p.catch) p.catch(() => {}); } } catch (e) {}
    // v596: 새 컨텍스트 — 이전 디코딩 버퍼는 쓸 수 없으므로 비우고 raw 캐시에서 재디코딩 (_makeAudioContext 내부에서 수행)
    _resetSfxDecoded();
    noiseBuf = null;
    const ctx = _makeAudioContext();
    _audioInterruptResumeTried = false;
    return ctx;
  }
  function _recoverAudioOnGesture() {
    if (!actx) return;
    const st = String(actx.state || "");
    if (st === "closed") { _recreateAudioContext(); _audioNeedsGesture = false; return; }
    if (st === "running") { _audioNeedsGesture = false; _audioInterruptResumeTried = false; return; }
    if (st !== "interrupted" && st !== "suspended") return;
    // 제스처 핸들러 안에서만 iOS 가 resume 을 허용 → 동기 호출
    try { const p = actx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    if (_audioNeedsGesture && _audioInterruptResumeTried && (now - _audioResumeTriedAt) > 700) {
      // 이전 제스처에서도 resume 이 안 풀림 → 새 AudioContext 로 안전 교체
      _recreateAudioContext();
      _audioNeedsGesture = false;
    } else {
      _audioInterruptResumeTried = true;
    }
    _audioResumeTriedAt = now;
  }
  function ensureAudio() {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== "playback") {
        navigator.audioSession.type = "playback";
      }
    } catch (e) {}
    try {
      if (!actx) {
        _makeAudioContext();
      } else if (actx.state === "closed") {
        _recreateAudioContext(); // v592: 닫힌 컨텍스트는 resume 불가 → 새 컨텍스트로 재생성
      }
      if (actx && (actx.state === "suspended" || actx.state === "interrupted")) {
        const p = actx.resume();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (e) {}
    try { syncBgm(); } catch (e) {}
  }
  function unlockAudioGesture() {
    if (!soundOn) return;
    ensureAudio();
    try { _recoverAudioOnGesture(); } catch (e) {} // v592: interrupted/closed/멈춘 suspended 복구
    try { titleBgmGestureUnlock(); } catch (e) {} // v430: 타이틀 BGM은 첫 사용자 제스처에서 바로 재생 (iOS Safari)
    try { unlockSfxAudio(); } catch (e) {} // v596: Web Audio 단일 언락 — 무음 AudioBufferSourceNode 1회(0.3s 디바운스) + resume + 버퍼 디코딩
  }
  window.addEventListener("pointerdown", unlockAudioGesture, { passive: true });
  window.addEventListener("touchstart", unlockAudioGesture, { passive: true });
  window.addEventListener("touchend", unlockAudioGesture, { passive: true }); // v492: iOS 사파리 버전에 따라 touchend/click 에서만 언락되는 케이스 커버
  window.addEventListener("click", unlockAudioGesture, { passive: true });
  // v592: 백그라운드/잠금/카톡 복귀(visible · pageshow · focus) 시 오디오 재언락 허용 (v596: Web Audio 단일 경로 재개·재디코딩)
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      _markAudioNeedsReunlock();
      if (soundOn) ensureAudio();
    }
  });
  window.addEventListener("pageshow", () => { _markAudioNeedsReunlock(); if (soundOn) ensureAudio(); });
  window.addEventListener("focus", () => { _markAudioNeedsReunlock(); if (soundOn) ensureAudio(); });
  // v575: PC 크롬 첫 클릭에서 actx 가 suspended 인 채로 노드를 쏘면 무음으로 씹힘 → resume 완료 직후 1회만 지연 실행
  //   (250ms 이내에 풀린 resume 만 재생 · 늦게 풀린 건 뒤늦게 터지는 잡음이 되므로 드롭 · 이미 running 이면 지연 0ms 즉시 실행)
  function _withRunningAudio(fn) {
    if (!soundOn) return;
    ensureAudio();
    if (!actx) return;
    if (actx.state === "running") { fn(); return; }
    let done = false;
    const t0 = performance.now();
    try {
      actx.resume().then(() => {
        if (done) return;
        done = true;
        if (performance.now() - t0 > 250) return;
        if (actx && actx.state === "running") fn();
      }).catch(() => {});
    } catch (e) {}
  }
  function darkTone(freq, dur, type = "sawtooth", vol = 0.08, endF = null, lpFreq = 420, delay = 0) {
    if (!soundOn) return;
    _withRunningAudio(() => {
      if (!actx) return;
      const t = actx.currentTime + delay;
      const o = actx.createOscillator();
      const f = actx.createBiquadFilter();
      const g = actx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (endF) o.frequency.exponentialRampToValueAtTime(Math.max(24, endF), t + dur);
      f.type = "lowpass";
      f.frequency.setValueAtTime(lpFreq, t);
      f.Q.setValueAtTime(2.5, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
      o.connect(f); f.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    });
  }
  function darkNoise(dur, vol = 0.08, filterType = "lowpass", freq = 360, endFreq = 90, delay = 0) {
    if (!soundOn) return;
    _withRunningAudio(() => {
      if (!actx || !noiseBuf) return;
      const t = actx.currentTime + delay;
      const src = actx.createBufferSource();
      src.buffer = noiseBuf;
      const f = actx.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(freq, t);
      if (endFreq) f.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
      const g = actx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(f); f.connect(g); g.connect(actx.destination);
      src.start(t); src.stop(t + dur + 0.02);
    });
  }
  // v596: 🔊 SFX 100% Web Audio 단일 경로 — SFX_DEF 11종 + KIDS_SFX_DEF 2종 모두
  //   HTMLAudio <audio> SFX 풀(pool) 완전 제거 · AudioContext + 디코딩 AudioBuffer + GainNode(정확한 cfg.vol)
  //   pool 수치 제거 (AudioBufferSourceNode 는 겹쳐 재생 가능 · gap 스로틀만 유지)
  const SFX_DEF = {
    whip:     { vol: 0.14, gap: 95 },
    pop:      { vol: 0.65, gap: 70 },
    resist:   { vol: 0.14, gap: 85 },
    miss:     { vol: 0.45, gap: 60 },
    block:    { vol: 0.55, gap: 60 },
    taliOk:   { vol: 0.60, gap: 50 },
    taliFail: { vol: 0.55, gap: 50 },
    hurt:     { vol: 0.65, gap: 60 },
    lvup:     { vol: 0.55, gap: 80 },
    boss:     { vol: 0.62, gap: 200 },
    clear:    { vol: 0.65, gap: 200 },
  };
  const lastSfx = {};          // 사운드별 gap 스로틀 시각(ms) — SFX_DEF · KIDS_SFX_DEF 공용
  const sfxRaw = {};           // v596: 이름별 원본 ArrayBuffer 캐시 (actx 재생성 시 재디코딩만 · 추가 네트워크 0)
  const sfxRawLoading = {};    // v596: 원본 ArrayBuffer 요청 진행 중
  const sfxBuffers = {};       // v596: 현재 actx 에서 디코딩된 AudioBuffer
  const sfxDecodeLoading = {}; // v596: 현재 actx 기준 디코딩 진행 중
  function _sfxCfg(name) { return SFX_DEF[name] || KIDS_SFX_DEF[name] || null; }
  function _sfxUrl(name) { return SFX_DEF[name] ? `assets/ws/sfx/${name}.wav?v=1` : (UI_SFX_FILES[name] || KIDS_SFX_FILES[name] || ""); } // v609: UI/낚시 합성음 정적 WAV 추가
  // === v607: 🔊 iOS Safari HTMLAudio SFX 경로 — iOS(사설 브라우징 포함)에서는 Web Audio 가 무음이어도 BGM 과 같은 <audio>.play() 는 정상 재생 ===
  //   - iOS 감지(UA iPhone/iPad/iPod + iPadOS MacIntel 터치)일 때만 playSfxBuffer 가 HTMLAudio 로 분기 · 그 외는 기존 Web Audio 그대로
  //   - 사운드 이름당 최대 2개 · 전체 최대 IOS_SFX_POOL_MAX_TOTAL 개 <audio> 를 재생 시점에만 지연 생성 (제스처에서 일괄 .play() 폭격 없음 · v610: 66종 × 2 = 132)
  //   - 멈췄거나 끝난 요소 재사용(currentTime = 0) · volume = cfg.vol(0..1 clamp) · .play().catch(() => {}) · soundOn·cfg.gap 스로틀 동일
  const _isIosAudio = (() => { try { const ua = navigator.userAgent || ""; return /iP(hone|ad|od)/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); } catch (e) { return false; } })();
  const IOS_SFX_POOL_MAX_PER_NAME = 2; // 사운드 이름당 최대 <audio> 슬롯
  const IOS_SFX_POOL_MAX_TOTAL = 150;  // v639: 전체 <audio> 요소 상한 (기존 66 + 캐릭 공격·시그니처 9 = 75종 × 2 = 150)
  const _iosSfxPool = {};              // name -> [HTMLAudioElement] (재생할 때만 지연 생성)
  let _iosSfxPoolTotal = 0;            // 생성된 iOS SFX <audio> 요소 총수
  let _iosSfxPlayCalls = 0;            // v607: iOS HTMLAudio .play() 호출 횟수 (검증용)
  function _iosSfxPickEl(name) {
    let arr = _iosSfxPool[name];
    if (!arr) arr = _iosSfxPool[name] = [];
    // 1) 이미 만들어 둔 요소 중 멈췄거나 끝난 것 재사용
    for (let i = 0; i < arr.length; i++) {
      const el = arr[i];
      try { if (el && (el.paused || el.ended)) return el; } catch (e) {}
    }
    // 2) 이름당 슬롯 여유 → 재생 시점에 지연 생성 (전체 상한에 닿으면 새로 만들지 않고 기존 요소 재사용)
    if (arr.length < IOS_SFX_POOL_MAX_PER_NAME) {
      if (_iosSfxPoolTotal >= IOS_SFX_POOL_MAX_TOTAL) return arr[0] || null;
      const url = _sfxUrl(name);
      if (!url || typeof Audio === "undefined") return null;
      try {
        const el = new Audio(url);
        el.preload = "auto";
        arr.push(el);
        _iosSfxPoolTotal++;
        return el;
      } catch (e) { return null; }
    }
    // 3) 이름당 2개 모두 재생 중 → 가장 오래된 요소를 처음부터 다시 재생
    return arr[0] || null;
  }
  function _playIosHtmlSfx(name, cfg) {
    try {
      if (typeof navigator !== "undefined" && navigator.audioSession && navigator.audioSession.type !== "playback") {
        navigator.audioSession.type = "playback"; // iOS: BGM 과 같은 재생 세션 유지
      }
    } catch (e) {}
    const el = _iosSfxPickEl(name);
    if (!el) return;
    try { if (!el.paused && typeof el.pause === "function") el.pause(); } catch (e) {}
    try { el.currentTime = 0; } catch (e) {}
    try { el.volume = Math.max(0, Math.min(1, Number(cfg.vol) || 0)); } catch (e) {}
    try {
      _iosSfxPlayCalls++;
      const p = el.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
      else if (p && typeof p.then === "function") p.then(() => {}, () => {});
    } catch (e) {}
  }
  function _resetSfxDecoded() {
    // v596: AudioContext 가 새로 만들어질 때만 호출 — 이전 컨텍스트에서 디코딩한 버퍼는 폐기(raw 캐시는 유지)
    for (const k of Object.keys(sfxBuffers)) delete sfxBuffers[k];
    for (const k of Object.keys(sfxDecodeLoading)) delete sfxDecodeLoading[k];
  }
  function _fetchSfxRaw(name) {
    // v596: 원본 WAV 바이트를 미리 fetch — actx 가 아직 없어도 안전 (디코딩은 actx 생성 후)
    const url = _sfxUrl(name);
    if (!url || sfxRaw[name] || sfxRawLoading[name]) return;
    if (typeof fetch !== "function") return;
    sfxRawLoading[name] = true;
    try {
      fetch(url)
        .then((r) => { if (r && r.ok === false) throw new Error("sfx fetch " + r.status); return r.arrayBuffer(); })
        .then((b) => {
          sfxRawLoading[name] = false;
          if (!b) return;
          sfxRaw[name] = b;
          _decodeSfxBuffer(name); // actx 가 이미 있으면 즉시 디코딩
        })
        .catch(() => { sfxRawLoading[name] = false; });
    } catch (e) {
      sfxRawLoading[name] = false;
    }
  }
  function _prefetchSfxRawAll() {
    if (_isIosAudio) return; // v607: iOS Safari 는 HTMLAudio 경로 — Web Audio 용 raw WAV 프리페치 안 함
    for (const name of Object.keys(SFX_DEF)) _fetchSfxRaw(name);
    for (const kname of Object.keys(KIDS_SFX_DEF)) _fetchSfxRaw(kname);
  }
  function _decodeSfxBuffer(name) {
    const ctx = actx;
    const raw = sfxRaw[name];
    if (!ctx || !raw || sfxBuffers[name] || sfxDecodeLoading[name]) return;
    if (typeof ctx.decodeAudioData !== "function") return;
    sfxDecodeLoading[name] = true;
    let settled = false; // 콜백+프로미스 양쪽에서 같은 결과가 두 번 들어와도 한 번만 집계
    const done = (buf) => {
      if (settled) return;
      settled = true;
      if (ctx !== actx) return; // 디코딩 도중 컨텍스트 교체 → 폐기 (새 컨텍스트가 raw 로 즉시 재디코딩)
      sfxDecodeLoading[name] = false;
      if (buf) sfxBuffers[name] = buf;
    };
    const fail = () => {
      if (settled) return;
      settled = true;
      if (ctx !== actx) return;
      sfxDecodeLoading[name] = false;
    };
    try {
      // decodeAudioData 는 넘긴 ArrayBuffer 를 detach 하므로 반드시 복사본 전달 — raw 캐시는 재디코딩용으로 보존
      const copy = (typeof raw.slice === "function") ? raw.slice(0) : raw;
      const p = ctx.decodeAudioData(copy, done, fail);
      if (p && typeof p.then === "function") p.then(done).catch(fail);
    } catch (e) { fail(e); }
  }
  function _preloadSfxBuffers() {
    if (_isIosAudio) return; // v607: iOS Safari 는 HTMLAudio 경로 — AudioBuffer 디코딩 안 함
    // v596: 일괄 raw 프리페치 + 보유 raw 즉시 디코딩 (actx 없으면 프리페치만)
    _prefetchSfxRawAll();
    if (!actx) return;
    for (const name of Object.keys(SFX_DEF)) _decodeSfxBuffer(name);
    for (const kname of Object.keys(KIDS_SFX_DEF)) _decodeSfxBuffer(kname);
  }
  // v596: 🔊 첫 사용자 제스처 언락 — HTMLAudio 풀 폭격 제거 · 단일 무음 AudioBufferSourceNode 1회 + resume (0.3초 디바운스)
  function unlockSfxAudio() {
    if (_isIosAudio) return; // v607: iOS Safari — 제스처에서 HTMLAudio 일괄 .play() 없음 · audioSession.type="playback" 은 ensureAudio() 가 담당
    try { _preloadSfxBuffers(); } catch (e) {}
    const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    if (!_sfxUnlockReset && now - _sfxUnlockAt < 300) return;
    _sfxUnlockReset = false;
    _sfxUnlockAt = now;
    if (!actx) return;
    try {
      if (actx.state !== "running") { const p = actx.resume(); if (p && p.catch) p.catch(() => {}); }
    } catch (e) {}
    try {
      const b = actx.createBuffer(1, 1, 22050);
      const s = actx.createBufferSource();
      s.buffer = b;
      s.connect(actx.destination);
      s.start(0);
    } catch (e) {}
  }
  // v596: 🔊 단일 재생 경로 — AudioBufferSourceNode → GainNode(cfg.vol) → destination (SFX_DEF 11종 + KIDS 2종 공용)
  // v607: iOS Safari(_isIosAudio)는 BGM 과 같은 HTMLAudio 마이크로 풀로 분기 · PC Chrome·Android 는 기존 Web Audio 경로 그대로
  function playSfxBuffer(name) {
    if (!soundOn) return;
    const cfg = _sfxCfg(name);
    if (!cfg) return;
    const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    if (now - (lastSfx[name] || 0) < (cfg.gap || 0)) return; // 가벼운 스로틀 — 연속 처치에도 찢어지지 않게
    lastSfx[name] = now;
    if (_isIosAudio) { _playIosHtmlSfx(name, cfg); return; } // v607: iOS Safari — HTMLAudio(<audio>.play) 경로
    try {
      if (!actx || actx.state !== "running") ensureAudio(); // v492: suspended/interrupted 면 재개 시도 (제스처 밖이면 조용히 실패)
    } catch (e) {}
    if (!actx) return; // v596: AudioContext 미지원 브라우저 → 조용히 무음 (throw 0)
    if (actx.state !== "running") return; // 아직 재개 전 → 다음 제스처부터 재생
    const buf = sfxBuffers[name];
    if (!buf) { _fetchSfxRaw(name); _decodeSfxBuffer(name); return; } // 처음 한 번은 버퍼 준비로 대체 (다음 재생부터 즉시)
    try {
      const ctx = actx;
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = buf;
      g.gain.value = cfg.vol; // v596: 정확한 볼륨
      src.connect(g);
      g.connect(ctx.destination);
      src.start(0);
    } catch (e) {}
  }
  function playSfxWav(name) { playSfxBuffer(name); }
  try { if (typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext)) _prefetchSfxRawAll(); } catch (e) {}
  // === v639: 🎆 전 캐릭터 공격·스킬 SFX 업그레이드 — Web Audio 합성 (외부 MP3 없음 · soundOn 100% 준수) ===
  //   · 캐릭터별 기본 공격 5종(atkPal/atkKwon/atkAe/atkLib/atkNok) + 시그니처 4종(sigPal/sigKwon/sigAe/sigLib)
  //   · 모든 합성음은 공용 마스터 Gain(SFX639_MASTER_GAIN 0.82)로 합산 → 클리핑 방지
  //   · 이름별 최소 재발음 간격(SFX639_GAPS 55~180ms) + 0.22초 창 동시 발음 상한(SFX639_VOICE_MAX 12) → 겹침·렉 방지
  //   · iOS Safari(_isIosAudio)는 같은 합성을 베이크한 정적 WAV(UI_SFX_FILES · v610 방식)를 HTMLAudio 로 재생
  const SFX639_MASTER_GAIN = 0.82; // 전체 Gain 안전 리밋 (< 1 · 합산 클리핑 방지)
  const SFX639_VOICE_MAX = 12;     // 0.22초 창 안 최대 동시 발음 수 (초과 시 새 발음 드롭)
  const SFX639_VOICE_WIN = 220;    // 동시 발음 집계 창(ms)
  const SFX639_GAPS = { atkPal: 60, atkKwon: 55, atkAe: 55, atkLib: 55, atkNok: 60, sigPal: 180, sigKwon: 180, sigAe: 180, sigLib: 180 };
  // 이벤트 튜플 — t: ["t", freq, dur, type, vol, endF, lpFreq, delay] (darkTone 동일 식) · n: ["n", dur, vol, filterType, freq, endFreq, delay] (darkNoise 동일 식)
  const SFX639_DEF = {
    // 꿀밍: 맑은 금속 성광 스윙 — 짧은 장 베기(밴드패스 스윽) + 은은한 밸 하모닉
    atkPal: [
      ["n", 0.11, 0.05, "bandpass", 1700, 5200, 0],
      ["t", 880, 0.09, "triangle", 0.07, 1320, 4200, 0],
      ["t", 1318.51, 0.2, "sine", 0.042, null, 5200, 0.028],
      ["t", 587.33, 0.17, "triangle", 0.036, null, 3000, 0.012],
    ],
    // 권진아: 영롱한 황금 시계 차임 + 부드러운 틱
    atkKwon: [
      ["n", 0.035, 0.035, "highpass", 4200, 6400, 0],
      ["t", 2093, 0.03, "triangle", 0.032, null, 5200, 0],
      ["t", 1318.51, 0.18, "sine", 0.052, null, 5600, 0.012],
      ["t", 1975.53, 0.2, "sine", 0.034, null, 6000, 0.05],
    ],
    // 애: 맑은 유리/크리스탈 핑 + 가벼운 공명
    atkAe: [
      ["n", 0.06, 0.03, "highpass", 5200, 7600, 0],
      ["t", 1567.98, 0.16, "triangle", 0.045, null, 5200, 0],
      ["t", 2349.32, 0.2, "sine", 0.042, null, 6400, 0.014],
      ["t", 3135.96, 0.12, "sine", 0.022, null, 7200, 0.03],
    ],
    // 분주한도서관: 경쾌한 비전 스파크 + 짧은 플럽
    atkLib: [
      ["t", 392, 0.09, "triangle", 0.062, 523.25, 1800, 0],
      ["t", 783.99, 0.07, "triangle", 0.036, null, 3600, 0.02],
      ["n", 0.09, 0.04, "bandpass", 2800, 900, 0.01],
      ["t", 1046.5, 0.1, "sine", 0.022, null, 4800, 0.05],
    ],
    // 녹: 가벼운 바람 + 부채 스윽 (노이즈 밴드패스) — 경쾌하게
    atkNok: [
      ["n", 0.15, 0.06, "bandpass", 760, 3000, 0],
      ["n", 0.07, 0.028, "highpass", 3200, 5600, 0.03],
      ["t", 587.33, 0.11, "triangle", 0.04, 880, 2800, 0.01],
      ["t", 1760, 0.1, "sine", 0.024, null, 6000, 0.05],
    ],
    // 꿀밍 신성한 결계: 황금 성가 코드 + 결계 울림
    sigPal: [
      ["t", 130.81, 0.42, "triangle", 0.075, null, 700, 0],
      ["t", 523.25, 0.28, "triangle", 0.07, null, 3200, 0.02],
      ["t", 659.25, 0.28, "triangle", 0.065, null, 3600, 0.08],
      ["t", 783.99, 0.32, "triangle", 0.062, null, 4000, 0.14],
      ["t", 1567.98, 0.34, "sine", 0.042, null, 5600, 0.2],
      ["n", 0.3, 0.045, "bandpass", 700, 2600, 0.02],
    ],
    // 권진아 스톱: 시계 종 + 저음 정지감
    sigKwon: [
      ["t", 110, 0.52, "triangle", 0.09, 55, 520, 0],
      ["t", 880, 0.26, "triangle", 0.065, null, 4200, 0.02],
      ["t", 1174.66, 0.3, "sine", 0.058, null, 5200, 0.09],
      ["t", 587.33, 0.4, "sine", 0.046, null, 3600, 0.16],
      ["n", 0.24, 0.05, "lowpass", 900, 320, 0],
      ["n", 0.05, 0.038, "highpass", 4200, 6200, 0.02],
    ],
    // 애 앱솔루트 배리어: 보호막 전개 차임
    sigAe: [
      ["n", 0.2, 0.05, "highpass", 2800, 6200, 0],
      ["t", 329.63, 0.36, "triangle", 0.064, null, 1400, 0],
      ["t", 659.25, 0.22, "sine", 0.064, null, 4200, 0.02],
      ["t", 987.77, 0.24, "sine", 0.058, null, 5200, 0.08],
      ["t", 1318.51, 0.3, "sine", 0.054, null, 6000, 0.14],
      ["t", 1975.53, 0.36, "sine", 0.034, null, 7000, 0.22],
    ],
    // 분주한도서관 미러 이미지: 입체 더블 쉬머 (두 겹 아페지오)
    sigLib: [
      ["t", 523.25, 0.16, "triangle", 0.058, null, 3600, 0],
      ["t", 783.99, 0.18, "triangle", 0.054, null, 4000, 0.045],
      ["t", 1046.5, 0.22, "sine", 0.05, null, 5200, 0.09],
      ["t", 523.25 * 1.5, 0.16, "sine", 0.041, null, 4600, 0.06],
      ["t", 783.99 * 1.5, 0.18, "sine", 0.039, null, 5200, 0.105],
      ["t", 1046.5 * 1.5, 0.24, "sine", 0.036, null, 6000, 0.15],
      ["n", 0.24, 0.038, "bandpass", 1200, 4200, 0.02],
    ],
  };
  const _sfx639Last = {};      // 이름별 마지막 재발음 시각(ms)
  const _sfx639VoiceLog = [];   // 최근 발음 시각 목록 (동시 발음 상한용)
  let _sfx639Bus = null;       // 공용 마스터 GainNode (actx 당 1개)
  let _sfx639Played = 0;       // 검증용: 실제 재생된 합성음 횟수
  let _sfx639Dropped = 0;      // 검증용: 소리 토글/쓰로틀/상한으로 드롭된 횟수
  const _sfx639Log = [];       // 검증용: 마지막으로 재생된 SFX 이름 목록 (최대 200개)
  function _sfx639Allow(name) {
    const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    const gap = SFX639_GAPS[name] || 60;
    if (now - (_sfx639Last[name] || -1e9) < gap) { _sfx639Dropped++; return false; } // 같은 SFX 최소 재발음 간격
    while (_sfx639VoiceLog.length && now - _sfx639VoiceLog[0] > SFX639_VOICE_WIN) _sfx639VoiceLog.shift();
    if (_sfx639VoiceLog.length >= SFX639_VOICE_MAX) { _sfx639Dropped++; return false; } // 동시 발음 상한
    _sfx639Last[name] = now;
    _sfx639VoiceLog.push(now);
    return true;
  }
  function _sfx639BusNode() {
    if (!actx) return null;
    if (!_sfx639Bus || _sfx639Bus.context !== actx) {
      try {
        _sfx639Bus = actx.createGain();
        _sfx639Bus.gain.value = SFX639_MASTER_GAIN;
        _sfx639Bus.connect(actx.destination);
      } catch (e) { _sfx639Bus = null; }
    }
    return _sfx639Bus;
  }
  function _sfx639Tone(freq, dur, type, vol, endF, lpFreq, delay) {
    const t = actx.currentTime + (delay || 0);
    const o = actx.createOscillator();
    const f = actx.createBiquadFilter();
    const g = actx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endF) o.frequency.exponentialRampToValueAtTime(Math.max(24, endF), t + dur);
    f.type = "lowpass";
    f.frequency.setValueAtTime(lpFreq, t);
    f.Q.setValueAtTime(2.5, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(f); f.connect(g); g.connect(_sfx639Bus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function _sfx639Noise(dur, vol, filterType, freq, endFreq, delay) {
    if (!noiseBuf) return;
    const t = actx.currentTime + (delay || 0);
    const src = actx.createBufferSource();
    src.buffer = noiseBuf;
    const f = actx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(freq, t);
    if (endFreq) f.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
    const g = actx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(_sfx639Bus);
    src.start(t); src.stop(t + dur + 0.02);
  }
  function _sfx639Play(name) {
    if (!soundOn) return; // 음소거 100% 준수
    const evs = SFX639_DEF[name];
    if (!evs) return;
    if (!_sfx639Allow(name)) return;
    _sfx639Log.push(name);
    if (_sfx639Log.length > 200) _sfx639Log.shift();
    if (_isIosAudio) { _sfx639Played++; _playIosHtmlSfx(name, UI_SFX_DEF[name] || { vol: 1.0 }); return; } // iOS Safari — 베이크된 정적 WAV
    _withRunningAudio(() => {
      if (!actx || !_sfx639BusNode()) return;
      _sfx639Played++;
      for (let i = 0; i < evs.length; i++) {
        const e = evs[i];
        try {
          if (e[0] === "t") _sfx639Tone(e[1], e[2], e[3], e[4], e[5], e[6], e[7]);
          else _sfx639Noise(e[1], e[2], e[3], e[4], e[5], e[6]);
        } catch (err) {}
      }
    });
  }
  const sfx = {
    whip:     () => { if (isKidsModeActive()) { playKidsSfx("churuThrow"); return; } playSfxWav("whip"); }, // v402: 자녀 모드에서는 츄르투척 효과음으로 교체
    pop:      () => playSfxWav("pop"),
    resist:   () => playSfxWav("resist"),
    miss:     () => playSfxWav("miss"),
    block:    () => playSfxWav("block"),
    taliOk:   () => playSfxWav("taliOk"),
    taliFail: () => playSfxWav("taliFail"),
    hurt:     () => playSfxWav("hurt"),
    lvup:     () => playSfxWav("lvup"),
    boss:     () => playSfxWav("boss"),
    clear:    () => playSfxWav("clear"),
    // v639: 🎆 캐릭터별 기본 공격·시그니처 SFX — 기존 whip 은 적 탄막·궁극기용으로 유지
    basicAttack: (cid) => {
      if (isKidsModeActive()) { playKidsSfx("churuThrow"); return; } // 집사 모드 — 기존 츄르 투척 소리 유지
      if (cid === "paladin") _sfx639Play("atkPal");
      else if (cid === "kwon") _sfx639Play("atkKwon");
      else if (cid === "ae") _sfx639Play("atkAe");
      else if (cid === "nok") _sfx639Play("atkNok");
      else _sfx639Play("atkLib");
    },
    sigPal:  () => _sfx639Play("sigPal"),
    sigKwon: () => _sfx639Play("sigKwon"),
    sigAe:   () => _sfx639Play("sigAe"),
    sigLib:  () => _sfx639Play("sigLib"),
  };

  // v596: 🔊 효과음 단일 Web Audio 경로 검증 훅 (게임플레이 영향 없음 · 실데이터 쓰기 없음)
  window.__ws596 = {
    APP_VER, SFX_DEF, KIDS_SFX_DEF, KIDS_SFX_FILES, UI_SFX_DEF, UI_SFX_FILES, // v609: UI/낚시 합성음 HTMLAudio 매핑
    getState: () => ({
      actxExists: !!actx,
      actxState: actx ? String(actx.state || "") : "",
      soundOn: !!soundOn,
      sfxUnlockAt: _sfxUnlockAt,
      sfxUnlockReset: !!_sfxUnlockReset,
      audioNeedsGesture: !!_audioNeedsGesture,
      raw: Object.keys(sfxRaw).filter((k) => !!sfxRaw[k]),
      rawLoading: Object.keys(sfxRawLoading).filter((k) => !!sfxRawLoading[k]),
      decoded: Object.keys(sfxBuffers).filter((k) => !!sfxBuffers[k]),
      decodeLoading: Object.keys(sfxDecodeLoading).filter((k) => !!sfxDecodeLoading[k]),
      lastSfx: Object.assign({}, lastSfx),
      audioTags: (typeof document !== "undefined" && document.getElementsByTagName) ? document.getElementsByTagName("audio").length : -1,
      isIosAudio: !!_isIosAudio, // v607: iOS HTMLAudio SFX 경로 사용 여부
      iosSfxNames: Object.keys(_iosSfxPool), // v607: 지연 생성된 iOS <audio> 사운드 이름
      iosSfxEls: _iosSfxPoolTotal, // v607: iOS SFX <audio> 요소 수 (≤ IOS_SFX_POOL_MAX_TOTAL · v610: 132)
      iosSfxPlayCalls: _iosSfxPlayCalls, // v607: iOS HTMLAudio .play() 호출 횟수
    }),
    playForTest: (name) => { try { playSfxBuffer(name); return true; } catch (e) { return String(e); } },
    unlockForTest: () => { try { unlockSfxAudio(); return true; } catch (e) { return String(e); } },
    resetThrottleForTest: () => { for (const k of Object.keys(lastSfx)) lastSfx[k] = -1e9; return true; },
    getVol: (name) => { const c = _sfxCfg(name); return c ? c.vol : null; },
  };

  // === v443: 턴언데드 킬 — 펜타토닉 크리스탈음 제거, 기본 pop 효과음 복구 ===
  function sfxTuKill() {
    if (!soundOn) return;
    if (isKidsModeActive()) { playKidsSfx("churuHappy"); return; } // v402: 자녀 모드 — 고양이가 만족한 "냥-" 소리로 교체
    playSfxWav("pop");
  }

  // === v325: Weighted dark-fantasy UI SFX (warm stone/wood thump, parchment sweep, gold chime) ===
  // === v575: 🔊 로비 UI 효과음 밸런스 — 인게임 .wav(0.45~0.65)와 어우러지도록 합성 볼륨 3~4배 상향 + 로우패스 확대(따뜻한 나무/금빛 톤 유지, 날카로운 비프 금지) ===
  const _uiSfxLast = {};
  function _uiSfxGate(kind, ms) {
    const now = performance.now();
    if (now - (_uiSfxLast[kind] || 0) < ms) return false;
    _uiSfxLast[kind] = now;
    return true;
  }
  function sfxUiClick() {
    if (!soundOn) return;
    if (_isIosAudio) { if (!_uiSfxGate("click", 45)) return; _playIosHtmlSfx("uiClick", UI_SFX_DEF.uiClick); return; } // v609: iOS Safari — HTMLAudio 경로 (actx 무관)
    ensureAudio();
    if (!actx || !_uiSfxGate("click", 45)) return;
    // v575: low warm wooden/stone thump 220 -> 110Hz + soft high tick (never a harsh beep)
    darkTone(220, 0.075, "triangle", 0.26, 110, 1350);
    darkTone(340, 0.028, "square", 0.07, 240, 2800);
    darkNoise(0.035, 0.10, "lowpass", 2400, 600);
  }
  function sfxUiOpen() {
    if (!soundOn) return;
    if (_isIosAudio) { if (!_uiSfxGate("open", 70)) return; _playIosHtmlSfx("uiOpen", UI_SFX_DEF.uiOpen); return; } // v609: iOS Safari — HTMLAudio 경로
    ensureAudio();
    if (!actx || !_uiSfxGate("open", 70)) return;
    // v575: short warm parchment/stone drawer sweep
    darkNoise(0.15, 0.16, "bandpass", 380, 1600);
    darkTone(146.83, 0.16, "triangle", 0.22, 233.08, 1400);
  }
  function sfxUiClose() {
    if (!soundOn) return;
    if (_isIosAudio) { if (!_uiSfxGate("close", 120)) return; _playIosHtmlSfx("uiClose", UI_SFX_DEF.uiClose); return; } // v609: iOS Safari — HTMLAudio 경로
    ensureAudio();
    if (!actx || !_uiSfxGate("close", 120)) return;
    // v575: soft lower settle thud
    darkTone(196, 0.13, "triangle", 0.24, 82.41, 1200);
    darkNoise(0.09, 0.12, "lowpass", 1300, 320);
  }
  function sfxUiConfirm() {
    if (!soundOn) return;
    if (_isIosAudio) { if (!_uiSfxGate("confirm", 80)) return; _playIosHtmlSfx("uiConfirm", UI_SFX_DEF.uiConfirm); return; } // v609: iOS Safari — HTMLAudio 경로
    ensureAudio();
    if (!actx || !_uiSfxGate("confirm", 80)) return;
    // v575: warm metallic-gold dual chime (D5 -> A5) with a soft chest-note body
    darkTone(293.66, 0.16, "sine", 0.22, null, 2200);
    darkTone(587.33, 0.17, "triangle", 0.26, null, 3200);
    darkTone(880, 0.24, "triangle", 0.22, null, 3600, 0.065);
  }
  // === v583: 🪶 녹(nok) 전용 효과음 — WebAudio 합성 ===
  //  sfxNokEvap(): 깃털 5스택 증발 '샤각!' — 짧고 깔끔한 고음 하이패스 브러시 + 청량한 고음 3연음
  function sfxNokEvap() {
    if (!soundOn) return;
    if (_isIosAudio) { _playIosHtmlSfx("nokEvap", UI_SFX_DEF.nokEvap); return; } // v610: iOS Safari — HTMLAudio 경로
    ensureAudio();
    if (!actx) return;
    darkNoise(0.09, 0.07, "highpass", 3800, 6400);
    darkTone(1318.51, 0.085, "triangle", 0.075, null, 7200, 0.02);
    darkTone(1975.53, 0.13, "sine", 0.06, null, 9000, 0.055);
    darkTone(2637.02, 0.15, "sine", 0.035, null, 10000, 0.095);
  }
  //  sfxNokDash(): '깃털 스텝' 휙! — 바람 가르는 상승 whoosh(밴드패스 스윕) + 가벼운 시안 차임
  function sfxNokDash() {
    if (!soundOn) return;
    if (_isIosAudio) { _playIosHtmlSfx("nokDash", UI_SFX_DEF.nokDash); return; } // v610: iOS Safari — HTMLAudio 경로
    ensureAudio();
    if (!actx) return;
    darkNoise(0.2, 0.1, "bandpass", 520, 2600);
    darkNoise(0.12, 0.045, "highpass", 2800, 5200, 0.03);
    darkTone(392, 0.16, "triangle", 0.085, 784, 3200, 0.02);
    darkTone(1567.98, 0.12, "sine", 0.035, null, 6000, 0.08);
    // v639: 🎆 깃털 스텝 보강 — 가벼운 바람 가속음 + 밝은 차임 한 음 추가 (더 경쾌하게)
    darkTone(1174.66, 0.1, "sine", 0.03, null, 5600, 0.045);
    darkNoise(0.14, 0.04, "bandpass", 1800, 3600, 0.07);
  }
  // === v586: 🪶 녹 전용 스킬 8종 효과음 — WebAudio 합성 (다른 캐릭·자녀 모드 무변경) ===
  //  sfxNokGale(): 깃털 폭풍 · 바람의 질주 — 거세게 부는 바람 whoosh + 시안 바람 소리
  function sfxNokGale() {
    if (!soundOn) return;
    if (_isIosAudio) { _playIosHtmlSfx("nokGale", UI_SFX_DEF.nokGale); return; } // v610: iOS Safari — HTMLAudio 경로
    ensureAudio();
    if (!actx) return;
    darkNoise(0.36, 0.11, "bandpass", 420, 2400);
    darkNoise(0.26, 0.06, "highpass", 2200, 5200, 0.05);
    darkTone(329.63, 0.2, "triangle", 0.07, 659.25, 2600, 0.02);
    darkTone(1318.51, 0.14, "sine", 0.04, null, 7000, 0.12);
  }
  //  sfxNokRecall(): 깃털 거두기 — 민트빛 깃털이 빨려드는 상승 사인 + 맑은 회복 차임
  function sfxNokRecall() {
    if (!soundOn) return;
    if (_isIosAudio) { _playIosHtmlSfx("nokRecall", UI_SFX_DEF.nokRecall); return; } // v610: iOS Safari — HTMLAudio 경로
    ensureAudio();
    if (!actx) return;
    darkNoise(0.22, 0.06, "bandpass", 900, 3400);
    darkTone(523.25, 0.14, "sine", 0.07, 783.99, 4200, 0.02);
    darkTone(783.99, 0.16, "sine", 0.06, 1046.5, 5200, 0.09);
    darkTone(1046.5, 0.2, "triangle", 0.045, null, 6000, 0.16);
  }
  //  sfxNokSnare(): 날개 올가미 — 쫙 퍼지는 깃털 실(내려가는 스윕) + 금빛 팅 차임
  function sfxNokSnare() {
    if (!soundOn) return;
    if (_isIosAudio) { _playIosHtmlSfx("nokSnare", UI_SFX_DEF.nokSnare); return; } // v610: iOS Safari — HTMLAudio 경로
    ensureAudio();
    if (!actx) return;
    darkNoise(0.3, 0.08, "bandpass", 2600, 520);
    darkTone(880, 0.16, "triangle", 0.07, 587.33, 3200, 0.02);
    darkTone(587.33, 0.22, "sine", 0.05, null, 3600, 0.1);
  }
  //  sfxNokPlume(): 시조의 깃 — 울리는 거대 날개짓 + 황금·백색 성스러운 차임
  function sfxNokPlume() {
    if (!soundOn) return;
    if (_isIosAudio) { _playIosHtmlSfx("nokPlume", UI_SFX_DEF.nokPlume); return; } // v610: iOS Safari — HTMLAudio 경로
    ensureAudio();
    if (!actx) return;
    darkTone(146.83, 0.34, "triangle", 0.09, 220, 900);
    darkNoise(0.4, 0.09, "bandpass", 320, 1800);
    darkTone(587.33, 0.24, "triangle", 0.075, null, 3600, 0.03);
    darkTone(880, 0.26, "triangle", 0.06, null, 4600, 0.1);
    darkTone(1174.66, 0.3, "sine", 0.04, null, 6000, 0.16);
    // v639: 🎆 시조의 깃 보강 — 맑고 시원한 상승 화음 (D6 → G6 → A6 두 음 추가)
    darkTone(1567.98, 0.34, "sine", 0.036, null, 6600, 0.22);
    darkTone(1760, 0.3, "sine", 0.026, null, 7000, 0.28);
  }
  // === v572: 🛡️ 꿀밍 Lv.40 '성광의 반발' — 따뜻하면서도 묵직한 성광 충격파 (낮은 triangle thump + 짧은 밝은 chime/whoosh) ===
  //   재생 횟수 제한(0.5초 틱당 최대 1회)은 ws-game.js 반발 틱의 _repelPlayedInTick 플래그가 담당 · soundOn 연동
  function sfxPalRepel() {
    if (!soundOn) return;
    if (_isIosAudio) { _playIosHtmlSfx("palRepel", UI_SFX_DEF.palRepel); return; } // v610: iOS Safari — HTMLAudio 경로
    ensureAudio();
    if (!actx) return;
    // 1) 묵직한 저음 성광 thump (사방으로 퍼지는 충격파)
    darkTone(132, 0.22, "triangle", 0.085, 62, 520);
    darkTone(88, 0.26, "triangle", 0.055, 44, 360, 0.012);
    // 2) 짧은 밝은 금빛 chime (E5 → A5)
    darkTone(659.25, 0.14, "triangle", 0.048, null, 2600, 0.012);
    darkTone(880, 0.2, "triangle", 0.036, null, 3000, 0.06);
    // 3) 짧은 whoosh — 공기가 밀려나는 소리
    darkNoise(0.16, 0.05, "bandpass", 1500, 420);
    darkNoise(0.1, 0.032, "highpass", 2600, 900, 0.02);
  }
  // One delegated tactile listener for every button/card/tab/close control (canvas joystick untouched)
  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target.closest("button, .choice-card, .eq-slot, .eq-item, [role='button']") : null;
    if (!t || t.disabled) return;
    const id = (t.id || "").toLowerCase();
    const aria = t.getAttribute("aria-label") || "";
    const txt = (t.textContent || "").replace(/\s+/g, " ").trim();
    const isClose = id.startsWith("close") || id.includes("quit") || id.includes("titlereturn") || aria.includes("닫기") || txt === "✕" || txt === "×" || txt === "닫기" || txt.startsWith("타이틀로") || txt.includes("취소");
    const isConfirm = !isClose && (t.classList.contains("play-btn") || t.classList.contains("choice-card") || t.classList.contains("bless-stone-btn") || t.classList.contains("eq-pull-btn") || t.classList.contains("eq-act-btn") || t.classList.contains("bless-enh-btn") || id === "blessenhbtn" || id === "enterjigsawbtn" || id === "shareRecordBtn" || t.hasAttribute("data-boot") || t.hasAttribute("data-bless"));
    if (isConfirm) sfxUiConfirm();
    else if (isClose) sfxUiClose();
    else sfxUiClick();
  }, true);
  // Screen enter/exit weight: watch overlay open state (class .open or inline display:flex)
  (function watchOverlaySfx() {
    const wasOpen = new WeakMap();
    const isOpen = el => el.classList.contains("open") || el.style.display === "flex";
    const obs = new MutationObserver((muts) => {
      for (const m of muts) {
        const el = m.target;
        if (!(el instanceof HTMLElement) || !el.classList || !el.classList.contains("overlay")) continue;
        const open = isOpen(el);
        const prev = !!wasOpen.get(el);
        if (open === prev) continue;
        wasOpen.set(el, open);
        if (open) sfxUiOpen(); else sfxUiClose();
      }
      try { syncPerfBodyClasses(); } catch (e) {} // v628: 모달 열림/닫힘 → body.ws-modal-open 갱신
    });
    document.querySelectorAll(".overlay").forEach(el => {
      wasOpen.set(el, isOpen(el));
      obs.observe(el, { attributes: true, attributeFilter: ["class", "style"] });
    });
  })();
  // v628: ⚡ 렌더 경량화 — body 상태 클래스로 화면 밖 로비 애니메이션 일시정지 (CSS: body.ws-in-game / body.ws-modal-open)
  //   · ws-in-game   : 로비가 숨겨진 상태 (mode !== "title") — 모드 전이 때 ws-game.js loop() 가 호출
  //   · ws-modal-open: 로비 위에 다른 모달(.overlay.open 또는 inline display:flex)이 열린 상태 — overlay MutationObserver 가 호출
  let _wsPerfInGame = null, _wsPerfModal = null;
  function syncPerfBodyClasses() {
    try {
      const body = document.body;
      if (!body || !body.classList) return null;
      const inGame = (typeof mode !== "undefined") && mode !== "title";
      if (inGame !== _wsPerfInGame) { _wsPerfInGame = inGame; body.classList.toggle("ws-in-game", !!inGame); }
      let modal = false;
      if (typeof document.querySelectorAll === "function") {
        const ovs = document.querySelectorAll(".overlay");
        for (let i = 0; i < ovs.length; i++) {
          const el = ovs[i];
          if (!el || !el.classList) continue;
          if (el.id === "titleScreen" || el.id === "loginGateScreen") continue;
          if (el.classList.contains("open") || (el.style && el.style.display === "flex")) { modal = true; break; }
        }
      }
      if (modal !== _wsPerfModal) { _wsPerfModal = modal; body.classList.toggle("ws-modal-open", modal); }
      return { inGame: _wsPerfInGame, modal: _wsPerfModal };
    } catch (e) { return null; }
  }
  setTimeout(() => { try { syncPerfBodyClasses(); } catch (e) {} }, 0);

  // === v326: Tactile Touch Sparks & Success/Failure Visual Juice (crisp pixel DOM/CSS + WebAudio) ===
  function _juiceReduced() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  let _juiceLayerEl = null;
  function _juiceLayer() {
    if (_juiceLayerEl && _juiceLayerEl.isConnected) return _juiceLayerEl;
    _juiceLayerEl = document.createElement("div");
    _juiceLayerEl.className = "juice-layer";
    _juiceLayerEl.setAttribute("aria-hidden", "true");
    document.body.appendChild(_juiceLayerEl);
    return _juiceLayerEl;
  }
  function _juiceCenter(targetEl) {
    const r = targetEl && targetEl.getBoundingClientRect ? targetEl.getBoundingClientRect() : null;
    if (r && r.width > 0 && r.height > 0) {
      return {
        x: Math.max(0, Math.min(window.innerWidth, r.left + r.width / 2)),
        y: Math.max(0, Math.min(window.innerHeight, r.top + r.height / 2)),
        r,
      };
    }
    return { x: window.innerWidth / 2, y: window.innerHeight / 2, r: null };
  }
  function _juiceAnim(el, frames, opts) {
    if (!el || typeof el.animate !== "function") return null;
    try { return el.animate(frames, opts); } catch (e) { return null; }
  }
  function _juiceFlash(kind, x, y, peak, dur) {
    const f = document.createElement("div");
    f.className = "juice-flash";
    f.style.background = kind === "crimson"
      ? "radial-gradient(ellipse at 50% 50%, rgba(127,29,29,0) 26%, rgba(153,27,27,0.62) 70%, rgba(185,28,28,0.98) 100%)"
      : `radial-gradient(circle at ${x.toFixed(0)}px ${y.toFixed(0)}px, rgba(255,250,214,0.98) 0%, rgba(253,224,71,0.62) 38%, rgba(250,204,21,0.16) 76%, rgba(250,204,21,0) 100%)`;
    document.body.appendChild(f);
    const a = _juiceAnim(f, [{ opacity: peak }, { opacity: 0 }], { duration: dur, easing: "ease-out", fill: "both" });
    if (a && a.finished && a.finished.catch) a.finished.catch(() => {});
    setTimeout(() => f.remove(), dur + 60);
  }
  // 1) Crisp pixel-art tap / touch burst (5~7 tiny 4px pixel sparks + expanding pixel ring, 280ms)
  function spawnPixelTap(x, y, col = "#fde047") {
    if (_juiceReduced()) return;
    const accent = col || "#fde047";
    const layer = _juiceLayer();
    const ring = document.createElement("div");
    ring.className = "juice-tap-ring";
    ring.style.left = (x - 13) + "px";
    ring.style.top = (y - 13) + "px";
    ring.style.borderColor = accent;
    ring.style.boxShadow = `0 0 0 1.5px rgba(6,10,20,0.8), 0 0 10px ${accent}`;
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), 330);
    const n = 5 + Math.floor(Math.random() * 3); // 5~7
    for (let i = 0; i < n; i++) {
      const s = document.createElement("div");
      s.className = "juice-px";
      s.style.left = (x - 2) + "px";
      s.style.top = (y - 2) + "px";
      s.style.background = i === 0 ? "#fffbe6" : (i % 2 ? accent : "#facc15");
      const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.6;
      const dist = 15 + Math.random() * 15;
      s.style.setProperty("--dx", (Math.cos(ang) * dist).toFixed(1) + "px");
      s.style.setProperty("--dy", (Math.sin(ang) * dist).toFixed(1) + "px");
      s.style.animationDelay = Math.round(Math.random() * 24) + "ms";
      layer.appendChild(s);
      setTimeout(() => s.remove(), 330);
    }
  }
  function _juiceRing(x, y, big, delayMs) {
    const layer = _juiceLayer();
    const ring = document.createElement("div");
    ring.className = "juice-ring";
    const sz = big ? 40 : 32;
    ring.style.width = sz + "px";
    ring.style.height = sz + "px";
    ring.style.left = (x - sz / 2) + "px";
    ring.style.top = (y - sz / 2) + "px";
    ring.style.animationDelay = delayMs + "ms";
    ring.style.setProperty("--s", big ? "11" : "7.5");
    ring.style.setProperty("--dur", (big ? 520 : 380) + "ms");
    if (delayMs > 0) ring.style.borderColor = "#fff7cc";
    layer.appendChild(ring);
    setTimeout(() => ring.remove(), (big ? 520 : 380) + delayMs + 80);
  }
  function _juiceBurst(x, y, big) {
    const layer = _juiceLayer();
    const n = big ? 26 : 14 + Math.floor(Math.random() * 5); // success 14~18 / bigwin 26
    const palette = big
      ? ["#fef08a", "#fde047", "#fbbf24", "#f59e0b", "#ffffff", "#fff7cc"]
      : ["#fde047", "#facc15", "#fef08a", "#fff7cc", "#fbbf24"];
    const baseDist = big ? 58 : 40;
    const spread = big ? 58 : 34;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("div");
      const isDiamond = i % 3 === 2;
      const sz = big ? 5 : 4;
      const c = palette[i % palette.length];
      const ang = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.45;
      const dist = baseDist + Math.random() * spread;
      s.className = isDiamond ? "juice-diamond" : "juice-star";
      s.style.left = (x - (isDiamond ? 4 : sz / 2)) + "px";
      s.style.top = (y - (isDiamond ? 4 : sz / 2)) + "px";
      s.style.background = c;
      if (!isDiamond) {
        s.style.width = sz + "px";
        s.style.height = sz + "px";
        s.style.boxShadow = `0 -${sz}px 0 ${c}, 0 ${sz}px 0 ${c}, -${sz}px 0 0 ${c}, ${sz}px 0 0 ${c}`;
      }
      s.style.setProperty("--dx", (Math.cos(ang) * dist).toFixed(1) + "px");
      s.style.setProperty("--dy", (Math.sin(ang) * dist).toFixed(1) + "px");
      s.style.animationDelay = Math.round(Math.random() * (big ? 80 : 40)) + "ms";
      layer.appendChild(s);
      setTimeout(() => s.remove(), big ? 660 : 600);
    }
  }
  function _juiceShards(x, y) {
    const layer = _juiceLayer();
    const n = 10 + Math.floor(Math.random() * 5); // 10~14
    const cols = ["#7f1d1d", "#991b1b", "#b91c1c", "#dc2626", "#64748b", "#475569", "#94a3b8"];
    for (let i = 0; i < n; i++) {
      const s = document.createElement("div");
      s.className = "juice-shard";
      const sz = Math.random() < 0.35 ? 6 : 5;
      s.style.width = sz + "px";
      s.style.height = sz + "px";
      s.style.background = cols[i % cols.length];
      s.style.boxShadow = "0 0 0 1.5px rgba(4,6,10,0.85)";
      s.style.left = (x - sz / 2 + (Math.random() - 0.5) * 56) + "px";
      s.style.top = (y - sz / 2 + (Math.random() - 0.5) * 24) + "px";
      s.style.setProperty("--dx", ((Math.random() - 0.5) * 56).toFixed(1) + "px");
      s.style.setProperty("--dy", (34 + Math.random() * 46).toFixed(1) + "px");
      s.style.setProperty("--rot", Math.round((Math.random() - 0.5) * 180) + "deg");
      s.style.animationDelay = Math.round(Math.random() * 50) + "ms";
      layer.appendChild(s);
      setTimeout(() => s.remove(), 540);
    }
  }
  function _juicePop(el, big) {
    if (!el) return;
    if (big) {
      _juiceAnim(el, [
        { transform: "scale(1)" },
        { transform: "scale(1.1) translateY(-2px)", offset: 0.36 },
        { transform: "scale(0.985)", offset: 0.7 },
        { transform: "scale(1)" },
      ], { duration: 420, easing: "cubic-bezier(0.22, 1.4, 0.36, 1)" });
    } else {
      _juiceAnim(el, [
        { transform: "scale(1)" },
        { transform: "scale(1.07)", offset: 0.38 },
        { transform: "scale(0.985)", offset: 0.7 },
        { transform: "scale(1)" },
      ], { duration: 300, easing: "cubic-bezier(0.22, 1.3, 0.4, 1)" });
    }
  }
  function _juiceShake(el) {
    if (!el) return;
    _juiceAnim(el, [
      { transform: "translateX(0)" },
      { transform: "translateX(-6px)", offset: 0.12 },
      { transform: "translateX(6px)", offset: 0.27 },
      { transform: "translateX(-4.5px)", offset: 0.44 },
      { transform: "translateX(4.5px)", offset: 0.6 },
      { transform: "translateX(-2.5px)", offset: 0.76 },
      { transform: "translateX(1.5px)", offset: 0.9 },
      { transform: "translateX(0)" },
    ], { duration: 280, easing: "linear" });
  }
  function _juiceCameraShake() {
    const frames = [
      { transform: "translate(0px, 0px)" },
      { transform: "translate(-3px, 2px)", offset: 0.15 },
      { transform: "translate(3px, -2px)", offset: 0.32 },
      { transform: "translate(-2.5px, -1.5px)", offset: 0.5 },
      { transform: "translate(2px, 1.5px)", offset: 0.68 },
      { transform: "translate(-1.2px, 0.8px)", offset: 0.85 },
      { transform: "translate(0px, 0px)" },
    ];
    const opts = { duration: 220, easing: "linear" };
    _juiceAnim(document.getElementById("app"), frames, opts);
    _juiceAnim(_juiceLayer(), frames, opts);
  }
  function sfxUiSuccess() {
    if (!soundOn) return;
    if (_isIosAudio) { if (!_uiSfxGate("juiceSuccess", 110)) return; _playIosHtmlSfx("uiSuccess", UI_SFX_DEF.uiSuccess); return; } // v609: iOS Safari — HTMLAudio 경로
    if (!_uiSfxGate("juiceSuccess", 110)) return;
    // v575: warm bright gold arpeggio (D5-G5-B5-D6) — 인게임 .wav 와 어우러지도록 비례 상향(단일 오실레이터 ≤ 0.34)
    [587.33, 783.99, 987.77, 1174.66].forEach((f, i) => _tone(f, 0.22, "triangle", 0.22, i * 0.055));
    _tone(293.66, 0.26, "sine", 0.15, 0);
  }
  function sfxUiBigWin() {
    if (!soundOn) return;
    if (_isIosAudio) { if (!_uiSfxGate("juiceBigWin", 160)) return; _playIosHtmlSfx("uiBigWin", UI_SFX_DEF.uiBigWin); return; } // v609: iOS Safari — HTMLAudio 경로
    if (!_uiSfxGate("juiceBigWin", 160)) return;
    // v575: deeper warm triumph chime: low sine bed + glittering high sines — 비례 상향(단일 오실레이터 ≤ 0.34)
    const seq = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    seq.forEach((f, i) => _tone(f, 0.34, "triangle", 0.26, 0.02 + i * 0.065));
    seq.forEach((f, i) => _tone(f * 2, 0.22, "sine", 0.10, 0.03 + i * 0.065));
    _tone(196.0, 0.72, "sine", 0.20, 0);
    _tone(261.63, 0.72, "triangle", 0.15, 0.02);
  }
  function sfxUiFail() {
    if (!soundOn) return;
    if (_isIosAudio) { if (!_uiSfxGate("juiceFail", 120)) return; _playIosHtmlSfx("uiFail", UI_SFX_DEF.uiFail); return; } // v609: iOS Safari — HTMLAudio 경로
    if (!_uiSfxGate("juiceFail", 120)) return;
    // v575: low hollow defeat thud: falling sine + soft low-passed dust puff — 비례 상향(단일 오실레이터 ≤ 0.34)
    darkTone(146.83, 0.32, "sine", 0.30, 55, 520);
    darkTone(110.0, 0.26, "triangle", 0.20, 48, 460, 0.02);
    darkNoise(0.2, 0.16, "lowpass", 560, 130);
  }
  // 2) Unified dramatic juice: "success" | "bigwin" | "fail"
  function triggerJuice(kind, targetEl = null) {
    const tc = _juiceCenter(targetEl);
    const reduced = _juiceReduced();
    if (kind === "fail") {
      if (!reduced) {
        _juiceShake(targetEl);
        _juiceFlash("crimson", tc.x, tc.y, 0.24, 260);
        const startY = tc.y + (tc.r ? Math.min(24, tc.r.height * 0.25) : 0);
        _juiceShards(tc.x, startY);
      }
      sfxUiFail();
      return;
    }
    const big = kind === "bigwin";
    if (!reduced) {
      _juicePop(targetEl, big);
      _juiceFlash("warm", tc.x, tc.y, big ? 0.28 : 0.22, big ? 290 : 220);
      _juiceRing(tc.x, tc.y, big, 0);
      _juiceRing(tc.x, tc.y, big, big ? 110 : 70);
      if (big) _juiceCameraShake();
      _juiceBurst(tc.x, tc.y, big);
    }
    if (big) sfxUiBigWin(); else sfxUiSuccess();
  }
  // Tactile tap sparks on UI buttons/cards/tabs/modal actions only (canvas joystick untouched)
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = e.target instanceof Element
      ? e.target.closest("button, .choice-card, .eq-slot, .eq-item, [role='button'], .bless-stone-btn, .tali-card, .slot-cab")
      : null;
    if (!el || el.disabled) return;
    if (el.closest("canvas") || el.closest("#game")) return;
    if (typeof joy !== "undefined" && joy && joy.active) return;
    const x = e.clientX, y = e.clientY;
    if (!(x > 0 && y > 0)) return;
    let col = "#fde047";
    try {
      const bc = getComputedStyle(el).borderTopColor || "";
      const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(bc);
      if (m && (m[4] === undefined || parseFloat(m[4]) > 0.35)) {
        const lum = (+m[1] * 0.3 + +m[2] * 0.59 + +m[3] * 0.11) / 255;
        if (lum > 0.12) col = `rgb(${m[1]}, ${m[2]}, ${m[3]})`;
      }
    } catch (err) {}
    spawnPixelTap(x, y, col);
  }, { passive: true });

  // Game state
  let mode = "title"; // title | play | level | pause | result
  let elapsed = 0;
  let hp = 5;
  let maxHp = 5;
  let bossSpdBonus = 0;
  let bossMoveBonus = 0;
  let lv = 1;
  let exp = 0;
  let kills = 0;
  let talismanFrags = 0;
  let runGold = 0;
  let shake = 0;
  let revivedUsed = false;
  // v332: run-local telemetry counters (silent, never rendered — reset every run)
  let runHitsTaken = 0;
  let runMisses = 0;
  let runBlocks = 0;
  let runSlotSpins = 0;
  let runSlotWins = 0;
  let runSlotHits = {};
  let lastDamageSource = "";
  let runLogSent = false;

  // === Permanent Gold / Skill Tree / Nickname+PIN Cloud Save ===
  const META_KEY = "ws_meta_v1";
  const PIN_KEY = "ws_player_pin_v1";
  const META_OWNER_KEY = "ws_meta_owner_v1"; // v450: 클라우드 meta 소유 닉네임 (loadMetaFromCloud)
  const ACTIVE_ACCOUNT_KEY = "ws_active_account_v1"; // v450: 현재 meta가 속한 계정 닉네임(소문자) — 계정 전환 감지용
  let _accountEpoch = 0; // v450: resetMetaToDefault() 마다 +1 — 이전 계정의 지연 콜백 무효화
  let _activeAccountNick = null; // v450: null = 미초기화 · "" = 계정 없음(로그아웃 상태)
  const FB_SAVES_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/saves";
  const FB_SHELTERS_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app/shelters";
  const TREE_BRANCHES = [
    {
      id: "magic", title: "⚔️ 마법", color: "#c084fc",
      nodes: [
        { id: "tu_acc", name: "즉사 성공률", maxLv: 5, baseCost: 5000, sub: "+2%/단", req: null, reqLv: 0 },
        { id: "tu_spd", name: "시전 속도", maxLv: 5, baseCost: 8000, sub: "+3%/단", req: "tu_acc", reqLv: 1 },
        { id: "tu_chain", name: "체인 즉사 확률", maxLv: 5, baseCost: 12000, sub: "+1%/단", req: "tu_spd", reqLv: 1 },
        { id: "ks_magic", name: "★ 대마법사의 반향", maxLv: 1, baseCost: 120000, sub: "체인 즉사 확률 +10%", req: "tu_chain", reqLv: 3, keystone: true },
      ],
    },
    {
      id: "survive", title: "🛡️ 생존", color: "#4ade80",
      nodes: [
        { id: "sv_hp", name: "최대 체력", maxLv: 5, baseCost: 30000, sub: "+1 HP/단", req: null, reqLv: 0 },
        { id: "sv_evade", name: "회피율", maxLv: 5, baseCost: 8000, sub: "+2%/단", req: "sv_hp", reqLv: 1 },
        { id: "sv_block", name: "피해 무시", maxLv: 5, baseCost: 10000, sub: "+2%/단", req: "sv_evade", reqLv: 1 },
        { id: "ks_revive", name: "★ 불사조의 가호", maxLv: 1, baseCost: 150000, sub: "1회 체력 50% 부활", req: "sv_block", reqLv: 3, keystone: true },
      ],
    },
    {
      id: "wealth", title: "💰 재물·기동", color: "#facc15",
      nodes: [
        { id: "wl_gold", name: "골드 획득", maxLv: 5, baseCost: 5000, sub: "+10%/단", req: null, reqLv: 0 },
        { id: "wl_exp", name: "경험치 획득", maxLv: 5, baseCost: 7000, sub: "+6%/단", req: "wl_gold", reqLv: 1 },
        { id: "wl_move", name: "이동 속도", maxLv: 5, baseCost: 9000, sub: "+3%/단", req: "wl_exp", reqLv: 1 },
        { id: "ks_frag", name: "★ 황금의 축복", maxLv: 1, baseCost: 100000, sub: "시작 조각 +1,000개", req: "wl_move", reqLv: 3, keystone: true },
      ],
    },
  ];
  const ALL_TREE_NODES = TREE_BRANCHES.flatMap(b => b.nodes);
  const EQUIP_SLOTS = [
    { id: "staff",    name: "지팡이", statLabel: "즉사 성공률", unit: "%", vals: [1, 2, 3, 5, 7, 9, 11, 13],
      ico: `<img src=\"./assets/ws/equip/staff.jpg?v=325\" alt=\"staff\" style=\"width:36px;height:36px;border-radius:7px;object-fit:cover;display:block;mix-blend-mode:lighten;image-rendering:pixelated;filter:brightness(1.06) saturate(1.08);\" />` },
    { id: "book",     name: "마력서", statLabel: "체인 즉사",   unit: "%", vals: [1, 2, 3, 5, 7, 9, 11, 13],
      ico: `<img src=\"./assets/ws/equip/book.jpg?v=325\" alt=\"book\" style=\"width:36px;height:36px;border-radius:7px;object-fit:cover;display:block;mix-blend-mode:lighten;image-rendering:pixelated;filter:brightness(1.06) saturate(1.08);\" />` },
    { id: "helm",     name: "투구",   statLabel: "최대 체력", unit: "",  vals: [0, 1, 1, 2, 2, 3, 4, 5],
      ico: `<img src=\"./assets/ws/equip/helm.jpg?v=325\" alt=\"helm\" style=\"width:36px;height:36px;border-radius:7px;object-fit:cover;display:block;mix-blend-mode:lighten;image-rendering:pixelated;filter:brightness(1.06) saturate(1.08);\" />` },
    { id: "armor",    name: "갑옷",   statLabel: "피해 무시", unit: "%", vals: [1, 2, 3, 5, 7, 9, 11, 13],
      ico: `<img src=\"./assets/ws/equip/armor.jpg?v=325\" alt=\"armor\" style=\"width:36px;height:36px;border-radius:7px;object-fit:cover;display:block;mix-blend-mode:lighten;image-rendering:pixelated;filter:brightness(1.06) saturate(1.08);\" />` },
    { id: "gloves",   name: "장갑",   statLabel: "시전 속도", unit: "%", vals: [2, 4, 6, 9, 12, 15, 18, 22],
      ico: `<img src=\"./assets/ws/equip/gloves.jpg?v=325\" alt=\"gloves\" style=\"width:36px;height:36px;border-radius:7px;object-fit:cover;display:block;mix-blend-mode:lighten;image-rendering:pixelated;filter:brightness(1.06) saturate(1.08);\" />` },
    { id: "boots",    name: "신발",   statLabel: "이동 속도", unit: "%", vals: [2, 4, 6, 9, 12, 15, 18, 22],
      ico: `<img src=\"./assets/ws/equip/boots.jpg?v=325\" alt=\"boots\" style=\"width:36px;height:36px;border-radius:7px;object-fit:cover;display:block;mix-blend-mode:lighten;image-rendering:pixelated;filter:brightness(1.06) saturate(1.08);\" />` },
    { id: "gaiters",  name: "각반",   statLabel: "회피율",    unit: "%", vals: [1, 2, 3, 5, 7, 9, 11, 13],
      ico: `<img src=\"./assets/ws/equip/legs.jpg?v=325\" alt=\"gaiters\" style=\"width:36px;height:36px;border-radius:7px;object-fit:cover;display:block;mix-blend-mode:lighten;image-rendering:pixelated;filter:brightness(1.06) saturate(1.08);\" />` },
    { id: "ring",     name: "반지",   statLabel: "경험치",    unit: "%", vals: [3, 6, 10, 15, 20, 25, 30, 36],
      ico: `<img src=\"./assets/ws/equip/ring.jpg?v=325\" alt=\"ring\" style=\"width:36px;height:36px;border-radius:7px;object-fit:cover;display:block;mix-blend-mode:lighten;image-rendering:pixelated;filter:brightness(1.06) saturate(1.08);\" />` },
    { id: "earring",  name: "귀걸이", statLabel: "골드 획득", unit: "%", vals: [5, 10, 16, 22, 28, 35, 42, 50],
      ico: `<img src=\"./assets/ws/equip/earring.jpg?v=325\" alt=\"earring\" style=\"width:36px;height:36px;border-radius:7px;object-fit:cover;display:block;mix-blend-mode:lighten;image-rendering:pixelated;filter:brightness(1.06) saturate(1.08);\" />` },
    { id: "necklace", name: "목걸이", statLabel: "쿨타임 감소", unit: "%", vals: [2, 4, 6, 8, 10, 13, 16, 20],
      ico: `<img src=\"./assets/ws/equip/necklace.jpg?v=325\" alt=\"necklace\" style=\"width:36px;height:36px;border-radius:7px;object-fit:cover;display:block;mix-blend-mode:lighten;image-rendering:pixelated;filter:brightness(1.06) saturate(1.08);\" />` },
  ];
  // v450: 새 계정·로그아웃·계정 전환 시 사용하는 완전 초기 meta 기본값 (골드 0 · 스킨 0 · 기본 스킬트리/장비/고양이/가호 · 빈 우편함 · 주사위 0)
  function createDefaultMeta() {
    return {
      gold: 0, nodes: {}, inv: {}, equipped: {},
      skinTickets: 0, ownedSkins: {}, equippedSkins: {},
      shareRewardDate: "", shareRewardCount: 0, claimedWeeklyRewards: {},
      puzzleCleared: {}, jigsawCleared: [],
      blessLv: 0, blessFail: 0, blessJLv: 0, blessJFail: 0, blessILv: 0, blessIFail: 0, blessVLv: 0, blessVFail: 0, blessCLv: 0, blessCFail: 0, blessGLv: 0, blessGFail: 0, blessFLv: 0, blessFFail: 0, // v473: 황금의 가호 · v548: 🎣 낚시꾼의 가호
      cats: {}, catItems: {}, shelterLv: 1, shelterRoomView: 1, churu: 0,
      fish: {}, aqItems: {}, aquariumLv: 1, aquariumRoomView: 1, // v530: 🐠 수족관 (물고기 24종 · 장식 10종 · Lv.1~10 · 적용 중인 수조)
      shoutTickets: 0, shoutDailyDate: "", shoutDailyCount: 0, zerobackBestMs: 0,
      diceDate: "", diceTickets: { "2": 0, "3": 0, "4": 0, "5": 0, "cat": 0, "fish": 0, "food": 0 }, // v531: "1" → "fish"(🐟 물고기 주사위) · v556: food(🍽️ 오늘 뭐 먹지? 주사위) · "2"는 v556부터 자동 환불(신규 지급 없음 · 호환 유지)
      localInbox: [], newYearGift2027Sent: false,
      unlockedChars: {}, normalCleared: false, hardCleared: false, // v472: 🛡️ 꿀밍 해금·일반 클리어·하드 클리어
    };
  }
  var meta = createDefaultMeta(); // v450: 기본값 팩토리(단일 스키마) — v418: shoutTickets(📢 확성기권) · zerobackBestMs(최고 기록) · v422: shoutDailyDate/shoutDailyCount(하루 3장 제한 · KST) · v445: diceDate(🎲 일일 지급일 · KST) / diceTickets(보유 1~5개 주사위 티켓) · v447: 1·2개 추가 · v448: localInbox(📬 게스트/로컬 우편함) · v449: newYearGift2027Sent(🎊 2027 신년 감사 선물 1회 발송 플래그)
  // v336: normal vs ranked run mode (ranked zeroes permanent gear/skill-tree/blessing bonuses ONLY while the run is active)
  let runMode = "normal"; // "normal" | "ranked" | "kids" | "hard" (v472: 🔥 하드 = 빨간 불지옥)
  let rankedRulesActive = false;
  const isRankedRun = () => runMode === "ranked";
  const isRankedRulesActive = () => runMode === "ranked" && rankedRulesActive;
  const isKidsModeActive = () => runMode === "kids"; // v402: 🐾 자녀 모드 전용 플래그 (normal/ranked 랭킹·기록과 완전 분리)
  const isHardModeActive = () => runMode === "hard"; // v472: 🔥 하드(불지옥) 모드 전용 플래그 (일반·랭크·집사와 완전 분리)
  const isMetaBonusDisabled = () => isRankedRulesActive(); // v430: 랭크(공정 모드)에서만 장비·스킬트리·가호·스킨/고양이 컬렉션 보너스 전부 미적용 · 자녀 모드도 100% 적용
  let selInvKey = null;
  const pmLv = id => isMetaBonusDisabled() ? 0 : ((meta.nodes && meta.nodes[id]) || 0);
  const nodeCost = (n, curLv) => (n.keystone ? n.baseCost : n.baseCost * (curLv + 1)) * 20; // v455: 스킬트리 비용 2배 (총 3,560만G)
  const eqTier = slotId => isMetaBonusDisabled() ? -1 : ((meta.equipped && typeof meta.equipped[slotId] === "number") ? meta.equipped[slotId] : -1);
  const eqVal = slotId => {
    const t = eqTier(slotId);
    if (t < 0) return 0;
    const s = EQUIP_SLOTS.find(x => x.id === slotId);
    return s ? (s.vals[t] || 0) : 0;
  };
  const BLESS_COSTS = [50000, 100000, 150000, 200000, 250000, 300000, 350000, 400000, 450000, 500000];
  const blessLv  = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.min(10, Math.floor(Number(meta.blessLv) || 0)));
  const blessFail = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.floor(Number(meta.blessFail) || 0));
  const blessJLv = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.min(10, Math.floor(Number(meta.blessJLv) || 0)));
  const blessJFail = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.floor(Number(meta.blessJFail) || 0));
  const blessILv = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.min(10, Math.floor(Number(meta.blessILv) || 0)));
  const blessIFail = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.floor(Number(meta.blessIFail) || 0));
  const blessVLv = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.min(10, Math.floor(Number(meta.blessVLv) || 0)));
  const blessVFail = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.floor(Number(meta.blessVFail) || 0));
  const blessCLv = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.min(10, Math.floor(Number(meta.blessCLv) || 0)));
  const blessCFail = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.floor(Number(meta.blessCFail) || 0));
  // v473: 🌟 황금의 가호 — 강화당 골드 획득 +5% · 풀강(+10) +50% (1.5배) · 랭크 미적용
  const blessGLv = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.min(10, Math.floor(Number(meta.blessGLv) || 0)));
  const blessGFail = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.floor(Number(meta.blessGFail) || 0));
  // v548: 🎣 낚시꾼의 가호 — 낚시 모드 전용 물고기 드랍률 +10%/강 (Lv.10 +100% = 2배)
  //   · 낚시 모드는 다른 가호·장비·스킬트리·컬렉션 보너스를 전부 무시하지만, 이 가호만은 낚시 모드 드랍 계산에 적용된다.
  //   · blessFLvRaw(): 낚시 모드 드랍 계산 전용 — meta.blessFLv 를 0~10 으로 클램프해 그대로 읽음 (랭크 가드 없음)
  //   · blessFLv():     일반 헬퍼 — 랭크(공정 모드) 규칙 활성 중에는 0
  const blessFLvRaw = () => Math.max(0, Math.min(10, Math.floor(Number(meta.blessFLv) || 0)));
  const blessFLv = () => isMetaBonusDisabled() ? 0 : blessFLvRaw();
  const blessFFail = () => isMetaBonusDisabled() ? 0 : Math.max(0, Math.floor(Number(meta.blessFFail) || 0));
  const blessDmgMul = () => 1 + blessLv() * 0.1;
  // v473: goldMul — 황금의 가호 가산(+5%/강) · 랭크 모드에서는 0% 가드 (!isRankedRun())
  // v519: 🔥 일반 8-14(runMode==="hard")는 골드 획득 정확히 ×2 — 일반 1-7·랭크·집사는 기존 그대로(집사 ×3 · 랭크 ×1)
  const goldMul = () => (isKidsModeActive() ? 3 : 1) * (isHardModeActive() ? 2 : 1) * (1 + pmLv("wl_gold") * 0.10 + eqVal("earring") / 100 + (!isRankedRun() ? blessGLv() * 0.05 : 0)); // v433: 자녀 모드 골드 획득 3배 · v519: 일반 8-14 2배
  const expMul = () => (isKidsModeActive() ? 2 : 1) * (1 + pmLv("wl_exp") * 0.06 + eqVal("ring") / 100); // v414: 자녀 모드 경험치 2배 · v430: 자녀 모드도 스킬트리·장비 경험치 보너스 합산
  const eqCdr = () => Math.max(0.5, 1 - eqVal("necklace") / 100);

  // === v343: 나의 고양이 임시보호소 · 거래소 데이터 ===
  const CAT_ASSET_V = 400;
  const CAT_LIST = [
    { id: 1, name: "코숏 / 치즈" },
    { id: 2, name: "코숏 / 고등어" },
    { id: 3, name: "코숏 / 턱시도" },
    { id: 4, name: "코숏 / 젖소" },
    { id: 5, name: "코숏 / 삼색" },
    { id: 6, name: "코숏 / 올블랙" },
    { id: 7, name: "코숏 / 올화이트" },
    { id: 8, name: "코숏 / 카오스" },
    { id: 9, name: "러시안블루 / 블루" },
    { id: 10, name: "샴 / 씰 포인트" },
    { id: 11, name: "랙돌 / 씰 바이컬러" },
    { id: 12, name: "스코티시폴드 / 크림" },
    { id: 13, name: "아비시니안 / 루디" },
    { id: 14, name: "뱅갈 / 브라운 스팟" },
    { id: 15, name: "노르웨이숲 / 그레이 화이트" },
    { id: 16, name: "페르시안 / 화이트" },
    { id: 17, name: "브리티시숏헤어 / 블루" },
    { id: 18, name: "스핑크스 / 핑크" },
    { id: 19, name: "아메리칸숏헤어 / 실버" },
    { id: 20, name: "터키시앙고라 / 오드아이 화이트" },
    { id: 21, name: "아기 호랑이" },
    { id: 22, name: "아기 사자" },
    { id: 23, name: "아기 눈표범" },
    { id: 24, name: "아기 치타" },
  ];
  const CAT_ITEM_LIST = [
    { id: 1, name: "도자기 밥그릇" },
    { id: 2, name: "정수기 물그릇" },
    { id: 3, name: "털실 공" },
    { id: 4, name: "깃털 낚싯대" },
    { id: 5, name: "택배 박스 집" },
    { id: 6, name: "캣타워" },
    { id: 7, name: "푹신한 방석" },
    { id: 8, name: "화장실 모래상자" },
    { id: 9, name: "캣닢 화분" },
    { id: 10, name: "츄르 바구니" },
  ];
  const CAT_BY_ID = {}; CAT_LIST.forEach(c => { CAT_BY_ID[c.id] = c; });
  const CAT_ITEM_BY_ID = {}; CAT_ITEM_LIST.forEach(it => { CAT_ITEM_BY_ID[it.id] = it; });
  const padCatId = id => String(id).padStart(2, "0");
  const catSpriteUrl = id => `./assets/ws/cats/s_${padCatId(id)}.png?v=${CAT_ASSET_V}`;
  const kidsCatSpriteUrl = id => `./assets/ws/cats/s_${padCatId(id)}.png?v=402`; // v402: 🐾 자녀 모드 몹(집고양이 20종·아기 맹수 4종) 스프라이트
  const catPostcardUrl = id => `./assets/ws/cats/pc_${padCatId(id)}.jpg?v=${CAT_ASSET_V}`;
  const catItemSpriteUrl = id => `./assets/ws/cats/i_${padCatId(id)}.png?v=${CAT_ASSET_V}`;
  const catItemPostcardUrl = id => `./assets/ws/cats/ipc_${padCatId(id)}.jpg?v=${CAT_ASSET_V}`;
  function normCatCountMap(obj, maxId) {
    const out = {};
    if (!obj || typeof obj !== "object") return out;
    for (let i = 1; i <= maxId; i++) {
      const v = Math.floor(Number(obj[i] != null ? obj[i] : obj[String(i)]) || 0);
      if (v > 0) out[String(i)] = v;
    }
    return out;
  }
  function catCountOf(kind, id) {
    const m = (kind === "item" ? meta.catItems : meta.cats);
    return Math.max(0, Math.floor(Number(m && m[id]) || 0));
  }
  function uniqueCatCount() {
    let n = 0;
    for (let i = 1; i <= 24; i++) if (catCountOf("cat", i) > 0) n++;
    return n;
  }
  function uniqueCatItemCount() {
    let n = 0;
    for (let i = 1; i <= 10; i++) if (catCountOf("item", i) > 0) n++;
    return n;
  }
  // HP Regen Buff (일반 게임 전용 · 랭크 게임에서는 0)
  function catRegenBonus() {
    if (isMetaBonusDisabled()) return 0; // v430: 랭크(공정 모드)에서만 고양이 컬렉션 회복 보너스 없음 · 일반·자녀 모드 적용
    return uniqueCatCount() * 0.005 + uniqueCatItemCount() * 0.01;
  }
  function addCatOwned(kind, id, delta) {
    const key = kind === "item" ? "catItems" : "cats";
    if (!meta[key] || typeof meta[key] !== "object") meta[key] = {};
    // v567: 고양이 종 추가 순간 23 → 24 해금 감지 (기존 풀컬렉 계정은 기준값만 조용히 기록)
    let _ancBefore = -1;
    if (kind !== "item" && delta > 0) { try { ensureAncestorBaseline(); _ancBefore = uniqueCatCount(); } catch (e) {} }
    const next = Math.max(0, Math.floor(Number(meta[key][id]) || 0) + delta);
    if (next > 0) meta[key][String(id)] = next; else delete meta[key][String(id)];
    if (_ancBefore >= 0) { try { _afterOwnedGain("cat", _ancBefore); } catch (e) {} }
    return next;
  }
  // === v534: 🐾 집사 모드 랜덤 고양이 포획 — "15분 5천킬 기준 한마리 정도" (1 / 5,000 = 0.0200%) ===
  //   집사 모드(isKidsModeActive())에서 적(고양이/보스) 처치 시에만 판정 · v578: 21~24번 희귀 4종 10:1 가중치 추첨(rollWeightedCatId) 즉시 포획
  //   일반 1-7 · 일반 8-14 · 랭크 · 낚시에는 절대 적용 금지 (아래 isKidsModeActive() 가드)
  const KIDS_RANDOM_CAT_DROP_PROB = 1 / 5000; // 0.0002 = 0.0200%
  let _kidsCatCaptureBannerTimer = 0;
  function showKidsCatCaptureBanner(text) {
    const el = document.getElementById("kidsCatCaptureBanner");
    if (!el) return false;
    el.textContent = text;
    el.classList.add("show");
    try { clearTimeout(_kidsCatCaptureBannerTimer); } catch (e) {}
    _kidsCatCaptureBannerTimer = setTimeout(() => { try { el.classList.remove("show"); } catch (e) {} }, 2800);
    return true;
  }
  function kidsRandomCatCapture(x, y) {
    if (typeof isKidsModeActive !== "function" || !isKidsModeActive()) return null; // 집사 모드 전용 가드
    if (typeof CAT_LIST === "undefined" || !Array.isArray(CAT_LIST) || !CAT_LIST.length) return null;
    if (Math.random() >= KIDS_RANDOM_CAT_DROP_PROB) return null;
    const def = CAT_BY_ID[rollWeightedCatId()] || CAT_LIST[0]; // v578: 일반 1~20 가중치 10 · 희귀 21~24 가중치 1 (10:1)
    const owned = addCatOwned("cat", def.id, 1);
    saveMetaLocal();
    if (typeof pushMetaToCloud === "function") pushMetaToCloud();
    if (typeof syncShelterSnapshot === "function") syncShelterSnapshot(true); // 공개 방 스냅샷 즉시 갱신
    const nm = (typeof LANG !== "undefined" && LANG === "en") ? `Cat #${def.id}` : def.name;
    const txt = T(`🐾 ${nm} 포획! (보유 ×${owned})`, `🐾 ${nm} caught! (Owned ×${owned})`);
    try { showKidsCatCaptureBanner(txt); } catch (e) {}
    try { showToast(txt); } catch (e) {}
    try { if (typeof sfx !== "undefined" && sfx.clear) sfx.clear(); } catch (e) {}
    try {
      if (typeof texts !== "undefined" && Array.isArray(texts)) texts.push({ x: Number(x) || 0, y: (Number(y) || 0) - 46, txt: `🐾 ${nm}!`, color: "#f9a8d4", life: 1.8, maxLife: 1.8, size: 16 });
    } catch (e) {}
    return def;
  }

  // === v530: 🐠 수족관 데이터 (등급 없음 · 물고기 24종 + 수족관 장식 10종 = 34종) ===
  const AQ_ASSET_V = 530;
  const AQ_FISH_MAX = 24;
  const AQ_ITEM_MAX = 10;
  const AQ_DEX_TOTAL = 34; // 물고기 24 + 장식 10
  const FISH_LIST = [
    { id: 1,  name: "붕어",           nameEn: "Crucian Carp" },
    { id: 2,  name: "잉어",           nameEn: "Carp" },
    { id: 3,  name: "메기",           nameEn: "Catfish" },
    { id: 4,  name: "가물치",         nameEn: "Snakehead" },
    { id: 5,  name: "무지개송어",     nameEn: "Rainbow Trout" },
    { id: 6,  name: "고등어",         nameEn: "Mackerel" },
    { id: 7,  name: "갈치",           nameEn: "Hairtail" },
    { id: 8,  name: "참돔",           nameEn: "Red Seabream" },
    { id: 9,  name: "광어",           nameEn: "Flatfish" },
    { id: 10, name: "우럭",           nameEn: "Rockfish" },
    { id: 11, name: "방어",           nameEn: "Amberjack" },
    { id: 12, name: "연어",           nameEn: "Salmon" },
    { id: 13, name: "문어",           nameEn: "Octopus" },
    { id: 14, name: "오징어",         nameEn: "Squid" },
    { id: 15, name: "복어",           nameEn: "Pufferfish" },
    { id: 16, name: "금붕어",         nameEn: "Goldfish" },
    { id: 17, name: "구피",           nameEn: "Guppy" },
    { id: 18, name: "베타",           nameEn: "Betta" },
    { id: 19, name: "흰동가리",       nameEn: "Clownfish" },
    { id: 20, name: "블루탱",         nameEn: "Blue Tang" },
    { id: 21, name: "고래상어",       nameEn: "Whale Shark", big: true },   // 대물 4종 (1.35~1.5배 크게 표시)
    { id: 22, name: "만타가오리",     nameEn: "Manta Ray", big: true },
    { id: 23, name: "해룡",           nameEn: "Sea Dragon", big: true },
    { id: 24, name: "황금 비단잉어", nameEn: "Golden Koi", big: true },
  ];
  const AQ_ITEM_LIST = [
    { id: 1,  name: "기포기",       nameEn: "Air Pump" },
    { id: 2,  name: "산호 바위",    nameEn: "Coral Rock" },
    { id: 3,  name: "미니 침몰선",  nameEn: "Mini Shipwreck" },
    { id: 4,  name: "보물상자",     nameEn: "Treasure Chest" },
    { id: 5,  name: "수초 숲",      nameEn: "Seaweed Forest" },
    { id: 6,  name: "조개껍데기",   nameEn: "Seashell" },
    { id: 7,  name: "모아이 석상",  nameEn: "Moai Statue" },
    { id: 8,  name: "LED 조명 바",  nameEn: "LED Light Bar" },
    { id: 9,  name: "진주 조개",    nameEn: "Pearl Clam" },
    { id: 10, name: "유리 다리",    nameEn: "Glass Bridge" },
  ];
  const FISH_BY_ID = {}; FISH_LIST.forEach(f => { FISH_BY_ID[f.id] = f; });
  const AQ_ITEM_BY_ID = {}; AQ_ITEM_LIST.forEach(it => { AQ_ITEM_BY_ID[it.id] = it; });
  // === v578: 🎲 고양이·물고기 21~24번 희귀 4종 10:1 가중치 — 전 획득 경로 공용 헬퍼 ===
  //   · 1~20번 일반 20종: 가중치 10 (합 200) → 종당 10/204 = 4.902% (합계 98.039%)
  //   · 21~24번 희귀 4종: 가중치 1  (합 4)   → 종당 1/204  = 0.490% (합계 1.961%) — 정확히 일반 1종의 1/10
  //   · 적용: 전투 길고양이(ws-social) · 집사 포획(ws-core) · 낚시 물고기(ws-fishing) · 고양이/물고기 주사위(ws-pvp) · 입양 보내기(ws-core)
  //   · 장식(AQ_ITEM_LIST)·고양이 용품(CAT_ITEM_LIST)은 대상 아님 · rng 인자(기본 Math.random)로 결정론적 테스트 가능
  const SPECIES_WEIGHT_NORMAL = 10;
  const SPECIES_WEIGHT_RARE = 1;
  const RARE_SPECIES_IDS = Object.freeze([21, 22, 23, 24]);
  const CAT_RARE_IDS = new Set([21, 22, 23, 24]);
  const FISH_RARE_IDS = new Set([21, 22, 23, 24]);
  function isRareSpeciesId(id) { const n = Math.floor(Number(id) || 0); return n >= 21 && n <= 24; }
  function catDropWeight(id) { return isRareSpeciesId(id) ? SPECIES_WEIGHT_RARE : SPECIES_WEIGHT_NORMAL; }
  function fishDropWeight(id) { return isRareSpeciesId(id) ? SPECIES_WEIGHT_RARE : SPECIES_WEIGHT_NORMAL; }
  function rollWeightedId(pool, weightFn, rng) {
    const list = Array.isArray(pool) ? pool : [];
    if (!list.length) return 0;
    const ids = [], weights = [];
    let total = 0;
    for (let i = 0; i < list.length; i++) {
      const raw = (list[i] && typeof list[i] === "object") ? list[i].id : list[i];
      const id = Math.floor(Number(raw) || 0);
      const w = id > 0 ? Math.max(0, Number(weightFn(id)) || 0) : 0;
      ids.push(id); weights.push(w); total += w;
    }
    if (!(total > 0)) return ids[0];
    let r = (typeof rng === "function") ? Number(rng()) : Math.random();
    if (!(r >= 0)) r = 0; else if (r >= 1) r = 0.999999999999;
    let t = r * total;
    for (let i = 0; i < ids.length; i++) {
      if (weights[i] <= 0) continue;
      t -= weights[i];
      if (t < 0) return ids[i];
    }
    for (let i = ids.length - 1; i >= 0; i--) if (weights[i] > 0) return ids[i];
    return ids[0];
  }
  function rollWeightedCatId(rng) { return rollWeightedId(CAT_LIST, catDropWeight, rng); }
  function rollWeightedFishId(rng) { return rollWeightedId(FISH_LIST, fishDropWeight, rng); }
  function speciesDropProbPct(id, kind) {
    const list = kind === "fish" ? FISH_LIST : CAT_LIST;
    const wf = kind === "fish" ? fishDropWeight : catDropWeight;
    let total = 0; for (let i = 0; i < list.length; i++) total += wf(list[i].id);
    return total > 0 ? (wf(id) / total) * 100 : 0;
  }
  window.__ws578 = {
    SPECIES_WEIGHT_NORMAL, SPECIES_WEIGHT_RARE, RARE_SPECIES_IDS, CAT_RARE_IDS, FISH_RARE_IDS,
    isRareSpeciesId, catDropWeight, fishDropWeight, rollWeightedId, rollWeightedCatId, rollWeightedFishId, speciesDropProbPct,
  };
  const padAqId = id => String(id).padStart(2, "0");
  const fishSpriteUrl = id => `./assets/ws/aquarium/f_${padAqId(id)}.png?v=${AQ_ASSET_V}`;
  const aqItemSpriteUrl = id => `./assets/ws/aquarium/d_${padAqId(id)}.png?v=${AQ_ASSET_V}`;
  const fishAqName = def => (def && (LANG === "en" ? (def.nameEn || def.name) : def.name)) || "";
  function fishCountOf(id) {
    const m = meta && meta.fish;
    return Math.max(0, Math.floor(Number(m && m[id]) || 0));
  }
  function aqItemCountOf(id) {
    const m = meta && meta.aqItems;
    return Math.max(0, Math.floor(Number(m && m[id]) || 0));
  }
  function uniqueFishCount() {
    let n = 0;
    for (let i = 1; i <= AQ_FISH_MAX; i++) if (fishCountOf(i) > 0) n++;
    return n;
  }
  function uniqueAqItemCount() {
    let n = 0;
    for (let i = 1; i <= AQ_ITEM_MAX; i++) if (aqItemCountOf(i) > 0) n++;
    return n;
  }
  function addFishOwned(id, delta) {
    if (!meta.fish || typeof meta.fish !== "object") meta.fish = {};
    id = Math.floor(Number(id) || 0);
    if (id < 1 || id > AQ_FISH_MAX) return 0;
    // v567: 물고기 종 추가 순간 23 → 24 해금 감지 (기존 풀컬렉 계정은 기준값만 조용히 기록)
    let _ancBefore = -1;
    if (delta > 0) { try { ensureAncestorBaseline(); _ancBefore = uniqueFishCount(); } catch (e) {} }
    const next = Math.max(0, Math.floor(Number(meta.fish[id]) || 0) + delta);
    if (next > 0) meta.fish[String(id)] = next; else delete meta.fish[String(id)];
    if (_ancBefore >= 0) { try { _afterOwnedGain("fish", _ancBefore); } catch (e) {} }
    return next;
  }
  function addAqItemOwned(id, delta) {
    if (!meta.aqItems || typeof meta.aqItems !== "object") meta.aqItems = {};
    id = Math.floor(Number(id) || 0);
    if (id < 1 || id > AQ_ITEM_MAX) return 0;
    const next = Math.max(0, Math.floor(Number(meta.aqItems[id]) || 0) + delta);
    if (next > 0) meta.aqItems[String(id)] = next; else delete meta.aqItems[String(id)];
    return next;
  }
  // v530: 🐠 수족관 컬렉션 옵션 — 피해반사 확률(0~1). 단일 상수(AQ_REFLECT_*)만 참조.
  //   랭크(공정 모드)는 isMetaBonusDisabled() 로 0 · 일반 / 일반 8-14 / 집사에서만 발동.
  function aqReflectChance() {
    if (AQ_REFLECT_MODE !== "chance_instant") return 0;
    if (isMetaBonusDisabled()) return 0;
    const raw = uniqueFishCount() * AQ_REFLECT_PER_FISH + uniqueAqItemCount() * AQ_REFLECT_PER_ITEM;
    return Math.max(0, Math.min(1, Math.round(raw * 1000000) / 1000000));
  }
  // 표시 전용: 부동소수점 오차 방지 — 0.0% ~ 3.4% (항상 소수점 1자리)
  function aqReflectPct() {
    return (aqReflectChance() * 100).toFixed(1);
  }

  // === v567: 🐾 입양 보내기 (중복 2 → 새 1 · 무료 0G · 종당 1마리 보호) · 👑 시조의 고양이 / 시조의 물고기 (24/24 명예 전용 · 스탯 0) ===
  //   · 고양이(CAT_LIST 24종 · id 1~24) / 물고기(FISH_LIST 24종 · id 1~24) 완전 분리 · 용품(CAT_ITEM_LIST)·장식(AQ_ITEM_LIST) 제외
  //   · 보낼 수 있는 건 count - 1 (중복분)뿐 → 어떤 종도 1마리 밑으로 줄지 않는다 (24/24 해금은 절대 풀리지 않음)
  //   · 무료(0G) · v578: 21~24번 희귀 4종 10:1 가중치 추첨(rollWeightedCatId/rollWeightedFishId) +1 · 이전 0마리면 NEW!
  //   · 시조의 고양이/물고기는 전시·명예 전용 — catRegenBonus() · aqReflectChance() 등 전투 스탯은 절대 건드리지 않는다
  const ANCESTOR_ACK_KEY = "ws_ancestor_ack_v1";
  const _ancestorAckMem = {};
  const _ancestorBaselineNicks = {};
  let _suppressAncestorAutoNotice = false;
  function _ancestorAckNick() {
    let n = "";
    try { n = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : ""; } catch (e) {}
    return (n || "_guest").toLowerCase();
  }
  function isAncestorCelebrated(kind) {
    const k = kind === "fish" ? "fish" : "cat";
    const nick = _ancestorAckNick();
    if (typeof localStorage !== "undefined") {
      try {
        const all = JSON.parse(localStorage.getItem(ANCESTOR_ACK_KEY) || "null");
        const rec = (all && typeof all === "object") ? all[nick] : null;
        if (rec && typeof rec === "object" && rec[k]) _ancestorAckMem[nick + ":" + k] = true;
      } catch (e) {}
    }
    return !!_ancestorAckMem[nick + ":" + k];
  }
  function markAncestorCelebrated(kind) {
    const k = kind === "fish" ? "fish" : "cat";
    const nick = _ancestorAckNick();
    _ancestorAckMem[nick + ":" + k] = true;
    if (typeof localStorage !== "undefined") {
      try {
        const all = JSON.parse(localStorage.getItem(ANCESTOR_ACK_KEY) || "null");
        const obj = (all && typeof all === "object") ? all : {};
        if (!obj[nick] || typeof obj[nick] !== "object") obj[nick] = {};
        obj[nick][k] = true;
        localStorage.setItem(ANCESTOR_ACK_KEY, JSON.stringify(obj));
      } catch (e) {}
    }
  }
  // 이미 24/24 로 시작한 기존 계정은 '열림' 상태만 조용히 보여 주고 축하 팝업은 띄우지 않는다 (세션 첫 확인 시 기준값 기록)
  function ensureAncestorBaseline() {
    const nick = _ancestorAckNick();
    if (_ancestorBaselineNicks[nick]) return;
    _ancestorBaselineNicks[nick] = true;
    if (uniqueCatCount() >= 24 && !isAncestorCelebrated("cat")) markAncestorCelebrated("cat");
    if (uniqueFishCount() >= 24 && !isAncestorCelebrated("fish")) markAncestorCelebrated("fish");
  }
  function _scheduleAncestorCelebration(kind) {
    if (typeof showAncestorUnlockModal !== "function") return false;
    const fire = () => { try { showAncestorUnlockModal(kind); } catch (e) {} };
    if (typeof setTimeout === "function") { try { setTimeout(fire, 420); return true; } catch (e) {} }
    return false;
  }
  // 종 추가 직후 호출 — 23 → 24 로 '새로' 해금된 순간에만 1회 축하
  function _afterOwnedGain(kind, beforeUnique) {
    if (_suppressAncestorAutoNotice) return false;
    const after = kind === "fish" ? uniqueFishCount() : uniqueCatCount();
    if (beforeUnique < 24 && after >= 24 && !isAncestorCelebrated(kind)) {
      markAncestorCelebrated(kind);
      _scheduleAncestorCelebration(kind);
      return true;
    }
    return false;
  }
  function catAncestorUnlocked() { return uniqueCatCount() >= 24; }
  function fishAncestorUnlocked() { return uniqueFishCount() >= 24; }
  function catDuplicateOf(id) { return Math.max(0, catCountOf("cat", id) - 1); }
  function fishDuplicateOf(id) { return Math.max(0, fishCountOf(id) - 1); }
  function catTotalDuplicates() { let n = 0; for (let i = 1; i <= CAT_LIST.length; i++) n += Math.max(0, catCountOf("cat", i) - 1); return n; }
  function fishTotalDuplicates() { let n = 0; for (let i = 1; i <= AQ_FISH_MAX; i++) n += Math.max(0, fishCountOf(i) - 1); return n; }
  // 기본 선택 = 중복이 가장 많은 종부터 2개 (동률이면 id 오름차순)
  function _adoptDefaultSelection(kind) {
    const max = kind === "fish" ? AQ_FISH_MAX : CAT_LIST.length;
    const list = [];
    for (let i = 1; i <= max; i++) {
      const dup = kind === "fish" ? fishDuplicateOf(i) : catDuplicateOf(i);
      if (dup > 0) list.push({ id: i, dup });
    }
    list.sort((a, b) => b.dup - a.dup || a.id - b.id);
    const sel = {}; let need = 2;
    for (const it of list) { if (need <= 0) break; const take = Math.min(it.dup, need); sel[it.id] = take; need -= take; }
    return need === 0 ? sel : null;
  }
  function catAdoptDefaultSelection() { return _adoptDefaultSelection("cat"); }
  function fishAdoptDefaultSelection() { return _adoptDefaultSelection("fish"); }
  // 선택 검증 — 총 2개 · 종당 (count - 1) 초과 금지 · 0/음수/범위 밖 거부
  function _adoptValidateSelection(kind, selMap) {
    const max = kind === "fish" ? AQ_FISH_MAX : CAT_LIST.length;
    const sel = {}; let total = 0;
    if (selMap && typeof selMap === "object") {
      for (const key of Object.keys(selMap)) {
        const id = Math.floor(Number(key) || 0);
        const take = Math.floor(Number(selMap[key]) || 0);
        if (take <= 0) continue;
        if (id < 1 || id > max) return { ok: false, error: "range" };
        const dup = kind === "fish" ? fishDuplicateOf(id) : catDuplicateOf(id);
        if (take > dup) return { ok: false, error: "protect", id };
        sel[id] = take; total += take;
      }
    }
    if (total !== 2) return { ok: false, error: "need2", total };
    return { ok: true, sel, total };
  }
  function _adoptOut(kind, selMap) {
    ensureAncestorBaseline();
    const v = _adoptValidateSelection(kind, selMap);
    if (!v.ok) return v;
    const isFish = kind === "fish";
    const countOf = id => isFish ? fishCountOf(id) : catCountOf("cat", id);
    const beforeUnique = isFish ? uniqueFishCount() : uniqueCatCount();
    const sent = [];
    _suppressAncestorAutoNotice = true;
    try {
      for (const key of Object.keys(v.sel)) {
        const id = Number(key), take = v.sel[key];
        const had = countOf(id);
        if (isFish) addFishOwned(id, -take); else addCatOwned("cat", id, -take);
        sent.push({ id, take, before: had, left: countOf(id) });
      }
      const pool = isFish ? FISH_LIST : CAT_LIST;
      const gotId = isFish ? rollWeightedFishId() : rollWeightedCatId(); // v578: 21~24번 희귀 4종 10:1 가중치 추첨
      const def = (isFish ? FISH_BY_ID[gotId] : CAT_BY_ID[gotId]) || pool[0];
      const prev = countOf(def.id);
      if (isFish) addFishOwned(def.id, 1); else addCatOwned("cat", def.id, 1);
      const owned = countOf(def.id);
      const afterUnique = isFish ? uniqueFishCount() : uniqueCatCount();
      let ancestorNew = false;
      if (beforeUnique < 24 && afterUnique >= 24) {
        ancestorNew = !isAncestorCelebrated(kind);
        markAncestorCelebrated(kind);
      }
      saveMetaLocal();
      if (typeof pushMetaToCloud === "function") pushMetaToCloud();
      if (isFish) { try { if (typeof pushAquariumSnapshot === "function") pushAquariumSnapshot(true); } catch (e) {} }
      else { try { if (typeof syncShelterSnapshot === "function") syncShelterSnapshot(true); } catch (e) {} }
      return {
        ok: true, kind: isFish ? "fish" : "cat",
        sent, gotId: def.id, gotName: isFish ? fishAqName(def) : def.name,
        sprite: isFish ? fishSpriteUrl(def.id) : catSpriteUrl(def.id),
        isNew: prev <= 0, owned, unique: afterUnique,
        totalDup: isFish ? fishTotalDuplicates() : catTotalDuplicates(),
        ancestorUnlocked: afterUnique >= 24, ancestorNew,
      };
    } finally {
      _suppressAncestorAutoNotice = false;
    }
  }
  function catAdoptOut(selMap) { return _adoptOut("cat", selMap); }
  function fishAdoptOut(selMap) { return _adoptOut("fish", selMap); }

  function loadMetaLocal() {
    try {
      const raw = JSON.parse(localStorage.getItem(META_KEY) || "null");
      if (raw && typeof raw === "object") {
        const _shelterLvLoaded = Math.max(1, Math.min(10, Math.floor(Number(raw.shelterLv) || 1)));
        const _shelterViewLoaded = Math.floor(Number(raw.shelterRoomView) || 0);
        const _aqLvLoaded = Math.max(1, Math.min(10, Math.floor(Number(raw.aquariumLv) || 1))); // v530: 🐠 수족관 레벨
        const _aqViewLoaded = Math.floor(Number(raw.aquariumRoomView) || 0);
        meta = {
          gold: Math.max(0, Math.floor(Number(raw.gold) || 0)),
          nodes: (raw.nodes && typeof raw.nodes === "object") ? raw.nodes : {},
          inv: (raw.inv && typeof raw.inv === "object") ? raw.inv : {},
          equipped: (raw.equipped && typeof raw.equipped === "object") ? raw.equipped : {},
          skinTickets: Math.max(0, Math.floor(Number(raw.skinTickets) || 0)),
          ownedSkins: (raw.ownedSkins && typeof raw.ownedSkins === "object") ? raw.ownedSkins : {},
          equippedSkins: normalizeHiddenEquippedSkins((raw.equippedSkins && typeof raw.equippedSkins === "object") ? raw.equippedSkins : {}), // v482: 숨김 스킨 착용 시 기본 스킨 폴백
          shareRewardDate: typeof raw.shareRewardDate === "string" ? raw.shareRewardDate : "",
          shareRewardCount: Math.max(0, Math.min(3, Math.floor(Number(raw.shareRewardCount) || 0))),
          claimedWeeklyRewards: (raw.claimedWeeklyRewards && typeof raw.claimedWeeklyRewards === "object") ? raw.claimedWeeklyRewards : {},
          puzzleCleared: (raw.puzzleCleared && typeof raw.puzzleCleared === "object") ? raw.puzzleCleared : {},
          jigsawOrder: normalizeJigsawOrder(raw.jigsawOrder) || undefined, // v520: 구버전(26장) 순서 유지 + 새 엽서만 뒤에 append
          jigsawCleared: Array.isArray(raw.jigsawCleared) ? raw.jigsawCleared : [],
          blessLv: Math.max(0, Math.min(10, Math.floor(Number(raw.blessLv) || 0))),
          blessFail: Math.max(0, Math.floor(Number(raw.blessFail) || 0)),
          blessJLv: Math.max(0, Math.min(10, Math.floor(Number(raw.blessJLv) || 0))),
          blessJFail: Math.max(0, Math.floor(Number(raw.blessJFail) || 0)),
          blessILv: Math.max(0, Math.min(10, Math.floor(Number(raw.blessILv) || 0))),
          blessIFail: Math.max(0, Math.floor(Number(raw.blessIFail) || 0)),
          blessVLv: Math.max(0, Math.min(10, Math.floor(Number(raw.blessVLv) || 0))),
          blessVFail: Math.max(0, Math.floor(Number(raw.blessVFail) || 0)),
          blessCLv: Math.max(0, Math.min(10, Math.floor(Number(raw.blessCLv) || 0))),
          blessCFail: Math.max(0, Math.floor(Number(raw.blessCFail) || 0)),
          blessGLv: Math.max(0, Math.min(10, Math.floor(Number(raw.blessGLv) || 0))),
          blessGFail: Math.max(0, Math.floor(Number(raw.blessGFail) || 0)),
          blessFLv: Math.max(0, Math.min(10, Math.floor(Number(raw.blessFLv) || 0))),
          blessFFail: Math.max(0, Math.floor(Number(raw.blessFFail) || 0)),
          cats: normCatCountMap(raw.cats, 24),
          catItems: normCatCountMap(raw.catItems, 10),
          shelterLv: _shelterLvLoaded,
          shelterRoomView: Math.max(1, Math.min(_shelterLvLoaded, _shelterViewLoaded || _shelterLvLoaded)), // v462: 적용 중인 집 (저장값 없으면 보유 최고 레벨로)
          fish: normCatCountMap(raw.fish, AQ_FISH_MAX), // v530: 🐠 수족관 물고기 24종
          aqItems: normCatCountMap(raw.aqItems, AQ_ITEM_MAX), // v530: 🐠 수족관 장식 10종
          aquariumLv: _aqLvLoaded,
          aquariumRoomView: Math.max(1, Math.min(_aqLvLoaded, _aqViewLoaded || _aqLvLoaded)),
          churu: Math.max(0, Math.floor(Number(raw.churu) || 0)),
          shoutTickets: Math.max(0, Math.floor(Number(raw.shoutTickets) || 0)),
          shoutDailyDate: typeof raw.shoutDailyDate === "string" ? raw.shoutDailyDate : "", // v422: 확성기권 일일 획득 카운터(KST YYYY-MM-DD)
          shoutDailyCount: Math.max(0, Math.min(3, Math.floor(Number(raw.shoutDailyCount) || 0))),
          zerobackBestMs: Math.max(0, Math.round(Number(raw.zerobackBestMs) || 0)),
          diceDate: typeof raw.diceDate === "string" ? raw.diceDate : "", // v445: 🎲 무료 주사위 사용일(KST)
          diceTickets: normDiceTickets(raw.diceTickets), // v445: 🎲 보유 주사위 티켓(3·4·5개)
          localInbox: normLocalInbox(raw.localInbox), // v448: 📬 로컬 우편함 (게스트/로컬 보존)
          newYearGift2027Sent: raw.newYearGift2027Sent === true, // v449: 🎊 2027 신년 감사 선물 1회 발송 완료
          unlockedChars: (raw.unlockedChars && typeof raw.unlockedChars === "object") ? raw.unlockedChars : {}, // v472
          normalCleared: raw.normalCleared === true, // v472
          hardCleared: raw.hardCleared === true, // v472
        };
      }
    } catch (e) {}
    try {
      const pInp = document.getElementById("playerPinInput");
      if (pInp) pInp.value = localStorage.getItem(PIN_KEY) || "";
    } catch (e) {}
    syncMetaUI();
    updateShareRecordBtnLabel();
    if (typeof renderCharGrid === "function") renderCharGrid();
  }
  function saveMetaLocal() {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {}
    syncMetaUI();
    if (typeof syncPowerRank === "function") syncPowerRank();
    if (typeof syncShelterSnapshot === "function") syncShelterSnapshot();
    if (typeof pushAquariumSnapshot === "function") pushAquariumSnapshot(); // v530: 🐠 수족관 공개 스냅샷(/aquariums/{key}.json)
  }
  function syncMetaUI() {
    const tEl = document.getElementById("titleGoldAmt");
    if (tEl) tEl.textContent = meta.gold.toLocaleString();
    const tkTitleEl = document.getElementById("titleSkinTicketAmt");
    if (tkTitleEl) tkTitleEl.textContent = Math.max(0, Math.floor(Number(meta.skinTickets) || 0)).toLocaleString();
    const stTitleEl = document.getElementById("titleShoutTicketAmt");
    if (stTitleEl) stTitleEl.textContent = Math.max(0, Math.floor(Number(meta.shoutTickets) || 0)).toLocaleString(); // v418: 📢 확성기권
    const mEl = document.getElementById("treeGoldAmt");
    if (mEl) mEl.textContent = meta.gold.toLocaleString();
    const eEl = document.getElementById("equipGoldAmt");
    if (eEl) eEl.textContent = meta.gold.toLocaleString();
    if (typeof refreshChuruUI === "function") refreshChuruUI();
    if (typeof updateBlessGoldUI === "function") updateBlessGoldUI();
    if (typeof updateShelterGoldUI === "function") updateShelterGoldUI();
    if (typeof updateAquariumGoldUI === "function") updateAquariumGoldUI(); // v530: 🐠 수족관 보유 골드 표시
    if (typeof updateDiceFreeBadge === "function") updateDiceFreeBadge(); // v445: 🎲 무료 주사위 배지
  }
  function getPlayerPin() {
    const inp = document.getElementById("playerPinInput");
    return inp ? inp.value.replace(/\D/g, "").slice(0, 4) : "";
  }
  function safeNickKey(nick) {
    return encodeURIComponent(nick.trim().toLowerCase()).replace(/%/g, "_").replace(/[.#$[\]/]/g, "_").slice(0, 48);
  }
  // v352: 공개 방 스냅샷 (/shelters/{key}.json) — PIN 클라우드 저장이 없는 닉네임도 🏠 구경 가능하도록 공개 필드(shelterLv·shelterRoomView·cats·catItems)만 저장
  // 내용 서명(sig)이 그대로면 PUT 생략 · 최소 2초 간격 레이트리밋(간격 내 변경은 타이머로 최신 상태 1회 전송)
  const SHELTER_SNAP_MIN_MS = 2000;
  let _lastShelterSnapSig = "";
  let _lastShelterSnapAt = 0;
  let _shelterSnapTimer = 0;
  let _shelterSnapSeq = 0;
  function _shelterSnapNick() {
    const nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
    if (!nick || nick === "익명" || nick.toLowerCase() === "guest") return "";
    return nick;
  }
  function syncShelterSnapshot(force) {
    const nick = _shelterSnapNick();
    if (!nick || typeof meta !== "object" || !meta) return false;
    const key = safeNickKey(nick);
    const _shelterLvSnap = Math.max(1, Math.min(10, Math.floor(Number(meta.shelterLv) || 1)));
    const _shelterViewSnap = Math.max(1, Math.min(_shelterLvSnap, Math.floor(Number(meta.shelterRoomView) || _shelterLvSnap))); // v462: 구경 화면이 실제 적용 중인 집을 그대로 보여주도록
    const payload = {
      nick,
      shelterLv: _shelterLvSnap,
      shelterRoomView: _shelterViewSnap,
      cats: normCatCountMap(meta.cats, 24),
      catItems: normCatCountMap(meta.catItems, 10),
      ts: Date.now(),
    };
    const sig = `${key}|${payload.shelterLv}|${payload.shelterRoomView}|${JSON.stringify(payload.cats)}|${JSON.stringify(payload.catItems)}`;
    if (!force && sig === _lastShelterSnapSig) return false;
    const now = Date.now();
    const wait = force ? 0 : (SHELTER_SNAP_MIN_MS - (now - _lastShelterSnapAt));
    if (wait > 0) {
      if (!_shelterSnapTimer) {
        _shelterSnapTimer = setTimeout(() => { _shelterSnapTimer = 0; syncShelterSnapshot(false); }, wait);
      }
      return false;
    }
    if (_shelterSnapTimer) { clearTimeout(_shelterSnapTimer); _shelterSnapTimer = 0; }
    _lastShelterSnapSig = sig;
    _lastShelterSnapAt = now;
    const snapSeq = ++_shelterSnapSeq;
    // v364: 닉네임 소유권(PIN) 확인 후에만 공개 방 스냅샷 PUT — 실패 시 조용히 생략(다른 집사 방 덮어쓰기 방지)
    (async () => {
      try {
        const own = await verifyNickOwnership(nick);
        if (!own || !own.ok) {
          if (snapSeq === _shelterSnapSeq && _lastShelterSnapSig === sig) _lastShelterSnapSig = "";
          return;
        }
        if (snapSeq !== _shelterSnapSeq) return; // 더 최신 스냅샷이 예약됨
        await fetch(`${FB_SHELTERS_BASE}/${key}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.assign({}, payload, { ts: Date.now() })),
        }).catch(() => {});
      } catch (e) {
        if (snapSeq === _shelterSnapSeq && _lastShelterSnapSig === sig) _lastShelterSnapSig = "";
      }
    })();
    return true;
  }
  // ============================================================
  // v461: 로드 시점 함수 호이스팅 호환 블록
  //   원본 monolith(v460)에서는 아래 함수들이 함수 선언 호이스팅 덕분에 스크립트 첫머리부터 호출 가능했다
  //   (초기화 시점에 renderRankList / loadMetaLocal → syncMetaUI 경로에서 실제 호출됨).
  //   파일 분할 후에도 동일하게 동작하도록 원본 구간 10974–10987, 15249–15276, 19223–19245, 18776–18792, 18732–18734, 18764–18764, 16968–16971, 17347–17350, 20095–20105, 20086–20089, 20067–20077 에서 그대로 이동 (내용 100% 무변경).
  // ============================================================
  // === v594: 상단 바 본인 주간 순위 — 이번 주 '메인 → 일반' 랭킹 기준 (X위 [티어딱지] 닉네임 / EN #X [Tier] Nickname) ===
  function getLobbySelfRankInfo(nick, lang) {
    const n = String(nick == null ? "" : nick).trim();
    const en = (lang === "en" || lang === "ko") ? (lang === "en") : (typeof LANG !== "undefined" && LANG === "en");
    if (!n || n === "익명" || n === "게스트" || n.toLowerCase() === "guest") return { ranked: false, rank: 0, text: "" };
    let rank = 0;
    try {
      const m = (typeof buildNormalTierMap === "function") ? buildNormalTierMap() : {};
      if (m[n] && m[n].rank) rank = Math.floor(Number(m[n].rank) || 0);
    } catch (e) {}
    if (!(rank > 0)) return { ranked: false, rank: 0, text: "" };
    return { ranked: true, rank, text: en ? ("#" + rank) : (rank + "위") };
  }
  function refreshLobbyTopbar() {
    const nickEl = document.getElementById("lobbyNick");
    const tierEl = document.getElementById("lobbyTier");
    const rankEl = document.getElementById("lobbyRank");
    if (!nickEl && !tierEl) return;
    const myNick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
    const isGuest = (!myNick || myNick === "익명");
    if (nickEl) nickEl.textContent = isGuest ? T("게스트", "Guest") : myNick;
    // v594: 본인 주간 순위 — 기록 없음/게스트면 순위 생략([티어딱지] 닉네임만) · 랭크·티어는 항상 표시
    if (rankEl) {
      const ri = isGuest ? { ranked: false, rank: 0, text: "" } : getLobbySelfRankInfo(myNick);
      rankEl.textContent = ri.ranked ? ri.text : "";
      rankEl.style.display = ri.ranked ? "inline-block" : "none";
      if (ri.ranked) {
        rankEl.setAttribute("title", LANG === "en" ? ("This week's Normal ranking #" + ri.rank) : ("이번 주 일반 랭킹 " + ri.rank + "위"));
      } else {
        rankEl.removeAttribute("title");
      }
    }
    if (tierEl) {
      const ti = (typeof getMyRpTier === "function") ? getMyRpTier() : { key: "iron", name: "아이언", nameEn: "Iron", col: "#64748b", bg: "rgba(100,116,139,0.18)" };
      tierEl.textContent = rpTierDisp(ti);
      tierEl.style.color = ti.col;
      tierEl.style.borderColor = ti.col;
      tierEl.style.background = ti.bg;
      tierEl.className = "lobby-tier " + tierBadgeClass(ti, "tier-badge--top"); // v552: 등급별 발광 공용 클래스 (기존 #lobbyTier 스타일 유지)
    }
  }

  // v459: 채팅 목록 HTML — 플로팅 채팅(#chatList)과 대전 로비 내장 채팅(#pvpLobbyChatList)이 이 헬퍼 하나를 공유
  function buildChatListHtml(arr) {
    if (!arr.length) {
      return `<div class="lc-empty">${T("아직 채팅이 없어요. 첫 인사를 남겨 보세요!", "No messages yet. Say hello!")}</div>`;
    }
    // v437: 닉네임 왼쪽에 랭크 티어 배지 — 이번 주 '일반' 랭킹 순위 공용 맵 (상단바·랭킹표와 100% 동일 배지 색/스타일)
    const tierMap = (typeof buildNormalTierMap === "function") ? buildNormalTierMap() : {};
    return arr.map(m => {
      // v626: 👑 랭킹 1위 교체 시스템 알림 — 티어 딱지·닉네임 없이 얇은 금색 1줄로 렌더
      if (m && (m.sys === true || m.rankLeader === true)) {
        return `<div class="lc-row lc-sys${m.rankLeader ? " lc-rank-leader" : ""}"><span class="lc-sys-msg">${escHtml(m.msg || "")}</span></div>`;
      }
      const rawN = String(m.nick == null ? "" : m.nick).trim();
      const isG = !rawN || rawN === "익명" || rawN.toLowerCase() === "guest";
      const nDisp = isG ? "Guest" : escHtml(rawN);
      const tInfo = !isG ? (isRankAdminBadgeNick(rawN) ? RANK_GM_BADGE : ((tierMap[rawN] && tierMap[rawN].info) ? tierMap[rawN].info : rpTierInfo(999))) : null; // v491: 관리자 → 흰색 [GM]
      const badge = tInfo ? tierBadgeHtml(tInfo, "lc-tier tier-badge--chat") : ""; // v552: 공용 티어 딱지 헬퍼(등급별 발광 클래스 포함)
      const nCol = tInfo ? tInfo.col : "#94a3b8";
      return `<div class="lc-row">${badge}<span class="lc-nick" style="color:${nCol};">${nDisp}</span><span class="lc-msg">${escHtml(m.msg || "")}</span></div>`;
    }).join("");
  }
  function renderChatList() {
    const arr = window._chatMsgs || [];
    const html = buildChatListHtml(arr);
    const el = document.getElementById("chatList");
    if (el) { el.innerHTML = html; el.scrollTop = el.scrollHeight; }
    // v459: 대전 로비(#pvpLobbyModal)가 열려 있는 동안에만 내장 목록도 함께 갱신 — 닫히면(대전방 전환 포함) 렌더/동기화 중단
    if (_pvpLobbyChatActive) {
      const emb = document.getElementById("pvpLobbyChatList");
      if (emb) { emb.innerHTML = html; emb.scrollTop = emb.scrollHeight; }
    }
  }

  // v427: 미니게임 서브탭(퍼즐·카드·제로백)을 종합의 일반·랭크·자녀와 같은 .rank-subbar 자리·스타일로 동기화
  function zbSyncMiniRankTabsUI() {
    const isAdmin = (typeof isZerobackAdmin === "function") ? !!isZerobackAdmin() : false;
    let tab = window._miniRankTab || "puzzle";
    if (tab !== "puzzle" && tab !== "card" && tab !== "zeroback") tab = "puzzle";
    if (tab === "zeroback" && !isAdmin) tab = "puzzle"; // v418: 비관리자에게는 제로백 탭 자체를 노출하지 않음
    window._miniRankTab = tab;
    const labels = { puzzle: T("🧩 퍼즐", "🧩 Puzzle"), card: T("🃏 카드", "🃏 Cards"), zeroback: T("🏎️ 제로백", "🏎️ 0-100") };
    const isRp = (window._rankMode || "main") === "rp";
    document.querySelectorAll('[data-mini-rank-tabs="1"] button[data-mrt]').forEach(btn => {
      const k = btn.getAttribute("data-mrt");
      if (k === "zeroback") btn.style.display = isAdmin ? "" : "none";
      btn.textContent = labels[k] || k;
      const active = k === tab;
      btn.style.borderColor = active ? "#fbbf24" : "rgba(148,163,184,0.3)"; // v427: royal navy + gold (종합 탭과 동일 팔레트)
      btn.style.background = active ? "rgba(245,158,11,0.18)" : "#172033";
      btn.style.color = active ? "#fde68a" : "#cbd5e1";
    });
    document.querySelectorAll('[data-mini-rank-tabs="1"]').forEach(el => { el.style.display = isRp ? "flex" : "none"; });
    document.querySelectorAll('#titleScreen .rank-subbar [data-open-past-week="1"]').forEach(el => { el.style.display = isRp ? "none" : ""; });
    document.querySelectorAll('#titleScreen .rank-subbar [data-weekly-reward-info="1"]').forEach(el => { el.style.display = isRp ? "none" : ""; });
    return tab;
  }

  function refreshChuruUI() {
    const n = churuCount();
    const titleChuruEl = _cfEl("titleChuru");
    if (titleChuruEl) titleChuruEl.textContent = n.toLocaleString();
    const cfBadge = _cfEl("cardFlipChuruBadge");
    if (cfBadge) cfBadge.textContent = `🐟 츄르 ${n}`;
    const shBadge = _cfEl("catShelterChuru");
    if (shBadge) shBadge.textContent = `🐟 츄르 ${n}`;
    const rescueBtn = _cfEl("catRescueChuruBtn");
    if (rescueBtn) {
      const dis = n <= 0;
      rescueBtn.textContent = `🐟 츄르 주기 (100% 확정 · 보유 ${n}개)`;
      rescueBtn.setAttribute("aria-disabled", dis ? "true" : "false");
      rescueBtn.style.opacity = dis ? "0.45" : "1";
      rescueBtn.style.filter = dis ? "saturate(0.55)" : "";
    }
  }

  function churuCount() {
    return Math.max(0, Math.floor(Number(meta && meta.churu) || 0));
  }

  function _cfEl(id) { return (typeof document !== "undefined" && document.getElementById) ? document.getElementById(id) : null; }

  function updateBlessGoldUI() {
    const gt = document.getElementById("blessGoldTxt");
    if (gt) gt.textContent = `${Math.floor(Math.max(0, Number(meta.gold) || 0)).toLocaleString()}G`;
  }

  function updateShelterGoldUI() {
    const gt = document.getElementById("shelterGoldTxt");
    if (gt) gt.textContent = `${Math.floor(Math.max(0, Number(meta.gold) || 0)).toLocaleString()}G`;
  }

  function updateDiceFreeBadge() { // 🎲 아이콘 버튼: 보유 티켓 개수 배지 + 강한 반짝임 (syncMetaUI에서도 호출 · 초기 로드 시점 안전한 함수 선언)
    const btn = document.getElementById("openDiceBtn");
    if (!btn) return;
    const total = diceTicketTotal();
    const has = total > 0;
    btn.classList.toggle("has-ticket", has);
    const badge = document.getElementById("diceTicketBadge");
    if (badge) badge.textContent = has ? (total > 9 ? "9+" : String(total)) : "";
    btn.setAttribute("aria-label", has ? T(`황금 주사위 — 보유 주사위 ${total}개`, `Golden Dice — ${total} dice held`) : T("황금 주사위", "Golden Dice"));
    btn.title = has ? T(`황금 주사위 (보유 ${total}개)`, `Golden Dice (${total} held)`) : T("황금 주사위", "Golden Dice");
  }

  function diceTicketTotal() {
    const t = normDiceTickets(meta.diceTickets);
    return t["2"] + t["3"] + t["4"] + t["5"] + t.fish; // v531: "1" 대신 🐟 fish 티켓 포함 (고양이·오늘 뭐 먹지? 주사위는 기존대로 제외 · "2"는 v556 환불 전 잔여분만)
  }

  function normDiceTickets(obj) {
    // v531: 🐟 물고기 주사위(fish) — 구버전 "1"(1개 주사위) 티켓은 1:1로 fish로 자동 이관(손실 0)
    // v556: 🍽️ 오늘 뭐 먹지? 주사위(food) 티켓 추가 — 구버전 "2"(2개 주사위) 티켓은 ws-pvp.js refundLegacyDice2()가 14만G×N으로 자동 환불
    const out = { "2": 0, "3": 0, "4": 0, "5": 0, "cat": 0, "fish": 0, "food": 0 }; // v456: cat = 🐾 고양이 주사위 티켓 · v531: fish = 🐟 물고기 주사위 티켓 · v556: food = 🍽️ 오늘 뭐 먹지? 주사위 티켓
    if (obj && typeof obj === "object") {
      ["2", "3", "4", "5"].forEach(k => {
        const v = (obj[k] != null) ? obj[k] : obj[Number(k)];
        out[k] = Math.max(0, Math.min(9999, Math.floor(Number(v) || 0)));
      });
      out.cat = Math.max(0, Math.min(9999, Math.floor(Number(obj.cat) || 0)));
      out.food = Math.max(0, Math.min(9999, Math.floor(Number(obj.food) || 0)));
      const legacy1 = (obj["1"] != null) ? obj["1"] : obj[1];
      const fishRaw = (Number(obj.fish) || 0) + (Number(legacy1) || 0);
      out.fish = Math.max(0, Math.min(9999, Math.floor(fishRaw || 0)));
    }
    return out;
  }

