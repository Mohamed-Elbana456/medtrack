import { supabase, getUser, loadRows, insertRow, updateRow, deleteRow } from "./db.js";

const $ = (id) => document.getElementById(id);
const state = { user:null, demo:false, subjects:[], lectures:[], events:[], tasks:[], exams:[], page:"dashboard" };
const tableMap = { subjects:"mt_subjects", lectures:"mt_lectures", events:"mt_schedule_events", tasks:"mt_study_tasks", exams:"mt_exams" };
const titles = {dashboard:"لوحة التحكم",subjects:"المواد والمحاضرات",schedule:"الجدول الدراسي",backlog:"التراكمات",tasks:"مهام المذاكرة",exams:"الامتحانات"};

function toast(msg){ const el=$("toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2400); }
function today(){ return new Intl.DateTimeFormat("ar-EG",{weekday:"long",year:"numeric",month:"long",day:"numeric"}).format(new Date()); }
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function showApp(name="طالب"){ $("auth-screen").classList.add("hidden"); $("app").classList.remove("hidden"); $("student-name").textContent=name; $("welcome-name").textContent=name; document.querySelectorAll(".avatar").forEach(a=>a.textContent=name.trim()[0]||"ط"); $("today-label").textContent=today(); render(); }
function showAuth(message=""){ $("app").classList.add("hidden"); $("auth-screen").classList.remove("hidden"); $("auth-message").textContent=message; }

async function authenticate(mode){
  if(!supabase){ $("auth-message").textContent="أضف مفاتيح Supabase في js/config.js أولاً، أو استخدم النسخة التجريبية."; return; }
  const email=$("email").value.trim(), password=$("password").value;
  if(!email||password.length<6){$("auth-message").textContent="اكتب بريدك الإلكتروني وكلمة مرور من 6 أحرف على الأقل.";return;}
  $("auth-message").textContent="جارٍ التنفيذ...";
  const result = mode==="signup" ? await supabase.auth.signUp({email,password}) : await supabase.auth.signInWithPassword({email,password});
  if(result.error){$("auth-message").textContent=result.error.message;return;}
  if(mode==="signup" && !result.data.session){$("auth-message").textContent="تم إنشاء الحساب. راجع بريدك لتأكيد التسجيل ثم سجّل الدخول.";return;}
  state.user=result.data.user; await refreshData(); showApp(email.split("@")[0]);
}
async function refreshData(){
  if(state.demo){ const d=JSON.parse(localStorage.getItem("medtrack-demo")||"{}"); Object.assign(state,{subjects:d.subjects||[],lectures:d.lectures||[],events:d.events||[],tasks:d.tasks||[],exams:d.exams||[]}); return; }
  if(!state.user)return;
  try{
    const [subjects,lectures,events,tasks,exams]=await Promise.all([
      loadRows("mt_subjects",state.user.id),loadRows("mt_lectures",state.user.id),loadRows("mt_schedule_events",state.user.id),loadRows("mt_study_tasks",state.user.id),loadRows("mt_exams",state.user.id)
    ]);
    Object.assign(state,{subjects,lectures,events,tasks,exams});
  }catch(e){toast("تعذر تحميل البيانات: "+e.message);}
}
function saveDemo(){localStorage.setItem("medtrack-demo",JSON.stringify({subjects:state.subjects,lectures:state.lectures,events:state.events,tasks:state.tasks,exams:state.exams}));}
function cleanPayload(payload){
  // الحقول الاختيارية الفارغة (تاريخ/وقت/نص) تُرسل null بدل نص فارغ يرفضه Postgres
  const out={};Object.entries(payload).forEach(([k,v])=>{if(v!=="")out[k]=v;});return out;
}
async function add(table,payload){
  const clean=cleanPayload(payload);
  if(state.demo){state[table].unshift({id:crypto.randomUUID(),...clean,created_at:new Date().toISOString()});saveDemo();}
  else {const row=await insertRow(tableMap[table],{...clean,user_id:state.user.id});state[table].unshift(row);}
  render();toast("تم الحفظ بنجاح");
}
async function patch(table,id,payload){
  if(state.demo){state[table]=state[table].map(x=>x.id===id?{...x,...payload}:x);saveDemo();}
  else await updateRow(tableMap[table],id,payload);
  await refreshData();render();toast("تم تحديث البيانات");
}
async function remove(table,id){
  if(state.demo){state[table]=state[table].filter(x=>x.id!==id);saveDemo();}
  else await deleteRow(tableMap[table],id);
  await refreshData();render();toast("تم الحذف");
}
function go(page){state.page=page;document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));$(page+"-page").classList.remove("hidden");document.querySelectorAll(".nav-link[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));$("page-title").textContent=titles[page];$("sidebar").classList.remove("open");}
function render(){
  $("stat-subjects").textContent=state.subjects.length;
  $("stat-tasks").textContent=state.tasks.filter(x=>!x.done).length;
  $("stat-done").textContent=state.tasks.filter(x=>x.done).length;
  $("stat-exams").textContent=state.exams.length;
  const total=state.tasks.length,done=state.tasks.filter(x=>x.done).length,pct=total?Math.round(done/total*100):0;
  $("progress-value").textContent=pct+"%";$("progress-ring").style.background=`conic-gradient(var(--teal) ${pct*3.6}deg,#edf1f6 0deg)`;
  $("progress-caption").textContent=pct===100&&total?"أحسنت! أنهيت كل المهام":pct?"استمر، أنت تتقدم":"بداية موفقة!";
  const upcoming=state.tasks.filter(x=>!x.done).slice(0,5);
  $("dashboard-tasks").className="item-list"+(upcoming.length?"":" empty");
  $("dashboard-tasks").innerHTML=upcoming.length?upcoming.map(t=>`<div class="list-item"><span class="stat-icon blue">◷</span><div class="grow"><b>${esc(t.title)}</b><small>${esc(t.due_date||"بدون موعد")} · ${esc(t.subject_name||"مهمة عامة")}</small></div><button data-done="${t.id}">تم</button></div>`).join(""):"لا توجد مهام مفتوحة. أضف مهمة جديدة.";
  $("subjects-list").innerHTML=state.subjects.length?state.subjects.map(s=>`<article class="subject-card"><h3>${esc(s.name)}</h3><p>${esc(s.system_type||"مادة دراسية")}</p><div class="card-meta"><span>${state.lectures.filter(l=>l.subject_id===s.id).length} محاضرة</span><button class="small-btn" data-add-lecture="${s.id}">＋ محاضرة</button></div></article>`).join(""):`<div class="panel item-list empty">لم تضف مواد بعد. ابدأ بإضافة أول مادة.</div>`;
  const events=[...state.events].sort((a,b)=>(a.event_date||"").localeCompare(b.event_date||""));
  $("schedule-list").className="item-list"+(events.length?"":" empty");
  $("schedule-list").innerHTML=events.length?events.map(e=>`<div class="list-item"><span class="stat-icon purple">${e.event_type==="سكشن"?"▦":"▤"}</span><div class="grow"><b>${esc(e.title)}</b><small>${esc(e.event_type)} · ${esc(e.event_date)} · ${esc(e.start_time||"")}</small></div><button data-delete="events:${e.id}">حذف</button></div>`).join(""):"لا توجد مواعيد مسجلة حتى الآن.";
  const counts={new:0,progress:0,review:0,done:0};state.lectures.forEach(l=>counts[l.status||"new"]++);
  $("backlog-new").textContent=counts.new;$("backlog-progress").textContent=counts.progress;$("backlog-review").textContent=counts.review;$("backlog-done").textContent=counts.done;
  $("backlog-list").className="panel item-list"+(state.lectures.length?"":" empty");
  $("backlog-list").innerHTML=state.lectures.length?state.lectures.map(l=>`<div class="list-item"><div class="grow"><b>${esc(l.title)}</b><small>${esc(state.subjects.find(s=>s.id===l.subject_id)?.name||"مادة غير محددة")}</small></div><select data-status="${l.id}"><option value="new" ${l.status==="new"?"selected":""}>لم تبدأ</option><option value="progress" ${l.status==="progress"?"selected":""}>قيد المذاكرة</option><option value="review" ${l.status==="review"?"selected":""}>تحتاج مراجعة</option><option value="done" ${l.status==="done"?"selected":""}>مكتملة</option></select><button data-delete="lectures:${l.id}">حذف</button></div>`).join(""):"أضف محاضراتك أولاً لتظهر هنا.";
  $("tasks-list").className="panel item-list"+(state.tasks.length?"":" empty");
  $("tasks-list").innerHTML=state.tasks.length?state.tasks.map(t=>`<div class="list-item"><input type="checkbox" data-task="${t.id}" ${t.done?"checked":""}><div class="grow"><b>${esc(t.title)}</b><small>${esc(t.due_date||"بدون موعد")} · ${esc(t.subject_name||"مهمة عامة")}</small></div><button data-delete="tasks:${t.id}">حذف</button></div>`).join(""):"لا توجد مهام بعد.";
  $("exams-list").innerHTML=state.exams.length?state.exams.map(e=>`<article class="exam-card"><span class="pill">امتحان</span><h3>${esc(e.title)}</h3><p>${esc(e.exam_date)}</p><div class="card-meta"><span>${esc(e.subject_name||"")}</span><button data-delete="exams:${e.id}">حذف</button></div></article>`).join(""):`<div class="panel item-list empty">لا توجد امتحانات مسجلة.</div>`;
}
function field(name,label,type="text",required=true,options=null){return `<div class="field"><label>${label}</label>${options?`<select name="${name}" ${required?"required":""}>${options.map(o=>`<option value="${o.value}">${o.label}</option>`).join("")}</select>`:`<input name="${name}" type="${type}" ${required?"required":""}>`}</div>`;}
function openModal(kind,extra={}){
  const dialog=$("form-dialog"),form=$("modal-form");form.dataset.kind=kind;form.dataset.extra=JSON.stringify(extra);$("modal-error").textContent="";
  const configs={
    subject:{title:"إضافة مادة",fields:field("name","اسم المادة")+field("system_type","نظام المادة","text",false)},
    lecture:{title:"إضافة محاضرة",fields:field("title","اسم المحاضرة")+field("status","حالة المحاضرة","text",true,[{value:"new",label:"لم تبدأ"},{value:"progress",label:"قيد المذاكرة"},{value:"review",label:"تحتاج مراجعة"},{value:"done",label:"مكتملة"}])},
    event:{title:"إضافة موعد دراسي",fields:field("title","عنوان الموعد")+field("event_type","النوع","text",true,[{value:"محاضرة",label:"محاضرة"},{value:"سكشن",label:"سكشن"},{value:"عملي",label:"عملي"}])+field("event_date","التاريخ","date")+field("start_time","وقت البداية","time",false)},
    task:{title:"إضافة مهمة مذاكرة",fields:field("title","المهمة")+field("subject_name","المادة (اختياري)","text",false)+field("due_date","موعد الإنجاز","date",false)},
    exam:{title:"إضافة امتحان",fields:field("title","اسم الامتحان")+field("subject_name","المادة","text",false)+field("exam_date","تاريخ الامتحان","date")}
  };
  const c=configs[kind];$("modal-title").textContent=c.title;$("modal-fields").innerHTML=c.fields;dialog.showModal();
}
$("modal-form").addEventListener("submit",async e=>{
  e.preventDefault();const form=e.currentTarget,data=Object.fromEntries(new FormData(form).entries()),kind=form.dataset.kind,extra=JSON.parse(form.dataset.extra||"{}");
  try{
    if(kind==="subject")await add("subjects",data);
    if(kind==="lecture")await add("lectures",{...data,subject_id:extra.subjectId});
    if(kind==="event")await add("events",data);
    if(kind==="task")await add("tasks",{...data,done:false});
    if(kind==="exam")await add("exams",data);
    $("form-dialog").close();form.reset();
  }catch(err){$("modal-error").textContent=err.message;}
});
document.addEventListener("click",async e=>{
  const goBtn=e.target.closest("[data-go]");if(goBtn)go(goBtn.dataset.go);
  const nav=e.target.closest("[data-page]");if(nav)go(nav.dataset.page);
  if(e.target.id==="add-subject-open")openModal("subject");
  if(e.target.id==="add-event-open")openModal("event");
  if(e.target.id==="add-task-open")openModal("task");
  if(e.target.id==="add-exam-open")openModal("exam");
  const addLecture=e.target.closest("[data-add-lecture]");if(addLecture)openModal("lecture",{subjectId:addLecture.dataset.addLecture});
  const done=e.target.closest("[data-done]");if(done)await patch("tasks",done.dataset.done,{done:true});
  const del=e.target.closest("[data-delete]");if(del){const [table,id]=del.dataset.delete.split(":");if(confirm("هل تريد حذف هذا العنصر؟"))await remove(table,id);}
});
document.addEventListener("change",async e=>{
  if(e.target.matches("[data-task]"))await patch("tasks",e.target.dataset.task,{done:e.target.checked});
  if(e.target.matches("[data-status]"))await patch("lectures",e.target.dataset.status,{status:e.target.value});
});
$("login-btn").addEventListener("click",()=>authenticate("login"));
$("signup-btn").addEventListener("click",()=>authenticate("signup"));
$("demo-btn").addEventListener("click",()=>{state.demo=true;state.user=null;showApp("طالب");});
$("logout-btn").addEventListener("click",async()=>{if(supabase)await supabase.auth.signOut();state.demo=false;state.user=null;showAuth();});
$("menu-btn").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
$("modal-close").addEventListener("click",()=>$("form-dialog").close());$("modal-cancel").addEventListener("click",()=>$("form-dialog").close());
$("settings-btn").addEventListener("click",()=>toast("إعدادات الحساب ستضاف في المرحلة التالية."));
if(supabase){supabase.auth.onAuthStateChange(async(_event,session)=>{if(session?.user&&!state.demo){state.user=session.user;await refreshData();showApp(session.user.email?.split("@")[0]||"الطالب");}});}
