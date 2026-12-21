(() => {
// 전역 data.js / sound.js 참조 (file:// 및 HTTP 모두 지원)
const { AGENCIES, AGENCY_MAP, QUESTIONS, CHEATSHEET } = window.YaksaData;
const sfx = window.YaksaSFX;

const WRONG_STORAGE_KEY = 'yaksabeop_wrong_ids_v1';

// ===== DOM 요소 =====
const els = {
  screenLobby: document.getElementById('screen-lobby'),
  screenGame: document.getElementById('screen-game'),
  screenSummary: document.getElementById('screen-summary'),

  btnHome: document.getElementById('btn-home'),
  hudModeBadge: document.getElementById('hud-mode-badge'),
  statProgress: document.getElementById('stat-progress'),
  statCombo: document.getElementById('stat-combo'),
  statAcc: document.getElementById('stat-acc'),
  statTimerWrap: document.getElementById('stat-timer-wrap'),
  statTimer: document.getElementById('stat-timer'),
  wrongCountBadge: document.getElementById('wrong-count-badge'),
  lobbyWrongCount: document.getElementById('lobby-wrong-count'),

  btnCheatsheet: document.getElementById('btn-cheatsheet'),
  btnLobbyCheat: document.getElementById('btn-lobby-cheat'),
  btnWrongNote: document.getElementById('btn-wrong-note'),
  btnSound: document.getElementById('btn-sound'),
  btnStart: document.getElementById('btn-start'),

  categoryChips: document.getElementById('category-chips'),
  modeBtns: document.querySelectorAll('.mode-btn'),

  missionTag: document.getElementById('mission-tag'),
  missionStep: document.getElementById('mission-step'),
  missionPrompt: document.getElementById('mission-prompt'),
  townStage: document.getElementById('town-stage'),
  canvas: document.getElementById('town-canvas'),
  quickBar: document.getElementById('quick-bar'),

  stampOverlay: document.getElementById('stamp-overlay'),
  stampBox: document.getElementById('stamp-box'),
  stampSpeech: document.getElementById('stamp-speech'),

  npcModal: document.getElementById('npc-modal'),
  npcAvatar: document.getElementById('npc-avatar'),
  npcName: document.getElementById('npc-name'),
  npcGreeting: document.getElementById('npc-greeting'),
  npcQuestionEcho: document.getElementById('npc-question-echo'),
  procGrid: document.getElementById('proc-grid'),
  npcFeedback: document.getElementById('npc-feedback'),
  btnCloseNpc: document.getElementById('btn-close-npc'),

  resultPopup: document.getElementById('result-popup'),
  resultBadge: document.getElementById('result-badge'),
  resultAnswer: document.getElementById('result-answer'),
  resultExp: document.getElementById('result-exp'),
  resultTip: document.getElementById('result-tip'),
  btnNext: document.getElementById('btn-next'),

  summaryEmoji: document.getElementById('summary-emoji'),
  summaryTitle: document.getElementById('summary-title'),
  sumCorrect: document.getElementById('sum-correct'),
  sumReject: document.getElementById('sum-reject'),
  sumCombo: document.getElementById('sum-combo'),
  sumAcc: document.getElementById('sum-acc'),
  summaryWrongSection: document.getElementById('summary-wrong-section'),
  summaryWrongList: document.getElementById('summary-wrong-list'),
  btnRetryWrong: document.getElementById('btn-retry-wrong'),
  btnPlayAgain: document.getElementById('btn-play-again'),
  btnBackLobby: document.getElementById('btn-back-lobby'),

  modalCheatsheet: document.getElementById('modal-cheatsheet'),
  btnCloseCheat: document.getElementById('btn-close-cheat'),
  sheetTabs: document.querySelectorAll('.sheet-tab'),
  sheetSearch: document.getElementById('sheet-search'),
  sheetBody: document.getElementById('sheet-body'),

  modalWrong: document.getElementById('modal-wrong'),
  btnCloseWrong: document.getElementById('btn-close-wrong'),
  btnStartWrongMode: document.getElementById('btn-start-wrong-mode'),
  btnClearWrong: document.getElementById('btn-clear-wrong'),
  wrongModalBody: document.getElementById('wrong-modal-body')
};

const ctx = els.canvas.getContext('2d');

// ===== 상태 =====
const state = {
  screen: 'lobby', // lobby | game | summary
  category: 'all',
  mode: 'sprint15', // sprint15 | all | timeattack
  wrongIds: loadWrongIds(),

  deck: [],
  currentIndex: 0,
  currentQuestion: null,
  currentChoices: [],
  currentClean: true, // 이번 문제에서 한 번도 빠꾸 안 먹었는지

  phase: 'move', // move | dash | npc | result | stamp
  combo: 0,
  maxCombo: 0,
  solvedCount: 0,
  cleanCount: 0,
  rejectCount: 0,
  sessionWrongIds: new Set(),

  timerLeft: 60,
  timerInterval: null,

  // 플레이어 (1000x600 논리 좌표)
  player: {
    x: 500,
    y: 315,
    vx: 0,
    vy: 0,
    targetAgency: null,
    dashFrom: null,
    dashProgress: 0,
    facing: 1,
    bob: 0,
    trail: []
  },
  keys: new Set(),
  hoverAgencyId: null,
  stampTimeout: null,
  activeSheetTab: 'agencies'
};

// ===== 유틸 =====
function loadWrongIds() {
  try {
    const raw = localStorage.getItem(WRONG_STORAGE_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw));
  } catch {
    return new Set();
  }
}

function saveWrongIds() {
  try {
    localStorage.setItem(WRONG_STORAGE_KEY, JSON.stringify([...state.wrongIds]));
  } catch {}
  updateWrongBadges();
}

function updateWrongBadges() {
  const cnt = state.wrongIds.size;
  els.wrongCountBadge.textContent = cnt;
  els.lobbyWrongCount.textContent = cnt;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function showScreen(name) {
  state.screen = name;
  els.screenLobby.classList.toggle('hidden', name !== 'lobby');
  els.screenGame.classList.toggle('hidden', name !== 'game');
  els.screenSummary.classList.toggle('hidden', name !== 'summary');
  els.hudModeBadge.classList.toggle('hidden', name !== 'game');
}

// ===== 하단 퀵바 생성 =====
function buildQuickBar() {
  els.quickBar.innerHTML = '';
  AGENCIES.forEach(ag => {
    const btn = document.createElement('button');
    btn.className = 'quick-btn';
    btn.dataset.agency = ag.id;
    btn.innerHTML = `
      <span class="quick-key">${ag.key}</span>
      <span class="quick-icon">${ag.icon}</span>
      <span class="quick-name">${ag.shortName}</span>
    `;
    btn.addEventListener('click', () => {
      if (state.screen === 'game' && (state.phase === 'move' || state.phase === 'stamp')) {
        dashToAgency(ag);
      }
    });
    els.quickBar.appendChild(btn);
  });
}

// ===== 게임 시작 / 진행 =====
function getFilteredQuestions(cat) {
  if (cat === 'all') return QUESTIONS;
  if (cat === 'wrong') return QUESTIONS.filter(q => state.wrongIds.has(q.id));
  return QUESTIONS.filter(q => q.category === cat);
}

function startGame(overrideCategory = null, overrideMode = null) {
  const cat = overrideCategory || state.category;
  const mode = overrideMode || state.mode;
  state.category = cat;
  state.mode = mode;

  const pool = getFilteredQuestions(cat);
  if (pool.length === 0) {
    alert('선택한 범위에 문제가 없습니다! (빠꾸노트가 비어있다면 먼저 게임을 플레이해 보세요.)');
    return;
  }

  let deck = shuffle(pool);
  if (mode === 'sprint15') {
    deck = deck.slice(0, Math.min(15, deck.length));
  } else if (mode === 'timeattack') {
    // 무한 셔플 대비 넉넉히 복사
    while (deck.length < 120) {
      deck = deck.concat(shuffle(pool));
    }
  }

  state.deck = deck;
  state.currentIndex = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.solvedCount = 0;
  state.cleanCount = 0;
  state.rejectCount = 0;
  state.sessionWrongIds = new Set();

  clearInterval(state.timerInterval);
  if (mode === 'timeattack') {
    state.timerLeft = 60;
    els.statTimerWrap.classList.remove('hidden');
    els.statTimer.textContent = `${state.timerLeft}s`;
    els.hudModeBadge.textContent = '⏱️ 60초 타임어택';
    state.timerInterval = setInterval(() => {
      if (state.screen !== 'game') return;
      state.timerLeft--;
      els.statTimer.textContent = `${state.timerLeft}s`;
      if (state.timerLeft <= 0) {
        clearInterval(state.timerInterval);
        finishGame();
      }
    }, 1000);
  } else {
    els.statTimerWrap.classList.add('hidden');
    els.hudModeBadge.textContent = mode === 'sprint15' ? '⚡ 15문제 스피드런' : '📚 전체 완주';
  }

  showScreen('game');
  loadCurrentQuestion();
}

function loadCurrentQuestion() {
  if (state.mode !== 'timeattack' && state.currentIndex >= state.deck.length) {
    finishGame();
    return;
  }
  if (state.currentIndex >= state.deck.length) {
    state.deck = state.deck.concat(shuffle(getFilteredQuestions(state.category)));
  }

  const q = state.deck[state.currentIndex];
  state.currentQuestion = q;
  state.currentClean = true;
  state.phase = 'move';

  // 플레이어 중앙으로 즉시 복귀 (짧고 일관된 동선!)
  state.player.x = 500;
  state.player.y = 315;
  state.player.targetAgency = null;
  state.player.trail = [];

  els.npcModal.classList.add('hidden');
  els.resultPopup.classList.add('hidden');
  els.stampOverlay.classList.add('hidden');

  els.missionTag.textContent = q.tag;
  els.missionStep.textContent = 'STEP 1. 알맞은 행정기관으로 이동! (클릭 / 1~9 / WASD)';
  els.missionPrompt.textContent = q.prompt;

  updateHUD();
}

function updateHUD() {
  if (state.mode === 'timeattack') {
    els.statProgress.textContent = `${state.solvedCount}건`;
  } else {
    els.statProgress.textContent = `${Math.min(state.currentIndex + 1, state.deck.length)}/${state.deck.length}`;
  }
  els.statCombo.textContent = `${state.combo}🔥`;
  const totalAttempts = state.solvedCount + state.rejectCount;
  const acc = totalAttempts === 0 ? 100 : Math.round((state.cleanCount / Math.max(1, state.solvedCount + (state.currentClean ? 0 : 1))) * 100);
  els.statAcc.textContent = `${Math.min(100, acc)}%`;
}

// ===== 초고속 대시 & 도착 처리 =====
function dashToAgency(agency) {
  if (state.stampTimeout) {
    clearTimeout(state.stampTimeout);
    els.stampOverlay.classList.add('hidden');
  }
  sfx.dash();
  state.phase = 'dash';
  state.player.targetAgency = agency;
  state.player.dashFrom = { x: state.player.x, y: state.player.y };
  state.player.dashProgress = 0;
  state.player.facing = agency.x >= state.player.x ? 1 : -1;
}

function onArriveAgency(agency) {
  const q = state.currentQuestion;
  if (!q) return;

  const isCorrectAgency = q.agencies.includes(agency.id);

  if (!isCorrectAgency) {
    // 1단계 빠꾸!! (잘못된 행정기관)
    handleReject(agency, 'agency');
    return;
  }

  // 절차 불필요(직행) 부스면 바로 정답 처리!
  if (agency.id === 'none') {
    handleApprove(agency);
    return;
  }

  // 2단계: 올바른 기관 도착 → 민원 창구 모달 오픈!
  sfx.arrive();
  state.phase = 'npc';
  els.missionStep.textContent = `STEP 2. ${agency.name}에게 알맞은 행정절차를 선택하세요! (1~4)`;

  els.npcAvatar.textContent = agency.icon;
  els.npcAvatar.style.background = agency.bg;
  els.npcName.textContent = `${agency.name} (${agency.npcTitle})`;
  els.npcGreeting.textContent = '잘 찾아오셨습니다! 어떤 행정절차로 접수하시겠어요?';
  els.npcQuestionEcho.textContent = q.prompt;
  els.npcFeedback.classList.add('hidden');

  state.currentChoices = shuffle(q.choices);
  els.procGrid.innerHTML = '';
  state.currentChoices.forEach((choice, idx) => {
    const btn = document.createElement('button');
    btn.className = 'proc-btn';
    btn.innerHTML = `<span class="proc-key">${idx + 1}</span><span>${choice}</span>`;
    btn.addEventListener('click', () => handleProcedureChoice(choice, btn, agency));
    els.procGrid.appendChild(btn);
  });

  els.npcModal.classList.remove('hidden');
}

function handleProcedureChoice(choice, btnEl, agency) {
  if (state.phase !== 'npc') return;
  const q = state.currentQuestion;

  if (choice === q.procedure) {
    handleApprove(agency);
  } else {
    // 2단계 빠꾸!! (기관은 맞았는데 절차 오답!)
    btnEl.classList.add('wrong');
    btnEl.disabled = true;
    handleReject(agency, 'procedure', choice);
  }
}

function handleReject(agency, reason, wrongChoice = '') {
  sfx.reject();
  state.combo = 0;
  state.rejectCount++;
  state.currentClean = false;

  const q = state.currentQuestion;
  state.sessionWrongIds.add(q.id);
  state.wrongIds.add(q.id);
  saveWrongIds();
  updateHUD();

  // 화면 흔들림
  els.townStage.classList.remove('shake');
  void els.townStage.offsetWidth;
  els.townStage.classList.add('shake');

  if (reason === 'agency') {
    state.phase = 'stamp';
    const speech = pickRandom(agency.rejectLines);
    els.stampBox.textContent = '빠꾸! 반려!';
    els.stampSpeech.textContent = `${agency.icon} ${agency.npcTitle}: "${speech}"`;
    els.stampOverlay.classList.remove('hidden');

    // 중앙으로 살짝 튕겨남
    state.player.x = 500;
    state.player.y = 315;
    state.player.trail = [];

    if (state.stampTimeout) clearTimeout(state.stampTimeout);
    state.stampTimeout = setTimeout(() => {
      els.stampOverlay.classList.add('hidden');
      if (state.phase === 'stamp') state.phase = 'move';
    }, 1050);
  } else {
    // 창구 안에서 절차 빠꾸
    const speech = pickRandom(agency.wrongProcLines);
    els.npcFeedback.textContent = `🚨 [빠꾸!] "${wrongChoice}"(은)는 틀렸습니다! ${speech}`;
    els.npcFeedback.classList.remove('hidden');
  }
}

function handleApprove(agency) {
  const q = state.currentQuestion;
  state.phase = 'result';
  state.solvedCount++;

  let graduated = false;
  if (state.currentClean) {
    state.cleanCount++;
    state.combo++;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    // 빠꾸노트에 있던 문제를 원샷으로 맞히면 졸업!
    if (state.wrongIds.has(q.id)) {
      state.wrongIds.delete(q.id);
      saveWrongIds();
      graduated = true;
    }
  }

  sfx.approve(state.combo);
  updateHUD();

  els.npcModal.classList.add('hidden');
  els.stampOverlay.classList.add('hidden');

  const allAgencyNames = q.agencies.map(id => AGENCY_MAP[id].name).join(' / ');
  els.resultBadge.textContent = graduated
    ? '🎓 접수 완료! (빠꾸노트 졸업!)'
    : state.currentClean
      ? `✅ 원샷 접수 완료! (${state.combo}콤보)`
      : '✅ 보완 접수 완료!';

  els.resultAnswer.textContent = `${allAgencyNames} → [${q.procedure}]`;
  els.resultExp.textContent = q.explanation;
  els.resultTip.textContent = `💡 암기 팁: ${q.tip}`;
  els.resultPopup.classList.remove('hidden');
}

function nextQuestion() {
  if (state.phase !== 'result') return;
  state.currentIndex++;
  loadCurrentQuestion();
}

function finishGame() {
  clearInterval(state.timerInterval);
  sfx.finish();
  showScreen('summary');

  const acc = state.solvedCount === 0 ? 0 : Math.round((state.cleanCount / state.solvedCount) * 100);
  els.sumCorrect.textContent = `${state.solvedCount}건`;
  els.sumReject.textContent = `${state.rejectCount}회`;
  els.sumCombo.textContent = `${state.maxCombo}🔥`;
  els.sumAcc.textContent = `${acc}%`;

  if (acc >= 90 && state.solvedCount > 0) {
    els.summaryEmoji.textContent = '🏆';
    els.summaryTitle.textContent = '약사법 행정 마스터!';
  } else if (acc >= 70) {
    els.summaryEmoji.textContent = '🎉';
    els.summaryTitle.textContent = '훌륭한 행정런이었어요!';
  } else {
    els.summaryEmoji.textContent = '💪';
    els.summaryTitle.textContent = '빠꾸먹으며 외우는 게 국시 지름길!';
  }

  const wrongArr = [...state.sessionWrongIds].map(id => QUESTIONS.find(q => q.id === id)).filter(Boolean);
  if (wrongArr.length > 0) {
    els.summaryWrongSection.classList.remove('hidden');
    els.btnRetryWrong.classList.remove('hidden');
    els.summaryWrongList.innerHTML = wrongArr
      .map(q => {
        const agNames = q.agencies.map(id => AGENCY_MAP[id].shortName).join('·');
        return `<li><strong>${q.prompt}</strong><br><span style="color:#2563eb;font-weight:800;">정답: ${agNames} → ${q.procedure}</span></li>`;
      })
      .join('');
  } else {
    els.summaryWrongSection.classList.add('hidden');
    els.btnRetryWrong.classList.add('hidden');
  }
}

// ===== 2D 캔버스 렌더링 & 이동 루프 =====
function getBoothRect(ag) {
  const w = 152;
  const h = 78;
  return { x: ag.x - w / 2, y: ag.y - h / 2, w, h };
}

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function renderTown(dt) {
  ctx.clearRect(0, 0, 1000, 600);

  // 배경 공원 잔디
  ctx.fillStyle = '#e8f5e9';
  ctx.fillRect(0, 0, 1000, 600);

  // 타일 격자 은은하게
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= 1000; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 600); ctx.stroke();
  }
  for (let y = 0; y <= 600; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1000, y); ctx.stroke();
  }

  // 중앙 광장에서 각 부스로 이어지는 짧은 보도블럭 길
  AGENCIES.forEach(ag => {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(500, 315);
    ctx.lineTo(ag.x, ag.y);
    ctx.stroke();

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(500, 315);
    ctx.lineTo(ag.x, ag.y);
    ctx.stroke();
  });

  // 중앙 광장 원형
  ctx.beginPath();
  ctx.arc(500, 315, 62, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#94a3b8';
  ctx.stroke();

  ctx.fillStyle = '#64748b';
  ctx.font = '700 12px Pretendard, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('행정타운 광장', 500, 355);

  // 각 행정기관 부스 렌더링
  AGENCIES.forEach(ag => {
    const rect = getBoothRect(ag);
    const isHover = state.hoverAgencyId === ag.id;
    const dist = Math.hypot(state.player.x - ag.x, state.player.y - ag.y);
    const isNear = dist < 96;

    // 그림자
    drawRoundedRect(rect.x + 2, rect.y + 5, rect.w, rect.h, 14);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
    ctx.fill();

    // 부스 본체
    drawRoundedRect(rect.x, rect.y, rect.w, rect.h, 14);
    ctx.fillStyle = isHover || isNear ? '#ffffff' : ag.bg;
    ctx.fill();
    ctx.lineWidth = isHover || isNear ? 3.5 : 2;
    ctx.strokeStyle = ag.color;
    ctx.stroke();

    // 상단 컬러 헤더 띠
    drawRoundedRect(rect.x, rect.y, rect.w, 10, 8);
    ctx.fillStyle = ag.color;
    ctx.fill();

    // 숫자키 뱃지
    drawRoundedRect(rect.x + 8, rect.y + 16, 22, 22, 6);
    ctx.fillStyle = ag.color;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 12px Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ag.key, rect.x + 19, rect.y + 31);

    // 아이콘
    ctx.font = '26px sans-serif';
    ctx.fillText(ag.icon, rect.x + 48, rect.y + 44);

    // 기관명
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 14px Pretendard, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ag.shortName, rect.x + 68, rect.y + 39);

    // 서브 라벨
    ctx.fillStyle = '#475569';
    ctx.font = '600 10.5px Pretendard, sans-serif';
    ctx.fillText(ag.subLabel.slice(0, 12), rect.x + 68, rect.y + 56);
  });

  // 플레이어 대시 잔상
  state.player.trail.forEach((pt, i) => {
    const alpha = ((i + 1) / state.player.trail.length) * 0.35;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 14, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(37, 99, 235, ${alpha})`;
    ctx.fill();
  });

  // 플레이어 캐릭터 (하얀 가운 입은 약사/한약사)
  const px = state.player.x;
  const py = state.player.y - Math.abs(Math.sin(state.player.bob)) * 6;

  // 발 그림자
  ctx.beginPath();
  ctx.ellipse(state.player.x, state.player.y + 18, 15, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.fill();

  // 몸통 (가운)
  drawRoundedRect(px - 14, py - 6, 28, 24, 8);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

  // 넥타이/안쪽 옷
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(px - 3, py - 4, 6, 14);

  // 머리
  ctx.beginPath();
  ctx.arc(px, py - 15, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#fde68a';
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 눈
  ctx.fillStyle = '#0f172a';
  const eyeOffset = state.player.facing * 3;
  ctx.beginPath();
  ctx.arc(px - 3 + eyeOffset, py - 16, 2, 0, Math.PI * 2);
  ctx.arc(px + 4 + eyeOffset, py - 16, 2, 0, Math.PI * 2);
  ctx.fill();

  // 손에 든 서류
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(px + (state.player.facing > 0 ? 11 : -20), py - 2, 9, 12);
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(px + (state.player.facing > 0 ? 11 : -20), py - 2, 9, 12);
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (state.screen === 'game') {
    updateMovement(dt);
    renderTown(dt);
  }
  requestAnimationFrame(loop);
}

function updateMovement(dt) {
  const p = state.player;

  if (state.phase === 'dash' && p.targetAgency) {
    // 0.2초 만에 초고속 대시!
    p.dashProgress += dt / 0.2;
    p.bob += dt * 32;
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 7) p.trail.shift();

    const t = Math.min(1, p.dashProgress);
    const ease = 1 - Math.pow(1 - t, 3);
    p.x = p.dashFrom.x + (p.targetAgency.x - p.dashFrom.x) * ease;
    p.y = p.dashFrom.y + (p.targetAgency.y - p.dashFrom.y) * ease;

    if (t >= 1) {
      const ag = p.targetAgency;
      p.targetAgency = null;
      p.trail = [];
      onArriveAgency(ag);
    }
    return;
  }

  if (state.phase === 'move') {
    let dx = 0;
    let dy = 0;
    if (state.keys.has('ArrowUp') || state.keys.has('KeyW')) dy -= 1;
    if (state.keys.has('ArrowDown') || state.keys.has('KeyS')) dy += 1;
    if (state.keys.has('ArrowLeft') || state.keys.has('KeyA')) dx -= 1;
    if (state.keys.has('ArrowRight') || state.keys.has('KeyD')) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      const speed = 560; // 초고속 이동!
      p.x = Math.max(30, Math.min(970, p.x + (dx / len) * speed * dt));
      p.y = Math.max(30, Math.min(570, p.y + (dy / len) * speed * dt));
      if (dx !== 0) p.facing = dx > 0 ? 1 : -1;
      p.bob += dt * 18;

      // 부스 안에 쏙 들어가면 자동 도착!
      for (const ag of AGENCIES) {
        if (Math.hypot(p.x - ag.x, p.y - ag.y) < 52) {
          onArriveAgency(ag);
          break;
        }
      }
    } else {
      p.bob = 0;
    }
  }
}

// ===== 캔버스 마우스 인터랙션 =====
function getCanvasPos(e) {
  const rect = els.canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * 1000,
    y: ((e.clientY - rect.top) / rect.height) * 600
  };
}

function findAgencyAt(x, y) {
  for (const ag of AGENCIES) {
    const r = getBoothRect(ag);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      return ag;
    }
  }
  return null;
}

els.canvas.addEventListener('mousemove', e => {
  const pos = getCanvasPos(e);
  const ag = findAgencyAt(pos.x, pos.y);
  state.hoverAgencyId = ag ? ag.id : null;
  els.canvas.style.cursor = ag ? 'pointer' : 'default';
});

els.canvas.addEventListener('click', e => {
  if (state.screen !== 'game') return;
  if (state.phase !== 'move' && state.phase !== 'stamp') return;
  const pos = getCanvasPos(e);
  const ag = findAgencyAt(pos.x, pos.y);
  if (ag) dashToAgency(ag);
});

// ===== 키보드 단축키 =====
window.addEventListener('keydown', e => {
  // 검색창 입력 중에는 무시
  if (document.activeElement === els.sheetSearch) {
    if (e.key === 'Escape') closeAllModals();
    return;
  }

  if (e.key === 'Tab') {
    e.preventDefault();
    if (els.modalCheatsheet.classList.contains('hidden')) openCheatsheet();
    else closeAllModals();
    return;
  }

  if (e.key === 'Escape') {
    if (!els.modalCheatsheet.classList.contains('hidden') || !els.modalWrong.classList.contains('hidden')) {
      closeAllModals();
      return;
    }
    if (state.screen === 'game' && state.phase === 'npc') {
      els.npcModal.classList.add('hidden');
      state.phase = 'move';
      state.player.x = 500;
      state.player.y = 315;
      return;
    }
  }

  if (state.screen !== 'game') return;
  if (!els.modalCheatsheet.classList.contains('hidden') || !els.modalWrong.classList.contains('hidden')) return;

  state.keys.add(e.code);

  // 결과 팝업에서 Space/Enter → 즉시 다음 문제!
  if (state.phase === 'result' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault();
    nextQuestion();
    return;
  }

  // NPC 민원 창구에서 숫자 1~4 → 절차 즉시 선택!
  if (state.phase === 'npc') {
    const idx = parseInt(e.key, 10) - 1;
    if (idx >= 0 && idx < state.currentChoices.length) {
      const btns = els.procGrid.querySelectorAll('.proc-btn');
      if (btns[idx] && !btns[idx].disabled) {
        btns[idx].click();
      }
    }
    return;
  }

  // 이동 중 숫자 1~9 → 해당 기관으로 초고속 대시!
  if (state.phase === 'move' || state.phase === 'stamp') {
    const ag = AGENCIES.find(a => a.key === e.key);
    if (ag) {
      dashToAgency(ag);
      return;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      // 가장 가까운 부스와 대화
      let nearest = null;
      let minDist = 110;
      for (const a of AGENCIES) {
        const d = Math.hypot(state.player.x - a.x, state.player.y - a.y);
        if (d < minDist) {
          minDist = d;
          nearest = a;
        }
      }
      if (nearest) onArriveAgency(nearest);
    }
  }
});

window.addEventListener('keyup', e => {
  state.keys.delete(e.code);
});

// ===== 요약 도감 & 빠꾸노트 모달 =====
function openCheatsheet() {
  els.modalWrong.classList.add('hidden');
  els.modalCheatsheet.classList.remove('hidden');
  renderCheatsheet();
}

function renderCheatsheet() {
  const kw = els.sheetSearch.value.trim().toLowerCase();
  const tab = state.activeSheetTab;
  let rows = [];

  if (tab === 'agencies') {
    rows = QUESTIONS.filter(q => q.category !== 'exam').map(q => {
      const ag = q.agencies.map(id => AGENCY_MAP[id].name).join(' / ');
      return [`[${q.tag}] ${q.prompt}`, `${ag} → ${q.procedure}`];
    });
  } else if (tab === 'periods') {
    rows = CHEATSHEET.periods;
  } else if (tab === 'ordinances') {
    rows = CHEATSHEET.ordinances;
  } else if (tab === 'people') {
    rows = CHEATSHEET.peopleAndEdu;
  } else if (tab === 'narcotics') {
    rows = CHEATSHEET.narcoticsFlow;
  }

  if (kw) {
    rows = rows.filter(([l, r]) => l.toLowerCase().includes(kw) || r.toLowerCase().includes(kw));
  }

  if (rows.length === 0) {
    els.sheetBody.innerHTML = '<div style="text-align:center;color:#64748b;padding:24px;">검색 결과가 없습니다.</div>';
    return;
  }

  els.sheetBody.innerHTML = rows
    .map(([left, right]) => `
      <div class="sheet-row">
        <div><strong>${left}</strong></div>
        <div class="ans">${right}</div>
      </div>
    `)
    .join('');
}

function openWrongModal() {
  els.modalCheatsheet.classList.add('hidden');
  els.modalWrong.classList.remove('hidden');
  const list = QUESTIONS.filter(q => state.wrongIds.has(q.id));
  if (list.length === 0) {
    els.wrongModalBody.innerHTML = '<div style="text-align:center;color:#64748b;padding:28px;">아직 빠꾸먹은 문제가 없습니다! 완벽해요 🎉</div>';
    return;
  }
  els.wrongModalBody.innerHTML = list
    .map(q => {
      const ag = q.agencies.map(id => AGENCY_MAP[id].name).join(' / ');
      return `
        <div class="sheet-row">
          <div><strong>[${q.tag}]</strong> ${q.prompt}</div>
          <div class="ans">${ag} → ${q.procedure}<br><span style="font-weight:500;color:#475569;font-size:12px;">${q.tip}</span></div>
        </div>
      `;
    })
    .join('');
}

function closeAllModals() {
  els.modalCheatsheet.classList.add('hidden');
  els.modalWrong.classList.add('hidden');
}

// ===== 이벤트 바인딩 =====
els.categoryChips.addEventListener('click', e => {
  const btn = e.target.closest('.chip');
  if (!btn) return;
  els.categoryChips.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  btn.classList.add('active');
  state.category = btn.dataset.cat;
});

els.modeBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    els.modeBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.mode = btn.dataset.mode;
  });
});

els.btnStart.addEventListener('click', () => startGame());
els.btnHome.addEventListener('click', () => {
  clearInterval(state.timerInterval);
  showScreen('lobby');
});
els.btnBackLobby.addEventListener('click', () => showScreen('lobby'));
els.btnPlayAgain.addEventListener('click', () => startGame());
els.btnRetryWrong.addEventListener('click', () => startGame('wrong', 'all'));

els.btnNext.addEventListener('click', () => nextQuestion());
els.btnCloseNpc.addEventListener('click', () => {
  els.npcModal.classList.add('hidden');
  state.phase = 'move';
  state.player.x = 500;
  state.player.y = 315;
});

els.btnCheatsheet.addEventListener('click', openCheatsheet);
els.btnLobbyCheat.addEventListener('click', openCheatsheet);
els.btnCloseCheat.addEventListener('click', closeAllModals);
els.sheetTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    els.sheetTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    state.activeSheetTab = tab.dataset.tab;
    renderCheatsheet();
  });
});
els.sheetSearch.addEventListener('input', renderCheatsheet);

els.btnWrongNote.addEventListener('click', openWrongModal);
els.btnCloseWrong.addEventListener('click', closeAllModals);
els.btnStartWrongMode.addEventListener('click', () => {
  closeAllModals();
  startGame('wrong', 'all');
});
els.btnClearWrong.addEventListener('click', () => {
  if (confirm('빠꾸노트 기록을 모두 초기화할까요?')) {
    state.wrongIds.clear();
    saveWrongIds();
    openWrongModal();
  }
});

els.btnSound.addEventListener('click', () => {
  const on = sfx.toggle();
  els.btnSound.textContent = on ? '🔊' : '🔇';
});

// 배경 클릭 시 모달 닫기
[els.modalCheatsheet, els.modalWrong].forEach(backdrop => {
  backdrop.addEventListener('click', e => {
    if (e.target === backdrop) closeAllModals();
  });
});

// 초기화
buildQuickBar();
updateWrongBadges();
requestAnimationFrame(loop);
})();
