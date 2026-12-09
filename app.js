const STORAGE_KEY = "studymate-ai-v1";
let state = loadState();
let currentCard = 0;
let cardFlipped = false;
let activeQuiz = 0;
let quizAnswered = false;
let toastTimer;

function loadState() {
  try { return {...{tasks:[],cards:[],quizzes:[],quizRuns:0,studySessions:[]}, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")}; }
  catch { return {tasks:[],cards:[],quizzes:[],quizRuns:0,studySessions:[]}; }
}
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  renderAll();
}
function $(id) { return document.getElementById(id); }
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function notify(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}
const pageNames = {dashboard:"ホーム",planner:"学習計画",cards:"暗記カード",quiz:"小テスト",writing:"文章チェック",records:"学習記録",backup:"データ管理"};
function showPage(name) {
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === `page-${name}`));
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.page === name));
  $("pageName").textContent = pageNames[name] || "ホーム";
  document.querySelector(".sidebar").classList.remove("open");
  window.scrollTo({top:0,behavior:"smooth"});
}
document.addEventListener("click", e => {
  const button = e.target.closest("[data-page]");
  if (button) showPage(button.dataset.page);
});
$("menuToggle").addEventListener("click", () => $("menuToggle").closest(".main") && document.querySelector(".sidebar").classList.toggle("open"));

$("taskForm").addEventListener("submit", e => {
  e.preventDefault();
  state.tasks.push({id:createId(), title:$("taskTitle").value.trim(), subject:$("taskSubject").value.trim(), date:$("taskDate").value, done:false});
  $("taskForm").reset(); saveState(); notify("学習タスクを追加しました。");
});
$("cardForm").addEventListener("submit", e => {
  e.preventDefault();
  state.cards.push({id:createId(), front:$("cardFront").value.trim(), back:$("cardBack").value.trim(), subject:$("cardSubject").value.trim()});
  $("cardForm").reset(); currentCard = state.cards.length - 1; cardFlipped = false; saveState(); notify("暗記カードを保存しました。");
});
$("quizForm").addEventListener("submit", e => {
  e.preventDefault();
  state.quizzes.push({id:createId(), question:$("quizQuestion").value.trim(), options:[$("optionA").value.trim(),$("optionB").value.trim(),$("optionC").value.trim(),$("optionD").value.trim()], answer:Number($("correctOption").value), explanation:$("quizExplanation").value.trim()});
  $("quizForm").reset(); activeQuiz = state.quizzes.length - 1; quizAnswered = false; saveState(); notify("問題を保存しました。");
});

function renderTasks() {
  const list = $("taskList");
  $("taskTotal").textContent = `${state.tasks.length}件`;
  const sorted = [...state.tasks].sort((a,b) => (a.date || "9999").localeCompare(b.date || "9999"));
  list.innerHTML = sorted.length ? sorted.map(t => `<div class="task-row ${t.done?"task-done":""}">
    <input type="checkbox" aria-label="完了にする" data-task-toggle="${t.id}" ${t.done?"checked":""}>
    <div class="task-info"><b>${escapeHTML(t.title)}</b><small>${escapeHTML(t.subject || "科目未設定")} · ${t.date ? escapeHTML(t.date) : "期限なし"}</small></div>
    <button class="delete-btn" data-task-delete="${t.id}" aria-label="削除">×</button></div>`).join("") : '<div class="empty-state">まだタスクがありません。最初の学習計画を追加しましょう。</div>';
  const today = new Date().toISOString().slice(0,10);
  const todayTasks = state.tasks.filter(t => !t.done && (!t.date || t.date <= today));
  $("todayTasks").innerHTML = todayTasks.length ? todayTasks.slice(0,5).map(t => `<div class="task-row"><span class="status-dot"></span><div class="task-info"><b>${escapeHTML(t.title)}</b><small>${escapeHTML(t.subject || "科目未設定")}</small></div></div>`).join("") : '<div class="empty-state">今日が期限の未完了タスクはありません。</div>';
}
$("taskList").addEventListener("change", e => {
  const id = e.target.dataset.taskToggle; if (!id) return;
  const task = state.tasks.find(t => t.id === id); if (task) task.done = e.target.checked;
  saveState();
});
$("taskList").addEventListener("click", e => {
  const id = e.target.dataset.taskDelete; if (!id) return;
  state.tasks = state.tasks.filter(t => t.id !== id); saveState(); notify("タスクを削除しました。");
});

