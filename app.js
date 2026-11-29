/*
 * ثانوية الجنان — منظومة متابعة المدير العام (الإصدار الثالث)
 * البيانات الأصلية من: data/tasks.json (476 بنداً من جداول Word)
 * تحديثات الأعمال والأوصاف تحفظ محلياً؛ Google Sheets اختياري للمشاركة.
 * GitHub Pages ليس بوابة مصادقة أو نظام صلاحيات للموظفين.
 */
'use strict';

const $ = id => document.getElementById(id);
const e = value => String(value ?? '').replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const STORE = 'jinan-manager-changes-word-v2';
const CONFIG_STORE = 'jinan-manager-config-v1';
const EXTRA_STORE = 'jinan-extra-tasks-v3';
const JOB_STORE = 'jinan-job-descriptions-v3';
const PENDING_STORE = 'jinan-pending-cloud-v3';
const MODE_STORE = 'jinan-workspace-mode-v4';
const MODE_DEPT_STORE = 'jinan-workspace-dept-v4';
const YEAR_STORE = 'jinan-selected-academic-year-v5';
const ACTIVE_YEARS_STORE = 'jinan-active-academic-years-v5';
const ARCHIVE_STORE = 'jinan-report-archive-v5';
const PERSONNEL_STORE = 'jinan-personnel-actions-v8';
const BASE_YEAR = '2026-2027';
const SCHOOL_YEARS = Array.from({length: 6}, (_,i) => `${2026+i}-${2027+i}`);
const PERIOD_LABELS = {daily:'يومي',weekly:'أسبوعي',monthly:'شهري',term:'فصلي',seasonal:'موسمي',annual:'سنوي',unknown:'غير محدد'};
const SHEET_NAME = 'Jinan_Updates';
const SCOPE = {
  calendar: 'https://www.googleapis.com/auth/calendar.events',
  sheets: 'https://www.googleapis.com/auth/spreadsheets',
  gmail: 'https://www.googleapis.com/auth/gmail.send'
};
const STATUSES = ['لم يُستلم','تم الاستلام','قيد المراجعة','مُقفل','متعثر'];
const MONTHS = ['تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول','كانون الثاني','شباط','آذار','نيسان','أيار','حزيران'];
const TITLES = {dashboard:'لوحة القيادة',organization:'الهيكلية الإدارية',building:'خريطة المبنى والصفوف',departments:'الأقسام الإدارية',personnel:'إجراءات الموظفين',department:'أعمال القسم',jobs:'الأوصاف الوظيفية',calendar:'الروزنامة السنوية',allTasks:'كل الأعمال والفلاتر',routine:'الأعمال الثابتة',government:'المعاملات الرسمية',archive:'أرشيف التقارير',trash:'الأعمال المحذوفة',settings:'الإعدادات والربط مع Google'};
const KIND_LABEL = {plan:'عمل سنوي',routine:'تقرير ثابت',oversight:'متابعة ورقابة',calendar:'روزنامة',government:'معاملة رسمية'};

