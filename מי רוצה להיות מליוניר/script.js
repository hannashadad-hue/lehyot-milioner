(() => {
  const $ = id => document.getElementById(id);
  const letters = ['א', 'ב', 'ג', 'ד'];
  const REVEAL_DELAY = 3500;
  const state = { player: 'אלוף', pool: [], questions: [], currentAnswers: [], total: 10, index: 0, score: 0, selected: null, locked: false, musicOn: false, used: { fifty: false, audience: false, switch: false } };
  const sounds = {};
  ['click','correct','wrong','suspense'].forEach(name => {
    try {
      const audio = new Audio(`assets/sounds/${name}.mp3`);
      audio.preload = 'auto';
      audio.addEventListener('error', () => { sounds[name] = null; }, { once: true });
      sounds[name] = audio;
    } catch (_) { sounds[name] = null; }
  });
  const play = name => {
    const audio = sounds[name]; if (!audio) return;
    try { audio.currentTime = 0; const result = audio.play(); if (result?.catch) result.catch(() => {}); } catch (_) {}
  };
  const stop = name => { const audio = sounds[name]; if (!audio) return; try { audio.pause(); audio.currentTime = 0; } catch (_) {} };
  const show = id => document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  const setLightMode = mode => {
    const shell=document.querySelector('.game-shell');
    shell.classList.remove('suspense-mode','correct-mode','wrong-mode');
    if(mode) shell.classList.add(`${mode}-mode`);
  };
  const shuffle = list => { const a = [...list]; for (let i=a.length-1;i;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
  const selectedPool = () => QUESTIONS.filter(q =>
    (!$('storyFilter').value || q.story === $('storyFilter').value) &&
    (!$('levelFilter').value || q.level === $('levelFilter').value)
  );

  function initFilters(){
    const fill = (id, values, allLabel) => {
      $(id).innerHTML = `<option value="">${allLabel}</option>`;
      values.forEach(value => $(id).add(new Option(value, value)));
    };
    fill('storyFilter', [...new Set(QUESTIONS.map(q => q.story))], 'כל הסיפורים');
    fill('levelFilter', [...new Set(QUESTIONS.map(q => q.level))], 'כל הרמות');
    updateFilterCount();
  }
  function updateFilterCount(){
    const count = selectedPool().length;
    $('filterCount').textContent = `${count} שאלות מתאימות לבחירה`;
    $('startBtn').disabled = count === 0;
  }

  function updateMusicButtons(){
    [$('soundToggle'), $('quizSound')].forEach(button => {
      button.textContent = state.musicOn ? '🔊' : '🎵';
      const label = state.musicOn ? 'השתקת מוזיקה' : 'הפעלת מוזיקה';
      button.title = label; button.setAttribute('aria-label', label);
    });
  }
  function startBackgroundMusic(){
    const music = $('bgMusic');
    try { music.volume = .18; const result = music.play(); if (result?.catch) result.catch(() => { state.musicOn=false; updateMusicButtons(); }); }
    catch (_) { state.musicOn=false; updateMusicButtons(); }
  }
  function toggleSound(){
    const music = $('bgMusic'); state.musicOn = !state.musicOn;
    if (state.musicOn) startBackgroundMusic(); else { try { music.pause(); } catch (_) {} }
    updateMusicButtons();
  }
  function startGame(){
    setLightMode(null);
    state.player = $('playerName').value.trim() || 'אלוף';
    const pool = selectedPool();
    if (!pool.length) return;
    const questions = shuffle(pool).slice(0, Math.min(10, pool.length));
    Object.assign(state, { pool, questions, total: questions.length, index: 0, score: 0, selected: null, locked: false, used: {fifty:false,audience:false,switch:false} });
    $('playerDisplay').textContent = state.player;
    $('lockBtn').onclick = lockAnswer;
    ['fiftyBtn','audienceBtn','switchBtn'].forEach(id => $(id).disabled = false);
    show('quizScreen'); buildLadder(); renderQuestion();
    state.musicOn = true; updateMusicButtons(); startBackgroundMusic();
  }
  function buildLadder(){
    $('ladder').innerHTML = Array.from({length:state.total}, (_,i) => `<div class="ladder-step" data-step="${i}"><span>${i+1}</span><b>${(i+1)*100} ⭐</b></div>`).join('');
    updateLadder();
  }
  function updateLadder(){
    document.querySelectorAll('.ladder-step').forEach((el,i) => {
      el.classList.toggle('done', i < state.index); el.classList.toggle('current', i === state.index);
    });
  }
  function renderQuestion(){
    const q = state.questions[state.index]; if (!q) return finish(true);
    state.selected = null; state.locked = false;
    $('storyBadge').textContent = `מקור: ${q.story}`; $('levelBadge').textContent = `רמה: ${q.level}`; $('kindBadge').textContent = q.kind;
    $('questionText').textContent = q.question; $('hintBox').textContent = ''; $('feedback').textContent = '';
    $('progressText').textContent = `שאלה ${state.index+1} מתוך ${state.total}`; $('progressBar').style.width = `${((state.index+1)/state.total)*100}%`;
    $('lockBtn').disabled = true; $('lockBtn').textContent = 'זה הניחוש שלי!';
    state.currentAnswers = shuffle(q.answers);
    $('answers').innerHTML = state.currentAnswers.map((answer,i) => `<button class="answer" data-answer="${encodeURIComponent(answer)}"><span class="letter">${letters[i]}</span><span>${answer}</span></button>`).join('');
    document.querySelectorAll('.answer').forEach(btn => btn.addEventListener('click', () => selectAnswer(btn)));
    updateLadder();
    setTimeout(speakQuestion, 350);
  }
  function selectAnswer(btn){
    if (state.locked) return;
    document.querySelectorAll('.answer').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected'); state.selected = decodeURIComponent(btn.dataset.answer); $('lockBtn').disabled = false;
  }
  function lockAnswer(){
    if (!state.selected || state.locked) return;
    window.speechSynthesis?.cancel?.();
    state.locked = true; $('lockBtn').disabled = true; $('lockBtn').textContent = 'בודקים...';
    setLightMode('suspense');
    play('suspense');
    setTimeout(() => {
      stop('suspense');
      const q = state.questions[state.index]; const correct = state.selected === q.correct;
      document.querySelectorAll('.answer').forEach(btn => {
        const value = decodeURIComponent(btn.dataset.answer);
        if (value === q.correct) btn.classList.add('correct');
        else if (value === state.selected) btn.classList.add('wrong');
        btn.disabled = true;
      });
      if (correct) {
        setLightMode('correct');
        state.score++; play('correct'); $('feedback').textContent = `נכון מאוד! ${q.feedback}`; generateConfetti(26);
        $('lockBtn').textContent = state.index === state.total - 1 ? 'לתוצאה' : 'לשאלה הבאה';
        $('lockBtn').onclick = nextQuestion;
      } else {
        setLightMode('wrong');
        play('wrong'); $('feedback').textContent = `התשובה הנכונה היא: ${q.correct}. אולי תצליח בפעם הבאה!`;
        $('lockBtn').textContent = 'להתחיל מהתחלה';
        $('lockBtn').onclick = startGame;
      }
      $('lockBtn').disabled = false;
      setTimeout(()=>setLightMode(null),1800);
    }, REVEAL_DELAY);
  }
  function nextQuestion(){ state.index++; $('lockBtn').onclick = lockAnswer; if (state.index >= state.total) finish(state.score / state.total >= .7); else renderQuestion(); }
  function useFifty(){
    if(state.used.fifty || state.locked) return; state.used.fifty=true; $('fiftyBtn').disabled=true;
    const q=state.questions[state.index]; shuffle([...document.querySelectorAll('.answer')].filter(b=>decodeURIComponent(b.dataset.answer)!==q.correct)).slice(0,2).forEach(b=>b.classList.add('removed'));
  }
  function useAudience(){
    if(state.used.audience||state.locked)return;
    state.used.audience=true; $('audienceBtn').disabled=true;
    const q=state.questions[state.index];
    const correctIndex=state.currentAnswers.indexOf(q.correct);
    const correctPercent=52+Math.floor(Math.random()*17);
    let remaining=100-correctPercent;
    const percentages=state.currentAnswers.map((_,i)=>i===correctIndex?correctPercent:0);
    const wrongIndexes=percentages.map((_,i)=>i).filter(i=>i!==correctIndex);
    wrongIndexes.forEach((answerIndex,position)=>{
      const value=position===wrongIndexes.length-1?remaining:Math.floor(Math.random()*(remaining+1));
      percentages[answerIndex]=value; remaining-=value;
    });
    $('hintBox').innerHTML=`<div class="audience-title">החברים הצביעו:</div><div class="audience-poll">${percentages.map((value,i)=>`<div><b>${letters[i]}</b><span><i style="width:${value}%"></i></span><strong>${value}%</strong></div>`).join('')}</div>`;
  }
  function useSwitch(){
    if(state.used.switch||state.locked)return; state.used.switch=true;$('switchBtn').disabled=true;
    const used=new Set(state.questions.map(q=>q.question)); const replacement=shuffle(state.pool).find(q=>!used.has(q.question));
    if(replacement) state.questions[state.index]=replacement; else $('feedback').textContent='אין שאלה נוספת בסינון שנבחר.';
    if(replacement) renderQuestion();
  }
  function speakQuestion(){
    if(!$('quizScreen').classList.contains('active')) return;
    if(!('speechSynthesis' in window)) { $('feedback').textContent='הקראה אינה זמינה בדפדפן הזה.'; return; }
    speechSynthesis.cancel(); const q=state.questions[state.index];
    const text=`${state.player}, השאלה שלך מתוך ${q.story}. רמה ${q.level}, תחום ${q.kind}. ${q.question}. ${state.currentAnswers.map((a,i)=>`תשובה ${letters[i]}: ${a}`).join('. ')}`;
    const utterance=new SpeechSynthesisUtterance(text); utterance.lang='he-IL'; utterance.rate=.85; speechSynthesis.speak(utterance);
  }
  function finish(win){
    window.speechSynthesis?.cancel?.(); show('endScreen'); $('finalScore').textContent=`${state.score}/${state.total}`;
    $('endTitle').textContent=state.score===state.total?'אלוף החיות המושלם!':state.score/state.total>=.7?'כל הכבוד, אלוף!':'מסע נהדר!';
    $('endMessage').textContent=`${state.player}, ענית נכון על ${state.score} מתוך ${state.total} שאלות. ${state.score/state.total>=.7?'הגביע שלך!':'במשחק הבא נטפס אפילו גבוה יותר.'}`;
    $('endStars').textContent='⭐'.repeat(Math.max(1,Math.ceil((state.score/state.total)*3))); if(win) generateConfetti(90);
  }
  function generateConfetti(count=60){
    const box=$('confetti'); const colors=['#ffc83d','#56c7bd','#ec6d64','#397fca','#fff'];
    for(let i=0;i<count;i++){const p=document.createElement('i');p.className='confetti-piece';p.style.left=`${Math.random()*100}%`;p.style.background=colors[i%colors.length];p.style.animationDelay=`${Math.random()*.5}s`;p.style.transform=`rotate(${Math.random()*180}deg)`;box.appendChild(p);setTimeout(()=>p.remove(),2100);}
  }
  $('startBtn').onclick=startGame; $('againBtn').onclick=startGame; $('backBtn').onclick=()=>show('startScreen'); $('homeBtn').onclick=()=>show('startScreen');
  $('soundToggle').onclick=toggleSound; $('quizSound').onclick=toggleSound; $('lockBtn').onclick=lockAnswer; $('fiftyBtn').onclick=useFifty; $('audienceBtn').onclick=useAudience; $('switchBtn').onclick=useSwitch; $('speakBtn').onclick=speakQuestion;
  $('howBtn').onclick=()=>$('howDialog').showModal(); $('closeHow').onclick=()=>$('howDialog').close(); $('playerName').addEventListener('keydown',e=>{if(e.key==='Enter')startGame()});
  $('storyFilter').addEventListener('change', updateFilterCount); $('levelFilter').addEventListener('change', updateFilterCount);
  document.addEventListener('click', event => { const button=event.target.closest('button'); if(button && !button.disabled) play('click'); });
  $('bgMusic').addEventListener('error', () => { state.musicOn=false; updateMusicButtons(); }, { once:true });
  updateMusicButtons();
  initFilters();
})();