function renderCards() {
  const card = state.cards[currentCard];
  $("reviewPosition").textContent = state.cards.length ? `${currentCard+1} / ${state.cards.length}` : "0 / 0";
  $("flashText").textContent = card ? (cardFlipped ? card.back : card.front) : "カードを追加してください";
  $("flashSubject").textContent = card?.subject || "";
  $("flashcard").querySelector(".card-hint").textContent = card ? (cardFlipped ? "答え" : "クリックして答えを表示") : "暗記カード";
  $("cardList").innerHTML = state.cards.length ? state.cards.map((c,i) => `<div class="library-row"><span class="tag">${escapeHTML(c.subject || "未分類")}</span><div class="task-info"><b>${escapeHTML(c.front)}</b><small>${escapeHTML(c.back.slice(0,70))}${c.back.length>70?"…":""}</small></div><button class="delete-btn" data-card-delete="${c.id}" aria-label="削除">×</button></div>`).join("") : '<div class="empty-state">保存したカードがここに表示されます。</div>';
}
$("flashcard").addEventListener("click", () => { if (!state.cards.length) return; cardFlipped = !cardFlipped; renderCards(); });
$("prevCard").addEventListener("click", () => { if (!state.cards.length) return; currentCard = (currentCard - 1 + state.cards.length) % state.cards.length; cardFlipped = false; renderCards(); });
$("nextCard").addEventListener("click", () => { if (!state.cards.length) return; currentCard = (currentCard + 1) % state.cards.length; cardFlipped = false; renderCards(); });
$("deleteCard").addEventListener("click", () => {
  if (!state.cards.length) return;
  state.cards.splice(currentCard,1); currentCard = Math.max(0,Math.min(currentCard,state.cards.length-1)); cardFlipped=false; saveState(); notify("カードを削除しました。");
});
$("cardList").addEventListener("click", e => {
  const id = e.target.dataset.cardDelete; if (!id) return;
  const index = state.cards.findIndex(c => c.id === id); if (index >= 0) state.cards.splice(index,1);
  currentCard = Math.max(0,Math.min(currentCard,state.cards.length-1)); saveState(); notify("カードを削除しました。");
});

function renderQuiz() {
  $("quizTotal").textContent = `${state.quizzes.length}問`;
  const area = $("quizArea"), q = state.quizzes[activeQuiz];
  if (!q) { area.innerHTML = '<div class="empty-state">問題を作成すると、ここからテストできます。</div>'; return; }
  area.innerHTML = `<div class="section-heading compact"><span class="count-label">問題 ${activeQuiz+1} / ${state.quizzes.length}</span><button class="text-button" id="nextQuiz">次の問題 →</button></div>
    <p class="quiz-question">${escapeHTML(q.question)}</p>
    <div class="quiz-options">${q.options.map((o,i)=>`<button class="quiz-option" data-answer="${i}" ${quizAnswered?"disabled":""}>${"ABCD"[i]}. ${escapeHTML(o)}</button>`).join("")}</div>
    <div id="quizFeedback"></div>
    <div class="section-heading"><button class="danger-link" id="deleteQuiz">この問題を削除</button></div>`;
  area.querySelectorAll("[data-answer]").forEach(btn => btn.addEventListener("click", () => {
    if (quizAnswered) return;
    quizAnswered = true;
    const selected = Number(btn.dataset.answer);
    area.querySelectorAll("[data-answer]").forEach((b,i) => {
      b.disabled = true;
      if (i === q.answer) b.classList.add("correct");
      if (i === selected && selected !== q.answer) b.classList.add("wrong");
    });
    $("quizFeedback").innerHTML = `<div class="quiz-feedback"><b>${selected===q.answer?"正解です！":"今回は不正解です。"}</b>${q.explanation?`<br>${escapeHTML(q.explanation)}`:""}</div>`;
    if (selected===q.answer) state.quizRuns = (state.quizRuns||0)+1;
    localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); renderStats();
  }));
  $("nextQuiz").addEventListener("click",()=>{activeQuiz=(activeQuiz+1)%state.quizzes.length;quizAnswered=false;renderQuiz();});
  $("deleteQuiz").addEventListener("click",()=>{state.quizzes.splice(activeQuiz,1);activeQuiz=Math.max(0,Math.min(activeQuiz,state.quizzes.length-1));quizAnswered=false;saveState();notify("問題を削除しました。");});
}