function loadLocal(key, fallback) {
  try {const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback;}
  catch (error) {console.warn('التخزين المحلي غير متاح', error);return fallback;}
}
function saveLocal(key, value) {
  try {localStorage.setItem(key, JSON.stringify(value));return true;}
  catch (error) {console.error('تعذّر التخزين المحلي',error);return false;}
}
function stamp() {return new Date().toISOString();}
function stampView(value) {
  if (!value) return 'لم يُسجل بعد';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return `${value} (من النسخة السابقة؛ الوقت غير مسجل)`;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('ar-LB',{timeZone:'Asia/Beirut',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
}
function today() {
  const fmt = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Beirut',year:'numeric',month:'2-digit',day:'2-digit'});
  const p = fmt.formatToParts(new Date());
  const get = key => p.find(x=>x.type===key).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
function dateView(date) {return date ? new Date(date+'T12:00:00Z').toLocaleDateString('ar-LB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}) : 'غير محدد';}
function safeUrl(value) {return /^https:\/\/[^\s]+$/i.test(String(value||''));}
function validEmail(value) {return /^[^\s@\r\n]+@[^\s@\r\n]+\.[^\s@\r\n]+$/.test(String(value||''));}
function notify(message, warning=false) {const box=$('toast');box.textContent=message;box.style.display='block';box.style.background=warning?'#80501b':'#143c51';clearTimeout(notify.timer);notify.timer=setTimeout(()=>box.style.display='none',5700);}
function indicator(message, mode='') {const box=$('syncIndicator');box.textContent=message;box.className='sync-indicator '+mode;}
function deptTheme(name='') {
  if(name.includes('الإشراف الإداري')||name.includes('الاشراف الاداري'))return 'administrative';
  if(name.includes('شؤون المتعلمين')||name.includes('شؤون الطلاب'))return 'students';
  if(name.includes('الإشراف التربوي'))return 'pedagogical';
  if(name.includes('الموارد البشرية'))return 'hr';
  if(name.includes('المالية')||name.includes('المحاسبة'))return 'finance';
  if(name.includes('الجودة'))return 'quality';
  return 'neutral';
}

let baseTasks=[];
let tasks=[];
let departments=[];
let changes=loadLocal(STORE,{});
let customTasks=loadLocal(EXTRA_STORE,{});
let jobs=loadLocal(JOB_STORE,{});
let pending=loadLocal(PENDING_STORE,[]);
let config={clientId:'',calendarId:'primary',sheetId:'',editorName:'',...loadLocal(CONFIG_STORE,{})};
let view='dashboard',department='',month='',tab='all',search='',statusFilter='',jobSearch='',jobDepartment='';
let selectedTask=null,editingTaskId=null,editingJobId=null;
let oauthToken='',tokenExpires=0,oauthGranted=new Set();
let syncBusy=false;
let workspaceMode=loadLocal(MODE_STORE,'manager');
let workspaceDepartment=loadLocal(MODE_DEPT_STORE,'');
let selectedYear = SCHOOL_YEARS.includes(loadLocal(YEAR_STORE, BASE_YEAR)) ? loadLocal(YEAR_STORE, BASE_YEAR) : BASE_YEAR;
let activatedYears = {...{[BASE_YEAR]:true}, ...loadLocal(ACTIVE_YEARS_STORE,{})};
let reportArchive = loadLocal(ARCHIVE_STORE,{});
let personnelActions = loadLocal(PERSONNEL_STORE,{});
let personnelTab = 'incentive', personnelSearch = '', personnelDeptFilter = '', personnelFrom = '', personnelTo = '', personnelDisciplineFilter = '', personnelShowDeleted = false, editingPersonnelId = null;
let periodicityFilters = new Set();
let periodFilterVisible = false;
let archiveDepartment='',archiveTaskId='',archiveFrom='',archiveTo='',archiveKind='',archiveYear=selectedYear;

// لا نكرر أعمال Word تلقائياً في سنوات المستقبل: تُفعّل الخطة بطلب المستخدم فقط.
function yearCandidates(year=selectedYear){
  const originals=activatedYears[year] ? baseTasks : [];
  const added=Object.values(customTasks).filter(x=>(x.schoolYear||BASE_YEAR)===year);
  return [...originals,...added];
}
function buildTasks(){
  tasks=yearCandidates().map(raw=>({...raw,...(changes[scopedKey(raw.id)]||{})})).filter(t=>!t.deleted);
}
function deletedTasks(year=selectedYear){
  return yearCandidates(year)
    .map(raw=>({...raw,...(changes[scopedKey(raw.id,year)]||{})}))
    .filter(t=>t.deleted)
    .sort((a,b)=>String(b.deletedAt||b.updatedAt||'').localeCompare(String(a.deletedAt||a.updatedAt||'')));
}

function scopedKey(id, year=selectedYear){return year===BASE_YEAR?id:`${year}::${id}`;}
function resolveScopedId(value){
  const m=String(value).match(/^(20\d{2}-20\d{2})::(.+)$/);
  return m?{schoolYear:m[1],taskId:m[2]}:{schoolYear:BASE_YEAR,taskId:value};
}
function task(raw){return {...raw,...(changes[scopedKey(raw.id)]||{})};}
// نمط المواعيد في Word ليس دائماً دورية؛ لا نخترع نمطاً إن لم يكن واضحاً.
function periodicity(raw){
  const current=task(raw);
  if(current.periodicity && PERIOD_LABELS[current.periodicity]) return current.periodicity;
  const normalized=s=>String(s||'').replace(/[\u064B-\u065F\u0670]/g,'').replace(/ى/g,'ي').replace(/أ|إ|آ/g,'ا');
  const source=normalized([raw.deadlineText,raw.title].join(' '));
  if(/يومي|كل يوم|يوميا|بشكل يومي/.test(source))return 'daily';
  if(/اسبوعي|اسبوعيا|كل اسبوع|اسبوعيا/.test(source))return 'weekly';
  if(/شهري|شهريا|كل شهر|نهاية كل شهر/.test(source))return 'monthly';
  if(/فصلي|كل فصل دراسي|الفصل الاول|الفصل الثاني|نهاية الفصل|بداية الفصل/.test(source))return 'term';
  if(/موسمي|موسم|صيف|شتاء|ربيع|خريف/.test(source))return 'seasonal';
  if(raw.kind==='plan'||raw.kind==='calendar'||/سنوي|سنويا/.test(source))return 'annual';
  return 'unknown';
}
function yearTabs(){
  return `<div class="year-tabs" role="group" aria-label="أرشيف الأعوام الدراسية">${SCHOOL_YEARS.map(y=>`<button type="button" class="year-tab ${selectedYear===y?'active':''}" data-year="${y}">${y}${y===BASE_YEAR?' · الحالية':''}</button>`).join('')}</div>`;
}
function changeYear(year){
  if(!SCHOOL_YEARS.includes(year))return;
  selectedYear=year;
  saveLocal(YEAR_STORE,year);
  archiveYear=year;
  buildTasks();
  search='';statusFilter='';tab='all';periodicityFilters.clear();periodFilterVisible=false;
  if($('taskDialog').open)$('taskDialog').close();
  render();
}
function activateYear(){
  if(activatedYears[selectedYear])return;
  if(!confirm(`نسخ خطة Word الأصلية (${baseTasks.length} عملاً) إلى ${selectedYear} كخطة جديدة دون نسخ حالات التسليم والتعليقات القديمة؟`))return;
  const next={...activatedYears,[selectedYear]:true};
  if(!saveLocal(ACTIVE_YEARS_STORE,next)){notify('تعذر الحفظ',true);return;}
  activatedYears=next;
  queueCloudEvent({timestamp:stamp(),type:'year_activation',id:selectedYear,payload:{schoolYear:selectedYear,active:true},editor:config.editorName||''});
  buildTasks();render();notify('تم إنشاء خطة السنة الجديدة دون نسخ تقارير السنة السابقة');
}
function yearBlank(){
  return `<div class="empty-year panel"><h2>لا توجد خطة أساسية في سنة ${selectedYear}</h2><p>السنة محفوظة كمساحة مستقلة. يمكنك إضافة أعمال خاصة بها، أو نسخ قالب أعمال السنة الأساسية دون نقل حالات التقارير السابقة.</p><button class="primary" type="button" data-action="activateYear">نسخ خطة الأعمال لهذه السنة</button></div>`;
}
function yearIntro(){return `<div class="archive-year-header"><strong>الأرشيف بحسب العام الدراسي</strong><span>كل سنة مستقلة عن بيانات السنوات الأخرى</span></div>${yearTabs()}`;}
function byId(id){return tasks.find(t=>t.id===id);}
function isDone(raw){return task(raw).status==='مُقفل';}
function isLate(raw){const t=task(raw);return Boolean(t.date && t.date<today() && !isDone(raw));}
function isSoon(raw){const t=task(raw);return !isDone(raw)&&t.date>=today()&&(Date.parse(t.date+'T00:00:00Z')-Date.parse(today()+'T00:00:00Z'))/86400000<=14;}
function stats(list){return {total:list.length,done:list.filter(isDone).length,late:list.filter(isLate).length,soon:list.filter(isSoon).length};}
function kpis(list){const s=stats(list);return `<div class="kpis">${[['الأعمال',s.total],['المقفلة',s.done],['المتأخرة (المؤرخة)',s.late],['خلال 14 يوماً',s.soon]].map(([a,b])=>`<div class="kpi"><span>${a}</span><strong>${b}</strong></div>`).join('')}</div>`;}
function cards(){return `<div class="departments">${departments.filter(d=>workspaceMode!=='employee'||d===workspaceDepartment).map(d=>{const s=stats(tasks.filter(t=>t.department===d)),percent=s.total?Math.round(100*s.done/s.total):0;return `<button class="dept" data-theme="${deptTheme(d)}" data-dept="${e(d)}"><strong>${e(d)}</strong><small>${s.total} بند · ${s.late} متأخر · ${percent}% منجز</small><span class="progress"><i style="width:${percent}%"></i></span></button>`;}).join('')}</div>`;}
function linkButton(url,label='فتح التقرير'){return safeUrl(url)?`<a class="open-doc" href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(label)}</a>`:'';}
function rows(list){
  if(!list.length) return '<tr><td colspan="7"><div class="no-matches">لا توجد أعمال مطابقة للأنواع والحالة والبحث المختارة. جرّب إزالة بعض خانات الاختيار.</div></td></tr>';
  return list.map(raw=>{
    const t=task(raw), delivered=t.proofUrl&&t.receivedAt;
    const managerButtons=workspaceMode==='manager'
      ? `<div class="task-admin-actions" role="group" aria-label="إدارة العمل: ${e(t.title)}">
          <button class="task-inline-edit" type="button" data-edit-task="${e(t.id)}" title="تعديل هذا العمل">✎ تعديل</button>
          <button class="task-inline-delete" type="button" data-delete-task="${e(t.id)}" title="إلغاء هذا العمل وإرساله إلى الأعمال المحذوفة">✕ حذف</button>
        </div>` : '';
    return `<tr>
      <td class="task-title-column"><b>${e(t.title)}</b><small>${e(t.section||KIND_LABEL[t.kind]||'عمل')} | ${e(t.id)}</small>${managerButtons}</td>
      <td><span class="period-tag">${e(PERIOD_LABELS[periodicity(raw)]||'غير محدد')}</span><small>${e(t.frequency||KIND_LABEL[t.kind]||'—')}</small></td>
      <td class="${isLate(raw)?'late':''}">${e(t.deadlineText||(t.date?dateView(t.date):'تُحدّد'))}</td>
      <td><span class="tag" data-status="${e(t.status||'لم يُستلم')}">${e(t.status||'لم يُستلم')}</span></td>
      <td>${delivered?`<span class="receipt">${e(stampView(t.receivedAt))}</span><br>${linkButton(t.proofUrl)}`:t.proofUrl?linkButton(t.proofUrl):'<span class="muted">لم يصل رابط</span>'}</td>
      <td>${e(t.assignee||t.sourceAssignee||'—')}</td>
      <td><div class="quick-actions"><button class="row-action" data-task="${e(t.id)}" type="button">فتح</button><button class="row-action" data-history-id="${e(t.id)}" type="button">الأرشيف</button><button class="row-action row-reminder" data-remind="${e(t.id)}" type="button">🔔 التقويم</button></div></td>
    </tr>`;
  }).join('');
}
function periodCheckboxPanel(){
  return `<div class="multi-period-panel" id="periodMultiPanel" ${periodFilterVisible?'':'hidden'}>
      <div class="multi-period-heading"><strong>اختر أنواع الأعمال المطلوب عرضها</strong><span>يمكن تحديد نوع واحد أو عدة أنواع معاً</span></div>
      <div class="period-check-grid" role="group" aria-label="تصفية متعددة حسب النوع">
        ${Object.entries(PERIOD_LABELS).map(([key,label])=>`<label class="period-check-label"><input class="period-check" type="checkbox" value="${key}" ${periodicityFilters.has(key)?'checked':''}><span>${e(label)}</span></label>`).join('')}
      </div>
      <div class="multi-period-footer"><span id="periodSelectionText">${periodicityFilters.size ? 'تم اختيار '+periodicityFilters.size+' أنواع' : 'تظهر جميع أنواع الأعمال'}</span><button class="outline" type="button" data-action="clearPeriodFilter">إظهار كل الأنواع</button></div>
    </div>`;
}
function table(list, interactive=false){
  return `${interactive?periodCheckboxPanel():''}
    <div class="table-wrap"><table>
    <thead><tr><th>العمل</th>
    <th class="type-table-heading">${interactive?
      `<button type="button" id="periodFilterToggle" class="type-header-filter" data-action="togglePeriodFilter" aria-expanded="${periodFilterVisible?'true':'false'}" aria-controls="periodMultiPanel" title="اختيار نوع أو أكثر بخانات اختيار">
        النوع <span class="type-count" id="periodFilterCount">${periodicityFilters.size?`(${periodicityFilters.size})`:'⌄'}</span>
      </button>`:'النوع'}</th>
    <th>الموعد</th><th>الحالة</th><th>التقرير ووقت الوصول</th><th>المسؤول</th><th>إجراءات</th>
    </tr></thead><tbody ${interactive?'id="taskRows"':''}>${rows(list)}</tbody></table></div>
    <p class="muted" ${interactive?'id="resultsCount"':''}>${list.length} بند</p>`;
}
function toolbar(){
  return `<div class="filters"><input id="search" placeholder="بحث عن تقرير أو عمل أو مسؤول" value="${e(search)}"><select id="statusFilter"><option value="">كل الحالات</option>${STATUSES.map(x=>`<option value="${e(x)}" ${statusFilter===x?'selected':''}>${e(x)}</option>`).join('')}</select></div>`;
}
function filtered(list){
  const q=search.trim().toLocaleLowerCase('ar');
  return list.filter(raw=>{
    const t=task(raw);
    const text=[t.title,t.department,t.section,t.deadlineText,t.evidence,t.assignee,t.sourceAssignee,t.managerAction,t.followUp,t.description].join(' ').toLocaleLowerCase('ar');
    return text.includes(q)&&(!statusFilter||t.status===statusFilter)&&(tab==='all'||t.kind===tab)&&(!periodicityFilters.size||periodicityFilters.has(periodicity(raw)));
  });
}
function taskArea(list,withTabs=false){
  const types=[['all','كل الأعمال'],['plan','الأعمال السنوية'],['routine','التقارير الثابتة'],['oversight','الرقابة والمتابعة'],['calendar','الروزنامة'],['government','المعاملات الرسمية']];
  return `${withTabs?`<div class="tabs">${types.map(([k,v])=>`<button class="tab ${tab===k?'active':''}" type="button" data-tab="${k}">${v}</button>`).join('')}</div>`:''}${toolbar()}<div class="panel" id="results">${table(filtered(list),true)}</div>`;
}
function mainList(){
  const selected=view==='allTasks'?tasks:view==='department'?tasks.filter(t=>t.department===department):view==='calendar'?tasks.filter(t=>t.kind==='calendar'&&(!month||t.month===month)):tasks.filter(t=>t.kind===view);
  return workspaceMode==='employee'&&workspaceDepartment ? selected.filter(t=>t.department===workspaceDepartment):selected;
}
function filteredByWorkspace(items){return workspaceMode==='employee'&&workspaceDepartment?items.filter(t=>t.department===workspaceDepartment):items;}
function setWorkspaceDisplay(){
  $('schoolYearSelect').innerHTML=SCHOOL_YEARS.map(y=>`<option value="${y}" ${selectedYear===y?'selected':''}>${y}</option>`).join('');
  $('workspaceMode').value=workspaceMode;
  $('workspaceDepartment').innerHTML=departments.map(d=>`<option value="${e(d)}">${e(d)}</option>`).join('');
  if(!departments.includes(workspaceDepartment))workspaceDepartment=departments[0]||'';
  $('workspaceDepartment').value=workspaceDepartment;
  $('workspaceDepartment').hidden=workspaceMode!=='employee';
  $('refreshCloud').textContent='تحديث تقارير الأقسام من Google';
  $('personnelNav').hidden = workspaceMode !== 'manager';
}

function updateRows(){
  const list=filtered(mainList());
  const body=$('taskRows');
  if(body)body.innerHTML=rows(list);
  const count=$('resultsCount');
  if(count)count.textContent=list.length+' بند';
  const badge=$('periodFilterCount');
  if(badge)badge.textContent=periodicityFilters.size?'('+periodicityFilters.size+')':'⌄';
  const msg=$('periodSelectionText');
  if(msg)msg.textContent=periodicityFilters.size?'تم اختيار '+periodicityFilters.size+' أنواع':'تظهر جميع أنواع الأعمال';
}

/* الهيكلية المعتمدة في المخطط المرفق لعام 2026-2027.
   حقول الوصف الوظيفي تظل فارغة إلى أن تُعتمد رسمياً. */
const OFFICIAL_ORG = [
  {title:'الإشراف الإداري والجودة',person:'أ. سامي حلاق',group:'الإشراف الإداري والعمليات والخدمات المدرسية',children:[
    ['قسم الإعلام والتسويق','أ. سمية النجار'],['مسؤول مكننة ومعلوماتية',''],['ممرض',''],
    ['المشرف الصحي',''],['مسؤول مخزون',''],['مسؤول مشتريات',''],['مسؤول الصيانة',''],['حارس',''],['سائق','']
  ]},
  {title:'نائب المدير',person:'د. يكانة يكن',group:'الإدارة العامة والقيادة المدرسية',children:[]},
  {title:'شؤون الطلاب',person:'أ. مصطفى كمون',group:'شؤون المتعلمين',children:[]},
  {title:'المدقق المالي',person:'',group:'الشؤون المالية والمحاسبة',children:[]},
  {title:'المدير المالي',person:'د. يكانة يكن',group:'الشؤون المالية والمحاسبة',children:[
    ['محاسب','أ. فاطمة أبو زيد'],['أمين صندوق','أ. هنادي لاذقاني']
  ]},
  {title:'أمين السر',person:'',group:'أمانة السر والمراسلات والأرشفة',children:[]},
  {title:'موارد بشرية',person:'أ. صبا الخضر',group:'إدارة الموارد البشرية',children:[]},
  {title:'الإشراف التربوي',person:'أ. محمد صهيوني',group:'الإشراف التربوي والأكاديمي',children:[
    ['مسؤولة الأنشطة','أ. رحمة كبارة'],['عامل صحي اجتماعي','أ. هبة شعاع'],
    ['مسؤول مختبر العلوم','أ. ريما حمود'],['مسؤول مكتبة',''],
    ['مسؤول مختبر الكمبيوتر','أ. غنى درويش'],
    ['إشراف المرحلة الثانوية','أ. نهى الزهر'],
    ['إشراف الحلقتين الثالثة والرابعة','أ. زينة ولي الدين'],
    ['إشراف الحلقتين الثانية والأولى','أ. بشرى الزيلع'],
    ['إشراف مرحلة الروضات','أ. ماجدة حداد'],
    ['إشراف قسم الدعم التربوي','أ. رفاه حيدر']
  ]}
];
/* الوثيقتان الأصليتان (بدون إعادة رسم أو تغيير في النص أو الألوان). */
const OFFICIAL_DOCUMENTS = {
  organization: {
    title: 'الهيكلية الإدارية المعتمدة',
    subtitle: 'المخطط الرسمي لثانوية الجنان للعام الدراسي 2026–2027',
    image: './assets/organizational-structure-2026-2027.png',
    pdf: './assets/organizational-structure-2026-2027.pdf',
    alt: 'الهيكلية الإدارية الأصلية لثانوية الجنان: المدير العام والتبعية الإدارية والأقسام والمشرفون',
    hint: 'هذا المخطط مطابق للصفحة الرسمية المرفقة، بما في ذلك جميع الأسماء والأسهم والألوان.'
  },
  building: {
    title: 'خريطة توزيع الهيكلية الإدارية والصفوف',
    subtitle: 'المخطط الأصلي للطوابق من الأرضي إلى الخامس للعام الدراسي 2026–2027',
    image: './assets/building-floor-map-2026-2027.png',
    pdf: './assets/building-floor-map-2026-2027.pdf',
    alt: 'خريطة ثانوية الجنان الأصلية: مواقع الأقسام الإدارية والصفوف موزعة على الطوابق الستة',
    hint: 'اضغط على تكبير لقراءة أسماء الصفوف والمكاتب، أو افتح ملف PDF الأصلي للتكبير بالدقة الأعلى.'
  }
};
function officialDocumentPage(kind) {
  const d = OFFICIAL_DOCUMENTS[kind];
  const isOrg = kind === 'organization';
  return `<section class="hero">
      <h2>${e(d.title)}</h2><p>${e(d.subtitle)}</p>
    </section>
    <div class="document-switch" role="group" aria-label="اختيار المخطط">
      <button type="button" data-view="organization" class="${isOrg ? 'selected' : ''}">الهيكلية الإدارية الأصلية</button>
      <button type="button" data-view="building" class="${!isOrg ? 'selected' : ''}">خريطة المبنى والصفوف</button>
      <button type="button" data-view="jobs">الأوصاف الوظيفية</button>
    </div>
    <section class="panel document-panel" aria-label="${e(d.title)}">
      <div class="document-toolbar">
        <div><h2>${e(d.title)}</h2><p class="muted">${e(d.hint)}</p></div>
        <div class="document-buttons">
          <button type="button" class="outline" data-visual-zoom="25" aria-label="تكبير المخطط">+ تكبير</button>
          <button type="button" class="outline" data-visual-zoom="-25" aria-label="تصغير المخطط">− تصغير</button>
          <button type="button" class="outline" data-visual-zoom="reset">إعادة الحجم</button>
          <span id="visualZoomLabel" class="document-zoom-label" aria-live="polite">100%</span>
        </div>
      </div>
      <div class="official-document-scroll" tabindex="0" aria-label="اسحب أفقياً عند التكبير لرؤية تفاصيل المخطط">
        <img id="visualDocumentImage" src="${d.image}" data-zoom="100"
          alt="${e(d.alt)}" width="1819" height="2572" draggable="false" />
      </div>
      <div class="document-foot">
        <a href="${d.pdf}" target="_blank" rel="noopener noreferrer" class="primary document-link">فتح ملف PDF الأصلي بالدقة الكاملة</a>
        <a href="${d.image}" target="_blank" rel="noopener noreferrer" class="outline document-link">عرض الصورة بحجمها الكامل</a>
      </div>
    </section>
    <p class="note">تنبيه: مخططات المدرسة المنشورة على GitHub Pages ستكون متاحة للجمهور. يُفضّل نشرها هناك فقط إذا كانت المدرسة تسمح بعرضها علناً.</p>`;
}
function organization(){return officialDocumentPage('organization');}
function buildingMap(){return officialDocumentPage('building');}
function jobsPage(){
  const available=Object.values(jobs).filter(j=>!j.deleted && (!jobDepartment||j.department===jobDepartment) && [j.title,j.department,j.purpose,j.responsibilities,j.reportsTo].join(' ').toLowerCase().includes(jobSearch.toLowerCase()));
  return `<section class="hero"><h2>بطاقات الوصف الوظيفي</h2><p>أرشيف عملي يُستكمل من الوصف الوظيفي المعتمد لكل وظيفة في المؤسسة.</p></section>
    <div class="note">ملف Word الخاص بأعمال المدير لا يحتوي بطاقات توصيف كاملة لكل وظيفة. الحقول التالية فارغة إلى أن يملأها المسؤول ويعتمدها.</div>
    <div class="button-row"><h2>الوظائف المسجّلة (${available.length})</h2><button class="primary" data-action="addJob">+ إضافة وظيفة ووصفها</button></div>
    <div class="filters"><input id="jobSearch" placeholder="بحث باسم الوظيفة أو مسؤولياتها" value="${e(jobSearch)}"><select id="jobDepartmentFilter"><option value="">جميع الأقسام</option>${departments.map(d=>`<option value="${e(d)}" ${jobDepartment===d?'selected':''}>${e(d)}</option>`).join('')}</select></div>
    ${!available.length?'<div class="panel">لا توجد بطاقات وصف وظيفي في هذا القسم بعد. اضغط «إضافة وظيفة ووصفها» لإنشاء أول بطاقة.</div>':`<div class="job-grid">${available.map(j=>`<article class="job-card" data-theme="${deptTheme(j.department)}"><h3>${e(j.title)}</h3><div class="muted">${e(j.department)}</div><div class="job-fields">${[['يرفع تقاريره إلى',j.reportsTo],['الغاية من الوظيفة',j.purpose],['المسؤوليات',j.responsibilities],['الصلاحيات',j.authority],['المؤهلات',j.qualifications],['مؤشرات الأداء',j.kpis]].filter(([,v])=>v).map(([k,v])=>`<p><b>${k}: </b>${e(v)}</p>`).join('')||'<p class="muted">الوصف لم يُستكمل بعد.</p>'}</div><div class="quick-actions"><button class="row-action" data-job="${e(j.id)}">عرض وتعديل</button>${linkButton(j.docUrl,'الوصف المعتمد')}</div></article>`).join('')}</div>`}`;
}
function renderSettings(){
  $('content').innerHTML=`<section class="hero"><h2>الربط مع Google</h2><p>التقويم، إرسال تعليقات المدير بالبريد، ومشاركة تحديثات الأعمال على Google Sheets.</p></section>
    <div class="settings">
      <div class="panel"><h2>إعدادات حساب Google</h2>
        <label>OAuth Web Client ID<input id="clientId" value="${e(config.clientId)}" dir="ltr" placeholder="...apps.googleusercontent.com"></label>
        <label>Calendar ID<input id="calendarId" dir="ltr" value="${e(config.calendarId)}"></label>
        <label>اسم المستخدم / المرسل في سجل المتابعة<input id="editorName" value="${e(config.editorName)}" placeholder="اسم الموظف أو المدير"></label>
        <div class="actions"><button class="primary" data-action="saveConfig">حفظ الإعدادات</button><button class="outline" data-action="connectCalendar">ربط Google Calendar</button><button class="outline" data-action="connectMail">ربط Gmail للإرسال</button></div>
        <p class="field-hint">فعّل Calendar API وGmail API في Google Cloud، وأضف عنوان موقع GitHub Pages إلى Authorized JavaScript origins. إذن gmail.send حساس وقد يتطلب التحقق من التطبيق أو إضافتك إلى Test users.</p>
      </div>
      <div class="panel"><h2>مزامنة الأعمال بين الأجهزة</h2>
        <label>Google Spreadsheet ID<input id="sheetId" dir="ltr" value="${e(config.sheetId)}"></label>
        <div class="actions"><button class="outline" data-action="connectSheets">ربط Google Sheets</button><button class="outline" data-action="syncCloud">مزامنة الآن</button></div>
        <p class="field-hint">يُنشأ جدول Jinan_Updates في ملف Sheets، وتُرسل إليه التحديثات بعد ربط الحساب. يُحدّث الموقع البيانات عند المزامنة أو آلياً أثناء فتحه كل 90 ثانية ما دام الإذن سارياً. يجب مشاركة ملف Sheets فقط مع الحسابات المصرّح لها؛ هذا النموذج لا يفرض أدوار المدير/الموظف.</p>
        <div class="note">تاريخ التسليم يُسجَّل من ساعة جهاز من أضاف رابط التقرير، وليس ختم وصول معتمداً من خادم.</div>
      </div>
    </div>
    <div class="panel"><h2>نسخ احتياطي واستعادة</h2><div class="actions"><button class="outline" data-action="backup">تنزيل نسخة احتياطية</button><button class="outline" data-action="restore">استيراد نسخة احتياطية</button><button class="outline" data-action="ics">تصدير ICS</button><input id="backupFile" type="file" accept=".json,application/json" hidden></div>
    <div class="note">لا تضع روابط حساسة أو أسماء متعلمين أو مستندات شخصية في ملفات GitHub العامة. وحماية ملفات Google Drive تعتمد على صلاحياتها الفعلية، وليس على إخفاء الرابط في الموقع.</div></div>`;
}

/* ===== سجل توثيق التقارير بحسب العام الدراسي والتاريخ ===== */
const ARCHIVE_KIND_LABELS={initial:'التقرير الأصلي',revised:'نسخة معدّلة',comment:'تعليق/قرار المدير',task_edited:'تعديل العمل',task_deleted:'حذف العمل',task_restored:'استعادة العمل'};
function archiveEntry(id,kind,value,original){
  const t=task(original);
  const entry={id:`H-${Date.now()}-${Math.random().toString(36).slice(2,10)}`,
    schoolYear:selectedYear,taskId:id,department:t.department,title:t.title,
    kind,recordedAt:stamp(),actor:config.editorName||t.submittedBy||'',
    url:['comment','task_edited','task_deleted','task_restored'].includes(kind)?'':value,comment:['comment','task_edited','task_deleted','task_restored'].includes(kind)?value:'',
    status:t.status||'لم يُستلم'};
  const next={...reportArchive,[entry.id]:entry};
  if(!saveLocal(ARCHIVE_STORE,next)){notify('تعذّر حفظ سجل التقرير',true);return;}
  reportArchive=next;
  queueCloudEvent({timestamp:entry.recordedAt,type:'report_archive',id:entry.id,payload:entry,editor:entry.actor});
}
function legacyHistory(){
  const out=[];
  for(const [key,t] of Object.entries(changes)){
    const {schoolYear,taskId}=resolveScopedId(key);
    const title=baseTasks.find(x=>x.id===taskId)?.title ||
      customTasks[taskId]?.title || 'تقرير مرتبط بعمل';
    const department=baseTasks.find(x=>x.id===taskId)?.department ||
      customTasks[taskId]?.department || '';
    for(const [kind,url,time] of [['initial',t.proofUrl,t.receivedAt],['revised',t.revisedProofUrl,t.revisedAt],['comment',t.decision,t.decisionAt]]){
      if(!url)continue;
      const exists=Object.values(reportArchive).some(r=>r.schoolYear===schoolYear&&r.taskId===taskId&&r.kind===kind&&((kind==='comment'?r.comment:r.url)===url));
      if(exists)continue;
      out.push({id:`legacy-${key}-${kind}`,schoolYear,taskId,title,department,kind,
        recordedAt:time||t.updatedAt||'',actor:t.submittedBy||'',
        url:kind==='comment'?'':url,comment:kind==='comment'?url:'',legacy:true});
    }
  }
  return out;
}
function allHistory(){return [...Object.values(reportArchive),...legacyHistory()];}
function historyForTask(id,year=selectedYear){
  return allHistory().filter(x=>x.taskId===id&&x.schoolYear===year)
    .sort((a,b)=>(b.recordedAt||'').localeCompare(a.recordedAt||''));
}
function historyList(entries){
  if(!entries.length)return '<p class="muted">لا توجد تقارير محفوظة في هذا النطاق.</p>';
  return `<div class="archive-entries">${entries.map(r=>`
    <article class="archive-entry">
      <div class="archive-entry-top"><span class="tag">${e(ARCHIVE_KIND_LABELS[r.kind]||r.kind)}</span><strong>${e(r.schoolYear)}</strong><time>${e(stampView(r.recordedAt))}</time></div>
      <h3>${e(r.title||'تقرير')}</h3>
      <div class="muted">${e(r.department||'')} · ${e(r.actor||'اسم المُرسل غير محدد')}</div>
      ${r.comment?`<p class="archive-comment">${e(r.comment)}</p>`:''}
      ${r.url?`<p>${linkButton(r.url,'فتح هذه النسخة من التقرير')}</p>`:''}
      ${r.legacy?'<small class="muted">بيان مستعاد من آخر نسخة محفوظة، وليس سجلاً كاملاً للتعديلات القديمة</small>':''}
    </article>`).join('')}</div>`;
}
function renderReportHistory(t){
  return `<div class="report-history-title"><strong>سجل هذا التقرير خلال ${e(selectedYear)}</strong><small>النسخ السابقة لا تُحذف عند تعديل الرابط</small></div>${historyList(historyForTask(t.id))}`;
}
function trashPage(){
  const deleted=deletedTasks().filter(x=>workspaceMode!=='employee'||x.department===workspaceDepartment);
  return `<section class="hero"><h2>الأعمال المحذوفة — ${e(selectedYear)}</h2><p>الحذف يخفي العمل من القوائم ولا يمحو تقاريره أو ملف Word الأصلي. يمكن إعادة أي عمل.</p></section>
    ${yearIntro()}
    <div class="panel"><h2>سلة الأعمال (${deleted.length})</h2>
    ${!deleted.length?'<p class="muted">لا توجد أعمال محذوفة في هذا العام الدراسي.</p>':`
      <div class="deleted-list">${deleted.map(t=>`
        <article class="deleted-item">
          <div><strong>${e(t.title)}</strong><small>${e(t.department)} | ${e(t.id)} | تاريخ الحذف: ${e(stampView(t.deletedAt||t.updatedAt))}</small></div>
          <div class="quick-actions"><button type="button" class="row-action" data-deleted-history="${e(t.id)}">أرشيف التقارير</button>
          <button type="button" class="primary" data-restore-task="${e(t.id)}" ${workspaceMode!=='manager'?'disabled':''}>استعادة العمل</button></div>
        </article>`).join('')}</div>`}
    </div>`;
}
function archivePage(){
  const allowed=workspaceMode==='employee'&&workspaceDepartment?workspaceDepartment:'';
  const year=archiveYear;
  const entries=allHistory().filter(x=>
    (!year||x.schoolYear===year) &&
    (!archiveDepartment||x.department===archiveDepartment) &&
    (!allowed||x.department===allowed) &&
    (!archiveTaskId||x.taskId===archiveTaskId) &&
    (!archiveKind||x.kind===archiveKind) &&
    (!archiveFrom||String(x.recordedAt||'').slice(0,10)>=archiveFrom) &&
    (!archiveTo||String(x.recordedAt||'').slice(0,10)<=archiveTo)
  ).sort((a,b)=>(b.recordedAt||'').localeCompare(a.recordedAt||''));
  const taskOptions=[...new Map(allHistory().filter(x=>(!allowed||x.department===allowed)).map(r=>[r.taskId,{id:r.taskId,title:r.title}])).values()].sort((a,b)=>a.title.localeCompare(b.title,'ar'));
  return `<section class="hero"><h2>أرشيف التقارير المدرسية</h2><p>النسخ المتعاقبة للتقارير وتعليقات المدير مرتبة حسب التاريخ والعام الدراسي.</p></section>
    <div class="panel"><div class="archive-year-header"><strong>الأرشيف حسب السنوات الدراسية</strong><span>2026–2027 وخمس سنوات لاحقة</span></div>${yearTabs()}</div>
    <div class="panel"><div class="archive-filters">
      <label>العام الدراسي<select id="archiveYear"><option value="">كل السنوات</option>${SCHOOL_YEARS.map(y=>`<option value="${y}" ${year===y?'selected':''}>${y}</option>`).join('')}</select></label>
      <label>القسم<select id="archiveDepartment"><option value="">كل الأقسام</option>${departments.filter(d=>!allowed||d===allowed).map(d=>`<option value="${e(d)}" ${archiveDepartment===d?'selected':''}>${e(d)}</option>`).join('')}</select></label>
      <label>التقرير<select id="archiveTask"><option value="">كل التقارير</option>${taskOptions.map(t=>`<option value="${e(t.id)}" ${archiveTaskId===t.id?'selected':''}>${e(t.title)}</option>`).join('')}</select></label>
      <label>نوع السجل<select id="archiveKind"><option value="">جميع النسخ والتعليقات</option>${Object.entries(ARCHIVE_KIND_LABELS).map(([k,v])=>`<option value="${k}" ${archiveKind===k?'selected':''}>${e(v)}</option>`).join('')}</select></label>
      <label>من تاريخ<input type="date" id="archiveFrom" value="${e(archiveFrom)}"></label>
      <label>إلى تاريخ<input type="date" id="archiveTo" value="${e(archiveTo)}"></label>
    </div><div class="archive-summary">عدد السجلات: <strong>${entries.length}</strong><button type="button" class="outline" data-action="clearArchiveFilters">مسح الفلاتر</button></div></div>
    <div class="panel">${historyList(entries)}</div>
    <p class="note">الأرشيف السابق لإضافة هذه الميزة قد يتضمن فقط أحدث رابط محفوظ لكل تقرير. الأرشيف الجديد يحتفظ بكل نسخة جديدة من الآن فصاعداً. الحفظ محلي حتى تفعّل مزامنة Google Sheets.</p>`;
}
function openReportArchive(id){
  archiveTaskId=id;archiveDepartment='';archiveFrom='';archiveTo='';archiveKind='';archiveYear='';
  if($('taskDialog').open)$('taskDialog').close();
  navigate('archive');
}


/* ================================================================
   إجراءات الموظفين — سجل محلي مستقل عن ملفات Word والأعمال الـ476.
   لا يُزامَن تلقائياً بسبب حساسية السجلات التأديبية.
   ================================================================ */
const PERSONNEL_TYPES={incentive:'تحفيز',disciplinary:'إجراء تأديبي'};
const DISCIPLINE_LABELS={notice:'تنبيه',attention:'لفت نظر',warning:'إنذار'};
const PERSONNEL_MAX_FILE=8*1024*1024;
function personnelRecords(){
  return Object.values(personnelActions).filter(x=>x&&typeof x==='object'&&x.schoolYear===selectedYear);
}
function personnelFileDb(){
  return new Promise((resolve,reject)=>{
    if(!window.indexedDB){reject(Error('التخزين المحلي للمرفقات غير مدعوم في هذا المتصفح'));return;}
    const req=indexedDB.open('jinan-personnel-attachments-v8',1);
    req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('documents'))req.result.createObjectStore('documents');};
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error||Error('تعذّر فتح مخزن المرفقات'));
  });
}
async function setPersonnelFile(id,file){
  const db=await personnelFileDb();
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('documents','readwrite');
      tx.objectStore('documents').put({blob:file,name:file.name,type:file.type},id);
      tx.oncomplete=()=>resolve();
      tx.onerror=()=>reject(tx.error||Error('تعذّر حفظ الملف المحلي'));
      tx.onabort=()=>reject(tx.error||Error('تعذّر حفظ الملف المحلي'));
    });
  }finally{db.close();}
}
async function getPersonnelFile(id){
  const db=await personnelFileDb();
  try{
    return await new Promise((resolve,reject)=>{
      const req=db.transaction('documents','readonly').objectStore('documents').get(id);
      req.onsuccess=()=>resolve(req.result||null);
      req.onerror=()=>reject(req.error||Error('تعذّر قراءة المرفق'));
    });
  }finally{db.close();}
}
async function removePersonnelFile(id){
  const db=await personnelFileDb();
  try{
    await new Promise((resolve,reject)=>{
      const tx=db.transaction('documents','readwrite');
      tx.objectStore('documents').delete(id);
      tx.oncomplete=resolve;
      tx.onerror=()=>reject(tx.error||Error('تعذّر حذف المرفق'));
    });
  }finally{db.close();}
}
function personnelOptions(value='',includeBlank=false){
  const opts=departments.map(x=>`<option value="${e(x)}" ${x===value?'selected':''}>${e(x)}</option>`).join('');
  return (includeBlank?'<option value="">غير محدد</option>':'')+opts;
}
function personnelPage(){
  if(workspaceMode!=='manager')return `<div class="note">صفحة إجراءات الموظفين غير ظاهرة في وضع مسؤول القسم. هذه واجهة فقط، وليست حماية فعلية لبيانات الأفراد.</div>`;
  const records=personnelRecords();
  const visible=records.filter(x=>{
    if((x.type||'incentive')!==personnelTab||Boolean(x.deleted)!==personnelShowDeleted)return false;
    if(personnelDeptFilter&&x.preparedDepartment!==personnelDeptFilter)return false;
    if(personnelDisciplineFilter&&x.disciplinaryLevel!==personnelDisciplineFilter)return false;
    if(personnelFrom&&x.actionDate<personnelFrom)return false;
    if(personnelTo&&x.actionDate>personnelTo)return false;
    const q=personnelSearch.trim().toLocaleLowerCase('ar');
    return !q||[x.employeeName,x.position,x.employeeDepartment,x.preparedDepartment,x.preparedBy,x.details].join(' ').toLocaleLowerCase('ar').includes(q);
  }).sort((a,b)=>(b.actionDate||'').localeCompare(a.actionDate||'')||(b.createdAt||'').localeCompare(a.createdAt||''));
  const allCurrent=records.filter(x=>!x.deleted);
  const incentives=allCurrent.filter(x=>x.type==='incentive').length;
  const disciplinary=allCurrent.filter(x=>x.type==='disciplinary').length;
  return `<section class="hero"><h2>سجل إجراءات الموظفين</h2><p>التحفيز والإجراءات التأديبية — مع القسم المعدّ والمستند المرتبط بكل إجراء.</p></section>
    ${yearIntro()}
    <div class="personnel-counters">
      <div class="personnel-counter incentive"><span>إجراءات التحفيز</span><strong>${incentives}</strong></div>
      <div class="personnel-counter discipline"><span>إجراءات تأديبية</span><strong>${disciplinary}</strong></div>
      <div class="personnel-counter neutral"><span>سجلات السنة الدراسية</span><strong>${allCurrent.length}</strong></div>
    </div>
    <div class="personnel-headline">
      <div class="personnel-tabs" role="group" aria-label="أقسام إجراءات الموظفين">
        <button type="button" data-personnel-tab="incentive" class="personnel-tab ${personnelTab==='incentive'?'active':''}">🌟 التحفيز</button>
        <button type="button" data-personnel-tab="disciplinary" class="personnel-tab ${personnelTab==='disciplinary'?'active':''}">📋 إجراء تأديبي</button>
      </div>
      <button class="primary" type="button" data-action="addPersonnel">+ إضافة ${PERSONNEL_TYPES[personnelTab]}</button>
    </div>
    <div class="panel">
      <div class="personnel-filters">
        <label>البحث بالاسم أو الوظيفة<input id="personnelSearch" placeholder="بحث باسم الموظف أو الوظيفة" value="${e(personnelSearch)}"></label>
        <label>القسم المعدّ للإجراء<select id="personnelDeptFilter"><option value="">جميع الأقسام</option>${personnelOptions(personnelDeptFilter)}</select></label>
        <label>من تاريخ<input id="personnelFrom" type="date" value="${e(personnelFrom)}"></label>
        <label>إلى تاريخ<input id="personnelTo" type="date" value="${e(personnelTo)}"></label>
        ${personnelTab==='disciplinary'?`<label>درجة الإجراء<select id="personnelDisciplineFilter"><option value="">جميع الدرجات</option>${Object.entries(DISCIPLINE_LABELS).map(([key,label])=>`<option value="${key}" ${personnelDisciplineFilter===key?'selected':''}>${label}</option>`).join('')}</select></label>`:''}
      </div>
      <div class="personnel-toolbar">
        <label class="personnel-checkbox"><input type="checkbox" id="personnelShowDeleted" ${personnelShowDeleted?'checked':''}> عرض الإجراءات المحذوفة</label>
        <span class="muted">${visible.length} سجل ظاهر في ${e(selectedYear)}</span>
        <button class="outline" type="button" data-action="clearPersonnelFilters">مسح الفلاتر</button>
      </div>
      <div id="personnelResults">${personnelTable(visible)}</div>
    </div>
    <div class="note"><strong>خصوصية الموظفين:</strong> هذه النسخة للتصميم والتجربة فقط. الأسماء والقرارات تحفظ على المتصفح المحلي وغير مشفّرة؛ لا تُخزّن بيانات فعلية قبل تفعيل المصادقة وصلاحيات الوصول. الروابط الخارجية تُفتح بحسب صلاحيات الملف في Drive. المرفق المحلي لا يزامن بين الأجهزة.</div>`;
}
function personnelTable(records){
  if(!records.length)return '<div class="personnel-empty">لا توجد إجراءات مطابقة في هذا القسم والسنة الدراسية. يمكنك إضافة إجراء جديد.</div>';
  return `<div class="table-wrap"><table class="personnel-table"><thead><tr><th>الموظف والوظيفة</th><th>الإجراء</th><th>تاريخ الإجراء</th><th>القسم المعدّ للإجراء</th><th>الملف المرفق</th><th>إدارة السجل</th></tr></thead><tbody>
    ${records.map(x=>`<tr class="${x.deleted?'personnel-deleted':''}">
      <td><strong>${e(x.employeeName)}</strong><small>${e(x.position)}</small><small>قسم الموظف: ${e(x.employeeDepartment||'غير محدد')}</small></td>
      <td><span class="personnel-kind ${x.type==='disciplinary'?'discipline':'incentive'}">${e(x.type==='disciplinary'?(DISCIPLINE_LABELS[x.disciplinaryLevel]||'إجراء تأديبي'):'تحفيز')}</span><small>${e(x.details||'')}</small></td>
      <td>${e(dateView(x.actionDate))}<small>العام ${e(x.schoolYear)}</small></td>
      <td><strong>${e(x.preparedDepartment)}</strong>${x.preparedBy?`<small>أعدّه: ${e(x.preparedBy)}</small>`:''}</td>
      <td><div class="personnel-files">${linkButton(x.documentUrl,'فتح ملف الإجراء')}${x.localFileName?`<button type="button" class="row-action" data-personnel-file="${e(x.id)}">📎 ${e(x.localFileName)}</button>`:''}${!x.documentUrl&&!x.localFileName?'<span class="muted">لم يُرفق ملف</span>':''}</div></td>
      <td><div class="personnel-row-actions">${x.deleted?`<button type="button" class="row-action" data-personnel-restore="${e(x.id)}">استعادة</button>`:`<button type="button" class="row-action" data-personnel-edit="${e(x.id)}">تعديل</button><button type="button" class="danger-outline" data-personnel-delete="${e(x.id)}">حذف</button>`}</div></td>
    </tr>`).join('')}
    </tbody></table></div>`;
}
function personnelUpdateResults(){
  // الحفاظ على تركيز حقل البحث أثناء كتابة الاسم
  const old=$('personnelSearch');
  const focused=document.activeElement===old;
  const cursor=focused?old.selectionStart:0;
  const scroll=document.documentElement.scrollTop;
  render();
  const refreshed=$('personnelSearch');
  if(focused&&refreshed){refreshed.focus();refreshed.setSelectionRange(cursor,cursor);window.scrollTo(0,scroll);}
}
function togglePersonnelType(){
  $('disciplinaryLevelBox').hidden=$('personnelType').value!=='disciplinary';
}
function openPersonnelDialog(id=null){
  if(workspaceMode!=='manager'){notify('هذا السجل مخصص لواجهة المدير',true);return;}
  const old=id?personnelActions[id]:null;
  if(id&&(!old||old.deleted)){notify('لم يُعثر على سجل الإجراء',true);return;}
  editingPersonnelId=id;
  const t=old?.type||personnelTab;
  $('personnelDialogTitle').textContent=old?'تعديل إجراء موظف':'إضافة إجراء للموظف';
  $('personnelYearInfo').textContent=`العام الدراسي: ${old?.schoolYear||selectedYear}`;
  $('personnelType').value=t;
  $('disciplinaryLevel').value=old?.disciplinaryLevel||'notice';
  $('personnelEmployee').value=old?.employeeName||'';
  $('personnelPosition').value=old?.position||'';
  $('personnelDate').value=old?.actionDate||today();
  $('personnelEmployeeDepartment').innerHTML=personnelOptions(old?.employeeDepartment||'',true);
  $('personnelPreparedDepartment').innerHTML=personnelOptions(old?.preparedDepartment||'');
  $('personnelPreparedDepartment').value=old?.preparedDepartment||departments.find(x=>x.includes('الموارد البشرية'))||departments[0]||'';
  $('personnelPreparedBy').value=old?.preparedBy||'';
  $('personnelDetails').value=old?.details||'';
  $('personnelDocumentUrl').value=old?.documentUrl||'';
  $('personnelLocalFile').value='';
  $('personnelAttachmentPreview').innerHTML=old?.localFileName?`المرفق المحفوظ على هذا الجهاز: <strong>${e(old.localFileName)}</strong>`:'لا يوجد مرفق محلي محفوظ';
  $('personnelRemoveFileBox').hidden=!old?.localFileName;
  $('personnelRemoveFile').checked=false;
  $('personnelDeleteFromDialog').hidden=!old;
  togglePersonnelType();
  $('personnelDialog').showModal();
}
async function savePersonnelAction(){
  if(workspaceMode!=='manager')return;
  const id=editingPersonnelId||`EMP-ACTION-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const old=personnelActions[id]||{};
  const type=$('personnelType').value;
  const file=$('personnelLocalFile').files[0];
  const documentUrl=$('personnelDocumentUrl').value.trim();
  if(!['incentive','disciplinary'].includes(type)){notify('اختر نوع الإجراء',true);return;}
  if(!$('personnelEmployee').value.trim()||!$('personnelPosition').value.trim()||!$('personnelDate').value||!$('personnelPreparedDepartment').value){notify('اسم الموظف والوظيفة والتاريخ والقسم المعدّ مطلوبة',true);return;}
  if(documentUrl&&!safeUrl(documentUrl)){notify('ضع رابطاً صحيحاً يبدأ بـ https://',true);return;}
  if(file&&file.size>PERSONNEL_MAX_FILE){notify('حجم الملف يتجاوز 8 ميغابايت',true);return;}
  if(file&&!/\.(pdf|doc|docx|png|jpe?g|webp)$/i.test(file.name)){notify('نوع الملف غير مدعوم. استخدم PDF أو Word أو صورة',true);return;}
  let localFileName=old.localFileName||'';
  try{
    if(file){await setPersonnelFile(id,file);localFileName=file.name;}
    else if($('personnelRemoveFile').checked){await removePersonnelFile(id);localFileName='';}
  }catch(err){notify('تعذّر حفظ المرفق: '+err.message,true);return;}
  const now=stamp();
  const record={
    ...old,id,type,
    disciplinaryLevel:type==='disciplinary'?$('disciplinaryLevel').value:'',
    employeeName:$('personnelEmployee').value.trim(),
    position:$('personnelPosition').value.trim(),
    actionDate:$('personnelDate').value,
    employeeDepartment:$('personnelEmployeeDepartment').value,
    preparedDepartment:$('personnelPreparedDepartment').value,
    preparedBy:$('personnelPreparedBy').value.trim(),
    details:$('personnelDetails').value.trim(),
    documentUrl,localFileName,
    schoolYear:old.schoolYear||selectedYear,
    createdAt:old.createdAt||now,
    updatedAt:now,
    deleted:false
  };
  const next={...personnelActions,[id]:record};
  if(!saveLocal(PERSONNEL_STORE,next)){notify('تعذّر حفظ الإجراء على هذا الجهاز',true);return;}
  personnelActions=next;
  personnelTab=type;
  $('personnelDialog').close();
  render();
  notify('تم حفظ الإجراء في سجل '+record.schoolYear+' محلياً');
}
function deletePersonnelAction(id){
  const old=personnelActions[id];
  if(workspaceMode!=='manager'||!old||old.deleted)return;
  if(!confirm(`نقل الإجراء الخاص بالموظف «${old.employeeName}» إلى المحذوفات؟ يمكن استعادته لاحقاً.`))return;
  const next={...personnelActions,[id]:{...old,deleted:true,deletedAt:stamp(),updatedAt:stamp()}};
  if(!saveLocal(PERSONNEL_STORE,next)){notify('تعذّر حفظ الحذف',true);return;}
  personnelActions=next;
  if($('personnelDialog').open)$('personnelDialog').close();
  render();notify('أُخفي الإجراء من السجل ويمكن استعادته');
}
function restorePersonnelAction(id){
  const old=personnelActions[id];
  if(workspaceMode!=='manager'||!old||!old.deleted)return;
  const next={...personnelActions,[id]:{...old,deleted:false,deletedAt:'',updatedAt:stamp()}};
  if(!saveLocal(PERSONNEL_STORE,next)){notify('تعذّرت الاستعادة',true);return;}
  personnelActions=next;
  render();notify('تمت استعادة الإجراء');
}
async function downloadPersonnelFile(id){
  try{
    const record=personnelActions[id];
    if(!record||!record.localFileName)throw Error('لا يوجد مرفق محفوظ');
    const saved=await getPersonnelFile(id);
    if(!saved?.blob)throw Error('الملف غير موجود على هذا الجهاز، ربما أُنشئ على جهاز آخر أو حُذفت بيانات المتصفح');
    const fileUrl=URL.createObjectURL(saved.blob);
    const link=document.createElement('a');
    link.href=fileUrl;link.download=saved.name||record.localFileName;
    document.body.appendChild(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(fileUrl),2000);
  }catch(err){notify(err.message,true);}
}

function render(){
  setWorkspaceDisplay();
  $('content').dataset.theme=view==='department'?deptTheme(department):'neutral';
  $('pageTitle').textContent=view==='department'?department:TITLES[view];
  document.querySelectorAll('#menu button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  if(view==='dashboard') {
    const central=tasks.filter(t=>t.kind==='calendar').slice(0,15);
    $('content').innerHTML=`<section class="hero"><h2>لوحة متابعة المدير العام</h2><p>الأعمال الأصلية من Word، مع روابط التقارير ووقت التسليم وملاحظات المدير وتذكيرات Google.</p></section>
      <div class="legend">بمجرد حفظ رابط التقرير داخل العمل يُسجّل وقت وصوله على الجهاز. لن يظهر لمستخدم آخر إلا بعد مزامنة البيانات باستخدام Google Sheets أو مشاركة النسخة الاحتياطية.</div>
      ${yearIntro()}${!activatedYears[selectedYear]?yearBlank():''}${kpis(filteredByWorkspace(tasks))}<div class="button-row"><h2>الأقسام الإدارية</h2><button class="primary" data-action="newTask">+ عمل جديد</button></div>${cards()}
      <div class="section-title"><h2>عينة من الروزنامة المركزية</h2></div><div class="panel">${table(central)}</div>`;
  } else if(view==='organization') $('content').innerHTML=organization();
  else if(view==='building') $('content').innerHTML=buildingMap();
  else if(view==='departments') $('content').innerHTML=`<section class="hero"><h2>الأقسام الإدارية</h2><p>كل قسم بلونه، مع إمكانية إضافة أعمال وتوثيق تقارير.</p></section>${yearIntro()}${!activatedYears[selectedYear]?yearBlank():''}<div class="button-row"><h2>أقسام المؤسسة</h2><button class="primary" data-action="newTask">+ عمل جديد</button></div>${cards()}`;
  else if(view==='jobs') $('content').innerHTML=jobsPage();
  else if(view==='personnel') $('content').innerHTML=personnelPage();
  else if(view==='allTasks'){$('content').innerHTML=`<section class="hero"><h2>جميع أعمال الإدارة</h2><p>تصفية الأعمال حسب دوريتها وحالتها، مع اختيار السنة الدراسية.</p></section>${yearIntro()}${!activatedYears[selectedYear]?yearBlank():''}${kpis(mainList())}<div class="button-row"><span></span><button type="button" class="outline" data-view="trash">الأعمال المحذوفة (${deletedTasks().length})</button></div>${workspaceMode==='manager'?`<p class="manager-help">اختر «تعديل» أو «حذف» تحت اسم أي عمل. اضغط «النوع ⌄» في رأس الجدول لاختيار أكثر من دورية.</p>`:''}${taskArea(mainList(),true)}`;}
  else if(view==='department') {const list=mainList();$('content').innerHTML=`<section class="hero"><h2>${e(department)}</h2><p>الاستحقاقات والتقارير وقرارات المدير ومواعيدها.</p></section>${yearIntro()}${!activatedYears[selectedYear]?yearBlank():''}${kpis(list)}<div class="button-row"><h2>سجل أعمال القسم</h2><div class="quick-actions"><button class="outline" type="button" data-dept-archive="${e(department)}">أرشيف تقارير القسم</button><button class="outline" type="button" data-view="trash">الأعمال المحذوفة (${deletedTasks().filter(t=>t.department===department).length})</button><button class="primary" data-action="newTask">+ إضافة عمل لهذا القسم</button></div></div>${workspaceMode==='manager'?`<p class="manager-help">✎ <strong>تعديل</strong> أو ✕ <strong>حذف</strong> موجودان تحت اسم كل عمل مباشرةً. الحذف قابل للاستعادة من «الأعمال المحذوفة»، ولا يمسّ تقاريره المؤرشفة.</p>`:''}${taskArea(list,true)}`;}
  else if(view==='calendar') {$('content').innerHTML=`${yearIntro()}<div class="panel"><div class="actions"><button class="outline" data-action="ics">تصدير المواعيد المؤرّخة ICS</button></div><div class="months"><button data-month="" class="${!month?'active':''}">كل الأشهر</button>${MONTHS.map(m=>`<button data-month="${e(m)}" class="${month===m?'active':''}">${e(m)}</button>`).join('')}</div></div>${taskArea(mainList())}`;}
  else if(view==='routine'||view==='government') $('content').innerHTML=`<section class="hero"><h2>${TITLES[view]}</h2></section>${yearIntro()}${kpis(mainList())}${taskArea(mainList())}`;
  else if(view==='archive')$('content').innerHTML=archivePage();
  else if(view==='trash')$('content').innerHTML=trashPage();
  else if(view==='settings')renderSettings();
}
function navigate(target){if(target==='personnel'&&workspaceMode!=='manager'){notify('هذه الصفحة لعرض المدير فقط في النسخة التجريبية',true);return;}view=target;search='';tab='all';statusFilter='';periodicityFilters.clear();periodFilterVisible=false;render();}

function openTask(id){
  selectedTask=byId(id);if(!selectedTask)return;
  const t=task(selectedTask),dlg=$('taskDialog');
  dlg.dataset.theme=deptTheme(t.department);
  dlg.dataset.mode=workspaceMode;
  $('taskTitle').textContent=t.title;
  $('taskYearContext').textContent=`العام الدراسي: ${selectedYear} — ${t.department}`;
  $('taskPeriodicity').value=periodicity(selectedTask);
  const details=[['السنة الدراسية',selectedYear],['القسم',t.department],['نوع العمل',t.section||KIND_LABEL[t.kind]],['الموعد بحسب Word',t.deadlineText],['تفاصيل المطلوب',t.description],['مصادر المعلومات والأدلة',t.evidence],['المسؤولون وفق Word',t.sourceAssignee],['دور المدير',t.managerAction],['المتابعة اللاحقة',t.followUp],['المرجع',t.reference]];
  $('taskInfo').innerHTML=details.filter(([,v])=>v).map(([label,val])=>`<div><b>${e(label)}:</b> ${e(val)}</div>`).join('');
  [['taskStatus','status'],['taskAssignee','assignee'],['taskProof','proofUrl'],['submittedBy','submittedBy'],['taskDecision','decision'],['taskNotes','notes'],['recipientEmail','recipientEmail'],['taskRevisedProof','revisedProofUrl']].forEach(([element,key])=>$(element).value=t[key]||'');
  $('taskDate').value=t.date||dateOfTask(t)||'';
  $('taskReceivedAt').value=t.receivedAt?stampView(t.receivedAt):'';
  $('taskDecisionAt').value=t.decisionAt?stampView(t.decisionAt):'';
  $('taskRevisedAt').value=t.revisedAt?stampView(t.revisedAt):'';
  $('reportLinkBox').innerHTML=t.proofUrl?`<div class="report-box">${linkButton(t.proofUrl,'فتح التقرير الأصلي')}</div>`:'';
  $('reportHistory').innerHTML=renderReportHistory(t);
  $('emailAudit').textContent=t.commentSentAt?`آخر تعليق أرسل إلى ${t.commentSentTo||'—'} بتاريخ ${stampView(t.commentSentAt)}`:'لم يُرسل تعليق بالبريد بعد.';
  $('editCustomTask').hidden=workspaceMode!=='manager';
  $('deleteCustomTask').hidden=workspaceMode!=='manager';
  $('deleteTaskFromDetails').hidden=workspaceMode!=='manager';
  const isManager=workspaceMode==='manager';
  $('taskPeriodicity').disabled=!isManager;
  ['taskStatus','taskAssignee','taskDate','taskDecision','taskNotes','recipientEmail'].forEach(id=>$(id).disabled=!isManager);
  ['taskProof','submittedBy','taskRevisedProof'].forEach(id=>$(id).disabled=isManager);
  $('sendComment').hidden=!isManager;
  $('saveWorkflow').textContent=isManager?'حفظ تعليق المدير وقراره':'إرسال رابط التقرير / النسخة المعدّلة';
  dlg.showModal();
}
function persist(type,id,value){
  const key=type==='task_change'?STORE:type==='custom_task'?EXTRA_STORE:JOB_STORE;
  const target=type==='task_change'?changes:type==='custom_task'?customTasks:jobs;
  const next={...target,[id]:value};
  if(!saveLocal(key,next)){notify('تعذّر الحفظ في المتصفح',true);return false;}
  if(type==='task_change')changes=next;
  else if(type==='custom_task'){customTasks=next;buildTasks();}
  else jobs=next;
  queueCloudEvent({timestamp:stamp(),type,id,payload:value,editor:config.editorName||''});
  return true;
}
function queueCloudEvent(event){
  pending=[...pending,event];
  saveLocal(PENDING_STORE,pending);
  indicator(`بانتظار مزامنة (${pending.length})`,'warn');
  if(canUseScope(SCOPE.sheets)&&config.sheetId)void syncCloud({silent:true,interactive:false});
}
// نحفظ الحقول المتغيّرة فقط، لئلا يطغى تعليق المدير على رابط الموظف عند المزامنة.
function persistTaskPatch(id,patch,kind='task_patch'){
  const changedAt=stamp();
  const key=scopedKey(id);
  const old=changes[key]||{};
  const next={...old,...patch,updatedAt:changedAt};
  if(!saveLocal(STORE,{...changes,[key]:next})){notify('تعذّر الحفظ المحلي',true);return false;}
  changes={...changes,[key]:next};
  buildTasks();
  queueCloudEvent({timestamp:changedAt,type:kind,id:key,payload:{...patch,updatedAt:changedAt},editor:config.editorName||''});
  return true;
}
function saveTask(){
  if(!selectedTask)return false;
  const t=task(selectedTask),id=t.id;
  let patch={};
  if(workspaceMode==='manager'){
    const comment=$('taskDecision').value.trim();
    const recipient=$('recipientEmail').value.trim();
    if(recipient&&!validEmail(recipient)){notify('البريد غير صالح',true);return false;}
    patch={status:$('taskStatus').value,assignee:$('taskAssignee').value.trim(),date:$('taskDate').value,periodicity:$('taskPeriodicity').value,decision:comment,notes:$('taskNotes').value.trim(),recipientEmail:recipient};
    if(comment!==String(t.decision||''))patch.decisionAt=comment?stamp():'';
  }else{
    const link=$('taskProof').value.trim();
    const revised=$('taskRevisedProof').value.trim();
    if((link&&!safeUrl(link))||(revised&&!safeUrl(revised))){notify('رابط التقرير يجب أن يبدأ بـ https://',true);return false;}
    if(revised&&!link){notify('أرسل التقرير الأصلي أولاً',true);return false;}
    patch={proofUrl:link,submittedBy:$('submittedBy').value.trim(),revisedProofUrl:revised};
    if(link!==String(t.proofUrl||''))patch.receivedAt=link?stamp():'';
    if(revised!==String(t.revisedProofUrl||''))patch.revisedAt=revised?stamp():'';
    if((link&&!t.proofUrl)||(revised&&revised!==t.revisedProofUrl))patch.status='تم الاستلام';
  }
  if(!persistTaskPatch(id,patch,workspaceMode==='manager'?'manager_note':'submission'))return false;
  if(workspaceMode==='manager') {
    if(patch.decision && patch.decision !== String(t.decision||'')) archiveEntry(id,'comment',patch.decision,selectedTask);
  } else {
    if(patch.proofUrl && patch.proofUrl!==String(t.proofUrl||'')) archiveEntry(id,'initial',patch.proofUrl,selectedTask);
    if(patch.revisedProofUrl && patch.revisedProofUrl!==String(t.revisedProofUrl||'')) archiveEntry(id,'revised',patch.revisedProofUrl,selectedTask);
  }
  render();
  return true;
}

function openNewTask(id=null,preset=''){
  if(workspaceMode!=='manager'){notify('التعديل متاح من عرض المدير فقط',true);return;}
  editingTaskId=id;
  const source=id ? (byId(id)||deletedTasks().find(t=>t.id===id)) : null;
  if(id&&!source){notify('لم أجد العمل المطلوب',true);return;}
  const old=source?task(source):null;
  $('customTaskHeading').textContent=old?'تعديل العمل — '+selectedYear:'إضافة عمل جديد — '+selectedYear;
  $('newDepartment').innerHTML=departments.map(d=>`<option value="${e(d)}">${e(d)}</option>`).join('');
  $('newTitle').value=old?.title||'';
  $('newDepartment').value=old?.department||preset||department||departments[0];
  $('newKind').value=old?.kind||'plan';
  $('newPeriodicity').value=old?.periodicity||'';
  $('newDeadline').value=old?.deadlineText||'';
  $('newDate').value=old?.date||'';
  $('newEvidence').value=old?.evidence||'';
  $('newAssignee').value=old?.sourceAssignee||'';
  $('newManagerAction').value=old?.managerAction||'';
  $('newFollowUp').value=old?.followUp||'';
  $('newSection').value=old?.section||'';
  $('newDescription').value=old?.description||'';
  $('deleteCustomTask').hidden=!old||Boolean(old.deleted);
  $('deleteCustomTask').textContent='حذف العمل من '+selectedYear;
  $('customTaskDialog').showModal();
}
function saveCustomTask(){
  if(workspaceMode!=='manager')return false;
  const title=$('newTitle').value.trim();if(!title){notify('عنوان العمل مطلوب',true);return false;}
  const id=editingTaskId||`CUSTOM-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const kind=$('newKind').value;
  const fields={title,kind,department:$('newDepartment').value,
    periodicity:$('newPeriodicity').value,
    section:$('newSection').value.trim()||'أعمال أضيفت إلى المنظومة',
    deadlineText:$('newDeadline').value.trim(),date:$('newDate').value,
    evidence:$('newEvidence').value.trim(),sourceAssignee:$('newAssignee').value.trim(),
    managerAction:$('newManagerAction').value.trim(),followUp:$('newFollowUp').value.trim(),
    description:$('newDescription').value.trim(),frequency:KIND_LABEL[kind]};
  if(editingTaskId && !customTasks[editingTaskId]){
    // العمل الأصلي محفوظ في JSON: نضيف تعديل هذا العام فقط، ولا نمس المصدر.
    if(!persistTaskPatch(id,fields,'task_patch'))return false;
    const original=byId(id)||baseTasks.find(t=>t.id===id);
    if(original)archiveEntry(id,'task_edited','تم تعديل بيانات العمل لهذا العام الدراسي',original);
  } else {
    const old=customTasks[id]||{};
    const record={...old,...fields,id,
      schoolYear:old.schoolYear||selectedYear,
      status:old.status||'لم يُستلم',
      reference:old.reference||'إضافة إلكترونية — خارج ملف Word الأصلي',
      createdAt:old.createdAt||stamp(),updatedAt:stamp(),deleted:false};
    if(!persist('custom_task',id,record))return false;
    if(editingTaskId)archiveEntry(id,'task_edited','تم تعديل بيانات العمل الإضافي',record);
  }
  buildTasks();
  return true;
}
function deleteTaskById(id){
  if(workspaceMode!=='manager'){notify('الحذف متاح من عرض المدير فقط',true);return;}
  const original=byId(id);
  if(!original){notify('العمل غير موجود أو محذوف سابقاً',true);return;}
  if(!confirm(`حذف العمل «${task(original).title}» من عام ${selectedYear}؟\n\nسيختفي من قوائم الأعمال، لكن أرشيف التقارير سيبقى محفوظاً ويمكن استعادته من سلة الأعمال.`))return;
  if(!persistTaskPatch(id,{deleted:true,deletedAt:stamp()},'task_patch'))return;
  archiveEntry(id,'task_deleted','نُقل العمل إلى سلة الأعمال',original);
  $('taskDialog').open&&$('taskDialog').close();
  $('customTaskDialog').open&&$('customTaskDialog').close();
  render();notify('نُقل العمل إلى سلة الأعمال. يمكن استعادته لاحقاً.');
}
function restoreTaskById(id){
  if(workspaceMode!=='manager'){notify('الاستعادة متاحة من عرض المدير فقط',true);return;}
  const original=deletedTasks().find(t=>t.id===id);
  if(!original)return;
  if(!confirm(`استعادة العمل «${original.title}» إلى عام ${selectedYear}؟`))return;
  // دعم مهام سبق حذفها بالطريقة القديمة (customTasks.deleted).
  if(customTasks[id]?.deleted){
    if(!persist('custom_task',id,{...customTasks[id],deleted:false,updatedAt:stamp()}))return;
  }
  if(!persistTaskPatch(id,{deleted:false,deletedAt:''},'task_patch'))return;
  archiveEntry(id,'task_restored','أُعيد العمل إلى قائمة الأعمال',original);
  render();notify('تمت استعادة العمل بنجاح');
}
function deleteCustomTask(){
  if(editingTaskId)deleteTaskById(editingTaskId);
}

