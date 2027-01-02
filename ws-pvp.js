/*! ws-pvp.js — v461 · wizard-survivor.html 에서 원본 순서 그대로 분리한 클래식 스크립트 (전역 스코프 공유 · 동작 무변경)
 *    소스 구간: wizard-survivor.html v460 원본 20037–22354행
 *    내용: 주사위·대전·초기화: 황금 주사위 1~5개(티켓 구매/굴리기/한번에 굴리기)·고양이 주사위·1:1 파이브 다이스 대전 엔진(매칭·대전방·슬롯별 실시간 공개·정산·채팅)·실시간 대전 대기방 목록·DOM 이벤트 바인딩·window.__ws* 검증 훅·최종 초기화(_bindLangToggle/applyLang/loop 시작)
 */
  // ============================================================
  // v445: 🎲 황금 주사위 (1 / 2 / 3 / 4 / 5개 주사위 — 보유 티켓 · 구매 · 굴리기) · v447: 1·2개 추가(풀세트 1~5)
  // - 보상: (d1 x d2 x ... x dn) x 10,000 G
  // - 상점 가격: 1개 40,000G / 2개 140,000G / 3개 500,000G / 4개 1,750,000G / 5개 5,500,000G
  // - 매일 첫 로비 접속: 3개 주사위 1개 지급 (meta.diceDate = KST 날짜) + '오늘 첫접속 3개주사위 1개 지급!' 알림
  // - 보유 티켓(meta.diceTickets: {"1"~"5"})은 굴리기 모달에서 첫 주사위가 굴러가기 시작할 때 차감 (재굴림 방지)
  // - 6-6-…-6 잭팟 + recordLootRank는 3/4/5개 전용 (1·2개는 제외)
  // ============================================================
  const DICE_ASSET_V = 445;
  const DICE_ROLL_MS = 650;
  const DICE_CAT_COST = 10000; // v454: 🐾 고양이 주사위 1개 가격 1만G · v456: 티켓 구매/굴리기 분리
  const DICE_PAW_URL = "./assets/ws/dice/face_paw.png?v=454";
  const DICE_FISH_COST = 10000; // v531: 🐟 물고기 주사위 1개 가격 1만G (고양이 주사위와 1:1 동일)
  const DICE_FISH_URL = "./assets/ws/dice/face_fish.png?v=635"; // v531: 6 = 🐟 물고기 면
  const DICE_FOOD_COST = 10000; // v556: 🍽️ 오늘 뭐 먹지? 주사위 1개 가격 1만G (고양이·물고기 주사위와 1:1 동일한 티켓 UX)
  const DICE_FOOD_URL = "./assets/ws/dice/face_food.png?v=635"; // v556: 🍽️ 오늘 뭐 먹지? 주사위 엠블램
  const DICE_DRINK_URL = "./assets/ws/dice/face_drink.png?v=635"; // v556: 🥤 뭐 마시지? 엠블램
  const DICE_LEGACY2_REFUND = 140000; // v556: 구버전 "2개 주사위" 티켓 1개당 자동 환불 골드 (상점 판매가 14만G 그대로)
  const DICE_BUY10_MULT = 10; // v463: 🎲 ×10 묶음 구매 (정가 × 10 그대로 · 할인 없음)
  // v463: ×10 묶음 가격 라벨 · v531: "1" → fish(물고기 10만G) (고양이 10만 / 물고기 10만 / 2개 140만 / 3개 500만 / 4개 1,750만 / 5개 5,500만 G)
  const DICE_X10_LABEL_KO = { cat: "10만G", fish: "10만G", food: "10만G", "2": "140만G", "3": "500만G", "4": "1,750만G", "5": "5,500만G" };
  const DICE_X10_LABEL_EN = { cat: "100K G", fish: "100K G", food: "100K G", "2": "1.4M G", "3": "5M G", "4": "17.5M G", "5": "55M G" };
  // v531: "1"(1개 주사위)은 🐟 물고기 주사위(fish)로 전환 — 고양이 주사위와 1:1 동일한 룰(주사위 3개 · 6=🐟 · 티켓 모델)
  const DICE_MODES = {
    2: { count: 2, cost: 140000, badgeCost: "14만G", enBadgeCost: "140K G", all6Name: "", all6Tier: 0, lootRank: false, foot: "최소 1만 · 최대 36만 G (6-6)", enFoot: "Min 10K · Max 360K G (6-6)" },
    3: { count: 3, cost: 500000, badgeCost: "50만G", enBadgeCost: "500K G", all6Name: "🎲 주사위 6 6 6", all6Tier: 4, lootRank: true, foot: "최소 1만 · 최대 216만 G (6-6-6)", enFoot: "Min 10K · Max 2.16M G (6-6-6)" },
    4: { count: 4, cost: 1750000, badgeCost: "175만G", enBadgeCost: "1.75M G", all6Name: "🎲 주사위 6 6 6 6", all6Tier: 5, lootRank: true, foot: "최소 1만 · 최대 1,296만 G (6-6-6-6)", enFoot: "Min 10K · Max 12.96M G (6-6-6-6)" },
    5: { count: 5, cost: 5500000, badgeCost: "550만G", enBadgeCost: "5.5M G", all6Name: "🎲 주사위 6 6 6 6 6", all6Tier: 5, lootRank: true, foot: "최소 1만 · 최대 7,776만 G (6-6-6-6-6)", enFoot: "Min 10K · Max 77.76M G (6-6-6-6-6)" },
  };
  const DICE_COUNTS = [3, 4, 5]; // v531: "1" → fish(물고기 주사위) 전환 · v556: "2" 제거 (2개 주사위 상점 삭제 · 기존 보유 티켓은 자동 환불)
  let _diceNoticeShownDate = ""; // 매일 첫접속 알림 1회 제한 (세션 내 KST 날짜)
  let _diceSpinTimer = 0;
  let _diceSpinTimers = []; // v457: 한번에 굴리기 다중 스핀 타이머
  let _diceBatchRolling = false; // v463: ⚡ 전부 돌리기 중복 탭 가드
  let diceSession = null; // { count, rolls:[], done, reward, all6, rolling, ticketUsed } · v454 cat:true 면 고양이 주사위 세션
  function diceClearSpinTimers() {
    _diceSpinTimers.forEach(t => clearTimeout(t));
    _diceSpinTimers = [];
    clearTimeout(_diceSpinTimer); _diceSpinTimer = 0;
  }

  function diceHeldOf(count) {
    const t = normDiceTickets(meta.diceTickets);
    return Math.max(0, Math.floor(Number(t[String(count)]) || 0));
  }
  function diceCatHeld() { // v456: 🐾 고양이 주사위 보유 티켓
    const t = normDiceTickets(meta.diceTickets);
    return Math.max(0, Math.floor(Number(t.cat) || 0));
  }
  function diceFishHeld() { // v531: 🐟 물고기 주사위 보유 티켓
    const t = normDiceTickets(meta.diceTickets);
    return Math.max(0, Math.floor(Number(t.fish) || 0));
  }
  const diceFaceUrl = (v) => {
    if (v === 6 && diceSession) {
      if (diceSession.cat) return DICE_PAW_URL;
      if (diceSession.fish) return DICE_FISH_URL;
    }
    return `./assets/ws/dice/face_${v}.png?v=${DICE_ASSET_V}`;
  };
  // v531: 주사위 눈 숫자 라벨 (고양이 🐾 · 물고기 🐟)
  const diceNumLabel = (s, v) => (v === 6 && s && s.cat) ? "🐾" : ((v === 6 && s && s.fish) ? "🐟" : String(v));
  const diceRollUrl = (v) => `./assets/ws/dice/roll_${v}.png?v=${DICE_ASSET_V}`;
  const diceFmt = (n) => Math.floor(Number(n) || 0).toLocaleString();
  function diceDailyPending() { return (meta.diceDate || "") !== kstDateKey(); }

  // ============================================================
  // v556: 🍽️ 오늘 뭐 먹지? 주사위 (누구랑 · 뭐 먹지 · 뭐 마시지 — 3개 주사위 추천)
  //  - 주사위 1 (누구랑?): 6면 균등 ["혼자","친구","가족","애인","고양이","혼자"] (혼자 2/6 = 33.3%)
  //  - 주사위 2 (뭐 먹지?): "굶기" 정확히 10% · 나머지 90%는 46종 가중치(3/2/1) 비례
  //  - 주사위 3 (뭐 마시지?): 24종 가중치(물·소주 6 / 3 / 2 / 1) 비례
  //  - 한국어 문장은 받침에 맞춰 을/를 · 이랑/랑 조사 자동 선택 · EN 문장 동봉
  //  - 채팅에 올리기 (굴림당 1회) · 쿠팡 링크(trackBtnClick("coupang_food_dice")) + 광고 문구
  //  - 집계: logDiceRoll("food", 1) → /metrics/dice_rolls/{KST}/{food}.json (관리자·요로시쿠 제외)
  //  - v560: 주사위 1 (누구랑?) 29종 — 2단계 확률: 특별 21종 합계 정확히 10%(각 10%/21) · 보통 8종 가중치 합 23으로 나머지 90%
  //  - v560: 채팅에 올리기 하루 3회 제한(KST 날짜, localStorage ws_food_chat_daily_v1 · 성공 뒤에만 차감)
  // ============================================================
  const FOOD_DICE_SPECIAL_WHO_PROB = 0.10; // 특별 21종 합계 정확히 10% (굶기 0.10과 같은 패턴)
  const FOOD_DICE_WHO_COMMON = [
    { ko: "혼자", en: "alone", emoji: "🧍", w: 6 },
    { ko: "친구", en: "a friend", emoji: "👯", w: 3 },
    { ko: "가족", en: "family", emoji: "👨‍👩‍👧‍👦", w: 3 },
    { ko: "애인", en: "partner", emoji: "💕", w: 3 },
    { ko: "고양이", en: "a cat", emoji: "🐱", w: 2 },
    { ko: "동료", en: "a coworker", emoji: "🧑‍💻", w: 2 },
    { ko: "엄마", en: "Mom", emoji: "👩", w: 2 },
    { ko: "아빠", en: "Dad", emoji: "👨", w: 2 },
  ];
  const FOOD_DICE_WHO_SPECIAL = [
    { ko: "대통령", en: "President", emoji: "🎩" },
    { ko: "건물주", en: "Landlord", emoji: "🏢" },
    { ko: "첫사랑", en: "First Love", emoji: "💗" },
    { ko: "택배 기사님", en: "Delivery Driver", emoji: "📦" },
    { ko: "편의점 알바생", en: "Convenience Store Clerk", emoji: "🏪" },
    { ko: "마법사", en: "Wizard", emoji: "🧙" },
    { ko: "외계인", en: "Alien", emoji: "👽" },
    { ko: "전 애인", en: "Ex", emoji: "💔" },
    { ko: "상사", en: "Boss", emoji: "😰" },
    { ko: "옆집 사람", en: "Neighbor", emoji: "🚪" },
    { ko: "귀신", en: "Ghost", emoji: "👻" },
    { ko: "일론 머스크", en: "Elon Musk", emoji: "🚀" },
    { ko: "페이커", en: "Faker", emoji: "🎮" },
    { ko: "백종원", en: "Paik Jong-won", emoji: "🍳" },
    { ko: "세종대왕", en: "King Sejong", emoji: "👑" },
    { ko: "아이언맨", en: "Iron Man", emoji: "🦾" },
    { ko: "스폰지밥", en: "SpongeBob", emoji: "🧽" },
    { ko: "리센느", en: "RESCENE", emoji: "🎤" },
    { ko: "젠슨 황", en: "Jensen Huang", emoji: "🟩" },
    { ko: "쿠팡 사장님", en: "Coupang CEO", emoji: "🛒" },
    { ko: "피클AI", en: "Pickle AI", emoji: "🥒" },
  ];
  const FOOD_DICE_WHO = FOOD_DICE_WHO_COMMON.concat(FOOD_DICE_WHO_SPECIAL); // 29종 전체 (호환용)
  const FOOD_DICE_WHO_KO = FOOD_DICE_WHO.map(x => x.ko);
  // 룰렛 순환용: 11틱 블록마다 보통 9 + 특별 2 (가끔 특별이 스쳐 지나가는 연출) · Math.random 소비 없음
  const FOOD_DICE_WHO_SPIN = (function () {
    const out = [];
    const c = FOOD_DICE_WHO_COMMON, s = FOOD_DICE_WHO_SPECIAL;
    let ci = 0, si = 0;
    for (let blk = 0; blk < 12; blk++) {
      for (let k = 0; k < 11; k++) {
        if (k === 3 || k === 8) { out.push(s[si % s.length]); si++; }
        else { out.push(c[ci % c.length]); ci++; }
      }
    }
    return out;
  })();
  const FOOD_DICE_STARVE_PROB = 0.10; // "굶기" 정확히 10%
  const FOOD_DICE_STARVE = { ko: "굶기", en: "Starve", emoji: "💀", starve: true, w: 0 };
  const FOOD_DICE_FOODS = [
    // 가중치 3 (14종)
    { ko: "김치볶음밥", en: "Kimchi fried rice", emoji: "🍳", w: 3 },
    { ko: "삼겹살", en: "Grilled pork belly", emoji: "🥓", w: 3 },
    { ko: "치킨", en: "Fried chicken", emoji: "🍗", w: 3 },
    { ko: "국밥", en: "Rice soup", emoji: "🍲", w: 3 },
    { ko: "짜장면", en: "Jajangmyeon", emoji: "🍜", w: 3 },
    { ko: "짬뽕", en: "Jjamppong", emoji: "🔥", w: 3 },
    { ko: "제육볶음", en: "Spicy pork", emoji: "🥘", w: 3 },
    { ko: "라면", en: "Instant ramen", emoji: "🍜", w: 3 },
    { ko: "떡볶이", en: "Tteokbokki", emoji: "🌶️", w: 3 },
    { ko: "김밥", en: "Gimbap", emoji: "🍙", w: 3 },
    { ko: "피자", en: "Pizza", emoji: "🍕", w: 3 },
    { ko: "햄버거", en: "Burger", emoji: "🍔", w: 3 },
    { ko: "돈까스", en: "Pork cutlet", emoji: "🍱", w: 3 },
    { ko: "초밥", en: "Sushi", emoji: "🍣", w: 3 },
    // 가중치 2 (14종)
    { ko: "된장찌개", en: "Soybean stew", emoji: "🥣", w: 2 },
    { ko: "비빔밥", en: "Bibimbap", emoji: "🍚", w: 2 },
    { ko: "부대찌개", en: "Army stew", emoji: "🍲", w: 2 },
    { ko: "마라탕", en: "Malatang", emoji: "🥘", w: 2 },
    { ko: "파스타", en: "Pasta", emoji: "🍝", w: 2 },
    { ko: "우동", en: "Udon", emoji: "🍜", w: 2 },
    { ko: "라멘", en: "Ramen", emoji: "🍜", w: 2 },
    { ko: "보쌈", en: "Bossam", emoji: "🥬", w: 2 },
    { ko: "족발", en: "Jokbal", emoji: "🍖", w: 2 },
    { ko: "감자탕", en: "Pork back-bone stew", emoji: "🍲", w: 2 },
    { ko: "갈비탕", en: "Short rib soup", emoji: "🍲", w: 2 },
    { ko: "덮밥", en: "Rice bowl", emoji: "🍚", w: 2 },
    { ko: "탕수육", en: "Sweet and sour pork", emoji: "🥡", w: 2 },
    { ko: "카레", en: "Curry", emoji: "🍛", w: 2 },
    // 가중치 1 — 특식 (8종)
    { ko: "스테이크", en: "Steak", emoji: "🥩", w: 1 },
    { ko: "타코", en: "Taco", emoji: "🌮", w: 1 },
    { ko: "삼계탕", en: "Ginseng chicken soup", emoji: "🍲", w: 1 },
    { ko: "쌀국수", en: "Pho", emoji: "🍜", w: 1 },
    { ko: "소바", en: "Soba", emoji: "🍜", w: 1 },
    { ko: "샌드위치", en: "Sandwich", emoji: "🥪", w: 1 },
    { ko: "샐러드", en: "Salad", emoji: "🥗", w: 1 },
    { ko: "편의점 도시락", en: "Convenience store lunchbox", emoji: "🍱", w: 1 },
    // 가중치 1 — 간식류 (10종)
    { ko: "붕어빵", en: "Fish-shaped bread", emoji: "🥮", w: 1 },
    { ko: "호떡", en: "Hotteok", emoji: "🥞", w: 1 },
    { ko: "아이스크림", en: "Ice cream", emoji: "🍦", w: 1 },
    { ko: "와플", en: "Waffle", emoji: "🧇", w: 1 },
    { ko: "타코야끼", en: "Takoyaki", emoji: "🐙", w: 1 },
    { ko: "순대", en: "Sundae", emoji: "🍢", w: 1 },
    { ko: "어묵", en: "Fish cake", emoji: "🍥", w: 1 },
    { ko: "과자", en: "Snack", emoji: "🍪", w: 1 },
    { ko: "빵", en: "Bread", emoji: "🍞", w: 1 },
    { ko: "빙수", en: "Shaved ice", emoji: "🍧", w: 1 },
  ];
  const FOOD_DICE_DRINKS = [
    // 가중치 6 (특별 부스트 2종)
    { ko: "물", en: "Water", emoji: "💧", w: 6 },
    { ko: "소주", en: "Soju", emoji: "🍶", w: 6 },
    // 가중치 3 (5종)
    { ko: "아아", en: "Iced americano", emoji: "☕", w: 3 },
    { ko: "콜라", en: "Cola", emoji: "🥤", w: 3 },
    { ko: "사이다", en: "Cider", emoji: "🧊", w: 3 },
    { ko: "맥주", en: "Beer", emoji: "🍺", w: 3 },
    { ko: "소맥", en: "Somaek", emoji: "🍻", w: 3 },
    // 가중치 2 (8종)
    { ko: "뜨아", en: "Hot americano", emoji: "☕", w: 2 },
    { ko: "카페라떼", en: "Cafe latte", emoji: "🥛", w: 2 },
    { ko: "제로콜라", en: "Zero cola", emoji: "🥤", w: 2 },
    { ko: "하이볼", en: "Highball", emoji: "🍹", w: 2 },
    { ko: "막걸리", en: "Makgeolli", emoji: "🥛", w: 2 },
    { ko: "오렌지주스", en: "Orange juice", emoji: "🍊", w: 2 },
    { ko: "초코우유", en: "Chocolate milk", emoji: "🍫", w: 2 },
    { ko: "이온음료", en: "Sports drink", emoji: "🧃", w: 2 },
    // 가중치 1 (9종)
    { ko: "밀크티", en: "Milk tea", emoji: "🧋", w: 1 },
    { ko: "레몬에이드", en: "Lemonade", emoji: "🍋", w: 1 },
    { ko: "말차라떼", en: "Matcha latte", emoji: "🍵", w: 1 },
    { ko: "와인", en: "Wine", emoji: "🍷", w: 1 },
    { ko: "위스키", en: "Whiskey", emoji: "🥃", w: 1 },
    { ko: "사케", en: "Sake", emoji: "🍶", w: 1 },
    { ko: "유자차", en: "Citron tea", emoji: "🍯", w: 1 },
    { ko: "식혜", en: "Sikhye", emoji: "🥛", w: 1 },
    { ko: "에너지드링크", en: "Energy drink", emoji: "⚡", w: 1 },
  ];
  const FOOD_DICE_AD_KO = "[광고] 이 게임은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.";
  const FOOD_DICE_AD_EN = "[Ad] As a Coupang Partners associate, we earn a commission from qualifying purchases.";
  const FOOD_DICE_SPIN_MS = 560, FOOD_DICE_GAP_MS = 110, FOOD_DICE_TICK_MS = 55;

  function foodDiceHasBatchim(word) { // 마지막 한글 음절의 받침 유무 (가~힣: (code-0xAC00)%28 !== 0)
    const s = String(word == null ? "" : word).trim();
    if (!s) return false;
    const ch = s.charCodeAt(s.length - 1);
    if (ch < 0xAC00 || ch > 0xD7A3) return false;
    return ((ch - 0xAC00) % 28) !== 0;
  }
  function foodDiceEulReul(word) { return String(word) + (foodDiceHasBatchim(word) ? "을" : "를"); }
  function foodDiceWithRang(word) { return String(word) + (foodDiceHasBatchim(word) ? "이랑" : "랑"); }
  function foodDicePickWeighted(list, r) {
    const arr = Array.isArray(list) ? list : [];
    if (!arr.length) return null;
    let total = 0;
    for (let i = 0; i < arr.length; i++) total += Math.max(0, Number(arr[i].w) || 0);
    if (total <= 0) return arr[0];
    const rr = Math.max(0, Math.min(0.999999999, Number(r) || 0));
    let x = rr * total;
    for (let i = 0; i < arr.length; i++) {
      x -= Math.max(0, Number(arr[i].w) || 0);
      if (x < 0) return arr[i];
    }
    return arr[arr.length - 1];
  }
  // v560: 2단계 확률 — rng() < 0.10이면 특별 21종 균등(각 10%/21 ≈ 0.48%), 아니면 보통 8종 가중치(합 23) 비례
  function foodDiceRollWho(rng) {
    const r = (typeof rng === "function") ? rng : Math.random;
    if (r() < FOOD_DICE_SPECIAL_WHO_PROB) {
      const sp = FOOD_DICE_WHO_SPECIAL;
      return sp[Math.min(sp.length - 1, Math.floor(r() * sp.length))];
    }
    return foodDicePickWeighted(FOOD_DICE_WHO_COMMON, r());
  }
  function foodDiceRollFood() {
    if (Math.random() < FOOD_DICE_STARVE_PROB) return FOOD_DICE_STARVE; // 정확히 10%
    return foodDicePickWeighted(FOOD_DICE_FOODS, Math.random());
  }
  function foodDiceRollDrink() { return foodDicePickWeighted(FOOD_DICE_DRINKS, Math.random()); }
  function foodDiceRollAll() { return { who: foodDiceRollWho(), food: foodDiceRollFood(), drink: foodDiceRollDrink() }; }
  function foodDiceSentenceKo(whoKo, foodKo, drinkKo) {
    const who = (whoKo === "혼자") ? "혼자" : foodDiceWithRang(whoKo); // "혼자"는 조사 없이 그대로
    if (foodKo === "굶기") return `오늘은 ${who} 굶고 ${drinkKo}만 마셔야겠다...`;
    return `오늘은 ${who} ${foodDiceEulReul(foodKo)} 먹으며 ${foodDiceEulReul(drinkKo)} 마셔야겠다!`;
  }
  function foodDiceWhoEnPhrase(whoEn) { // "alone"은 그대로, 나머지는 "with ..." (이미 with로 시작하면 그대로)
    const w = String(whoEn == null ? "" : whoEn).trim();
    if (!w || w === "alone" || /^with\s/i.test(w)) return w;
    return "with " + w;
  }
  function foodDiceSentenceEn(whoEn, foodEn, drinkEn) {
    const who = foodDiceWhoEnPhrase(whoEn);
    if (foodEn === "Starve") return `Today I'll skip meals ${who} and only drink ${drinkEn}...`;
    return `Today I'll eat ${foodEn} ${who} and drink ${drinkEn}!`;
  }
  function foodDiceSentence(res, lang) {
    if (!res) return "";
    const who = res.who || {}, food = res.food || {}, drink = res.drink || {};
    const useEn = (lang != null) ? (lang === "en") : (typeof LANG !== "undefined" && LANG === "en");
    if (useEn) return foodDiceSentenceEn(who.en || who.ko || "", food.en || food.ko || "", drink.en || drink.ko || "");
    return foodDiceSentenceKo(who.ko || "", food.ko || "", drink.ko || "");
  }

  // v556: 구버전 "2개 주사위" 티켓 자동 환불 — 14만G × 보유 수량 · "2"를 0으로 만들어 중복 환불 불가 (idempotent)
  function refundLegacyDice2(opts) {
    try {
      if (!meta) return 0;
      const raw = (meta.diceTickets && typeof meta.diceTickets === "object") ? meta.diceTickets : null;
      if (!raw) return 0;
      const rawQty = (raw["2"] != null) ? raw["2"] : raw[2];
      const qty = Math.max(0, Math.min(9999, Math.floor(Number(rawQty) || 0)));
      if (qty <= 0) {
        if (raw["2"]) { meta.diceTickets = normDiceTickets(raw); meta.diceTickets["2"] = 0; try { saveMetaLocal(); } catch (e) {} }
        return 0;
      }
      const refund = DICE_LEGACY2_REFUND * qty;
      meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0)) + refund;
      meta.diceTickets = normDiceTickets(meta.diceTickets);
      meta.diceTickets["2"] = 0; // 환불 완료 — 다음 검사에서 qty 0 → 중복 환불 없음
      try { saveMetaLocal(); } catch (e) {}
      try { pushMetaToCloud(); } catch (e) {}
      try { syncMetaUI(); } catch (e) {}
      try { updateDiceSelectUI(); } catch (e) {}
      try { updateDiceFreeBadge(); } catch (e) {}
      const quiet = !!(opts && opts.quiet);
      if (!quiet) {
        try { showToast(T(`기존 2개 주사위 ${qty}개 → 골드 ${refund.toLocaleString()}G 자동 환불되었어요!`, `Legacy 2-Dice ×${qty} → ${refund.toLocaleString()} G refunded automatically!`)); } catch (e) {}
      }
      return refund;
    } catch (e) { return 0; }
  }

  function updateDiceSelectUI() {
    const bal = document.getElementById("diceSelectBal");
    if (bal) bal.textContent = diceFmt(meta.gold);
    DICE_COUNTS.forEach((count) => {
      const conf = DICE_MODES[count];
      const held = diceHeldOf(count);
      const heldEl = document.getElementById("diceHeld" + count);
      if (heldEl) { heldEl.textContent = T(`보유 ${held}개`, `Held ${held}`); heldEl.classList.toggle("has", held > 0); }
      const buyBtn = document.getElementById("diceBuy" + count + "Btn");
      const buyPrice = document.getElementById("diceBuy" + count + "Price");
      const buy10Btn = document.getElementById("diceBuy10" + count + "Btn"); // v463: ×10 구매
      const buy10Price = document.getElementById("diceBuy10" + count + "Price");
      if (count === 5) {
        // v516: 🎲 5개 주사위는 이벤트로만 획득 가능 — 구매 버튼 비활성(이벤트 전용) · ×10 구매 버튼 숨김 · 보유 티켓 굴리기는 그대로
        if (buyBtn) { buyBtn.disabled = true; buyBtn.classList.add("dice-event-only-btn"); buyBtn.classList.remove("locked"); buyBtn.setAttribute("aria-disabled", "true"); buyBtn.title = T("이벤트로만 획득 가능", "Event Only"); }
        if (buyPrice) { buyPrice.textContent = ""; buyPrice.style.display = "none"; }
        if (buy10Btn) { buy10Btn.disabled = true; buy10Btn.style.display = "none"; }
        if (buy10Price) { buy10Price.textContent = ""; buy10Price.style.display = "none"; }
      } else {
        if (buyPrice) buyPrice.textContent = LANG === "en" ? conf.enBadgeCost : conf.badgeCost;
        if (buyBtn) { const locked = meta.gold < conf.cost; buyBtn.classList.toggle("locked", locked); buyBtn.setAttribute("aria-disabled", locked ? "true" : "false"); }
        if (buy10Price) buy10Price.textContent = LANG === "en" ? DICE_X10_LABEL_EN[String(count)] : DICE_X10_LABEL_KO[String(count)];
        if (buy10Btn) {
          const c10 = conf.cost * DICE_BUY10_MULT;
          const locked10 = meta.gold < c10;
          buy10Btn.classList.toggle("locked", locked10);
          buy10Btn.setAttribute("aria-disabled", locked10 ? "true" : "false");
          buy10Btn.title = T(`${count}개 주사위 10개 구매 (${diceFmt(c10)} G)`, `Buy 10× ${count} Dice (${diceFmt(c10)} G)`);
        }
      }
      const goBtn = document.getElementById("diceGo" + count + "Btn");
      if (goBtn) { goBtn.disabled = held <= 0; goBtn.classList.toggle("ready", held > 0); }
    });
    const catHeld = diceCatHeld(); // v456: 🐾 고양이 주사위 — 보유 N개 · 구매(1만G) · 굴리기
    const catHeldEl = document.getElementById("diceShopHeldCat");
    if (catHeldEl) { catHeldEl.textContent = T(`보유 ${catHeld}개`, `Owned: ${catHeld}`); catHeldEl.classList.toggle("has", catHeld > 0); }
    const catBuyBtn = document.getElementById("diceBuyCatBtn");
    const catBuyPrice = document.getElementById("diceBuyCatPrice");
    if (catBuyPrice) catBuyPrice.textContent = LANG === "en" ? "10K G" : "1만G";
    if (catBuyBtn) { const locked = meta.gold < DICE_CAT_COST; catBuyBtn.classList.toggle("locked", locked); catBuyBtn.setAttribute("aria-disabled", locked ? "true" : "false"); }
    const catBuy10Btn = document.getElementById("diceBuy10CatBtn"); // v463: 🐾 고양이 주사위 ×10 구매
    const catBuy10Price = document.getElementById("diceBuy10CatPrice");
    if (catBuy10Price) catBuy10Price.textContent = LANG === "en" ? DICE_X10_LABEL_EN.cat : DICE_X10_LABEL_KO.cat;
    if (catBuy10Btn) {
      const c10 = DICE_CAT_COST * DICE_BUY10_MULT;
      const locked10 = meta.gold < c10;
      catBuy10Btn.classList.toggle("locked", locked10);
      catBuy10Btn.setAttribute("aria-disabled", locked10 ? "true" : "false");
      catBuy10Btn.title = T(`고양이 주사위 10개 구매 (${diceFmt(c10)} G)`, `Buy 10× Cat Dice (${diceFmt(c10)} G)`);
    }
    const catBtn = document.getElementById("diceCatGoBtn"); // v465: 1~5개 굴리기 버튼과 완전히 동일한 동작(disabled + .ready) — .locked/aria-disabled 제거
    if (catBtn) { catBtn.disabled = catHeld <= 0; catBtn.classList.toggle("ready", catHeld > 0); }
    // v531: 🐟 물고기 주사위 — 보유 N개 · 구매(1만G) · ×10(10만G) · 굴리기 (고양이 주사위 1:1 동일)
    const fishHeld = diceFishHeld();
    const fishHeldEl = document.getElementById("diceShopHeldFish");
    if (fishHeldEl) { fishHeldEl.textContent = T(`보유 ${fishHeld}개`, `Owned: ${fishHeld}`); fishHeldEl.classList.toggle("has", fishHeld > 0); }
    const fishBuyBtn = document.getElementById("diceBuyFishBtn");
    const fishBuyPrice = document.getElementById("diceBuyFishPrice");
    if (fishBuyPrice) fishBuyPrice.textContent = LANG === "en" ? "10K G" : "1만G";
    if (fishBuyBtn) { const locked = meta.gold < DICE_FISH_COST; fishBuyBtn.classList.toggle("locked", locked); fishBuyBtn.setAttribute("aria-disabled", locked ? "true" : "false"); }
    const fishBuy10Btn = document.getElementById("diceBuy10FishBtn");
    const fishBuy10Price = document.getElementById("diceBuy10FishPrice");
    if (fishBuy10Price) fishBuy10Price.textContent = LANG === "en" ? DICE_X10_LABEL_EN.fish : DICE_X10_LABEL_KO.fish;
    if (fishBuy10Btn) {
      const c10 = DICE_FISH_COST * DICE_BUY10_MULT;
      const locked10 = meta.gold < c10;
      fishBuy10Btn.classList.toggle("locked", locked10);
      fishBuy10Btn.setAttribute("aria-disabled", locked10 ? "true" : "false");
      fishBuy10Btn.title = T(`물고기 주사위 10개 구매 (${diceFmt(c10)} G)`, `Buy 10× Fish Dice (${diceFmt(c10)} G)`);
    }
    const fishBtn = document.getElementById("diceFishGoBtn");
    if (fishBtn) { fishBtn.disabled = fishHeld <= 0; fishBtn.classList.toggle("ready", fishHeld > 0); }
    // v556: 🍽️ 오늘 뭐 먹지? 주사위 — 보유 N개 · 구매(1만G) · ×10(10만G) · 굴리기 (고양이·물고기 주사위와 1:1 동일한 티켓 UX)
    const foodHeld = diceFoodHeld();
    const foodHeldEl = document.getElementById("diceShopHeldFood");
    if (foodHeldEl) { foodHeldEl.textContent = T(`보유 ${foodHeld}개`, `Owned: ${foodHeld}`); foodHeldEl.classList.toggle("has", foodHeld > 0); }
    const foodBuyBtn = document.getElementById("diceBuyFoodBtn");
    const foodBuyPrice = document.getElementById("diceBuyFoodPrice");
    if (foodBuyPrice) foodBuyPrice.textContent = LANG === "en" ? "10K G" : "1만G";
    if (foodBuyBtn) { const locked = meta.gold < DICE_FOOD_COST; foodBuyBtn.classList.toggle("locked", locked); foodBuyBtn.setAttribute("aria-disabled", locked ? "true" : "false"); }
    const foodBuy10Btn = document.getElementById("diceBuy10FoodBtn");
    const foodBuy10Price = document.getElementById("diceBuy10FoodPrice");
    if (foodBuy10Price) foodBuy10Price.textContent = LANG === "en" ? DICE_X10_LABEL_EN.food : DICE_X10_LABEL_KO.food;
    if (foodBuy10Btn) {
      const c10 = DICE_FOOD_COST * DICE_BUY10_MULT;
      const locked10 = meta.gold < c10;
      foodBuy10Btn.classList.toggle("locked", locked10);
      foodBuy10Btn.setAttribute("aria-disabled", locked10 ? "true" : "false");
      foodBuy10Btn.title = T(`오늘 뭐 먹지? 주사위 10개 구매 (${diceFmt(c10)} G)`, `Buy 10× Food Dice (${diceFmt(c10)} G)`);
    }
    const foodBtn = document.getElementById("diceFoodGoBtn");
    if (foodBtn) { foodBtn.disabled = foodHeld <= 0; foodBtn.classList.toggle("ready", foodHeld > 0); }
  }

  function diceFoodHeld() { // v556: 🍽️ 오늘 뭐 먹지? 주사위 보유 티켓
    const t = normDiceTickets(meta.diceTickets);
    return Math.max(0, Math.floor(Number(t.food) || 0));
  }

  function diceUpdateMainButton() {
    const s = diceSession;
    const main = document.getElementById("diceMainBtn");
    if (main && s) {
      if (s.done) { main.style.display = "none"; }
      else {
        main.style.display = "";
        main.disabled = !!s.rolling;
        if (s.food) { main.textContent = T("🎲 주사위 굴리기", "🎲 Roll Dice"); } // v556: 🍽️ 오늘 뭐 먹지? 주사위 — 3개 한 번에 룰렛
        else {
          const rolled = s.rolls.filter(v => v != null).length;
          main.textContent = LANG === "en" ? `🎲 Roll Dice (${rolled}/${s.count})` : `🎲 주사위 굴리기 (${rolled}/${s.count})`;
        }
      }
    }
    diceUpdateRollAllButton();
    diceUpdateBatchBtn(); // v463: ⚡ 전부 돌리기
  }

  // v457: 🎲 한번에 굴리기 — 2개 이상 주사위 + 남은 주사위 ≥ 1 + 굴리는 중 아닐 때만 노출 (1개 주사위·완료 시 숨김)
  function diceUpdateRollAllButton() {
    const s = diceSession;
    const btn = document.getElementById("diceRollAllBtn");
    if (!btn) return;
    const remains = s ? s.rolls.filter(v => v == null).length : 0;
    const show = !!s && !s.done && !s.rolling && s.count >= 2 && remains >= 1 && !s.food; // v556: 오늘 뭐 먹지? 주사위는 한번에 굴리기 없음
    btn.style.display = show ? "" : "none";
    btn.disabled = !show || !!s.rolling;
    btn.textContent = T("한번에 굴리기", "Roll All");
  }

  function updateDiceRerollButton() {
    const s = diceSession;
    if (!s) return;
    const held = diceHeldOf(s.count);
    const btn = document.getElementById("diceRerollBtn");
    const after = document.getElementById("diceAfterRow");
    if (s.cat || s.fish || s.food) { // v456: 🐾 고양이 주사위 · v531: 🐟 물고기 주사위 · v556: 🍽️ 오늘 뭐 먹지? 주사위 — 보유 티켓이 있으면 바로 다시 굴리기, 0개면 상점으로
      const held = s.food ? diceFoodHeld() : (s.fish ? diceFishHeld() : diceCatHeld());
      if (btn) { btn.style.display = ""; btn.classList.toggle("locked", held < 1); }
      if (after) after.classList.remove("single");
      _setTxt("diceRerollTxt", held >= 1 ? T(`다시 굴리기 (보유 ${held}개)`, `Roll Again (${held} left)`) : T("티켓 없음 · 상점으로", "No tickets · Shop"));
      _setTxt("diceRerollSub", "");
      _setTxt("diceCloseBtn", T("닫기", "Close"));
      return;
    }
    if (btn) btn.style.display = held >= 1 ? "" : "none";
    if (after) after.classList.toggle("single", held < 1);
    _setTxt("diceRerollTxt", T("다시 굴리기", "Roll Again"));
    _setTxt("diceRerollSub", T(`보유 ${held}개`, `Held ${held}`));
    _setTxt("diceCloseBtn", T("닫기", "Close"));
  }

  function applyDiceLang() {
    _setTxt("diceNoticeTitle", T("오늘 첫접속 3개주사위 1개 지급!", "Today's first visit: 1 free 3-dice roll!"));
    _setTxt("diceNoticeSub", T("골드 옆 반짝이는 🎲 버튼을 눌러 굴려 보세요!", "Tap the sparkling 🎲 button next to your gold to roll!"));
    _setTxt("diceNoticeOkBtn", T("확인", "OK"));
    _setTxt("diceSelectTitle", T("🎲 황금 주사위", "🎲 Golden Dice"));
    _setTxt("diceSelectSub", T("주사위를 사서 하나씩 굴려 보세요", "Buy dice and roll them one by one"));
    _setTxt("diceSelectBalLbl", T("보유 골드", "Gold"));
    DICE_COUNTS.forEach(c => {
      _setTxt("diceShopName" + c, T(`${c}개 주사위`, `${c} Dice`));
      if (c === 5) { // v516: 🎲 5개 주사위 구매 버튼 → '이벤트로만 획득 가능' (비활성 · 보유 티켓 굴리기는 그대로)
        _setTxt("diceBuy" + c + "Txt", T("이벤트로만 획득 가능", "Event Only"));
        const b5 = document.getElementById("diceBuy5Btn");
        if (b5) b5.title = T("이벤트로만 획득 가능", "Event Only");
      } else {
        _setTxt("diceBuy" + c + "Txt", T("구매", "Buy"));
      }
      _setTxt("diceBuy10" + c + "Txt", T("×10", "×10"));
      _setTxt("diceGo" + c + "Btn", T("굴리기", "Roll"));
    });
    _setTxt("diceSelectNote", T("보상 = 주사위 눈의 곱 × 10,000 G\n최대 3개 216만 / 4개 1,296만 / 5개 7,776만 G", "Reward = dice product × 10,000 G\nMax 2.16M / 12.96M / 77.76M G (3–5 dice)"));
    // v556: 🍽️ 오늘 뭐 먹지? 주사위 — 상점 1번째 행
    _setTxt("diceShopNameFood", T("🍽️ 오늘 뭐 먹지? 주사위", "🍽️ Food Dice"));
    _setTxt("diceShopSubFood", T("누구랑 · 뭐 먹지 · 뭐 마시지", "Who · Eat · Drink"));
    _setTxt("diceBuyFoodTxt", T("구매", "Buy"));
    _setTxt("diceBuy10FoodTxt", T("×10", "×10"));
    _setTxt("diceFoodGoBtn", T("굴리기", "Roll"));
    _setTxt("diceShopNameCat", T("고양이 주사위", "Cat Dice"));
    _setTxt("diceShopSubCat", T("🐾×3 고양이 · 🐾×2 츄르", "🐾×3 Cat · 🐾×2 Churu"));
    _setTxt("diceBuyCatTxt", T("구매", "Buy"));
    _setTxt("diceBuy10CatTxt", T("×10", "×10"));
    _setTxt("diceCatGoBtn", T("굴리기", "Roll"));
    // v531: 🐟 물고기 주사위 — 고양이 주사위와 1:1 동일한 문구·룰
    _setTxt("diceShopNameFish", T("물고기 주사위", "Fish Dice"));
    _setTxt("diceShopSubFish", T("🐟×3 물고기 · 🐟×2 한 번 더", "🐟×3 Fish · 🐟×2 Free Roll"));
    _setTxt("diceBuyFishTxt", T("구매", "Buy"));
    _setTxt("diceBuy10FishTxt", T("×10", "×10"));
    _setTxt("diceFishGoBtn", T("굴리기", "Roll"));
    _setTxt("diceRollAllBtn", T("한번에 굴리기", "Roll All")); // v457
    _setAriaLabel("diceSelectCloseBtn", T("닫기", "Close"));
    _setAriaLabel("diceRollCloseBtn", T("닫기", "Close"));
    const s = diceSession;
    if (s) {
      const conf = DICE_MODES[s.count];
      if (s.cat) {
        _setTxt("diceRollTitle", T("🐾 고양이 주사위", "🐾 Cat Dice"));
        _setTxt("diceRollSub", T("🐾×3 고양이 · 🐾×2 츄르", "🐾×3 Cat · 🐾×2 Churu"));
        _setTxt("diceFoot", T("3개 모두 🐾면 랜덤 고양이 1마리! (일반 4.9% · 희귀 0.49%) · 🐾 2개는 츄르 1개", "3 paws = 1 random cat! (Common 4.9% · Rare 0.49%) · 2 paws = 1 Churu"));
      } else if (s.fish) {
        _setTxt("diceRollTitle", T("🐟 물고기 주사위", "🐟 Fish Dice"));
        _setTxt("diceRollSub", T("🐟×3 물고기 · 🐟×2 한 번 더", "🐟×3 Fish · 🐟×2 Free Roll"));
        _setTxt("diceFoot", T("3개 모두 🐟면 랜덤 물고기 1마리! (일반 4.9% · 희귀 0.49%) · 🐟 2개는 한 번 더!", "3 fish = 1 random fish! (Common 4.9% · Rare 0.49%) · 2 fish = 1 free roll!"));
      } else if (s.food) { // v556: 🍽️ 오늘 뭐 먹지? 주사위
        _setTxt("diceRollTitle", T("🍽️ 오늘 뭐 먹지? 주사위", "🍽️ Food Dice"));
        _setTxt("diceRollSub", T("누구랑 · 뭐 먹지 · 뭐 마시지", "Who · What to eat · What to drink"));
        _setTxt("diceFoot", T("🎲 세 개의 주사위가 오늘의 한 끼를 정해 줘요!", "🎲 Three dice decide today's meal!"));
        diceFoodApplyLang(s);
      } else {
        _setTxt("diceRollTitle", T(`황금 주사위 (${s.count}개)`, `Golden Dice (${s.count})`));
        _setTxt("diceRollSub", T("하나씩 굴려서 전부 곱하기!", "Roll one at a time and multiply!"));
        _setTxt("diceFoot", LANG === "en" ? conf.enFoot : conf.foot);
      }
      diceUpdateMainButton();
      updateDiceRerollButton();
      if (s.done && s.batch) diceRenderBatchSummary(s); // v463: ⚡ 전부 돌리기 요약 재렌더(언어 전환)
      if (s.fish) { // v531: 🐟 물고기 주사위 — 결과 문구·결과 카드 언어 전환 재렌더
        if (s.done && !s.batch && s.fishOutcome === "fish") diceRenderFishResult(s); // 이름(현재 언어) 먼저 갱신 → 방정식 문구가 그 이름을 사용
        diceUpdateEquation();
      }
      if (s.done && !s.cat && !s.fish && !s.batch) {
        const cr = document.getElementById("diceCreditMsg");
        if (cr) cr.textContent = s.all6
          ? T(`🎉 잭팟! +${diceFmt(s.reward)} G 지급 완료!`, `🎉 Jackpot! +${diceFmt(s.reward)} G credited!`)
          : T(`+${diceFmt(s.reward)} G 지급 완료!`, `+${diceFmt(s.reward)} G credited!`);
      }
    }
    updateDiceSelectUI();
    updateDiceFreeBadge();
  }

  function openDiceSelectModal() {
    try { refundLegacyDice2(); } catch (e) {} // v556: 상점 열 때마다 구버전 "2개 주사위" 티켓 자동 환불 (14만G×N · 중복 환불 없음)
    applyDiceLang();
    const m = document.getElementById("diceSelectModal");
    if (m) m.classList.add("open");
  }
  function closeDiceSelectModal() {
    const m = document.getElementById("diceSelectModal");
    if (m) m.classList.remove("open");
  }

  function onDiceBuy(count, qty) { // v463: qty(기본 1) — ×10 구매는 qty=10 (정가 × 10 · 할인 없음)
    if (Number(count) === 5) { showToast(T("5개 주사위는 이벤트로만 획득 가능해요!", "5-dice ticket is Event Only!")); return; } // v516: 🎲 5개 주사위 구매 차단 (보유 5개 티켓 굴리기는 그대로)
    const conf = DICE_MODES[count];
    if (!conf) return false;
    const n = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = conf.cost * n;
    if (meta.gold < totalCost) {
      showToast(T(`골드가 부족해요! (${diceFmt(totalCost)} G 필요)`, `Not enough gold! (need ${diceFmt(totalCost)} G)`));
      updateDiceSelectUI();
      return false;
    }
    meta.gold -= totalCost;
    meta.diceTickets = normDiceTickets(meta.diceTickets);
    meta.diceTickets[String(count)] = Math.min(9999, meta.diceTickets[String(count)] + n);
    saveMetaLocal();
    try { pushMetaToCloud(); } catch (e) {}
    updateDiceSelectUI();
    updateDiceFreeBadge();
    return true;
  }
  function onDiceBuy10(count) { return onDiceBuy(count, DICE_BUY10_MULT); }

  function onDiceGo(count) {
    if (diceHeldOf(count) <= 0) {
      showToast(T("보유한 주사위가 없어요! 먼저 구매해 주세요.", "No dice held — buy one first!"));
      updateDiceSelectUI();
      return false;
    }
    closeDiceSelectModal();
    return diceStartSession(count);
  }

  // v456: 🐾 고양이 주사위 — 1~5 주사위처럼 티켓 구매(1만G) / 굴리기 분리 · v463: qty(기본 1) ×10 묶음 구매
  function onDiceBuyCat(qty) {
    const n = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = DICE_CAT_COST * n;
    if (meta.gold < totalCost) {
      showToast(T(`골드가 부족해요! (${diceFmt(totalCost)} G 필요)`, `Not enough gold! (need ${diceFmt(totalCost)} G)`));
      updateDiceSelectUI();
      return false;
    }
    meta.gold -= totalCost;
    meta.diceTickets = normDiceTickets(meta.diceTickets);
    meta.diceTickets.cat = Math.min(9999, meta.diceTickets.cat + n);
    saveMetaLocal();
    try { pushMetaToCloud(); } catch (e) {}
    updateDiceSelectUI();
    updateDiceFreeBadge();
    try { triggerJuice("success", document.getElementById(n > 1 ? "diceBuy10CatBtn" : "diceBuyCatBtn")); } catch (e) {}
    return true;
  }
  function onDiceBuy10Cat() { return onDiceBuyCat(DICE_BUY10_MULT); }
  function diceToastCatNoTicket() {
    showToast(T("고양이 주사위 티켓이 없어요! 먼저 구매해 주세요.", "No Cat Dice tickets! Buy one first."));
    updateDiceSelectUI();
    return false;
  }
  function diceStartCatSession() {
    if (diceSession) diceSession = null;
    diceSession = { count: 3, rolls: [null, null, null], done: false, reward: 0, all6: false, rolling: false, ticketUsed: false, cat: true, catOutcome: "", catId: 0, catName: "", batch: null };
    renderDiceModal();
    return true;
  }
  function onDiceCatGo() {
    if (diceCatHeld() <= 0) return diceToastCatNoTicket();
    closeDiceSelectModal();
    return diceStartCatSession();
  }

  // v531: 🐟 물고기 주사위 — 고양이 주사위와 1:1 동일(티켓 구매 1만G · ×10 10만G · 굴리기 분리 · 주사위 3개 · 6=🐟)
  //   🐟×3 랜덤 물고기 1마리(24종 · v578 21~24번 희귀 4종 10:1 가중치 · 수족관 입주) · 🐟×2 한 번 더 기회(티켓 1장 즉시 환급) · 그 외 꽝
  function onDiceBuyFish(qty) {
    const n = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = DICE_FISH_COST * n;
    if (meta.gold < totalCost) {
      showToast(T(`골드가 부족해요! (${diceFmt(totalCost)} G 필요)`, `Not enough gold! (need ${diceFmt(totalCost)} G)`));
      updateDiceSelectUI();
      return false;
    }
    meta.gold -= totalCost;
    meta.diceTickets = normDiceTickets(meta.diceTickets);
    meta.diceTickets.fish = Math.min(9999, meta.diceTickets.fish + n);
    saveMetaLocal();
    try { pushMetaToCloud(); } catch (e) {}
    updateDiceSelectUI();
    updateDiceFreeBadge();
    try { triggerJuice("success", document.getElementById(n > 1 ? "diceBuy10FishBtn" : "diceBuyFishBtn")); } catch (e) {}
    return true;
  }
  function onDiceBuy10Fish() { return onDiceBuyFish(DICE_BUY10_MULT); }
  function diceToastFishNoTicket() {
    showToast(T("물고기 주사위 티켓이 없어요! 먼저 구매해 주세요.", "No Fish Dice tickets! Buy one first."));
    updateDiceSelectUI();
    return false;
  }
  function diceStartFishSession() {
    if (diceSession) diceSession = null;
    diceSession = { count: 3, rolls: [null, null, null], done: false, reward: 0, all6: false, rolling: false, ticketUsed: false, cat: false, fish: true, fishOutcome: "", fishId: 0, fishName: "", batch: null };
    renderDiceModal();
    return true;
  }
  function onDiceFishGo() {
    if (diceFishHeld() <= 0) return diceToastFishNoTicket();
    closeDiceSelectModal();
    return diceStartFishSession();
  }

  // ============================================================
  // v556: 🍽️ 오늘 뭐 먹지? 주사위 — 티켓 구매(1만G) / ×10(10만G) / 굴리기 (고양이·물고기 주사위 1:1 동일 UX)
  // ============================================================
  function onDiceBuyFood(qty) {
    const n = Math.max(1, Math.floor(Number(qty) || 1));
    const totalCost = DICE_FOOD_COST * n;
    if (meta.gold < totalCost) {
      showToast(T(`골드가 부족해요! (${diceFmt(totalCost)} G 필요)`, `Not enough gold! (need ${diceFmt(totalCost)} G)`));
      updateDiceSelectUI();
      return false;
    }
    meta.gold -= totalCost;
    meta.diceTickets = normDiceTickets(meta.diceTickets);
    meta.diceTickets.food = Math.min(9999, meta.diceTickets.food + n);
    saveMetaLocal();
    try { pushMetaToCloud(); } catch (e) {}
    updateDiceSelectUI();
    updateDiceFreeBadge();
    try { triggerJuice("success", document.getElementById(n > 1 ? "diceBuy10FoodBtn" : "diceBuyFoodBtn")); } catch (e) {}
    return true;
  }
  function onDiceBuy10Food() { return onDiceBuyFood(DICE_BUY10_MULT); }
  function diceToastFoodNoTicket() {
    showToast(T("오늘 뭐 먹지? 주사위 티켓이 없어요! 먼저 구매해 주세요.", "No Food Dice tickets! Buy one first."));
    updateDiceSelectUI();
    return false;
  }
  function diceStartFoodSession() {
    if (diceSession) diceSession = null;
    diceSession = { count: 3, rolls: [null, null, null], done: false, reward: 0, all6: false, rolling: false, ticketUsed: false, cat: false, fish: false, food: true, foodResult: null, foodSentence: "", foodChatSent: false, foodChatBusy: false, batch: null };
    renderDiceModal();
    return true;
  }
  function onDiceFoodGo() {
    if (diceFoodHeld() <= 0) return diceToastFoodNoTicket();
    closeDiceSelectModal();
    return diceStartFoodSession();
  }
  // v560: 💬 채팅에 올리기 하루 3회 제한 (KST 날짜 · localStorage ws_food_chat_daily_v1 · 성공 뒤에만 차감)
  const FOOD_DICE_CHAT_DAILY_LIMIT = 3;
  const FOOD_DICE_CHAT_DAILY_KEY = "ws_food_chat_daily_v1";
  function foodChatDailyLoad() {
    const today = kstDateKey();
    try {
      if (typeof localStorage === "undefined" || !localStorage) return { date: today, count: 0 };
      const raw = localStorage.getItem(FOOD_DICE_CHAT_DAILY_KEY);
      if (!raw) return { date: today, count: 0 };
      const o = JSON.parse(raw);
      if (!o || o.date !== today) return { date: today, count: 0 }; // KST 날짜가 바뀌면 0으로 리셋
      const n = Math.max(0, Math.min(FOOD_DICE_CHAT_DAILY_LIMIT, Math.floor(Number(o.count) || 0)));
      return { date: today, count: n };
    } catch (e) { return { date: today, count: 0 }; }
  }
  function foodChatDailyUsed() { return foodChatDailyLoad().count; }
  function foodChatDailyLeft() { return Math.max(0, FOOD_DICE_CHAT_DAILY_LIMIT - foodChatDailyUsed()); }
  function foodChatDailySave(count) {
    const n = Math.max(0, Math.min(FOOD_DICE_CHAT_DAILY_LIMIT, Math.floor(Number(count) || 0)));
    try {
      if (typeof localStorage !== "undefined" && localStorage) localStorage.setItem(FOOD_DICE_CHAT_DAILY_KEY, JSON.stringify({ date: kstDateKey(), count: n }));
    } catch (e) {}
    return n;
  }
  function foodChatDailyInc() { return foodChatDailySave(foodChatDailyUsed() + 1); }
  function foodChatBtnLabel(s) {
    if (s && s.foodChatSent) return T("✅ 채팅에 올렸어요!", "✅ Posted to Chat!");
    if (foodChatDailyLeft() <= 0) return T(`오늘 채팅 공유 완료 (${FOOD_DICE_CHAT_DAILY_LIMIT}/${FOOD_DICE_CHAT_DAILY_LIMIT})`, `Daily chat limit reached (${FOOD_DICE_CHAT_DAILY_LIMIT}/${FOOD_DICE_CHAT_DAILY_LIMIT})`);
    return T(`💬 채팅에 올리기 (남은 ${foodChatDailyLeft()}/${FOOD_DICE_CHAT_DAILY_LIMIT}회)`, `💬 Post to Chat (${foodChatDailyLeft()}/${FOOD_DICE_CHAT_DAILY_LIMIT} left)`);
  }
  function foodChatBtnDisabled(s) { return !!(s && s.foodChatSent) || foodChatDailyLeft() <= 0; }
  function diceFoodRefreshChatBtn(s) {
    const cb = document.getElementById("diceFoodChatBtn");
    if (!cb) return;
    const sent = !!(s && s.foodChatSent);
    cb.textContent = foodChatBtnLabel(s);
    cb.disabled = sent || foodChatDailyLeft() <= 0;
    cb.classList.toggle("sent", sent);
  }
  // 3개 결과 카드(누구랑 · 뭐 먹지 · 뭐 마시지) 슬롯 갱신 — state: "" | "rolling" | "landed"
  function diceFoodSetSlot(idx, item, state) {
    const emojiEl = document.getElementById("diceFoodEmoji" + idx);
    const textEl = document.getElementById("diceFoodText" + idx);
    const cardEl = document.getElementById("diceFoodCard" + idx);
    // v628: ⚡ 룰렛 틱(55ms)마다 같은 값을 다시 쓰지 않음 — textContent 변경 감지로 불필요한 레이아웃/페인트 제거
    const em = item && item.emoji ? item.emoji : "❓";
    if (emojiEl && emojiEl.textContent !== em) emojiEl.textContent = em;
    if (textEl) {
      const txt = item ? ((LANG === "en") ? (item.en || item.ko) : (item.ko || item.en)) : "???";
      if (textEl.textContent !== txt) textEl.textContent = txt;
      // v560: 긴 이름(편의점 알바생 · 일론 머스크 · 쿠팡 사장님 등)이 카드 밖으로 넘치지 않게 길이에 따라 글자 크기 조절
      textEl.classList.toggle("df-text-sm", txt.length >= 6 && txt.length < 9);
      textEl.classList.toggle("df-text-xs", txt.length >= 9);
    }
    if (cardEl) { cardEl.classList.toggle("rolling", state === "rolling"); cardEl.classList.toggle("landed", state === "landed"); }
  }
  function diceFoodResetStage() {
    for (let i = 0; i < 3; i++) diceFoodSetSlot(i, null, "");
    ["diceFoodSentence", "diceFoodChatBtn", "diceFoodCoupangBtn", "diceFoodAdNote"].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove("show"); });
    const sb = document.getElementById("diceFoodSentence"); if (sb) sb.textContent = "";
    const cb = document.getElementById("diceFoodChatBtn"); if (cb) { cb.disabled = false; cb.classList.remove("sent"); }
    diceFoodApplyLang(null);
  }
  function diceFoodApplyLang(s) {
    _setTxt("diceFoodLbl0", T("누구랑?", "With whom?"));
    _setTxt("diceFoodLbl1", T("뭐 먹지?", "What to eat?"));
    _setTxt("diceFoodLbl2", T("뭐 마시지?", "What to drink?"));
    _setTxt("diceFoodAdNote", T(FOOD_DICE_AD_KO, FOOD_DICE_AD_EN));
    _setTxt("diceFoodCoupangBtn", T("🛒 쿠팡으로 주문하러 가기", "🛒 Order on Coupang"));
    const cb = document.getElementById("diceFoodChatBtn");
    if (cb) { cb.textContent = foodChatBtnLabel(s); cb.disabled = foodChatBtnDisabled(s); cb.classList.toggle("sent", !!(s && s.done && s.foodChatSent)); }
    if (s && s.done && s.foodResult) diceRenderFoodResult(s);
  }
  function diceRenderFoodResult(s) {
    if (!s || !s.foodResult) return;
    const r = s.foodResult;
    diceFoodSetSlot(0, r.who, "landed");
    diceFoodSetSlot(1, r.food, "landed");
    diceFoodSetSlot(2, r.drink, "landed");
    const sent = document.getElementById("diceFoodSentence");
    if (sent) { sent.textContent = foodDiceSentence(r, LANG); sent.classList.add("show"); }
    const cb = document.getElementById("diceFoodChatBtn");
    if (cb) cb.classList.add("show");
    diceFoodRefreshChatBtn(s);
    const cp = document.getElementById("diceFoodCoupangBtn"); if (cp) cp.classList.add("show");
    const an = document.getElementById("diceFoodAdNote"); if (an) an.classList.add("show");
  }
  function diceFinalizeFood(s) {
    if (!s || !s.food) return false;
    s.done = true;
    s.rolling = false;
    s.foodSentence = foodDiceSentence(s.foodResult, LANG);
    s.foodChatSent = false;
    const card = document.getElementById("diceCard");
    diceRenderFoodResult(s);
    diceUpdateMainButton();
    const main = document.getElementById("diceMainBtn"); if (main) main.style.display = "none";
    const after = document.getElementById("diceAfterRow"); if (after) after.classList.add("show");
    updateDiceRerollButton();
    updateDiceSelectUI();
    updateDiceFreeBadge();
    try { casinoSfx.win(); } catch (e) {}
    try { triggerJuice("success", card); } catch (e) {}
    try { publishMinigameLive(); } catch (e) {}
    return true;
  }
  // 룰렛처럼 1 → 2 → 3 순서로 텍스트가 빠르게 돌다가 차례로 멈춤 (애니메이션 중 Math.random 소비 없음 — 결정적 순환)
  function diceFoodRunRoulette(s) {
    const res = s.foodResult;
    const seq = [res.who, res.food, res.drink];
    const pools = [FOOD_DICE_WHO_SPIN, FOOD_DICE_FOODS.concat([FOOD_DICE_STARVE]), FOOD_DICE_DRINKS];
    let idx = 0;
    const startNext = () => {
      if (diceSession !== s) return;
      if (idx >= 3) {
        s.rolling = false;
        const closeX = document.getElementById("diceRollCloseBtn"); if (closeX) closeX.disabled = false;
        diceFinalizeFood(s);
        return;
      }
      const myIdx = idx;
      const pool = pools[myIdx] || [];
      const startAt = Date.now();
      let tick = 0;
      const step = () => {
        if (diceSession !== s) return;
        if (Date.now() - startAt >= FOOD_DICE_SPIN_MS) {
          diceFoodSetSlot(myIdx, seq[myIdx], "landed");
          try { casinoSfx.stop(myIdx); } catch (e) {}
          idx++;
          _diceSpinTimers.push(setTimeout(startNext, FOOD_DICE_GAP_MS));
          return;
        }
        if (pool.length) diceFoodSetSlot(myIdx, pool[(myIdx * 5 + tick) % pool.length], "rolling");
        if (tick % 2 === 0) { try { casinoSfx.spinStep(tick >> 1); } catch (e) {} }
        tick++;
        _diceSpinTimers.push(setTimeout(step, FOOD_DICE_TICK_MS));
      };
      step();
    };
    startNext();
  }
  function diceFoodRoll() {
    const s = diceSession;
    if (!s || !s.food || s.done || s.rolling) return false;
    if (!diceConsumeTicket(s)) return false; // 티켓 1장 차감 + logDiceRoll("food", 1)
    s.rolling = true;
    const closeX = document.getElementById("diceRollCloseBtn"); if (closeX) closeX.disabled = true;
    diceUpdateMainButton();
    try { publishMinigameLive(); } catch (e) {}
    s.foodResult = foodDiceRollAll();
    s.foodSentence = "";
    s.foodChatSent = false;
    ["diceFoodSentence", "diceFoodChatBtn", "diceFoodCoupangBtn", "diceFoodAdNote"].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove("show"); });
    for (let i = 0; i < 3; i++) diceFoodSetSlot(i, null, "rolling");
    diceFoodRunRoulette(s);
    return true;
  }
  // v560: 채팅 전송 성공 시에만 일일 횟수 차감 (실패·레이트리밋·한도 초과는 차감 안 함)
  async function foodDiceCommitChat(s, sender) {
    if (!s || !s.food || !s.done) return false;
    if (s.foodChatSent) { showToast(T("이미 채팅에 올렸어요!", "Already posted to chat!")); return false; }
    if (foodChatDailyLeft() <= 0) {
      showToast(T(`오늘은 이미 ${FOOD_DICE_CHAT_DAILY_LIMIT}번 올렸어요! 내일 다시 올려 보세요`, "You've already posted 3 times today! Try again tomorrow"));
      diceFoodRefreshChatBtn(s);
      return false;
    }
    if (typeof sender !== "function") return false;
    const sentence = foodDiceSentence(s.foodResult, LANG);
    s.foodSentence = sentence;
    const ok = await sender("🍽️ " + sentence);
    if (!ok) { diceFoodRefreshChatBtn(s); return false; } // 실패 → 오늘 횟수 그대로
    s.foodChatSent = true;
    foodChatDailyInc(); // 성공 뒤에만 차감
    diceFoodRefreshChatBtn(s);
    return true;
  }
  async function onDiceFoodChat() {
    const s = diceSession;
    if (!s || !s.food || !s.done) return false;
    if (s.foodChatSent) {
      showToast(T("이미 채팅에 올렸어요!", "Already posted to chat!"));
      return false;
    }
    if (foodChatDailyLeft() <= 0) {
      showToast(T(`오늘은 이미 ${FOOD_DICE_CHAT_DAILY_LIMIT}번 올렸어요! 내일 다시 올려 보세요`, "You've already posted 3 times today! Try again tomorrow"));
      diceFoodRefreshChatBtn(s);
      return false;
    }
    if (s.foodChatBusy) return false;
    const nick = (typeof getPlayerName === "function" && getPlayerName()) ? String(getPlayerName()).trim() : "";
    const guest = (typeof isGuestOrAnonNick === "function") ? isGuestOrAnonNick(nick) : (!nick || nick === "익명");
    if (guest) { try { showToast(T("게스트는 채팅에 Guest로 올라가요!", "Guests post to chat as Guest!")); } catch (e) {} }
    if (typeof sendGlobalChatText !== "function") return false;
    s.foodChatBusy = true;
    try { return await foodDiceCommitChat(s, sendGlobalChatText); }
    finally { s.foodChatBusy = false; }
  }

  function diceBuildGrid(count) {
    const grid = document.getElementById("diceGrid");
    if (!grid) return;
    const isCat = !!(diceSession && (diceSession.cat || diceSession.fish)); // v531: 고양이·물고기 모두 '·' 간격(gap)
    grid.className = "dice-grid layout-" + count;
    grid.innerHTML = "";
    const sep = () => { const sp = document.createElement("span"); sp.className = "dice-xop" + (isCat ? " cat-gap" : ""); sp.textContent = isCat ? "·" : "×"; return sp; };
    const slot = (i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "dice-slot idle disabled"; b.dataset.idx = String(i);
      b.setAttribute("aria-label", T(`주사위 ${i + 1}`, `Die ${i + 1}`));
      b.innerHTML = `<span class="die-wrap"><img class="die-img" src="${diceFaceUrl((i % 6) + 1)}" alt="" draggable="false"><span class="die-q" aria-hidden="true">?</span><span class="die-flash" aria-hidden="true"></span></span><span class="dice-num">?</span>`;
      b.addEventListener("click", () => diceOnSlotTap(i));
      return b;
    };
    const row = (...els) => { const r = document.createElement("div"); r.className = "dice-row"; els.forEach(e => r.appendChild(e)); return r; };
    if (count === 1) {
      grid.appendChild(row(slot(0)));
    } else if (count === 2) {
      grid.appendChild(row(slot(0), sep(), slot(1)));
    } else if (count === 3) {
      grid.appendChild(row(slot(0), sep(), slot(1), sep(), slot(2)));
    } else if (count === 4) {
      grid.appendChild(row(slot(0), sep(), slot(1)));
      grid.appendChild(row(slot(2), sep(), slot(3)));
    } else {
      grid.appendChild(row(slot(0), sep(), slot(1), sep(), slot(2)));
      grid.appendChild(row(slot(3), sep(), slot(4)));
    }
  }

  function diceUpdateSlots() {
    const s = diceSession;
    if (!s) return;
    const slots = document.querySelectorAll("#diceGrid .dice-slot");
    const nextIdx = s.rolls.findIndex(v => v == null);
    slots.forEach((el, i) => {
      if (el.dataset.state === "rolling") return;
      const v = s.rolls[i];
      const desired = v != null ? (v === 6 ? "landed jack" : "landed") : ((i === nextIdx && !s.done) ? "next" : "idle");
      if (el.dataset.state === desired) return;
      el.dataset.state = desired;
      el.classList.remove("idle", "next", "landed", "jack", "rolling", "disabled");
      const img = el.querySelector(".die-img");
      const num = el.querySelector(".dice-num");
      if (v == null) {
        const isNext = desired.startsWith("next");
        el.classList.add(isNext ? "next" : "idle");
        if (!isNext) el.classList.add("disabled");
        if (img) img.src = diceFaceUrl((i % 6) + 1);
        if (num) num.textContent = "?";
      } else {
        el.classList.add("landed");
        if (v === 6) el.classList.add("jack");
        if (img) img.src = diceFaceUrl(v);
        if (num) num.textContent = diceNumLabel(s, v);
      }
    });
  }

  function diceUpdateEquation() {
    const s = diceSession;
    if (!s) return;
    if (s.food) return; // v556: 🍽️ 오늘 뭐 먹지? 주사위 — 문장/카드는 diceRenderFoodResult가 담당
    const top = document.getElementById("diceEqTop");
    const res = document.getElementById("diceEqRes");
    if (s.cat) { // v454: 곱셈 공식 대신 실시간 🐾 카운터 + 결과 문구
      if (s.batch) { // v463: ⚡ 전부 돌리기(고양이) — 최고 한 방(🐾 개수) 기준 요약
        if (top) top.textContent = T(`🎲 ${s.batch.count}회 · 최고 🐾 ${s.batch.bestPaws}`, `${s.batch.count} rolls · Best 🐾 ${s.batch.bestPaws}`);
        if (res) {
          res.textContent = T(`🐾 ${s.batch.catCount} · 🍖 ${s.batch.churu} · 꽝 ${s.batch.miss}`, `🐾 ${s.batch.catCount} · 🍖 ${s.batch.churu} · Miss ${s.batch.miss}`);
          res.classList.toggle("win", s.batch.catCount + s.batch.churu > 0);
        }
        return;
      }
      const paws = s.rolls.filter(v => v === 6).length;
      if (top) top.textContent = `🐾 ${paws} / 3`;
      if (res) {
        if (s.done) {
          res.textContent = s.catOutcome === "cat" ? T(`🎉 ${s.catName} 획득!`, `🎉 Got ${s.catName}!`)
            : s.catOutcome === "churu" ? T("🍖 츄르 1개 획득!", "🍖 Got 1 Churu!")
            : T("아쉬워요… 꽝!", "So close… Miss!");
          res.classList.toggle("win", s.catOutcome === "cat" || s.catOutcome === "churu");
        } else {
          res.textContent = paws >= 2 ? T("🍖 지금도 츄르!", "🍖 Churu secured!")
            : paws === 1 ? T("🐾 하나 더면 츄르!", "🐾 One more for Churu!")
            : T("🐾 3개면 고양이!", "🐾 3 paws for a Cat!");
          res.classList.remove("win");
        }
      }
      return;
    }
    if (s.fish) { // v531: 🐟 물고기 주사위 — 고양이 주사위와 1:1 동일한 카운터·결과 문구(🐟×3 물고기 · 🐟×2 한 번 더 · 꽝)
      if (s.batch) { // ⚡ 전부 돌리기(물고기) — 실제 재굴림 루프 결과 요약
        if (top) top.textContent = T(`🎲 ${s.batch.count}회(재굴림 ${s.batch.rerolls}회)`, `${s.batch.count} rolls (${s.batch.rerolls} free)`);
        if (res) {
          res.textContent = T(`🐟 ${s.batch.fishCount}마리 · 꽝 ${s.batch.miss}회`, `🐟 ${s.batch.fishCount} fish · Miss ${s.batch.miss}`);
          res.classList.toggle("win", s.batch.fishCount > 0);
        }
        return;
      }
      const fins = s.rolls.filter(v => v === 6).length;
      if (top) top.textContent = `🐟 ${fins} / 3`;
      if (res) {
        if (s.done) {
          const fishNm = (s.fishId && typeof FISH_BY_ID !== "undefined" && FISH_BY_ID[s.fishId]) ? fishAqName(FISH_BY_ID[s.fishId]) : s.fishName; // v531: 현재 언어 이름
          res.textContent = s.fishOutcome === "fish" ? T(`🎉 ${fishNm} 획득!`, `🎉 Got ${fishNm}!`)
            : s.fishOutcome === "free" ? T("🐟×2! 물고기 주사위 1번 더!", "🐟×2! 1 Free Fish Roll!")
            : T("아쉬워요… 꽝!", "So close… Miss!");
          res.classList.toggle("win", s.fishOutcome === "fish" || s.fishOutcome === "free");
        } else {
          res.textContent = fins >= 2 ? T("🐟 지금도 한 번 더!", "🐟 Free roll secured!")
            : fins === 1 ? T("🐟 하나 더면 한 번 더!", "🐟 One more for a free roll!")
            : T("🐟 3개면 물고기!", "🐟 3 fish for a Fish!");
          res.classList.remove("win");
        }
      }
      return;
    }
    if (top) {
      const parts = [];
      for (let i = 0; i < s.count; i++) parts.push(s.rolls[i] == null ? "?" : String(s.rolls[i]));
      top.textContent = parts.join(" x ") + " x 10,000";
    }
    if (res) {
      if (s.done) { res.textContent = "= " + diceFmt(s.reward) + " G"; res.classList.add("win"); }
      else { res.textContent = "= ? G"; res.classList.remove("win"); }
    }
  }

  function diceStartSession(count) {
    const conf = DICE_MODES[count];
    if (!conf) return false;
    diceSession = { count, rolls: new Array(count).fill(null), done: false, reward: 0, all6: false, rolling: false, ticketUsed: false, batch: null };
    renderDiceModal();
    return true;
  }

  function renderDiceModal() {
    const s = diceSession;
    if (!s) return;
    const card = document.getElementById("diceCard");
    if (card) { card.dataset.count = String(s.count); card.classList.remove("jackpot"); card.classList.toggle("cat-mode", !!(s.cat || s.fish || s.food)); card.classList.toggle("food-mode", !!s.food); } // v531: 물고기 주사위도 고양이와 동일 네이비+골드 테마(cat-mode) · v556: 오늘 뭐 먹지? 주사위(food-mode)
    const eq = document.getElementById("diceEqPanel"); if (eq) { eq.classList.remove("jack", "pop"); eq.classList.toggle("cat", !!(s.cat || s.fish || s.food)); }
    const catRes = document.getElementById("diceCatResult"); if (catRes) catRes.classList.remove("show");
    if (s.cat || s.fish) {
      const cimg = document.getElementById("diceCatImg"); if (cimg) { cimg.removeAttribute("src"); cimg.alt = ""; }
      _setTxt("diceCatName", ""); _setTxt("diceCatSub", "");
    }
    const cr = document.getElementById("diceCreditMsg"); if (cr) { cr.classList.remove("show", "jack"); cr.textContent = ""; }
    diceClearBatchSummary(); // v463: ⚡ 전부 돌리기 결과 요약 초기화
    const after = document.getElementById("diceAfterRow"); if (after) after.classList.remove("show", "single");
    const main = document.getElementById("diceMainBtn"); if (main) main.style.display = "";
    const closeX = document.getElementById("diceRollCloseBtn"); if (closeX) closeX.disabled = false;
    const burst = document.getElementById("diceBurst"); if (burst) burst.innerHTML = "";
    diceFoodResetStage(); // v556: 🍽️ 오늘 뭐 먹지? 주사위 무대·문장·버튼 초기화 (비-food 모드에서도 잔상 제거)
    if (!s.food) {
      diceBuildGrid(s.count);
      diceUpdateSlots();
    }
    diceUpdateEquation();
    diceClearSpinTimers();
    if (s.cat) {
      _setTxt("diceRollTitle", T("🐾 고양이 주사위", "🐾 Cat Dice"));
      _setTxt("diceRollSub", T("🐾×3 고양이 · 🐾×2 츄르", "🐾×3 Cat · 🐾×2 Churu"));
      _setTxt("diceFoot", T("3개 모두 🐾면 랜덤 고양이 1마리! (일반 4.9% · 희귀 0.49%) · 🐾 2개는 츄르 1개", "3 paws = 1 random cat! (Common 4.9% · Rare 0.49%) · 2 paws = 1 Churu"));
    } else if (s.fish) {
      _setTxt("diceRollTitle", T("🐟 물고기 주사위", "🐟 Fish Dice"));
      _setTxt("diceRollSub", T("🐟×3 물고기 · 🐟×2 한 번 더", "🐟×3 Fish · 🐟×2 Free Roll"));
      _setTxt("diceFoot", T("3개 모두 🐟면 랜덤 물고기 1마리! (일반 4.9% · 희귀 0.49%) · 🐟 2개는 한 번 더!", "3 fish = 1 random fish! (Common 4.9% · Rare 0.49%) · 2 fish = 1 free roll!"));
    } else if (s.food) { // v556: 🍽️ 오늘 뭐 먹지? 주사위
      _setTxt("diceRollTitle", T("🍽️ 오늘 뭐 먹지? 주사위", "🍽️ Food Dice"));
      _setTxt("diceRollSub", T("누구랑 · 뭐 먹지 · 뭐 마시지", "Who · What to eat · What to drink"));
      _setTxt("diceFoot", T("🎲 세 개의 주사위가 오늘의 한 끼를 정해 줘요!", "🎲 Three dice decide today's meal!"));
      diceFoodApplyLang(s);
    } else {
      _setTxt("diceRollTitle", T(`황금 주사위 (${s.count}개)`, `Golden Dice (${s.count})`));
      _setTxt("diceRollSub", T("하나씩 굴려서 전부 곱하기!", "Roll one at a time and multiply!"));
      _setTxt("diceFoot", LANG === "en" ? DICE_MODES[s.count].enFoot : DICE_MODES[s.count].foot);
    }
    diceUpdateMainButton();
    const modal = document.getElementById("diceRollModal");
    if (modal) { modal.classList.add("open"); modal.scrollTop = 0; }
    try { publishMinigameLive(); } catch (e) {} // v457: 🎲 주사위 굴리는 중 표시
  }

  function diceOnSlotTap(i) {
    const s = diceSession;
    if (!s || s.done || s.rolling) return;
    const nextIdx = s.rolls.findIndex(v => v == null);
    if (i !== nextIdx) return;
    diceRollNext();
  }

  // v457: 티켓 차감 가드 — 첫 주사위(단일 굴리기 또는 한번에 굴리기)가 시작되는 순간 정확히 1회만 차감
  function diceConsumeTicket(s) {
    if (!s) return false;
    if (s.ticketUsed) return true;
    if (s.cat && diceCatHeld() <= 0) { updateDiceRerollButton(); diceToastCatNoTicket(); return false; } // v456: 🐾 고양이 주사위 티켓 없음
    if (s.fish && diceFishHeld() <= 0) { updateDiceRerollButton(); diceToastFishNoTicket(); return false; } // v531: 🐟 물고기 주사위 티켓 없음
    if (s.food && diceFoodHeld() <= 0) { updateDiceRerollButton(); diceToastFoodNoTicket(); return false; } // v556: 🍽️ 오늘 뭐 먹지? 주사위 티켓 없음
    s.ticketUsed = true;
    meta.diceTickets = normDiceTickets(meta.diceTickets);
    const tkKey = s.cat ? "cat" : (s.fish ? "fish" : (s.food ? "food" : String(s.count))); // v456: 고양이 주사위도 티켓 1개 차감 (골드 직접 차감 없음) · v531: fish · v556: food
    meta.diceTickets[tkKey] = Math.max(0, meta.diceTickets[tkKey] - 1);
    saveMetaLocal();
    try { pushMetaToCloud(); } catch (e) {}
    updateDiceSelectUI();
    updateDiceFreeBadge();
    // v544: 🎲 주사위 굴림 집계 — 티켓 1장 소모 = 실제 굴림 1회분 (diceRollNext · diceRollAll 공통 진입점 · 1회만 집계)
    try { if (typeof logDiceRoll === "function") logDiceRoll(tkKey, 1); } catch (e) {}
    return true;
  }

  function diceRollNext() {
    const s = diceSession;
    if (!s || s.done || s.rolling) return false;
    if (s.food) return false; // v556: 🍽️ 오늘 뭐 먹지? 주사위는 diceFoodRoll() 전용
    const idx = s.rolls.findIndex(v => v == null);
    if (idx < 0) return false;
    // 보유 티켓은 첫 주사위가 굴러가기 시작하는 순간 차감 (중간 새로고침/닫기로 재굽림 방지)
    if (!diceConsumeTicket(s)) return false;
    s.rolling = true;
    const slots = document.querySelectorAll("#diceGrid .dice-slot");
    const el = slots[idx];
    const closeX = document.getElementById("diceRollCloseBtn"); if (closeX) closeX.disabled = true;
    diceUpdateMainButton();
    try { publishMinigameLive(); } catch (e) {} // v457: 주사위 굴리는 중 표시
    if (el) {
      el.classList.remove("idle", "next", "landed", "jack", "disabled");
      el.classList.add("rolling");
      el.dataset.state = "rolling";
      const num = el.querySelector(".dice-num"); if (num) num.textContent = "";
      const img = el.querySelector(".die-img");
      let tick = 0;
      const startAt = Date.now();
      const spin = () => {
        if (diceSession !== s) return;
        const t = Date.now() - startAt;
        if (t >= DICE_ROLL_MS) { diceFinishRoll(idx); return; }
        if (img) img.src = diceRollUrl((tick % 6) + 1);
        if (tick % 2 === 0) { try { casinoSfx.spinStep(tick >> 1); } catch (e) {} }
        tick++;
        _diceSpinTimer = setTimeout(spin, 62);
      };
      spin();
    }
    return true;
  }

  // v457: 🎲 한번에 굴리기 — 남은 주사위를 모두 동시에(0/60/120/180/240ms 스태거 · ~0.9초 내 착지) 굴리고
  //       전부 착지하면 기존 정산(diceFinalize / diceFinalizeCat)을 그대로 호출 (보상 계산 중복 없음)
  const DICE_ALL_STAGGER_MS = 60;
  function diceRollAll() {
    const s = diceSession;
    if (!s || s.done || s.rolling) return false;
    if (s.food) return false; // v556: 🍽️ 오늘 뭐 먹지? 주사위는 한번에 굴리기 없음
    if (s.count < 2) return false;
    const idxs = [];
    for (let i = 0; i < s.count; i++) if (s.rolls[i] == null) idxs.push(i);
    if (!idxs.length) return false;
    if (!diceConsumeTicket(s)) return false;
    s.rolling = true;
    const slots = document.querySelectorAll("#diceGrid .dice-slot");
    const closeX = document.getElementById("diceRollCloseBtn"); if (closeX) closeX.disabled = true;
    diceUpdateMainButton();
    try { publishMinigameLive(); } catch (e) {} // v457
    let pending = idxs.length;
    const finishOne = (idx, val) => {
      if (diceSession !== s) return;
      s.rolls[idx] = val;
      const el = slots[idx];
      if (el) {
        el.classList.remove("rolling", "disabled");
        el.classList.add("landed");
        if (val === 6) el.classList.add("jack");
        el.dataset.state = val === 6 ? "landed jack" : "landed";
        const img = el.querySelector(".die-img"); if (img) img.src = diceFaceUrl(val);
        const num = el.querySelector(".dice-num"); if (num) num.textContent = diceNumLabel(s, val);
      }
      try { casinoSfx.stop(idx); } catch (e) {}
      diceUpdateEquation();
      pending--;
      if (pending <= 0) {
        s.rolling = false;
        if (closeX) closeX.disabled = false;
        if (s.rolls.some(v => v == null)) { diceUpdateSlots(); diceUpdateMainButton(); try { publishMinigameLive(); } catch (e) {} }
        else { diceUpdateMainButton(); diceFinalize(); }
      }
    };
    idxs.forEach((idx, order) => {
      const val = Math.floor(Math.random() * 6) + 1;
      const el = slots[idx];
      if (!el) { finishOne(idx, val); return; }
      el.classList.remove("idle", "next", "landed", "jack", "disabled");
      el.classList.add("rolling");
      el.dataset.state = "rolling";
      const num = el.querySelector(".dice-num"); if (num) num.textContent = "";
      const img = el.querySelector(".die-img");
      const delay = order * DICE_ALL_STAGGER_MS;
      let tick = order * 2;
      const startAt = Date.now() + delay;
      const spin = () => {
        if (diceSession !== s) return;
        const t = Date.now() - startAt;
        if (t >= DICE_ROLL_MS) { finishOne(idx, val); return; }
        if (img) img.src = diceRollUrl((tick % 6) + 1);
        if (tick % 2 === 0) { try { casinoSfx.spinStep(tick >> 1); } catch (e) {} }
        tick++;
        _diceSpinTimer = setTimeout(spin, 62);
      };
      _diceSpinTimers.push(setTimeout(spin, delay));
    });
    return true;
  }

  // ============================================================
  // v463: ⚡ 전부 돌리기 — 보유 티켓(N장 ≥ 2)을 한 번에 전부 굴려 일괄 정산
  // - 황금 주사위: 티켓당 count개(1~5) 독립 균등 1..6 · 보상 = 곱 × 10,000 G (단일 굴리기와 동일 공식)
  // - 고양이 주사위: 티켓당 3개 독립 균등 1..6 (6=🐾) · 🐾×3 랜덤 고양이 1마리 · 🐾×2 츄르 1개 · 그 외 꽝
  // - 티켓 전량 차감 · 골드 합산 1회 지급 · 로컬+클라우드 1회 저장 · 올 6 잭팟은 득템 랭크 1회 기록(스팸 방지)
  // ============================================================
  function diceBatchHeld(s) {
    if (!s) return 0;
    return s.food ? diceFoodHeld() : (s.cat ? diceCatHeld() : (s.fish ? diceFishHeld() : diceHeldOf(s.count)));
  }
  function diceBatchEligible(s) {
    return !!s && !s.done && !s.rolling && !s.ticketUsed && !s.batch && !s.food && s.rolls.every(v => v == null); // v556: 오늘 뭐 먹지? 주사위는 전부 돌리기 제외
  }
  function diceUpdateBatchBtn() {
    const btn = document.getElementById("diceRollHeldAllBtn");
    if (!btn) return;
    const s = diceSession;
    const pristine = diceBatchEligible(s);
    const held = pristine ? diceBatchHeld(s) : 0;
    const show = pristine && held >= 2 && !_diceBatchRolling; // 보유 티켓 2장 이상일 때만 노출
    btn.style.display = show ? "" : "none";
    btn.disabled = !show;
    btn.textContent = LANG === "en" ? `⚡ Roll All Tickets (${held})` : `⚡ 전부 돌리기 (${held}장)`;
  }
  function diceClearBatchSummary() {
    const box = document.getElementById("diceBatchSummary");
    if (box) box.classList.remove("show", "jack", "cat");
  }
  function diceRenderBatchSummary(s) {
    const box = document.getElementById("diceBatchSummary");
    if (!box) return;
    const b = s && s.batch;
    if (!b) { diceClearBatchSummary(); return; }
    const goldRows = document.getElementById("diceBatchGoldRows");
    const catRows = document.getElementById("diceBatchCatRows");
    const fishRows = document.getElementById("diceBatchFishRows"); // v531: 🐟 물고기 주사위 전부 돌리기 요약
    box.classList.add("show");
    box.classList.toggle("cat", b.mode === "cat" || b.mode === "fish");
    box.classList.toggle("jack", (b.mode === "gold" && b.jackpots > 0) || (b.mode === "fish" && b.fishCount > 0));
    _setTxt("diceBatchTitle", T("⚡ 전부 돌리기 결과", "⚡ All-Tickets Roll Result"));
    if (goldRows) goldRows.style.display = b.mode === "gold" ? "" : "none";
    if (catRows) catRows.style.display = b.mode === "cat" ? "" : "none";
    if (fishRows) fishRows.style.display = b.mode === "fish" ? "" : "none";
    if (b.mode === "gold") {
      _setTxt("diceBatchCount", T(`${b.count}회 굴림`, `${b.count} rolls`));
      _setTxt("diceBatchTotalLbl", T("총 획득 골드", "Total Gold"));
      _setTxt("diceBatchTotal", `+${diceFmt(b.total)} G`);
      _setTxt("diceBatchBestLbl", T("최고 한 방", "Best Roll"));
      const bestEl = document.getElementById("diceBatchBestRoll");
      if (bestEl) {
        bestEl.setAttribute("aria-label", b.bestRolls.join(" x "));
        bestEl.innerHTML = b.bestRolls.map(v => `<img class="dbs-die" src="./assets/ws/dice/face_${v}.png?v=${DICE_ASSET_V}" alt="${v}" draggable="false">`).join("<span class=\"dbs-x\">×</span>");
      }
      _setTxt("diceBatchBestG", `+${diceFmt(b.bestReward)} G`);
      const jp = document.getElementById("diceBatchJackpot");
      if (jp) {
        jp.style.display = b.jackpots > 0 ? "" : "none";
        jp.textContent = T(`🎉 올 6 잭팟 ×${b.jackpots}`, `🎉 All-6 Jackpot ×${b.jackpots}`);
      }
    } else if (b.mode === "fish") { // v531: 🐟 물고기 주사위 — N회(재굴림 K회) · 물고기 M마리 · 꽝 L회 + 획득 물고기 칩
      _setTxt("diceBatchCount", "");
      _setTxt("diceBatchFishLine", T(`${b.count}회(재굴림 ${b.rerolls}회) · 물고기 ${b.fishCount}마리 · 꽝 ${b.miss}회`, `${b.count} rolls (${b.rerolls} free) · Fish ${b.fishCount} · Miss ${b.miss}`));
      const listEl = document.getElementById("diceBatchFishList");
      if (listEl) {
        listEl.innerHTML = b.fish.map(f => {
          const def = FISH_BY_ID[f.id] || FISH_LIST[0];
          return `<span class="dbc-chip${f.isNew ? " new" : ""}">🐠 ${escHtml(fishAqName(def))} ×${f.got}${f.isNew ? " <b>NEW</b>" : T(` <i>(보유 ×${f.owned})</i>`, ` <i>(owned ×${f.owned})</i>`)}</span>`;
        }).join("");
        listEl.style.display = b.fish.length ? "" : "none";
      }
    } else {
      _setTxt("diceBatchCount", "");
      _setTxt("diceBatchCatLine", T(`${b.count}회 결과 · 고양이 ${b.catCount}마리 · 츄르 ${b.churu}개 · 꽝 ${b.miss}회`, `${b.count} rolls · Cats ${b.catCount} · Churu ${b.churu} · Miss ${b.miss}`));
      const listEl = document.getElementById("diceBatchCatList");
      if (listEl) {
        listEl.innerHTML = b.cats.map(c => `<span class="dbc-chip${c.isNew ? " new" : ""}">🐱 ${escHtml(c.name)} ×${c.got}${c.isNew ? " <b>NEW</b>" : ` <i>(보유 ×${c.owned})</i>`}</span>`).join("");
        listEl.style.display = b.cats.length ? "" : "none";
      }
    }
  }

  function diceBatchRollGold(s, held) {
    const count = s.count;
    const conf = DICE_MODES[count];
    const N = held;
    let total = 0, bestRolls = null, bestReward = -1, jackpots = 0;
    for (let i = 0; i < N; i++) {
      const rolls = new Array(count);
      let prod = 1;
      for (let d = 0; d < count; d++) { const v = Math.floor(Math.random() * 6) + 1; rolls[d] = v; prod *= v; }
      const reward = prod * 10000;
      total += reward;
      if (reward > bestReward) { bestReward = reward; bestRolls = rolls; }
      if (count >= 3 && rolls.every(v => v === 6)) jackpots++; // v447 규칙: 올 6 잭팟은 3·4·5개 전용
    }
    meta.diceTickets = normDiceTickets(meta.diceTickets);
    const key = String(count);
    meta.diceTickets[key] = Math.max(0, meta.diceTickets[key] - N);
    meta.gold += total;
    // v544: 🎲 전부 돌리기 집계 — 티켓 N장 소모 = N회 굴림
    try { if (typeof logDiceRoll === "function") logDiceRoll(key, N); } catch (e) {}
    s.ticketUsed = true;
    s.done = true;
    s.rolling = false;
    s.rolls = bestRolls.slice();
    s.reward = bestReward;
    s.all6 = jackpots > 0;
    s.batch = { mode: "gold", count: N, total, bestRolls: bestRolls.slice(), bestReward, jackpots };
    saveMetaLocal();
    try { pushMetaToCloud(); } catch (e) {}
    try { syncMetaUI(); } catch (e) {}
    if (jackpots > 0 && conf && conf.lootRank) {
      try { recordLootRank(conf.all6Name, conf.all6Tier, "황금 주사위"); } catch (e) {} // 잭팟 횟수와 무관하게 1회만 기록
      try { casinoSfx.jackpot(); } catch (e) {}
      diceJackpotFx();
    } else {
      try { casinoSfx.win(); } catch (e) {}
    }
    diceUpdateSlots();
    const eq = document.getElementById("diceEqPanel");
    if (eq) {
      eq.classList.toggle("jack", jackpots > 0);
      eq.classList.add("pop");
      setTimeout(() => eq.classList.remove("pop"), 380);
    }
    diceUpdateEquation();
    const cr = document.getElementById("diceCreditMsg");
    if (cr) { cr.classList.remove("show", "jack"); cr.textContent = ""; }
    const main = document.getElementById("diceMainBtn"); if (main) main.style.display = "none";
    const after = document.getElementById("diceAfterRow"); if (after) after.classList.add("show");
    diceRenderBatchSummary(s);
    diceUpdateMainButton();
    updateDiceRerollButton();
    updateDiceFreeBadge();
    updateDiceSelectUI();
    try { triggerJuice(jackpots > 0 ? "bigwin" : "success", document.getElementById("diceCard")); } catch (e) {}
    try { publishMinigameLive(); } catch (e) {}
    return true;
  }

  function diceBatchRollCat(s, held) {
    const N = held;
    const before = {};
    const hits = {};
    let catCount = 0, churu = 0, miss = 0;
    let bestPaws = -1, bestRolls = [1, 1, 1];
    for (let i = 0; i < N; i++) {
      const rolls = [0, 0, 0];
      let paws = 0;
      for (let d = 0; d < 3; d++) { const v = Math.floor(Math.random() * 6) + 1; rolls[d] = v; if (v === 6) paws++; }
      if (paws > bestPaws) { bestPaws = paws; bestRolls = rolls; }
      if (paws === 3) {
        const id = rollWeightedCatId(); // v578: 고양이 21~24번 희귀 4종 10:1 가중치 추첨
        if (before[id] === undefined) before[id] = catCountOf("cat", id);
        addCatOwned("cat", id, 1);
        hits[id] = (hits[id] || 0) + 1;
        catCount++;
      } else if (paws === 2) {
        churu++;
      } else {
        miss++;
      }
    }
    meta.diceTickets = normDiceTickets(meta.diceTickets);
    meta.diceTickets.cat = Math.max(0, meta.diceTickets.cat - N);
    // v544: 🎲 전부 돌리기 집계 — 고양이 티켓 N장 소모 = N회 굴림
    try { if (typeof logDiceRoll === "function") logDiceRoll("cat", N); } catch (e) {}
    if (churu > 0) meta.churu = churuCount() + churu;
    const cats = Object.keys(hits).map(k => {
      const id = Number(k);
      const def = CAT_BY_ID[id] || CAT_LIST[0];
      return { id, name: def.name, got: hits[k], owned: catCountOf("cat", id), isNew: (before[id] || 0) <= 0 };
    }).sort((a, b) => b.got - a.got || a.id - b.id);
    s.ticketUsed = true;
    s.done = true;
    s.rolling = false;
    s.rolls = bestRolls.slice();
    s.all6 = catCount > 0;
    s.catOutcome = "batch";
    s.batch = { mode: "cat", count: N, catCount, churu, miss, cats, bestPaws, bestRolls: bestRolls.slice() };
    saveMetaLocal();
    try { pushMetaToCloud(); } catch (e) {}
    try { syncMetaUI(); } catch (e) {}
    const card = document.getElementById("diceCard");
    if (catCount > 0) {
      try { casinoSfx.jackpot(); } catch (e) {}
      try { sfxCatSuccess(); } catch (e) {}
      diceJackpotFx();
      try { triggerJuice("bigwin", card); } catch (e) {}
    } else if (churu > 0) {
      try { casinoSfx.win(); } catch (e) {}
      try { sfxCatSuccess(); } catch (e) {}
      try { triggerJuice("success", card); } catch (e) {}
    } else {
      try { casinoSfx.miss(); } catch (e) {}
      try { sfxCatSoftFail(); } catch (e) {}
      try { triggerJuice("fail", card); } catch (e) {}
    }
    diceUpdateSlots();
    const eq = document.getElementById("diceEqPanel");
    if (eq) {
      eq.classList.toggle("jack", catCount > 0 || churu > 0);
      eq.classList.add("pop");
      setTimeout(() => eq.classList.remove("pop"), 380);
    }
    diceUpdateEquation();
    const main = document.getElementById("diceMainBtn"); if (main) main.style.display = "none";
    const after = document.getElementById("diceAfterRow"); if (after) after.classList.add("show");
    diceRenderBatchSummary(s);
    diceUpdateMainButton();
    updateDiceRerollButton();
    updateDiceFreeBadge();
    updateDiceSelectUI();
    try { publishMinigameLive(); } catch (e) {}
    return true;
  }

  // v531: 🐟 물고기 주사위 전부 돌리기 — 보유 티켓 전량으로 실제 재굴림 루프 실행
  //   🐟×3 랜덤 물고기 1마리(24종 · v578 21~24번 희귀 4종 10:1 가중치 · 수족관 입주) · 🐟×2 한 번 더(큐 +1회 → 실제 재굴림) · 그 외 꽝
  //   무한 루프 방지 안전 캡 = Math.min(500, held×100) — 캡 도달 시 남은 횟수는 티켓으로 복구(손실 0)
  function diceBatchRollFish(s, held) {
    const before = {};
    const hits = {};
    let fishCount = 0, miss = 0, rerolls = 0, count = 0;
    let bestFins = -1, bestRolls = [1, 1, 1];
    meta.diceTickets = normDiceTickets(meta.diceTickets);
    const startHeld = Math.min(held, meta.diceTickets.fish);
    meta.diceTickets.fish = Math.max(0, meta.diceTickets.fish - startHeld);
    let queue = startHeld; // 남은 굴림 횟수(재굴림 포함)
    const rollCap = Math.min(500, Math.max(10, startHeld * 100));
    while (queue > 0 && count < rollCap) {
      queue--;
      count++;
      const rolls = [0, 0, 0];
      let fins = 0;
      for (let d = 0; d < 3; d++) { const v = Math.floor(Math.random() * 6) + 1; rolls[d] = v; if (v === 6) fins++; }
      if (fins > bestFins) { bestFins = fins; bestRolls = rolls; }
      if (fins === 3) {
        const id = rollWeightedFishId(); // v578: 물고기 21~24번 희귀 4종 10:1 가중치 추첨
        if (before[id] === undefined) before[id] = fishCountOf(id);
        addFishOwned(id, 1);
        hits[id] = (hits[id] || 0) + 1;
        fishCount++;
      } else if (fins === 2) {
        rerolls++;
        queue++; // 한 번 더 기회 — 실제 재굴림
      } else {
        miss++;
      }
    }
    const restored = Math.max(0, queue);
    if (restored > 0) meta.diceTickets.fish = Math.min(9999, meta.diceTickets.fish + restored); // 캡 도달 시 남은 횟수 티켓 복구
    // v544: 🎲 전부 돌리기 집계 — 물고기 주사위는 실제 굴린 횟수(count) 기준 (🐟×2 무료 재굴림으로 늘어난 굴림 포함 · 단일 모드의 티켓 환급 재굴림과 동일한 기준)
    try { if (typeof logDiceRoll === "function") logDiceRoll("fish", count); } catch (e) {}
    const fish = Object.keys(hits).map(k => {
      const id = Number(k);
      const def = FISH_BY_ID[id] || FISH_LIST[0];
      return { id, name: def.name, got: hits[k], owned: fishCountOf(id), isNew: (before[id] || 0) <= 0 };
    }).sort((a, b) => b.got - a.got || a.id - b.id);
    s.ticketUsed = true;
    s.done = true;
    s.rolling = false;
    s.rolls = bestRolls.slice();
    s.all6 = fishCount > 0;
    s.fishOutcome = "batch";
    s.batch = { mode: "fish", count, rerolls, fishCount, miss, fish, bestFins, bestRolls: bestRolls.slice(), restored };
    saveMetaLocal();
    try { pushMetaToCloud(); } catch (e) {}
    try { syncMetaUI(); } catch (e) {}
    if (fishCount > 0) { try { if (typeof pushAquariumSnapshot === "function") pushAquariumSnapshot(true); } catch (e) {} }
    const card = document.getElementById("diceCard");
    if (fishCount > 0) {
      try { casinoSfx.jackpot(); } catch (e) {}
      try { sfxCatSuccess(); } catch (e) {}
      diceJackpotFx();
      try { triggerJuice("bigwin", card); } catch (e) {}
    } else if (rerolls > 0) {
      try { casinoSfx.win(); } catch (e) {}
      try { sfxCatSuccess(); } catch (e) {}
      try { triggerJuice("success", card); } catch (e) {}
    } else {
      try { casinoSfx.miss(); } catch (e) {}
      try { sfxCatSoftFail(); } catch (e) {}
      try { triggerJuice("fail", card); } catch (e) {}
    }
    diceUpdateSlots();
    const eq = document.getElementById("diceEqPanel");
    if (eq) {
      eq.classList.toggle("jack", fishCount > 0 || rerolls > 0);
      eq.classList.add("pop");
      setTimeout(() => eq.classList.remove("pop"), 380);
    }
    diceUpdateEquation();
    const main = document.getElementById("diceMainBtn"); if (main) main.style.display = "none";
    const after = document.getElementById("diceAfterRow"); if (after) after.classList.add("show");
    diceRenderBatchSummary(s);
    diceUpdateMainButton();
    updateDiceRerollButton();
    updateDiceFreeBadge();
    updateDiceSelectUI();
    try { publishMinigameLive(); } catch (e) {}
    return true;
  }

  function diceRollHeldAll() { // v463: ⚡ 전부 돌리기 진입점 (동기 일괄 처리 · 중복 탭 가드)
    if (_diceBatchRolling) return false;
    const s = diceSession;
    if (!s || !diceBatchEligible(s)) return false;
    const held = diceBatchHeld(s);
    if (held < 2) return false;
    _diceBatchRolling = true;
    try {
      return s.cat ? diceBatchRollCat(s, held) : (s.fish ? diceBatchRollFish(s, held) : diceBatchRollGold(s, held));
    } finally {
      _diceBatchRolling = false;
      diceUpdateBatchBtn();
    }
  }

  function diceFinishRoll(idx) {
    const s = diceSession;
    if (!s) return;
    clearTimeout(_diceSpinTimer); _diceSpinTimer = 0;
    const val = Math.floor(Math.random() * 6) + 1;
    s.rolls[idx] = val;
    const slots = document.querySelectorAll("#diceGrid .dice-slot");
    const el = slots[idx];
    if (el) {
      el.classList.remove("rolling", "disabled");
      el.classList.add("landed");
      if (val === 6) el.classList.add("jack");
      el.dataset.state = val === 6 ? "landed jack" : "landed";
      const img = el.querySelector(".die-img"); if (img) img.src = diceFaceUrl(val);
      const num = el.querySelector(".dice-num"); if (num) num.textContent = diceNumLabel(s, val);
    }
    try { casinoSfx.stop(idx); } catch (e) {}
    s.rolling = false;
    const closeX = document.getElementById("diceRollCloseBtn"); if (closeX) closeX.disabled = false;
    diceUpdateEquation();
    const remains = s.rolls.findIndex(v => v == null);
    if (remains >= 0) {
      diceUpdateSlots();
      diceUpdateMainButton();
      try { publishMinigameLive(); } catch (e) {} // v457
    } else {
      diceFinalize();
    }
  }

  function diceJackpotFx() {
    const card = document.getElementById("diceCard");
    if (card) {
      card.classList.remove("jackpot");
      void card.offsetWidth;
      card.classList.add("jackpot");
      setTimeout(() => { if (card) card.classList.remove("jackpot"); }, 1000);
    }
    const burst = document.getElementById("diceBurst");
    if (burst) {
      burst.innerHTML = "";
      for (let i = 0; i < 22; i++) {
        const sp = document.createElement("span");
        sp.className = "dice-spark";
        const ang = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.4;
        const dist = 90 + Math.random() * 110;
        sp.style.setProperty("--dx", Math.round(Math.cos(ang) * dist) + "px");
        sp.style.setProperty("--dy", Math.round(Math.sin(ang) * dist - 20) + "px");
        sp.style.animationDelay = (Math.random() * 0.12).toFixed(2) + "s";
        const sz = 4 + Math.floor(Math.random() * 5);
        sp.style.width = sz + "px"; sp.style.height = sz + "px";
        burst.appendChild(sp);
      }
      setTimeout(() => { if (burst) burst.innerHTML = ""; }, 1150);
    }
  }

  // v454: 🐾 고양이 주사위 정산 — 🐾×3 랜덤 고양이 1마리(v578 21~24번 희귀 4종 10:1 가중치) · 🐾×2 츄르 1개 · 그 외 꽝 (황금 주사위 골드 보상·득템 랭킹 없음)
  function diceFinalizeCat(s) {
    const paws = s.rolls.filter(v => v === 6).length;
    s.done = true;
    s.all6 = paws === 3;
    const card = document.getElementById("diceCard");
    if (paws === 3) {
      const id = rollWeightedCatId(); // v578: 고양이 21~24번 희귀 4종 10:1 가중치 추첨
      const def = CAT_BY_ID[id] || CAT_LIST[0];
      addCatOwned("cat", id, 1);
      s.catOutcome = "cat"; s.catId = id; s.catName = def.name;
      saveMetaLocal();
      try { pushMetaToCloud(); } catch (e) {}
      try { syncMetaUI(); } catch (e) {}
      const img = document.getElementById("diceCatImg");
      if (img) { img.src = catSpriteUrl(id); img.alt = def.name; }
      _setTxt("diceCatName", def.name);
      _setTxt("diceCatSub", T(`🎉 임시보호소에 입주! (보유 ×${catCountOf("cat", id)})`, `🎉 Moved into the shelter! (owned ×${catCountOf("cat", id)})`));
      const catRes = document.getElementById("diceCatResult"); if (catRes) catRes.classList.add("show");
      try { casinoSfx.jackpot(); } catch (e) {}
      try { sfxCatSuccess(); } catch (e) {}
      diceJackpotFx();
      try { triggerJuice("bigwin", card); } catch (e) {}
    } else if (paws === 2) {
      s.catOutcome = "churu";
      meta.churu = churuCount() + 1;
      saveMetaLocal();
      try { pushMetaToCloud(); } catch (e) {}
      try { syncMetaUI(); } catch (e) {}
      try { casinoSfx.win(); } catch (e) {}
      try { sfxCatSuccess(); } catch (e) {}
      try { triggerJuice("success", card); } catch (e) {}
    } else {
      s.catOutcome = "miss";
      try { casinoSfx.miss(); } catch (e) {}
      try { sfxCatSoftFail(); } catch (e) {}
      try { triggerJuice("fail", card); } catch (e) {}
    }
    diceUpdateSlots();
    const eq = document.getElementById("diceEqPanel");
    if (eq) {
      eq.classList.toggle("jack", paws >= 2);
      eq.classList.add("pop");
      setTimeout(() => eq.classList.remove("pop"), 380);
    }
    diceUpdateEquation();
    const main = document.getElementById("diceMainBtn");
    if (main) main.style.display = "none";
    const after = document.getElementById("diceAfterRow");
    if (after) after.classList.add("show");
    updateDiceRerollButton();
    updateDiceSelectUI();
    try { publishMinigameLive(); } catch (e) {} // v457: 주사위 완료 상태 표시
  }

  // v531: 🐟 물고기 주사위 결과 카드(물고기 스프라이트 + 이름 + 🎉 수족관에 입주! (보유 ×N)) — KO/EN 재렌더에도 사용
  function diceRenderFishResult(s) {
    if (!s) return;
    const id = Math.max(1, Math.min(AQ_FISH_MAX, Math.floor(Number(s.fishId) || 1)));
    const def = FISH_BY_ID[id] || FISH_LIST[0];
    const nm = fishAqName(def);
    s.fishName = nm;
    const img = document.getElementById("diceCatImg");
    if (img) { img.src = fishSpriteUrl(id); img.alt = nm; }
    _setTxt("diceCatName", nm);
    _setTxt("diceCatSub", T(`🎉 수족관에 입주! (보유 ×${fishCountOf(id)})`, `🎉 Moved into your aquarium! (owned ×${fishCountOf(id)})`));
    const catRes = document.getElementById("diceCatResult"); if (catRes) catRes.classList.add("show");
  }

  // v531: 🐟 물고기 주사위 정산 — 고양이 주사위 1:1 동일 룰
  //   🐟×3 랜덤 물고기 1마리(24종 · v578 21~24번 희귀 4종 10:1 가중치 · 등급 없음 · addFishOwned → 수족관 입주) · 🐟×2 한 번 더 기회(티켓 1장 즉시 환급) · 그 외 꽝
  function diceFinalizeFish(s) {
    const fins = s.rolls.filter(v => v === 6).length;
    s.done = true;
    s.all6 = fins === 3;
    const card = document.getElementById("diceCard");
    if (fins === 3) {
      const id = rollWeightedFishId(); // v578: 물고기 21~24번 희귀 4종 10:1 가중치 추첨
      const def = FISH_BY_ID[id] || FISH_LIST[0];
      addFishOwned(id, 1);
      s.fishOutcome = "fish"; s.fishId = id; s.fishName = fishAqName(def);
      saveMetaLocal();
      try { pushMetaToCloud(); } catch (e) {}
      try { syncMetaUI(); } catch (e) {}
      try { if (typeof pushAquariumSnapshot === "function") pushAquariumSnapshot(true); } catch (e) {}
      diceRenderFishResult(s);
      try { casinoSfx.jackpot(); } catch (e) {}
      try { sfxCatSuccess(); } catch (e) {}
      diceJackpotFx();
      try { triggerJuice("bigwin", card); } catch (e) {}
    } else if (fins === 2) {
      s.fishOutcome = "free";
      meta.diceTickets = normDiceTickets(meta.diceTickets);
      meta.diceTickets.fish = Math.min(9999, meta.diceTickets.fish + 1); // 한 번 더 기회 — 티켓 1장 즉시 환급
      saveMetaLocal();
      try { pushMetaToCloud(); } catch (e) {}
      try { syncMetaUI(); } catch (e) {}
      try { casinoSfx.win(); } catch (e) {}
      try { sfxCatSuccess(); } catch (e) {}
      try { triggerJuice("success", card); } catch (e) {}
    } else {
      s.fishOutcome = "miss";
      try { casinoSfx.miss(); } catch (e) {}
      try { sfxCatSoftFail(); } catch (e) {}
      try { triggerJuice("fail", card); } catch (e) {}
    }
    diceUpdateSlots();
    const eq = document.getElementById("diceEqPanel");
    if (eq) {
      eq.classList.toggle("jack", fins >= 2);
      eq.classList.add("pop");
      setTimeout(() => eq.classList.remove("pop"), 380);
    }
    diceUpdateEquation();
    const main = document.getElementById("diceMainBtn");
    if (main) main.style.display = "none";
    const after = document.getElementById("diceAfterRow");
    if (after) after.classList.add("show");
    updateDiceRerollButton();
    updateDiceFreeBadge();
    updateDiceSelectUI();
    try { publishMinigameLive(); } catch (e) {} // v457: 주사위 완료 상태 표시
  }

  function diceFinalize() {
    const s = diceSession;
    if (!s || s.done) return;
    if (s.cat) { diceFinalizeCat(s); return; }
    if (s.fish) { diceFinalizeFish(s); return; } // v531: 🐟 물고기 주사위 정산
    if (s.food) { diceFinalizeFood(s); return; } // v556: 🍽️ 오늘 뭐 먹지? 주사위 정산
    s.done = true;
    const prod = s.rolls.reduce((a, b) => a * b, 1);
    s.reward = prod * 10000;
    // v447: 잭팟 연출·득템 랭크는 3/4/5개 전용 (1·2개는 6이 나와도 잭팟 아님)
    s.all6 = s.count >= 3 && s.rolls.every(v => v === 6);
    meta.gold += s.reward;
    saveMetaLocal();
    try { pushMetaToCloud(); } catch (e) {}
    try { syncMetaUI(); } catch (e) {}
    const conf = DICE_MODES[s.count];
    if (s.all6 && conf && conf.lootRank) {
      try { recordLootRank(conf.all6Name, conf.all6Tier, "황금 주사위"); } catch (e) {}
      try { casinoSfx.jackpot(); } catch (e) {}
      diceJackpotFx();
    } else {
      try { casinoSfx.win(); } catch (e) {}
    }
    diceUpdateSlots();
    const eq = document.getElementById("diceEqPanel");
    if (eq) {
      if (s.all6) eq.classList.add("jack");
      eq.classList.add("pop");
      setTimeout(() => eq.classList.remove("pop"), 380);
    }
    diceUpdateEquation();
    const cr = document.getElementById("diceCreditMsg");
    if (cr) {
      cr.classList.toggle("jack", s.all6);
      cr.textContent = s.all6
        ? T(`🎉 잭팟! +${diceFmt(s.reward)} G 지급 완료!`, `🎉 Jackpot! +${diceFmt(s.reward)} G credited!`)
        : T(`+${diceFmt(s.reward)} G 지급 완료!`, `+${diceFmt(s.reward)} G credited!`);
      cr.classList.add("show");
    }
    const main = document.getElementById("diceMainBtn");
    if (main) main.style.display = "none";
    const after = document.getElementById("diceAfterRow");
    if (after) after.classList.add("show");
    updateDiceRerollButton();
    updateDiceFreeBadge();
    updateDiceSelectUI();
    try { publishMinigameLive(); } catch (e) {} // v457: 주사위 완료 상태 표시
  }

  function closeDiceRollModal() {
    const s = diceSession;
    if (s && s.rolling) return false; // 650ms 스핀 중에는 닫기 불가
    if (s) {
      if (s.done) diceSession = null; // 보상은 이미 지급 완료 — 다음 🎲 클릭 시 상점으로
      else if (s.rolls.every(v => v == null)) diceSession = null; // 아직 한 번도 안 굴림 → 티켓 미차감, 세션 폐기
      // 부분 진행(≥1개 굴림) 세션은 메모리에 유지 → 🎲 버튼으로 이어서 굴리기
    }
    clearTimeout(_diceSpinTimer); _diceSpinTimer = 0;
    diceClearSpinTimers();
    const modal = document.getElementById("diceRollModal");
    if (modal) modal.classList.remove("open");
    const card = document.getElementById("diceCard"); if (card) card.classList.remove("jackpot");
    updateDiceFreeBadge();
    try { clearLivePresence(["dice"]); } catch (e) {} // v457: 주사위 닫기 → 실시간 플레이중 정리
    return true;
  }

  function onOpenDiceBtnClick() {
    if (diceSession && !diceSession.done) { renderDiceModal(); return; } // 진행 중이면 상점 건너뛰고 이어서
    if (diceSession && diceSession.done) diceSession = null;
    openDiceSelectModal();
  }

  function onDiceReroll() {
    const s = diceSession;
    if (!s || !s.done || s.rolling) return false;
    if (s.cat || s.fish || s.food) { // v456: 🐾 고양이 주사위 · v531: 🐟 물고기 주사위 · v556: 🍽️ 오늘 뭐 먹지? 주사위 — 보유 티켓으로 바로 다시 굴리기 · 0개면 상점으로
      const heldNow = s.food ? diceFoodHeld() : (s.fish ? diceFishHeld() : diceCatHeld());
      if (heldNow <= 0) {
        diceSession = null;
        const modal = document.getElementById("diceRollModal");
        if (modal) modal.classList.remove("open");
        const card = document.getElementById("diceCard"); if (card) card.classList.remove("jackpot");
        openDiceSelectModal();
        return false;
      }
      const wasFood = !!s.food, wasFish = !!s.fish;
      diceSession = null;
      return wasFood ? diceStartFoodSession() : (wasFish ? diceStartFishSession() : diceStartCatSession());
    }
    const count = s.count;
    if (diceHeldOf(count) <= 0) { updateDiceRerollButton(); return false; }
    diceSession = null;
    return diceStartSession(count);
  }

  function maybeAutoShowDice() {
    // v448: 당일 첫 로비 접속 → 3개 주사위 1개를 '📬 우편함'으로 발송 (직접 지급 금지 · 수동 받기)
    // — meta.diceDate 를 먼저 저장해 하루 1회만 지급 · 굴리기는 🎲 버튼 → 상점 모달에서만.
    try {
      const gate = document.getElementById("loginGateScreen");
      if (gate && gate.classList.contains("open")) return false; // 로그인 게이트 위에는 절대 표시 안 함
      const ts = document.getElementById("titleScreen");
      if (!ts || !ts.classList.contains("open")) return false;
      const today = kstDateKey();
      if ((meta.diceDate || "") === today) return false; // 이미 오늘 지급 완료
      if (_diceNoticeShownDate === today) return false; // 세션 내 1회
      _diceNoticeShownDate = today;
      meta.diceDate = today;
      saveMetaLocal();
      try { pushMetaToCloud(); } catch (e) {}
      try {
        mailboxEnqueue({
          title: "일일 출석 보상",
          msg: "오늘 첫접속 3개주사위 1개 지급!",
          gold: 0,
          skinTickets: 0,
          diceTickets: { "3": 1 },
          ts: Date.now(),
        });
      } catch (e) {}
      if (typeof showToast === "function") showToast(T("📬 우편함에 오늘의 3주사위 1개가 도착했어요!", "📬 Today's 3-Dice is in your mailbox!"));
      updateMailboxBadge();
      updateDiceFreeBadge();
      updateDiceSelectUI();
      return true;
    } catch (e) { return false; }
  }
  function closeDiceNoticeModal() {
    const m = document.getElementById("diceNoticeModal");
    if (m) m.classList.remove("open");
    updateDiceFreeBadge();
  }

  (function bindDiceV445() {
    if (typeof document === "undefined" || !document.addEventListener) return;
    const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
    on("openDiceBtn", "click", onOpenDiceBtnClick);
    on("diceNoticeOkBtn", "click", closeDiceNoticeModal);
    on("diceSelectCloseBtn", "click", closeDiceSelectModal);
    on("diceRollCloseBtn", "click", closeDiceRollModal);
    on("diceCloseBtn", "click", closeDiceRollModal);
    on("diceMainBtn", "click", () => { if (diceSession && !diceSession.done && !diceSession.rolling) { if (diceSession.food) diceFoodRoll(); else diceRollNext(); } }); // v556: food는 룰렛 굴리기
    on("diceRollAllBtn", "click", () => { if (diceSession && !diceSession.done && !diceSession.rolling) diceRollAll(); }); // v457
    on("diceRerollBtn", "click", onDiceReroll);
    on("diceBuyCatBtn", "click", () => onDiceBuyCat(1));
    on("diceBuy10CatBtn", "click", onDiceBuy10Cat); // v463: ×10 구매
    on("diceCatGoBtn", "click", onDiceCatGo);
    on("diceBuyFishBtn", "click", () => onDiceBuyFish(1)); // v531: 🐟 물고기 주사위
    on("diceBuy10FishBtn", "click", onDiceBuy10Fish);
    on("diceFishGoBtn", "click", onDiceFishGo);
    on("diceBuyFoodBtn", "click", () => onDiceBuyFood(1)); // v556: 🍽️ 오늘 뭐 먹지? 주사위
    on("diceBuy10FoodBtn", "click", onDiceBuy10Food);
    on("diceFoodGoBtn", "click", onDiceFoodGo);
    on("diceFoodChatBtn", "click", () => { onDiceFoodChat(); }); // v556: 결과 문장 채팅에 올리기 (굴림당 1회)
    on("diceFoodCoupangBtn", "click", () => { try { if (typeof trackBtnClick === "function") trackBtnClick("coupang_food_dice"); } catch (e) {} }); // v556: 쿠팡 링크 클릭 집계 (별도 키)
    on("diceRollHeldAllBtn", "click", () => { if (diceSession && !diceSession.done && !diceSession.rolling) diceRollHeldAll(); }); // v463: ⚡ 전부 돌리기
    DICE_COUNTS.forEach(c => {
      on("diceBuy" + c + "Btn", "click", () => onDiceBuy(c));
      on("diceBuy10" + c + "Btn", "click", () => onDiceBuy10(c)); // v463: ×10 구매
      on("diceGo" + c + "Btn", "click", () => onDiceGo(c));
    });
    const noticeModal = document.getElementById("diceNoticeModal");
    if (noticeModal) noticeModal.addEventListener("click", (e) => { if (e.target === noticeModal) closeDiceNoticeModal(); });
    const rollModal = document.getElementById("diceRollModal");
    if (rollModal) rollModal.addEventListener("click", (e) => { if (e.target === rollModal) closeDiceRollModal(); });
    const selModal = document.getElementById("diceSelectModal");
    if (selModal) selModal.addEventListener("click", (e) => { if (e.target === selModal) closeDiceSelectModal(); });
  })();
  updateDiceFreeBadge();

  // ============================================================
  // v453: ⚔️ 1:1 실시간 대전 공통 엔진 + 1번 타자 🎲 파이브 다이스
  // - 랜덤 매칭 대기열: /pvp_queue/fivedice/{stake}/{myId}  ({ id, nick, ts, roomId } · 3초 하트비트 · 15초 stale 무시)
  // - 대전방: /pvp_rooms/{roomId}  (p1/p2 주사위·곱·lastBeat · deadline 30초 · winner · chat)
  // - 판돈 10만 / 50만 / 100만G · 승자 = round(판돈 × 2 × 0.99) (수수료 1%) · 무승부 전액 환불 (수수료 0)
  // - 에스크로/정산은 방당 정확히 1회 (_pvpEscrowRoomId / _pvpSettledRoomId 가드 · sessionStorage 복원)
  // ============================================================
  const PVP_FB_BASE = "https://wizard-survivor-4ad0b-default-rtdb.asia-southeast1.firebasedatabase.app";
  const PVP_FEE_RATE = 0.01; // v456: 대전 수수료 10% → 1% (유저 골드 소각 완화)
  const PVP_STAKES = [100000, 500000, 1000000];
  const PVP_STAKE_META = {
    100000: { ko: "10만G", en: "100K G", winKo: "19.8만G", winEn: "198K G" },
    500000: { ko: "50만G", en: "500K G", winKo: "99만G", winEn: "990K G" },
    1000000: { ko: "100만G", en: "1M G", winKo: "198만G", winEn: "1.98M G" },
  };
  const PVP_QUEUE_HB_MS = 3000;
  const PVP_QUEUE_STALE_MS = 15000;
  const PVP_POLL_MS = 1000;
  const PVP_ROOM_POLL_MS = 800; // v457: 대전방 실시간 공개 폴링 (0.8초)
  const PVP_DIE_ROLL_MS = 550;  // v457: 주사위 1개 굴림 애니메이션 (~0.55초)
  const PVP_ROOM_MS = 30000;
  const PVP_PEER_TIMEOUT_MS = 20000;
  const PVP_CHAT_KEEP = 30;
  const PVP_ESCROW_KEY = "ws_pvp_escrow_room";
  const PVP_SETTLED_KEY = "ws_pvp_settled_room";

  let _pvpEscrowRoomId = "";
  let _pvpSettledRoomId = "";
  try { _pvpEscrowRoomId = sessionStorage.getItem(PVP_ESCROW_KEY) || ""; } catch (e) {}
  try { _pvpSettledRoomId = sessionStorage.getItem(PVP_SETTLED_KEY) || ""; } catch (e) {}

  let pvp = null; // 진행 중인 파이브 다이스 세션 상태 (없으면 null)
  let pvpTickTimer = 0;

  function pvpNewState() {
    return {
      phase: "idle", // idle | searching | room | result
      stake: 0, myId: "", myNick: "", roomId: "", mySlot: "",
      room: null, searchStart: 0,
      pollTimer: 0, hbTimer: 0, beatTimer: 0, queuePromise: null,
      qBusy: false, rBusy: false,
      rolling: false, myDice: null, myRolled: false,
      myRolling: [false, false, false, false, false], // v457: 슬롯별 스핀 잠금 (중복 탭 방지)
      oppDiceShown: [null, null, null, null, null], oppAnimating: false, oppShownSig: "",
      saveChain: null, // v457: 슬롯 PATCH 직렬화
      result: null, chatSig: "", chatCount: 0,
    };
  }
  function pvpClearTimers(s) {
    if (!s) return;
    if (s.pollTimer) { clearInterval(s.pollTimer); s.pollTimer = 0; }
    if (s.hbTimer) { clearInterval(s.hbTimer); s.hbTimer = 0; }
    if (s.beatTimer) { clearInterval(s.beatTimer); s.beatTimer = 0; }
  }
  function pvpStopTick() { if (pvpTickTimer) { clearInterval(pvpTickTimer); pvpTickTimer = 0; } }

  async function pvpFb(method, path, body) {
    const opt = { method, cache: "no-store" };
    if (body !== undefined) { opt.headers = { "Content-Type": "application/json" }; opt.body = JSON.stringify(body); }
    const res = await fetch(PVP_FB_BASE + path + ".json", opt);
    if (!res.ok) throw new Error("pvp fb " + res.status);
    const txt = await res.text();
    if (!txt) return null;
    try { return JSON.parse(txt); } catch (e) { return null; }
  }

  function pvpStakeLabel(stake, isWin) {
    const m = PVP_STAKE_META[Number(stake)] || {};
    if (LANG === "en") return (isWin ? m.winEn : m.en) || (Math.round(Number(stake) || 0).toLocaleString() + " G");
    return (isWin ? m.winKo : m.ko) || (Math.round(Number(stake) || 0).toLocaleString() + "G");
  }
  function pvpPayout(stake) { return Math.round(Number(stake) * 2 * (1 - PVP_FEE_RATE)); } // v456: 10만→198,000 / 50만→990,000 / 100만→1,980,000
  function pvpGoldFmt(n) { return Math.floor(Number(n) || 0).toLocaleString(); }

  function pvpBuildMyIdentity() {
    const nick = (typeof getPlayerName === "function" && getPlayerName() ? String(getPlayerName()).trim() : "") || "Guest";
    // 매칭 시도마다 고유 id — 같은 닉네임·게스트 두 탭도 서로 매칭 가능 (호스트 판정: 더 작은 id)
    const myId = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    return { nick, myId };
  }

  // ---------- 로비 (판돈 선택 + 랜덤 매칭) ----------
  function openPvpLobby() {
    if (!pvp) pvp = pvpNewState();
    const m = document.getElementById("pvpLobbyModal");
    if (m) m.classList.add("open");
    pvpRenderLobby();
    try { pvpLobbyChatActivate(); } catch (e) {} // v459: 매칭 대기 중 내장 전체 채팅 활성화 (기존 전역 채팅 캐시·동기화 재사용)
    try { startPvpModalRefresh(); refreshPvpQueue(false); } catch (e) {} // v455: 판돈별 대기자 칩 갱신
  }
  function closePvpLobby() {
    if (pvp && pvp.phase === "searching") pvpCancelSearch(true); // 대기열 원소 정리 · 골드 차감 없음
    const m = document.getElementById("pvpLobbyModal");
    if (m) m.classList.remove("open");
    try { pvpLobbyChatDeactivate(); } catch (e) {} // v459: 내장 채팅 갱신·렌더 정리 (남는 타이머 없음)
    try { stopPvpModalRefreshIfIdle(); } catch (e) {} // v455: 3초 갱신 정지
  }

  function pvpRenderLobby() {
    const s = pvp;
    const searching = !!(s && s.phase === "searching");
    const goldEl = document.getElementById("pvpLobbyGold");
    if (goldEl) goldEl.textContent = pvpGoldFmt(meta.gold);
    const list = document.getElementById("pvpStakeList");
    if (list) list.style.display = searching ? "none" : "";
    const box = document.getElementById("pvpSearchingBox");
    if (box) box.classList.toggle("show", searching);
    if (searching) {
      const sub = document.getElementById("pvpSearchingSub");
      if (sub) sub.textContent = T(`판돈 ${pvpStakeLabel(s.stake, false)} · 승자 ${pvpStakeLabel(s.stake, true)}`, `Stake ${pvpStakeLabel(s.stake, false)} · Winner ${pvpStakeLabel(s.stake, true)}`);
    }
    PVP_STAKES.forEach((st) => {
      const btn = document.getElementById("pvpStake" + st);
      if (!btn) return;
      const locked = (Number(meta.gold) || 0) < st;
      btn.classList.toggle("locked", locked);
      btn.dataset.locked = locked ? "1" : "0"; // 클릭 시 토스트 안내 — 실제 클릭은 막지 않는다
    });
  }

  function pvpOnStake(stake) {
    const s = pvp;
    if (!s || s.phase !== "idle") return false;
    stake = Number(stake);
    if (PVP_STAKES.indexOf(stake) === -1) return false;
    meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0));
    if (meta.gold < stake) {
      showToast(T("골드가 부족해요!", "Not enough gold!"));
      pvpRenderLobby();
      return false;
    }
    pvpStartSearch(stake);
    return true;
  }

  async function pvpStartSearch(stake) {
    if (pvp) pvpClearTimers(pvp);
    const s = pvpNewState();
    pvp = s;
    const idt = pvpBuildMyIdentity();
    s.phase = "searching"; s.stake = stake; s.myId = idt.myId; s.myNick = idt.nick; s.searchStart = Date.now();
    pvpRenderLobby();
    s.queuePromise = pvpFb("PUT", `/pvp_queue/fivedice/${stake}/${s.myId}`, { id: s.myId, nick: s.myNick, ts: Date.now(), roomId: null });
    try {
      await s.queuePromise;
    } catch (e) {
      if (pvp === s) { s.phase = "idle"; pvpRenderLobby(); showToast(T("매칭 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.", "Couldn't reach the match server. Try again.")); }
      return;
    }
    if (pvp !== s || s.phase !== "searching") return; // 그 사이 취소됨
    try { refreshPvpQueue(true); } catch (e) {} // v453: · 대전대기 Z 즉시 갱신 (v455: 공유 캐시)
    s.hbTimer = setInterval(() => { pvpQueueHeartbeat(s); }, PVP_QUEUE_HB_MS);
    s.pollTimer = setInterval(() => { pvpPoll(s); }, PVP_POLL_MS);
    pvpPoll(s);
  }

  async function pvpQueueHeartbeat(s) {
    if (!s || pvp !== s || s.phase !== "searching") return;
    try { await pvpFb("PATCH", `/pvp_queue/fivedice/${s.stake}/${s.myId}`, { ts: Date.now() }); } catch (e) {}
  }

  async function pvpCancelSearch(silent) {
    const s = pvp;
    if (!s || s.phase !== "searching") return false;
    const stake = s.stake, myId = s.myId;
    s.phase = "idle"; // 즉시 폴링 중단
    if (s.hbTimer) { clearInterval(s.hbTimer); s.hbTimer = 0; }
    if (s.pollTimer) { clearInterval(s.pollTimer); s.pollTimer = 0; }
    if (s.queuePromise) { try { await s.queuePromise; } catch (e) {} }
    try { await pvpFb("DELETE", `/pvp_queue/fivedice/${stake}/${myId}`); } catch (e) {}
    try { refreshPvpQueue(true); } catch (e) {}
    if (pvp === s && !silent) pvpRenderLobby();
    return true;
  }

  async function pvpPoll(s) {
    if (!s || pvp !== s) return;
    if (s.phase === "searching") return pvpPollQueue(s);
    if (s.phase === "room") return pvpPollRoom(s);
  }

  // ---------- 랜덤 매칭 폴링 (1초) ----------
  async function pvpPollQueue(s) {
    if (s.qBusy) return;
    s.qBusy = true;
    try {
      // 1) 호스트가 내 대기열 원소에 roomId 를 기록했는지 확인
      let mine = null;
      try { mine = await pvpFb("GET", `/pvp_queue/fivedice/${s.stake}/${s.myId}`); } catch (e) {}
      if (pvp !== s || s.phase !== "searching") return;
      if (mine && mine.roomId) { pvpJoinRoom(s, mine.roomId); return; }
      // 2) 대기 중인 상대 탐색 — 가장 오래 기다린 유효 상대 (id 다름 · roomId 없음 · 15초 미만)
      let all = null;
      try { all = await pvpFb("GET", `/pvp_queue/fivedice/${s.stake}`); } catch (e) {}
      if (pvp !== s || s.phase !== "searching" || !all || typeof all !== "object") return;
      const now = Date.now();
      const peers = [];
      Object.keys(all).forEach((k) => {
        const p = all[k];
        if (!p || typeof p !== "object") return;
        const pid = String(p.id || k);
        if (pid === s.myId) return;
        if (p.roomId) return;
        if (now - Number(p.ts || 0) >= PVP_QUEUE_STALE_MS) return;
        peers.push({ id: pid, nick: String(p.nick || "Guest").slice(0, 12), ts: Number(p.ts || 0) });
      });
      if (!peers.length) return;
      peers.sort((a, b) => a.ts - b.ts);
      const peer = peers[0];
      if (!(s.myId < peer.id)) return; // 결정적 호스트: 더 작은 id 가 방 생성 (상대는 roomId 발견으로 합류)
      // 호스트: /pvp_rooms/{roomId} 생성 → 양쪽 대기열에 roomId 기록
      const roomId = `fd_${s.stake}_${s.myId}_${peer.id}`;
      const t = Date.now();
      const room = {
        game: "fivedice", stake: s.stake, status: "playing", createdAt: t, deadline: t + PVP_ROOM_MS,
        p1: { id: s.myId, nick: s.myNick, dice: null, product: null, rolledCount: 0, rolledAt: null, lastBeat: t },
        p2: { id: peer.id, nick: peer.nick, dice: null, product: null, rolledCount: 0, rolledAt: null, lastBeat: t },
        winner: null, chat: {},
      };
      try {
        await pvpFb("PUT", `/pvp_rooms/${roomId}`, room);
        await Promise.all([
          pvpFb("PATCH", `/pvp_queue/fivedice/${s.stake}/${s.myId}`, { roomId }),
          pvpFb("PATCH", `/pvp_queue/fivedice/${s.stake}/${peer.id}`, { roomId }),
        ]);
      } catch (e) { return; }
      if (pvp !== s || s.phase !== "searching") {
        // 방 생성 도중 취소됨 → 이번 매칭 무효 처리 (양쪽 대기열 정리 · 방은 무승부 마감)
        try { await pvpFb("PATCH", `/pvp_rooms/${roomId}`, { winner: "draw", status: "finished" }); } catch (e) {}
        try { await pvpFb("DELETE", `/pvp_queue/fivedice/${s.stake}/${s.myId}`); } catch (e) {}
        try { await pvpFb("DELETE", `/pvp_queue/fivedice/${s.stake}/${peer.id}`); } catch (e) {}
        return;
      }
      pvpJoinRoom(s, roomId, room);
    } finally {
      s.qBusy = false;
    }
  }

  // ---------- 대전방 합류 ----------
  async function pvpJoinRoom(s, roomId, presetRoom) {
    if (!s || pvp !== s) return;
    if (s.phase === "room" && s.roomId === roomId) return;
    if (s.hbTimer) { clearInterval(s.hbTimer); s.hbTimer = 0; }
    s.phase = "room";
    s.roomId = roomId;
    s.room = presetRoom || null;
    s.mySlot = "";
    s.myDice = [null, null, null, null, null]; s.myRolling = [false, false, false, false, false]; s.myRolled = false; s.rolling = false; s.result = null;
    s.oppShownSig = ""; s.oppAnimating = false; s.oppDiceShown = [null, null, null, null, null]; s.chatSig = ""; s.chatCount = 0;
    s.saveChain = Promise.resolve();
    const lm = document.getElementById("pvpLobbyModal"); if (lm) lm.classList.remove("open");
    try { pvpLobbyChatDeactivate(); } catch (e) {} // v459: 로비 → 대전방 전환 시 내장 전체 채팅 갱신·렌더 중단
    const rm = document.getElementById("pvpRoomModal"); if (rm) { rm.classList.add("open"); rm.scrollTop = 0; }
    try { stopPvpModalRefreshIfIdle(); } catch (e) {} // v455: 로비 닫힘 → 3초 갱신 정지
    pvpBuildRoomDice();
    pvpRenderMyDice(s);
    pvpRenderAction(s, s.room || { stake: s.stake, p1: {}, p2: {} });
    try { publishMinigameLive(); } catch (e) {} // v457: ⚔️ 1:1 대전중 표시
    // 매칭 완료 — 내 대기열 원소 삭제
    try { pvpFb("DELETE", `/pvp_queue/fivedice/${s.stake}/${s.myId}`).catch(() => {}); } catch (e) {}
    try { refreshPvpQueue(true); } catch (e) {} // v453: · 대전대기 Z 즉시 갱신 (v455: 공유 캐시)
    if (!s.room) {
      try { s.room = await pvpFb("GET", `/pvp_rooms/${roomId}`); } catch (e) {}
      if (pvp !== s || s.phase !== "room") return;
    }
    // v460: 📊 1:1 대전 집계 — 매칭된 방 입장 시 참가자당 1회 (같은 방 재진입·새로고침 중복 방지 · 같은 상대 재대전은 room.createdAt 이 달라 새로 집계)
    try {
      const _pvpCountKey = roomId + "#" + ((s.room && s.room.createdAt) || 0);
      let _pvpCounted = window._pvpCountedRoomId || "";
      try { _pvpCounted = _pvpCounted || sessionStorage.getItem("ws_pvp_counted_room") || ""; } catch (e) {}
      if (_pvpCounted !== _pvpCountKey) {
        window._pvpCountedRoomId = _pvpCountKey;
        try { sessionStorage.setItem("ws_pvp_counted_room", _pvpCountKey); } catch (e) {}
        bumpPlayCount("pvp");
      }
    } catch (e) {}
    if (s.room) pvpHandleRoom(s, s.room);
    if (s.pollTimer) { clearInterval(s.pollTimer); s.pollTimer = 0; }
    s.pollTimer = setInterval(() => { pvpPoll(s); }, PVP_ROOM_POLL_MS); // v457: 대전방은 800ms 고속 폴링 (상대 주사위 실시간 공개)
    if (!s.beatTimer) s.beatTimer = setInterval(() => { pvpHeartbeat(s); }, 2500);
    pvpStartTick(s);
    pvpRenderRoom(s, s.room || { stake: s.stake, p1: {}, p2: {} });
    pvpPollRoom(s);
  }

  async function pvpHeartbeat(s) {
    if (!s || pvp !== s || s.phase !== "room" || !s.roomId || !s.mySlot) return;
    try { await pvpFb("PATCH", `/pvp_rooms/${s.roomId}/${s.mySlot}`, { lastBeat: Date.now() }); } catch (e) {}
  }

  async function pvpPollRoom(s) {
    if (!s || pvp !== s || s.phase !== "room" || !s.roomId) return;
    if (s.rBusy) return;
    s.rBusy = true;
    try {
      let room = null;
      try { room = await pvpFb("GET", `/pvp_rooms/${s.roomId}`); } catch (e) {}
      if (pvp !== s || s.phase !== "room" || !room) return;
      pvpHandleRoom(s, room);
    } finally {
      s.rBusy = false;
    }
  }

  function pvpHandleRoom(s, room) {
    if (!s || pvp !== s || !room || typeof room !== "object") return;
    s.room = room;
    const p1 = room.p1 || {}, p2 = room.p2 || {};
    if (!s.mySlot) {
      if (p1.id === s.myId) s.mySlot = "p1";
      else if (p2.id === s.myId) s.mySlot = "p2";
    }
    if (!s.mySlot) return;
    // 에스크로: status === "playing" 방에 처음 들어오면 판돈 즉시 차감 (방당 1회 · _pvpEscrowRoomId 가드)
    if (room.status === "playing" && _pvpEscrowRoomId !== s.roomId) pvpEscrow(s, room);
    // 새로고침/재진입으로 내가 굴린 값이 방에 이미 있으면 동기화 (v457: 부분 굴림도 슬롯별로 병합)
    const mine = room[s.mySlot] || {};
    const md = pvpNormDice(mine.dice);
    if (md.some(v => v != null)) {
      if (!s.myDice) s.myDice = [null, null, null, null, null];
      for (let i = 0; i < 5; i++) {
        if (!s.myRolling[i] && md[i] != null) s.myDice[i] = md[i];
      }
    }
    s.myRolled = !!(s.myDice && s.myDice.every(v => v != null));
    if (_pvpSettledRoomId !== s.roomId) pvpTryResolve(s, room);
    pvpRenderRoom(s, room);
  }

  function pvpEscrow(s, room) {
    _pvpEscrowRoomId = s.roomId;
    try { sessionStorage.setItem(PVP_ESCROW_KEY, s.roomId); } catch (e) {}
    const stake = Number(room.stake) || s.stake;
    meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0) - stake);
    saveMetaLocal();
    try { Promise.resolve(pushMetaToCloud()).catch(() => {}); } catch (e) {}
    try { syncMetaUI(); } catch (e) {}
    try { pvpFb("DELETE", `/pvp_queue/fivedice/${s.stake}/${s.myId}`).catch(() => {}); } catch (e) {}
    pvpRenderLobby();
  }

  function pvpSettle(s, outcome) {
    if (!s || _pvpSettledRoomId === s.roomId) return;
    _pvpSettledRoomId = s.roomId;
    try { sessionStorage.setItem(PVP_SETTLED_KEY, s.roomId); } catch (e) {}
    const stake = Number(s.room && s.room.stake) || s.stake;
    const escrowed = (_pvpEscrowRoomId === s.roomId);
    let delta = 0;
    if (escrowed) {
      if (outcome === "win") delta = pvpPayout(stake); // 2×판돈×0.99 → 19.8만 / 99만 / 198만G
      else if (outcome === "draw") delta = stake;       // 무승부 전액 환불 (수수료 0)
    }
    if (delta > 0) {
      meta.gold = Math.max(0, Math.floor(Number(meta.gold) || 0)) + delta;
      saveMetaLocal();
      try { Promise.resolve(pushMetaToCloud()).catch(() => {}); } catch (e) {}
      try { syncMetaUI(); } catch (e) {}
    }
    s.result = { outcome, stake, delta };
    s.phase = "result";
    if (s.pollTimer) { clearInterval(s.pollTimer); s.pollTimer = 0; }
    if (s.beatTimer) { clearInterval(s.beatTimer); s.beatTimer = 0; }
    pvpStopTick();
    try {
      if (outcome === "lose") { if (casinoSfx && casinoSfx.miss) casinoSfx.miss(); }
      else if (casinoSfx && casinoSfx.win) casinoSfx.win();
    } catch (e) {}
    pvpRenderLobby();
    try { publishMinigameLive(); } catch (e) {} // v457: 대전 결과 상태로 presence 갱신
  }

  // v457: 방에 저장된 주사위(배열/객체 · 슬롯별 PATCH로 일부만 있어도 OK) → 길이 5 배열 (미굴림은 null)
  function pvpNormDice(raw) {
    const out = [null, null, null, null, null];
    if (!raw || typeof raw !== "object") return out;
    for (let i = 0; i < 5; i++) {
      const v = raw[i];
      if (v != null && v !== "") {
        const n = Math.floor(Number(v));
        if (Number.isFinite(n) && n >= 1) out[i] = Math.max(1, Math.min(6, n));
      }
    }
    return out;
  }
  // v457: 슬롯 상태 — 굴린 주사위들의 곱(부분 곱) · 굴린 개수 · 5개 완료 여부 (양쪽 클라이언트 동일 계산)
  function pvpSlotInfo(o) {
    o = o || {};
    const dice = pvpNormDice(o.dice);
    const rolled = dice.filter(v => v != null);
    const rolledCount = rolled.length;
    const product = rolledCount > 0 ? rolled.reduce((a, b) => a * b, 1) : null;
    return { dice, rolledCount, product, done: rolledCount >= 5 };
  }
  function pvpFinalProduct(info) { return info && info.rolledCount > 0 ? info.product : 0; }

  function pvpTryResolve(s, room) {
    if (!s || pvp !== s || s.phase !== "room") return;
    const mySlot = s.mySlot; if (!mySlot) return;
    const oppSlot = mySlot === "p1" ? "p2" : "p1";
    // 1) 방에 winner 가 이미 기록됨 (기권 · 시간초과 · 상대가 기록)
    if (room.winner === "p1" || room.winner === "p2" || room.winner === "draw") {
      pvpSettle(s, room.winner === "draw" ? "draw" : (room.winner === mySlot ? "win" : "lose"));
      return;
    }
    const me = pvpSlotInfo(room[mySlot]);
    const opp = pvpSlotInfo(room[oppSlot]);
    // 2) 양쪽 다 5개 완료 → 곱 비교 (같으면 무승부)
    if (me.done && opp.done) {
      const w = me.product > opp.product ? mySlot : (opp.product > me.product ? oppSlot : "draw");
      pvpSettle(s, w === "draw" ? "draw" : (w === mySlot ? "win" : "lose"));
      pvpWriteFinished(s, room, w);
      return;
    }
    // 3) 30초 마감 / 상대 20초 무응답 → 결정적 판정 (양쪽 모두 같은 방 상태로 계산해 항상 일치)
    const now = Date.now();
    const deadline = Number(room.deadline) || ((Number(room.createdAt) || 0) + PVP_ROOM_MS);
    const oppBeat = Number(room[oppSlot] && room[oppSlot].lastBeat) || Number(room.createdAt) || 0;
    const oppSilent = (now - oppBeat) > PVP_PEER_TIMEOUT_MS;
    const expired = now >= deadline;
    if (!expired && !(oppSilent && me.done && !opp.done)) return;
    let w;
    if (expired) {
      // 마감 시: 굴린 게 있으면 부분 곱, 없으면 0 — 둘 다 안 굴렸으면 무승부 전액 환불
      const a = pvpFinalProduct(me), b = pvpFinalProduct(opp);
      w = a > b ? mySlot : (b > a ? oppSlot : "draw");
    } else {
      w = mySlot; // 상대가 20초째 응답 없음 + 나는 5개 완료
    }
    pvpSettle(s, w === "draw" ? "draw" : (w === mySlot ? "win" : "lose"));
    pvpWriteFinished(s, room, w);
  }

  function pvpWriteFinished(s, room, w) {
    if (room && room.status === "finished" && room.winner === w) return;
    try { pvpFb("PATCH", `/pvp_rooms/${s.roomId}`, { winner: w, status: "finished" }).catch(() => {}); } catch (e) {}
  }

  // ---------- 주사위 렌더링 (황금 픽셀 주사위 3+2 · assets/ws/dice) ----------
  // v457: 내 주사위 5개는 각각 탭 가능 (data-idx 0..4) · 상대 주사위는 상대가 굴릴 때마다 슬롯별 실시간 공개
  function pvpDiceRowsHtml(mine) {
    let idx = 0;
    const d = () => {
      const i = idx++;
      const aria = mine ? ` role="button" tabindex="0" aria-label="${escHtml(T(`주사위 ${i + 1} 굴리기`, `Roll die ${i + 1}`))}"` : "";
      return `<div class="pvp-die idle" data-idx="${i}"${aria}><span class="pvp-die-wrap"><img class="pvp-die-img" src="${diceFaceUrl(1)}" alt="" draggable="false" /><span class="pvp-die-q" aria-hidden="true">?</span><span class="pvp-die-flash" aria-hidden="true"></span></span><span class="pvp-die-num">?</span></div>`;
    };
    const x = `<span class="pvp-x" aria-hidden="true">×</span>`;
    return `<div class="pvp-drow">${d()}${x}${d()}${x}${d()}</div><div class="pvp-drow">${d()}${x}${d()}</div>`;
  }
  function pvpBuildRoomDice() {
    const my = document.getElementById("pvpMyDice"); if (my) my.innerHTML = pvpDiceRowsHtml(true);
    const opp = document.getElementById("pvpOppDice"); if (opp) opp.innerHTML = pvpDiceRowsHtml(false);
  }
  function pvpSetDiceIdle(box) {
    if (!box) return;
    box.querySelectorAll(".pvp-die").forEach((el, i) => {
      el.classList.remove("rolling", "landed", "ready", "reveal-pop"); el.classList.add("idle"); el.dataset.pstate = "idle";
      const img = el.querySelector(".pvp-die-img"); if (img) img.src = diceFaceUrl((i % 6) + 1);
      const q = el.querySelector(".pvp-die-q"); if (q) q.style.display = "";
      const num = el.querySelector(".pvp-die-num"); if (num) num.textContent = "?";
    });
  }
  // v457: 슬롯 1개 스핀 애니메이션 (~0.55초) → 착지
  function pvpAnimateSingleDie(container, i, val, ms) {
    return new Promise((resolve) => {
      const el = container ? container.querySelectorAll(".pvp-die")[i] : null;
      if (!el) { resolve(); return; }
      const img = el.querySelector(".pvp-die-img");
      const num = el.querySelector(".pvp-die-num");
      const q = el.querySelector(".pvp-die-q");
      el.classList.remove("idle", "landed", "ready", "reveal-pop");
      el.classList.add("rolling");
      el.dataset.pstate = "rolling";
      if (q) q.style.display = "none";
      if (num) num.textContent = "";
      let tick = i * 2;
      const spin = setInterval(() => {
        if (img) img.src = diceRollUrl((tick % 6) + 1);
        if (tick % 2 === 0) { try { casinoSfx.spinStep(tick >> 1); } catch (e) {} }
        tick++;
      }, 62);
      setTimeout(() => {
        clearInterval(spin);
        el.classList.remove("rolling");
        el.classList.add("landed");
        el.dataset.pstate = "landed";
        if (img) img.src = diceFaceUrl(val);
        if (num) num.textContent = String(val);
        try { casinoSfx.stop(i); } catch (e) {}
        resolve();
      }, Math.max(0, Number(ms) || PVP_DIE_ROLL_MS));
    });
  }

  function pvpRenderMyDice(s) {
    const box = document.getElementById("pvpMyDice");
    if (!box) return;
    if (!box.querySelector(".pvp-die")) box.innerHTML = pvpDiceRowsHtml(true);
    if (!s.myDice) s.myDice = [null, null, null, null, null];
    if (!s.myRolling) s.myRolling = [false, false, false, false, false];
    const frozen = !!(s.result || (s.room && s.room.status === "finished"));
    box.querySelectorAll(".pvp-die").forEach((el, i) => {
      if (s.myRolling[i]) return; // 스핀 중 — 애니메이션 유지
      const v = s.myDice[i];
      const want = v != null ? "landed" : (frozen ? "idle" : "ready");
      if (el.dataset.pstate === want) return;
      el.classList.remove("idle", "ready", "landed", "rolling", "reveal-pop");
      el.classList.add(want);
      el.dataset.pstate = want;
      const img = el.querySelector(".pvp-die-img");
      const q = el.querySelector(".pvp-die-q");
      const num = el.querySelector(".pvp-die-num");
      if (v != null) {
        if (img) img.src = diceFaceUrl(v);
        if (q) q.style.display = "none";
        if (num) num.textContent = String(v);
      } else {
        if (img) img.src = diceFaceUrl((i % 6) + 1);
        if (q) q.style.display = "";
        if (num) num.textContent = "?";
      }
    });
  }
  // v457: 상대 주사위 — 상대가 하나 굴릴 때마다 그 슬롯만 ? → 실제 눈으로 팝 공개
  function pvpRenderOpp(s, opp) {
    const box = document.getElementById("pvpOppDice");
    if (!box) return;
    if (!box.querySelector(".pvp-die")) box.innerHTML = pvpDiceRowsHtml(false);
    const dice = pvpNormDice(opp && opp.dice);
    const prev = s.oppDiceShown || [null, null, null, null, null];
    box.querySelectorAll(".pvp-die").forEach((el, i) => {
      const v = dice[i];
      const want = v != null ? "landed" : "idle";
      if (el.dataset.pstate === want) return;
      const freshReveal = v != null && prev[i] == null;
      el.classList.remove("idle", "ready", "landed", "rolling", "reveal-pop");
      el.classList.add(want);
      el.dataset.pstate = want;
      const img = el.querySelector(".pvp-die-img");
      const q = el.querySelector(".pvp-die-q");
      const num = el.querySelector(".pvp-die-num");
      if (v != null) {
        if (img) img.src = diceFaceUrl(v);
        if (q) q.style.display = "none";
        if (num) num.textContent = String(v);
        if (freshReveal) {
          void el.offsetWidth;
          el.classList.add("reveal-pop");
          setTimeout(() => { try { el.classList.remove("reveal-pop"); } catch (e) {} }, 440);
        }
      } else {
        if (img) img.src = diceFaceUrl((i % 6) + 1);
        if (q) q.style.display = "";
        if (num) num.textContent = "?";
      }
    });
    s.oppDiceShown = dice.slice();
    s.oppShownSig = dice.map(v => v == null ? "" : v).join(",");
  }
  // v457: 실시간 부분 곱 (예: 3 × ? × ? × 6 × ? = 18 · 2/5)
  function pvpRenderProd(id, dice, placeholder) {
    const el = document.getElementById(id);
    if (!el) return;
    const arr = Array.isArray(dice) ? dice.slice(0, 5) : [null, null, null, null, null];
    while (arr.length < 5) arr.push(null);
    const rolled = arr.filter(v => v != null);
    if (!rolled.length) {
      el.textContent = placeholder;
      el.classList.remove("show");
      return;
    }
    const prod = rolled.reduce((a, b) => a * b, 1);
    el.textContent = `${arr.map(v => v == null ? "?" : String(v)).join(" × ")} = ${prod.toLocaleString()} · ${rolled.length}/5`;
    el.classList.add("show");
  }

  function pvpRenderRoom(s, room) {
    if (!s || pvp !== s || !room) return;
    const mySlot = s.mySlot;
    if (!mySlot) return;
    const oppSlot = mySlot === "p1" ? "p2" : "p1";
    const me = room[mySlot] || {};
    const opp = room[oppSlot] || {};
    const stake = Number(room.stake) || s.stake;
    const chip = document.getElementById("pvpRoomStakeChip");
    if (chip) chip.textContent = T(`판돈 ${pvpStakeLabel(stake, false)} · 승자 ${pvpStakeLabel(stake, true)}`, `Stake ${pvpStakeLabel(stake, false)} · Winner ${pvpStakeLabel(stake, true)}`);
    const myNickEl = document.getElementById("pvpMyNick"); if (myNickEl) myNickEl.textContent = me.nick || s.myNick || "-";
    const oppNickEl = document.getElementById("pvpOppNick"); if (oppNickEl) oppNickEl.textContent = opp.nick || "???";
    pvpRenderMyDice(s);
    pvpRenderProd("pvpMyProd", s.myDice || [null, null, null, null, null], "? × ? × ? × ? × ? = ???");
    pvpRenderOpp(s, opp);
    pvpRenderProd("pvpOppProd", pvpNormDice(opp.dice), "???");
    pvpRenderAction(s, room);
    pvpRenderChat(s, room);
    pvpTick(s);
  }

  function pvpRenderAction(s, room) {
    const rollBtn = document.getElementById("pvpRollBtn");
    const waitTxt = document.getElementById("pvpWaitTxt");
    const hint = document.getElementById("pvpTapHint");
    const resultEl = document.getElementById("pvpResultBanner");
    const btns = document.getElementById("pvpResultBtns");
    const res = s.result;
    if (res) {
      if (rollBtn) { rollBtn.style.display = "none"; rollBtn.disabled = true; }
      if (waitTxt) waitTxt.textContent = "";
      if (hint) hint.style.display = "none";
      if (btns) btns.classList.add("show");
      if (resultEl) {
        const cls = res.outcome === "win" ? "win" : res.outcome === "lose" ? "lose" : "draw";
        const main = res.outcome === "win"
          ? T(`🏆 승리! +${pvpGoldFmt(res.delta)}G`, `🏆 Victory! +${pvpGoldFmt(res.delta)}G`)
          : res.outcome === "lose"
            ? T(`😢 패배… -${pvpGoldFmt(res.stake)}G`, `😢 Defeat… -${pvpGoldFmt(res.stake)}G`)
            : T(`🤝 무승부! 전액 환불 (+${pvpGoldFmt(res.delta)}G)`, `🤝 Draw! Full refund (+${pvpGoldFmt(res.delta)}G)`);
        const sub = res.outcome === "win"
          ? T("수수료 1% 차감", "1% fee deducted")
          : res.outcome === "lose"
            ? T("판돈이 차감되었어요", "Stake lost")
            : T("수수료 없음", "No fee");
        resultEl.className = "pvp-result show " + cls;
        resultEl.innerHTML = `<div class="pvp-result-main">${escHtml(main)}</div><div class="pvp-result-sub">${escHtml(sub)}</div>`;
      }
      return;
    }
    if (btns) btns.classList.remove("show");
    if (resultEl) { resultEl.className = "pvp-result"; resultEl.innerHTML = ""; }
    const mySlot = s.mySlot || "p1";
    const oppSlot = mySlot === "p1" ? "p2" : "p1";
    const opp = (room && room[oppSlot]) || {};
    const oppCnt = pvpNormDice(opp.dice).filter(v => v != null).length;
    const myCnt = (s.myDice || []).filter(v => v != null).length;
    const myDone = myCnt >= 5;
    const oppDone = oppCnt >= 5;
    if (hint) {
      hint.style.display = myDone ? "none" : "";
      hint.textContent = T("주사위를 하나씩 눌러 굴리세요", "Tap each die to roll");
    }
    if (waitTxt) {
      if (s.rolling) waitTxt.textContent = "";
      else if (myDone && !oppDone) waitTxt.textContent = T("상대 차례 기다리는 중", "Waiting for opponent…");
      else if (!myDone && oppDone) waitTxt.textContent = T("상대가 먼저 끝냈어요!", "Opponent already finished!");
      else waitTxt.textContent = "";
    }
    if (rollBtn) {
      rollBtn.style.display = "";
      if (s.rolling) { rollBtn.disabled = true; rollBtn.textContent = T("굴리는 중...", "Rolling..."); }
      else if (myDone) { rollBtn.disabled = true; rollBtn.textContent = T("상대를 기다리는 중...", "Waiting for opponent..."); }
      else { rollBtn.disabled = false; rollBtn.textContent = T("남은 주사위 한번에 굴리기", "Roll Remaining"); }
    }
  }

  // ---------- 30초 타이머 ----------
  function pvpStartTick(s) {
    pvpStopTick();
    pvpTickTimer = setInterval(() => { pvpTick(s); }, 200);
    pvpTick(s);
  }
  function pvpTick(s) {
    if (!s || pvp !== s) return;
    const el = document.getElementById("pvpTimer");
    if (!el) return;
    if (s.phase === "result") { el.textContent = "⏱ 0s"; el.classList.remove("low"); return; }
    const room = s.room;
    const dl = room ? (Number(room.deadline) || ((Number(room.createdAt) || 0) + PVP_ROOM_MS)) : (Date.now() + PVP_ROOM_MS);
    const rem = Math.max(0, Math.ceil((dl - Date.now()) / 1000));
    el.textContent = `⏱ ${rem}s`;
    el.classList.toggle("low", rem <= 10);
  }

  // ---------- 1:1 채팅 (프리셋 멘트칩 없음 · 최근 30개 · /pvp_rooms/{roomId}/chat) ----------
  function pvpRenderChat(s, room) {
    const list = document.getElementById("pvpChatList");
    if (!list) return;
    const chat = (room && room.chat && typeof room.chat === "object") ? room.chat : {};
    const arr = Object.keys(chat).map(k => chat[k]).filter(m => m && typeof m === "object" && m.text != null);
    arr.sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0));
    const last = arr.slice(-PVP_CHAT_KEEP);
    const sig = last.map(m => `${m.ts}|${m.nick}|${m.text}`).join("\n");
    if (sig === s.chatSig) return;
    const nearBottom = (list.scrollHeight - list.scrollTop - list.clientHeight) < 24;
    s.chatSig = sig;
    if (!last.length) {
      list.innerHTML = `<div class="pvp-chat-empty">${escHtml(T("메시지를 보내 보세요", "Say hi!"))}</div>`;
    } else {
      list.innerHTML = last.map((m) => {
        const mine = String(m.nick || "") === String(s.myNick || "");
        return `<div class="pvp-chat-msg${mine ? " mine" : ""}"><b>${escHtml(String(m.nick || "?").slice(0, 12))}</b>${escHtml(String(m.text || "").slice(0, 80))}</div>`;
      }).join("");
    }
    if (nearBottom || s.chatCount === 0) list.scrollTop = list.scrollHeight;
    s.chatCount = last.length;
  }
  async function pvpSendChat() {
    const s = pvp;
    const inp = document.getElementById("pvpChatInput");
    if (!s || !s.roomId || !inp) return false;
    const text = String(inp.value || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!text) return false;
    inp.value = "";
    try {
      await pvpFb("POST", `/pvp_rooms/${s.roomId}/chat`, { nick: s.myNick || "Guest", text, ts: Date.now() });
    } catch (e) { return false; }
    if (pvp === s) pvpPoll(s);
    return true;
  }

  // ---------- v457: 하나씩 자유 탭 굴리기 + 남은 주사위 한번에 굴리기 (슬롯별 즉시 공개) ----------
  function pvpPickDieValue(i) {
    try {
      const f = window.__wsPvpForceDice;
      if (Array.isArray(f) && f.length === 5 && f[i] != null) {
        return Math.max(1, Math.min(6, Math.floor(Number(f[i]) || 1)));
      }
    } catch (e) {}
    return Math.floor(Math.random() * 6) + 1;
  }

  // v457: 슬롯 PATCH 직렬화 — dice/{i} 단일 슬롯 + 부분 product · rolledCount · lastBeat (+ 완료 시 rolledAt)
  function pvpQueueSave(s, idxs) {
    const run = async () => {
      if (pvp !== s || s.phase !== "room") return false;
      const diceArr = s.myDice || [null, null, null, null, null];
      const rolled = diceArr.filter(v => v != null);
      const cnt = rolled.length;
      const prod = cnt > 0 ? rolled.reduce((a, b) => a * b, 1) : 0;
      const payload = { product: prod, rolledCount: cnt, lastBeat: Date.now() };
      if (cnt >= 5) payload.rolledAt = Date.now();
      try {
        // v458: Firebase RTDB REST PATCH 는 JSON 객체만 허용(스칼라 숫자 → HTTP 400). 슬래시 키 다중 경로 1회 원자 PATCH 로 dice/{i} + payload 병합
        const patchBody = Object.assign({}, payload);
        for (const i of idxs) {
          if (diceArr[i] != null) patchBody[`dice/${i}`] = diceArr[i];
        }
        await pvpFb("PATCH", `/pvp_rooms/${s.roomId}/${s.mySlot}`, patchBody);
      } catch (e) {
        idxs.forEach(i => { s.myDice[i] = null; });
        s.myRolled = !!(s.myDice && s.myDice.every(v => v != null));
        s.rolling = (s.myRolling || []).some(Boolean);
        showToast(T("네트워크 오류로 굴리기를 저장하지 못했어요. 다시 시도해 주세요.", "Network error — couldn't save your roll. Try again."));
        pvpRenderMyDice(s);
        pvpRenderProd("pvpMyProd", s.myDice, "? × ? × ? × ? × ? = ???");
        pvpRenderAction(s, s.room || {});
        return false;
      }
      if (s.room) {
        const cur = Object.assign({}, s.room[s.mySlot] || {});
        cur.dice = s.myDice.slice();
        cur.product = payload.product;
        cur.rolledCount = payload.rolledCount;
        cur.lastBeat = payload.lastBeat;
        if (payload.rolledAt) cur.rolledAt = payload.rolledAt;
        s.room[s.mySlot] = cur;
      }
      s.myRolled = !!(s.myDice && s.myDice.every(v => v != null));
      pvpRenderMyDice(s);
      pvpRenderProd("pvpMyProd", s.myDice, "? × ? × ? × ? × ? = ???");
      pvpRenderAction(s, s.room || {});
      try { publishMinigameLive(); } catch (e) {} // v457: 대전중 presence 갱신
      pvpPollRoom(s);
      return true;
    };
    s.saveChain = (s.saveChain || Promise.resolve()).then(run, run);
    return s.saveChain;
  }

  // v457: 내 주사위 i 하나 탭 → 슬롯 잠금 → 스핀(~0.55s) → 공정한 1..6 → 슬롯 PATCH → 내 식 즉시 갱신
  async function pvpRollDie(i) {
    const s = pvp;
    if (!s || s.phase !== "room" || !s.roomId || !s.mySlot || s.result) return false;
    if (s.room && s.room.status === "finished") return false;
    i = Number(i);
    if (!Number.isInteger(i) || i < 0 || i > 4) return false;
    if (!s.myDice) s.myDice = [null, null, null, null, null];
    if (!s.myRolling) s.myRolling = [false, false, false, false, false];
    if (s.myDice[i] != null || s.myRolling[i]) return false; // 중복 탭 방지
    const val = pvpPickDieValue(i);
    s.myRolling[i] = true;
    s.rolling = true;
    pvpRenderMyDice(s);
    pvpRenderAction(s, s.room || {});
    const box = document.getElementById("pvpMyDice");
    try { await pvpAnimateSingleDie(box, i, val, PVP_DIE_ROLL_MS); } catch (e) {}
    if (pvp !== s) return false;
    s.myDice[i] = val;
    s.myRolling[i] = false;
    s.rolling = s.myRolling.some(Boolean);
    return await pvpQueueSave(s, [i]);
  }

  // v457: 남은 주사위 한번에 굴리기 — 미굴림 슬롯 모두 동시 스핀(0/60/120/180ms) → 슬롯별 PATCH
  async function pvpRollRemaining() {
    const s = pvp;
    if (!s || s.phase !== "room" || !s.roomId || !s.mySlot || s.result) return false;
    if (s.room && s.room.status === "finished") return false;
    if (!s.myDice) s.myDice = [null, null, null, null, null];
    if (!s.myRolling) s.myRolling = [false, false, false, false, false];
    const idxs = [];
    for (let i = 0; i < 5; i++) if (s.myDice[i] == null && !s.myRolling[i]) idxs.push(i);
    if (!idxs.length) return false;
    const vals = {};
    idxs.forEach(i => { vals[i] = pvpPickDieValue(i); s.myRolling[i] = true; });
    s.rolling = true;
    pvpRenderMyDice(s);
    pvpRenderAction(s, s.room || {});
    const box = document.getElementById("pvpMyDice");
    try {
      await Promise.all(idxs.map((i, k) => new Promise((res) => {
        setTimeout(() => { pvpAnimateSingleDie(box, i, vals[i], PVP_DIE_ROLL_MS).then(res); }, k * 60);
      })));
    } catch (e) {}
    if (pvp !== s) return false;
    idxs.forEach(i => { s.myDice[i] = vals[i]; s.myRolling[i] = false; });
    s.rolling = s.myRolling.some(Boolean);
    return await pvpQueueSave(s, idxs);
  }

  // v453 호환 별칭 (외부 검증 훅 · 기존 굴리기 버튼 핸들러)
  async function pvpOnRoll() { return await pvpRollRemaining(); }

  // ---------- 나가기 · 다시 매칭 ----------
  function pvpCloseRoom() {
    if (pvp) { pvpClearTimers(pvp); pvp = null; }
    pvpStopTick();
    const rm = document.getElementById("pvpRoomModal");
    if (rm) rm.classList.remove("open");
    try { clearLivePresence(["pvp"]); } catch (e) {} // v457: 대전방 나가기 → 실시간 대전중 정리
  }
  async function pvpLeaveRoom(force) {
    const s = pvp;
    if (!s) return;
    if (s.phase === "room" && !s.result) {
      // 진행 중 나가기 = 기권 패배 (판돈 몰수 · 상대 승 기록)
      if (!force) {
        let ok = false;
        try { ok = window.confirm(T("대전 도중에 나가면 기권 패배 처리돼요.\n정말 나갈까요?", "Leaving mid-match counts as a forfeit.\nLeave anyway?")); } catch (e) { ok = false; }
        if (!ok) return;
      }
      const mySlot = s.mySlot;
      const oppSlot = mySlot === "p1" ? "p2" : "p1";
      if (s.roomId && mySlot && _pvpSettledRoomId !== s.roomId) {
        _pvpSettledRoomId = s.roomId; // 환불 없음 — 정산 1회 기록
        try { sessionStorage.setItem(PVP_SETTLED_KEY, s.roomId); } catch (e) {}
        try { await pvpFb("PATCH", `/pvp_rooms/${s.roomId}`, { winner: oppSlot, status: "finished" }); } catch (e) {}
      }
    }
    pvpCloseRoom();
    openPvpLobby();
  }
  function pvpAgain() {
    const s = pvp;
    if (!s) return;
    const stake = Number((s.room && s.room.stake) || s.stake) || 0;
    pvpCloseRoom();
    openPvpLobby();
    if (stake) pvpOnStake(stake);
  }
  function pvpExitToLobby() {
    pvpCloseRoom();
    openPvpLobby();
    try { refreshPvpQueue(true); } catch (e) {}
  }

  // ---------- i18n ----------
  function applyPvpLang() {
    _setTxt("pvpLobbyTitle", T("🎲 파이브 다이스 (1:1)", "🎲 5 Dice (1v1)"));
    _setTxt("pvpLobbyGoldLbl", T("보유 골드: ", "Gold: "));
    _setTxt("pvpLobbyGoldUnit", "G");
    _setTxt("pvpRuleLine", T("주사위 5개의 곱(1~7,776)이 높은 쪽 승리 · 무승부 전액 환불", "Multiply 5 dice (1–7,776) — higher wins · tie = full refund"));
    _setTxt("pvpSearchingLabel", T("상대를 찾는 중...", "Finding an opponent..."));
    _setTxt("pvpCancelBtn", T("취소", "Cancel"));
    _setAriaLabel("pvpLobbyCloseBtn", T("닫기", "Close"));
    PVP_STAKES.forEach((st) => {
      _setTxt("pvpStake" + st + "Amt", pvpStakeLabel(st, false));
      _setHtml("pvpStake" + st + "Win", T(`승자 <b>${pvpStakeLabel(st, true)}</b> · 수수료 1%`, `Winner <b>${pvpStakeLabel(st, true)}</b> · 1% fee`));
    });
    _setTxt("pvpRoomTitle", T("🎲 5주사위 대전", "🎲 5-Dice Battle"));
    _setTxt("pvpLeaveBtn", T("나가기", "Leave"));
    _setTxt("pvpRollBtn", T("남은 주사위 한번에 굴리기", "Roll Remaining"));
    _setTxt("pvpTapHint", T("주사위를 하나씩 눌러 굴리세요", "Tap each die to roll"));
    _setTxt("pvpAgainBtn", T("다시 매칭", "Play Again"));
    _setTxt("pvpExitBtn", T("나가기", "Leave"));
    _setTxt("pvpOppTag", T("상대", "Opponent"));
    _setTxt("pvpMyTag", T("나", "Me"));
    _setPlaceholder("pvpChatInput", T("메시지 입력...", "Type a message..."));
    _setTxt("pvpChatSendBtn", T("전송", "Send"));
    // v459: 대전 로비 내장 전체 채팅 라벨
    _setTxt("pvpLobbyChatTitle", T("💬 실시간 전체 채팅", "💬 Live Global Chat"));
    _setPlaceholder("pvpLobbyChatInput", T("메시지 입력...", "Type a message..."));
    _setTxt("pvpLobbyChatSendBtn", T("전송", "Send"));
    try { updateLobbyChatLive(); } catch (e) {}
    try { if (_pvpLobbyChatActive) renderChatList(); } catch (e) {}
    // v455: 대기방 목록 모달
    _setTxt("pvpQueueListTitle", T("⚔️ 실시간 대전 대기방", "⚔️ Live PvP Queue"));
    _setTxt("pvpQueueOpenModeBtn", T("직접 방 열기 (모드 선택)", "Open a Room (Mode Select)"));
    _setAriaLabel("pvpQueueListCloseBtn", T("닫기", "Close"));
    _pvpQueueListSig = "";
    try { renderPvpQueueUi(Date.now()); } catch (e) {}
    if (pvp && pvp.phase === "searching") pvpRenderLobby();
    if (pvp && pvp.phase === "room" && pvp.room) pvpRenderRoom(pvp, pvp.room);
    if (pvp && pvp.phase === "result" && pvp.room) pvpRenderRoom(pvp, pvp.room);
  }

  // ============================================================
  // v455: ⚔️ 실시간 대전 대기방 현황 — 어디서 · 누가 · 얼마짜리에 + 1탭 참가
  //   · #pvpQueueListModal (상태바 `· 대전대기 Z명` 탭) · 모드 선택 배지 `대기 N명` · 판돈 로비 `● 닉네임 대기중`
  //   · 데이터는 전부 _pvpQueueCache 공유 (전용 폴링 루프 없음 · 모달이 열려 있는 동안만 3초 갱신)
  // ============================================================
  const PVP_GAME_META = {
    fivedice: { ko: "파이브 다이스", en: "5 Dice", icon: "🎲", live: true, btnId: "pvpFiveDiceBtn", badgeId: "pvpFiveDiceWaitBadge" },
    omok: { ko: "오목", en: "Omok", icon: "⚫", live: false, btnId: "pvpOmokBtn", badgeId: "pvpOmokWaitBadge" },
    card: { ko: "1~5 카드", en: "1~5 Card", icon: "🃏", live: false, btnId: "pvpCard15Btn", badgeId: "pvpCard15WaitBadge" },
  };
  function pvpGameKey(g) {
    const k = String(g || "").toLowerCase();
    if (k === "fivedice") return "fivedice";
    if (k === "omok") return "omok";
    if (k === "card" || k === "card15" || k === "card_15" || k === "card1to5" || k === "card_1_5") return "card";
    return k;
  }
  function pvpGameMeta(g) {
    const k = pvpGameKey(g);
    if (PVP_GAME_META[k]) return PVP_GAME_META[k];
    const nm = String(g || "?");
    return { ko: nm, en: nm, icon: "⚔️", live: false, btnId: "", badgeId: "" };
  }
  function pvpOwnId() {
    try { return (pvp && pvp.myId) ? String(pvp.myId) : ""; } catch (e) { return ""; }
  }
  function pvpStakeText(stake) {
    try { return pvpStakeLabel(stake, false); } catch (e) { return Math.max(0, Math.floor(Number(stake) || 0)).toLocaleString() + "G"; }
  }
  function pvpWaitBadgeText(n) {
    const c = Math.max(0, Math.floor(Number(n) || 0));
    return T(`대기 ${c}명`, `${c} waiting`);
  }
  function pvpStakeWaitText(names) {
    const arr = names || [];
    if (!arr.length) return "";
    const first = String(arr[0] || "Guest").trim().slice(0, 12) || "Guest";
    if (arr.length === 1) return `● ${T(`${first} 대기중`, `${first} waiting`)}`;
    return `● ${T(`${first} 외 ${arr.length - 1}명 대기중`, `${first} +${arr.length - 1} waiting`)}`;
  }

  function renderPvpModeBadges(nowMs) {
    const waiters = pvpActiveWaiters(nowMs);
    const byGame = {};
    waiters.forEach((w) => { const k = pvpGameKey(w.game); byGame[k] = (byGame[k] || 0) + 1; });
    Object.keys(PVP_GAME_META).forEach((k) => {
      const gm = PVP_GAME_META[k];
      const el = document.getElementById(gm.badgeId);
      if (!el) return;
      const n = byGame[k] || 0;
      const show = n > 0 && gm.live; // 출시된 게임만 (출시예정 버튼은 기존 배지 유지)
      el.hidden = !show;
      el.style.display = show ? "" : "none";
      el.textContent = show ? pvpWaitBadgeText(n) : "";
      el.classList.toggle("show", show);
    });
  }

  function renderPvpLobbyWaiters(nowMs) {
    const list = document.getElementById("pvpStakeList");
    if (!list) return;
    const waiters = pvpActiveWaiters(nowMs).filter((w) => pvpGameKey(w.game) === "fivedice");
    list.querySelectorAll(".pvp-stake-btn").forEach((btn) => {
      const st = Number(btn.getAttribute("data-stake")) || 0;
      const chip = document.getElementById("pvpStake" + st + "Wait");
      if (!chip) return;
      const names = waiters.filter((w) => w.stake === st).map((w) => w.nick);
      const show = names.length > 0;
      chip.hidden = !show;
      chip.style.display = show ? "" : "none";
      chip.textContent = show ? pvpStakeWaitText(names) : "";
      chip.classList.toggle("show", show);
    });
  }

  function pvpQueueRowHtml(w) {
    const gm = pvpGameMeta(w.game);
    const k = pvpGameKey(w.game);
    const nickRaw = String(w.nick || "Guest").trim().slice(0, 12) || "Guest";
    const nick = escHtml(nickRaw);
    const stakeTxt = escHtml(pvpStakeText(w.stake));
    const gameTxt = escHtml(`${gm.icon} ${T(gm.ko, gm.en)}`);
    const selfId = pvpOwnId();
    const self = !!(selfId && String(w.id) === selfId);
    let act = "", you = "";
    if (self) {
      you = `<span class="pvp-queue-you">${escHtml(T("(나)", "(You)"))}</span>`;
      act = `<span class="pvp-queue-self">${escHtml(T("내 대기", "You"))}</span><button type="button" class="pvp-queue-cancel" data-pvp-self-cancel="1">${escHtml(T("취소", "Cancel"))}</button>`;
    } else if (gm.live) {
      const aria = T(`${nickRaw}의 ${pvpStakeText(w.stake)} ${gm.ko} 대기에 참가`, `Join ${nickRaw}'s ${pvpStakeText(w.stake)} ${gm.en} queue`);
      act = `<button type="button" class="pvp-queue-join" data-pvp-join="1" data-game="${escHtml(w.game)}" data-stake="${Math.max(0, Math.floor(Number(w.stake) || 0))}" data-id="${escHtml(w.id)}" aria-label="${escHtml(aria)}">${escHtml(T("참가", "Join"))}</button>`;
    } else {
      act = `<span class="pvp-queue-soon">${escHtml(T("출시예정", "Coming Soon"))}</span>`;
    }
    return `<div class="pvp-queue-row${self ? " self" : ""}" data-pvp-row="${escHtml(k)}" data-pvp-id="${escHtml(w.id)}">`
      + `<div class="pvp-queue-info"><div class="pvp-queue-top"><span class="pvp-queue-game">${gameTxt}</span><span class="pvp-queue-stake">${stakeTxt}</span></div>`
      + `<div class="pvp-queue-nick">${nick}${you}</div></div>`
      + `<div class="pvp-queue-act">${act}</div></div>`;
  }

  function renderPvpQueueListModal(nowMs) {
    const body = document.getElementById("pvpQueueListBody");
    if (!body) return;
    const footBtn = document.getElementById("pvpQueueOpenModeBtn");
    const waiters = pvpActiveWaiters(nowMs);
    const selfId = pvpOwnId();
    const sig = waiters.map((w) => `${w.key}|${w.id}|${w.nick}|${w.stake}`).join(";") + "||" + selfId + "||" + LANG;
    if (sig === _pvpQueueListSig) return; // 변화 없으면 DOM 유지 (3초 갱신 중 탭이 끊기지 않게)
    _pvpQueueListSig = sig;
    if (!waiters.length) {
      body.innerHTML = `<div class="pvp-queue-empty"><div class="pvp-queue-empty-ico" aria-hidden="true">⚔️</div>`
        + `<div class="pvp-queue-empty-txt">${escHtml(T("현재 대기 중인 유저가 없어요", "No one is waiting right now"))}</div>`
        + `<button type="button" id="pvpQueueEmptyModeBtn" class="pvp-queue-empty-btn">${escHtml(T("대전 모드 열기", "Open Battle Modes"))}</button></div>`;
      if (footBtn) { footBtn.hidden = true; footBtn.style.display = "none"; }
    } else {
      body.innerHTML = waiters.map((w) => pvpQueueRowHtml(w)).join("");
      if (footBtn) { footBtn.hidden = false; footBtn.style.display = ""; }
    }
    const eb = document.getElementById("pvpQueueEmptyModeBtn");
    if (eb) eb.onclick = (e) => { if (e && e.preventDefault) e.preventDefault(); closePvpQueueListModal(); try { openModeSelectModal(); } catch (err) {} };
  }

  function renderPvpQueueUi(nowMs) {
    try { renderPvpModeBadges(nowMs); } catch (e) {}
    try { renderPvpLobbyWaiters(nowMs); } catch (e) {}
    try { renderPvpQueueListModal(nowMs); } catch (e) {}
  }

  function openPvpQueueListModal() {
    const m = document.getElementById("pvpQueueListModal");
    if (m && m.classList) m.classList.add("open");
    _pvpQueueListSig = "";
    try { renderPvpQueueUi(Date.now()); } catch (e) {}
    try { refreshPvpQueue(true); } catch (e) {}
    try { startPvpModalRefresh(); } catch (e) {}
  }
  function closePvpQueueListModal() {
    const m = document.getElementById("pvpQueueListModal");
    if (m && m.classList) m.classList.remove("open");
    try { stopPvpModalRefreshIfIdle(); } catch (e) {}
  }

  // 1탭 참가 — 대기방 목록에서 `참가` → 목록 닫고 판돈 로비 열고 골드 확인 후 즉시 그 판돈 대기열 입장
  function pvpJoinFromQueueList(game, stake, id) {
    const gm = pvpGameMeta(game);
    stake = Number(stake);
    if (!gm.live || !(stake > 0)) return false;
    const selfId = pvpOwnId();
    if (selfId && String(id || "") === selfId) return false;
    closePvpQueueListModal();
    try { if (pvp && pvp.phase === "searching") pvpCancelSearch(true); } catch (e) {}
    try { if (pvp && pvp.phase !== "idle" && pvp.phase !== "searching") pvpCloseRoom(); } catch (e) {}
    openPvpLobby();
    return pvpOnStake(stake); // 골드 부족 시 `골드가 부족해요!` 토스트 + 대기열 미등록
  }

  // ---------- DOM 이벤트 바인딩 ----------
  (function pvpBindUi() {
    document.getElementById("pvpLobbyCloseBtn")?.addEventListener("click", () => { closePvpLobby(); });
    document.getElementById("pvpLobbyModal")?.addEventListener("click", (e) => {
      if (e && e.target === document.getElementById("pvpLobbyModal")) closePvpLobby();
    });
    PVP_STAKES.forEach((st) => {
      document.getElementById("pvpStake" + st)?.addEventListener("click", (e) => {
        if (e && e.preventDefault) e.preventDefault();
        pvpOnStake(st);
      });
    });
    document.getElementById("pvpCancelBtn")?.addEventListener("click", () => { pvpCancelSearch(false); });
    document.getElementById("pvpLeaveBtn")?.addEventListener("click", () => { pvpLeaveRoom(false); });
    document.getElementById("pvpAgainBtn")?.addEventListener("click", () => { pvpAgain(); });
    document.getElementById("pvpExitBtn")?.addEventListener("click", () => { pvpExitToLobby(); });
    document.getElementById("pvpRollBtn")?.addEventListener("click", () => { pvpRollRemaining(); });
    // v457: 내 주사위 하나씩 자유 탭 → 그 슬롯만 즉시 굴리기 (중복 탭은 pvpRollDie 내부 잠금)
    document.getElementById("pvpMyDice")?.addEventListener("click", (e) => {
      const t = e && e.target;
      const el = t && t.closest ? t.closest(".pvp-die") : null;
      if (!el) return;
      const i = Number(el.getAttribute("data-idx"));
      if (Number.isInteger(i) && i >= 0 && i < 5) pvpRollDie(i);
    });
    document.getElementById("pvpMyDice")?.addEventListener("keydown", (e) => {
      if (!e || (e.key !== "Enter" && e.key !== " ")) return;
      const t = e.target;
      const el = t && t.closest ? t.closest(".pvp-die") : null;
      if (!el) return;
      if (e.preventDefault) e.preventDefault();
      const i = Number(el.getAttribute("data-idx"));
      if (Number.isInteger(i) && i >= 0 && i < 5) pvpRollDie(i);
    });
    document.getElementById("pvpChatSendBtn")?.addEventListener("click", () => { pvpSendChat(); });
    document.getElementById("pvpChatInput")?.addEventListener("keydown", (e) => {
      if (e && e.key === "Enter") { if (e.preventDefault) e.preventDefault(); pvpSendChat(); }
    });
    // v455: ⚔️ 대기방 목록 모달
    document.getElementById("pvpQueueListCloseBtn")?.addEventListener("click", () => { closePvpQueueListModal(); });
    document.getElementById("pvpQueueListModal")?.addEventListener("click", (e) => {
      if (e && e.target === document.getElementById("pvpQueueListModal")) closePvpQueueListModal();
    });
    document.getElementById("pvpQueueOpenModeBtn")?.addEventListener("click", () => {
      closePvpQueueListModal();
      try { openModeSelectModal(); } catch (e) {}
    });
    document.getElementById("pvpQueueListBody")?.addEventListener("click", (e) => {
      const t = e && e.target;
      if (!t || !t.closest) return;
      const jb = t.closest("[data-pvp-join]");
      if (jb) {
        if (e.preventDefault) e.preventDefault();
        pvpJoinFromQueueList(jb.getAttribute("data-game"), Number(jb.getAttribute("data-stake")), jb.getAttribute("data-id"));
        return;
      }
      const cb = t.closest("[data-pvp-self-cancel]");
      if (cb) {
        if (e.preventDefault) e.preventDefault();
        pvpCancelSearch(false);
        return;
      }
    });
  })();

  // v453: 검증 훅 (게임플레이 영향 없음)
  window.__ws453 = {
    openPvpLobby, closePvpLobby, pvpOnStake, pvpCancelSearch, pvpOnRoll, pvpRollDie, pvpRollRemaining, pvpLeaveRoom, pvpSendChat, pvpAgain, pvpExitToLobby,
    PVP_STAKES, PVP_FEE_RATE, PVP_ROOM_MS, PVP_QUEUE_STALE_MS, PVP_PEER_TIMEOUT_MS, PVP_QUEUE_HB_MS, PVP_ROOM_POLL_MS, PVP_DIE_ROLL_MS, pvpPayout, pvpStakeLabel, applyPvpLang,
    pvpNormDice, pvpSlotInfo, pvpFinalProduct,
    countPvpWait, syncPvpWaitCount, pvpWaitChipHtml, bindPvpQueueStatBtn, getPvpWaitCount: () => Math.max(0, Math.floor(Number(window._pvpWaitCount) || 0)),
    getState: () => {
      const isOpen = (id) => { const el = document.getElementById(id); return !!(el && el.classList && el.classList.contains("open")); };
      const lpb = document.getElementById("livePlayersBox");
      const base = { appVer: APP_VER, gold: meta.gold, escrowRoomId: _pvpEscrowRoomId, settledRoomId: _pvpSettledRoomId, lobbyOpen: isOpen("pvpLobbyModal"), roomOpen: isOpen("pvpRoomModal"), pvpWaitCount: Math.max(0, Math.floor(Number(window._pvpWaitCount) || 0)), livePlayersText: lpb ? lpb.innerText.replace(/\s+/g, " ").trim() : "" };
      if (!pvp) return Object.assign(base, { phase: "none", stake: 0, myId: "", myNick: "", roomId: "", mySlot: "", rolling: false, myDice: null, myRolling: null, myRolled: false, result: null, room: null });
      return Object.assign(base, {
        phase: pvp.phase, stake: pvp.stake, myId: pvp.myId, myNick: pvp.myNick, roomId: pvp.roomId, mySlot: pvp.mySlot,
        rolling: pvp.rolling, myDice: pvp.myDice ? pvp.myDice.slice() : null, myRolling: pvp.myRolling ? pvp.myRolling.slice() : null, myRolled: pvp.myRolled,
        result: pvp.result ? Object.assign({}, pvp.result) : null,
        room: pvp.room ? JSON.parse(JSON.stringify(pvp.room)) : null,
      });
    },
  };

  // v459: 💬 대전 매칭 대기 중 내장 전체 채팅 검증 훅 (게임플레이 영향 없음)
  window.__ws459 = {
    sendPvpLobbyChat, pvpLobbyChatActivate, pvpLobbyChatDeactivate, renderChatList, syncGlobalChat, updateLobbyChatLive,
    getState: () => {
      const isOpen = (id) => { const el = document.getElementById(id); return !!(el && el.classList && el.classList.contains("open")); };
      const list = document.getElementById("pvpLobbyChatList");
      const flist = document.getElementById("chatList");
      const input = document.getElementById("pvpLobbyChatInput");
      const sendBtn = document.getElementById("pvpLobbyChatSendBtn");
      const cancelBtn = document.getElementById("pvpCancelBtn");
      const card = document.querySelector("#pvpLobbyModal .pvp-lobby-card");
      const chat = document.getElementById("pvpLobbyChat");
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const rowsOf = (el) => el ? Array.from(el.querySelectorAll(".lc-row")).map(x => ({ txt: (x.innerText || "").replace(/\s+/g, " ").trim(), tier: ((x.querySelector(".lc-tier") || {}).textContent || ""), nick: ((x.querySelector(".lc-nick") || {}).textContent || ""), msg: ((x.querySelector(".lc-msg") || {}).textContent || "") })) : [];
      return {
        appVer: APP_VER, active: _pvpLobbyChatActive,
        lobbyOpen: isOpen("pvpLobbyModal"), roomOpen: isOpen("pvpRoomModal"),
        title: (document.getElementById("pvpLobbyChatTitle") || {}).textContent || "",
        live: (document.getElementById("pvpLobbyChatLive") || {}).textContent || "",
        stateText: (document.getElementById("pvpLobbyChatState") || {}).textContent || "",
        inputFontSize: input ? getComputedStyle(input).fontSize : "",
        inputValue: input ? input.value : "",
        placeholder: input ? input.placeholder : "",
        sendTxt: sendBtn ? sendBtn.textContent : "",
        sendVisible: !!(sendBtn && sendBtn.getBoundingClientRect().width > 0),
        cancelVisible: !!(cancelBtn && cancelBtn.getBoundingClientRect().width > 0),
        rows: rowsOf(list), floatRows: rowsOf(flist),
        list: list ? { sh: list.scrollHeight, ch: list.clientHeight, st: Math.round(list.scrollTop), maxH: getComputedStyle(list).maxHeight } : null,
        rects: { card: r(card), chat: r(chat), list: r(list), input: r(input), send: r(sendBtn), cancel: r(cancelBtn) },
        docSW: document.documentElement.scrollWidth,
        chatMsgs: (window._chatMsgs || []).length,
      };
    },
  };

  // v455: ⚔️ 실시간 대전 대기방 현황 + 🏷️ 거래소 정산대금 레드닷 검증 훅 (게임플레이 영향 없음)
  window.__ws455 = {
    refreshPvpQueue, syncPvpWaitCount, listPvpWaiters, countPvpWait, pvpActiveWaiters, pvpGameMeta, pvpGameKey, pvpStakeLabel,
    openPvpQueueListModal, closePvpQueueListModal, pvpJoinFromQueueList, renderPvpQueueUi, pvpQueueRowHtml,
    refreshMarketPayouts, updateMarketBadges, marketPayoutSummary, marketNick,
    PVP_QUEUE_CACHE_MIN_MS, PVP_MODAL_REFRESH_MS,
    getState: () => {
      const isOpen = (id) => { const el = document.getElementById(id); return !!(el && el.classList && el.classList.contains("open")); };
      const rows = Array.from(document.querySelectorAll("#pvpQueueListBody .pvp-queue-row")).map((r) => ({
        txt: (r.innerText || "").replace(/\s+/g, " ").trim(),
        cls: r.className,
        game: ((r.querySelector(".pvp-queue-game") || {}).textContent || ""),
        stake: ((r.querySelector(".pvp-queue-stake") || {}).textContent || ""),
        nick: ((r.querySelector(".pvp-queue-nick") || {}).textContent || ""),
        join: !!r.querySelector("[data-pvp-join]"),
        joinTxt: ((r.querySelector("[data-pvp-join]") || {}).textContent || ""),
        self: !!r.querySelector(".pvp-queue-self"),
        selfTxt: ((r.querySelector(".pvp-queue-self") || {}).textContent || ""),
        cancel: !!r.querySelector("[data-pvp-self-cancel]"),
        soon: !!r.querySelector(".pvp-queue-soon"),
        soonTxt: ((r.querySelector(".pvp-queue-soon") || {}).textContent || ""),
        imgTags: r.querySelectorAll("img").length,
        html: (r.innerHTML || "").slice(0, 700),
      }));
      const badges = {};
      ["pvpFiveDiceWaitBadge", "pvpOmokWaitBadge", "pvpCard15WaitBadge"].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) { badges[id] = null; return; }
        const cs = getComputedStyle(el);
        badges[id] = { text: el.textContent || "", shown: !(el.hidden || cs.display === "none"), display: cs.display, color: cs.color, border: cs.borderTopColor, anim: cs.animationName };
      });
      const stakeWait = {};
      [100000, 500000, 1000000].forEach((st) => {
        const el = document.getElementById("pvpStake" + st + "Wait");
        if (!el) { stakeWait[st] = null; return; }
        const cs = getComputedStyle(el);
        stakeWait[st] = { text: el.textContent || "", shown: !(el.hidden || cs.display === "none"), display: cs.display, color: cs.color, border: cs.borderTopColor };
      });
      const qb = document.getElementById("pvpQueueListBody");
      const eb = document.getElementById("pvpQueueEmptyModeBtn");
      const fb = document.getElementById("pvpQueueOpenModeBtn");
      let pvpSnap = null;
      try { pvpSnap = pvp ? { phase: pvp.phase, stake: pvp.stake, myId: pvp.myId, roomId: pvp.roomId, mySlot: pvp.mySlot, result: pvp.result ? Object.assign({}, pvp.result) : null } : null; } catch (e) {}
      return {
        appVer: APP_VER, lang: LANG,
        cacheAt: (window._pvpQueueCache && window._pvpQueueCache.at) || 0,
        pvpWaitCount: Math.max(0, Math.floor(Number(window._pvpWaitCount) || 0)),
        active: pvpActiveWaiters(Date.now()).map((w) => ({ game: w.game, stake: w.stake, id: w.id, nick: w.nick })),
        queueModalOpen: isOpen("pvpQueueListModal"), modeOpen: isOpen("modeSelectModal"), lobbyOpen: isOpen("pvpLobbyModal"), roomOpen: isOpen("pvpRoomModal"),
        overlays: Array.from(document.querySelectorAll(".overlay.open")).map((e) => e.id),
        queueTitle: (document.getElementById("pvpQueueListTitle") || {}).textContent || "",
        rows,
        emptyTxt: ((qb && qb.querySelector(".pvp-queue-empty-txt")) || {}).textContent || "",
        emptyBtnTxt: (eb ? eb.textContent : ""),
        emptyBtnShown: !!(eb && eb.getBoundingClientRect().width > 0),
        footBtnTxt: (fb ? fb.textContent : ""),
        footBtnShown: !!(fb && fb.getBoundingClientRect().width > 0),
        badges, stakeWait,
        modalRefreshActive: !!_pvpModalRefreshTimer,
        gold: meta.gold,
        pvp: pvpSnap,
        market: (() => {
          let sum = { total: 0, count: 0 };
          try { sum = marketPayoutSummary(); } catch (e) {}
          const info = (id) => {
            const el = document.getElementById(id);
            if (!el) return null;
            const cs = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            const host = el.parentElement || el;
            const hr = host.getBoundingClientRect();
            return {
              text: el.textContent || "", display: cs.display, bg: cs.backgroundColor, color: cs.color, z: cs.zIndex, pos: cs.position, anim: cs.animationName,
              w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom),
              host: { id: host.id || "", l: Math.round(hr.left), t: Math.round(hr.top), r: Math.round(hr.right), b: Math.round(hr.bottom), w: Math.round(hr.width), h: Math.round(hr.height) },
              visible: cs.display !== "none" && r.width > 0 && r.height > 0,
            };
          };
          return {
            summary: sum, payoutKeys: Object.keys(window._marketPayouts || {}).length,
            titleBadge: info("titleMarketBadge"), shelterBadge: info("shelterMarketBadge"), payoutBadge: info("marketPayoutBadge"), payoutBtn: info("marketPayoutBtn"),
            marketOpen: !!(document.getElementById("marketScreen") && document.getElementById("marketScreen").classList.contains("open")),
            accountEpoch: _accountEpoch,
          };
        })(),
      };
    },
  };

  window.__ws445 = {
    openDiceSelectModal, closeDiceSelectModal, closeDiceRollModal, closeDiceNoticeModal,
    openDiceRoll: (c) => { if (diceSession) diceSession = null; return diceStartSession(c || 3); },
    maybeAutoShowDice, diceRollNext, diceRollAll, updateDiceFreeBadge, updateDiceSelectUI,
    DICE_MODES, DICE_CAT_COST, diceStartCatSession, onDiceCatGo, onDiceReroll, onDiceBuyCat, diceCatHeld, // v456: 고양이 주사위 티켓 검증 훅
    getState: () => {
      const btn = document.getElementById("openDiceBtn");
      const br = btn ? btn.getBoundingClientRect() : null;
      const goldEl = document.getElementById("titleGoldAmt");
      const gr = goldEl ? goldEl.getBoundingClientRect() : null;
      const sel = document.getElementById("diceSelectModal");
      const roll = document.getElementById("diceRollModal");
      const notice = document.getElementById("diceNoticeModal");
      const card = document.getElementById("diceCard");
      const cr = card ? card.getBoundingClientRect() : null;
      const badge = document.getElementById("diceTicketBadge");
      const rerollBtn = document.getElementById("diceRerollBtn");
      return {
        gold: meta.gold, diceDate: meta.diceDate || "", today: kstDateKey(), dailyPending: diceDailyPending(),
        tickets: normDiceTickets(meta.diceTickets), ticketTotal: diceTicketTotal(),
        noticeShownDate: _diceNoticeShownDate,
        noticeOpen: !!(notice && notice.classList.contains("open")),
        noticeZ: notice ? getComputedStyle(notice).zIndex : "",
        noticeTitle: (document.getElementById("diceNoticeTitle") || {}).textContent || "",
        noticeSub: (document.getElementById("diceNoticeSub") || {}).textContent || "",
        noticeBtn: (document.getElementById("diceNoticeOkBtn") || {}).textContent || "",
        noticeIconAnim: (() => { const i = document.querySelector("#diceNoticeModal .dice-notice-ico"); return i ? getComputedStyle(i).animationName : ""; })(),
        btn: br ? { l: Math.round(br.left), r: Math.round(br.right), t: Math.round(br.top), b: Math.round(br.bottom), w: Math.round(br.width), h: Math.round(br.height) } : null,
        goldRect: gr ? { l: Math.round(gr.left), r: Math.round(gr.right), t: Math.round(gr.top), b: Math.round(gr.bottom) } : null,
        btnTicketClass: !!(btn && btn.classList.contains("has-ticket")),
        btnAnim: btn ? getComputedStyle(btn).animationName : "",
        badgeText: badge ? badge.textContent : "",
        badgeShown: !!(badge && getComputedStyle(badge).display !== "none"),
        selectOpen: !!(sel && sel.classList.contains("open")),
        rollOpen: !!(roll && roll.classList.contains("open")),
        selectZ: sel ? getComputedStyle(sel).zIndex : "", rollZ: roll ? getComputedStyle(roll).zIndex : "",
        chatZ: (() => { const c = document.getElementById("lobbyChatFloat"); return c ? getComputedStyle(c).zIndex : ""; })(),
        heldTexts: [2, 3, 4, 5].map(c => (document.getElementById("diceHeld" + c) || {}).textContent || ""),
        buyLocked: [2, 3, 4, 5].map(c => { const b = document.getElementById("diceBuy" + c + "Btn"); return !!(b && b.classList.contains("locked")); }),
        prices: [2, 3, 4, 5].map(c => (document.getElementById("diceBuy" + c + "Price") || {}).textContent || ""),
        goDisabled: [2, 3, 4, 5].map(c => { const b = document.getElementById("diceGo" + c + "Btn"); return !!(b && b.disabled); }),
        goReady: [2, 3, 4, 5].map(c => { const b = document.getElementById("diceGo" + c + "Btn"); return !!(b && b.classList.contains("ready")); }),
        shopNames: [2, 3, 4, 5].map(c => (document.getElementById("diceShopName" + c) || {}).textContent || ""),
        session: diceSession ? { count: diceSession.count, rolls: diceSession.rolls.slice(), done: diceSession.done, reward: diceSession.reward, all6: diceSession.all6, rolling: diceSession.rolling, ticketUsed: diceSession.ticketUsed, cat: !!diceSession.cat, paid: !!diceSession.paid, catOutcome: diceSession.catOutcome || "", catId: diceSession.catId || 0, catName: diceSession.catName || "", fish: !!diceSession.fish, fishOutcome: diceSession.fishOutcome || "", fishId: diceSession.fishId || 0, fishName: diceSession.fishName || "" } : null,
        catBtnReady: !!(document.getElementById("diceCatGoBtn") && document.getElementById("diceCatGoBtn").classList.contains("ready")),
        catBtnLocked: !!(document.getElementById("diceCatGoBtn") && document.getElementById("diceCatGoBtn").classList.contains("locked")),
        catBtnTxt: (document.getElementById("diceCatGoBtn") || {}).textContent || "",
        catShopName: (document.getElementById("diceShopNameCat") || {}).textContent || "",
        catShopSub: (document.getElementById("diceShopSubCat") || {}).textContent || "",
        catShopIco: (() => { const i = document.getElementById("diceShopIcoCat"); return i ? { src: i.getAttribute("src"), loaded: i.complete && i.naturalWidth > 0, w: Math.round(i.getBoundingClientRect().width), h: Math.round(i.getBoundingClientRect().height) } : null; })(),
        catShopRowBox: (() => { const r = document.getElementById("diceShopRowCat"); const r1 = document.getElementById("diceShopRowFish"); if (!r || !r1) return null; const a = r.getBoundingClientRect(), b = r1.getBoundingClientRect(); return { t: Math.round(a.top), b: Math.round(a.bottom), h: Math.round(a.height), aboveRow1: a.bottom <= b.top + 1 }; })(),
        selCardBox: (() => { const c = document.querySelector("#diceSelectModal .dice-sel-card"); if (!c) return null; const r = c.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), sh: c.scrollHeight, ch: c.clientHeight }; })(),
        catMode: !!(card && card.classList.contains("cat-mode")),
        catPaid: diceSession ? !!diceSession.paid : false,
        catOutcome: diceSession ? (diceSession.catOutcome || "") : "",
        catId: diceSession ? (diceSession.catId || 0) : 0,
        catName: diceSession ? (diceSession.catName || "") : "",
        catResultShown: !!(document.getElementById("diceCatResult") && document.getElementById("diceCatResult").classList.contains("show")),
        catResultImg: (() => { const i = document.getElementById("diceCatImg"); return i ? { src: i.getAttribute("src") || "", loaded: i.complete && i.naturalWidth > 0, alt: i.alt } : null; })(),
        catResultName: (document.getElementById("diceCatName") || {}).textContent || "",
        catResultSub: (document.getElementById("diceCatSub") || {}).textContent || "",
        slotImgs: Array.from(document.querySelectorAll("#diceGrid .dice-slot .die-img")).map(i => i.getAttribute("src")),
        slotNums: Array.from(document.querySelectorAll("#diceGrid .dice-slot .dice-num")).map(i => i.textContent),
        catCats: Object.assign({}, meta.cats || {}),
        catChuru: Math.max(0, Math.floor(Number(meta.churu) || 0)),
        eqTop: (document.getElementById("diceEqTop") || {}).textContent || "",
        eqRes: (document.getElementById("diceEqRes") || {}).textContent || "",
        credit: (document.getElementById("diceCreditMsg") || {}).textContent || "",
        creditShown: !!(document.getElementById("diceCreditMsg") && document.getElementById("diceCreditMsg").classList.contains("show")),
        afterShown: !!(document.getElementById("diceAfterRow") && document.getElementById("diceAfterRow").classList.contains("show")),
        rerollShown: !!(rerollBtn && rerollBtn.style.display !== "none"),
        rerollTxt: (document.getElementById("diceRerollTxt") || {}).textContent || "",
        rerollSub: (document.getElementById("diceRerollSub") || {}).textContent || "",
        closeBtnTxt: (document.getElementById("diceCloseBtn") || {}).textContent || "",
        mainShown: (() => { const m = document.getElementById("diceMainBtn"); return !!(m && m.style.display !== "none"); })(),
        mainTxt: (document.getElementById("diceMainBtn") || {}).textContent || "",
        rollAllShown: (() => { const b = document.getElementById("diceRollAllBtn"); return !!(b && b.style.display !== "none"); })(),
        rollAllTxt: (document.getElementById("diceRollAllBtn") || {}).textContent || "",
        rollAllDisabled: !!(document.getElementById("diceRollAllBtn") && document.getElementById("diceRollAllBtn").disabled),
        rollTitle: (document.getElementById("diceRollTitle") || {}).textContent || "",
        rollSub: (document.getElementById("diceRollSub") || {}).textContent || "",
        foot: (document.getElementById("diceFoot") || {}).textContent || "",
        card: cr ? { l: Math.round(cr.left), r: Math.round(cr.right), t: Math.round(cr.top), b: Math.round(cr.bottom), w: Math.round(cr.width), h: Math.round(cr.height) } : null,
        vw: window.innerWidth, vh: window.innerHeight,
        gridCls: (document.getElementById("diceGrid") || {}).className || "",
        slotBoxes: Array.from(document.querySelectorAll("#diceGrid .dice-slot")).map(e => { const r = e.getBoundingClientRect(); return { i: e.dataset.idx, st: e.dataset.state || "", l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; }),
        stageOverflow: (() => { const g = document.getElementById("diceGrid"); const st = document.getElementById("diceStage"); if (!g || !st) return null; const a = g.getBoundingClientRect(), b = st.getBoundingClientRect(); return { gw: Math.round(a.width), sw: Math.round(b.width), left: Math.round(a.left - b.left), right: Math.round(b.right - a.right) }; })(),
        eqOverflow: (() => { const t = document.getElementById("diceEqTop"); const r = document.getElementById("diceEqRes"); const p = document.getElementById("diceEqPanel"); if (!t || !r || !p) return null; return { topW: Math.round(t.scrollWidth), resW: Math.round(r.scrollWidth), panelW: Math.round(p.clientWidth), topOver: t.scrollWidth > p.clientWidth + 1, resOver: r.scrollWidth > p.clientWidth + 1 }; })(),
      };
    },
  };
  // v463: 🎲 주사위 6종 ×10 구매 · ⚡ 전부 돌리기(보유 티켓 일괄 굴림) 검증 훅 (게임플레이 영향 없음)
  window.__ws463 = {
    DICE_BUY10_MULT, DICE_X10_LABEL_KO, DICE_X10_LABEL_EN,
    onDiceBuy, onDiceBuy10, onDiceBuyCat, onDiceBuy10Cat, diceRollHeldAll, diceUpdateBatchBtn,
    diceBatchEligible, diceHeldOf, diceCatHeld,
    getState: () => {
      const s = diceSession;
      const g = id => document.getElementById(id);
      const vis = el => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0; };
      const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), sw: el.scrollWidth, cw: el.clientWidth }; };
      const keys = ["Cat", "Fish", "2", "3", "4", "5"]; // v531: "1" → Fish
      const btns = keys.map(k => {
        const b1 = g("diceBuy" + k + "Btn"), b10 = g("diceBuy10" + k + "Btn"), go = g(k === "Cat" ? "diceCatGoBtn" : (k === "Fish" ? "diceFishGoBtn" : "diceGo" + k + "Btn"));
        return {
          key: k, buy: box(b1), buy10: box(b10), go: box(go),
          buyTxt: b1 && b1.querySelector(".db-main") ? b1.querySelector(".db-main").textContent.trim() : "", buy10Txt: b10 && b10.querySelector(".db-main") ? b10.querySelector(".db-main").textContent.trim() : "",
          buy10Price: (g("diceBuy10" + k + "Price") || {}).textContent || "",
          buyPrice: (g("diceBuy" + k + "Price") || {}).textContent || "",
          buy10Locked: !!(b10 && b10.classList.contains("locked")), buyLocked: !!(b1 && b1.classList.contains("locked")),
          buy10Title: b10 ? (b10.title || "") : "", goDisabled: !!(go && go.disabled),
        };
      });
      const rowBoxes = keys.map(k => { const r = g("diceShopRow" + k); return r ? Object.assign({ key: k }, box(r), { over: r.scrollWidth > r.clientWidth + 1 }) : null; });
      const selCard = document.querySelector("#diceSelectModal .dice-sel-card");
      const card = g("diceCard");
      const sbox = g("diceBatchSummary");
      return {
        appVer: APP_VER,
        gold: meta.gold,
        tickets: normDiceTickets(meta.diceTickets),
        cats: Object.assign({}, meta.cats || {}),
        churu: Math.max(0, Math.floor(Number(meta.churu) || 0)),
        selectOpen: !!(g("diceSelectModal") && g("diceSelectModal").classList.contains("open")),
        rollOpen: !!(g("diceRollModal") && g("diceRollModal").classList.contains("open")),
        selCard: selCard ? Object.assign(box(selCard), { sh: selCard.scrollHeight, ch: selCard.clientHeight, over: selCard.scrollWidth > selCard.clientWidth + 1 }) : null,
        docSW: document.documentElement.scrollWidth, vw: window.innerWidth, vh: window.innerHeight,
        selBal: (g("diceSelectBal") || {}).textContent || "",
        rowBoxes, btns,
        heldTexts: keys.map(k => (g(k === "Cat" ? "diceShopHeldCat" : (k === "Fish" ? "diceShopHeldFish" : "diceHeld" + k)) || {}).textContent || ""),
        session: s ? { count: s.count, rolls: s.rolls.slice(), done: s.done, reward: s.reward, all6: s.all6, rolling: s.rolling, ticketUsed: s.ticketUsed, cat: !!s.cat, fish: !!s.fish, batch: s.batch ? JSON.parse(JSON.stringify(s.batch)) : null, catOutcome: s.catOutcome || "", fishOutcome: s.fishOutcome || "" } : null,
        batchBtnShown: vis(g("diceRollHeldAllBtn")), batchBtnTxt: (g("diceRollHeldAllBtn") || {}).textContent || "", batchBtnDisabled: !!(g("diceRollHeldAllBtn") && g("diceRollHeldAllBtn").disabled),
        rollAllShown: (() => { const b = g("diceRollAllBtn"); return !!(b && b.style.display !== "none"); })(),
        mainShown: (() => { const m = g("diceMainBtn"); return !!(m && m.style.display !== "none"); })(),
        mainTxt: (g("diceMainBtn") || {}).textContent || "",
        afterShown: !!(g("diceAfterRow") && g("diceAfterRow").classList.contains("show")),
        summaryShown: !!(sbox && sbox.classList.contains("show")),
        summaryJack: !!(sbox && sbox.classList.contains("jack")),
        summaryCat: !!(sbox && sbox.classList.contains("cat")),
        summaryBox: box(sbox),
        batchTitle: (g("diceBatchTitle") || {}).textContent || "",
        batchCount: (g("diceBatchCount") || {}).textContent || "",
        batchTotalLbl: (g("diceBatchTotalLbl") || {}).textContent || "",
        batchTotal: (g("diceBatchTotal") || {}).textContent || "",
        batchBestLbl: (g("diceBatchBestLbl") || {}).textContent || "",
        batchBestImgs: Array.from(document.querySelectorAll("#diceBatchBestRoll img")).map(i => i.getAttribute("src")),
        batchBestAria: (g("diceBatchBestRoll") || {}).getAttribute ? (g("diceBatchBestRoll").getAttribute("aria-label") || "") : "",
        batchBestG: (g("diceBatchBestG") || {}).textContent || "",
        batchJackpot: (g("diceBatchJackpot") || {}).textContent || "",
        batchJackpotShown: vis(g("diceBatchJackpot")),
        batchCatLine: (g("diceBatchCatLine") || {}).textContent || "",
        batchCatChips: Array.from(document.querySelectorAll("#diceBatchCatList .dbc-chip")).map(c => c.textContent.replace(/\s+/g, " ").trim()),
        goldRowsShown: vis(g("diceBatchGoldRows")),
        catRowsShown: vis(g("diceBatchCatRows")),
        eqTop: (g("diceEqTop") || {}).textContent || "",
        eqRes: (g("diceEqRes") || {}).textContent || "",
        slotNums: Array.from(document.querySelectorAll("#diceGrid .dice-slot .dice-num")).map(i => i.textContent),
        slotImgs: Array.from(document.querySelectorAll("#diceGrid .dice-slot .die-img")).map(i => i.getAttribute("src")),
        creditShown: !!(g("diceCreditMsg") && g("diceCreditMsg").classList.contains("show")),
        catResultShown: !!(g("diceCatResult") && g("diceCatResult").classList.contains("show")),
        rerollShown: (() => { const b = g("diceRerollBtn"); return !!(b && b.style.display !== "none"); })(),
        rerollTxt: (g("diceRerollTxt") || {}).textContent || "",
        cardBox: card ? Object.assign(box(card), { sh: card.scrollHeight, ch: card.clientHeight, over: card.scrollWidth > card.clientWidth + 1 }) : null,
        toast: (g("toast") || {}).textContent || "",
      };
    },
  };
  // v531: 🐟 물고기 주사위 검증 훅 (게임플레이 영향 없음)
  window.__ws531 = {
    DICE_FISH_COST, DICE_FISH_URL, DICE_X10_LABEL_KO, DICE_X10_LABEL_EN, DICE_COUNTS, DICE_MODES,
    onDiceBuyFish, onDiceBuy10Fish, diceStartFishSession, onDiceFishGo, diceFishHeld, diceRollHeldAll, diceFinalizeFish, diceBatchRollFish,
    normDiceTickets, diceTicketTotal, diceNumLabel, DICE_FISH_BATCH_CAP_MIN: 500,
    isMyHomeLiveActive, HOME_LIVE_MODAL_IDS, syncHomeLivePresence, // v531: 🏠 우리집 live(mode:"home") 통일 확인
    getHomeLiveState: () => {
      const isOpen = id => { const m = document.getElementById(id); return !!(m && m.classList && m.classList.contains("open")); };
      return {
        modalIds: HOME_LIVE_MODAL_IDS.slice(),
        open: { myHomeModal: isOpen("myHomeModal"), catShelterScreen: isOpen("catShelterScreen"), catRoomModal: isOpen("catRoomModal"), aquariumModal: isOpen("aquariumModal"), myRoomModal: isOpen("myRoomModal"), studyRoomModal: isOpen("studyRoomModal") },
        active: isMyHomeLiveActive(),
      };
    },
    openFishSession: () => { if (diceSession) diceSession = null; return diceStartFishSession(); },
    resetFishSession: () => { if (diceSession) diceSession = null; closeDiceRollModal(); return true; },
    setTickets: (t) => { meta.diceTickets = normDiceTickets(t); saveMetaLocal(); updateDiceSelectUI(); updateDiceFreeBadge(); return normDiceTickets(meta.diceTickets); },
    setGold: (g) => { meta.gold = Math.max(0, Math.floor(Number(g) || 0)); saveMetaLocal(); updateDiceSelectUI(); return meta.gold; },
    setFish: (id, n) => { addFishOwned(id, Math.max(0, Math.floor(Number(n) || 0)) - fishCountOf(id)); saveMetaLocal(); return fishCountOf(id); },
    clearFish: () => { meta.fish = {}; saveMetaLocal(); return meta.fish; },
    getState: () => {
      const s = diceSession;
      const g = id => document.getElementById(id);
      const vis = el => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0; };
      const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const ico = g("diceShopIcoFish");
      const rowFish = g("diceShopRowFish"), rowCat = g("diceShopRowCat");
      const resImg = g("diceCatImg");
      const sbox = g("diceBatchSummary");
      return {
        appVer: APP_VER, gold: meta.gold,
        tickets: normDiceTickets(meta.diceTickets), ticketTotal: diceTicketTotal(), fishHeld: diceFishHeld(),
        badge: (g("diceTicketBadge") || {}).textContent || "",
        selectOpen: !!(g("diceSelectModal") && g("diceSelectModal").classList.contains("open")),
        rollOpen: !!(g("diceRollModal") && g("diceRollModal").classList.contains("open")),
        shopRowCount: document.querySelectorAll("#diceSelectModal .dice-shop-row").length,
        oldRow1Exists: !!g("diceShopRow1"), oldGo1Exists: !!g("diceGo1Btn"), oldBuy1Exists: !!g("diceBuy1Btn"),
        fishRow: rowFish ? box(rowFish) : null,
        catRow: rowCat ? box(rowCat) : null,
        fishBelowCat: (() => { if (!rowFish || !rowCat) return null; const a = rowCat.getBoundingClientRect(), b = rowFish.getBoundingClientRect(); return { below: a.bottom <= b.top + 1, gap: Math.round(b.top - a.bottom) }; })(),
        fishName: (g("diceShopNameFish") || {}).textContent || "",
        fishSub: (g("diceShopSubFish") || {}).textContent || "",
        fishHeldTxt: (g("diceShopHeldFish") || {}).textContent || "",
        fishPrice: (g("diceBuyFishPrice") || {}).textContent || "",
        fishPrice10: (g("diceBuy10FishPrice") || {}).textContent || "",
        fishBuyTxt: (g("diceBuyFishTxt") || {}).textContent || "",
        fishBuy10Txt: (g("diceBuy10FishTxt") || {}).textContent || "",
        fishGoTxt: (g("diceFishGoBtn") || {}).textContent || "",
        fishGoDisabled: !!(g("diceFishGoBtn") && g("diceFishGoBtn").disabled),
        fishGoReady: !!(g("diceFishGoBtn") && g("diceFishGoBtn").classList.contains("ready")),
        fishBuyLocked: !!(g("diceBuyFishBtn") && g("diceBuyFishBtn").classList.contains("locked")),
        fishBuy10Locked: !!(g("diceBuy10FishBtn") && g("diceBuy10FishBtn").classList.contains("locked")),
        fishIco: ico ? { src: ico.getAttribute("src"), loaded: ico.complete && ico.naturalWidth > 0, w: Math.round(ico.getBoundingClientRect().width), h: Math.round(ico.getBoundingClientRect().height) } : null,
        shopNames: ["Fish", "2", "3", "4", "5"].map(k => (g("diceShopName" + k) || {}).textContent || ""),
        catName: (g("diceShopNameCat") || {}).textContent || "",
        catSub: (g("diceShopSubCat") || {}).textContent || "",
        session: s ? { count: s.count, rolls: s.rolls.slice(), done: s.done, rolling: s.rolling, ticketUsed: s.ticketUsed, cat: !!s.cat, fish: !!s.fish, all6: s.all6, batch: s.batch ? JSON.parse(JSON.stringify(s.batch)) : null, fishOutcome: s.fishOutcome || "", fishId: s.fishId || 0, fishName: s.fishName || "" } : null,
        eqTop: (g("diceEqTop") || {}).textContent || "",
        eqRes: (g("diceEqRes") || {}).textContent || "",
        slotNums: Array.from(document.querySelectorAll("#diceGrid .dice-slot .dice-num")).map(i => i.textContent),
        slotImgs: Array.from(document.querySelectorAll("#diceGrid .dice-slot .die-img")).map(i => i.getAttribute("src")),
        slotStates: Array.from(document.querySelectorAll("#diceGrid .dice-slot")).map(e => e.dataset.state || ""),
        cardClass: (g("diceCard") || {}).className || "",
        eqClass: (g("diceEqPanel") || {}).className || "",
        rollTitle: (g("diceRollTitle") || {}).textContent || "",
        rollSub: (g("diceRollSub") || {}).textContent || "",
        foot: (g("diceFoot") || {}).textContent || "",
        mainShown: (() => { const m = g("diceMainBtn"); return !!(m && m.style.display !== "none"); })(),
        mainTxt: (g("diceMainBtn") || {}).textContent || "",
        rollAllShown: (() => { const b = g("diceRollAllBtn"); return !!(b && b.style.display !== "none"); })(),
        batchBtnShown: vis(g("diceRollHeldAllBtn")), batchBtnTxt: (g("diceRollHeldAllBtn") || {}).textContent || "",
        afterShown: !!(g("diceAfterRow") && g("diceAfterRow").classList.contains("show")),
        rerollShown: (() => { const b = g("diceRerollBtn"); return !!(b && b.style.display !== "none"); })(),
        rerollTxt: (g("diceRerollTxt") || {}).textContent || "",
        rerollLocked: !!(g("diceRerollBtn") && g("diceRerollBtn").classList.contains("locked")),
        resultShown: !!(g("diceCatResult") && g("diceCatResult").classList.contains("show")),
        resultImg: resImg ? { src: resImg.getAttribute("src") || "", loaded: resImg.complete && resImg.naturalWidth > 0, alt: resImg.alt } : null,
        resultName: (g("diceCatName") || {}).textContent || "",
        resultSub: (g("diceCatSub") || {}).textContent || "",
        creditShown: !!(g("diceCreditMsg") && g("diceCreditMsg").classList.contains("show")),
        credit: (g("diceCreditMsg") || {}).textContent || "",
        fishOwned: Object.assign({}, meta.fish || {}),
        fishTotal: (() => { let n = 0; for (let i = 1; i <= 24; i++) n += fishCountOf(i); return n; })(),
        fishUnique: (() => { let n = 0; for (let i = 1; i <= 24; i++) if (fishCountOf(i) > 0) n++; return n; })(),
        summaryShown: !!(sbox && sbox.classList.contains("show")),
        summaryClass: sbox ? sbox.className : "",
        fishRowsShown: vis(g("diceBatchFishRows")),
        catRowsShown: vis(g("diceBatchCatRows")),
        goldRowsShown: vis(g("diceBatchGoldRows")),
        batchFishLine: (g("diceBatchFishLine") || {}).textContent || "",
        batchFishChips: Array.from(document.querySelectorAll("#diceBatchFishList .dbc-chip")).map(c => c.textContent.replace(/\s+/g, " ").trim()),
        batchCount: (g("diceBatchCount") || {}).textContent || "",
        toast: (g("toast") || {}).textContent || "",
        docSW: document.documentElement.scrollWidth, vw: window.innerWidth, vh: window.innerHeight,
      };
    },
  };
  // v556: 🍽️ 오늘 뭐 먹지? 주사위 + 구버전 "2개 주사위" 자동 환불 검증 훅 (게임플레이 영향 없음)
  window.__ws556 = {
    DICE_FOOD_COST, DICE_FOOD_URL, DICE_DRINK_URL, DICE_LEGACY2_REFUND, DICE_COUNTS,
    FOOD_DICE_WHO_KO, FOOD_DICE_WHO, FOOD_DICE_FOODS, FOOD_DICE_DRINKS, FOOD_DICE_STARVE, FOOD_DICE_STARVE_PROB,
    FOOD_DICE_SPECIAL_WHO_PROB, FOOD_DICE_WHO_COMMON, FOOD_DICE_WHO_SPECIAL, FOOD_DICE_WHO_SPIN,
    FOOD_DICE_CHAT_DAILY_LIMIT, FOOD_DICE_CHAT_DAILY_KEY,
    FOOD_DICE_AD_KO, FOOD_DICE_AD_EN,
    foodDiceHasBatchim, foodDiceEulReul, foodDiceWithRang, foodDicePickWeighted, foodDiceWhoEnPhrase,
    foodDiceRollWho, foodDiceRollFood, foodDiceRollDrink, foodDiceRollAll,
    foodDiceSentenceKo, foodDiceSentenceEn, foodDiceSentence,
    foodChatDailyLoad, foodChatDailyUsed, foodChatDailyLeft, foodChatDailySave, foodChatDailyInc,
    foodChatBtnLabel, foodChatBtnDisabled, foodDiceCommitChat, diceFoodRefreshChatBtn,
    diceFoodHeld, onDiceBuyFood, onDiceBuy10Food, onDiceFoodGo, diceStartFoodSession, diceFoodRoll, diceFinalizeFood, onDiceFoodChat, refundLegacyDice2, onDiceReroll,
    setGold: (g) => { meta.gold = Math.max(0, Math.floor(Number(g) || 0)); saveMetaLocal(); updateDiceSelectUI(); return meta.gold; },
    setTickets: (t) => { meta.diceTickets = normDiceTickets(t); saveMetaLocal(); updateDiceSelectUI(); updateDiceFreeBadge(); return normDiceTickets(meta.diceTickets); },
    getRawTickets: () => JSON.parse(JSON.stringify(meta.diceTickets || {})),
    openFoodSession: () => { if (diceSession) diceSession = null; return diceStartFoodSession(); },
    getState: () => {
      const s = diceSession;
      const g = id => document.getElementById(id);
      const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const vis = el => { if (!el) return false; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0; };
      const rows = Array.from(document.querySelectorAll("#diceSelectModal .dice-shop-row")).map(r => ({ id: r.id, name: ((r.querySelector(".dice-shop-name") || {}).textContent || "") }));
      const ico = g("diceShopIcoFood");
      const chatBtn = g("diceFoodChatBtn");
      const coupBtn = g("diceFoodCoupangBtn");
      const adNote = g("diceFoodAdNote");
      const sentEl = g("diceFoodSentence");
      const card = g("diceCard");
      return {
        appVer: APP_VER, gold: meta.gold,
        tickets: normDiceTickets(meta.diceTickets), foodHeld: diceFoodHeld(), ticketTotal: diceTicketTotal(),
        badge: (g("diceTicketBadge") || {}).textContent || "",
        selectOpen: !!(g("diceSelectModal") && g("diceSelectModal").classList.contains("open")),
        rollOpen: !!(g("diceRollModal") && g("diceRollModal").classList.contains("open")),
        shopRowCount: rows.length, shopRows: rows, shopRow2Exists: !!g("diceShopRow2"),
        foodRow: box(g("diceShopRowFood")), catRow: box(g("diceShopRowCat")), fishRow: box(g("diceShopRowFish")),
        foodName: (g("diceShopNameFood") || {}).textContent || "",
        foodSub: (g("diceShopSubFood") || {}).textContent || "",
        foodHeldTxt: (g("diceShopHeldFood") || {}).textContent || "",
        foodPrice: (g("diceBuyFoodPrice") || {}).textContent || "",
        foodPrice10: (g("diceBuy10FoodPrice") || {}).textContent || "",
        foodBuyTxt: (g("diceBuyFoodTxt") || {}).textContent || "",
        foodBuy10Txt: (g("diceBuy10FoodTxt") || {}).textContent || "",
        foodGoTxt: (g("diceFoodGoBtn") || {}).textContent || "",
        foodGoDisabled: !!(g("diceFoodGoBtn") && g("diceFoodGoBtn").disabled),
        foodGoReady: !!(g("diceFoodGoBtn") && g("diceFoodGoBtn").classList.contains("ready")),
        foodIco: ico ? { src: ico.getAttribute("src"), loaded: ico.complete && ico.naturalWidth > 0, w: Math.round(ico.getBoundingClientRect().width), h: Math.round(ico.getBoundingClientRect().height) } : null,
        session: s ? { count: s.count, done: s.done, rolling: s.rolling, ticketUsed: s.ticketUsed, cat: !!s.cat, fish: !!s.fish, food: !!s.food, foodResult: s.foodResult ? { who: s.foodResult.who, food: s.foodResult.food, drink: s.foodResult.drink } : null, foodSentence: s.foodSentence || "", foodChatSent: !!s.foodChatSent } : null,
        rollTitle: (g("diceRollTitle") || {}).textContent || "",
        rollSub: (g("diceRollSub") || {}).textContent || "",
        foot: (g("diceFoot") || {}).textContent || "",
        cardClass: card ? card.className : "",
        labels: [0, 1, 2].map(i => (g("diceFoodLbl" + i) || {}).textContent || ""),
        emojis: [0, 1, 2].map(i => (g("diceFoodEmoji" + i) || {}).textContent || ""),
        texts: [0, 1, 2].map(i => (g("diceFoodText" + i) || {}).textContent || ""),
        slotStates: [0, 1, 2].map(i => { const c = g("diceFoodCard" + i); return c ? c.className : ""; }),
        slotEmblems: [1, 2].map(i => { const im = document.querySelector("#diceFoodCard" + i + " img.df-emblem"); return im ? { src: im.getAttribute("src"), loaded: im.complete && im.naturalWidth > 0 } : null; }),
        foodStageShown: vis(g("diceFoodStage")),
        diceStageShown: vis(g("diceStage")),
        sentence: sentEl ? sentEl.textContent : "",
        sentenceShown: !!(sentEl && sentEl.classList.contains("show") && vis(sentEl)),
        sentenceBox: box(sentEl),
        chatBtnShown: !!(chatBtn && chatBtn.classList.contains("show") && vis(chatBtn)),
        chatBtnTxt: chatBtn ? chatBtn.textContent : "",
        chatBtnDisabled: !!(chatBtn && chatBtn.disabled),
        chatBox: box(chatBtn),
        coupangBtnShown: !!(coupBtn && coupBtn.classList.contains("show") && vis(coupBtn)),
        coupangBtnTxt: coupBtn ? coupBtn.textContent : "",
        coupangHref: coupBtn ? (coupBtn.getAttribute("href") || "") : "",
        coupangTarget: coupBtn ? (coupBtn.getAttribute("target") || "") : "",
        coupangRel: coupBtn ? (coupBtn.getAttribute("rel") || "") : "",
        coupangBox: box(coupBtn),
        adNoteShown: !!(adNote && adNote.classList.contains("show") && vis(adNote)),
        adNoteTxt: adNote ? adNote.textContent : "",
        adNoteBox: box(adNote),
        mainShown: (() => { const m = g("diceMainBtn"); return !!(m && m.style.display !== "none"); })(),
        mainTxt: (g("diceMainBtn") || {}).textContent || "",
        rollAllShown: (() => { const b = g("diceRollAllBtn"); return !!(b && b.style.display !== "none"); })(),
        batchBtnShown: vis(g("diceRollHeldAllBtn")),
        afterShown: !!(g("diceAfterRow") && g("diceAfterRow").classList.contains("show")),
        rerollShown: (() => { const b = g("diceRerollBtn"); return !!(b && b.style.display !== "none"); })(),
        rerollTxt: (g("diceRerollTxt") || {}).textContent || "",
        rerollLocked: !!(g("diceRerollBtn") && g("diceRerollBtn").classList.contains("locked")),
        cardBox: card ? box(card) : null,
        docSW: document.documentElement.scrollWidth, vw: window.innerWidth, vh: window.innerHeight,
        toast: (g("toast") || {}).textContent || "",
      };
    },
  };
  // v457: 🎲 한번에 굴리기 · ⚔️ 파이브 다이스 실시간 공개 · /live 주사위·대전중 표시 검증 훅 (게임플레이 영향 없음)
  window.__ws457 = {
    diceRollAll, pvpRollDie, pvpRollRemaining, syncLivePlayers, renderLivePlayersBox,
    getLiveState: () => {
      const box = document.getElementById("livePlayersBox");
      const chips = Array.from(document.querySelectorAll("#livePlayersBox [data-spec-sid]")).map(b => ({
        txt: (b.innerText || b.textContent || "").trim(),
        mg: b.getAttribute("data-minigame") || "",
        bg: getComputedStyle(b).backgroundColor,
        color: getComputedStyle(b).color,
      }));
      return {
        text: box ? (box.innerText || "").replace(/\s+/g, " ").trim() : "",
        expanded: !!window._liveExpanded,
        active: (window._lastLiveActive || []).map(p => ({ sid: p.sid, mode: p.mode || "", sub: p.sub || "", count: p.count || 0, stake: p.stake || 0, nick: p.nick || "" })),
        chips,
      };
    },
  };
  // v446: 🏆 주간 랭킹 주사위 보상 · 랭킹표 보상 아이콘 검증 훅 (게임플레이 영향 없음)
  window.__ws446 = {
    weeklyDiceRewardForRank, computeWeeklyTopN, computeWeeklyTop3, weeklyRewardDiceIconsHtml,
    checkWeeklyRankingRewards, selectRankBoard, renderRankList,
    getState: () => ({
      appVer: APP_VER,
      diceTickets: normDiceTickets(meta.diceTickets),
      skinTickets: Math.max(0, Math.floor(Number(meta.skinTickets) || 0)),
      claimedWeeklyRewards: Object.assign({}, meta.claimedWeeklyRewards || {}),
      diceBadge: (document.getElementById("diceTicketBadge") || {}).textContent || "",
      rankBoard: window._rankBoard || "normal",
      rankMode: window._rankMode || "main",
      banner: Array.from(document.querySelectorAll('[data-weekly-reward-banner="1"]')).map(el => el.textContent),
      rows: Array.from(document.querySelectorAll("#rankList .rank-row")).map(row => {
        const c = row.querySelector(".rank-char");
        const rb = row.getBoundingClientRect();
        const nameEl = row.querySelector(".rank-nick");
        const diceEl = row.querySelector(".rank-dice-reward");
        return {
          rank: ((row.querySelector(".rank-num") || {}).textContent || "").trim(),
          name: nameEl ? nameEl.textContent.trim() : "",
          diceIcons: Array.from(row.querySelectorAll(".rank-dice-reward img")).map(im => im.getAttribute("src")),
          diceCount: row.querySelectorAll(".rank-dice-reward img").length,
          hasReward: !!diceEl,
          h: Math.round(rb.height), w: Math.round(rb.width),
          rowOverflow: row.scrollWidth > row.clientWidth + 1,
          charOverflow: c ? (c.scrollWidth > c.clientWidth + 1) : null,
        };
      }),
      resRowsIcons: Array.from(document.querySelectorAll("#resRankList .rank-row")).map(row => Array.from(row.querySelectorAll(".rank-dice-reward img")).map(im => im.getAttribute("src"))),
    }),
  };
  // v447: 🎲 주사위 1·2개 추가(풀세트 1~5) · 공유 보상(스킨권 + 3주사위 1개) 검증 훅 (게임플레이 영향 없음)
  window.__ws447 = {
    grantShareReward, getShareRewardState, getShareRecordBtnLabel, updateShareRecordBtnLabel,
    normDiceTickets, diceTicketTotal, diceHeldOf, DICE_MODES, DICE_COUNTS,
    getState: () => ({
      appVer: APP_VER,
      diceTickets: normDiceTickets(meta.diceTickets),
      ticketTotal: diceTicketTotal(),
      gold: meta.gold,
      skinTickets: Math.max(0, Math.floor(Number(meta.skinTickets) || 0)),
      shareRewardDate: meta.shareRewardDate || "",
      shareRewardCount: Math.max(0, Math.floor(Number(meta.shareRewardCount) || 0)),
      shareState: getShareRewardState(),
      shareLabel: getShareRecordBtnLabel(),
      shareBtnText: (document.getElementById("shareRecordBtn") || {}).textContent || "",
      badge: (document.getElementById("diceTicketBadge") || {}).textContent || "",
    }),
  };
  // v448: 📬 통합 우편함 검증 훅 (게임플레이 영향 없음)
  window.__ws448 = {
    mailboxEnqueue, checkAdminMail, mailClaimOne, mailClaimAll, openMailboxModal, closeMailboxModal, renderMailboxModal, updateMailboxBadge, getMailList,
    getState: () => ({
      appVer: APP_VER,
      mailCount: getMailList().length,
      badgeText: (document.getElementById("mailboxBadge") || {}).textContent || "",
      badgeShown: !!(document.getElementById("mailboxBadge") && getComputedStyle(document.getElementById("mailboxBadge")).display !== "none"),
      modalOpen: isMailboxModalOpen(),
      modalZ: (() => { const m = document.getElementById("mailboxModal"); return m ? getComputedStyle(m).zIndex : ""; })(),
      chatZ: (() => { const c = document.getElementById("lobbyChatFloat"); return c ? getComputedStyle(c).zIndex : ""; })(),
      claiming: _mailClaiming,
      diceDate: meta.diceDate || "",
      diceTickets: normDiceTickets(meta.diceTickets),
      gold: meta.gold,
      skinTickets: Math.max(0, Math.floor(Number(meta.skinTickets) || 0)),
      localInbox: Array.isArray(meta.localInbox) ? meta.localInbox.map(x => Object.assign({}, x)) : [],
      cloudCache: _mailCache.owner ? { owner: _mailCache.owner, fetched: _mailCache.fetched, ids: _mailCache.items.map(x => x.id) } : null,
      items: getMailList().map(x => ({ id: x.id, src: x._src, title: x.title, msg: x.msg, gold: x.gold, skinTickets: x.skinTickets, diceTickets: x.diceTickets, ts: x.ts })),
      cards: Array.from(document.querySelectorAll("#mailboxList .mail-item")).map(c => c.textContent.replace(/\s+/g, " ").trim()),
      claimAllDisabled: !!(document.getElementById("mailboxClaimAllBtn") && document.getElementById("mailboxClaimAllBtn").disabled),
      emptyText: (document.querySelector("#mailboxList .mail-empty") || {}).textContent || "",
    }),
  };
  // v449: 🎊 2027 신년 감사 선물 1회 발송 검증 훅 (게임플레이 영향 없음)
  window.__ws449 = {
    maybeGrantNewYearGift2027, newYearGift2027Payload, NEW_YEAR_2027_GIFT_END_MS, NEW_YEAR_2027_GIFT_TITLE,
    getState: () => ({
      appVer: APP_VER,
      newYearGift2027Sent: meta.newYearGift2027Sent === true,
      endMs: NEW_YEAR_2027_GIFT_END_MS,
      now: Date.now(),
      giftMails: getMailList().filter(x => String(x.title || "").trim() === NEW_YEAR_2027_GIFT_TITLE).map(x => ({ id: x.id, src: x._src, title: x.title, msg: x.msg, gold: x.gold, skinTickets: x.skinTickets, diceTickets: x.diceTickets, ts: x.ts })),
      mailCount: getMailList().length,
      badgeText: (document.getElementById("mailboxBadge") || {}).textContent || "",
      badgeShown: !!(document.getElementById("mailboxBadge") && getComputedStyle(document.getElementById("mailboxBadge")).display !== "none"),
      toast: (document.getElementById("toast") || {}).textContent || "",
      diceTickets: normDiceTickets(meta.diceTickets),
      skinTickets: Math.max(0, Math.floor(Number(meta.skinTickets) || 0)),
      gold: meta.gold,
      localInbox: Array.isArray(meta.localInbox) ? meta.localInbox.map(x => Object.assign({}, x)) : [],
      items: getMailList().map(x => ({ id: x.id, src: x._src, title: x.title, msg: x.msg, gold: x.gold, skinTickets: x.skinTickets, diceTickets: x.diceTickets, ts: x.ts })),
    }),
  };
  // v450: 💸 전광판 정가 복구 + 🔄 로그아웃·계정 전환 초기화 검증 훅 (게임플레이 영향 없음)
  window.__ws450 = {
    resetMetaToDefault, createDefaultMeta, getActiveAccountNick, setActiveAccountNick, logoutToGate,
    getState: () => ({
      appVer: APP_VER,
      activeAccountNick: getActiveAccountNick(),
      meta: JSON.parse(JSON.stringify(meta)),
      gold: meta.gold,
      skinTickets: Math.max(0, Math.floor(Number(meta.skinTickets) || 0)),
      ownedSkins: Object.assign({}, meta.ownedSkins || {}),
      equippedSkins: Object.assign({}, meta.equippedSkins || {}),
      equipped: Object.assign({}, meta.equipped || {}),
      nodes: Object.assign({}, meta.nodes || {}),
      inv: Object.assign({}, meta.inv || {}),
      cats: Object.assign({}, meta.cats || {}),
      catItems: Object.assign({}, meta.catItems || {}),
      shelterLv: meta.shelterLv,
      shelterRoomView: meta.shelterRoomView,
      churu: meta.churu,
      diceTickets: normDiceTickets(meta.diceTickets),
      diceDate: meta.diceDate || "",
      localInboxCount: Array.isArray(meta.localInbox) ? meta.localInbox.length : 0,
      newYearGift2027Sent: meta.newYearGift2027Sent === true,
      metaRaw: (() => { try { return localStorage.getItem(META_KEY); } catch (e) { return null; } })(),
      metaOwner: (() => { try { return localStorage.getItem(META_OWNER_KEY); } catch (e) { return null; } })(),
      pinRaw: (() => { try { return localStorage.getItem(PIN_KEY); } catch (e) { return null; } })(),
      nickRaw: (() => { try { return localStorage.getItem(NICK_KEY); } catch (e) { return null; } })(),
      activeRaw: (() => { try { return localStorage.getItem(ACTIVE_ACCOUNT_KEY); } catch (e) { return null; } })(),
      resumeRaw: (() => { try { return localStorage.getItem("ws_resume_v1"); } catch (e) { return null; } })(),
      mailCacheOwner: _mailCache.owner,
      accountEpoch: _accountEpoch,
      gateMsg: (document.getElementById("gateMsg") || {}).textContent || "",
      lobbyNick: (document.getElementById("lobbyNick") || {}).textContent || "",
      goldLabel: (document.getElementById("titleGoldAmt") || {}).textContent || "",
      skinTicketLabel: (document.getElementById("titleSkinTicketAmt") || {}).textContent || "",
      gateOpen: !!(document.getElementById("loginGateScreen") && document.getElementById("loginGateScreen").classList.contains("open")),
      lobbyOpen: !!(document.getElementById("titleScreen") && document.getElementById("titleScreen").classList.contains("open")),
      nickValue: (document.getElementById("playerNameInput") || {}).value || "",
      pinValue: (document.getElementById("playerPinInput") || {}).value || "",
    }),
  };
  _bindLangToggle();
  applyLang();
  try { layoutLobbyChatFloat(); } catch (e) {}
  try { lobbyHeartbeat(); } catch (e) {}
  requestAnimationFrame(loop);
  if (TEST_CHEST_MODE) {
    setTimeout(() => openTreasureChest(), 180);
  }