$("writingInput").addEventListener("input", () => $("charCount").textContent = `${$("writingInput").value.length.toLocaleString("ja-JP")}文字`);
$("checkWriting").addEventListener("click", () => {
  const text = $("writingInput").value;
  if (!text.trim()) { notify("文章を入力してください。"); return; }
  const chars = text.length, noSpace = text.replace(/\s/g,"").length;
  const sentences = (text.match(/[。！？!?]/g)||[]).length;
  const paragraphs = text.split(/\n+/).filter(x=>x.trim()).length;
  const findings = [];
  if (text.includes("です。") && text.includes("である。")) findings.push("「です・ます調」と「だ・である調」が混在している可能性があります。");
  if (/(。。|、、|！！|？？)/.test(text)) findings.push("句読点や記号が連続している箇所があります。");
  if (/(なので|だから)/.test(text) && chars > 500) findings.push("レポートでは、口語的な接続表現を別の表現にできるか確認しましょう。");
  if (!findings.length) findings.push("簡易チェックで目立った表記上の注意点は見つかりませんでした。内容や論理構成は自分でも確認してください。");
  $("writingResult").innerHTML = `<h2 class="panel-title">チェック結果</h2><div class="result-list"><div class="result-item"><small>文字数</small><b>${chars.toLocaleString("ja-JP")}</b></div><div class="result-item"><small>空白を除く文字数</small><b>${noSpace.toLocaleString("ja-JP")}</b></div><div class="result-item"><small>文末記号の数（目安）</small><b>${sentences}</b></div><div class="result-item"><small>段落数</small><b>${paragraphs}</b></div></div><h3>確認ポイント</h3><ul>${findings.map(f=>`<li>${escapeHTML(f)}</li>`).join("")}</ul>`;
});