function openJob(id=null,preset='',proposedTitle=''){
  editingJobId=id;
  const old=id?jobs[id]:null;
  $('jobHeading').textContent=old?'تعديل الوصف الوظيفي':'إضافة وصف وظيفي';
  $('jobDepartment').innerHTML=departments.map(d=>`<option value="${e(d)}">${e(d)}</option>`).join('');
  const fields={jobTitle:'title',jobReportsTo:'reportsTo',jobPurpose:'purpose',jobResponsibilities:'responsibilities',jobAuthority:'authority',jobQualifications:'qualifications',jobKpis:'kpis',jobDocUrl:'docUrl'};
  Object.entries(fields).forEach(([el,key])=>$(el).value=old?.[key]||'');
  $('jobDepartment').value=old?.department||preset||departments[0];
  if(!old&&proposedTitle)$('jobTitle').value=proposedTitle;
  $('deleteJob').hidden=!old;
  $('jobDialog').showModal();
}
function saveJob(){
  const title=$('jobTitle').value.trim(),docUrl=$('jobDocUrl').value.trim();
  if(!title){notify('المسمى الوظيفي مطلوب',true);return false;}
  if(docUrl&&!safeUrl(docUrl)){notify('رابط الوصف الوظيفي يجب أن يبدأ بـ https://',true);return false;}
  const old=editingJobId?jobs[editingJobId]:null;
  const id=editingJobId||`ROLE-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
  const record={...old,id,title,department:$('jobDepartment').value,reportsTo:$('jobReportsTo').value.trim(),purpose:$('jobPurpose').value.trim(),responsibilities:$('jobResponsibilities').value.trim(),authority:$('jobAuthority').value.trim(),qualifications:$('jobQualifications').value.trim(),kpis:$('jobKpis').value.trim(),docUrl,updatedAt:stamp(),createdAt:old?.createdAt||stamp(),deleted:false};
  return persist('job',id,record);
}
function deleteJob(){
  if(!editingJobId||!jobs[editingJobId])return;
  if(!confirm('هل تريد حذف بطاقة الوصف الوظيفي؟'))return;
  const id=editingJobId;
  if(persist('job',id,{...jobs[id],deleted:true,updatedAt:stamp()})){$('jobDialog').close();render();notify('حُذفت البطاقة');}
}

function download(name,text,mime){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:mime}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function backup(){download('jinan-director-backup-v5.json',JSON.stringify({changes,customTasks,jobs,pending,config,selectedYear,activatedYears,reportArchive,personnelActions,exportedAt:stamp()},null,2),'application/json');}
async function restore(file){
  if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    if(!data.changes||typeof data.changes!=='object')throw Error('نسخة احتياطية غير صحيحة');
    if(!confirm('استيراد النسخة الاحتياطية سيستبدل المعلومات المحلية الحالية. متابعة؟'))return;
    changes=data.changes;customTasks=data.customTasks||{};jobs=data.jobs||{};pending=data.pending||[];
    activatedYears={...{[BASE_YEAR]:true},...(data.activatedYears||{})};
    reportArchive=data.reportArchive||{};
    personnelActions=data.personnelActions||{};
    if(SCHOOL_YEARS.includes(data.selectedYear))selectedYear=data.selectedYear;
    if(![saveLocal(STORE,changes),saveLocal(EXTRA_STORE,customTasks),saveLocal(JOB_STORE,jobs),saveLocal(PENDING_STORE,pending),saveLocal(ACTIVE_YEARS_STORE,activatedYears),saveLocal(ARCHIVE_STORE,reportArchive),saveLocal(PERSONNEL_STORE,personnelActions),saveLocal(YEAR_STORE,selectedYear)].every(Boolean))throw Error('تعذّر حفظ جزء من النسخة المستوردة');
    buildTasks();render();notify('استُعيدت النسخة الاحتياطية محلياً');
  }catch(err){notify(err.message,true);}
}
function exportIcs(){
  const esc=s=>String(s||'').replaceAll('\\','\\\\').replaceAll(',','\\,').replaceAll(';','\\;').replaceAll('\n','\\n');
  const out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Al Jinan High School//Management//AR','CALSCALE:GREGORIAN'];
  for(const original of tasks){const t=task(original);if(!t.date)continue;const a=t.date.replaceAll('-',''),b=new Date(Date.parse(t.date+'T00:00:00Z')+86400000).toISOString().slice(0,10).replaceAll('-','');out.push('BEGIN:VEVENT',`UID:${t.id}@jinan-management`,`DTSTAMP:${stamp().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z')}`,`DTSTART;VALUE=DATE:${a}`,`DTEND;VALUE=DATE:${b}`,`SUMMARY:${esc(t.title)}`,`DESCRIPTION:${esc(t.department)}`,'END:VEVENT');}
  out.push('END:VCALENDAR');download('jinan-calendar.ics',out.join('\r\n'),'text/calendar;charset=utf-8');
}

/* ============= Google OAuth: الصلاحيات عند الحاجة فقط ============= */
function canUseScope(scope) {return Boolean(oauthToken && Date.now()<tokenExpires-45000 && oauthGranted.has(scope));}
async function tokenFor(scope, interactive=true) {
  if(canUseScope(scope))return oauthToken;
  if(!interactive)throw Error('اتصال Google يحتاج إعادة تفويض');
  if(!config.clientId)throw Error('أضف OAuth Client ID في الإعدادات أولاً');
  if(!window.google?.accounts?.oauth2)throw Error('مكتبة تسجيل الدخول إلى Google غير متاحة');
  return new Promise((resolve,reject)=>{
    const client=google.accounts.oauth2.initTokenClient({
      client_id:config.clientId,
      scope,
      include_granted_scopes:true,
      prompt:'select_account',
      callback:result=>{
        if(result.error){reject(Error(result.error));return;}
        oauthToken=result.access_token;
        tokenExpires=Date.now()+Number(result.expires_in||3600)*1000;
        oauthGranted=new Set(String(result.scope||scope).split(/\s+/).filter(Boolean));
        resolve(oauthToken);
      },
      error_callback:result=>reject(Error(result.message||'لم تكتمل موافقة Google'))
    });
    client.requestAccessToken();
  });
}
async function googleApi(url,method='GET',body,scope=SCOPE.calendar,interactive=true) {
  const accessToken=await tokenFor(scope,interactive);
  const response=await fetch(url,{method,headers:{Authorization:`Bearer ${accessToken}`,...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok){const err=Error(data.error?.message||`فشل Google API: HTTP ${response.status}`);err.status=response.status;throw err;}
  return data;
}
function saveConfig(){
  config={clientId:$('clientId').value.trim(),calendarId:$('calendarId').value.trim()||'primary',sheetId:$('sheetId').value.trim(),editorName:$('editorName').value.trim()};
  if(!saveLocal(CONFIG_STORE,config)){notify('تعذّر حفظ الإعدادات',true);return;}
  oauthToken='';oauthGranted=new Set();
  indicator('إعدادات محفوظة محلياً');notify('تم حفظ الإعدادات. اربط خدمات Google المطلوبة.');
}
async function connectGoogle(scope,label){try{await tokenFor(scope);notify(`تم السماح باستخدام ${label}`);if(scope===SCOPE.sheets)await syncCloud({silent:false,interactive:false});}catch(err){notify(err.message,true);}}

/* ============= إضافة العمل نفسه إلى تقويم الحساب المصرّح ============= */
function dateOfTask(t){
  if(/^\d{4}-\d{2}-\d{2}$/.test(t.date||''))return t.date;
  const raw=String(t.deadlineText||'');
  const m=raw.match(/(?:^|[^\d])(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?!\d)/);
  if(!m)return null;
  const day=Number(m[1]),mon=Number(m[2]);
  if(mon<1||mon>12||day<1||day>31)return null;
  // السنة الدراسية من تموز إلى حزيران، لا نستبدل تاريخ الأرشيف بموعد سنة أخرى.
  const startYear=Number(selectedYear.slice(0,4));
  const year=mon>=7?startYear:startYear+1;
  const iso=`${year}-${String(mon).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  return new Date(iso+'T12:00:00Z').toISOString().slice(0,10)===iso ? iso : null;
}
async function remindTask(id){
  const source=byId(id);if(!source)return;
  const t=task(source);
  const due=dateOfTask(t);
  if(!due){
    openTask(id);
    $('taskDate').focus();
    notify('موعد هذا العمل غير محدد بيوم وشهر واضحين. أدخل التاريخ أولاً.',true);
    return;
  }
  try{
    // تفويض Google يتم فقط عند الضغط، عبر الحساب الذي يختاره المستخدم.
    await tokenFor(SCOPE.calendar);
    const base='https://www.googleapis.com/calendar/v3/calendars/primary/events';
    const lookup=await googleApi(base+'?'+new URLSearchParams({privateExtendedProperty:'jinanTaskId='+scopedKey(t.id),maxResults:'3'}),'GET',undefined,SCOPE.calendar,false);
    const existing=(lookup.items||[]).find(ev=>ev.status!=='cancelled');
    const end=new Date(Date.parse(due+'T00:00:00Z')+86400000).toISOString().slice(0,10);
    const body={
      summary:t.title,
      description:`القسم: ${t.department}\nالمسؤول: ${t.assignee||t.sourceAssignee||''}\nمرجع العمل: ${t.id}`,
      start:{date:due},end:{date:end},
      reminders:{useDefault:true},
      extendedProperties:{private:{jinanTaskId:scopedKey(t.id)}}
    };
    const event=existing
      ? await googleApi(`${base}/${encodeURIComponent(existing.id)}`,'PUT',body,SCOPE.calendar,false)
      : await googleApi(base,'POST',body,SCOPE.calendar,false);
    notify(`تم ${existing?'تحديث':'إضافة'} العمل في تقويم الحساب الذي اخترته: ${dateView(due)}`);
    // حدث تقويم كل مستخدم مستقل عن الموظفين الآخرين، فلا ننشر معرّفه في سجل المتابعات المشترك.
    // إتمام الإضافة مباشرة من دون فتح نافذة تحرير الحدث أو طلب خطوة إضافية.
  }catch(error){notify('لم تتم إضافة الموعد: '+error.message,true);}
}
async function remindFromDialog(){
  if(!selectedTask)return;
  // لا نحتاج إلى حفظ/تعديل التقرير لإنشاء موعد في التقويم.
  const chosen=$('taskDate').value;
  if(chosen && chosen!==task(selectedTask).date){
    if(!persistTaskPatch(selectedTask.id,{date:chosen},'task_patch'))return;
  }
  await remindTask(selectedTask.id);
}
/* ============= Gmail API: تعليق المدير عبر البريد من الحساب المتصل ============= */
function base64UrlUtf8(text){
  const bytes=new TextEncoder().encode(String(text));
  let result='';
  for(let i=0;i<bytes.length;i+=8192){result+=String.fromCharCode(...bytes.subarray(i,i+8192));}
  return btoa(result).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
async function sendCommentEmail(){
  if(!selectedTask)return;
  const recipient=$('recipientEmail').value.trim(),decision=$('taskDecision').value.trim();
  if(!validEmail(recipient)){notify('أدخل بريد الجهة المسؤولة بطريقة صحيحة',true);return;}
  if(!decision){notify('اكتب تعليق المدير قبل الإرسال',true);return;}
  if(!confirm(`إرسال تعليق المدير إلى ${recipient} باستخدام حساب Gmail المتصل؟`))return;
  if(!saveTask())return;
  const t=task(selectedTask);
  const subject=`تعليق المدير على تقرير: ${t.title}`;
  const body=[`ثانوية الجنان — متابعة أعمال الإدارة`,``, `العمل: ${t.title}`,`القسم: ${t.department}`,`رقم المتابعة: ${t.id}`,``, `تعليق / قرار المدير:`,decision,'',t.proofUrl?`رابط التقرير: ${t.proofUrl}`:'',``, `هذه الرسالة صادرة من منظومة متابعة المدير العام.`].filter(x=>x!==null&&x!==undefined).join('\r\n');
  const toMimeBase64=text=>{const base=base64UrlUtf8(text).replace(/-/g,'+').replace(/_/g,'/');return base.padEnd(Math.ceil(base.length/4)*4,'=');};
  const encodedSubject=toMimeBase64(subject);
  const encodedBody=toMimeBase64(body).match(/.{1,76}/g).join('\r\n');
  const mime=[`To: ${recipient}`,`Subject: =?UTF-8?B?${encodedSubject}?=`,`MIME-Version: 1.0`,`Content-Type: text/plain; charset=UTF-8`,`Content-Transfer-Encoding: base64`,'',encodedBody].join('\r\n');
  try{
    const result=await googleApi('https://gmail.googleapis.com/gmail/v1/users/me/messages/send','POST',{raw:base64UrlUtf8(mime)},SCOPE.gmail);
    const next={commentSentAt:stamp(),commentSentTo:recipient,gmailMessageId:result.id||''};
    persistTaskPatch(t.id,next,'manager_note');
    notify(`تم إرسال التعليق عبر Gmail إلى ${recipient}`);
    if($('taskDialog').open){$('emailAudit').textContent=`تم إرسال التعليق إلى ${recipient} في ${stampView(next.commentSentAt)}`;}
  }catch(err){notify('لم يُرسل البريد: '+err.message,true);}
}

/* ============= Google Sheets: سجل إضافات فقط لتقليل تضارب التحديثات ============= */
function sheetBase(){if(!config.sheetId)throw Error('أدخل Spreadsheet ID في الإعدادات');return 'https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(config.sheetId);}
async function ensureLogSheet(interactive=true){
  const base=sheetBase(),meta=await googleApi(base+'?fields=sheets.properties.title','GET',undefined,SCOPE.sheets,interactive);
  if(!meta.sheets?.some(s=>s.properties?.title===SHEET_NAME)){
    await googleApi(base+':batchUpdate','POST',{requests:[{addSheet:{properties:{title:SHEET_NAME}}}]},SCOPE.sheets,interactive);
  }
}
async function appendEvent(event,interactive=true){
  const base=sheetBase(),range=encodeURIComponent(`'${SHEET_NAME}'!A:E`);
  await googleApi(`${base}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,'POST',{values:[[event.timestamp,event.type,event.id,JSON.stringify(event.payload),event.editor||'']]},SCOPE.sheets,interactive);
}
function applyRemoteEvent(record){
  const {type,id,payload}=record;
  if(!id||!payload||typeof payload!=='object')return;
  if(['task_patch','submission','manager_note'].includes(type)){
    const resolved=resolveScopedId(id);
    if(!SCHOOL_YEARS.includes(resolved.schoolYear))return;
    const old=changes[id]||{};
    const versions={...(old._fieldVersions||{})};
    const next={...old};
    const timestamp=String(record.timestamp||payload.updatedAt||'');
    for(const [key,value] of Object.entries(payload)){
      if(key==='updatedAt'||key==='_fieldVersions')continue;
      const localTime=String(versions[key]||(old._fieldVersions ? '' : old.updatedAt||''));
      if(timestamp>=localTime){next[key]=value;versions[key]=timestamp;}
    }
    next._fieldVersions=versions;
    next.updatedAt=String(old.updatedAt||'')>timestamp?old.updatedAt:timestamp;
    changes[id]=next;
    return;
  }
  const old=type==='task_change'?changes[id]:type==='custom_task'?customTasks[id]:type==='job'?jobs[id]:null;
  const latest=String(payload.updatedAt||record.timestamp||'');
  if(old&&String(old.updatedAt||'')>=latest)return;
  if(type==='task_change'&&SCHOOL_YEARS.includes(resolveScopedId(id).schoolYear))changes[id]={...(old||{}),...payload};
  else if(type==='custom_task')customTasks[id]=payload;
  else if(type==='job')jobs[id]=payload;
  else if(type==='report_archive' && !reportArchive[id])reportArchive[id]=payload;
  else if(type==='year_activation' && SCHOOL_YEARS.includes(id))activatedYears[id]=true;
}
async function readCloud(interactive=true){
  const base=sheetBase(),range=encodeURIComponent(`'${SHEET_NAME}'!A2:E10000`);
  const data=await googleApi(`${base}/values/${range}`,'GET',undefined,SCOPE.sheets,interactive);
  let count=0;
  for(const row of data.values||[]){
    const [timestamp,type,id,payloadJSON,editor]=row;
    try{applyRemoteEvent({timestamp,type,id,payload:JSON.parse(payloadJSON),editor});count++;}
    catch(err){console.warn('سجل سحابي غير صالح',err);}
  }
  buildTasks();
  saveLocal(STORE,changes);saveLocal(EXTRA_STORE,customTasks);saveLocal(JOB_STORE,jobs);
  saveLocal(ARCHIVE_STORE,reportArchive);saveLocal(ACTIVE_YEARS_STORE,activatedYears);
  return count;
}
async function syncCloud({silent=false,interactive=true}={}){
  if(syncBusy)return;
  if(!config.sheetId){if(!silent)notify('أدخل Spreadsheet ID في الإعدادات',true);return;}
  syncBusy=true;
  try{
    await ensureLogSheet(interactive);
    let n=0;
    // سجل العمليات غير المرفوعة يُكتب أولاً؛ لا يُحذف إلا بعد نجاح كل طلب.
    while(pending.length){
      const entry=pending[0];
      await appendEvent(entry,interactive);
      pending=pending.slice(1);
      if(!saveLocal(PENDING_STORE,pending))notify('فشل حفظ قائمة المزامنة محلياً',true);
      n++;
    }
    const count=await readCloud(interactive);
    indicator('متزامن مع Google Sheets','ok');
    if(!silent)notify(`تم رفع ${n} تحديثات واستقبال ${count} سجلاً من Google Sheets`);
    if(!$('taskDialog').open&&!$('customTaskDialog').open&&!$('jobDialog').open)render();
  }catch(err){
    indicator(pending.length?`غير متزامن (${pending.length})`:'تعذّر التحديث','warn');
    if(!silent)notify('تعذّرت المزامنة: '+err.message,true);
    else console.warn('مزامنة Google',err);
  }finally{syncBusy=false;}
}

/* ============= جميع أحداث الواجهة ============= */
document.addEventListener('click',async ev=>{
  const btn=ev.target.closest('button');if(!btn)return;
  if(btn.dataset.personnelTab){personnelTab=btn.dataset.personnelTab;personnelDisciplineFilter='';personnelShowDeleted=false;render();return;}
  if(btn.dataset.personnelEdit){openPersonnelDialog(btn.dataset.personnelEdit);return;}
  if(btn.dataset.personnelDelete){deletePersonnelAction(btn.dataset.personnelDelete);return;}
  if(btn.dataset.personnelRestore){restorePersonnelAction(btn.dataset.personnelRestore);return;}
  if(btn.dataset.personnelFile){await downloadPersonnelFile(btn.dataset.personnelFile);return;}
  if(btn.dataset.visualZoom) {
    const img=$('visualDocumentImage');
    if(!img)return;
    const action=btn.dataset.visualZoom;
    const current=Number(img.dataset.zoom||100);
    const next=action==='reset'?100:Math.max(75,Math.min(300,current+Number(action)));
    img.dataset.zoom=String(next);
    img.style.width=next+'%';
    $('visualZoomLabel').textContent=next+'%';
    return;
  }
  if(btn.dataset.action==='togglePeriodFilter'){
    periodFilterVisible=!periodFilterVisible;
    const panel=$('periodMultiPanel');
    if(panel)panel.hidden=!periodFilterVisible;
    btn.setAttribute('aria-expanded',String(periodFilterVisible));
    return;
  }
  if(btn.dataset.action==='clearPeriodFilter'){
    periodicityFilters.clear();
    document.querySelectorAll('.period-check').forEach(input=>{input.checked=false;});
    updateRows();
    return;
  }
  if(btn.dataset.year){changeYear(btn.dataset.year);return;}
  if(btn.dataset.historyId){openReportArchive(btn.dataset.historyId);return;}
  if(btn.dataset.deletedHistory){openReportArchive(btn.dataset.deletedHistory);return;}
  if(btn.dataset.editTask){openNewTask(btn.dataset.editTask);return;}
  if(btn.dataset.deleteTask){deleteTaskById(btn.dataset.deleteTask);return;}
  if(btn.dataset.restoreTask){restoreTaskById(btn.dataset.restoreTask);return;}
  if(btn.dataset.view){navigate(btn.dataset.view);return;}
  if(btn.dataset.dept){department=btn.dataset.dept;navigate('department');return;}
  if(btn.dataset.deptArchive){archiveDepartment=btn.dataset.deptArchive;archiveTaskId='';archiveYear=selectedYear;archiveFrom='';archiveTo='';archiveKind='';navigate('archive');return;}
  if(btn.dataset.task){openTask(btn.dataset.task);return;}
  if(btn.dataset.remind){await remindTask(btn.dataset.remind);return;}
  if(btn.dataset.tab){tab=btn.dataset.tab;render();return;}
  if(btn.dataset.month!==undefined){month=btn.dataset.month;render();return;}
  if(btn.dataset.job){openJob(btn.dataset.job);return;}
  if(btn.dataset.addOrgRole){openJob(null,btn.dataset.addOrgDept||'',btn.dataset.addOrgRole);return;}
  if(btn.dataset.newJobDept){openJob(null,btn.dataset.newJobDept);return;}
  if(btn.dataset.close){$(btn.dataset.close)?.close();return;}
  switch(btn.dataset.action){
    case 'newTask':openNewTask(null,view==='department'?department:'');break;
    case 'addPersonnel':openPersonnelDialog();break;
    case 'clearPersonnelFilters':personnelSearch='';personnelDeptFilter='';personnelFrom='';personnelTo='';personnelDisciplineFilter='';personnelShowDeleted=false;render();break;
    case 'activateYear':activateYear();break;
    case 'clearArchiveFilters':archiveDepartment='';archiveTaskId='';archiveFrom='';archiveTo='';archiveKind='';archiveYear='';render();break;
    case 'addJob':openJob();break;
    case 'backup':backup();break;
    case 'restore':$('backupFile')?.click();break;
    case 'ics':exportIcs();break;
    case 'saveConfig':saveConfig();break;
    case 'connectCalendar':await connectGoogle(SCOPE.calendar,'Google Calendar');break;
    case 'connectMail':await connectGoogle(SCOPE.gmail,'Gmail');break;
    case 'connectSheets':await connectGoogle(SCOPE.sheets,'Google Sheets');break;
    case 'syncCloud':await syncCloud();break;
  }
});
document.addEventListener('input',ev=>{
  if(ev.target.id==='search'){search=ev.target.value;updateRows();}
  if(ev.target.id==='personnelSearch'){personnelSearch=ev.target.value;personnelUpdateResults();return;}
  if(ev.target.id==='jobSearch'){const cursor=ev.target.selectionStart;jobSearch=ev.target.value;render();const input=$('jobSearch');if(input){input.focus();input.setSelectionRange(cursor,cursor);}}
});
document.addEventListener('change',ev=>{
  const personnelFields={personnelDeptFilter:'personnelDeptFilter',personnelFrom:'personnelFrom',personnelTo:'personnelTo',personnelDisciplineFilter:'personnelDisciplineFilter'};
  if(personnelFields[ev.target.id]){
    const key=personnelFields[ev.target.id];
    if(key==='personnelDeptFilter')personnelDeptFilter=ev.target.value;
    if(key==='personnelFrom')personnelFrom=ev.target.value;
    if(key==='personnelTo')personnelTo=ev.target.value;
    if(key==='personnelDisciplineFilter')personnelDisciplineFilter=ev.target.value;
    render();return;
  }
  if(ev.target.id==='personnelShowDeleted'){personnelShowDeleted=ev.target.checked;render();return;}
  if(ev.target.id==='personnelType'){togglePersonnelType();return;}

  if(ev.target.id==='schoolYearSelect'){changeYear(ev.target.value);return;}
  const archiveFilters={archiveYear:'archiveYear',archiveDepartment:'archiveDepartment',archiveTask:'archiveTaskId',archiveKind:'archiveKind',archiveFrom:'archiveFrom',archiveTo:'archiveTo'};
  if(archiveFilters[ev.target.id]){
    const key=archiveFilters[ev.target.id];
    if(key==='archiveYear'){archiveYear=ev.target.value;}
    else if(key==='archiveDepartment')archiveDepartment=ev.target.value;
    else if(key==='archiveTaskId')archiveTaskId=ev.target.value;
    else if(key==='archiveKind')archiveKind=ev.target.value;
    else if(key==='archiveFrom')archiveFrom=ev.target.value;
    else if(key==='archiveTo')archiveTo=ev.target.value;
    render();return;
  }
  if(ev.target.id==='workspaceMode'){
    workspaceMode=ev.target.value==='employee'?'employee':'manager';
    if(workspaceMode==='employee'&&view==='personnel')view='dashboard';
    saveLocal(MODE_STORE,workspaceMode);
    render();
  }
  if(ev.target.id==='workspaceDepartment'){
    workspaceDepartment=ev.target.value;
    saveLocal(MODE_DEPT_STORE,workspaceDepartment);
    render();
  }

  if(ev.target.id==='statusFilter'){statusFilter=ev.target.value;updateRows();}
  if(ev.target.classList.contains('period-check')){
    if(ev.target.checked)periodicityFilters.add(ev.target.value);
    else periodicityFilters.delete(ev.target.value);
    updateRows();
    return;
  }
  if(ev.target.id==='jobDepartmentFilter'){jobDepartment=ev.target.value;render();}
  if(ev.target.id==='backupFile'){void restore(ev.target.files?.[0]);}
});
$('openAllHistory').addEventListener('click',()=>{if(selectedTask)openReportArchive(selectedTask.id);});
$('exportBtn').addEventListener('click',backup);
$('refreshCloud').addEventListener('click',()=>syncCloud());
$('closeDialog').addEventListener('click',()=>$('taskDialog').close());
$('taskForm').addEventListener('submit',ev=>{ev.preventDefault();if(saveTask()){$('taskDialog').close();notify('تم حفظ التغييرات محلياً'+(config.sheetId?' وسيُحاول إرسالها إلى Google Sheets':'؛ لعرضها للمدير من جهاز آخر، اربط Google Sheets'));}});
$('remindDirect').addEventListener('click',remindFromDialog);
$('editCustomTask').addEventListener('click',()=>{if(!selectedTask)return;const id=selectedTask.id;$('taskDialog').close();openNewTask(id);});
$('sendComment').addEventListener('click',sendCommentEmail);

$('customTaskForm').addEventListener('submit',ev=>{ev.preventDefault();if(saveCustomTask()){$('customTaskDialog').close();render();notify('تم حفظ بيانات العمل بنجاح للسنة '+selectedYear);}});
$('deleteCustomTask').addEventListener('click',deleteCustomTask);
$('deleteTaskFromDetails').addEventListener('click',()=>{if(selectedTask)deleteTaskById(selectedTask.id);});
$('jobForm').addEventListener('submit',ev=>{ev.preventDefault();if(saveJob()){$('jobDialog').close();render();notify('تم حفظ بطاقة الوصف الوظيفي');}});
$('deleteJob').addEventListener('click',deleteJob);
$('personnelForm').addEventListener('submit',ev=>{ev.preventDefault();void savePersonnelAction();});
$('personnelDeleteFromDialog').addEventListener('click',()=>{if(editingPersonnelId)deletePersonnelAction(editingPersonnelId);});

(async function initialize(){
  try{
    const embedded=$('embeddedData');
    let data;
    if(embedded?.textContent.trim())data=JSON.parse(embedded.textContent);
    else {const response=await fetch('./data/tasks.json',{cache:'no-store'});if(!response.ok)throw Error(`لم يُعثر على data/tasks.json (${response.status})`);data=await response.json();}
    if(!Array.isArray(data.tasks)||!Array.isArray(data.departments)||data.tasks.some(t=>!t.id||!t.title||!t.department))throw Error('صيغة ملف الأعمال غير صحيحة');
    baseTasks=data.tasks;departments=data.departments;
    buildTasks();
    indicator(pending.length?`غير متزامن (${pending.length})`:'حفظ محلي',pending.length?'warn':'');
    render();
  }catch(error){console.error(error);$('content').innerHTML=`<div class="note">${e(error.message)} — تأكد من رفع data/tasks.json مع الملفات الأخرى.</div>`;}
})();

// تحديث دوري صامت للبيانات المشتركة؛ لا يفتح نافذة OAuth من تلقاء نفسه.
setInterval(()=>{
  if(document.visibilityState==='visible'&&config.sheetId&&canUseScope(SCOPE.sheets))void syncCloud({silent:true,interactive:false});
},90000);
