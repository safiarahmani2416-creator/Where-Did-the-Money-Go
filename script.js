/* ---- 1. الحالة والتخزين / State & storage ---- */
const KEY = "wdtmg-notebook-v3";              // نفس المفتاح: البيانات السابقة تبقى / same key keeps saved data
const DEFAULT_BALANCE = 2000;                 // الرصيد الافتراضي / default starting balance
let state = { start: DEFAULT_BALANCE, expenses: [] };
let lastAdded = null;                         // معرّف آخر عنصر مضاف للتحريك / id to animate in

function load(){
  try{
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s.start === "number" && Array.isArray(s.expenses)) state = s;
  }catch(e){ /* التخزين غير متاح: نستخدم القيم الافتراضية / storage unavailable */ }
}
function save(){
  try{ localStorage.setItem(KEY, JSON.stringify(state)); }catch(e){ /* تجاهل / ignore */ }
}

/* ---- 2. أدوات مساعدة / Helpers ---- */
const $ = id => document.getElementById(id);
// معرّف فريد لكل مصروف / unique id for every expense
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
// مجموع المصاريف / total of all expenses
const totalSpent = () => state.expenses.reduce((s, e) => s + e.amount, 0);
// الرصيد المتبقي = الابتدائي − المصاريف / remaining = start − expenses
const remaining = () => state.start - totalSpent();
const fmt = n => Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
function stamp(ts){
  const d = new Date(ts);
  return d.toLocaleDateString("en-GB",{day:"2-digit",month:"2-digit",year:"numeric"}) + "  " +
         d.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
}
function say(el, text, type){ el.textContent = text; el.className = "msg show " + type; }
function hush(el){ el.className = "msg"; el.textContent = ""; }
// تحديث رقم مع نبضة خفيفة عند تغيّره / update a number with a small pulse when it changes
function setNum(id, text){
  const el = $(id);
  if (el.textContent === text) return;
  el.textContent = text;
  el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
}