function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
  return `sm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeBackup(data) {
  if (!data || typeof data !== "object" || data.app !== "StudyMate AI" || !data.data || typeof data.data !== "object") {
    throw new Error("StudyMate AIのバックアップファイルではありません。");
  }
  const source = data.data;
  if (!Array.isArray(source.tasks) || !Array.isArray(source.cards) || !Array.isArray(source.quizzes)) {
    throw new Error("バックアップの形式が正しくありません。");
  }
  const textField = (value, max) => typeof value === "string" && value.length <= max;
  const tasks = source.tasks.map(t => {
    if (!t || !textField(t.title, 100) || !textField(t.subject ?? "", 40) || !textField(t.date ?? "", 20) || typeof t.done !== "boolean") throw new Error("学習タスクのデータに問題があります。");
    return { id: textField(t.id, 100) ? t.id : createId(), title: t.title, subject: t.subject || "", date: t.date || "", done: t.done };
  });
  const cards = source.cards.map(c => {
    if (!c || !textField(c.front, 300) || !textField(c.back, 600) || !textField(c.subject ?? "", 40)) throw new Error("暗記カードのデータに問題があります。");
    return { id: textField(c.id, 100) ? c.id : createId(), front: c.front, back: c.back, subject: c.subject || "" };
  });
  const quizzes = source.quizzes.map(q => {
    if (!q || !textField(q.question, 240) || !Array.isArray(q.options) || q.options.length !== 4 || !q.options.every(o => textField(o, 100)) || !Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3 || !textField(q.explanation ?? "", 500)) throw new Error("小テストのデータに問題があります。");
    return { id: textField(q.id, 100) ? q.id : createId(), question: q.question, options: q.options, answer: q.answer, explanation: q.explanation || "" };
  });
  const quizRuns = Number.isInteger(source.quizRuns) && source.quizRuns >= 0 ? source.quizRuns : 0;
  const studySessions = Array.isArray(source.studySessions) ? source.studySessions.map(s => {
    if (!s || !textField(s.subject,40) || !/^\d{4}-\d{2}-\d{2}$/.test(s.date) || !Number.isInteger(s.minutes) || s.minutes<1 || s.minutes>1440 || !textField(s.note ?? "",120)) throw new Error("学習記録のデータに問題があります。");
    return {id:textField(s.id,100)?s.id:createId(),subject:s.subject,date:s.date,minutes:s.minutes,note:s.note||""};
  }) : [];
  return { tasks, cards, quizzes, quizRuns, studySessions };
}

function exportBackup() {
  const backup = {
    app: "StudyMate AI",
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    data: state
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const date = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `studymate-ai-backup-${date}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify("バックアップを作成しました。");
}

let selectedBackup = null;
$("exportBackup").addEventListener("click", exportBackup);
$("backupFile").addEventListener("change", async e => {
  selectedBackup = null;
  $("importBackup").disabled = true;
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { notify("ファイルサイズは2MB以下にしてください。"); e.target.value = ""; return; }
  try {
    const parsed = JSON.parse(await file.text());
    selectedBackup = normalizeBackup(parsed);
    $("importBackup").disabled = false;
    notify("バックアップファイルを確認しました。");
  } catch (error) {
    notify(error instanceof SyntaxError ? "JSONファイルを読み取れませんでした。" : error.message || "このファイルは復元できません。");
    e.target.value = "";
  }
});
$("importBackup").addEventListener("click", () => {
  if (!selectedBackup) return;
  const confirmed = window.confirm("現在の学習データをバックアップの内容に置き換えます。よろしいですか？\n必要なら先にバックアップをダウンロードしてください。");
  if (!confirmed) return;
  state = selectedBackup;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    notify("保存できませんでした。ブラウザの空き容量を確認してください。");
    state = loadState();
    return;
  }
  currentCard = 0; cardFlipped = false; activeQuiz = 0; quizAnswered = false;
  selectedBackup = null;
  $("backupFile").value = "";
  $("importBackup").disabled = true;
  renderAll();
  notify("バックアップから復元しました。");
});


