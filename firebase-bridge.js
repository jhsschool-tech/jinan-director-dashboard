/* Jinan Firebase bridge v13: per-record Firestore documents, no API secret on GitHub.
   For production, deploy firestore.rules BEFORE permitting real school data. */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, getDocs, query, where, setDoc, deleteDoc, serverTimestamp, runTransaction } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const gate=document.getElementById('jinanCloudGate');
const loginBtn=document.getElementById('jinanCloudSignIn');
const errorBox=document.getElementById('jinanCloudError');
const statusBox=document.getElementById('jinanCloudStatus');
const cfg=window.JINAN_FIREBASE_CONFIG||{};
const KEYS={
  changes:'jinan-manager-changes-word-v2',
  customTasks:'jinan-extra-tasks-v3',
  jobs:'jinan-job-descriptions-v3',
  years:'jinan-active-academic-years-v5',
  archive:'jinan-report-archive-v5',
  personnel:'jinan-personnel-actions-v8',
  reports:'jinan-director-integrated-electronic-reports-v1'
};
const COLLECTIONS={
  [KEYS.changes]:'task_changes',
  [KEYS.customTasks]:'custom_tasks',
  [KEYS.jobs]:'job_descriptions',
  [KEYS.archive]:'task_archives',
  [KEYS.personnel]:'personnel_actions'
};
const clone=value=>JSON.parse(JSON.stringify(value));
const isEqual=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const encode=k=>encodeURIComponent(k).replace(/%2F/gi,'%252F');
const safeJson=(s,def)=>{try{return s?JSON.parse(s):def;}catch{return def;}};
const fireState={ready:false,profile:null,app:null,auth:null,db:null,persist,
  refresh:()=>refresh().catch(showError),logout:()=>logout().catch(showError),
  importLegacy:()=>importLegacy().catch(showError),legacyAvailable};
window.JinanCloud=fireState;
const baseline=new Map();
const queue=new Map();
const timers=new Map();
const running=new Set();
let user=null;
function showError(err){
  const message=typeof err==='string'?err:(err?.message||String(err));
  errorBox.textContent=message;
  console.error('[Jinan Firebase]',err);
  statusBox.textContent='تأكد من إعدادات Firebase وصلاحيات حسابك ثم أعد المحاولة.';
}
function progress(s){statusBox.textContent=s;}
function indicator(s,type='warn'){window.indicator?.(s,type);}
function requireUser(){if(!fireState.ready||!fireState.profile||!user)throw Error('لم يكتمل تسجيل الدخول إلى Firebase');}
function getDepartment(id){
  const str=String(id);
  const m=str.match(/^20\d{2}-20\d{2}::(.+)$/);
  const rawId=m?m[1]:str;
  return window.jinanGetDepartment?.(rawId)||'';
}
function recordDepartment(key,item,store){
  if(store===KEYS.changes)return getDepartment(key);
  if(store===KEYS.customTasks||store===KEYS.jobs)return item?.department||'';
  if(store===KEYS.archive)return item?.department||'';
  if(store===KEYS.personnel)return ''; // manager only, never exposed to staff
  return item?.department||'';
}
async function readCollection(name,profile,scope=true){
  const ref=collection(fireState.db,name);
  const staff=profile.role==='employee';
  // Firestore rules are NOT filters: staff must query only their own department.
  const q=staff&&scope?query(ref,where('department','==',profile.department)):ref;
  const snapshot=await getDocs(q);
  return snapshot.docs.map(x=>x.data());
}
async function loadAll(){
  requireUser();
  const p=fireState.profile;
  const [changes,extras,jobs,archives,personnel,reports,templates,bindings,years]=await Promise.all([
    readCollection('task_changes',p),readCollection('custom_tasks',p),readCollection('job_descriptions',p),
    readCollection('task_archives',p),['director','super_admin'].includes(p.role)?readCollection('personnel_actions',p,false):Promise.resolve([]),
    readCollection('electronic_reports',p),readCollection('report_templates',p,false),readCollection('report_bindings',p,false),
    getDoc(doc(fireState.db,'settings','academic_years'))
  ]);
  const mapRows=rows=>Object.fromEntries(rows.map(x=>[x.key,x.value]));
  const reportStore={
    reports:reports.map(x=>x.value),
    schemaOverrides:Object.fromEntries(templates.map(x=>[x.key,x.value?.override]).filter(([,v])=>v!==undefined)),
    schemaHistory:Object.fromEntries(templates.map(x=>[x.key,x.value?.history]).filter(([,v])=>v!==undefined)),
    taskBindings:mapRows(bindings)
  };
  const results={
    [KEYS.changes]:mapRows(changes),[KEYS.customTasks]:mapRows(extras),[KEYS.jobs]:mapRows(jobs),
    [KEYS.archive]:mapRows(archives),[KEYS.personnel]:mapRows(personnel),
    [KEYS.years]:years.exists()?years.data().value||{'2026-2027':true}:{'2026-2027':true},
    [KEYS.reports]:reportStore
  };
  for(const [k,v] of Object.entries(results))baseline.set(k,clone(v));
  return {
    changes:results[KEYS.changes],customTasks:results[KEYS.customTasks],jobs:results[KEYS.jobs],
    reportArchive:results[KEYS.archive],personnelActions:results[KEYS.personnel],
    activatedYears:results[KEYS.years],electronicReports:results[KEYS.reports]
  };
}
function showApp(){
  gate.hidden=true;
  document.documentElement.classList.remove('cloud-locked');
}
function showGate(){
  gate.hidden=false;
  document.documentElement.classList.add('cloud-locked');
}
async function login(){
  if(!fireState.auth)throw Error('إعدادات Firebase غير مكتملة.');
  const email=document.getElementById('jinanCloudEmail').value.trim();
  const password=document.getElementById('jinanCloudPassword').value;
  if(!email||!password)throw Error('أدخل البريد الإلكتروني وكلمة المرور.');
  loginBtn.disabled=true;
  progress('جارٍ التحقق من حسابك...');
  try {await signInWithEmailAndPassword(fireState.auth,email,password);}
  catch(err){showError(err);loginBtn.disabled=false;}
}
loginBtn.addEventListener('click',()=>login().catch(showError));
document.getElementById('jinanCloudPassword').addEventListener('keydown',event=>{if(event.key==='Enter')loginBtn.click();});

