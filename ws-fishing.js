/*! ws-fishing.js — v540 · 🎣 낚시 모드 (서브게임 본편 · 역발상 뱀서)
 *  - 체력/피격/사망 없음 · 7스테이지 × 60초 = 420초
 *  - 물고기는 보트로부터 반대 방향으로 도망 (떡밥 뿌리기 지속 중엔 보트 쪽으로 유인)
 *  - 물고기 스프라이트: 윗부분 58%만 수면 위 클리핑 · 아래 42%는 옅은 반투명 블루 실루엣 + 흰 V자 물결 · 물방울 · 타원형 파문 링
 *  - 모든 외부 컬렉션/스펙 미적용 (스킨 쿨감 1 · 고양이방 회복 0 · 수족관 피해반사 0 · 장비/가호/영구 스킬트리 미적용)
 *  - v548 예외: 🎣 낚시꾼의 가호(blessFLv)만 낚시 모드 전용으로 물고기(24종) 드랍률 ×(1 + 0.10 × Lv) 적용 · 장식/다른 드랍 확률은 고정
 *  - v582: 🎣 낚시꾼의 가호(blessFLv)가 낚시 성공률도 +0.5%p/Lv 추가 (Lv.10 +5.0%p · FISHING_BLESS_ACC_PER_LV = 0.005)
 *  - v590: ⏩ 낚시 모드 배속(1× · 1.5× · 2×) 오픈 — #speedBtn 표시 · fishingSimStep 이 스테이지 타이머·물고기·보트·시전/떡밥 쿨·이펙트를 전부 균일하게 배속(3× 없음 · 3× 저장값은 2× 보정)
 *  - 조작: 가상 조이스틱 / WASD / 방향키로 보트 이동 · 자동 시전(낚아채기 1.5회/초 · 떡밥 뿌리기 30초)
 *  - 시작 낚싯대 4종: 전동(-35%) · 섬세한(섬세한 낚시 Lv.10) · 가벼운(재빠른 낚시 Lv.10) · 쿠팡(실제 낚시 링크)
 *  - 낚시 성공 시 단일 상호배타 드랍 롤 (스킬북 30% · 황금 스킬북 5% · 10만G · 주사위 3·4·5 · 100만G · 물고기 · 장식 · 빈 깡통)
 */

  // === v626: 👑 낚시 랭킹 저장 성공 직후(ws-core saveFishingRank .then) → 해당 보드 1위 교체 확인 → 채팅 금색 알림 ===
  function afterFishingRankSaved() {
    try { if (typeof queueRankLeaderCheck === "function") queueRankLeaderCheck("fishing"); } catch (e) {}
  }

  // ===== v533 확정 상수 (튜닝은 이 블록만 수정) =====
  const FISHING_STAGE_COUNT = 7;
  const FISHING_STAGE_SEC = 60;
  const FISHING_TOTAL_SEC = FISHING_STAGE_COUNT * FISHING_STAGE_SEC; // 420초
  const FISHING_STAGE_TARGETS = [15, 22, 32, 44, 58, 72, 85]; // v534: S1~S7 '낚시 성공' 목표 (총 328회 · 성공률 0.15 상향 밸런스)
  const FISHING_BASE_CAST_RATE = 1.5;         // 낚아채기 기본 시전 속도 (회/초)
  const FISHING_BASE_SUCCESS = 0.20;          // v537: 내부 기본 성공률 0.15 → 0.20 (+5%p) — UI/설명에 절대 미표기
  const FISHING_CAST_RANGE = 230;             // v535: 낚아채기 사거리 추가 축소 (360 → 230 · 도망가는 물고기를 바짝 쫓아가는 손맛)
  const FISHING_RADAR_D = 116;                // v573: 우측 상단 원형 레이더 미니맵 지름(px · v535~572 92 → 116 확대)
  const FISHING_RADAR_RANGE = 520;            // v535: 레이더에 표시하는 주변 물고기 월드 반경(px)
  const FISHING_RADAR_RIGHT = 12;             // v535: 레이더 우측 여백(px)
  const FISHING_RADAR_GAP = 8;                // v535: 상단 HUD 아래 간격(px)
  // === v573: ⏱ 타이머 + 🎯 목표 패널 — 레이더 바로 아래 우측 고정 (폭 = FISHING_RADAR_D 116px) ===
  const FISHING_GOAL_PANEL_GAP = 6;           // 레이더 하단 ~ 패널 상단 간격(px)
  const FISHING_GOAL_PANEL_PAD_Y = 5;         // 패널 안 위/아래 여백(px)
  const FISHING_GOAL_TIMER_H = 21;            // 타이머 줄 높이(px)
  const FISHING_GOAL_LABEL_H = 13;            // 목표 라벨 줄 높이(px)
  const FISHING_GOAL_COUNT_H = 16;            // 필요 수량 줄 높이(px)
  const FISHING_GOAL_LINE_GAP = 1;            // 줄 사이 간격(px)
  const FISHING_GOAL_PANEL_H = FISHING_GOAL_PANEL_PAD_Y * 2 + FISHING_GOAL_TIMER_H + FISHING_GOAL_LABEL_H + FISHING_GOAL_COUNT_H + FISHING_GOAL_LINE_GAP * 2; // 62px
  const FISHING_GOAL_PANEL_RADIUS = 13;       // 라운드 모서리(px)
  const FISHING_GOAL_TIMER_FONT = 18;         // 남은 시간 숫자 18px 900
  const FISHING_GOAL_LABEL_FONT = 11.5;       // 목표 라벨 '뭐라도 낚아보자' 11.5px 700
  const FISHING_GOAL_COUNT_FONT = 13;         // 필요 수량 'X / Y' 13px 900
  const FISHING_GOAL_TIMER_TAG_FONT = 9.5;    // 타이머 앞 작은 라벨(남은 시간 / Time left) 9.5px 700 — 폭 여유 없으면 생략
  const FISHING_BAIT_TAP_EARLY_SEC = 0.5;     // v535: 떡밥 버튼 직접 탭 즉시 발동 허용 범위(쿨 완료 0.5초 전부터)
  const FISHING_GOAL_BELOW_GAP = 8;           // v536: 목표 배너를 보트 아래로 배치할 때 간격(px)
  const FISHING_GOAL_BOTTOM_SAFE = 122;       // v536: 하단 안전 여유 — 배너 하단 ≤ viewH - 122px (채팅/전광판/떡밥 버튼 위)
  const FISHING_LIVE_PANEL_GAP = 6;           // v577: 👥 동접 박스 — 타이머/목표 패널(bottom) 바로 아래 6px · x = panel.left · 폭 = panel.w(116) · 하단 안전 여유(H-122)까지 클램프
  // === v590: ⏩ 낚시 모드 배속(#speedBtn) — 1× · 1.5× · 2× 선택 (3× 제거) · 버튼은 상단 HUD 아래 좌측 상단(레이더와 같은 높이) ===
  const FISHING_SPEED_CYCLE = [1, 1.5, 2];   // 순환: 1× → 1.5× → 2× → 1×
  const FISHING_SPEED_BTN_LEFT = 10;          // 좌측 여백(px) — 레이더(우측 12px · 116px)와 정반대편
  const FISHING_SPEED_BTN_W = 86;             // 폭(px) — 360px 화면 미니맵 폭과 동일 · 레이더/목표 패널과 겹침 0
  const FISHING_BAIT_TIER_COLORS = ["#cbd5e1", "#86efac", "#38bdf8", "#a78bfa", "#fbbf24", "#f472b6", "#fde047"]; // 일반·고급·희귀·영웅·전설·신화·유일
  const FISHING_CAST_DUR = 0.28;              // 낚싯줄 연출 지속(초)
  const FISHING_BAIT_BASE_CD = 30;            // v556: 떡밥 뿌리기 기본 쿨타임 30초 (등급마다 -1초 → [유일] 24초 · 전동 낚싯대는 그 위에 ×0.65)
  const FISHING_BAIT_CD_STEP = 1;             // v556: 떡밥 등급업 1단계당 쿨타임 -1초 (일반 30 → 고급 29 → 희귀 28 → 영웅 27 → 전설 26 → 신화 25 → 유일 24)
  const FISHING_MOTOR_ROD_CD_MUL = 0.65;      // 전동 낚싯대: 쿨타임 -35% → 일반 19.5초 (등급별 19.5 → 18.85 → … → 15.6초)
  const FISHING_BAIT_TIER_DUR = [6, 7, 8, 9, 10, 12, 14]; // v622: 일반·고급·희귀·영웅·전설·신화·유일 지속(초) — 전체 +2초 상향 (6~14초)
  const FISHING_BAIT_TIER_KO = ["일반", "고급", "희귀", "영웅", "전설", "신화", "유일"];
  const FISHING_BAIT_TIER_EN = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic", "Unique"];
  const FISHING_ACC_PER_LV = 0.01, FISHING_ACC_MAX_LV = 15;   // v551: 섬세한 낚시: 성공률 +1%/Lv (최대 +15% · 10 → 15)
  const FISHING_ACC_START_LV = 10;            // v551: 섬세한 낚싯대 시작 레벨 Lv.10 고정 (최대 Lv.15까지 +5 성장 가능)
  const FISHING_SPD_PER_LV = 0.05, FISHING_SPD_MAX_LV = 50;   // 재빠른 낚시: 낚시 속도 +5%/Lv (최대 +250%)
  const FISHING_MOVE_PER_LV = 0.05, FISHING_MOVE_MAX_LV = 20; // 보트 엔진 강화: 이동 속도 +5%/Lv (최대 +100%)
  // 드랍 — 단일 상호배타 롤 (합계 100% · 나머지는 빈 깡통/꽝)
  const FISHING_DROP_BOOK_PROB = 0.11;         // 스킬북 → 스킬 선택 창 1회 (450회 × 0.11 × 1 = 49.5회)
  const FISHING_DROP_GBOOK_PROB = 0.015;       // 황금 스킬북 → 스킬 선택 창 3회 연속 (450회 × 0.015 × 3 = 20.25회)
  // → 450 × (0.11×1 + 0.015×3) = 69.75회 = 평균 정확히 70 스킬업
  const FISHING_DROP_GOLD100K_PROB = 1 / 150;   // 💰 10만G 주머니 (0.6667%)
  const FISHING_DROP_DICE3_PROB = 1 / 450;      // 🎲 3개 주사위 1개 (0.2222%)
  const FISHING_DROP_GOLD1M_PROB = 1 / 1350;    // 💎💰 100만G 황금 보물상자 (0.0741%)
  const FISHING_DROP_FISH_PROB = 1 / 1500;      // 🐟 랜덤 물고기 1마리 (0.0667% · v578 어종은 21~24번 희귀 4종 10:1 가중치 추첨)
  const FISHING_DROP_DICE4_PROB = 1 / 2250;     // 🎲 4개 주사위 1개 (0.0444%)
  const FISHING_DROP_DICE5_PROB = 1 / 9000;     // 🌟🎲 5개 주사위 1개 (0.0111%)
  const FISHING_DROP_DECO_PROB = 1 / 15000;     // 🏺 랜덤 수족관 장식 10종 1개 (0.0067% · 물고기의 정확히 1/10)
  const FISHING_BLESS_FISH_PER_LV = 0.10;       // v548: 🎣 낚시꾼의 가호 — 강화 1당 물고기 드랍률 +10% (Lv.10 +100% = 2배 · 낚시 모드 전용)
  const FISHING_BLESS_ACC_PER_LV = 0.005;       // v582: 🎣 낚시꾼의 가호 — 강화 1당 낚시 성공률 +0.5%p (Lv.10 +5.0%p · 낚시 모드 전용)
  const FISHING_GOLD100K_AMT = 100000;
  const FISHING_GOLD1M_AMT = 1000000;
  const FISHING_SKILL_CARDS_PER_BOOK = 1;     // 일반 스킬북 → 선택 1회
  const FISHING_SKILL_CARDS_PER_GOLDEN = 3;   // 황금 스킬북 → 선택 3회 연속
  const FISHING_BONUS_GOLD = 1000;            // 모든 스킬 만렙 시 남은 선택 1회당 보너스 골드
  // 꽝(~86.4%) 랜덤 플로팅 텍스트 8종
  const FISHING_JUNK_LIST = [
    { ko: "🥫 빈 깡통", en: "🥫 Empty Can" },
    { ko: "🥾 낡은 장화", en: "🥾 Old Boot" },
    { ko: "🌿 젖은 미역", en: "🌿 Wet Seaweed" },
    { ko: "🦴 생선 뼈다귀", en: "🦴 Fish Bone" },
    { ko: "🛍️ 비닐봉지", en: "🛍️ Plastic Bag" },
    { ko: "🧤 짝 잃은 장갑", en: "🧤 Lost Glove" },
    { ko: "🪵 썩은 나뭇가지", en: "🪵 Rotten Twig" },
    { ko: "🍾 빈 소주병", en: "🍾 Empty Soju Bottle" },
  ];
  // 보트 · 물고기 속도 (물고기 = 보트 기본 속도 × 스테이지 배수 · S7 = S1 × 2.0)
  const FISHING_BOAT_BASE_SPEED = 150;        // 보트 기본 이동 속도 (px/s)
  const FISHING_FISH_BASE_RATIO = 0.65;       // S1 물고기 속도 = 보트 기본 × 0.65
  const FISHING_FISH_STAGE_MUL_MAX = 2.0;     // S7 = S1 × 2.0
  const FISHING_FISH_SPEED_BY_STAGE = [0.65, 0.76, 0.87, 0.975, 1.08, 1.19, 1.30]; // × 보트 기본 속도
  // 월드 · 스폰 · 보스
  const FISHING_WORLD_W = 1400, FISHING_WORLD_H = 1800;
  const FISHING_WORLD_MARGIN = 70;
  const FISHING_FISH_CAP_BY_STAGE = [18, 20, 22, 24, 26, 28, 30]; // 동시 최대 마릿수 (스테이지별 · S1~S7)
  const FISHING_SPAWN_RATE_BY_STAGE = [4, 5, 6, 6, 7, 8, 9];   // 초당 스폰 수 (스테이지별 · 최대 캐스팅 5.25회/초보다 항상 많게)
  const FISHING_FLEE_RADIUS = 140;            // 보트와 이 거리 안이면 물고기가 반대 방향으로 도망 (좁은 화면에서도 보트 주변에 물고기가 머물도록)
  const FISHING_DESPAWN_DIST_MUL = 1.35;      // 화면 대각 × 1.35 이상 멀어진 물고기는 자연 소멸 후 랜덤 재스폰
  const FISHING_BOSS_TIME = 360;              // S7(360~420초) 진입 시 시조의 물고기 등장
  const FISHING_BOSS_MAX_HP = 30;             // v622: 시조의 물고기 타격 횟수 HP (낚시 성공 1회당 -1 · 30타 처치 · 약 20초 소요)
  const FISHING_BOSS_WIDTH = 230;             // 시조의 물고기 — 압도감 유지
  const FISHING_FISH_BASE_W = 58;
  const FISHING_FISH_DRAW_SCALE = 0.7;        // 일반 물고기 스프라이트 ~70% 로 아담하게
  const FISHING_BIG_FISH_MUL = 1.4;
  const FISHING_FISH_SUBMERGED_RATIO = 0.58;  // 스프라이트 윗부분 58% 수면 위 / 아래 42% 물속 실루엣
  const FISHING_ANGLER_H = 66;
  const FISHING_BOAT_W = 112;
  const FISHING_STAGE_WEATHER = ["clear", "sunset", "rain", "fog", "storm", "rain", "storm"]; // 스테이지별 날씨 (분위기 전용 · 페널티 0)
  const FISHING_WEATHER_DEF = {
    clear:  { ko: "맑음", en: "Clear",  icon: "☀️" },
    sunset: { ko: "노을", en: "Sunset", icon: "🌅" },
    rain:   { ko: "비",   en: "Rain",   icon: "🌧️" },
    fog:    { ko: "안개", en: "Fog",    icon: "🌫️" },
    storm:  { ko: "폭풍", en: "Storm",  icon: "⛈️" },
  };
  const FISHING_RODS = [
    { id: "motor",    ko: "전동 낚싯대",   en: "Electric Rod", tag: "CDR",  ico: "🔋", start: { acc: 0, spd: 0, move: 0 } },
    { id: "delicate", ko: "섬세한 낚싯대", en: "Delicate Rod", tag: "ACC",  ico: "🪶", start: { acc: FISHING_ACC_START_LV, spd: 0, move: 0 } },
    { id: "light",    ko: "가벼운 낚싯대", en: "Light Rod",    tag: "SPD",  ico: "🪁", start: { acc: 0, spd: 10, move: 0 } },
    { id: "coupang",  ko: "쿠팡 낚싯대",   en: "Coupang Rod",  tag: "IRL",  ico: "🛒", coupang: true },
  ];
  // ===== 상수 끝 =====

  // ===== 순수 계산 헬퍼 (DOM 미의존 · 단위 테스트 대상) =====
  function fishingStatsOf(accLv, spdLv, moveLv, blessLv) {
    const a = Math.max(0, Math.min(FISHING_ACC_MAX_LV, Math.floor(Number(accLv) || 0)));
    const s = Math.max(0, Math.min(FISHING_SPD_MAX_LV, Math.floor(Number(spdLv) || 0)));
    const m = Math.max(0, Math.min(FISHING_MOVE_MAX_LV, Math.floor(Number(moveLv) || 0)));
    // v582: 🎣 낚시꾼의 가호 — blessLv 미지정 시 실제 보유 레벨(fishingBlessLv) 반영 · 0~10 클램프
    const bRaw = (blessLv === undefined || blessLv === null) ? fishingBlessLv() : Math.floor(Number(blessLv) || 0);
    const b = Math.max(0, Math.min(10, bRaw));
    return {
      castRate: FISHING_BASE_CAST_RATE * (1 + s * FISHING_SPD_PER_LV),
      successRate: FISHING_BASE_SUCCESS + a * FISHING_ACC_PER_LV + b * FISHING_BLESS_ACC_PER_LV,
      boatSpeed: FISHING_BOAT_BASE_SPEED * (1 + m * FISHING_MOVE_PER_LV),
      accLv: a, spdLv: s, moveLv: m, blessLv: b,
    };
  }
  function fishingBaitCooldownFor(rodId, tier) { // v556: 등급(tier 0~6)마다 기본 쿨타임 -1초 · 전동 낚싯대는 ×0.65 · tier 생략 시 현재 fishGame.baitTier
    const rawTier = (tier == null) ? ((typeof fishGame !== "undefined" && fishGame) ? fishGame.baitTier : 0) : tier;
    const t = Math.max(0, Math.min(FISHING_BAIT_TIER_DUR.length - 1, Math.floor(Number(rawTier) || 0)));
    const base = Math.max(1, FISHING_BAIT_BASE_CD - FISHING_BAIT_CD_STEP * t);
    return base * ((rodId === "motor") ? FISHING_MOTOR_ROD_CD_MUL : 1.0); // 일반 30~24초 · 전동 19.5~15.6초
  }
  function fishingBaitDurationFor(tier) {
    const t = Math.max(0, Math.min(FISHING_BAIT_TIER_DUR.length - 1, Math.floor(Number(tier) || 0)));
    return FISHING_BAIT_TIER_DUR[t];
  }
  function fishingFishSpeedForStage(stageIdx) {
    const i = Math.max(0, Math.min(FISHING_STAGE_COUNT - 1, Math.floor(Number(stageIdx) || 0)));
    return FISHING_BOAT_BASE_SPEED * FISHING_FISH_SPEED_BY_STAGE[i];
  }
  function fishingFishCapForStage(stageIdx) {
    const i = Math.max(0, Math.min(FISHING_STAGE_COUNT - 1, Math.floor(Number(stageIdx) || 0)));
    return FISHING_FISH_CAP_BY_STAGE[i];
  }
  function fishingSpawnRateForStage(stageIdx) {
    const i = Math.max(0, Math.min(FISHING_STAGE_COUNT - 1, Math.floor(Number(stageIdx) || 0)));
    return FISHING_SPAWN_RATE_BY_STAGE[i];
  }
  function fishingDespawnDist(viewW, viewH) {
    return Math.hypot(viewW || 360, viewH || 780) * FISHING_DESPAWN_DIST_MUL; // 화면 대각 × 1.35
  }
  function fishingStageTarget(stageIdx) {
    const i = Math.max(0, Math.min(FISHING_STAGE_COUNT - 1, Math.floor(Number(stageIdx) || 0)));
    return FISHING_STAGE_TARGETS[i];
  }
  // v548: 🎣 낚시꾼의 가호 — 낚시 모드에서 유일하게 적용되는 외부 가호 (다른 가호·장비·스킬트리·컬렉션은 그대로 미적용)
  //   랭크(공정 모드) 규칙이 활성화된 상태에서는 0 — 일반 blessFLv() 와 같은 가드
  function fishingBlessLv() {
    if (typeof isRankedRulesActive === "function" && isRankedRulesActive()) return 0;
    if (typeof blessFLvRaw === "function") return blessFLvRaw(); // meta.blessFLv 0~10 클램프
    try { return Math.max(0, Math.min(10, Math.floor(Number(meta.blessFLv) || 0))); } catch (e) { return 0; }
  }
  // 물고기(24종) 드랍 확률 = 1/1500 × (1 + 0.10 × Lv) — Lv.0 1/1500 · Lv.5 1/1000 · Lv.10 1/750 (2배)
  //   장식(DECO_PROB)을 포함한 다른 드랍 확률은 그대로 고정 · 늘어난 만큼은 꽝(junk)에서 자연 차감
  function fishingFishDropProb(blessLv) {
    const raw = (blessLv === undefined || blessLv === null) ? fishingBlessLv() : Math.floor(Number(blessLv) || 0);
    const lv = Math.max(0, Math.min(10, raw));
    return FISHING_DROP_FISH_PROB * (1 + lv * FISHING_BLESS_FISH_PER_LV);
  }
  function fishingDropTableSum(blessLv) {
    return FISHING_DROP_BOOK_PROB + FISHING_DROP_GBOOK_PROB + FISHING_DROP_GOLD100K_PROB + FISHING_DROP_DICE3_PROB +
      FISHING_DROP_GOLD1M_PROB + fishingFishDropProb(blessLv) + FISHING_DROP_DICE4_PROB + FISHING_DROP_DICE5_PROB + FISHING_DROP_DECO_PROB;
  }
  // 단일 상호배타 드랍 롤: 0 ≤ r < 1 → { kind } (kind: book · gbook · gold100k · dice3 · gold1m · fish · dice4 · dice5 · deco · junk)
  function fishingRollDropKind(r, blessLv) {
    let acc = 0;
    const hit = (p) => { acc += p; return r < acc; };
    if (hit(FISHING_DROP_BOOK_PROB)) return "book";
    if (hit(FISHING_DROP_GBOOK_PROB)) return "gbook";
    if (hit(FISHING_DROP_GOLD100K_PROB)) return "gold100k";
    if (hit(FISHING_DROP_DICE3_PROB)) return "dice3";
    if (hit(FISHING_DROP_GOLD1M_PROB)) return "gold1m";
    if (hit(fishingFishDropProb(blessLv))) return "fish";
    if (hit(FISHING_DROP_DICE4_PROB)) return "dice4";
    if (hit(FISHING_DROP_DICE5_PROB)) return "dice5";
    if (hit(FISHING_DROP_DECO_PROB)) return "deco";
    return "junk";
  }
  // ===== 순수 헬퍼 끝 =====

  // ===== 상태 =====
  const fishGame = {
    open: false,
    state: "closed",      // closed | rod | play | skill | pause | stage | result
    rodId: "motor",
    stageIdx: 0,
    stageTime: 0,
    elapsed: 0,
    stageCaught: 0,
    runCaught: 0,
    accLv: 0, spdLv: 0, moveLv: 0, baitTier: 0,
    baitCd: 0, baitLeft: 0,
    castCd: 0, castTimer: 0, castDir: 1,
    cardQueue: [],        // [{ golden: bool }] — 스킬 선택 대기 큐
    cardBatch: null,      // { golden, total, done } — "1 / 3" 진행 표시
    booksFound: 0, goldenFound: 0, bonusGold: 0, goldFound: 0, junkFound: 0,
    dropFish: [], dropDeco: [], dropDice: [],
    fish: [], boss: null, bossSpawned: false, bossCaught: false, bossDefeated: false,
    lines: [], rings: [], drops: [], texts: [],
    boat: { x: FISHING_WORLD_W / 2, y: FISHING_WORLD_H / 2, vx: 0, vy: 0 },
    joy: { active: false, id: null, sx: 0, sy: 0, cx: 0, cy: 0, dx: 0, dy: 0 },
    keys: {},
    camX: 0, camY: 0, viewW: 360, viewH: 780, dpr: 1,
    hudBottom: 112, radarInfo: null, goalInfo: null, liveInfo: null,
    lastNow: 0, raf: 0, hudTick: 0, spawnAcc: 0,
    flashT: 0, nextFlash: 4, oceanPattern: null,
    bannerTimer: 0, testFreeze: false, goalBannerHiddenForTest: false,
    speedBtnShown: false, speedBtnTop: -1, // v590: ⏩ 배속 버튼 표시 상태 · 마지막 top(px)
  };
  const FISHING_ASSET_V = 533;
  const fishAssets = {
    ocean: null, boat: null, anglerIdle: null, anglerCast: null, boss: null,
  };
  const fishImgCache = {};
  const fishSilCache = {};

  function fgNow() {
    return (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
  }
  function fgClamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function fgEl(id) { return document.getElementById(id); }
  function fgDist(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); }
  function fgRand(a, b) { return a + Math.random() * (b - a); }

  // ===== 진입 가드: 관리자 베타(FISHING_BETA_ADMIN_ONLY) + 꿀밍(paladin) + 낚시꾼 스킨(fishing) =====
  //   ★ v533 출시 방식: FISHING_BETA_ADMIN_ONLY = true → '관리자' 계정만 베타 입장 가능 (일반 유저는 '출시예정')
  //   ★ v538: 이 한 줄을 false 로 바꿔 전 유저 정식 오픈! (꿀밍 + 낚시꾼 스킨 조건은 그대로 유지 · '출시예정' 배지 숨김 · 버튼 이름 '🎣 낚시')
  const FISHING_BETA_ADMIN_ONLY = false;
  const FISHING_BETA_ADMIN_NICKS = ["관리자"];
  // v590: ⏩ 낚시 배속 — 공용 gameSpeed(ws-game.js · 1 / 1.5 / 2)를 그대로 사용하고 3× 이상은 2×로 클램프
  //   (v533~589: FISHING_GAME_SPEED = 1.0 고정 · #speedBtn 숨김 → 해제)
  function fishingGameSpeed() {
    let sp = 1;
    try { sp = (typeof gameSpeed === "number") ? gameSpeed : 1; } catch (e) { sp = 1; }
    if (!isFinite(sp) || sp < 1.5) return 1;
    if (sp >= 2) return 2;
    return 1.5;
  }
  // 낚시 진입 시 배속 보정 — 랭크 전용 순환 해제 · 저장된 3×는 2×로 클램프(저장값도 2×로 정리) · 1×/1.5×/2×만 사용
  function initFishingSpeed() {
    rankedSpeedOnly = false;
    let saved = NaN;
    try { const raw = localStorage.getItem("ws_speed_v1"); if (raw !== null) saved = Number(raw); } catch (e) {}
    const src = isFinite(saved) ? saved : gameSpeed;
    gameSpeed = normalizeGameSpeed(src, false); // 1 / 1.5 / 2 · 2× 초과(3× 등)는 2×
    if (isFinite(saved) && saved !== gameSpeed) { try { localStorage.setItem("ws_speed_v1", String(gameSpeed)); } catch (e) {} }
    try { syncSpeedBtn(); } catch (e) {}
    return gameSpeed;
  }
  const FISHING_BETA_SOON_TOAST = "🎣 낚시 모드는 곧 출시될 예정이에요! (관리자 베타 테스트 중)";
  const FISHING_UNLOCK_TOAST = "낚시 모드는 꿀밍 + 낚시꾼 스킨 착용 시 입장할 수 있어요!";
  function isFishingBetaAdmin() {
    try {
      const nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
      return !!nick && FISHING_BETA_ADMIN_NICKS.indexOf(nick) !== -1;
    } catch (e) { return false; }
  }
  function isFishingButtonLive() { // 모드 선택 버튼 LIVE(베타) 여부
    return FISHING_BETA_ADMIN_ONLY ? isFishingBetaAdmin() : true;
  }
  function refreshFishingAccessUI() {
    const btn = fgEl("fishingSoonBtn");
    if (!btn) return false;
    const nameEl = fgEl("fishingSoonName");
    const badgeEl = fgEl("fishingSoonBadge");
    const live = isFishingButtonLive();
    btn.classList.toggle("fish-live-btn", live);
    btn.classList.toggle("pvp-soon-btn", !live); // v547: LIVE면 출시예정 버튼 스타일 제거 → 집사 등 활성 모드 버튼과 글씨 스타일 통일
    btn.classList.toggle("fish-beta-btn", live && FISHING_BETA_ADMIN_ONLY);
    if (live) {
      if (badgeEl) { badgeEl.style.display = "none"; badgeEl.textContent = ""; }
      if (nameEl) nameEl.textContent = FISHING_BETA_ADMIN_ONLY ? T("낚시 (베타)", "Fishing (Beta)") : T("낚시", "Fishing");
      btn.setAttribute("aria-label", FISHING_BETA_ADMIN_ONLY ? T("낚시 (베타)", "Fishing (Beta)") : T("낚시", "Fishing"));
    } else {
      if (badgeEl) { badgeEl.style.display = ""; badgeEl.textContent = T("출시예정", "Soon"); }
      if (nameEl) nameEl.textContent = T("낚시", "Fishing");
      btn.setAttribute("aria-label", T("낚시 · 출시예정", "Fishing · Coming soon"));
    }
    return live;
  }
  function isFishingAllowed() {
    try {
      if (FISHING_BETA_ADMIN_ONLY && !isFishingBetaAdmin()) return false; // 관리자 베타 가드
      if (typeof selectedCharId === "undefined" || selectedCharId !== "paladin") return false;
      const sk = (typeof getActiveSkin === "function") ? getActiveSkin("paladin") : null;
      return !!(sk && sk.id === "fishing");
    } catch (e) { return false; }
  }
  function isFishingLiveActive() {
    return !!(fishGame.open && (fishGame.state === "play" || fishGame.state === "skill" || fishGame.state === "pause" || fishGame.state === "stage"));
  }
  function fishingLiveInfo() {
    const g = fishGame;
    return { stage: g.stageIdx + 1, caught: g.stageCaught, target: fishingStageTarget(g.stageIdx), state: g.state };
  }
  function pulseFishingLive() {
    try { if (typeof publishMinigameLive === "function") publishMinigameLive(); } catch (e) {}
  }

  // ===== 에셋 로드 =====
  function loadFishAsset(key, src) {
    if (fishAssets[key]) return fishAssets[key];
    try {
      const im = new Image();
      im.onload = () => { if (key === "ocean") fishGame.oceanPattern = null; };
      im.src = src;
      fishAssets[key] = im;
    } catch (e) { return null; }
    return fishAssets[key];
  }
  function loadFishingAssets() {
    loadFishAsset("ocean", `./assets/ws/fishing/ocean_tile.png?v=${FISHING_ASSET_V}`);
    loadFishAsset("boat", `./assets/ws/fishing/boat_empty.png?v=${FISHING_ASSET_V}`);
    loadFishAsset("anglerIdle", `./assets/ws/paladin_fishing_idle.png?v=${FISHING_ASSET_V}`);
    loadFishAsset("anglerCast", `./assets/ws/paladin_fishing_cast.png?v=${FISHING_ASSET_V}`);
    loadFishAsset("boss", `./assets/ws/boss_ancestor_fish.png?v=${FISHING_ASSET_V}`);
  }
  function ensureFishImg(id) {
    const key = String(id);
    if (fishImgCache[key]) return fishImgCache[key];
    try {
      const im = new Image();
      im.src = fishSpriteUrl(id); // f_01..f_24 (?v=530 · ws-core.js)
      fishImgCache[key] = im;
    } catch (e) { return null; }
    return fishImgCache[key];
  }
  // 물속 실루엣(옅은 블루) 캔버스 캐시 — 원본 알파 유지 + 색만 블루로
  function getFishSilhouette(key, img) {
    if (fishSilCache[key]) return fishSilCache[key];
    try {
      if (!img || !img.naturalWidth) return null;
      const c = document.createElement("canvas");
      c.width = img.naturalWidth; c.height = img.naturalHeight;
      const c2 = c.getContext("2d");
      c2.imageSmoothingEnabled = false;
      c2.drawImage(img, 0, 0);
      c2.globalCompositeOperation = "source-in";
      c2.fillStyle = "rgb(86,176,255)";
      c2.fillRect(0, 0, c.width, c.height);
      fishSilCache[key] = c;
      return c;
    } catch (e) { return null; }
  }

  // ===== HUD · 배너 · 피드 =====
  function showFishBanner(text, cls, ms) {
    const el = fgEl("fishBanner");
    if (!el) return;
    el.textContent = text;
    el.className = "fish-banner show" + (cls ? " " + cls : "");
    if (fishGame.bannerTimer) { clearTimeout(fishGame.bannerTimer); fishGame.bannerTimer = 0; }
    fishGame.bannerTimer = setTimeout(() => {
      fishGame.bannerTimer = 0;
      const e2 = fgEl("fishBanner");
      if (e2) e2.className = "fish-banner" + (cls ? " " + cls : "");
    }, Math.max(500, Math.floor(ms || 1500)));
  }
  function hideFishBanner() {
    if (fishGame.bannerTimer) { clearTimeout(fishGame.bannerTimer); fishGame.bannerTimer = 0; }
    const el = fgEl("fishBanner");
    if (el) el.className = "fish-banner";
  }
  function pushFishFeed(text, cls, ms) {
    const box = fgEl("fishFeed");
    if (!box) return;
    try {
      const line = document.createElement("div");
      line.className = "fish-feed-line" + (cls ? " " + cls : "");
      line.textContent = text;
      box.appendChild(line);
      while (box.children.length > 4) box.removeChild(box.firstChild);
      setTimeout(() => { line.classList.add("out"); }, Math.max(600, (ms || 3200) - 450));
      setTimeout(() => { try { if (line.parentNode) line.parentNode.removeChild(line); } catch (e) {} }, Math.max(700, ms || 3200));
    } catch (e) {}
  }
  function clearFishFeed() {
    const box = fgEl("fishFeed");
    if (box) { try { box.innerHTML = ""; } catch (e) {} }
  }

  function fishBaitTierName(tier) {
    const t = Math.max(0, Math.min(FISHING_BAIT_TIER_DUR.length - 1, Math.floor(Number(tier == null ? fishGame.baitTier : tier) || 0)));
    return typeof LANG !== "undefined" && LANG === "en" ? FISHING_BAIT_TIER_EN[t] : FISHING_BAIT_TIER_KO[t];
  }
  function fishRodDef(id) {
    const rid = id || fishGame.rodId;
    return FISHING_RODS.find(r => r.id === rid) || FISHING_RODS[0];
  }
  function fishRodName() {
    const r = fishRodDef();
    return (typeof T === "function") ? T(r.ko, r.en) : r.ko;
  }
  // 현재 진행 수치 (HUD · 시전 판정 공용)
  function castRate() {
    return FISHING_BASE_CAST_RATE * (1 + fishGame.spdLv * FISHING_SPD_PER_LV);
  }
  function successRate() {
    return FISHING_BASE_SUCCESS + fishGame.accLv * FISHING_ACC_PER_LV + fishingBlessLv() * FISHING_BLESS_ACC_PER_LV; // v582: 낚시꾼의 가호 +0.5%p/Lv
  }
  function boatSpeed() {
    return FISHING_BOAT_BASE_SPEED * (1 + fishGame.moveLv * FISHING_MOVE_PER_LV);
  }
  function baitCooldown() { return fishingBaitCooldownFor(fishGame.rodId, fishGame.baitTier); } // v556: 현재 떡밥 등급 반영
  function baitDuration() { return fishingBaitDurationFor(fishGame.baitTier); }

  function updateHud() {
    const g = fishGame;
    const target = fishingStageTarget(g.stageIdx);
    const wdef = FISHING_WEATHER_DEF[FISHING_STAGE_WEATHER[g.stageIdx]] || FISHING_WEATHER_DEF.clear;
    const setT = (id, txt) => { const el = fgEl(id); if (el) el.textContent = txt; };
    setT("fishStageBadge", `S${g.stageIdx + 1} / ${FISHING_STAGE_COUNT}`);
    setT("fishWeatherBadge", `${wdef.icon} ${T(wdef.ko, wdef.en)}`);
    const rem = Math.max(0, Math.ceil(FISHING_STAGE_SEC - g.stageTime));
    setT("fishTimer", `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, "0")}`);
    // 스테이지 목표 라벨 — "뭐라도 낚아보자 X / Y" (EN: "Catch anything! X / Y")
    setT("fishProgressLabel", T("뭐라도 낚아보자", "Catch anything!"));
    const done = g.stageCaught >= target;
    setT("fishSuccess", `${g.stageCaught} / ${target}${done ? " ✓" : ""}`);
    const fill = fgEl("fishProgressFill");
    if (fill) {
      fill.style.width = Math.max(0, Math.min(100, (g.stageCaught / target) * 100)).toFixed(1) + "%";
      fill.classList.toggle("done", done);
    }
    // 시조의 물고기 타격 횟수 게이지 (HP 바)
    const bbar = fgEl("fishBossBar");
    if (bbar) {
      if (g.boss) {
        bbar.style.display = "flex";
        const hp = Math.max(0, Math.floor(g.boss.hp));
        const mx = Math.max(1, Math.floor(g.boss.maxHp || FISHING_BOSS_MAX_HP));
        setT("fishBossName", T("👑 시조의 물고기", "👑 Ancestor Fish"));
        setT("fishBossHpTxt", `${hp} / ${mx}`);
        const bf = fgEl("fishBossFill");
        if (bf) bf.style.width = Math.max(0, Math.min(100, (hp / mx) * 100)).toFixed(1) + "%";
      } else {
        bbar.style.display = "none";
      }
    }
    const chips = fgEl("fishChips");
    if (chips) {
      const parts = [];
      const rod = fishRodDef();
      parts.push(`<span class="fish-chip rod">${rod.ico} ${escFish(rodNameSafe(rod))}</span>`);
      // 떡밥 뿌리기 — 쿨타임/지속 표시
      let baitTxt;
      let baitCls = "fish-chip bait";
      if (g.baitLeft > 0) { baitTxt = T(`🍤 떡밥 [${fishBaitTierName()}] ${Math.ceil(g.baitLeft)}초`, `🍤 Chum [${fishBaitTierName()}] ${Math.ceil(g.baitLeft)}s`); baitCls += " ready"; }
      else if (g.baitCd <= 0.05) { baitTxt = T(`🍤 떡밥 [${fishBaitTierName()}] 준비!`, `🍤 Chum [${fishBaitTierName()}] Ready!`); baitCls += " ready"; }
      else { baitTxt = T(`🍤 떡밥 [${fishBaitTierName()}] ${g.baitCd.toFixed(1)}초`, `🍤 Chum [${fishBaitTierName()}] ${g.baitCd.toFixed(1)}s`); }
      parts.push(`<span class="${baitCls}">${escFish(baitTxt)}</span>`);
      parts.push(`<span class="fish-chip acc">🎯 ${T("섬세", "Delicate")} Lv.${g.accLv}${g.accLv >= FISHING_ACC_MAX_LV ? " MAX" : ""}</span>`);
      parts.push(`<span class="fish-chip spd">💨 ${T("재빠른", "Quick")} Lv.${g.spdLv}${g.spdLv >= FISHING_SPD_MAX_LV ? " MAX" : ""}</span>`);
      parts.push(`<span class="fish-chip move">🚤 ${T("엔진", "Engine")} Lv.${g.moveLv}${g.moveLv >= FISHING_MOVE_MAX_LV ? " MAX" : ""}</span>`);
      chips.innerHTML = parts.join("");
    }
    // v535: 우측 하단 큰 떡밥 버튼 상태 (등급 색 · 쿨타임 부채꼴 · 남은 초 · 준비/자동 배지)
    try { updateBaitButton(); } catch (e) {}
    try { measureFishingHud(); } catch (e) {}
  }
  // === v535: 우측 하단 큰 떡밥 버튼 갱신 ===
  function updateBaitButton() {
    const g = fishGame;
    const btn = fgEl("fishBaitBtn");
    if (!btn) return null;
    const cd = Math.max(0, g.baitCd);
    const total = Math.max(0.01, baitCooldown());
    const frac = Math.max(0, Math.min(1, cd / total));
    const ready = cd <= 0.05;
    const active = g.baitLeft > 0;
    const tierName = fishBaitTierName();
    const col = FISHING_BAIT_TIER_COLORS[g.baitTier] || FISHING_BAIT_TIER_COLORS[0];
    btn.style.setProperty("--tier", col);
    const pie = fgEl("fishBaitPie");
    if (pie) pie.style.background = ready ? "none" : `conic-gradient(rgba(2,10,22,0.74) ${(frac * 100).toFixed(1)}%, rgba(0,0,0,0) 0)`;
    btn.classList.toggle("ready", ready);
    btn.classList.toggle("active", active);
    btn.classList.toggle("cooling", !ready);
    const setT2 = (id, txt) => { const el = fgEl(id); if (el) el.textContent = txt; };
    setT2("fishBaitTier", `🍤 ${tierName}`);
    setT2("fishBaitName", active ? T(`유인 중 ${Math.ceil(g.baitLeft)}초`, `Luring ${Math.ceil(g.baitLeft)}s`) : T("떡밥 뿌리기", "Chum Scatter"));
    setT2("fishBaitCd", ready ? T("준비!", "GO!") : cd.toFixed(1));
    btn.dataset.cd = cd.toFixed(2);
    btn.dataset.ready = ready ? "1" : "0";
    btn.dataset.active = active ? "1" : "0";
    btn.dataset.tier = String(g.baitTier);
    // v602: ⏳ 떡밥 뿌리기 버튼에도 왼쪽→오른쪽 쿨타임 게이지 (0%→100% · 기존 부채꼴·남은 초는 그대로)
    if (typeof setFabCdBar === "function") setFabCdBar(btn, ready ? 0 : cd, total);
    return { ready, active, cd, frac };
  }
  // === v535: 상단 HUD 높이 측정 (레이더·머리 위 타이머 클램프 기준 · 캔버스 좌표) ===
  function measureFishingHud() {
    const g = fishGame;
    const cv = fgEl("fishingCanvas"), hud = fgEl("fishHud");
    if (!cv || !hud || !cv.getBoundingClientRect || !hud.getBoundingClientRect) return g.hudBottom;
    try {
      const cr = cv.getBoundingClientRect(), hr = hud.getBoundingClientRect();
      if (cr.height > 0 && hr.height > 0) g.hudBottom = Math.max(112, Math.round(hr.bottom - cr.top));
    } catch (e) {}
    return g.hudBottom;
  }
  function escFish(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]));
  }
  function rodNameSafe(r) {
    return (typeof T === "function") ? T(r.ko, r.en) : r.ko;
  }

  function updateFishingLang() {
    const setT = (id, txt) => { const el = fgEl(id); if (el) el.textContent = txt; };
    const setAria = (id, txt) => { const el = fgEl(id); if (el && el.setAttribute) el.setAttribute("aria-label", txt); };
    setT("fishRodTitle", T("🎣 낚싯대를 선택해 주세요", "🎣 Choose your fishing rod"));
    setT("fishRodSub", T("낚싯대마다 시작 능력이 달라요 · 외부 스펙(장비·컬렉션)은 적용되지 않아요 (낚시꾼의 가호만 적용)", "Each rod starts with a different bonus · No gear or collection effects apply (Blessing of the Fisher applies)")); // v548: 낚시꾼의 가호 예외
    setT("fishRodMotorName", T("전동 낚싯대", "Electric Rod"));
    setT("fishRodMotorDesc", T("떡밥 뿌리기 쿨타임 -35% (30초 → 19.5초)", "Chum Scatter cooldown -35% (30s → 19.5s)"));
    setT("fishRodDelicateName", T("섬세한 낚싯대", "Delicate Rod"));
    setT("fishRodDelicateDesc", T("섬세한 낚시 Lv.10 (+10%)으로 시작 · 최대 Lv.15 (+15%)", "Starts with Delicate Fishing Lv.10 (+10%) · Max Lv.15 (+15%)")); // v551: 최대 15
    setT("fishRodLightName", T("가벼운 낚싯대", "Light Rod"));
    setT("fishRodLightDesc", T("재빠른 낚시 Lv.10 (+50%)으로 시작", "Starts with Quick Fishing Lv.10 (+50%)"));
    setT("fishRodCoupangName", T("쿠팡 낚싯대", "Coupang Rod"));
    setT("fishRodCoupangDesc", T("\"날도 좋은데 낚싯대 사서 실제 낚시 가기\"", "\"Nice day — go buy a real rod and go fishing\""));
    setT("fishRodCoupangAd", T("[광고]", "[Ad]"));
    setT("fishRodCoupangNote", T("[광고] 쿠팡 파트너스 활동의 일환으로 일정액의 수수료를 제공받습니다.", "[Ad] As a Coupang Partners affiliate, we may earn a commission."));
    setT("fishBaitAuto", T("자동", "Auto"));
    setT("fishBaitName", T("떡밥 뿌리기", "Chum Scatter"));
    setAria("fishBaitBtn", T("떡밥 뿌리기 (자동 · 탭 즉시 발동)", "Chum Scatter (auto · tap to fire)"));
    setT("fishPauseTitle", T("일시정지", "Paused"));
    setT("fishResumeBtn", T("계속하기", "Resume"));
    setT("fishQuitBtn", T("나가기", "Leave"));
    setT("fishNextStageBtn", T("다음 스테이지 ▶", "Next Stage ▶"));
    setT("fishRetryBtn", T("다시 낚시", "Fish Again"));
    setT("fishToLobbyBtn", T("타이틀로", "To Lobby"));
    setAria("fishPauseBtn", T("일시정지", "Pause"));
    setAria("fishRodCloseBtn", T("닫기", "Close"));
    if (fishGame.open) { try { updateHud(); } catch (e) {} }
    try { refreshFishingAccessUI(); } catch (e) {}
  }

  // ===== 화면 전환 =====
  function closeRodSelect() {
    fgEl("fishingRodScreen")?.classList.remove("open");
  }
  function openRodSelect() {
    updateFishingLang();
    fgEl("fishingRodScreen")?.classList.add("open");
    return true;
  }
  function openFishingEntry() {
    if (FISHING_BETA_ADMIN_ONLY && !isFishingBetaAdmin()) {
      try { showToast(T(FISHING_BETA_SOON_TOAST, "🎣 Fishing mode is coming soon! (Admin beta test)")); } catch (e) {}
      return false;
    }
    if (!isFishingAllowed()) {
      try { showToast(T(FISHING_UNLOCK_TOAST, "Fishing mode requires Kkulming + the Angler skin!")); } catch (e) {}
      // 스킨 선택으로 자연스럽게 유도 (꿀밍 스킨 모달)
      try { if (typeof openSkinModal === "function") openSkinModal("paladin"); } catch (e) {}
      return false;
    }
    openRodSelect();
    return true;
  }
  function resizeFishingCanvas() {
    const cv = fgEl("fishingCanvas");
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    fishGame.dpr = dpr;
    fishGame.viewW = Math.max(300, Math.round(r.width || 360));
    fishGame.viewH = Math.max(400, Math.round(r.height || 780));
    cv.width = Math.round(fishGame.viewW * dpr);
    cv.height = Math.round(fishGame.viewH * dpr);
    try { measureFishingHud(); } catch (e) {}
  }
  function openFishingScreen() {
    const scr = fgEl("fishingScreen");
    if (scr) scr.classList.add("open");
    fishGame.open = true;
    // v590: ⏩ 낚시 모드도 배속 선택(1× · 1.5× · 2×) — 랭크 순환 해제 · 저장된 3×는 2×로 보정 · 버튼은 플레이 중에만 표시
    try { initFishingSpeed(); } catch (e) {}
    fishGame.speedBtnShown = false; fishGame.speedBtnTop = -1;
    resizeFishingCanvas();
    loadFishingAssets();
    fishGame.lastNow = fgNow();
    if (!fishGame.raf) fishGame.raf = requestAnimationFrame(fishingLoop);
    try { ensureAudio(); } catch (e) {}
    pulseFishingLive();
  }
  function closeFishingRun() {
    const g = fishGame;
    g.state = "closed";
    g.open = false;
    // v590: ⏩ 배속 버튼 원상 복구(타이틀·게임 모드로 넘김 — 게임 모드 draw()가 다시 위치·표시를 잡음)
    g.speedBtnShown = false; g.speedBtnTop = -1;
    try {
      const sb = document.getElementById("speedBtn");
      if (sb && sb.style) { sb.style.display = "none"; sb.style.zIndex = "22"; sb.style.left = ""; sb.style.top = ""; sb.style.right = ""; sb.style.width = ""; }
    } catch (e) {}
    resetFishingBgm(); // v553: 🎵 낚시 BGM 정지 + 0초 리셋
    if (g.raf) { try { cancelAnimationFrame(g.raf); } catch (e) {} g.raf = 0; }
    ["fishSkillScreen", "fishPauseModal", "fishStageModal", "fishResultModal"].forEach(id => fgEl(id)?.classList.remove("open"));
    fgEl("fishingScreen")?.classList.remove("open");
    g.joy.active = false; g.joy.dx = 0; g.joy.dy = 0;
    g.keys = {};
    hideFishBanner();
    clearFishFeed();
    try { if (typeof clearLivePresence === "function") clearLivePresence(); } catch (e) {}
  }
  function returnToLobbyAfterFishing() {
    closeRodSelect();
    closeFishingRun();
    const ts = fgEl("titleScreen");
    if (ts) ts.classList.add("open");
    try { if (typeof lobbyHeartbeat === "function") lobbyHeartbeat(); } catch (e) {}
    try { if (typeof clearLivePresence === "function") clearLivePresence(); } catch (e) {}
    return true;
  }
  // 쿠팡 낚싯대 — 새 창 오픈 + /metrics/clicks 집계 + 로비로 나가기
  function fishCoupangRod() {
    try { trackBtnClick("coupang_fishing"); touchCoupangBase(); } catch (e) {}
    let url = (typeof COUPANG_FISHING_URL !== "undefined" && COUPANG_FISHING_URL) ? COUPANG_FISHING_URL : ((typeof COUPANG_URL !== "undefined") ? COUPANG_URL : "");
    try { if (url) window.open(url, "_blank", "noopener,noreferrer"); } catch (e) {}
    closeRodSelect();
    try { showToast(T("🛒 쿠팡에서 낚싯대를 둘러보세요!", "🛒 Check out fishing rods on Coupang!")); } catch (e) {}
    returnToLobbyAfterFishing();
    return true;
  }
  function touchCoupangBase() {
    try { if (typeof trackBtnClick === "function") trackBtnClick("coupang"); } catch (e) {}
  }

  // ===== 시작 =====
  function resetEffects() {
    const g = fishGame;
    g.lines = []; g.rings = []; g.drops = []; g.texts = [];
  }
  function spawnFishAt(initial) {
    const g = fishGame, b = g.boat;
    const M = FISHING_WORLD_MARGIN;
    // 현재 화면(뷰포트) 주변 랜덤 위치 — 화면 안에 물고기가 보이도록
    const halfW = g.viewW / 2 + 56;
    const halfH = g.viewH / 2 + 70;
    let x = 0, y = 0, tries = 0;
    do {
      if (Math.random() < 0.8) {
        x = fgClamp(b.x + fgRand(-halfW, halfW), M, FISHING_WORLD_W - M);
        y = fgClamp(b.y + fgRand(-halfH, halfH), M, FISHING_WORLD_H - M);
      } else {
        // 조금 더 넓은 범위(사거리 안쪽) 랜덤
        const ang = Math.random() * Math.PI * 2;
        const d = 180 + Math.random() * 520;
        x = fgClamp(b.x + Math.cos(ang) * d, M, FISHING_WORLD_W - M);
        y = fgClamp(b.y + Math.sin(ang) * d, M, FISHING_WORLD_H - M);
      }
      tries++;
    } while (fgDist(x, y, b.x, b.y) < 120 && tries < 15);
    const id = rollWeightedFishId(); // v578: 물고기 21~24번 희귀 4종 10:1 가중치 (일반 1~20 가중치 10 · 희귀 21~24 가중치 1 — 해수면 등장 어종도 동일 분포)
    const def = (typeof FISH_BY_ID !== "undefined" && FISH_BY_ID[id]) ? FISH_BY_ID[id] : null;
    const bigMul = (def && def.big) ? FISHING_BIG_FISH_MUL : 1;
    const w = FISHING_FISH_BASE_W * FISHING_FISH_DRAW_SCALE * bigMul * fgRand(0.9, 1.12);
    const f = {
      id, x, y, vx: 0, vy: 0, width: w, facing: Math.random() < 0.5 ? -1 : 1,
      phase: Math.random() * 6.28, wanderAng: Math.random() * 6.28, wanderT: fgRand(0.6, 2.6),
      spawnT: 0.4, dripT: fgRand(0.2, 0.9), _asp: 0.66,
    };
    g.fish.push(f);
    g.rings.push({ x, y: y + w * 0.05, r: 5, maxR: w * 0.78, life: 0.5, maxLife: 0.5, w: 2, color: "255,255,255" });
    return f;
  }
  function spawnFishingBoss() { // v539 긴급 핫픽스: 전역 spawnBoss (ws-lobby.js: 일반·하드·랭크·집사 보스 스폰) 덮어쓰기 방지 — 낚시 전용 이름으로 분리
    const g = fishGame, b = g.boat;
    const ang = Math.random() * Math.PI * 2;
    let x = 0, y = 0, tries = 0;
    do {
      const d = 430 + Math.random() * 280;
      x = fgClamp(b.x + Math.cos(ang) * d, 170, FISHING_WORLD_W - 170);
      y = fgClamp(b.y + Math.sin(ang) * d, 170, FISHING_WORLD_H - 170);
      tries++;
    } while (fgDist(x, y, b.x, b.y) < 280 && tries < 20);
    g.bossSpawned = true;
    g.boss = {
      isBoss: true, id: 0, x, y, vx: 0, vy: 0, width: FISHING_BOSS_WIDTH, facing: Math.random() < 0.5 ? -1 : 1,
      phase: Math.random() * 6.28, spawnT: 0.6, dripT: 0.3,
      hp: FISHING_BOSS_MAX_HP, maxHp: FISHING_BOSS_MAX_HP,
      orbitAng: Math.atan2(y - b.y, x - b.x), orbitSpd: 0.55, kbX: 0, kbY: 0, hitShake: 0,
    };
    g.rings.push({ x, y, r: 24, maxR: 300, life: 1.0, maxLife: 1.0, w: 4, color: "255,240,150" });
    showFishBanner(T("👑 시조의 물고기 등장!", "👑 The Ancestor Fish appears!"), "boss", 3200);
    try { if (typeof sfx !== "undefined" && sfx.boss) sfx.boss(); } catch (e) {}
    return g.boss;
  }
  function enterStage(idx, initial) {
    const g = fishGame;
    g.stageIdx = Math.max(0, Math.min(FISHING_STAGE_COUNT - 1, idx));
    g.stageTime = 0;
    g.stageCaught = 0;
    g.castCd = 0.4;
    g.castTimer = 0;
    if (initial) {
      g.baitCd = baitCooldown(); // v535: 낚싯대별 쿨타임 적용 (전동 19.5초 · 나머지 30초 — 30초 고정 버그 수정)
      g.boat.x = FISHING_WORLD_W / 2; g.boat.y = FISHING_WORLD_H / 2; g.boat.vx = 0; g.boat.vy = 0;
    }
    g.baitLeft = 0;
    g.fish = [];
    g.spawnAcc = 0;
    resetEffects();
    g.boss = null; g.bossSpawned = false; g.bossCaught = false; g.bossDefeated = false;
    const cap = fishingFishCapForStage(g.stageIdx);
    for (let i = 0; i < cap; i++) spawnFishAt(true);
    if (g.stageIdx === FISHING_STAGE_COUNT - 1) spawnFishingBoss(); // S7(360~420초) 시조의 물고기 등장
    g.flashT = 0; g.nextFlash = 4;
    updateCamera();
    updateHud();
  }
  function startFishingRun(rodId) {
    const g = fishGame;
    const rod = (rodId === "delicate" || rodId === "light") ? rodId : "motor";
    const start = (FISHING_RODS.find(r => r.id === rod) || FISHING_RODS[0]).start || { acc: 0, spd: 0, move: 0 };
    g.rodId = rod;
    g.accLv = start.acc || 0; g.spdLv = start.spd || 0; g.moveLv = start.move || 0;
    g.baitTier = 0;
    g.elapsed = 0; g.runCaught = 0;
    g.cardQueue = []; g.cardBatch = null;
    g.booksFound = 0; g.goldenFound = 0; g.bonusGold = 0; g.goldFound = 0; g.junkFound = 0;
    g.dropFish = []; g.dropDeco = []; g.dropDice = [];
    g.joy.active = false; g.joy.dx = 0; g.joy.dy = 0; g.joy.id = null;
    g.keys = {};
    closeRodSelect();
    ["fishSkillScreen", "fishPauseModal", "fishStageModal", "fishResultModal"].forEach(id => fgEl(id)?.classList.remove("open"));
    clearFishFeed();
    openFishingScreen();
    enterStage(0, true);
    g.state = "play";
    try { syncFishingSpeedBtn(); } catch (e) {} // v590: ⏩ 배속 버튼 즉시 표시(첫 프레임 대기 없이)
    resetFishingBgm(); // v553: 🎵 매 판 0초부터 새로 시작
    try { syncFishingBgm(); } catch (e) {} // v553: 낚싯대 클릭 제스처 안에서 바로 재생 (iOS Safari 언락)
    g.lastNow = fgNow();
    showFishBanner(T("🎣 낚시 시작! S1", "🎣 Fishing Start! S1"), "", 1300);
    updateHud();
    pulseFishingLive();
    return true;
  }

  // ===== 업데이트 =====
  function updateCamera() {
    const g = fishGame;
    g.camX = fgClamp(g.boat.x - g.viewW / 2, 0, Math.max(0, FISHING_WORLD_W - g.viewW));
    g.camY = fgClamp(g.boat.y - g.viewH / 2, 0, Math.max(0, FISHING_WORLD_H - g.viewH));
  }
  function updateBoat(dt) {
    const g = fishGame, b = g.boat;
    let ix = 0, iy = 0;
    if (g.joy.active) { ix += g.joy.dx; iy += g.joy.dy; }
    const k = g.keys || {};
    if (k["a"] || k["arrowleft"]) ix -= 1;
    if (k["d"] || k["arrowright"]) ix += 1;
    if (k["w"] || k["arrowup"]) iy -= 1;
    if (k["s"] || k["arrowdown"]) iy += 1;
    const l = Math.hypot(ix, iy);
    if (l > 1) { ix /= l; iy /= l; }
    const spd = boatSpeed();
    const sm = Math.min(1, dt * 9);
    b.vx += (ix * spd - b.vx) * sm;
    b.vy += (iy * spd - b.vy) * sm;
    b.x = fgClamp(b.x + b.vx * dt, 46, FISHING_WORLD_W - 46);
    b.y = fgClamp(b.y + b.vy * dt, 46, FISHING_WORLD_H - 46);
  }
  function fishSurfaceY(f) {
    const asp = f._asp || 0.66;
    return f.y + (f.width * asp) * 0.08; // 스프라이트 중심(y) 기준 수면선 오프셋 (윗 58% / 아래 42%)
  }
  // 도망/유인/배회 공통 스티어링
  function steerFish(f, dt, speed, canBait) {
    const g = fishGame, b = g.boat;
    const W = FISHING_WORLD_W, H = FISHING_WORLD_H, M = FISHING_WORLD_MARGIN;
    const dxb = f.x - b.x, dyb = f.y - b.y;
    const d = Math.hypot(dxb, dyb) || 1;
    let vx = 0, vy = 0;
    if (canBait && g.baitLeft > 0) {
      // 떡밥 뿌리기 — 맵 전체 물고기를 보트 쪽으로 유인
      const bs = speed * 1.35;
      if (d > 58) { vx = (-dxb / d) * bs; vy = (-dyb / d) * bs; }
      else { vx = (-dxb / d) * bs * 0.15; vy = (-dyb / d) * bs * 0.15; }
    } else if (d < FISHING_FLEE_RADIUS) {
      // 역발상 뱀서 — 보트로부터 반대 방향으로 도망 + 벽 회피(모서리로 몰림)
      let ax = dxb / d, ay = dyb / d;
      if (f.x < M + 30) ax += (M + 30 - f.x) / 55;
      if (f.x > W - M - 30) ax -= (f.x - (W - M - 30)) / 55;
      if (f.y < M + 30) ay += (M + 30 - f.y) / 55;
      if (f.y > H - M - 30) ay -= (f.y - (H - M - 30)) / 55;
      const al = Math.hypot(ax, ay) || 1;
      vx = (ax / al) * speed; vy = (ay / al) * speed;
    } else {
      // 멀리 있을 땐 느리게 배회
      f.wanderT -= dt;
      if (f.wanderT <= 0) { f.wanderAng = Math.random() * Math.PI * 2; f.wanderT = fgRand(1.2, 3.8); }
      const ws = speed * 0.4;
      vx = Math.cos(f.wanderAng) * ws; vy = Math.sin(f.wanderAng) * ws;
    }
    f.x += vx * dt; f.y += vy * dt;
    if (f.x < M) { f.x = M; f.wanderAng = Math.PI - f.wanderAng; }
    if (f.x > W - M) { f.x = W - M; f.wanderAng = Math.PI - f.wanderAng; }
    if (f.y < M) { f.y = M; f.wanderAng = -f.wanderAng; }
    if (f.y > H - M) { f.y = H - M; f.wanderAng = -f.wanderAng; }
    if (Math.abs(vx) > 4) f.facing = vx < 0 ? -1 : 1;
    f.vx = vx; f.vy = vy;
    if (f.spawnT > 0) f.spawnT -= dt;
    f.dripT -= dt;
    if (f.dripT <= 0) {
      f.dripT = fgRand(0.4, 1.0);
      emitDroplets(f.x, fishSurfaceY(f), 1 + (Math.random() < 0.4 ? 1 : 0), f.width * 0.55);
    }
  }
  function updateFish(dt) {
    const g = fishGame;
    const speed = fishingFishSpeedForStage(g.stageIdx);
    // 멀리 도망간 물고기는 자연 소멸(despawn) 후 랜덤 재스폰
    const despawn = fishingDespawnDist(g.viewW, g.viewH);
    for (let i = g.fish.length - 1; i >= 0; i--) {
      const f = g.fish[i];
      if (fgDist(f.x, f.y, g.boat.x, g.boat.y) > despawn) {
        g.fish.splice(i, 1);
        continue;
      }
      steerFish(f, dt, speed, true);
      if (f.hitShake > 0) f.hitShake = Math.max(0, f.hitShake - dt);
    }
  }
  // 시조의 물고기 — 도망/소멸 없이 보트 주변 타원 궤도(140~190px)를 서성이며 따라다님
  function updateBoss(dt) {
    const g = fishGame, bs = g.boss;
    if (!bs) return;
    const b = g.boat;
    const t = g.elapsed;
    bs.orbitAng += dt * (bs.orbitSpd || 0.55);
    const rad = 165 + Math.sin(t * 0.9 + bs.phase) * 24;        // 141 ~ 189px
    const wob = Math.sin(t * 1.6 + bs.phase) * 14;              // 완만한 사인파 흔들림
    const tx = fgClamp(b.x + Math.cos(bs.orbitAng) * rad * 1.12 + Math.sin(t * 0.7 + bs.phase) * 10, 120, FISHING_WORLD_W - 120);
    const ty = fgClamp(b.y + Math.sin(bs.orbitAng) * rad * 0.86 + wob, 120, FISHING_WORLD_H - 120);
    const k = Math.min(1, dt * 2.4);
    bs.x += (tx - bs.x) * k + (bs.kbX || 0) * dt;
    bs.y += (ty - bs.y) * k + (bs.kbY || 0) * dt;
    // 타격 넉백 감쇠
    bs.kbX = (bs.kbX || 0) * Math.pow(0.015, dt);
    bs.kbY = (bs.kbY || 0) * Math.pow(0.015, dt);
    if (Math.abs(tx - bs.x) > 1.5) bs.facing = tx >= bs.x ? 1 : -1;
    bs.vx = (tx - bs.x) * 2; bs.vy = (ty - bs.y) * 2;
    if (bs.spawnT > 0) bs.spawnT -= dt;
    if (bs.hitShake > 0) bs.hitShake = Math.max(0, bs.hitShake - dt);
    bs.dripT -= dt;
    if (bs.dripT <= 0) { bs.dripT = fgRand(0.5, 1.0); emitDroplets(bs.x, fishSurfaceY(bs), 2, bs.width * 0.5); }
  }
  function updateSpawn(dt) {
    const g = fishGame;
    const cap = fishingFishCapForStage(g.stageIdx);
    const rate = fishingSpawnRateForStage(g.stageIdx);
    if (g.fish.length >= cap) { g.spawnAcc = Math.min(g.spawnAcc, 1); return; }
    g.spawnAcc += dt * rate;
    let guard = 0;
    while (g.spawnAcc >= 1 && g.fish.length < cap && guard < 8) {
      g.spawnAcc -= 1; guard++;
      spawnFishAt(false);
    }
  }
  function updateBait(dt) {
    const g = fishGame;
    if (g.baitLeft > 0) g.baitLeft = Math.max(0, g.baitLeft - dt);
    g.baitCd -= dt;
    if (g.baitCd <= 0 && g.state === "play") {
      scatterBaitNow();
      return true;
    }
    return false;
  }
  // 떡밥 뿌리기 발동 (자동 = updateBait · 수동 = 버튼 탭 공용)
  function scatterBaitNow() {
    const g = fishGame;
    if (g.state !== "play") return false;
    g.baitLeft = baitDuration();
    g.baitCd = baitCooldown();
    g.rings.push({ x: g.boat.x, y: g.boat.y + 8, r: 12, maxR: 560, life: 1.0, maxLife: 1.0, w: 4, color: "255,232,140" });
    showFishBanner(T(`🍤 떡밥 뿌리기! [${fishBaitTierName()}] (${baitDuration()}초)`, `🍤 Chum Scatter! [${fishBaitTierName()}] (${baitDuration()}s)`), "", 1500);
    try { if (typeof sfx !== "undefined" && sfx.lvup) sfx.lvup(); } catch (e) {}
    updateHud();
    return true;
  }
  // v535: 우측 하단 큰 떡밥 버튼 직접 탭 — 대기 중(준비) 또는 쿨 완료 직전(0.5초 이내)이면 즉시 발동
  function tryManualBait() {
    const g = fishGame;
    if (g.state !== "play") return false;
    if (g.baitCd > FISHING_BAIT_TAP_EARLY_SEC) {
      const btn = fgEl("fishBaitBtn");
      if (btn) { btn.classList.remove("deny"); void btn.offsetWidth; btn.classList.add("deny"); }
      return false;
    }
    if (g.baitCd > 0) g.baitCd = 0;
    return scatterBaitNow();
  }
  function removeFish(f) {
    const g = fishGame;
    const i = g.fish.indexOf(f);
    if (i >= 0) g.fish.splice(i, 1);
  }
  function nearestFishInRange() {
    const g = fishGame, b = g.boat;
    let best = null, bestD = FISHING_CAST_RANGE;
    for (let i = 0; i < g.fish.length; i++) {
      const f = g.fish[i];
      const d = fgDist(f.x, f.y, b.x, b.y);
      if (d <= bestD) { bestD = d; best = f; }
    }
    if (g.boss) {
      const d = fgDist(g.boss.x, g.boss.y, b.x, b.y);
      if (d <= bestD) { bestD = d; best = g.boss; }
    }
    return best;
  }
  function rodTipPos(dir) {
    const b = fishGame.boat;
    return { x: b.x + (dir >= 0 ? 1 : -1) * 34, y: b.y - 46 };
  }
  // === v534: 🔊 낚시 전용 효과음 (기존 Web Audio darkTone/darkNoise = soundOn 음소거 토글 자동 존중) ===
  //   성공: 짧고 맑은 물첨벙 + 밝은 상승 차임 · 실패: 가볍고 부드러운 톡/뚝 하강 · 희귀: 화려한 팡파르
  //   게이트로 동시 다발 재생 시 겹침 과부하 방지 (성공 55ms · 실패 110ms · 희귀 180ms)
  const fishingSfxLast = { ok: 0, fail: 0, rare: 0 };
  function fishingSfxGate(kind, ms) {
    const now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    if (now - (fishingSfxLast[kind] || 0) < ms) return false;
    fishingSfxLast[kind] = now;
    return true;
  }
  function playFishingCatchSfx() {
    if (typeof soundOn !== "undefined" && !soundOn) return false;
    if (typeof _isIosAudio !== "undefined" && _isIosAudio && typeof _playIosHtmlSfx === "function") { // v609: iOS Safari — HTMLAudio 경로
      if (!fishingSfxGate("ok", 55)) return false;
      _playIosHtmlSfx("fishCatch", UI_SFX_DEF.fishCatch);
      return true;
    }
    if (typeof darkTone !== "function" || typeof darkNoise !== "function") return false;
    if (!fishingSfxGate("ok", 55)) return false;
    darkNoise(0.085, 0.05, "bandpass", 950, 2600);                 // 물첨벙 (짧은 버블)
    darkTone(523.25, 0.07, "sine", 0.055, 783.99, 3200);           // C5 → G5
    darkTone(783.99, 0.085, "triangle", 0.05, 1046.5, 3600, 0.045); // G5 → C6
    darkTone(1046.5, 0.10, "sine", 0.038, null, 4200, 0.09);       // C6 반짝
    return true;
  }
  function playFishingFailSfx() {
    if (typeof soundOn !== "undefined" && !soundOn) return false;
    if (typeof _isIosAudio !== "undefined" && _isIosAudio && typeof _playIosHtmlSfx === "function") { // v609: iOS Safari — HTMLAudio 경로
      if (!fishingSfxGate("fail", 110)) return false;
      _playIosHtmlSfx("fishFail", UI_SFX_DEF.fishFail);
      return true;
    }
    if (typeof darkTone !== "function" || typeof darkNoise !== "function") return false;
    if (!fishingSfxGate("fail", 110)) return false;
    darkTone(440, 0.075, "triangle", 0.04, 220, 1400);             // 톡 → 뚝 (부드러운 하강)
    darkNoise(0.05, 0.026, "bandpass", 560, 260);
    return true;
  }
  function playFishingRareSfx() {
    if (typeof soundOn !== "undefined" && !soundOn) return false;
    if (typeof _isIosAudio !== "undefined" && _isIosAudio && typeof _playIosHtmlSfx === "function") { // v609: iOS Safari — HTMLAudio 경로
      if (!fishingSfxGate("rare", 180)) return false;
      _playIosHtmlSfx("fishRare", UI_SFX_DEF.fishRare);
      return true;
    }
    if (typeof darkTone !== "function") return false;
    if (!fishingSfxGate("rare", 180)) return false;
    darkTone(659.25, 0.10, "triangle", 0.06, null, 3600);          // E5
    darkTone(783.99, 0.10, "triangle", 0.06, null, 4000, 0.08);    // G5
    darkTone(1046.5, 0.12, "triangle", 0.065, null, 4400, 0.16);   // C6
    darkTone(1318.5, 0.20, "sine", 0.065, null, 5000, 0.24);       // E6
    darkTone(523.25, 0.28, "sine", 0.045, null, 3200, 0.24);       // C5 받침
    return true;
  }
  // === v553: 🎵 낚시 모드 전용 BGM (assets/ws/bgm/fishing_bgm.mp3 · 84초 루프 · 잔잔한 16비트 바다 낚시) ===
  //   · soundOn(🔇 음소거 토글) 자동 존중 · 낚시 play/skill 상태에서만 재생 (일시정지 · 스테이지 정산 · 결과 · 로비 복귀 · 탭 백그라운드 시 정지)
  //   · iOS Safari: 낚싯대 선택 클릭(사용자 제스처) 안에서 바로 play() 호출해 언락 · 모든 play() 에러는 조용히 무시
  const FISHING_BGM_SRC = "./assets/ws/bgm/fishing_bgm.mp3?v=629";
  const FISHING_BGM_VOL = 0.34;         // 플레이 중 기본 볼륨
  const FISHING_BGM_SKILL_VOL = 0.22;   // 스킬 카드 선택 중 살짝 낮춤 (cozy duck)
  let fishBgm = null;
  let fishBgmTick = 0;
  function getFishBgm() {
    if (fishBgm) return fishBgm;
    try {
      const a = new Audio(FISHING_BGM_SRC);
      a.loop = true;
      a.preload = "none";
      a.volume = FISHING_BGM_VOL;
      fishBgm = a;
    } catch (e) { fishBgm = null; }
    return fishBgm;
  }
  function fishBgmShouldPlay() {
    const g = fishGame;
    if (!g.open) return false;
    if (typeof soundOn !== "undefined" && !soundOn) return false;
    if (typeof document !== "undefined" && document.hidden) return false;
    return g.state === "play" || g.state === "skill";
  }
  function fishBgmSafePlay(a) {
    try {
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }
  function syncFishingBgm() {
    const a = getFishBgm();
    if (!a) return false;
    const want = fishBgmShouldPlay();
    const vol = (fishGame.state === "skill") ? FISHING_BGM_SKILL_VOL : FISHING_BGM_VOL;
    try { a.volume = vol; } catch (e) {}
    if (want) {
      if (a.paused) fishBgmSafePlay(a);
    } else if (!a.paused) {
      try { a.pause(); } catch (e) {}
    }
    return want;
  }
  function resetFishingBgm() { // 새 판 시작 · 로비 복귀 시 처음(0초)부터
    const a = fishBgm;
    if (!a) return;
    try { a.pause(); } catch (e) {}
    try { a.currentTime = 0; } catch (e) {}
  }
  function fishingBgmDebug() {
    const a = fishBgm;
    return {
      bgmSrc: FISHING_BGM_SRC,
      bgmPlaying: a ? (!a.paused && !a.ended) : false,
      bgmPaused: a ? !!a.paused : true,
      bgmVolume: a ? Math.round(a.volume * 1000) / 1000 : null,
      bgmLoop: a ? !!a.loop : null,
    };
  }
  function updateCast(dt) {
    const g = fishGame;
    if (g.castTimer > 0) g.castTimer = Math.max(0, g.castTimer - dt);
    if (g.state !== "play") return;
    g.castCd -= dt;
    if (g.castCd > 0) return;
    const target = nearestFishInRange();
    if (!target) return;
    g.castCd = 1 / castRate(); // 낚아채기 자동 시전 (기본 1.5회/초 · 재빠른 낚시로 증가)
    performCast(target);
  }
  function performCast(target) {
    const g = fishGame, b = g.boat;
    const isBoss = !!target.isBoss;
    const success = Math.random() < successRate();
    const ty = fishSurfaceY(target);
    g.castTimer = FISHING_CAST_DUR;
    g.castDir = target.x >= b.x ? 1 : -1;
    const from = rodTipPos(g.castDir);
    g.lines.push({ x0: from.x, y0: from.y, x1: target.x, y1: ty, t: 0, dur: FISHING_CAST_DUR, hit: success });
    if (success) {
      g.stageCaught += 1;
      g.runCaught += 1;
      g.rings.push({ x: target.x, y: ty, r: 8, maxR: isBoss ? 260 : 78, life: isBoss ? 0.9 : 0.55, maxLife: isBoss ? 0.9 : 0.55, w: isBoss ? 4 : 3, color: "255,255,255" });
      emitDroplets(target.x, ty, isBoss ? 18 : 5, isBoss ? 130 : target.width * 0.8);
      g.texts.push({ x: target.x, y: ty - 14, txt: "+1", color: "#fef08a", life: 0.7, maxLife: 0.7, size: isBoss ? 24 : 15 });
      try { playFishingCatchSfx(); } catch (e) {} // v534: 낚시 성공 — 물첨벙 + 밝은 상승 차임
      if (isBoss) {
        bossTakeHit(1); // 시조의 물고기 — 타격(낚시 성공) 횟수 HP (-1 / 타 · 30타 처치) · 실패 시 튕김만
      } else {
        removeFish(target);
      }
      rollDrops(target);
      updateHud();
    } else {
      // 실패 — 해당 물고기는 즉시 사라짐 (작은 물보라). 보스는 사라지지 않음
      g.rings.push({ x: target.x, y: ty, r: 4, maxR: isBoss ? 64 : 34, life: 0.4, maxLife: 0.4, w: 2, color: "255,255,255" });
      emitDroplets(target.x, ty, isBoss ? 5 : 2, isBoss ? 90 : 30);
      g.texts.push({ x: target.x, y: ty - 10, txt: "💦", color: "#bae6fd", life: 0.55, maxLife: 0.55, size: 13 });
      try { playFishingFailSfx(); } catch (e) {} // v534: 낚시 실패 — 가볍고 부드러운 톡/뚝 하강음
      if (!isBoss) removeFish(target);
      updateHud();
    }
    return success;
  }
  function emitDroplets(x, y, n, spread) {
    const g = fishGame;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.0;
      const sp = 40 + Math.random() * 120 * Math.max(0.6, Math.min(2, (spread || 50) / 60));
      g.drops.push({
        x: x + (Math.random() - 0.5) * (spread || 30), y,
        vx: Math.cos(a) * sp * 0.6, vy: Math.sin(a) * sp,
        life: 0.45 + Math.random() * 0.25, maxLife: 0.7, r: 1 + Math.random() * 1.9,
      });
    }
  }
  function updateEffects(dt) {
    const g = fishGame;
    for (let i = g.lines.length - 1; i >= 0; i--) { g.lines[i].t += dt; if (g.lines[i].t >= g.lines[i].dur) g.lines.splice(i, 1); }
    for (let i = g.rings.length - 1; i >= 0; i--) { g.rings[i].life -= dt; if (g.rings[i].life <= 0) g.rings.splice(i, 1); }
    for (let i = g.drops.length - 1; i >= 0; i--) {
      const p = g.drops[i];
      p.life -= dt; p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life <= 0) g.drops.splice(i, 1);
    }
    for (let i = g.texts.length - 1; i >= 0; i--) {
      const t = g.texts[i];
      t.life -= dt; t.y -= 26 * dt;
      if (t.life <= 0) g.texts.splice(i, 1);
    }
    if (g.flashT > 0) g.flashT = Math.max(0, g.flashT - dt);
    if (FISHING_STAGE_WEATHER[g.stageIdx] === "storm") {
      g.nextFlash -= dt;
      if (g.nextFlash <= 0) { g.flashT = 0.22; g.nextFlash = fgRand(3.5, 8.5); }
    }
  }
  function stepFishing(dt) {
    const g = fishGame;
    g.stageTime += dt;
    g.elapsed = g.stageIdx * FISHING_STAGE_SEC + g.stageTime;
    updateBoat(dt);
    updateFish(dt);
    updateBoss(dt);
    updateSpawn(dt);
    updateBait(dt);
    updateCast(dt);
    updateEffects(dt);
    updateCamera();
    if (g.state === "play" && g.stageTime >= FISHING_STAGE_SEC) {
      g.stageTime = FISHING_STAGE_SEC;
      settleStage();
    }
  }
  // v590: ⏩ 낚시 배속 시뮬레이션 — 실제 프레임 dt(실시간)에 gameSpeed(1 / 1.5 / 2)를 곱해 서브스텝으로 나눠 넣는다
  //   1× = 1스텝(dt) · 1.5× = 2스텝(0.75dt) · 2× = 2스텝(dt → 1× 두 프레임과 수학적으로 동일)
  //   → 스테이지 타이머 · 물고기/보트 이동 · 시전 쿨 · 떡밥 쿨/지속 · 이펙트가 전부 같은 비율로 진행 (타이머-쿨 드리프트 0)
  function fishingSimStep(realDt) {
    const g = fishGame;
    const sp = fishingGameSpeed();
    const steps = sp === 1 ? 1 : 2;
    const subDt = (realDt * sp) / steps;
    for (let i = 0; i < steps; i++) {
      if (g.state !== "play") break;
      stepFishing(subDt);
    }
    return steps;
  }
  // v590: ⏩ 배속 버튼(#speedBtn) — 낚시 플레이 중에만 표시 · 상단 HUD 아래 좌측 상단(우측 레이더/타이머·목표 패널과 같은 높이) · 모달 중엔 숨김
  function syncFishingSpeedBtn() {
    const g = fishGame;
    const sb = fgEl("speedBtn");
    if (!sb || !sb.style) return false;
    if (!g.open || g.state !== "play") {
      if (g.speedBtnShown) { sb.style.display = "none"; g.speedBtnShown = false; }
      return false;
    }
    const top = Math.round(fishingRadarRect().top);
    if (!g.speedBtnShown) {
      sb.style.display = "block";
      sb.style.zIndex = "111"; // 낚시 화면(fishingScreen z-index 110) 위 · 플레이 중에만 보이므로 하위 모달 가림 없음
      sb.style.left = FISHING_SPEED_BTN_LEFT + "px";
      sb.style.right = "auto";
      sb.style.width = FISHING_SPEED_BTN_W + "px";
      sb.style.top = top + "px";
      g.speedBtnShown = true;
      g.speedBtnTop = top;
    } else if (g.speedBtnTop !== top) {
      sb.style.top = top + "px";
      g.speedBtnTop = top;
    }
    return true;
  }

  // ===== 스킬 카드 · 드랍 =====
  // 선택 창 풀 = 패시브 3종 + 떡밥 뿌리기 등급업 6단계 ([고급]~[유일] · v534)
  //   시작 시 [일반] 떡밥 뿌리기 고정 보유 유지 · [유일] 도달 시 풀에서 자동 제외
  function fishSkillOptions() {
    const g = fishGame;
    const out = [];
    if (g.accLv < FISHING_ACC_MAX_LV) out.push("acc");
    if (g.spdLv < FISHING_SPD_MAX_LV) out.push("spd");
    if (g.moveLv < FISHING_MOVE_MAX_LV) out.push("move");
    if (g.baitTier < FISHING_BAIT_TIER_DUR.length - 1) out.push("bait"); // v534: [일반]→[고급]→…→[유일] · v622: 지속 6/7/8/9/10/12/14초 (전체 +2초)
    return out;
  }
  function fishSkillCardHtml(id, golden) {
    const g = fishGame;
    const cls = "choice-card skill fish-skill-card" + (golden ? " golden" : "");
    if (id === "acc") {
      const lv = g.accLv, nx = lv + 1;
      return `<button type="button" class="${cls}" data-fskill="acc">
        <div class="c-badge"><span class="fsb-ico">🎯</span><span>ACC</span></div>
        <div class="c-body">
          <div class="c-title"><span style="color:#7dd3fc;">[${T("패시브", "Passive")}] ${T("섬세한 낚시", "Delicate Fishing")}</span><span class="c-lv">Lv.${lv} → Lv.${nx}</span></div>
          <div class="c-desc">${T(`성공률 +1%/Lv · 현재 +${lv}% → +${nx}%`, `Success +1%/Lv · now +${lv}% → +${nx}%`)}</div>
        </div></button>`;
    }
    if (id === "spd") {
      const lv = g.spdLv, nx = lv + 1;
      return `<button type="button" class="${cls}" data-fskill="spd">
        <div class="c-badge"><span class="fsb-ico">💨</span><span>SPD</span></div>
        <div class="c-body">
          <div class="c-title"><span style="color:#86efac;">[${T("패시브", "Passive")}] ${T("재빠른 낚시", "Quick Fishing")}</span><span class="c-lv">Lv.${lv} → Lv.${nx}</span></div>
          <div class="c-desc">${T(`낚시 속도 +5%/Lv · 현재 +${lv * 5}% → +${nx * 5}%`, `Fishing speed +5%/Lv · now +${lv * 5}% → +${nx * 5}%`)}</div>
        </div></button>`;
    }
    if (id === "move") {
      const lv = g.moveLv, nx = lv + 1;
      return `<button type="button" class="${cls}" data-fskill="move">
        <div class="c-badge"><span class="fsb-ico">🚤</span><span>MOVE</span></div>
        <div class="c-body">
          <div class="c-title"><span style="color:#fdba74;">[${T("패시브", "Passive")}] ${T("보트 엔진 강화", "Boat Engine")}</span><span class="c-lv">Lv.${lv} → Lv.${nx}</span></div>
          <div class="c-desc">${T(`보트 이동 속도 +5%/Lv · 현재 +${lv * 5}% → +${nx * 5}%`, `Boat speed +5%/Lv · now +${lv * 5}% → +${nx * 5}%`)}</div>
        </div></button>`;
    }
    if (id === "bait") {
      const t = g.baitTier, nx = t + 1;
      const curNm = fishBaitTierName(t), nxNm = fishBaitTierName(nx);
      // v556: 등급업마다 쿨타임 -1초 — 현재 낚싯대 기준 실제 쿨타임(전동 19.5 → 18.85 등)을 소수점 정리해 표시
      const cdCur = fishingBaitCooldownFor(g.rodId, t), cdNx = fishingBaitCooldownFor(g.rodId, nx);
      const fmtCd = (v) => String(Math.round(Number(v) * 100) / 100);
      return `<button type="button" class="${cls}" data-fskill="bait">
        <div class="c-badge"><span class="fsb-ico">🍤</span><span>BAIT</span></div>
        <div class="c-body">
          <div class="c-title"><span style="color:#fde047;">[${curNm}] ${T("떡밥 뿌리기", "Chum Scatter")} → [${nxNm}]</span><span class="c-lv">${T("등급 업", "Tier Up")}</span></div>
          <div class="c-desc">${T(`지속 ${FISHING_BAIT_TIER_DUR[t]}초 → ${FISHING_BAIT_TIER_DUR[nx]}초 · 쿨타임 ${fmtCd(cdCur)}초 → ${fmtCd(cdNx)}초`, `Duration ${FISHING_BAIT_TIER_DUR[t]}s → ${FISHING_BAIT_TIER_DUR[nx]}s · Cooldown ${fmtCd(cdCur)}s → ${fmtCd(cdNx)}s`)}</div>
        </div></button>`;
    }
    return "";
  }
  function renderSkillCard() {
    const g = fishGame;
    const bat = g.cardBatch || { golden: false, total: 1, done: 0 };
    const opts = fishSkillOptions();
    const head = fgEl("fishSkillHeading");
    const sub = fgEl("fishSkillSub");
    const wrap = fgEl("fishSkillCards");
    if (head) head.textContent = bat.golden ? T("✨ 황금 스킬북!", "✨ Golden Skill Book!") : T("📖 스킬북!", "📖 Skill Book!");
    if (sub) sub.textContent = T(`낚시 스킬 1개를 골라 주세요 (${bat.done + 1} / ${bat.total})`, `Choose a fishing skill (${bat.done + 1} / ${bat.total})`);
    if (wrap) {
      wrap.innerHTML = opts.map(o => fishSkillCardHtml(o, bat.golden)).join("");
      wrap.querySelectorAll("[data-fskill]").forEach(btn => {
        btn.addEventListener("click", () => chooseSkillCard(btn.getAttribute("data-fskill")));
      });
    }
  }
  function applySkillUpgrade(id) {
    const g = fishGame;
    if (id === "acc") {
      if (g.accLv >= FISHING_ACC_MAX_LV) return false;
      g.accLv += 1;
      pushFishFeed(T(`🎯 섬세한 낚시 Lv.${g.accLv} (+${g.accLv}%)`, `🎯 Delicate Fishing Lv.${g.accLv} (+${g.accLv}%)`), "book");
      return true;
    }
    if (id === "spd") {
      if (g.spdLv >= FISHING_SPD_MAX_LV) return false;
      g.spdLv += 1;
      pushFishFeed(T(`💨 재빠른 낚시 Lv.${g.spdLv} (+${g.spdLv * 5}%)`, `💨 Quick Fishing Lv.${g.spdLv} (+${g.spdLv * 5}%)`), "book");
      return true;
    }
    if (id === "move") {
      if (g.moveLv >= FISHING_MOVE_MAX_LV) return false;
      g.moveLv += 1;
      pushFishFeed(T(`🚤 보트 엔진 강화 Lv.${g.moveLv} (+${g.moveLv * 5}%)`, `🚤 Boat Engine Lv.${g.moveLv} (+${g.moveLv * 5}%)`), "book");
      return true;
    }
    if (id === "bait") {
      if (g.baitTier >= FISHING_BAIT_TIER_DUR.length - 1) return false;
      g.baitTier += 1;
      pushFishFeed(T(`🍤 떡밥 뿌리기 [${fishBaitTierName()}] (${baitDuration()}초)`, `🍤 Chum Scatter [${fishBaitTierName()}] (${baitDuration()}s)`), "golden");
      return true;
    }
    return false;
  }
  function giftBonusGold(amount) {
    const g = fishGame;
    const amt = Math.max(0, Math.floor(Number(amount) || 0));
    if (!amt) return 0;
    g.bonusGold += amt;
    try {
      if (typeof meta === "object" && meta) {
        meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0)) + amt;
        saveMetaLocal();
        if (typeof pushMetaToCloud === "function") pushMetaToCloud();
      }
    } catch (e) {}
    showFishBanner(T(`💰 보너스 골드 +${amt.toLocaleString()}G`, `💰 Bonus gold +${amt.toLocaleString()}G`), "boss", 2200);
    pushFishFeed(T(`💰 모든 스킬 만렙! 남은 선택 보너스 골드 +${amt.toLocaleString()}G`, `💰 All skills maxed! Bonus gold +${amt.toLocaleString()}G`), "golden");
    return amt;
  }
  // 스킬북 → 선택 창 큐 (일반 1회 · 황금 3회 연속 · 만렙이면 남은 횟수 보너스 골드)
  function enqueueSkillCards(n, golden) {
    const g = fishGame;
    const cnt = Math.max(0, Math.floor(Number(n) || 0));
    for (let i = 0; i < cnt; i++) g.cardQueue.push({ golden: !!golden });
    if (g.state === "play") openSkillQueue();
    return g.cardQueue.length;
  }
  function closeSkillModal() { fgEl("fishSkillScreen")?.classList.remove("open"); }
  function openSkillQueue() {
    const g = fishGame;
    let guard = 0;
    while (g.cardQueue.length > 0 && fishSkillOptions().length === 0 && guard < 100) {
      guard++;
      g.cardQueue.shift();
      giftBonusGold(FISHING_BONUS_GOLD);
    }
    if (g.cardQueue.length === 0) {
      g.cardBatch = null;
      closeSkillModal();
      g.state = "play";
      try { syncFishingBgm(); } catch (e) {} // v553: 🎵 스킬 선택 종료 → 플레이 볼륨 복귀
      g.lastNow = fgNow();
      updateHud();
      pulseFishingLive();
      return false;
    }
    const golden = !!g.cardQueue[0].golden;
    if (!g.cardBatch || g.cardBatch.golden !== golden || g.cardBatch.done >= g.cardBatch.total) {
      let total = 0;
      while (total < g.cardQueue.length && !!g.cardQueue[total].golden === golden) total++;
      g.cardBatch = { golden, total, done: 0 };
    }
    g.state = "skill";
    try { syncFishingBgm(); } catch (e) {} // v553: 🎵 스킬 카드 선택 중 살짝 낮춘 볼륨(0.22)으로 계속 재생
    renderSkillCard();
    fgEl("fishSkillScreen")?.classList.add("open");
    g.joy.active = false; g.joy.dx = 0; g.joy.dy = 0;
    pulseFishingLive();
    return true;
  }
  function chooseSkillCard(id) {
    const g = fishGame;
    if (g.state !== "skill") return false;
    if (!applySkillUpgrade(id)) return false;
    g.cardQueue.shift();
    if (g.cardBatch) g.cardBatch.done += 1;
    try { if (typeof sfxUiConfirm === "function") sfxUiConfirm(); } catch (e) {}
    if (g.cardQueue.length === 0) {
      g.cardBatch = null;
      closeSkillModal();
      g.state = "play";
      try { syncFishingBgm(); } catch (e) {} // v553: 🎵 스킬 선택 종료 → 플레이 볼륨 복귀
      g.lastNow = fgNow();
      updateHud();
      pulseFishingLive();
      return true;
    }
    openSkillQueue();
    updateHud();
    return true;
  }
  function grantBonusGoldLocal(amt) { return giftBonusGold(amt); }
  function grantGoldDrop(amount, kind) {
    const g = fishGame;
    const amt = Math.max(0, Math.floor(Number(amount) || 0));
    g.goldFound += amt;
    try {
      if (typeof meta === "object" && meta) {
        meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0)) + amt;
        saveMetaLocal();
        if (typeof pushMetaToCloud === "function") pushMetaToCloud();
      }
    } catch (e) {}
    if (kind === "gold1m") {
      showFishBanner(T("💎💰 100만G 황금 보물상자 낚았다!!", "💎💰 Hooked a 1,000,000G golden chest!!"), "boss", 3200);
      pushFishFeed(T("💎💰 100만G 황금 보물상자 낚았다!!", "💎💰 1,000,000G golden chest!"), "golden", 4200);
      try { playFishingRareSfx(); } catch (e) {} // v534: 100만G 당첨 — 화려한 팡파르
    } else {
      showFishBanner(T("💰 10만G 주머니 낚았다!", "💰 Hooked a 100,000G pouch!"), "rare", 2400);
      pushFishFeed(T("💰 10만G 주머니 낚았다! (+100,000G)", "💰 100,000G pouch! (+100,000G)"), "golden");
    }
    return amt;
  }
  function grantRandomFish() {
    if (typeof FISH_LIST === "undefined" || !FISH_LIST.length) return null;
    const def = FISH_BY_ID[rollWeightedFishId()] || FISH_LIST[0]; // v578: 물고기 21~24번 희귀 4종 10:1 가중치 추첨
    try {
      addFishOwned(def.id, 1);
      saveMetaLocal();
      pushAquariumSnapshot(true);
    } catch (e) {}
    fishGame.dropFish.push(def.id);
    const nm = (typeof fishAqName === "function") ? fishAqName(def) : def.name;
    showFishBanner(T(`🐟 희귀 보상! ${nm} 획득! 수족관으로!`, `🐟 Rare reward! Got ${nm}!`), "rare", 2600);
    pushFishFeed(T(`🐟 수족관 물고기 획득: ${nm}`, `🐟 Aquarium fish: ${nm}`), "fishdrop", 4200);
    try { playFishingRareSfx(); } catch (e) {} // v534: 물고기 당첨 — 화려한 팡파르
    return def.id;
  }
  function grantRandomDeco() {
    if (typeof AQ_ITEM_LIST === "undefined" || !AQ_ITEM_LIST.length) return null;
    const def = AQ_ITEM_LIST[Math.floor(Math.random() * AQ_ITEM_LIST.length)];
    try {
      addAqItemOwned(def.id, 1);
      saveMetaLocal();
      pushAquariumSnapshot(true);
    } catch (e) {}
    fishGame.dropDeco.push(def.id);
    const nm = typeof LANG !== "undefined" && LANG === "en" ? (def.nameEn || def.name) : def.name;
    showFishBanner(T(`🏺 초희귀 보상! ${nm} 획득!`, `🏺 Ultra rare! Got ${nm}!`), "rare", 2800);
    pushFishFeed(T(`🏺 수족관 장식 획득: ${nm}`, `🏺 Aquarium decor: ${nm}`), "fishdrop", 4200);
    try { playFishingRareSfx(); } catch (e) {} // v534: 장식 당첨 — 화려한 팡파르
    return def.id;
  }
  function grantDiceTicket(n) {
    const key = String(n);
    try {
      if (!meta.diceTickets || typeof meta.diceTickets !== "object") meta.diceTickets = { "2": 0, "3": 0, "4": 0, "5": 0, cat: 0, fish: 0 };
      if (typeof normDiceTickets === "function") meta.diceTickets = normDiceTickets(meta.diceTickets);
      meta.diceTickets[key] = Math.min(9999, Math.max(0, Math.floor(Number(meta.diceTickets[key]) || 0)) + 1);
      saveMetaLocal();
      if (typeof pushMetaToCloud === "function") pushMetaToCloud();
    } catch (e) {}
    fishGame.dropDice.push(key);
    if (key === "5") {
      showFishBanner(T("🌟🎲 5개 주사위 1개 대어 낚았다!!", "🌟🎲 Hooked a 5-Dice jackpot!!"), "boss", 3000);
      pushFishFeed(T("🌟🎲 5개 주사위 1개 대어 낚았다!!", "🌟🎲 5-dice ticket!!"), "golden", 4200);
    } else if (key === "4") {
      showFishBanner(T("🎲 4개 주사위 1개 낚았다!", "🎲 Hooked a 4-dice ticket!"), "rare", 2600);
      pushFishFeed(T("🎲 4개 주사위 1개 낚았다!", "🎲 4-dice ticket!"), "fishdrop", 3600);
    } else {
      showFishBanner(T("🎲 3개 주사위 1개 낚았다!", "🎲 Hooked a 3-dice ticket!"), "rare", 2400);
      pushFishFeed(T("🎲 3개 주사위 1개 낚았다!", "🎲 3-dice ticket!"), "fishdrop", 3600);
    }
    try { playFishingRareSfx(); } catch (e) {} // v534: 주사위 당첨 — 화려한 팡파르
    return key;
  }
  // 낚시 성공 시 단일 상호배타 드랍 롤
  function rollDrops(target) {
    const g = fishGame;
    const kind = fishingRollDropKind(Math.random());
    if (kind === "book") {
      g.booksFound += 1;
      enqueueSkillCards(FISHING_SKILL_CARDS_PER_BOOK, false);
    } else if (kind === "gbook") {
      g.goldenFound += 1;
      pushFishFeed(T("✨ 황금 스킬북 획득! 선택 3회!", "✨ Golden Skill Book! 3 picks!"), "golden");
      enqueueSkillCards(FISHING_SKILL_CARDS_PER_GOLDEN, true);
    } else if (kind === "gold100k") {
      grantGoldDrop(FISHING_GOLD100K_AMT, "gold100k");
    } else if (kind === "gold1m") {
      grantGoldDrop(FISHING_GOLD1M_AMT, "gold1m");
    } else if (kind === "dice3") {
      grantDiceTicket("3");
    } else if (kind === "dice4") {
      grantDiceTicket("4");
    } else if (kind === "dice5") {
      grantDiceTicket("5");
    } else if (kind === "fish") {
      grantRandomFish();
    } else if (kind === "deco") {
      grantRandomDeco();
    } else {
      // 꽝 — FISHING_JUNK_LIST 8종 랜덤 플로팅 텍스트만 (성공 횟수는 정상 +1)
      g.junkFound += 1;
      const junk = FISHING_JUNK_LIST[Math.floor(Math.random() * FISHING_JUNK_LIST.length)] || FISHING_JUNK_LIST[0];
      const tx = target ? target.x : g.boat.x + fgRand(-40, 40);
      const ty = target ? fishSurfaceY(target) : g.boat.y;
      g.texts.push({ x: tx, y: ty - 6, txt: T(junk.ko, junk.en), color: "#e2e8f0", life: 0.95, maxLife: 0.95, size: 11 });
    }
    return kind;
  }
  // 시조의 물고기 타격 — 낚시 성공 1회당 HP(타격 횟수) -1 · 반짝임 + 작은 넉백/흔들림 · 0 이하면 처치 연출+7분 클리어
  function bossTakeHit(n) {
    const g = fishGame;
    if (!g.boss) return false;
    const b = g.boat;
    g.boss.hp = Math.max(0, g.boss.hp - Math.max(1, Math.floor(Number(n) || 1)));
    g.boss.hitShake = 0.22;
    const bd = Math.max(1, fgDist(g.boss.x, g.boss.y, b.x, b.y));
    g.boss.kbX = ((g.boss.x - b.x) / bd) * 240;
    g.boss.kbY = ((g.boss.y - b.y) / bd) * 240;
    g.texts.push({ x: g.boss.x + fgRand(-18, 18), y: fishSurfaceY(g.boss) - 30, txt: "✨", color: "#fef9c3", life: 0.6, maxLife: 0.6, size: 18 });
    showFishBanner(T(`👑 시조의 물고기 ${g.boss.hp} / ${g.boss.maxHp}`, `👑 Ancestor Fish ${g.boss.hp} / ${g.boss.maxHp}`), "boss", 900);
    if (g.boss.hp <= 0) defeatBoss();
    updateHud();
    return true;
  }
  // 시조의 물고기 처치 — 화려한 처치 연출 + 7분 클리어 보상 (게임 클리어)
  function defeatBoss() {
    const g = fishGame;
    if (!g.boss) return false;
    const bx = g.boss.x, by = g.boss.y;
    g.boss = null;
    g.bossCaught = true;
    g.bossDefeated = true;
    for (let i = 0; i < 5; i++) {
      g.rings.push({ x: bx, y: by + i * 8, r: 20 + i * 14, maxR: 300 + i * 70, life: 1.0 + i * 0.18, maxLife: 1.0 + i * 0.18, w: 4, color: i % 2 ? "255,240,150" : "255,255,255" });
    }
    emitDroplets(bx, by, 42, 200);
    g.texts.push({ x: bx, y: by - 40, txt: "👑 CLEAR!", color: "#fef08a", life: 1.6, maxLife: 1.6, size: 26 });
    showFishBanner(T("🏆 시조의 물고기 처치! 7분 클리어!", "🏆 Ancestor Fish defeated! 7-min clear!"), "boss", 3000);
    try { if (typeof sfx !== "undefined" && sfx.clear) sfx.clear(); } catch (e) {}
    endFishing(true);
    return true;
  }

  // ===== 스테이지 정산 · 종료 =====
  function settleStage() {
    const g = fishGame;
    const target = fishingStageTarget(g.stageIdx);
    if (g.stageCaught < target) { endFishing(false); return false; }
    if (g.stageIdx >= FISHING_STAGE_COUNT - 1) { endFishing(true); return true; }
    g.state = "stage";
    try { syncFishingBgm(); } catch (e) {} // v553: 🎵 스테이지 정산 모달 — BGM 일시정지
    const nextIdx = g.stageIdx + 1;
    const nw = FISHING_WEATHER_DEF[FISHING_STAGE_WEATHER[nextIdx]] || FISHING_WEATHER_DEF.clear;
    const title = fgEl("fishStageTitle");
    const body = fgEl("fishStageBody");
    if (title) title.textContent = T(`✅ S${g.stageIdx + 1} 스테이지 클리어!`, `✅ Stage ${g.stageIdx + 1} Cleared!`);
    if (body) {
      body.innerHTML = `<div>${T("뭐라도 낚아보자", "Catch anything!")} <b>${g.stageCaught} / ${target} ✓</b></div>` +
        `<div>${T("다음 스테이지", "Next")} <b>S${nextIdx + 1}</b> · ${T("목표", "Goal")} <b>${T("뭐라도 낚아보자", "Catch anything!")} ${FISHING_STAGE_TARGETS[nextIdx]}${T("회", "")}</b></div>` +
        `<div>${nw.icon} ${T(nw.ko, nw.en)} · ${g.stageIdx + 1 < FISHING_STAGE_COUNT - 1 ? T("0:00 정산까지 계속 낚아요!", "Keep fishing until 0:00!") : T("시조의 물고기가 기다려요!", "The Ancestor Fish awaits!")}</div>`;
    }
    fgEl("fishStageModal")?.classList.add("open");
    g.joy.active = false; g.joy.dx = 0; g.joy.dy = 0;
    try { if (typeof sfx !== "undefined" && sfx.clear) sfx.clear(); } catch (e) {}
    pulseFishingLive();
    return true;
  }
  function proceedNextStage() {
    const g = fishGame;
    if (g.state !== "stage") return false;
    fgEl("fishStageModal")?.classList.remove("open");
    enterStage(g.stageIdx + 1, false);
    g.state = "play";
    try { syncFishingBgm(); } catch (e) {} // v553: 🎵 다음 스테이지 시작 — BGM 재개
    g.lastNow = fgNow();
    showFishBanner(T(`🌊 S${g.stageIdx + 1} 시작!`, `🌊 Stage ${g.stageIdx + 1} start!`), "", 1300);
    updateHud();
    pulseFishingLive();
    return true;
  }
  function endFishing(cleared) {
    const g = fishGame;
    g.state = "result";
    try { syncFishingBgm(); } catch (e) {} // v553: 🎵 결과 모달 — BGM 일시정지
    const totalTarget = FISHING_STAGE_TARGETS.reduce((a, b) => a + b, 0);
    const title = fgEl("fishResultTitle");
    const body = fgEl("fishResultBody");
    const target = fishingStageTarget(g.stageIdx);
    if (title) title.textContent = cleared ? (g.bossDefeated ? T("🏆 7분 클리어! 시조의 물고기 처치!", "🏆 7-min CLEAR! Ancestor Fish defeated!") : T("🏆 모든 스테이지 클리어!", "🏆 All Stages Cleared!")) : T("🎣 낚시 종료", "🎣 Fishing Over");
    if (body) {
      const dropLines = [];
      if (g.dropFish.length) dropLines.push(`🐟 ${g.dropFish.map(id => ((typeof FISH_BY_ID !== "undefined" && FISH_BY_ID[id]) ? fishAqName(FISH_BY_ID[id]) : id)).join(", ")}`);
      if (g.dropDeco.length) dropLines.push(`🏺 ${g.dropDeco.map(id => ((typeof AQ_ITEM_BY_ID !== "undefined" && AQ_ITEM_BY_ID[id]) ? (LANG === "en" ? (AQ_ITEM_BY_ID[id].nameEn || AQ_ITEM_BY_ID[id].name) : AQ_ITEM_BY_ID[id].name) : id)).join(", ")}`);
      if (g.dropDice.length) dropLines.push(`🎲 ${g.dropDice.map(n => T(`${n}개 주사위`, `${n}-dice`)).join(", ")}`);
      body.innerHTML =
        (g.bossDefeated ? `<div style="color:#fef08a;">👑 ${T("시조의 물고기 처치 — 7분 클리어 보상!", "Ancestor Fish defeated — 7-min clear reward!")}</div>` : "") +
        `<div>${T("도달 스테이지", "Stage reached")}: <b>S${g.stageIdx + 1} / ${FISHING_STAGE_COUNT}</b>${cleared ? " 🏆" : ` · <b>${T("뭐라도 낚아보자", "Catch anything!")} ${g.stageCaught} / ${target}</b>`}</div>` +
        `<div>${T("이번 판 뭐라도 낚아보자", "Catch anything! this run")}: <b>${g.runCaught}${T("회", "")}</b> <span style="color:#93c5fd;">/ ${T("전체 목표", "total goal")} ${totalTarget}${T("회", "")}</span></div>` +
        `<div>${T("스킬북", "Skill books")} <b>${g.booksFound}</b> · ${T("황금 스킬북", "Golden books")} <b>${g.goldenFound}</b></div>` +
        (g.goldFound > 0 ? `<div>${T("골드 획득", "Gold gained")}: <b>+${g.goldFound.toLocaleString()}G</b></div>` : "") +
        (g.bonusGold > 0 ? `<div>${T("보너스 골드", "Bonus gold")}: <b>+${g.bonusGold.toLocaleString()}G</b></div>` : "") +
        (dropLines.length ? `<div style="margin-top:4px;">${dropLines.join("<br>")}</div>` : "");
    }
    // v533: 🎣 주간 낚시 랭킹 저장 (/weekly_ranks_fishing · ① clear=시조의 물고기 처치 ② stage ③ totalCatches · 관리자/요로시쿠 자동 제외)
    try {
      // v563: 🔍 그 판 정보 구경하기용 낚시 스냅샷 (기존 필드는 그대로 · 낚싯대·비영 낚시 스킬·떡밥 등급·골드·드랍 수·플레이 시간)
      const _rodDef = FISHING_RODS.find(r => r.id === g.rodId) || FISHING_RODS[0];
      const _fskills = {};
      if (g.accLv > 0) _fskills.acc = g.accLv;
      if (g.spdLv > 0) _fskills.spd = g.spdLv;
      if (g.moveLv > 0) _fskills.move = g.moveLv;
      const _fSnap = {
        v: 1,
        rod: _rodDef.id,
        skills: _fskills,
        bait: Math.max(0, Math.floor(Number(g.baitTier) || 0)),
        gold: Math.max(0, Math.round((Number(g.goldFound) || 0) + (Number(g.bonusGold) || 0))),
        drops: { fish: g.dropFish.length, deco: g.dropDeco.length, dice: g.dropDice.length },
        time: Math.max(0, Math.round(Number(g.elapsed) || 0)),
      };
      const rankArr = (typeof saveFishingRank === "function") ? saveFishingRank({
        playerName: (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "익명",
        clear: g.bossDefeated ? 1 : 0,
        stage: g.stageIdx + 1,
        totalCatches: g.runCaught,
        books: g.booksFound,
        golden: g.goldenFound,
        bossDefeated: !!g.bossDefeated,
        ts: Date.now(),
        snap: _fSnap,
      }) : [];
      if (body && rankArr && rankArr.length) {
        body.insertAdjacentHTML("beforeend", `<div style="margin-top:4px;color:#7dd3fc;">🏆 ${T("주간 낚시 랭킹에 기록됐어요!", "Recorded on the weekly fishing ranking!")}</div>`);
      }
    } catch (e) {}
    fgEl("fishResultModal")?.classList.add("open");
    g.joy.active = false; g.joy.dx = 0; g.joy.dy = 0;
    try { if (typeof sfx !== "undefined" && sfx.clear) sfx.clear(); } catch (e) {}
    pulseFishingLive();
    return true;
  }
  function pauseFishing() {
    const g = fishGame;
    if (g.state !== "play") return false;
    g.state = "pause";
    try { syncFishingBgm(); } catch (e) {} // v553: 🎵 일시정지 — BGM 정지
    g.joy.active = false; g.joy.dx = 0; g.joy.dy = 0;
    fgEl("fishPauseModal")?.classList.add("open");
    pulseFishingLive();
    return true;
  }
  function resumeFishing() {
    const g = fishGame;
    if (g.state !== "pause") return false;
    fgEl("fishPauseModal")?.classList.remove("open");
    g.state = "play";
    try { syncFishingBgm(); } catch (e) {} // v553: 🎵 계속하기 — BGM 재개
    g.lastNow = fgNow();
    pulseFishingLive();
    return true;
  }

  // ===== 렌더 =====
  function drawImgCentered(ctx, img, cx, top, w, h, flip) {
    if (flip) {
      ctx.save();
      ctx.translate(cx, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(img, -w / 2, top, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(img, cx - w / 2, top, w, h);
    }
  }
  function drawFishSprite(ctx, f, now, isBoss) {
    const img = isBoss ? fishAssets.boss : ensureFishImg(f.id);
    if (!img || !img.complete || !img.naturalWidth) return;
    const aspect = img.naturalHeight / img.naturalWidth;
    f._asp = aspect;
    const w = isBoss ? FISHING_BOSS_WIDTH : f.width;
    const h = w * aspect;
    const bob = Math.sin(now * 0.003 + f.phase) * (isBoss ? 5 : 2.2);
    const shk = (f.hitShake > 0) ? Math.sin(now * 0.07) * f.hitShake * 16 : 0;
    const cx = f.x + shk;
    const top = f.y + bob - h / 2;
    const split = h * FISHING_FISH_SUBMERGED_RATIO; // 윗부분 58%
    const wl = top + split;
    // 1) 수면 위 58% — 원본 색 그대로
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - w / 2 - 2, top - 2, w + 4, split + 2);
    ctx.clip();
    drawImgCentered(ctx, img, cx, top, w, h, f.facing < 0);
    ctx.restore();
    // 2) 물속 42% — 옅은 반투명 블루 실루엣
    const sil = getFishSilhouette(isBoss ? "boss" : String(f.id), img);
    if (sil) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - w / 2 - 2, wl, w + 4, h - split + 4);
      ctx.clip();
      ctx.globalAlpha = isBoss ? 0.5 : 0.42;
      drawImgCentered(ctx, sil, cx, top, w, h, f.facing < 0);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    // 3) 수면 경계 — 흰색 V자 물결 + 타원형 파문 링 + 반짝이
    const t = now * 0.004 + f.phase;
    ctx.save();
    ctx.lineWidth = Math.max(1.4, w * 0.028);
    ctx.strokeStyle = `rgba(255,255,255,${(0.55 + Math.sin(t) * 0.15).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(cx, wl, w * (0.56 + Math.sin(t) * 0.03), Math.max(3, w * 0.12), 0, 0, Math.PI * 2);
    ctx.stroke();
    const vw = Math.max(4, w * 0.09), vh = Math.max(3, w * 0.07);
    ctx.beginPath();
    for (const side of [-1, 1]) {
      const px = cx + side * w * 0.52;
      const yy = wl + Math.sin(t + side) * 1.2;
      ctx.moveTo(px - vw, yy - vh);
      ctx.lineTo(px, yy + vh * 0.45);
      ctx.lineTo(px + vw, yy - vh);
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.32)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.3, wl + 1);
    ctx.lineTo(cx + w * 0.18, wl + 1);
    ctx.stroke();
    ctx.restore();
    if (isBoss) {
      ctx.save();
      ctx.font = "900 13px \"Noto Sans KR\", sans-serif";
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.82)";
      ctx.fillStyle = "#fef08a";
      const label = T("👑 시조의 물고기", "👑 Ancestor Fish");
      ctx.strokeText(label, cx, top - 12);
      ctx.fillText(label, cx, top - 12);
      ctx.restore();
    }
  }
  function drawBoatAndAngler(ctx, now) {
    const g = fishGame, b = g.boat;
    const boat = fishAssets.boat;
    const bob = Math.sin(now * 0.0024) * 2.0;
    const tilt = Math.sin(now * 0.0017) * 0.035 + fgClamp(b.vx / 700, -0.08, 0.08);
    const bw = FISHING_BOAT_W;
    const bh = bw * ((boat && boat.naturalWidth) ? (boat.naturalHeight / boat.naturalWidth) : 0.383);
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + bh * 0.34, bw * 0.6, bh * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.translate(b.x, b.y + bob);
    ctx.rotate(tilt);
    if (boat && boat.complete && boat.naturalWidth) ctx.drawImage(boat, -bw / 2, -bh / 2, bw, bh);
    ctx.restore();
    // 낚시꾼 — 집사 모드와 같은 도트 퀄리티의 꿀밍 '낚시꾼' 스킨 (idle / cast)
    const casting = g.castTimer > 0;
    const img = casting ? fishAssets.anglerCast : fishAssets.anglerIdle;
    if (img && img.complete && img.naturalWidth) {
      const ah = FISHING_ANGLER_H;
      const aw = ah * img.naturalWidth / img.naturalHeight;
      const feetX = b.x;
      const feetY = b.y + bob + bh * 0.1;
      const flip = casting && g.castDir < 0;
      const anchorFrac = casting ? 0.329 : 0.564; // 스프라이트 하단 발 중심 비율
      ctx.save();
      if (flip) {
        ctx.translate(feetX, feetY);
        ctx.scale(-1, 1);
        ctx.drawImage(img, -aw * anchorFrac, -ah, aw, ah);
      } else {
        ctx.drawImage(img, feetX - aw * anchorFrac, feetY - ah, aw, ah);
      }
      ctx.restore();
    }
  }
  function drawCastLines(ctx) {
    const g = fishGame;
    for (const ln of g.lines) {
      const p = Math.min(1, ln.t / ln.dur);
      const alpha = 1 - Math.max(0, (p - 0.62) / 0.38);
      if (alpha <= 0) continue;
      const mx = (ln.x0 + ln.x1) / 2, my = (ln.y0 + ln.y1) / 2;
      const dx = ln.x1 - ln.x0, dy = ln.y1 - ln.y0;
      const len = Math.hypot(dx, dy) || 1;
      // 팽팽한 낚싯줄 곡선 — 살짝 처지는 곡선 (길이에 비례)
      const sag = Math.min(22, len * 0.035) * (1 - p * 0.55);
      const nx = -dy / len, ny = dx / len;
      const cx = mx + nx * sag, cy = my + ny * sag;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(0,0,0,0.42)";
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(ln.x0, ln.y0); ctx.quadraticCurveTo(cx, cy, ln.x1, ln.y1); ctx.stroke();
      ctx.strokeStyle = ln.hit ? "rgba(255,255,255,0.96)" : "rgba(206,238,255,0.8)";
      ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(ln.x0, ln.y0); ctx.quadraticCurveTo(cx, cy, ln.x1, ln.y1); ctx.stroke();
      // 미끼 지점 물보라 점
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.beginPath(); ctx.arc(ln.x1, ln.y1, 2 + (1 - p) * 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function drawRings(ctx) {
    const g = fishGame;
    for (const r of g.rings) {
      const p = 1 - Math.max(0, r.life) / r.maxLife;
      const rad = r.r + (r.maxR - r.r) * p;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - p) * 0.75);
      ctx.strokeStyle = `rgba(${r.color || "255,255,255"},0.9)`;
      ctx.lineWidth = r.w || 2;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, rad, Math.max(1, rad * 0.38), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
  function drawDrops(ctx) {
    const g = fishGame;
    for (const p of g.drops) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.3);
      ctx.fillStyle = "#e0f5ff";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  function drawTexts(ctx) {
    const g = fishGame;
    for (const t of g.texts) {
      const a = Math.max(0, Math.min(1, t.life / t.maxLife * 1.4));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${t.size}px "Noto Sans KR", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.75)";
      ctx.strokeText(t.txt, t.x, t.y);
      ctx.fillStyle = t.color || "#fef08a";
      ctx.fillText(t.txt, t.x, t.y);
      ctx.restore();
    }
  }
  function drawSparkles(ctx, now, W, H, color, n) {
    const t = now / 1000;
    ctx.save();
    ctx.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const x = ((i * 173.31 + Math.sin(t * 0.35 + i) * 40) % W + W) % W;
      const y = ((i * 97.77 + Math.sin(t * 0.22 + i * 1.7) * 30) % H + H) % H;
      const tw = Math.max(0, Math.sin(t * 2.2 + i * 1.9));
      if (tw < 0.35) continue;
      const s = 1.2 + tw * 2.2;
      ctx.globalAlpha = 0.25 + tw * 0.65;
      ctx.beginPath();
      ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.4, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.4, y); ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  function drawRain(ctx, now, W, H, count) {
    const t = now / 1000;
    ctx.save();
    ctx.strokeStyle = "rgba(200,230,255,0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const sp = 0.75 + (i % 5) * 0.08;
      const x = ((i * 89.13 + t * 420 * sp) % (W + 90)) - 45;
      const y = ((i * 157.71 + t * 980 * sp) % (H + 50)) - 25;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
    ctx.restore();
  }
  function drawFog(ctx, now, W, H) {
    const t = now / 1000;
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 0.27 + t * 0.012 * (1 + (i % 2) * 0.6)) % 1.4 - 0.2) * W;
      const cy = (0.14 + i * 0.2 + Math.sin(t * 0.2 + i) * 0.05) * H;
      const r = W * (0.55 + (i % 3) * 0.15);
      const gr = ctx.createRadialGradient(cx, cy, 10, cx, cy, r);
      gr.addColorStop(0, "rgba(230,242,250,0.24)");
      gr.addColorStop(1, "rgba(230,242,250,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    ctx.restore();
  }
  // 바다 날씨 오버레이 (분위기 전용 · 게임플레이 페널티 0)
  function drawWeatherOverlay(ctx, now) {
    const g = fishGame;
    const W = g.viewW, H = g.viewH;
    const wid = FISHING_STAGE_WEATHER[g.stageIdx] || "clear";
    if (wid === "clear") {
      const gr = ctx.createRadialGradient(W * 0.82, H * 0.08, 10, W * 0.82, H * 0.08, W * 0.95);
      gr.addColorStop(0, "rgba(255,246,196,0.30)");
      gr.addColorStop(1, "rgba(255,246,196,0)");
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      drawSparkles(ctx, now, W, H, "rgba(255,255,255,0.8)", 16);
    } else if (wid === "sunset") {
      const gr = ctx.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, "rgba(255,138,58,0.24)");
      gr.addColorStop(0.5, "rgba(255,92,112,0.17)");
      gr.addColorStop(1, "rgba(72,32,110,0.28)");
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      drawSparkles(ctx, now, W, H, "rgba(255,222,150,0.95)", 22);
    } else if (wid === "rain") {
      ctx.fillStyle = "rgba(22,44,74,0.18)"; ctx.fillRect(0, 0, W, H);
      drawRain(ctx, now, W, H, 70);
    } else if (wid === "fog") {
      ctx.fillStyle = "rgba(226,238,246,0.2)"; ctx.fillRect(0, 0, W, H);
      drawFog(ctx, now, W, H);
    } else if (wid === "storm") {
      ctx.fillStyle = "rgba(8,18,34,0.38)"; ctx.fillRect(0, 0, W, H);
      drawRain(ctx, now, W, H, 120);
      ctx.save();
      ctx.strokeStyle = "rgba(190,220,255,0.22)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const yy = H * (0.55 + i * 0.1) + Math.sin(now / 700 + i) * 6;
        ctx.beginPath();
        ctx.moveTo(0, yy);
        for (let x = 0; x <= W; x += 30) ctx.lineTo(x, yy + Math.sin(x / 36 + now / 500 + i) * 5);
        ctx.stroke();
      }
      ctx.restore();
      if (g.flashT > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.55, g.flashT * 2.4);
        ctx.fillStyle = "#eaf4ff";
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }
  }
  function drawJoystick(ctx) {
    const j = fishGame.joy;
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(j.sx, j.sy, 44, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.32)";
    ctx.beginPath(); ctx.arc(j.sx + j.dx * 34, j.sy + j.dy * 34, 18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function inFishView(x, y, pad) {
    const g = fishGame;
    return x > g.camX - pad && x < g.camX + g.viewW + pad && y > g.camY - pad && y < g.camY + g.viewH + pad;
  }
  function drawFishing(now) {
    const g = fishGame;
    const cv = fgEl("fishingCanvas");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const W = g.viewW, H = g.viewH, dpr = g.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    // 1) 바다 타일 배경 (카메라 추적 + 아주 느린 물결 흐름)
    ctx.fillStyle = "#0e5a7c";
    ctx.fillRect(0, 0, W, H);
    const ocean = fishAssets.ocean;
    if (ocean && ocean.complete && ocean.naturalWidth) {
      if (!g.oceanPattern) g.oceanPattern = ctx.createPattern(ocean, "repeat");
      if (g.oceanPattern) {
        const drift = (now * 0.006) % 512;
        const ox = -(((g.camX + drift) % 512) + 512) % 512;
        const oy = -(((g.camY % 512) + 512) % 512);
        ctx.save();
        ctx.translate(ox, oy);
        ctx.fillStyle = g.oceanPattern;
        ctx.fillRect(0, 0, W + 512, H + 512);
        ctx.restore();
      }
    }
    // 2) 월드 (카메라 변환)
    ctx.save();
    ctx.translate(-Math.round(g.camX), -Math.round(g.camY));
    drawRings(ctx);
    for (let i = 0; i < g.fish.length; i++) {
      const f = g.fish[i];
      if (inFishView(f.x, f.y, 120)) drawFishSprite(ctx, f, now, false);
    }
    if (g.boss && inFishView(g.boss.x, g.boss.y, 280)) drawFishSprite(ctx, g.boss, now, true);
    drawBoatAndAngler(ctx, now);
    drawCastLines(ctx);
    drawDrops(ctx);
    drawTexts(ctx);
    ctx.restore();
    // 3) 날씨 오버레이 (화면 좌표)
    drawWeatherOverlay(ctx, now);
    // 3.4) v535: 📡 우측 상단 원형 레이더 미니맵 (상단 HUD/일시정지 버튼 아래 · 겹침 0)
    drawFishingRadar(ctx, now);
    // 3.5) v534: 인게임 채팅(최근 3줄) + 금색 전광판 스트립 — 일반/집사 모드 게임 화면과 동일 (좌하단 · 상단 HUD/보트와 겹침 최소)
    drawFishingChatAndTicker(ctx, W, H);
    // 3.6) v536: ⏱ 남은 시간(큰 타이머) + 🎯 '뭐라도 낚아보자 X / Y' 목표 — 보트 '아래쪽'에 수직 배치 (꿀밍/배 가림 0)
    drawFishingGoalAboveBoat(ctx, now);
    // 3.7) v577: 👥 인게임 ● 동접 목록 — 타이머/목표 패널 바로 아래 우측 고정 (panel.bottom + 6 · x = panel.left · 폭 = panel.w)
    //      공용 렌더러 drawLivePlayersOverlay · 하단 안전 여유(H - 122) 안에 들어가는 만큼만 표시(초과 인원은 '외 N명')
    try {
      if (typeof drawLivePlayersOverlay === "function") {
        const _lp = fishingGoalPanelRect();
        const _ly = _lp.bottom + FISHING_LIVE_PANEL_GAP;
        const _lmaxBottom = g.viewH - FISHING_GOAL_BOTTOM_SAFE;
        g.liveInfo = drawLivePlayersOverlay(ctx, _lp.left, _ly, _lp.w, { maxBottom: _lmaxBottom });
      }
    } catch (e) { g.liveInfo = null; }
    // 4) 가상 조이스틱
    if (g.joy.active && g.state === "play") drawJoystick(ctx);
  }
  // === v534: 🎯 '뭐라도 낚아보자 X / Y' 목표 — 보트/캐릭터 머리 위쪽 중앙 (상단 HUD·하단 채팅/전광판과 겹침 0) ===
  function fishingGoalText() {
    const g = fishGame;
    const target = fishingStageTarget(g.stageIdx);
    const done = g.stageCaught >= target;
    return { label: T("뭐라도 낚아보자", "Catch anything!"), value: `${g.stageCaught} / ${target}${done ? " ✓" : ""}`, done, target };
  }
  // === v535: ⏱ 남은 시간 (v536: 보트 아래 큰 타이머) ===
  function fishingTimerText() {
    const g = fishGame;
    const rem = Math.max(0, Math.ceil(FISHING_STAGE_SEC - g.stageTime));
    const value = `${Math.floor(rem / 60)}:${String(rem % 60).padStart(2, "0")}`;
    const urgent = rem <= 10; // 마지막 10초 빨강/주황 강조
    return { label: T("남은 시간", "Time left"), value, rem, urgent };
  }
  function drawFishPlate(ctx, cx, cy, pw, ph, bg, border, lw) {
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, 13); else ctx.rect(cx - pw / 2, cy - ph / 2, pw, ph);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = lw;
    ctx.strokeStyle = border;
    ctx.stroke();
    ctx.restore();
  }
  // === v573: ⏱ 남은 시간 + 🎯 '뭐라도 낚아보자 X / Y' — 📡 레이더 '바로 아래' 우측 고정 콤팩트 패널 ===
  //   · v536~572: 보트/꿀밍 아래를 따라다니던 30px/23px 추적 배너 → 제거 (보트 추적 로직 없음)
  //   · 상단 = 레이더 하단 + 6px · 중심 X = 레이더 중심 X · 폭 = FISHING_RADAR_D(116px) · 라운드 다크 네이비 반투명 패널
  //   · 3줄 중앙 정렬: ① 남은 시간(18px 900 · 마지막 10초 빨강/주황 강조·펄스 유지) ② 목표 라벨(11.5px 700) ③ 필요 수량(13px 900 · 달성 시 금빛 ✓)
  //   · KO/EN 모두 116px 안에 절대 넘치지 않게 실제 measureText 로 폭 검사 → 넘치면 작은 라벨 생략 / 글씨 자동 축소
  //   · 함수 이름(drawFishingGoalAboveBoat)은 v534~536 그대로 유지 (내보내기·검증 훅 호환)
  function fishingGoalPanelRect() {
    const R = fishingRadarRect();
    const w = FISHING_RADAR_D;
    const left = R.cx - w / 2;
    const top = R.bottom + FISHING_GOAL_PANEL_GAP;
    return { left, top, right: left + w, bottom: top + FISHING_GOAL_PANEL_H, w, h: FISHING_GOAL_PANEL_H, cx: R.cx, cy: top + FISHING_GOAL_PANEL_H / 2 };
  }
  // 텍스트가 maxW 안에 들어오도록 글씨 크기를 비율 축소 (min 7px)
  function fishFitFontPx(ctx, fontPx, maxW, weight, text, FAM) {
    if (!ctx || typeof ctx.measureText !== "function") return fontPx;
    ctx.font = `${weight} ${fontPx}px ${FAM}`;
    const w = ctx.measureText(text).width || 0;
    if (w <= maxW || w <= 0) return fontPx;
    return Math.max(7, Math.floor((fontPx * maxW / w) * 10) / 10);
  }
  function drawFishingGoalAboveBoat(ctx, now) {
    const g = fishGame;
    if (g.goalBannerHiddenForTest) { g.goalInfo = null; return; } // v536: 검증용 A/B 픽셀 비교(패널만 숨김)
    const gt = fishingGoalText();
    const tt = fishingTimerText();
    const P = fishingGoalPanelRect();
    const rad = fishingRadarRect();
    const FAM = `"Noto Sans KR", "Apple SD Gothic Neo", sans-serif`;
    const pw = P.w, ph = P.h, cx = P.cx, left = P.left, right = P.right, top = P.top, bottom = P.bottom;
    const maxW = pw - 12; // 좌우 6px 여유
    const padY = FISHING_GOAL_PANEL_PAD_Y;
    const timerH = FISHING_GOAL_TIMER_H, labelH = FISHING_GOAL_LABEL_H, countH = FISHING_GOAL_COUNT_H, lgap = FISHING_GOAL_LINE_GAP;
    const timerY = top + padY + timerH / 2;
    const labelTop = top + padY + timerH + lgap;
    const countTop = labelTop + labelH + lgap;
    const labelY = labelTop + labelH / 2;
    const countY = countTop + countH / 2;
    // --- 보트·꿀밍 화면 박스(v536 검증 메타 유지 · v573 배치에는 더 이상 사용하지 않음) ---
    const b = g.boat;
    const sx = Math.round(b.x - g.camX), by = Math.round(b.y - g.camY);
    const boatImg = fishAssets.boat;
    const bh = FISHING_BOAT_W * ((boatImg && boatImg.naturalWidth) ? (boatImg.naturalHeight / boatImg.naturalWidth) : 0.383);
    const castingNow = g.castTimer > 0;
    const anglerImg = castingNow ? fishAssets.anglerCast : fishAssets.anglerIdle;
    const ah = FISHING_ANGLER_H;
    const aw = (anglerImg && anglerImg.naturalWidth) ? (ah * anglerImg.naturalWidth / anglerImg.naturalHeight) : ah * 0.6;
    const anchorFrac = castingNow ? 0.329 : 0.564;
    const bobMax = 2.0, tiltMax = 0.035 + 0.08;
    const rotPad = (FISHING_BOAT_W / 2) * Math.sin(tiltMax) + 2;
    const feetY = by + bobMax + bh * 0.1;
    const anglerHalf = Math.max(aw * anchorFrac, aw * (1 - anchorFrac));
    const obsHalfW = Math.max(FISHING_BOAT_W / 2 + 3, anglerHalf + 2);
    const boatBox = {
      left: sx - obsHalfW,
      top: Math.min(by - bh / 2 - rotPad - bobMax, feetY - ah) - 1,
      right: sx + obsHalfW,
      bottom: Math.max(by + bh / 2 + rotPad + bobMax, feetY + 1) + 1,
    };
    const minTop = Math.max(112, (g.hudBottom || 112) + 6); // 상단 HUD 아래(검증 메타)
    const maxBot = g.viewH - FISHING_GOAL_BOTTOM_SAFE;      // 하단 안전 여유(검증 메타)

    const urgent = tt.urgent;
    const uPulse = urgent ? (0.5 + 0.5 * Math.sin(now * 0.018)) : 0;
    // --- 패널 배경 (다크 네이비 반투명 · 은은한 그림자 · 라운드 13) ---
    const panelBgTop = urgent ? `rgba(${Math.round(74 + uPulse * 34)},${Math.round(14 + uPulse * 10)},6,0.9)` : "rgba(12,34,58,0.88)";
    const panelBgBot = urgent ? `rgba(${Math.round(54 + uPulse * 30)},${Math.round(10 + uPulse * 8)},4,0.9)` : "rgba(3,14,30,0.88)";
    const panelBd = urgent ? (uPulse > 0.5 ? "#ff8a3d" : "#f87171") : (gt.done ? "rgba(134,239,172,0.85)" : "rgba(253,224,71,0.55)");
    ctx.save();
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(left, top, pw, ph, FISHING_GOAL_PANEL_RADIUS); else ctx.rect(left, top, pw, ph);
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
    if (typeof ctx.createLinearGradient === "function") {
      const pg = ctx.createLinearGradient(0, top, 0, bottom);
      pg.addColorStop(0, panelBgTop); pg.addColorStop(1, panelBgBot);
      ctx.fillStyle = pg;
    } else ctx.fillStyle = panelBgBot;
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = urgent ? 2.2 : 1.5;
    ctx.strokeStyle = panelBd;
    ctx.stroke();
    // 안쪽 얇은 하늘빛 하이라이트(은은한 유리 느낌)
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(left + 1.5, top + 1.5, pw - 3, ph - 3, FISHING_GOAL_PANEL_RADIUS - 1.5); else ctx.rect(left + 1.5, top + 1.5, pw - 3, ph - 3);
    ctx.lineWidth = 1; ctx.strokeStyle = urgent ? "rgba(255,190,140,0.18)" : "rgba(125,211,252,0.16)";
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";

    // --- ① 남은 시간: 숫자 18px 900 (+ 작은 라벨 9.5px 700, 폭이 모자라면 숫자만) ---
    const timerPx = fishFitFontPx(ctx, FISHING_GOAL_TIMER_FONT, maxW, 900, tt.value, FAM);
    ctx.font = `900 ${timerPx}px ${FAM}`;
    const tvw = (typeof ctx.measureText === "function") ? (ctx.measureText(tt.value).width || tt.value.length * 11) : tt.value.length * 11;
    const tagPx = fishFitFontPx(ctx, FISHING_GOAL_TIMER_TAG_FONT, maxW * 0.5, 700, tt.label, FAM);
    let tagW = 0;
    if (typeof ctx.measureText === "function") { ctx.font = `700 ${tagPx}px ${FAM}`; tagW = ctx.measureText(tt.label).width || 0; }
    const tagGap = 3.5;
    const withTag = tagW > 0 && (tagW + tagGap + tvw <= maxW);
    const groupW = withTag ? (tagW + tagGap + tvw) : tvw;
    const gLeft = cx - groupW / 2;
    const valCx = withTag ? (gLeft + tagW + tagGap + tvw / 2) : cx;
    if (withTag) {
      ctx.save();
      ctx.font = `700 ${tagPx}px ${FAM}`;
      ctx.fillStyle = urgent ? (uPulse > 0.5 ? "#ffd7a8" : "#fecaca") : "rgba(186,230,253,0.92)";
      ctx.fillText(tt.label, gLeft + tagW / 2, timerY + 2);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(valCx, timerY);
    if (urgent) ctx.scale(1 + uPulse * 0.05, 1 + uPulse * 0.05);
    ctx.font = `900 ${timerPx}px ${FAM}`;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "rgba(0,0,0,0.9)";
    ctx.strokeText(tt.value, 0, 0.5);
    if (urgent) { ctx.shadowColor = "rgba(255,90,74,0.9)"; ctx.shadowBlur = 10; }
    ctx.fillStyle = urgent ? (uPulse > 0.5 ? "#ffb347" : "#ff5a4a") : "#e0f2fe";
    ctx.fillText(tt.value, 0, 0.5);
    ctx.restore();

    // --- ② 목표 라벨: '뭐라도 낚아보자' / 'Catch anything!' 11.5px 700 (밝은 하늘) ---
    const labelPx = fishFitFontPx(ctx, FISHING_GOAL_LABEL_FONT, maxW, 700, gt.label, FAM);
    ctx.save();
    ctx.font = `700 ${labelPx}px ${FAM}`;
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "rgba(0,0,0,0.72)";
    ctx.strokeText(gt.label, cx, labelY);
    ctx.fillStyle = gt.done ? "#bbf7d0" : "#bae6fd";
    ctx.fillText(gt.label, cx, labelY);
    ctx.restore();

    // --- ③ 필요 수량: 'X / Y ✓' 13px 900 (달성 시 금빛 #fde047) ---
    const countPx = fishFitFontPx(ctx, FISHING_GOAL_COUNT_FONT, maxW, 900, gt.value, FAM);
    ctx.save();
    ctx.font = `900 ${countPx}px ${FAM}`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(gt.value, cx, countY);
    if (gt.done) { ctx.shadowColor = "rgba(253,224,71,0.75)"; ctx.shadowBlur = 8; }
    ctx.fillStyle = gt.done ? "#fde047" : "#ffffff";
    ctx.fillText(gt.value, cx, countY);
    ctx.restore();

    ctx.restore();

    const timerText = `${tt.label} ${tt.value}`;
    const goalText = `${gt.label} ${gt.value}`;
    g.goalInfo = {
      // goal = 라벨(②)+수량(③) 영역 · timer = 타이머(①) 영역 · panel = 패널 전체(레이더 아래 고정)
      goal: { cx, cy: (labelTop + countTop + countH) / 2, w: pw, h: labelH + lgap + countH, left, top: labelTop, right, bottom: countTop + countH, text: goalText, labelText: gt.label, valueText: gt.value, fontPx: countPx, labelFontPx: labelPx, countFontPx: countPx, done: gt.done },
      timer: { cx, cy: timerY, w: pw, h: timerH, left, top: top + padY, right, bottom: top + padY + timerH, text: timerText, value: tt.value, labelText: tt.label, fontPx: timerPx, labelFontPx: tagPx, labelShown: withTag, rem: tt.rem, urgent },
      panel: { left, top, right, bottom, w: pw, h: ph, cx, cy: top + ph / 2, radius: FISHING_GOAL_PANEL_RADIUS, anchor: "radar-below", gap: FISHING_GOAL_PANEL_GAP },
      // v573: 고정 배치 — 레이더 바로 아래(우측 정렬 · 레이더와 같은 폭/중심 X)
      placement: "radar-below",
      anchor: { rx: rad.right, radarBottom: rad.bottom, panelTop: top, gap: FISHING_GOAL_PANEL_GAP },
      boatBox,
      block: { left, top, right, bottom },
      maxBot, minTop,
    };
  }
  // === v535: 📡 우측 상단 원형 레이더 미니맵 — 내 보트(흰/하늘 점) · 주변 물고기(초록/하늘 점) · 시조의 물고기(황금 점) ===
  function fishingRadarRect() {
    const g = fishGame;
    const r = FISHING_RADAR_D / 2;
    const hudB = Math.max(112, g.hudBottom || 112);
    let cy = hudB + FISHING_RADAR_GAP + r;
    cy = Math.min(cy, Math.max(r + 4, g.viewH * 0.5));
    const cx = g.viewW - FISHING_RADAR_RIGHT - r;
    return { cx, cy, r, left: cx - r, top: cy - r, right: cx + r, bottom: cy + r };
  }
  function drawFishingRadar(ctx, now) {
    const g = fishGame, R = fishingRadarRect();
    const cx = R.cx, cy = R.cy, r = R.r;
    const range = FISHING_RADAR_RANGE;
    const scale = (r - 5) / range;
    const K = r / 46; // v573: 레이더 지름 92 → 116 확대에 맞춰 점·테두리·굵기를 비례 스케일 (46 = v535~572 반지름)
    const b = g.boat;
    let fishDots = 0, bossDot = false;
    ctx.save();
    // 바깥 어두운 헤일로 + 반투명 짙은 남색 원
    ctx.beginPath(); ctx.arc(cx, cy, r + 2.4 * K, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(2,10,22,0.55)";
    ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    const gr = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    gr.addColorStop(0, "rgba(14,48,84,0.8)");
    gr.addColorStop(1, "rgba(3,14,30,0.86)");
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r - 1 * K, 0, Math.PI * 2); ctx.clip();
    // 동심원 2줄 + 십자선
    ctx.strokeStyle = "rgba(103,232,249,0.32)";
    ctx.lineWidth = 1 * K;
    for (const k of [0.34, 0.67]) { ctx.beginPath(); ctx.arc(cx, cy, r * k, 0, Math.PI * 2); ctx.stroke(); }
    ctx.beginPath();
    ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r);
    ctx.stroke();
    // 은은한 회전 스캔 라인 (부채꼴 잔상 + 밝은 선 1줄)
    const ang = (now * 0.0013) % (Math.PI * 2);
    if (typeof ctx.createConicGradient === "function") {
      const cg = ctx.createConicGradient(ang, cx, cy);
      cg.addColorStop(0, "rgba(125,211,252,0.26)");
      cg.addColorStop(0.16, "rgba(125,211,252,0)");
      cg.addColorStop(1, "rgba(125,211,252,0)");
      ctx.fillStyle = cg;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    ctx.strokeStyle = "rgba(165,243,252,0.62)";
    ctx.lineWidth = 1.4 * K;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
    ctx.stroke();
    // 주변 물고기 — 초록/밝은 하늘 점 (radarRange 내)
    for (let i = 0; i < g.fish.length; i++) {
      const f = g.fish[i];
      const dx = f.x - b.x, dy = f.y - b.y;
      if (Math.hypot(dx, dy) > range) continue;
      fishDots++;
      const px = cx + dx * scale, py = cy + dy * scale;
      const tw = 0.7 + 0.3 * Math.sin(now * 0.006 + i * 1.7);
      ctx.fillStyle = "rgba(4,18,32,0.85)";
      ctx.beginPath(); ctx.arc(px, py, 3.1 * K, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = (i % 3 === 0) ? `rgba(125,211,252,${tw.toFixed(2)})` : `rgba(134,239,172,${tw.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(px, py, 1.9 * K, 0, Math.PI * 2); ctx.fill();
    }
    // 시조의 물고기 — 큰 반짝 황금 점
    if (g.boss) {
      bossDot = true;
      const dx = g.boss.x - b.x, dy = g.boss.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const lim = r - 8;
      let px = cx + dx * scale, py = cy + dy * scale;
      if (d * scale > lim) { px = cx + (dx / d) * lim; py = cy + (dy / d) * lim; }
      const bp = 1 + Math.sin(now * 0.009) * 0.22;
      ctx.save();
      ctx.shadowColor = "#fde047";
      ctx.shadowBlur = 10 * K;
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath(); ctx.arc(px, py, 5.6 * K * bp, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath(); ctx.arc(px, py, 4.2 * K * bp, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(px, py, 1.8 * K * bp, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,250,200,0.9)";
      ctx.lineWidth = 1.2 * K;
      const sp = (8 + Math.sin(now * 0.012) * 2.5) * K;
      ctx.beginPath();
      ctx.moveTo(px - sp, py); ctx.lineTo(px + sp, py);
      ctx.moveTo(px, py - sp); ctx.lineTo(px, py + sp);
      ctx.stroke();
      ctx.restore();
    }
    // 중앙 흰/하늘 점 = 내 보트
    ctx.fillStyle = "rgba(4,18,32,0.92)";
    ctx.beginPath(); ctx.arc(cx, cy, 4.6 * K, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(cx, cy, 2.9 * K, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(125,211,252,0.95)";
    ctx.lineWidth = 1.2 * K;
    ctx.beginPath(); ctx.arc(cx, cy, 4.6 * K, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // 얆은 청록 테두리
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 2.2 * K;
    ctx.strokeStyle = "rgba(94,234,212,0.85)";
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r - 3.2 * K, 0, Math.PI * 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(125,211,252,0.22)";
    ctx.stroke();
    ctx.restore();
    g.radarInfo = { cx: Math.round(cx), cy: Math.round(cy), r, d: FISHING_RADAR_D, left: cx - r, top: cy - r, right: cx + r, bottom: cy + r, range, scale, k: K, fishDots, bossDot };
  }
  // 채팅/전광판 박스 계산 (겹침 검증·드로우 공용)
  function fishingChatBox() {
    const g = fishGame;
    const cMsgs = (window._chatMsgs || []).slice(-3);
    if (!cMsgs.length) return null;
    const cw = Math.min(250, Math.round(g.viewW * 0.66));
    const ch = 10 + cMsgs.length * 14;
    const lift = (typeof TICKER_CHAT_LIFT !== "undefined") ? TICKER_CHAT_LIFT : 20;
    const cx = 8, cy = g.viewH - 54 - ch - lift;
    return { left: cx, top: cy, right: cx + cw, bottom: cy + ch, w: cw, h: ch };
  }
  function fishingTickerBox() {
    const g = fishGame;
    const th = (typeof TICKER_CANVAS_H !== "undefined") ? TICKER_CANVAS_H : 17;
    const bottom = (typeof TICKER_CANVAS_BOTTOM !== "undefined") ? TICKER_CANVAS_BOTTOM : 55;
    const tw = Math.min(250, Math.round(g.viewW * 0.66));
    return { left: 8, top: g.viewH - bottom - th, right: 8 + tw, bottom: g.viewH - bottom, w: tw, h: th };
  }
  // === v534: 🎣 낚시 중에도 채팅창 · 전광판 노출 (ws-game.js 인게임 연출과 동일 · 캔버스 하단 좌측) ===
  function drawFishingChatAndTicker(ctx, W, H) {
    try {
      const lift = (typeof TICKER_CHAT_LIFT !== "undefined") ? TICKER_CHAT_LIFT : 20;
      const cMsgs = (window._chatMsgs || []).slice(-3);
      if (cMsgs.length) {
        const cw = Math.min(250, Math.round(W * 0.66));
        const ch = 10 + cMsgs.length * 14;
        const cx = 8, cy = H - 54 - ch - lift;
        ctx.save();
        ctx.fillStyle = "rgba(2, 6, 23, 0.48)";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(cx, cy, cw, ch, 6); else ctx.rect(cx, cy, cw, ch);
        ctx.fill();
        ctx.font = `800 9.5px "Noto Sans KR", sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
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
      if (typeof drawTickerCanvas === "function") drawTickerCanvas(ctx, W, H);
    } catch (e) {}
  }

  function fishingLoop(now) {
    const g = fishGame;
    if (!g.open) { g.raf = 0; return; }
    g.raf = requestAnimationFrame(fishingLoop);
    const dt = Math.min(0.05, Math.max(0, (now - g.lastNow) / 1000));
    g.lastNow = now;
    try {
      fishBgmTick += dt; // v553: 🎵 BGM 상태 안전망 — 0.25초마다 상태·음소거에 맞춰 동기화
      if (fishBgmTick >= 0.25) { fishBgmTick = 0; try { syncFishingBgm(); } catch (e) {} }
      try { if (typeof tickerTick === "function") tickerTick(); } catch (e) {} // v534: 낚시 중 전광판 스크롤 진행
      if (g.state === "play" && !g.testFreeze) {
        fishingSimStep(dt); // v590: ⏩ 배속(1 / 1.5 / 2)을 시뮬레이션 전체에 균일 적용
        g.hudTick += dt;
        if (g.hudTick >= 0.08) { g.hudTick = 0; updateHud(); }
      }
      try { syncFishingSpeedBtn(); } catch (e) {}
      drawFishing(now);
    } catch (err) {
      try { console.error("fishing loop error:", err); } catch (e) {}
    }
  }

  // ===== 입력 · 버튼 바인딩 =====
  (function bindFishingEvents() {
    const cv = fgEl("fishingCanvas");
    if (cv) {
      cv.addEventListener("pointerdown", (e) => {
        if (fishGame.state !== "play") return;
        if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
        const r = cv.getBoundingClientRect();
        const j = fishGame.joy;
        j.active = true; j.id = e.pointerId;
        j.sx = j.cx = e.clientX - r.left;
        j.sy = j.cy = e.clientY - r.top;
        j.dx = 0; j.dy = 0;
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      });
      cv.addEventListener("pointermove", (e) => {
        const j = fishGame.joy;
        if (!j.active || e.pointerId !== j.id) return;
        const r = cv.getBoundingClientRect();
        j.cx = e.clientX - r.left; j.cy = e.clientY - r.top;
        const vx = j.cx - j.sx, vy = j.cy - j.sy;
        const d = Math.hypot(vx, vy);
        const maxR = 46;
        if (d > 4) { j.dx = (vx / d) * Math.min(1, d / maxR); j.dy = (vy / d) * Math.min(1, d / maxR); }
        else { j.dx = 0; j.dy = 0; }
      });
      const endJoy = (e) => {
        const j = fishGame.joy;
        if (e.pointerId !== j.id) return;
        j.active = false; j.id = null; j.dx = 0; j.dy = 0;
      };
      cv.addEventListener("pointerup", endJoy);
      cv.addEventListener("pointercancel", endJoy);
    }
    window.addEventListener("blur", () => {
      const j = fishGame.joy; j.active = false; j.id = null; j.dx = 0; j.dy = 0;
      fishGame.keys = {};
    });
    window.addEventListener("keydown", (e) => {
      if (!fishGame.open) return;
      const k = String(e.key || "").toLowerCase();
      fishGame.keys[k] = true;
      if (fishGame.state === "play" && (k === "arrowup" || k === "arrowdown" || k === "arrowleft" || k === "arrowright" || k === " ")) {
        if (e.cancelable) { try { e.preventDefault(); } catch (err) {} }
      }
    });
    window.addEventListener("keyup", (e) => {
      const k = String(e.key || "").toLowerCase();
      fishGame.keys[k] = false;
    });
    window.addEventListener("resize", () => { if (fishGame.open) resizeFishingCanvas(); });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && fishGame.state === "play") pauseFishing();
      try { syncFishingBgm(); } catch (e) {} // v553: 🎵 탭 백그라운드 → BGM 정지 · 복귀 시 상태에 맞춰 재개
    });

    // 낚싯대 선택
    fgEl("fishRodCloseBtn")?.addEventListener("click", () => { closeRodSelect(); });
    fgEl("fishRodList")?.addEventListener("click", (e) => {
      const btn = (e && e.target && e.target.closest) ? e.target.closest("[data-rod]") : null;
      if (!btn) return;
      const rod = btn.getAttribute("data-rod");
      if (rod === "coupang") { fishCoupangRod(); return; }
      if (!isFishingAllowed()) { openFishingEntry(); return; }
      startFishingRun(rod);
    });
    // 일시정지 / 정산 / 결과
    fgEl("fishPauseBtn")?.addEventListener("click", () => { pauseFishing(); });
    // v535: 우측 하단 큰 떡밥 버튼 — 탭 즉시 발동 (자동 발동은 updateBait 유지)
    fgEl("fishBaitBtn")?.addEventListener("click", (e) => {
      if (e && e.preventDefault) e.preventDefault();
      try { ensureAudio(); } catch (err) {}
      tryManualBait();
    });
    fgEl("fishBaitBtn")?.addEventListener("pointerdown", (e) => { if (e && e.stopPropagation) e.stopPropagation(); });
    fgEl("fishResumeBtn")?.addEventListener("click", () => { resumeFishing(); });
    fgEl("fishQuitBtn")?.addEventListener("click", () => { returnToLobbyAfterFishing(); });
    fgEl("fishNextStageBtn")?.addEventListener("click", () => { proceedNextStage(); });
    fgEl("fishRetryBtn")?.addEventListener("click", () => { closeFishingRun(); openRodSelect(); });
    fgEl("fishToLobbyBtn")?.addEventListener("click", () => { returnToLobbyAfterFishing(); });
  })();

  // ===== 검증 훅 (게임플레이 영향 없음) =====
  window.__ws533 = {
    liveInfo: fishingLiveInfo, isLiveActive: isFishingLiveActive, // ws-core.js 실시간 presence(publishMinigameLive) 연동
    FISHING_STAGE_COUNT, FISHING_STAGE_SEC, FISHING_TOTAL_SEC, FISHING_STAGE_TARGETS,
    FISHING_BASE_CAST_RATE, FISHING_BASE_SUCCESS, FISHING_CAST_RANGE, FISHING_CAST_DUR,
    FISHING_BAIT_BASE_CD, FISHING_BAIT_CD_STEP, FISHING_MOTOR_ROD_CD_MUL, FISHING_BAIT_TIER_DUR, FISHING_BAIT_TIER_KO, FISHING_BAIT_TIER_EN,
    FISHING_ACC_PER_LV, FISHING_ACC_MAX_LV, FISHING_ACC_START_LV, FISHING_SPD_PER_LV, FISHING_SPD_MAX_LV, FISHING_MOVE_PER_LV, FISHING_MOVE_MAX_LV,
    FISHING_DROP_BOOK_PROB, FISHING_DROP_GBOOK_PROB, FISHING_DROP_GOLD100K_PROB, FISHING_DROP_DICE3_PROB, FISHING_DROP_GOLD1M_PROB,
    FISHING_DROP_FISH_PROB, FISHING_DROP_DICE4_PROB, FISHING_DROP_DICE5_PROB, FISHING_DROP_DECO_PROB,
    FISHING_BLESS_FISH_PER_LV, FISHING_BLESS_ACC_PER_LV, fishingBlessLv, fishingFishDropProb, // v548: 🎣 낚시꾼의 가호 · v582: 성공률 +0.5%p/Lv
    FISHING_GOLD100K_AMT, FISHING_GOLD1M_AMT, FISHING_JUNK_LIST,
    FISHING_SKILL_CARDS_PER_BOOK, FISHING_SKILL_CARDS_PER_GOLDEN, FISHING_BONUS_GOLD,
    FISHING_BOAT_BASE_SPEED, FISHING_FISH_BASE_RATIO, FISHING_FISH_STAGE_MUL_MAX, FISHING_FISH_SPEED_BY_STAGE,
    FISHING_FISH_CAP_BY_STAGE, FISHING_SPAWN_RATE_BY_STAGE, FISHING_DESPAWN_DIST_MUL, FISHING_FISH_DRAW_SCALE,
    FISHING_WORLD_W, FISHING_WORLD_H, FISHING_BOSS_TIME, FISHING_BOSS_MAX_HP, FISHING_BOSS_WIDTH,
    FISHING_FISH_SUBMERGED_RATIO, FISHING_STAGE_WEATHER, FISHING_WEATHER_DEF, FISHING_RODS, FISHING_ASSET_V,
    FISHING_BETA_ADMIN_ONLY, FISHING_BETA_ADMIN_NICKS, FISHING_SPEED_CYCLE, FISHING_SPEED_BTN_LEFT, FISHING_SPEED_BTN_W,
    fishingGameSpeed, initFishingSpeed, fishingSimStep, syncFishingSpeedBtn,
    COUPANG_FISHING_URL: (typeof COUPANG_FISHING_URL !== "undefined" ? COUPANG_FISHING_URL : ""),
    COUPANG_URL: (typeof COUPANG_URL !== "undefined" ? COUPANG_URL : ""),
    fishingStatsOf, fishingBaitCooldownFor, fishingBaitDurationFor, fishingFishSpeedForStage, fishingStageTarget,
    fishingFishCapForStage, fishingSpawnRateForStage, fishingDespawnDist, fishingDropTableSum, fishingRollDropKind,
    isFishingAllowed, isFishingBetaAdmin, isFishingButtonLive, refreshFishingAccessUI, isFishingLiveActive, fishingLiveInfo,
    openFishingEntry, openRodSelect, closeRodSelect,
    // v553: 🎵 낚시 모드 전용 BGM
    FISHING_BGM_SRC, FISHING_BGM_VOL, FISHING_BGM_SKILL_VOL, getFishBgm, syncFishingBgm, resetFishingBgm, fishingBgmDebug,
    startFishingRun, closeFishingRun, returnToLobbyAfterFishing, fishCoupangRod, updateFishingLang, updateHud,
    enterStage, spawnBoss: spawnFishingBoss, defeatBoss, settleStage, proceedNextStage, endFishing, pauseFishing, resumeFishing,
    castRate, successRate, boatSpeed, baitCooldown, baitDuration, fishSkillOptions, applySkillUpgrade,
    chooseSkillCard, enqueueSkillCards, openSkillQueue, closeSkillModal, giftBonusGold, grantGoldDrop,
    grantRandomFish, grantRandomDeco, grantDiceTicket, rollDrops, performCast, nearestFishInRange, bossTakeHit,
    playFishingCatchSfx, playFishingFailSfx, playFishingRareSfx, drawFishingChatAndTicker, drawFishingGoalAboveBoat, fishingGoalText,
    // v535: 레이더 · 큰 타이머 · 사거리 230 · 우하단 떡밥 버튼
    FISHING_RADAR_D, FISHING_RADAR_RANGE, FISHING_BAIT_TAP_EARLY_SEC, FISHING_BAIT_TIER_COLORS,
    fishingTimerText, fishingRadarRect, drawFishingRadar, scatterBaitNow, tryManualBait, updateBaitButton, measureFishingHud, fishingChatBox, fishingTickerBox,
    // v573: 레이더 116px 확대 · 레이더 아래 고정 타이머/목표 패널
    FISHING_RADAR_RIGHT, FISHING_RADAR_GAP, FISHING_GOAL_PANEL_GAP, FISHING_GOAL_PANEL_H, FISHING_GOAL_TIMER_FONT, FISHING_GOAL_LABEL_FONT, FISHING_GOAL_COUNT_FONT, fishingGoalPanelRect,
    tapBaitForTest: () => tryManualBait(),
    // 테스트 전용 헬퍼
    forceCastForTest: () => { const t = nearestFishInRange(); if (!t) return null; const ok = performCast(t); updateHud(); return ok; },
    forceDropsForTest: (kind) => {
      const g = fishGame;
      if (kind === "book") { g.booksFound += 1; enqueueSkillCards(FISHING_SKILL_CARDS_PER_BOOK, false); }
      else if (kind === "gbook" || kind === "golden") { g.goldenFound += 1; enqueueSkillCards(FISHING_SKILL_CARDS_PER_GOLDEN, true); }
      else if (kind === "gold100k") grantGoldDrop(FISHING_GOLD100K_AMT, "gold100k");
      else if (kind === "gold1m") grantGoldDrop(FISHING_GOLD1M_AMT, "gold1m");
      else if (kind === "dice3") grantDiceTicket("3");
      else if (kind === "dice4") grantDiceTicket("4");
      else if (kind === "dice5") grantDiceTicket("5");
      else if (kind === "fish") grantRandomFish();
      else if (kind === "deco") grantRandomDeco();
      else if (kind === "junk" || kind === "empty") {
        g.junkFound += 1;
        const junk = FISHING_JUNK_LIST[Math.floor(Math.random() * FISHING_JUNK_LIST.length)];
        g.texts.push({ x: g.boat.x, y: g.boat.y - 30, txt: T(junk.ko, junk.en), color: "#e2e8f0", life: 0.95, maxLife: 0.95, size: 11 });
      }
      return g.junkFound;
    },
    setBossHpForTest: (hp) => { if (fishGame.boss) { fishGame.boss.hp = Math.max(0, Math.min(FISHING_BOSS_MAX_HP, Math.floor(Number(hp) || 0))); updateHud(); } return fishGame.boss ? fishGame.boss.hp : null; },
    setPlayerNameForTest: (nick) => { try { const inp = document.getElementById("playerNameInput"); if (inp) inp.value = String(nick == null ? "" : nick); } catch (e) {} return isFishingBetaAdmin(); },
    setStatsForTest: (patch) => {
      const p = patch || {};
      if (p.accLv != null) fishGame.accLv = Math.max(0, Math.min(FISHING_ACC_MAX_LV, Math.floor(Number(p.accLv) || 0)));
      if (p.spdLv != null) fishGame.spdLv = Math.max(0, Math.min(FISHING_SPD_MAX_LV, Math.floor(Number(p.spdLv) || 0)));
      if (p.moveLv != null) fishGame.moveLv = Math.max(0, Math.min(FISHING_MOVE_MAX_LV, Math.floor(Number(p.moveLv) || 0)));
      if (p.baitTier != null) fishGame.baitTier = Math.max(0, Math.min(FISHING_BAIT_TIER_DUR.length - 1, Math.floor(Number(p.baitTier) || 0)));
      if (p.stageIdx != null) { fishGame.stageIdx = Math.max(0, Math.min(FISHING_STAGE_COUNT - 1, Math.floor(Number(p.stageIdx) || 0))); }
      if (p.stageTime != null) fishGame.stageTime = Math.max(0, Number(p.stageTime) || 0);
      if (p.stageCaught != null) fishGame.stageCaught = Math.max(0, Math.floor(Number(p.stageCaught) || 0));
      if (p.baitCd != null) fishGame.baitCd = Number(p.baitCd) || 0;
      if (p.baitLeft != null) fishGame.baitLeft = Math.max(0, Number(p.baitLeft) || 0);
      if (p.castCd != null) fishGame.castCd = Number(p.castCd) || 0;
      updateHud();
      return fishGame.stageIdx;
    },
    jumpToStageForTest: (idx) => {
      closeSkillModal();
      fgEl("fishPauseModal")?.classList.remove("open");
      fgEl("fishStageModal")?.classList.remove("open");
      fgEl("fishResultModal")?.classList.remove("open");
      fishGame.cardQueue = []; fishGame.cardBatch = null;
      enterStage(Math.max(0, Math.min(FISHING_STAGE_COUNT - 1, Math.floor(Number(idx) || 0))), false);
      fishGame.state = "play";
      try { syncFishingBgm(); } catch (e) {} // v553: 🎵 테스트 점프 후에도 BGM 상태 동기화
      fishGame.lastNow = fgNow();
      updateHud();
      return juiceState();
    },
    startStageOverForTest: (caught) => { fishGame.stageCaught = Math.max(0, Math.floor(Number(caught) || 0)); fishGame.stageTime = FISHING_STAGE_SEC - 0.01; stepFishing(0.02); return juiceState(); },
    stepForTest: (sec) => { const n = Math.max(1, Math.round((Number(sec) || 0) / 0.05)); for (let i = 0; i < n; i++) { if (fishGame.state !== "play") break; stepFishing(0.05); } updateHud(); return juiceState(); },
    stepQuietForTest: (sec) => { const g = fishGame; const c = g.castCd, bc = g.baitCd; g.castCd = 1e9; g.baitCd = 1e9; const n = Math.max(1, Math.round((Number(sec) || 0) / 0.05)); for (let i = 0; i < n; i++) { if (g.state !== "play") break; stepFishing(0.05); } g.castCd = c; g.baitCd = bc; updateHud(); return juiceState(); },
    freezeForTest: (on) => { fishGame.testFreeze = !!on; return fishGame.testFreeze; },
    getState: juiceState,
  };
  // v553: 🎵 낚시 모드 전용 BGM — 디버그 조회 필드(bgmSrc · bgmPlaying · bgmPaused · bgmVolume · bgmLoop) + 음소거 토글 연동 훅
  try {
    ["bgmSrc", "bgmPlaying", "bgmPaused", "bgmVolume", "bgmLoop"].forEach((k) => {
      Object.defineProperty(window.__ws533, k, { get: () => fishingBgmDebug()[k], enumerable: true, configurable: true });
    });
  } catch (e) {}
  window.__wsFishingBgmSync = syncFishingBgm;
  // v535 검증 훅 — 레이더 미니맵 · 머리 위 큰 타이머/목표 · 사거리 230 · 우하단 큰 떡밥 버튼
  window.__ws535 = {
    FISHING_CAST_RANGE, FISHING_RADAR_D, FISHING_RADAR_RANGE, FISHING_BAIT_TAP_EARLY_SEC, FISHING_BAIT_TIER_COLORS,
    fishingTimerText, fishingRadarRect, drawFishingRadar, updateBaitButton, measureFishingHud, fishingChatBox, fishingTickerBox,
    scatterBaitNow, tryManualBait, tapBaitForTest: () => tryManualBait(),
    getState: () => (window.__ws533 ? window.__ws533.getState() : null),
  };
  // v536 검증 훅 — 보트 아래 타이머·목표 배너(배치·가림 0 픽셀 A/B 비교)
  window.__ws536 = {
    FISHING_GOAL_BELOW_GAP, FISHING_GOAL_BOTTOM_SAFE,
    setGoalBannerHiddenForTest: (on) => { fishGame.goalBannerHiddenForTest = !!on; return fishGame.goalBannerHiddenForTest; },
    drawForTest: (now) => { drawFishing(typeof now === "number" ? now : fgNow()); return fishGame.goalInfo ? { placement: fishGame.goalInfo.placement, boatBox: fishGame.goalInfo.boatBox, block: fishGame.goalInfo.block, maxBot: fishGame.goalInfo.maxBot } : null; },
    drawFishingGoalAboveBoat,
    setBoatPosForTest: (x, y) => {
      const g = fishGame;
      g.boat.x = fgClamp(Number(x) || 0, 46, FISHING_WORLD_W - 46);
      g.boat.y = fgClamp(Number(y) || 0, 46, FISHING_WORLD_H - 46);
      g.boat.vx = 0; g.boat.vy = 0;
      g.camX = fgClamp(g.boat.x - g.viewW / 2, 0, Math.max(0, FISHING_WORLD_W - g.viewW));
      g.camY = fgClamp(g.boat.y - g.viewH / 2, 0, Math.max(0, FISHING_WORLD_H - g.viewH));
      drawFishing(fgNow());
      return { boat: { x: Math.round(g.boat.x), y: Math.round(g.boat.y) }, sx: Math.round(g.boat.x - g.camX), sy: Math.round(g.boat.y - g.camY), goalInfo: g.goalInfo };
    },
    getState: () => (window.__ws533 ? window.__ws533.getState() : null),
  };
  // v573 검증 훅 — 📡 레이더 116px 확대 + ⏱ 타이머·🎯 목표 패널 레이더 바로 아래 우측 고정
  window.__ws573 = {
    FISHING_RADAR_D, FISHING_RADAR_RANGE, FISHING_RADAR_RIGHT, FISHING_RADAR_GAP,
    FISHING_GOAL_PANEL_GAP, FISHING_GOAL_PANEL_H, FISHING_GOAL_PANEL_RADIUS,
    FISHING_GOAL_TIMER_FONT, FISHING_GOAL_LABEL_FONT, FISHING_GOAL_COUNT_FONT, FISHING_GOAL_TIMER_TAG_FONT,
    fishingRadarRect, fishingGoalPanelRect, drawFishingRadar, drawFishingGoalAboveBoat, fishingGoalText, fishingTimerText,
    setGoalBannerHiddenForTest: (on) => { fishGame.goalBannerHiddenForTest = !!on; return fishGame.goalBannerHiddenForTest; },
    drawForTest: (now) => { drawFishing(typeof now === "number" ? now : fgNow()); return fishGame.goalInfo ? { panel: Object.assign({}, fishGame.goalInfo.panel), placement: fishGame.goalInfo.placement } : null; },
    setBoatPosForTest: (x, y) => (window.__ws536 ? window.__ws536.setBoatPosForTest(x, y) : null),
    setStatsForTest: (patch) => (window.__ws533 ? window.__ws533.setStatsForTest(patch) : null),
    getState: () => (window.__ws533 ? window.__ws533.getState() : null),
  };
  // v577: 👥 인게임 동접 목록 — 낚시 상수·훅 연결 (공용 렌더러는 ws-core.js 의 drawLivePlayersOverlay · window.__ws577)
  try {
    if (window.__ws577) {
      window.__ws577.FISHING_LIVE_PANEL_GAP = FISHING_LIVE_PANEL_GAP;
      window.__ws577.FISHING_GOAL_BOTTOM_SAFE = FISHING_GOAL_BOTTOM_SAFE;
      window.__ws577.fishingLiveDrawForTest = (now) => { drawFishing(typeof now === "number" ? now : fgNow()); return fishGame.liveInfo ? JSON.parse(JSON.stringify(fishGame.liveInfo)) : null; };
    }
  } catch (e) {}
  function juiceState() {
    const g = fishGame;
    const boss = g.boss ? { x: Math.round(g.boss.x), y: Math.round(g.boss.y) } : null;
    return {
      appVer: (typeof APP_VER !== "undefined" ? APP_VER : 0),
      open: g.open, state: g.state, rodId: g.rodId,
      stageIdx: g.stageIdx, stage: g.stageIdx + 1, stageTime: +g.stageTime.toFixed(2), elapsed: +g.elapsed.toFixed(2),
      stageCaught: g.stageCaught, runCaught: g.runCaught, target: fishingStageTarget(g.stageIdx),
      accLv: g.accLv, spdLv: g.spdLv, moveLv: g.moveLv, baitTier: g.baitTier,
      castRate: +castRate().toFixed(4), successRate: +successRate().toFixed(4), boatSpeed: +boatSpeed().toFixed(2),
      baitCd: +g.baitCd.toFixed(2), baitLeft: +g.baitLeft.toFixed(2), baitCooldown: baitCooldown(), baitDuration: baitDuration(),
      cardQueueLen: g.cardQueue.length, cardBatch: g.cardBatch ? Object.assign({}, g.cardBatch) : null,
      booksFound: g.booksFound, goldenFound: g.goldenFound, bonusGold: g.bonusGold, goldFound: g.goldFound, junkFound: g.junkFound,
      dropFish: g.dropFish.slice(), dropDeco: g.dropDeco.slice(), dropDice: g.dropDice.slice(),
      fishCount: g.fish.length, fishCap: fishingFishCapForStage(g.stageIdx), spawnRate: fishingSpawnRateForStage(g.stageIdx),
      boss: boss, bossSpawned: g.bossSpawned, bossCaught: g.bossCaught, bossDefeated: g.bossDefeated,
      bossHp: g.boss ? g.boss.hp : null, bossMaxHp: g.boss ? g.boss.maxHp : FISHING_BOSS_MAX_HP,
      bossBarShown: !!(fgEl("fishBossBar") && fgEl("fishBossBar").style.display !== "none"),
      bossHpTxt: (fgEl("fishBossHpTxt") || {}).textContent || "",
      fishWidths: g.fish.slice(0, 5).map(f => +f.width.toFixed(1)),
      betaAdminOnly: FISHING_BETA_ADMIN_ONLY, betaAdmin: isFishingBetaAdmin(), buttonLive: isFishingButtonLive(),
      btnName: (fgEl("fishingSoonName") || {}).textContent || "", btnBadgeShown: !!(fgEl("fishingSoonBadge") && fgEl("fishingSoonBadge").style.display !== "none"),
      btnBadge: (fgEl("fishSoonBadge") || fgEl("fishingSoonBadge") || {}).textContent || "",
      btnLiveClass: !!(fgEl("fishingSoonBtn") && fgEl("fishingSoonBtn").classList.contains("fish-live-btn")),
      speedBtnShown: !!(fgEl("speedBtn") && fgEl("speedBtn").style.display !== "none"),
      speedBtnText: (fgEl("speedBtn") || {}).textContent || "",
      gameSpeedLocked: false, gameSpeed: fishingGameSpeed(), fishingSpeedCycle: FISHING_SPEED_CYCLE.slice(),
      boat: { x: Math.round(g.boat.x), y: Math.round(g.boat.y) },
      viewW: g.viewW, viewH: g.viewH, lines: g.lines.length, rings: g.rings.length, drops: g.drops.length, texts: g.texts.length,
      weather: FISHING_STAGE_WEATHER[g.stageIdx],
      gold: (typeof meta === "object" && meta) ? meta.gold : 0,
      diceTickets: (typeof meta === "object" && meta && meta.diceTickets) ? Object.assign({}, meta.diceTickets) : null,
      fishOwned: (typeof meta === "object" && meta && meta.fish) ? Object.assign({}, meta.fish) : {},
      aqItems: (typeof meta === "object" && meta && meta.aqItems) ? Object.assign({}, meta.aqItems) : {},
      allowed: isFishingAllowed(),
      screenOpen: !!(fgEl("fishingScreen") && fgEl("fishingScreen").classList.contains("open")),
      rodScreenOpen: !!(fgEl("fishingRodScreen") && fgEl("fishingRodScreen").classList.contains("open")),
      skillScreenOpen: !!(fgEl("fishSkillScreen") && fgEl("fishSkillScreen").classList.contains("open")),
      stageModalOpen: !!(fgEl("fishStageModal") && fgEl("fishStageModal").classList.contains("open")),
      resultModalOpen: !!(fgEl("fishResultModal") && fgEl("fishResultModal").classList.contains("open")),
      pauseModalOpen: !!(fgEl("fishPauseModal") && fgEl("fishPauseModal").classList.contains("open")),
      hud: {
        stage: (fgEl("fishStageBadge") || {}).textContent || "",
        weather: (fgEl("fishWeatherBadge") || {}).textContent || "",
        timer: (fgEl("fishTimer") || {}).textContent || "",
        label: (fgEl("fishProgressLabel") || {}).textContent || "",
        success: (fgEl("fishSuccess") || {}).textContent || "",
        chips: (fgEl("fishChips") || {}).textContent || "",
        banner: (fgEl("fishBanner") || {}).textContent || "",
        bannerClass: (fgEl("fishBanner") || {}).className || "",
      },
      // v535: 레이더 · 머리 위 타이머/목표 · 우하단 떡밥 버튼 · 채팅/전광판 박스
      hudBottom: g.hudBottom || 112,
      radar: g.radarInfo ? Object.assign({}, g.radarInfo) : null,
      goalInfo: g.goalInfo ? { goal: Object.assign({}, g.goalInfo.goal), timer: Object.assign({}, g.goalInfo.timer), panel: g.goalInfo.panel ? Object.assign({}, g.goalInfo.panel) : null, placement: g.goalInfo.placement, anchor: g.goalInfo.anchor ? Object.assign({}, g.goalInfo.anchor) : null, boatBox: Object.assign({}, g.goalInfo.boatBox), block: Object.assign({}, g.goalInfo.block), maxBot: g.goalInfo.maxBot, minTop: g.goalInfo.minTop } : null,
      chatBox: fishingChatBox(),
      tickerBox: fishingTickerBox(),
      // v577: 👥 인게임 동접 목록 박스 메타 (패널 바로 아래 · 공용 렌더러)
      liveInfo: g.liveInfo ? JSON.parse(JSON.stringify(g.liveInfo)) : null,
      liveGap: FISHING_LIVE_PANEL_GAP,
      baitBtn: (() => {
        const b = fgEl("fishBaitBtn");
        if (!b) return null;
        const r = (b.getBoundingClientRect) ? b.getBoundingClientRect() : { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
        const cv = fgEl("fishingCanvas");
        const cr = (cv && cv.getBoundingClientRect) ? cv.getBoundingClientRect() : { left: 0, top: 0 };
        return {
          exists: true, ready: b.classList.contains("ready"), cooling: b.classList.contains("cooling"), active: b.classList.contains("active"),
          cdText: (fgEl("fishBaitCd") || {}).textContent || "", tierText: (fgEl("fishBaitTier") || {}).textContent || "", nameText: (fgEl("fishBaitName") || {}).textContent || "",
          autoText: (fgEl("fishBaitAuto") || {}).textContent || "",
          left: Math.round(r.left - cr.left), top: Math.round(r.top - cr.top), right: Math.round(r.right - cr.left), bottom: Math.round(r.bottom - cr.top),
          w: Math.round(r.width), h: Math.round(r.height), rad: 0,
        };
      })(),
    };
  }

  // v590: ⚡ 전 모드 3× 제거 · 낚시 배속(1× · 1.5× · 2×) 검증 훅 — 순환/보정/균일 배속 시뮬레이션
  window.__ws590 = {
    SPEED_CYCLE_NORMAL: SPEED_CYCLE_NORMAL, SPEED_CYCLE_RANKED: SPEED_CYCLE_RANKED, FISHING_SPEED_CYCLE,
    normalizeGameSpeed, nextGameSpeed, fishingGameSpeed, initFishingSpeed, fishingSimStep, syncFishingSpeedBtn,
    getSpeedState: () => {
      const sb = fgEl("speedBtn");
      return {
        gameSpeed, rankedSpeedOnly, fishingSpeed: fishingGameSpeed(), runMode,
        btnText: (sb || {}).textContent || "", btnDisplay: (sb && sb.style) ? sb.style.display : "",
        speedBtnShown: !!(sb && sb.style && sb.style.display !== "none"),
      };
    },
    setGameSpeedForTest: (sp) => { gameSpeed = normalizeGameSpeed(sp, rankedSpeedOnly); try { syncSpeedBtn(); } catch (e) {} return gameSpeed; },
    toggleSpeedForTest: () => cycleGameSpeed(),
    setRankedForTest: (on) => { rankedSpeedOnly = !!on; try { syncSpeedBtn(); } catch (e) {} return gameSpeed; },
    // 시뮬레이션 스냅샷 — 1×(2T) · 2×(T) 동일성 / 배속 진행률 검증용
    simSnapshot: () => {
      const g = fishGame;
      let sx = 0, sy = 0, fx = 0, fy = 0;
      for (let i = 0; i < g.fish.length; i++) { const f = g.fish[i]; sx += f.x; sy += f.y; fx += f.x * (i + 1); fy += f.y * (i + 1); }
      return {
        state: g.state, stageTime: g.stageTime, elapsed: g.elapsed, stageCaught: g.stageCaught, runCaught: g.runCaught,
        boatX: g.boat.x, boatY: g.boat.y, baitCd: g.baitCd, baitLeft: g.baitLeft, castCd: g.castCd, castTimer: g.castTimer,
        fishCount: g.fish.length, sumX: sx, sumY: sy, weightedX: fx, weightedY: fy,
        lines: g.lines.length, rings: g.rings.length, drops: g.drops.length, texts: g.texts.length, spawnAcc: g.spawnAcc,
      };
    },
    // 실제 프레임 dt로 realSec만큼 프레임을 돌려 배속 시뮬레이션을 그대로 재현(테스트용)
    framesForTest: (realSec, frameDt) => {
      const dt = (typeof frameDt === "number" && frameDt > 0) ? frameDt : 0.05;
      const n = Math.max(1, Math.round((Number(realSec) || 0) / dt));
      for (let i = 0; i < n; i++) { if (fishGame.state !== "play") break; fishingSimStep(dt); }
      try { updateHud(); } catch (e) {}
      return juiceState();
    },
    // 배속을 거치지 않은 순수 stepFishing(dt) n회(비교 기준 · 결정적 동등성 검증용)
    rawStepsForTest: (dt, n) => {
      for (let i = 0; i < (n | 0); i++) { if (fishGame.state !== "play") break; stepFishing(dt); }
      return juiceState();
    },
    getState: () => (window.__ws533 ? window.__ws533.getState() : null),
  };

  // ★ 최초 언어 반영 (ws-core.js applyLang 이 updateFishingLang 을 호출)
  updateFishingLang();