// 学習記録
function localDateString(date) {
  const y=date.getFullYear(), m=String(date.getMonth()+1).padStart(2,"0"), d=String(date.getDate()).padStart(2,"0");
  return `${y}-${m}-${d}`;
}
$("studyDate").value = localDateString(new Date());
$("studyForm").addEventListener("submit", e => {
  e.preventDefault();
  const minutes=Number($("studyDuration").value);
  if (!Number.isInteger(minutes) || minutes<1 || minutes>1440) { notify("学習時間は1〜1440分で入力してください。"); return; }
  state.studySessions = state.studySessions || [];
  state.studySessions.push({id:createId(),subject:$("studySubject").value.trim(),date:$("studyDate").value,minutes,note:$("studyNote").value.trim()});
  $("studyForm").reset(); $("studyDate").value=localDateString(new Date()); saveState(); notify("学習記録を保存しました。");
});
$("studyHistory").addEventListener("click", e => {
  const id=e.target.dataset.studyDelete; if(!id) return;
  state.studySessions=(state.studySessions||[]).filter(s=>s.id!==id); saveState(); notify("学習記録を削除しました。");
});
function renderStudyRecords() {
  const sessions=state.studySessions||[], today=new Date();
  const todayKey=localDateString(today), monthKey=todayKey.slice(0,7);
  const monday=new Date(today); monday.setHours(0,0,0,0); monday.setDate(monday.getDate()-((monday.getDay()+6)%7));
  const weekKey=localDateString(monday);
  const sum=list=>list.reduce((n,s)=>n+s.minutes,0);
  $("weekMinutes").textContent=sum(sessions.filter(s=>s.date>=weekKey && s.date<=todayKey)).toLocaleString("ja-JP");
  $("monthMinutes").textContent=sum(sessions.filter(s=>s.date.startsWith(monthKey))).toLocaleString("ja-JP");
  const days=new Set(sessions.map(s=>s.date)); let streak=0; const cursor=new Date(today);
  if(!days.has(todayKey)) cursor.setDate(cursor.getDate()-1);
  while(days.has(localDateString(cursor))){streak++;cursor.setDate(cursor.getDate()-1);}
  $("studyStreak").textContent=streak;
  const chartDays=[];
  for(let i=6;i>=0;i--){const d=new Date(today);d.setDate(d.getDate()-i);const key=localDateString(d);chartDays.push({key,label:`${d.getMonth()+1}/${d.getDate()}`,minutes:sum(sessions.filter(s=>s.date===key))});}
  const max=Math.max(30,...chartDays.map(d=>d.minutes));
  $("studyChart").innerHTML=chartDays.map(d=>`<div class="chart-column"><b>${d.minutes?d.minutes+"分":""}</b><div class="chart-track"><div class="chart-bar" style="height:${Math.max(d.minutes?4:0,d.minutes/max*100)}%"></div></div><small>${d.label}</small></div>`).join("");
  const subjects={}; sessions.forEach(s=>{const name=s.subject||"未分類";subjects[name]=(subjects[name]||0)+s.minutes;});
  const sortedSubjects=Object.entries(subjects).sort((a,b)=>b[1]-a[1]); const subjectMax=Math.max(1,...sortedSubjects.map(x=>x[1]));
  $("subjectSummary").innerHTML=sortedSubjects.length?sortedSubjects.map(([name,minutes])=>`<div class="subject-row"><div><b>${escapeHTML(name)}</b><span>${minutes.toLocaleString("ja-JP")}分</span></div><div class="subject-track"><div class="subject-bar" style="width:${minutes/subjectMax*100}%"></div></div></div>`).join(""):'<div class="empty-state">学習記録がありません。</div>';
  const ordered=[...sessions].sort((a,b)=>b.date.localeCompare(a.date));
  $("studyTotal").textContent=`${sessions.length}件`;
  $("studyHistory").innerHTML=ordered.length?ordered.map(s=>`<div class="study-history-row"><div class="task-info"><b>${escapeHTML(s.subject)} · ${s.minutes}分</b><small>${escapeHTML(s.date)}${s.note?" · "+escapeHTML(s.note):""}</small></div><button class="delete-btn" data-study-delete="${s.id}" aria-label="削除">×</button></div>`).join(""):'<div class="empty-state">まだ学習記録がありません。</div>';
}

function renderStats() {
  $("pendingCount").textContent = state.tasks.filter(t=>!t.done).length;
  $("cardCount").textContent = state.cards.length;
  $("quizCount").textContent = state.quizzes.length;
}
function renderAll() { renderTasks(); renderCards(); renderQuiz(); renderStats(); renderStudyRecords(); }
$("todayLabel").textContent = new Intl.DateTimeFormat("ja-JP",{year:"numeric",month:"long",day:"numeric",weekday:"long"}).format(new Date());
$("year").textContent = new Date().getFullYear();
renderAll();