/* ---- 3. كشف الأيقونة من الكلمات / Keyword → icon ---- */
// تطبيع الحروف العربية (أ إ آ، ة، ى، التشكيل) / normalise Arabic letters
function norm(s){
  return s.toLowerCase().replace(/[\u064B-\u0652]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه");
}
const RULES = [
  { cls:"food",  icon:"🍔", words:["اكل","طعام","ماكلة","برغر","بيتزا","ساندويتش","قهوه","food","burger","pizza","lunch","eat"] },
  { cls:"ride",  icon:"🚗", words:["طاكسي","نقل","ترام","حافله","بنزين","مترو","taxi","bus","transport","uber","fuel"] },
  { cls:"study", icon:"📚", words:["طباعه","دراسه","فوتوكوبي","كتاب","كراس","مطبوعه","print","book","study","copy"] }
];
function kindOf(text){
  const t = norm(text);
  for (const r of RULES) if (r.words.some(w => t.includes(w))) return r;
  return { cls:"other", icon:"⭐" };
}

/* ---- 4. الإجراءات / Actions ---- */
function addExpense(){
  const desc = $("desc").value.trim();
  const amount = parseFloat($("amount").value);

  if (desc === ""){                           // فحص 1: الوصف مطلوب / description required
    reject("اكتب وصف المصروف أولاً. / Please enter a description.", "error");
  } else if (isNaN(amount) || amount <= 0){   // فحص 2: مبلغ موجب / positive amount
    reject("أدخل مبلغاً أكبر من صفر. / Enter an amount greater than 0.", "error");
  } else if (amount > remaining()){           // فحص 3: الرصيد لا يكفي، لا خصم / insufficient, no deduction
    reject("الرصيد غير كافٍ! ⚠️ / Insufficient balance. Left: " + fmt(remaining()) + " DZD", "warn");
  } else {
    const item = { id: newId(), description: desc, amount: amount, time: Date.now() };
    state.expenses.unshift(item);
    lastAdded = item.id;
    save();
    $("desc").value = ""; $("amount").value = ""; $("desc").focus();
    say($("msg"), "تم تسجيل المصروف ✅ / Expense recorded.", "ok");
    setTimeout(() => hush($("msg")), 2200);
    renderStats(); renderList();
  }
}
function reject(text, type){
  say($("msg"), text, type);
  const c = $("formcard"); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake");
}

/* حذف مصروف واسترجاع مبلغه / Delete an expense and refund it.
   نحدّث المصفوفة ونحفظها فوراً بالمعرّف الفريد، ثم نُعيد الرسم بمؤقّت بسيط
   دون الاعتماد على حدث animationend (قد لا يعمل أبداً).
   The array is updated and saved at once by unique id; the re-render runs on a
   plain timer and never depends on the animationend event. */
function removeExpense(id){
  const before = state.expenses.length;
  state.expenses = state.expenses.filter(e => e.id !== id);   // إزالة حسب المعرّف / remove by id
  if (state.expenses.length === before) return;               // لا شيء حُذف / nothing removed
  save();                                                      // حفظ فوري / persist now
  renderStats();                                               // الرصيد يُسترجع فوراً / refund shows now
  const li = [...$("list").children].find(el => el.dataset.id === id);
  if (li) li.classList.add("out");                             // حركة الاختفاء / fade-out
  setTimeout(renderList, 280);                                 // إعادة رسم نظيفة / clean re-render
}

function saveStart(){
  const v = parseFloat($("startInput").value), m = $("startMsg");
  if (isNaN(v) || v < 0) {
    say(m, "أدخل رصيداً صحيحاً. / Enter a valid balance.", "error");
    setTimeout(() => hush(m), 2200);
  } else if (v < totalSpent()) {
    say(m, "الرصيد أقل من المصاريف الحالية (" + fmt(totalSpent()) + " DZD). / Lower than total expenses.", "warn");
    setTimeout(() => hush(m), 2200);
  } else {
    state.start = v; save();
    say(m, "تم تحديث الرصيد ✅ / Balance updated.", "ok");
    setTimeout(() => hush(m), 2200);
    renderStats();
  }
}
function resetAll(){
  state.start = DEFAULT_BALANCE;
  state.expenses = [];
  save();
  $("confirmBox").classList.remove("show");
  say($("startMsg"), "تمت إعادة الضبط ✨ / History cleared.", "ok");
  setTimeout(() => hush($("startMsg")), 2200);
  renderStats(); renderList();
}

/* ---- 5. العرض / Rendering ---- */
function renderStats(){
  const s = totalSpent();
  const pct = state.start > 0 ? Math.min(100, (s / state.start) * 100) : 0;
  setNum("remaining", fmt(remaining()));
  setNum("total", fmt(s));
  // سطر توضيحي تحت كل رقم / small caption under each figure
  $("ofStart").textContent = "من أصل " + fmt(state.start) + " DZD / of " + fmt(state.start) + " DZD";
  $("cnt").textContent = "العمليات: " + state.expenses.length + " / " + state.expenses.length + " entries";
  $("startInput").value = state.start;
  $("fill").style.width = pct + "%";
  $("track").className = "track" + (pct >= 85 ? " high" : pct >= 60 ? " mid" : "");
  const p = Math.round(pct);
  $("ptxt").textContent = "صرفت " + p + "% من ميزانيتك / " + p + "% of budget spent";
}
function renderList(){
  const ul = $("list");
  ul.innerHTML = "";                                            // مسح كامل، لا بقايا / full wipe, no leftovers
  $("count").textContent = state.expenses.length;
  if (state.expenses.length === 0){                             // حالة فارغة / empty state
    ul.innerHTML = '<li class="empty"><b>✨</b>لا توجد مصاريف بعد. ابدأ بتسجيل أول مصروف!<br><span class="en">No expenses yet</span></li>';
    return;
  }
  state.expenses.forEach(e => {
    const k = kindOf(e.description), li = document.createElement("li");
    li.className = "item " + k.cls + (e.id === lastAdded ? " in" : "");   // فئة الصف / category class
    li.dataset.id = e.id;
    li.innerHTML = '<div class="ic ' + k.cls + '">' + k.icon + '</div><div class="mid"><div class="d"></div><div class="t"></div></div><div class="a"></div><button class="del" type="button" title="حذف واسترجاع / Delete and refund" aria-label="حذف / Delete">🗑️</button>';
    li.querySelector(".d").textContent = e.description;         // آمن من حقن HTML / safe from injection
    li.querySelector(".t").textContent = stamp(e.time);
    li.querySelector(".a").textContent = "-" + fmt(e.amount) + " DZD";
    li.querySelector(".del").addEventListener("click", () => removeExpense(e.id));
    ul.appendChild(li);
  });
  lastAdded = null;
}

/* ---- 6. الأحداث والتشغيل / Events & startup ---- */
// حلقات الدفتر / binder rings
$("rings").innerHTML = "<span></span>".repeat(110);

$("add").addEventListener("click", addExpense);
$("amount").addEventListener("keydown", e => { if (e.key === "Enter") addExpense(); });
$("desc").addEventListener("keydown", e => { if (e.key === "Enter") $("amount").focus(); });
$("saveStart").addEventListener("click", saveStart);
$("resetBtn").addEventListener("click", () => $("confirmBox").classList.add("show"));
$("no").addEventListener("click", () => $("confirmBox").classList.remove("show"));
$("yes").addEventListener("click", resetAll);

load(); renderStats(); renderList();