function persist(key,value){
  if(!COLLECTIONS[key]&&key!==KEYS.years&&key!==KEYS.reports)return;
  if(!fireState.ready)return showError('لا يمكن الحفظ قبل الدخول بحساب مخوّل.');
  // Debounce repeated keystrokes so only changed records are written to Firestore.
  queue.set(key,clone(value));
  if(timers.has(key))clearTimeout(timers.get(key));
  indicator('جارٍ حفظ تغييرات Firebase...','warn');
  timers.set(key,setTimeout(()=>{timers.delete(key);void flush(key);},key===KEYS.reports?900:320));
}
async function flush(key){
  if(running.has(key))return;
  running.add(key);
  try {
    while(queue.has(key)){
      const value=queue.get(key);
      queue.delete(key);
      await writeDiff(key,value);
      baseline.set(key,clone(value));
    }
    if(![...running].some(x=>x!==key)||!queue.size)indicator('تم الحفظ في Firebase ✓','ok');
  }catch(err){
    // Retain dirty data on error instead of claiming it was saved.
    indicator('فشل الحفظ في Firebase — البيانات غير مؤكدة','warn');
    showError('فشل حفظ السجل في Firebase: '+(err?.message||err));
    window.notify?.('تعذّر الحفظ في Firebase؛ لا تغلق الصفحة قبل معالجة الخطأ. '+err.message,true);
  }finally{
    running.delete(key);
    if(queue.has(key))void flush(key);
  }
}
async function saveRecord(collectionName,id,value,department,expected){
  const body={key:String(id),value:clone(value),department:department||'',updatedBy:user.uid,updatedAt:serverTimestamp()};
  const serialized=JSON.stringify({key:id,value,department});
  if(new TextEncoder().encode(serialized).length>800000)throw Error('حجم السجل كبير جداً؛ قلّص التقرير أو استخدم رابط مرفق خارجي.');
  const ref=doc(fireState.db,collectionName,encode(id));
  await runTransaction(fireState.db,async tx=>{
    const remote=await tx.get(ref);
    if(remote.exists()){
      // Same value can be the retry of a previously completed write.
      if(isEqual(remote.data().value,value))return;
      if(expected===undefined || !isEqual(remote.data().value,expected)){
        throw Error('تعارض تعديل: تغير السجل '+id+' على جهاز آخر. احتفظ بتعديلاتك وقم بتحديث البيانات قبل إعادة العمل.');
      }
    }else if(expected!==undefined){
      throw Error('تعارض: حُذف السجل '+id+' على جهاز آخر.');
    }
    tx.set(ref,body);
  });
}
async function diffObjects(collectionName,key,oldValue,newValue){
  const previous=oldValue||{},current=newValue||{};
  for(const [id,value] of Object.entries(current)){
    if(isEqual(previous[id],value))continue;
    const dept=recordDepartment(id,value,key);
    if(!dept&&key!==KEYS.personnel)throw Error('لم يُحدّد قسم السجل '+id+'؛ أوقفنا الحفظ لحماية الصلاحيات.');
    await saveRecord(collectionName,id,value,dept,previous[id]);
  }
  for(const id of Object.keys(previous)){
    if(Object.prototype.hasOwnProperty.call(current,id))continue;
    if(!['director','super_admin'].includes(fireState.profile.role))throw Error('الحذف من قاعدة البيانات متاح للمدير فقط.');
    await deleteDoc(doc(fireState.db,collectionName,encode(id)));
  }
}
async function writeDiff(key,newValue){
  requireUser();
  const original=baseline.get(key);
  if(key===KEYS.years){
    if(!isEqual(original,newValue))await setDoc(doc(fireState.db,'settings','academic_years'),{value:clone(newValue),updatedBy:user.uid,updatedAt:serverTimestamp()});
    return;
  }
  if(key===KEYS.reports){
    const old=original||{reports:[],schemaOverrides:{},schemaHistory:{},taskBindings:{}};
    const oldR=Object.fromEntries((old.reports||[]).map(r=>[r.id,r]));
    const nextR=Object.fromEntries((newValue.reports||[]).map(r=>[r.id,r]));
    await diffObjects('electronic_reports',KEYS.reports,oldR,nextR);
    const oldTemplates=Object.fromEntries(new Set([...Object.keys(old.schemaOverrides||{}),...Object.keys(old.schemaHistory||{})]).values().map(id=>[id,{override:old.schemaOverrides?.[id],history:old.schemaHistory?.[id]}]));
    const nextTemplates=Object.fromEntries(new Set([...Object.keys(newValue.schemaOverrides||{}),...Object.keys(newValue.schemaHistory||{})]).values().map(id=>[id,{override:newValue.schemaOverrides?.[id],history:newValue.schemaHistory?.[id]}]));
    // Keep a single template version doc, so schema change + version history are atomic.
    for(const id of Object.keys(nextTemplates)){
      if(!isEqual(oldTemplates[id],nextTemplates[id]))await setDoc(doc(fireState.db,'report_templates',encode(id)),{key:id,value:clone(nextTemplates[id]),updatedBy:user.uid,updatedAt:serverTimestamp()});
    }
    for(const id of Object.keys(oldTemplates)){if(!(id in nextTemplates))await deleteDoc(doc(fireState.db,'report_templates',encode(id)));}
    const bindings=newValue.taskBindings||{},oldBindings=old.taskBindings||{};
    for(const [id,value] of Object.entries(bindings))if(!isEqual(oldBindings[id],value))await setDoc(doc(fireState.db,'report_bindings',encode(id)),{key:id,value,updatedBy:user.uid,updatedAt:serverTimestamp()});
    for(const id of Object.keys(oldBindings))if(!(id in bindings))await deleteDoc(doc(fireState.db,'report_bindings',encode(id)));
    return;
  }
  await diffObjects(COLLECTIONS[key],key,original,newValue);
}
async function flushAll(){
  for(const [k,timer] of timers){clearTimeout(timer);timers.delete(k);}
  for(const key of [...queue.keys()])await flush(key);
  while(running.size)await new Promise(resolve=>setTimeout(resolve,80));
}
async function refresh(){
  requireUser();
  if(document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,[contenteditable=true]')){
    if(!confirm('قد توجد تعديلات غير مكتملة في الشاشة. هل تريد الحفظ ثم تحديث البيانات من Firebase؟'))return;
  }
  await flushAll();
  progress('جارٍ جلب أحدث بيانات المدرسة من قاعدة البيانات...');
  const all=await loadAll();
  window.jinanApplyCloudState(all,fireState.profile);
  window.notify?.('تم تحديث جميع بيانات الشاشة من Firebase.');
}
async function logout(){
  await flushAll();
  if(fireState.auth)await signOut(fireState.auth);
  window.location.reload(); // clear in-memory records from previous authenticated account
}
function legacyAvailable(){
  return Object.values(KEYS).some(k=>{try{return !!localStorage.getItem(k);}catch{return false;}});
}
async function importLegacy(){
  requireUser();
  if(!['director','super_admin'].includes(fireState.profile.role))throw Error('استيراد بيانات المدرسة محصور بحساب المدير.');
  await flushAll();
  const existing=[KEYS.changes,KEYS.customTasks,KEYS.jobs,KEYS.archive,KEYS.personnel,KEYS.reports].reduce((n,k)=>{
    const val=baseline.get(k);return n+(k===KEYS.reports?(val?.reports?.length||0):Object.keys(val||{}).length);
  },0);
  if(existing>0)throw Error('قاعدة البيانات تحتوي على سجلات. أوقفنا الترحيل التلقائي حتى لا نستبدل بيانات المستخدمين الحاليين.');
  const old=Object.fromEntries(Object.values(KEYS).map(k=>[k,safeJson(localStorage.getItem(k),null)]));
  if(!Object.values(old).some(x=>x&&Object.keys(x).length))throw Error('لا توجد بيانات من النسخة القديمة في هذا المتصفح. استخدم ملف النسخة الاحتياطية من داخل المنظومة.');
  const backup=new Blob([JSON.stringify({localData:old,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(backup),a=document.createElement('a');a.href=url;a.download='jinan-backup-before-cloud-migration.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  if(!confirm('سيتم تحميل نسخة احتياطية من البيانات المحلية، ثم نقل السجلات إلى Firebase. هل تأكدت من أن البيانات صحيحة وأن حسابك مدير؟'))return;
  progress('بدأ نقل بيانات النسخة السابقة إلى Firebase...');
  window.jinanImportDepartments=Object.fromEntries(
    Object.values(old[KEYS.customTasks]||{}).filter(x=>x?.id&&x?.department).map(x=>[x.id,x.department]));
  try {
    // Restore custom tasks before their task status patches.
    const ordered=[KEYS.customTasks,KEYS.changes,KEYS.jobs,KEYS.archive,KEYS.personnel,KEYS.years,KEYS.reports];
    for(const key of ordered){
      const val=old[key];
      if(val==null)continue;
      await writeDiff(key,val);
      baseline.set(key,clone(val));
    }
  }finally {delete window.jinanImportDepartments;}
  await refresh();
  window.notify?.('اكتمل ترحيل البيانات الموجودة في هذا المتصفح. تحقق من سجلات التقارير والأرشيف.');
}

async function start(){
  showGate();
  if(!cfg.apiKey||!cfg.authDomain||!cfg.projectId||!cfg.appId){
    progress('إعداد لمرة واحدة: افتح firebase-config.js وأدخل إعدادات تطبيق الويب من Firebase Console.');
    loginBtn.disabled=true;
    return;
  }
  const app=initializeApp({apiKey:cfg.apiKey,authDomain:cfg.authDomain,projectId:cfg.projectId,appId:cfg.appId},'JinanSchoolDatabase');
  fireState.app=app;fireState.auth=getAuth(app);fireState.db=getFirestore(app);
  onAuthStateChanged(fireState.auth,async signed=>{
    showGate();fireState.ready=false;fireState.profile=null;user=signed;
    if(!signed){progress('أدخل حساب المدير أو Super Admin أو مسؤول القسم في Firebase Authentication.');loginBtn.disabled=false;return;}
    loginBtn.disabled=true;
    progress('جارٍ التحقق من الصلاحية وجلب السجلات...');
    try {
      const userSnapshot=await getDoc(doc(fireState.db,'users',signed.uid));
      if(!userSnapshot.exists())throw Error('حسابك موجود في Firebase Authentication، لكن لم تُضبط صلاحياته في users/UID.');
      const profile=userSnapshot.data();
      if(profile.active!==true||!['director','employee','super_admin'].includes(profile.role))throw Error('هذا الحساب غير مفعل أو لا يملك دوراً صحيحاً.');
      if(profile.role==='employee'&&!profile.department)throw Error('يجب تحديد قسم مسؤول القسم داخل users/UID.');
      if(profile.role==='employee' && !(window.jinanKnownDepartment?.(profile.department)))throw Error('اسم القسم المحدد لحسابك غير مطابق لأسماء الأقسام في منظومة المدرسة.');
      fireState.profile={role:profile.role,department:profile.department||'',uid:signed.uid};
      fireState.ready=true;
      const appLoaded=await window.jinanAppInitialized;
      if(!appLoaded)throw Error('لم تُحمّل مهام المدرسة. تأكد من وجود data/tasks.json في المستودع.');
      const data=await loadAll();
      if(typeof window.jinanApplyCloudState!=='function')throw Error('نسخة index.html لا تحتوي على مستقبِل بيانات Firebase.');
      window.jinanApplyCloudState(data,fireState.profile);
      showApp();
      indicator('متصل بقاعدة Firebase · '+(profile.role==='super_admin'?'Super Admin':profile.role==='director'?'المدير':profile.department),'ok');
    }catch(err){fireState.ready=false;showError(err);loginBtn.disabled=false;}
  },showError);
}
start().catch(showError);