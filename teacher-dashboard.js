(() => {
'use strict';
// Jinan teacher evaluations: safe administrative archive view.
const API='https://jinan-teacher-evaluations.s-hallak-school.workers.dev/api/teacher/admin/';
const $=id=>document.getElementById(id);
const STAGES=['الروضات','الحلقة الأولى - إنكليزي','الحلقة الأولى - فرنسي','الحلقة الثانية','الحلقة الثالثة','المرحلة الثانوية'];
const SUPERVISORS=['أ. ماجدة حداد','أ. زينة ولي الدين','أ. محمد صهيوني','أ. ضحى المصري','أ. بشرى زيلع'];
const CRITERIA_C=['الالتزام بالتخطيط والتحضير التربوي','الالتزام بالخطة التعليمية وتوزيع المنهج','جودة أساليب التعليم والاستراتيجيات المعتمدة','جودة إعداد أدوات التقييم والاختبارات','متابعة نتائج المتعلمين ومعالجة نقاط الضعف','التعاون مع المنسق وتنفيذ التوجيهات التربوية'];
const CRITERIA_S=['الالتزام بالدوام والمواعيد والتعليمات','إدارة الصف وضبط المتعلمين','التعامل التربوي مع المتعلمين','المشاركة في الأنشطة والمهام المدرسية','التعاون مع الإدارة والزملاء','الالتزام بالسلوك المهني والمسؤوليات'];
let allRows=[],filtered=[],detailRequest=0;
let staffRecords=[],staffLoaded=false,staffRequest=0;
let currentDetailId=null;
const initialDetailForms=new WeakMap();
const clean=v=>v==null||String(v).trim()===''?'—':String(v).trim();
const isArchive=r=>r?.step==='legacy_archive';
const flags=r=>Array.isArray(r?.reviewFlags)?r.reviewFlags:[];
function node(tag,parent,content,cls){const el=document.createElement(tag);if(cls)el.className=cls;if(content!==undefined&&content!==null)el.textContent=String(content);if(parent)parent.appendChild(el);return el;}
function setBanner(message,type='info'){const el=$('status');el.hidden=false;el.className='banner '+type;el.textContent=message;}
async function getAuthToken(){
  let cloud;try{cloud=window.parent.JinanCloud;}catch{}
  if(!cloud?.ready||!['director','super_admin'].includes(cloud.profile?.role)||!cloud.auth?.currentUser)throw Error('افتح لوحة التقييم من حساب المدير داخل منظومة الجنان.');
  return cloud.auth.currentUser.getIdToken();
}
async function api(path,options={}){
  const token=await getAuthToken();
  const response=await fetch(API+path,{cache:'no-store',...options,headers:{Authorization:'Bearer '+token,...(options.headers||{})}});
  let result;try{result=await response.json();}catch{throw Error('تعذّر قراءة استجابة الخادم');}
  if(!response.ok)throw Error(result.error||'تعذّر تنفيذ الطلب');
  return result;
}
// A filename-based name is only an *unverified hint*; never save it implicitly.
function nameFromFilename(file){
  return String(file||'').replace(/\.(pdf|docx)$/i,'').replace(/^نسخ\s+/,'')
    .replace(/^تقييم\s+شهري\s*[-–—]?\s*/,'').replace(/-?\s*1$/,'').trim();
}
function displayName(r){
  return r?.teacherName||((isArchive(r)&&r.sourceType==='pdf')?nameFromFilename(r.sourceFile):'')||'اسم غير محدد';
}
function isInvalidPdfField(r,key){
  if(!isArchive(r)||r.sourceType!=='pdf'||r.metadataReviewedAt)return false;
  const v=String(r[key]||'');
  return (key==='subject'&&/المعلم\s+اسم/.test(v)) ||
    (key==='stage'&&/المرحلة\s+مشرف|المنسق/.test(v)) ||
    (key==='coordinatorName'&&/المنسق\s+تقييم/.test(v));
}
function field(r,key){return isInvalidPdfField(r,key)?'':r[key];}
function reviewNeeded(r){return isArchive(r)&&flags(r).length>0;}
function valueOrDash(v){return v===null||v===undefined||v===''?'—':String(v);}
function numText(v){return typeof v==='number'&&Number.isFinite(v)?String(v):valueOrDash(v);}
const filterFields={year:'academicYear',month:'month',subject:'subject',stage:'stage',coordinator:'coordinatorName',supervisor:'stageSupervisorName'};
function filterValue(r,id){return field(r,filterFields[id])||'';}
function setOptions(id,values){
  const select=$(id),old=select.value;select.replaceChildren();select.add(new Option('الجميع',''));
  [...new Set(values.filter(v=>v!=null&&String(v).trim()))].sort((a,b)=>String(a).localeCompare(String(b),'ar')).forEach(v=>select.add(new Option(v,v)));
  if([...select.options].some(o=>o.value===old))select.value=old;
}
function buildFilters(){for(const id of Object.keys(filterFields))setOptions(id,allRows.map(r=>filterValue(r,id)));}
function sortRatio(r){const v=isArchive(r)?r.calculatedPercentage:r.percentage;const n=Number(v);return v==null||v===''||!Number.isFinite(n)?null:n;}
function apply(){
  const query=$('search').value.trim().toLocaleLowerCase();const type=$('recordType').value,review=$('reviewState').value;
  filtered=allRows.filter(r=>{
    if(query&&![displayName(r),r.teacherName,r.sourceFile,field(r,'subject')].join(' ').toLocaleLowerCase().includes(query))return false;
    if(type==='archive'&&!isArchive(r)||type==='electronic'&&isArchive(r))return false;
    if(review==='needs'&&!reviewNeeded(r)||review==='clean'&&reviewNeeded(r))return false;
    return Object.keys(filterFields).every(id=>!$(id).value||String(filterValue(r,id))===$(id).value);
  });
  const order=$('sort').value;
  if(order==='teacher')filtered.sort((a,b)=>displayName(a).localeCompare(displayName(b),'ar'));
  else if(order==='highest'||order==='lowest')filtered.sort((a,b)=>{
    const x=sortRatio(a),y=sortRatio(b);if(x==null)return y==null?0:1;if(y==null)return -1;
    return order==='highest'?y-x:x-y;
  });
  else filtered.sort((a,b)=>String(b.createdAt||b.importedAt||b.month).localeCompare(String(a.createdAt||a.importedAt||a.month))||displayName(a).localeCompare(displayName(b),'ar'));
  $('statTotal').textContent=filtered.length;
  $('statLegacy').textContent=filtered.filter(isArchive).length;
  $('statReview').textContent=filtered.filter(reviewNeeded).length;
  $('statElectronic').textContent=filtered.filter(r=>!isArchive(r)).length;
  $('resultCount').textContent=filtered.length+' من أصل '+allRows.length+' سجل';
  if(staffLoaded)renderMissing();
  const tbody=$('rows');tbody.replaceChildren();
  if(!filtered.length){const tr=node('tr',tbody),td=node('td',tr,'لا توجد سجلات مطابقة للبحث.');td.colSpan=7;td.style.textAlign='center';return;}
  for(const r of filtered){
    const tr=node('tr',tbody);const nameCell=node('td',tr,undefined,'col-teacher');
    node('span',nameCell,displayName(r));
    if(!r.teacherName){node('small',nameCell,'اسم مقترح من الملف — غير مدقّق');}
    if(r.sourceType==='pdf')node('span',nameCell,'PDF · المصدر محفوظ','cell-sub');
    node('td',tr,valueOrDash(field(r,'subject')));
    node('td',tr,valueOrDash(field(r,'stage')));
    node('td',tr,valueOrDash(r.month));
    const type=node('td',tr);node('span',type,isArchive(r)?'أرشيف ورقي':'تقييم إلكتروني','chip '+(isArchive(r)?'legacy':'ok'));
    const result=node('td',tr);
    if(reviewNeeded(r))node('span',result,'يحتاج تدقيق','chip warn');
    else if(isArchive(r))node('span',result,'محفوظ','chip legacy');
    else node('span',result,'قيد المتابعة','chip ok');
    const ratio=sortRatio(r);if(ratio!==null)node('small',result,ratio+'%'+(isArchive(r)?' · محسوبة للمراجعة':''),'cell-sub');
    const action=node('td',tr,undefined,'table-actions no-print');const btn=node('button',action,'عرض التقييم','small');btn.onclick=()=>showDetails(r.id);
  }
}
async function refresh(){
  $('refresh').disabled=true;setBanner('جارٍ قراءة التقييمات من Firebase...');
  try{const result=await api('list');allRows=Array.isArray(result.rows)?result.rows:[];buildFilters();apply();$('app').hidden=false;setBanner('تم تحميل '+allRows.length+' تقييماً. اختر «عرض التقييم» لمشاهدة التفاصيل أو إضافة التوصيات.','success');
    await loadStaff(false);}
  catch(e){setBanner(e.message,'error');}finally{$('refresh').disabled=false;}
}
function section(root,title){const el=node('section',root,undefined,'detail-section');node('h3',el,title);return el;}
function kv(container,items){const grid=node('div',container,undefined,'kv-grid');for(const [key,v] of items){const box=node('div',grid,undefined,'kv');node('strong',box,key);node('span',box,valueOrDash(v));}return grid;}
function paragraph(container,label,value){if(value===null||value===undefined||!String(value).trim())return;const box=node('div',container,undefined,'notes');node('strong',box,label);node('div',box,String(value));}
function warning(container,message){node('div',container,message,'alert');}
function criteriaTable(container,criteria,scoreArray){
  const rows=Array.isArray(criteria)?criteria:[];
  if(!rows.length){node('p',container,'معايير هذا الجزء غير مستخرجة؛ يمكن الرجوع إلى النص الأصلي أسفل الصفحة.','muted');return;}
  const wrap=node('div',container,undefined,'table-wrap');
  const table=node('table',wrap,undefined,'criteria-table');const head=node('thead',table),header=node('tr',head);
  node('th',header,'المعيار كما ورد في المستند');node('th',header,'العلامة');const body=node('tbody',table);
  rows.forEach((item,i)=>{const tr=node('tr',body);node('td',tr,item.criterion||'البند '+(i+1));const n=item.score??scoreArray?.[i];node('td',tr,n==null||n===''?'—':n);});
}
function legacyTotal(d,kind){const orig=d[kind+'TotalOriginal'],calc=d[kind+'TotalCalculated'];return {orig,calc};}
function scoreCards(root,d){
  const legacy=isArchive(d),wrap=node('div',root,undefined,'score-grid');
  const cards=legacy?[
    ['علامة المنسق المكتوبة',d.coordinatorTotalOriginal],['علامة مشرف المرحلة المكتوبة',d.stageTotalOriginal],['المجموع المحسوب',d.calculatedTotal]
  ]:[['علامة المنسق',d.coordinatorTotal],['علامة مشرف المرحلة',d.stageTotal],['المجموع / 24',d.grandTotal]];
  for(const [label,value] of cards){const card=node('div',wrap,undefined,'score-card');node('small',card,label);node('strong',card,numText(value));}
  if(legacy)node('p',root,'المجموع المحسوب معروض للمراجعة فقط؛ إذا اختلف عن المستند الأصلي فلا يُعتبر نتيجة نهائية معتمدة.','hint');
  else if(d.percentage!=null)paragraph(root,'النسبة والتصنيف',d.percentage+'% · '+(d.classification||''));
}
function proposePdf(d){
  if(d.sourceType!=='pdf'||!Array.isArray(d.source?.pageText))return {};
  const lines=String(d.source.pageText[0]||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const vals={teacherName:nameFromFilename(d.sourceFile)};
  function splitRow(pattern){const line=lines.find(s=>pattern.test(s));return line?line.split(/\s{3,}/).map(x=>x.trim()).filter(Boolean):[];}
  function reverseArabic(s){return /[\u0600-\u06ff]/.test(s)&&!/[a-zA-Z]/.test(s)?s.split(/\s+/).reverse().join(' '):s;}
  const basics=splitRow(/المادة.+المعلم\s+اسم/);
  const i=basics.findIndex(s=>s==='المادة');
  if(i>0&&i+1<basics.length)vals.subject=reverseArabic(basics[i-1]);
  const phase=splitRow(/الشهر.+المرحلة/),j=phase.findIndex(s=>s==='الشهر');
  if(j>=0&&j+1<phase.length)vals.stage=phase[j+1];
  const people=splitRow(/المرحلة\s+مشرف.+المنسق/),k=people.findIndex(s=>s==='المرحلة مشرف');
  if(k>0)vals.stageSupervisorName=reverseArabic(people[k-1]);
  if(k>=0&&k+1<people.length)vals.coordinatorName=reverseArabic(people[k+1]);
  return vals;
}
function dataSection(root,d){
  const sec=section(root,'البيانات الأساسية');
  const pdf=proposePdf(d);
  kv(sec,[['اسم المعلم',d.teacherName||pdf.teacherName],['المادة',field(d,'subject')||pdf.subject],['المرحلة',field(d,'stage')||pdf.stage],['الشهر',d.month],['السنة الدراسية',d.academicYear],['المنسق',field(d,'coordinatorName')||pdf.coordinatorName],['مشرف المرحلة',d.stageSupervisorName||pdf.stageSupervisorName]]);
  if(isArchive(d)&&d.sourceType==='pdf'&&!d.metadataReviewedAt)warning(sec,'تنبيه: بعض حقول PDF لم تُقرأ بالترتيب الصحيح. المعروض في الخانات الفارغة اقتراح مستخرج من نص المستند أو اسمه، وليس تصحيحاً محفوظاً. راجع الأصل قبل الحفظ.');
  if(d.metadataReviewedAt)node('p',sec,'تمت مراجعة البيانات الأساسية في '+d.metadataReviewedAt,'hint');
  if(isArchive(d)){const details=node('details',sec,undefined,'source-detail');node('summary',details,'مراجعة / تصحيح البيانات الأساسية');
    const frm=node('form',details);const fields=['teacherName','subject','stage','coordinatorName','stageSupervisorName'];const labels=['اسم المعلم','المادة','المرحلة','المنسق','مشرف المرحلة'];const grid=node('div',frm,undefined,'meta-edit');
    fields.forEach((key,i)=>{const label=node('label',grid);node('span',label,labels[i]);const input=node('input',label);input.name=key;input.maxLength=200;input.value=(!field(d,key)?pdf[key]:field(d,key))||'';});
    node('p',frm,'راجع المستند الأصلي قبل تعديل هذه الحقول. لن يتغير نص المصدر أو العلامات أو ملاحظات الموارد البشرية.','hint');
    const actions=node('div',frm,undefined,'form-actions'),btn=node('button',actions,'حفظ التصحيح في Firebase');btn.type='submit';
    frm.onsubmit=async ev=>{ev.preventDefault();if(!confirm('هل راجعت البيانات الجديدة مع المستند الأصلي وتريد حفظها؟'))return;btn.disabled=true;
      try{const data={id:d.id,...Object.fromEntries(new FormData(frm))};await api('archive-metadata',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});setBanner('تم حفظ البيانات الأساسية بعد التدقيق','success');$('detailsDialog').close();await refresh();}catch(e){alert(e.message)}finally{btn.disabled=false;}
    };
  }
}
function archiveSection(root,d,kind){
  const coordinator=kind==='coordinator',title=coordinator?'تقييم المنسق وفق النموذج الورقي':'تقييم مشرف المرحلة وفق النموذج الورقي';const sec=section(root,title),key=coordinator?'coordinator':'stage',tot=legacyTotal(d,key);
  kv(sec,[[coordinator?'المنسق':'مشرف المرحلة',coordinator?d.coordinatorName:d.stageSupervisorName],['المجموع المكتوب / 12',tot.orig],['المجموع المحسوب للمراجعة / 12',tot.calc]]);
  criteriaTable(sec,d[key+'Criteria']);
  paragraph(sec,coordinator?'ملاحظات المنسق':'ملاحظات مشرف المرحلة',coordinator?d.coordinatorNotes:d.stageNotes);
}
function electronicSection(root,d,kind){
  const c=kind==='coordinator',sec=section(root,c?'تقييم المنسق':'تقييم مشرف المرحلة');
  kv(sec,[[c?'المنسق':'مشرف المرحلة',c?d.coordinatorName:d.stageSupervisorName],['العلامة / 12',c?d.coordinatorTotal:d.stageTotal]]);
  criteriaTable(sec,(c?CRITERIA_C:CRITERIA_S).map((criterion,i)=>({criterion,score:(c?d.coordinatorScores:d.stageScores)?.[i]})));
  paragraph(sec,'الملاحظات',c?d.coordinatorNotes:d.stageSupervisorNotes);
}
function pedagogicalSection(root,d){
  const sec=section(root,'تحليل المشرف التربوي');
  if(Array.isArray(d.pedagogicalAnalysis)){
    const rows=d.pedagogicalAnalysis.map(row=>Array.isArray(row)?row.map(x=>String(x||'').trim()).filter(Boolean):[]).filter(row=>row.length>1);
    const contents=rows.filter(row=>!/^(ثامن|البند)/.test(row[0]||''));
    if(contents.length)for(const row of contents)paragraph(sec,row[0],row.slice(1).join(' · '));
  }else if(d.pedagogicalAnalysis)paragraph(sec,'التحليل كما في الملف',d.pedagogicalAnalysis);
  paragraph(sec,'ملاحظات المشرف التربوي',d.pedagogicalNotes||d.educationalSupervisorNotes);
  if(!isArchive(d))kv(sec,[['نقاط التحسين',d.improvementPoints],['يحتاج متابعة',d.needsFollowUp],['الإجراء التالي',d.nextAction]]);
}
function recommendationsSection(root,d){
  const sec=section(root,'ملاحظات وتوصيات الموارد البشرية والمدير العام');
  const form=node('form',sec);const grid=node('div',form,undefined,'form-grid');
  const items=[['hrRecommendations','ملاحظات وتوصيات الموارد البشرية'],['directorRecommendations','ملاحظات وتوصيات المدير العام']];
  for(const [key,label] of items){const holder=node('label',grid);node('span',holder,label);const textarea=node('textarea',holder);textarea.name=key;textarea.maxLength=4000;textarea.value=d[key]||'';textarea.placeholder='اكتب الملاحظات والتوصيات هنا...';}
  const actions=node('div',form,undefined,'form-actions'),save=node('button',actions,'حفظ التوصيات في Firebase');save.type='submit';
  form.onsubmit=async event=>{event.preventDefault();save.disabled=true;
    try{await api('archive-notes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:d.id,...Object.fromEntries(new FormData(form))})});setBanner('حُفظت التوصيات في Firebase بنجاح','success');$('detailsDialog').close();}
    catch(e){alert(e.message);}finally{save.disabled=false;}
  };
}
function rawSourceSection(root,d){
  const src=d.source||{};
  const details=node('details',root,undefined,'source-detail');node('summary',details,'عرض النص والجداول الأصلية المستخرجة (للتدقيق)');
  node('p',details,'النص أدناه من المستند المصدر كما استخرجه البرنامج، وقد تختلف فيه اتجاهات الكلمات والجداول عن شكل الملف الأصلي.','hint');
  let mounted=false;details.ontoggle=()=>{if(!details.open||mounted)return;mounted=true;
    let content='';if(Array.isArray(src.paragraphs))content+='الفقرات:\n'+src.paragraphs.join('\n')+'\n\n';
    if(Array.isArray(src.tables))content+='الجداول:\n'+src.tables.map((t,i)=>'جدول '+(i+1)+'\n'+t.map(row=>row.join('  |  ')).join('\n')).join('\n\n')+'\n';
    if(Array.isArray(src.pageText))content+='نص PDF:\n'+src.pageText.map((v,i)=>'صفحة '+(i+1)+'\n'+v).join('\n\n');
    node('pre',details,content||'لا يوجد نص مستخرج متاح.');
  };
}
// Navigation uses the current search/filter/sort order, not all database records.
function updateDetailNavigation(id){
  const index=filtered.findIndex(r=>r.id===id),count=filtered.length;
  $('recordIndicator').textContent=index<0?'خارج نتائج البحث':'التقييم '+(index+1)+' من '+count;
  $('detailPrev').disabled=index<=0;
  $('detailNext').disabled=index<0||index>=count-1;
}
function snapshotDetailForms(){
  for(const form of $('detailContent').querySelectorAll('form')){
    initialDetailForms.set(form,JSON.stringify([...new FormData(form).entries()]));
  }
}
function hasUnsavedDetailChanges(){
  for(const form of $('detailContent').querySelectorAll('form')){
    const original=initialDetailForms.get(form);
    if(original!==undefined&&JSON.stringify([...new FormData(form).entries()])!==original)return true;
  }
  return false;
}
function confirmLeaveDetail(){
  return !hasUnsavedDetailChanges()||window.confirm('يوجد تعديل لم تحفظه في هذا التقييم. هل تريد الانتقال دون حفظه؟');
}
function navigateDetail(offset){
  if(!$('detailsDialog').open||!currentDetailId)return;
  const index=filtered.findIndex(r=>r.id===currentDetailId);
  const dest=filtered[index+offset];
  if(index<0||!dest||!confirmLeaveDetail())return;
  showDetails(dest.id);
}
async function showDetails(id){
  const dialog=$('detailsDialog'),root=$('detailContent'),request=++detailRequest;
  currentDetailId=id;
  root.replaceChildren();node('p',root,'جارٍ تحميل سجل التقييم...');$('detailsTitle').textContent='تفاصيل تقييم المعلم';$('detailsSubtitle').textContent='';
  updateDetailNavigation(id);
  $('detailPrev').disabled=true;$('detailNext').disabled=true;
  if(!dialog.open)dialog.showModal();
  root.scrollTop=0;
  try{
    const d=(await api('detail?'+new URLSearchParams({id}))).evaluation;if(request!==detailRequest||!dialog.open)return;
    root.replaceChildren();$('detailsTitle').textContent=displayName(d);$('detailsSubtitle').textContent=(isArchive(d)?'أرشيف تشرين الثاني 2026 · ':'تقييم إلكتروني · ')+(d.sourceFile||d.month||'');
    if(isArchive(d)&&flags(d).length)warning(root,'بنود تحتاج تدقيقاً:\n• '+flags(d).join('\n• '));
    dataSection(root,d);
    const scoreSec=section(root,'العلامات والنتائج');scoreCards(scoreSec,d);
    if(isArchive(d)){
      archiveSection(root,d,'coordinator');archiveSection(root,d,'stage');pedagogicalSection(root,d);
      if(d.hrNotes)paragraph(section(root,'ملاحظات الموارد البشرية في المستند'),'ملاحظات واردة في الأصل',d.hrNotes);
      recommendationsSection(root,d);rawSourceSection(root,d);
    }else{
      electronicSection(root,d,'coordinator');electronicSection(root,d,'stage');pedagogicalSection(root,d);
      paragraph(section(root,'ملاحظات الموارد البشرية'),'الملاحظات',d.hrNotes);
    }
    const sections=[...root.querySelectorAll(':scope > .detail-section')];
    if(sections.length){
      const nav=document.createElement('nav');nav.className='detail-nav';nav.setAttribute('aria-label','أقسام التقييم');
      const group=[['معلومات المعلم',0],['النتيجة',1],['تقييم المنسق',2],['تقييم المرحلة',3],['التحليل',4],['التوصيات',sections.findIndex(s=>s.querySelector('textarea'))]];
      for(const [label,index] of group){if(index<0||!sections[index])continue;const b=document.createElement('button');b.type='button';b.className='nav-pill';b.textContent=label;b.onclick=()=>sections[index].scrollIntoView({behavior:'smooth',block:'start'});nav.appendChild(b);}
      root.prepend(nav);
    }
    snapshotDetailForms();
  }catch(e){if(request!==detailRequest)return;root.replaceChildren();node('div',root,e.message,'banner error');}
  finally{if(request===detailRequest&&dialog.open)updateDetailNavigation(id);}
}
$('toggleFilters').onclick=()=>{const advanced=$('advancedFilters');advanced.hidden=!advanced.hidden;$('toggleFilters').setAttribute('aria-expanded',String(!advanced.hidden));$('toggleFilters').textContent=advanced.hidden?'إظهار فلاتر إضافية':'إخفاء الفلاتر الإضافية';};
$('detailPrev').onclick=()=>navigateDetail(-1);
$('detailNext').onclick=()=>navigateDetail(1);
$('detailsDialog').addEventListener('keydown',event=>{
  if(event.altKey||event.ctrlKey||event.metaKey||event.repeat)return;
  const target=event.target;
  if(target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
  // Arabic / RTL: left arrow advances to next evaluation; right arrow goes back.
  if(event.key==='ArrowLeft'){event.preventDefault();navigateDetail(1);}
  else if(event.key==='ArrowRight'){event.preventDefault();navigateDetail(-1);}
});
$('closeDetails').onclick=()=>{if(confirmLeaveDetail())$('detailsDialog').close();};
$('detailsDialog').addEventListener('cancel',event=>{if(!confirmLeaveDetail())event.preventDefault();});
$('detailsDialog').addEventListener('close',()=>{detailRequest++;currentDetailId=null;});
$('refresh').onclick=refresh;
$('reset').onclick=()=>{$('search').value='';for(const id of Object.keys(filterFields))$(id).value='';$('recordType').value='';$('reviewState').value='';$('sort').value='newest';apply();};
$('search').oninput=apply;$('sort').onchange=apply;$('recordType').onchange=apply;$('reviewState').onchange=apply;
for(const id of Object.keys(filterFields))$(id).onchange=apply;
let pendingImport=null;
function readableSize(bytes){return bytes<1048576?(bytes/1024).toFixed(1)+' KB':(bytes/1048576).toFixed(2)+' MB';}
$('importNovember').onclick=()=>{$('novemberFile').click();};
$('dropZone').onclick=()=>{$('novemberFile').click();};
$('dropZone').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('novemberFile').click();}};
const dropZone=$('dropZone');
dropZone.ondragover=e=>{e.preventDefault();dropZone.classList.add('dragging');};
dropZone.ondragleave=()=>dropZone.classList.remove('dragging');
dropZone.ondrop=e=>{e.preventDefault();dropZone.classList.remove('dragging');const f=e.dataTransfer?.files?.[0];if(f)prepareImport(f);};
$('novemberFile').onchange=e=>{const f=e.target.files?.[0];if(f)prepareImport(f);e.target.value='';};
async function prepareImport(file){
  if(!file.name.toLowerCase().endsWith('.json')){setBanner('يرجى اختيار ملف JSON فقط.','error');return;}
  let payload;try{payload=JSON.parse(await file.text());}catch{setBanner('تعذّر قراءة الملف. تأكد أنه JSON صالح.','error');return;}
  if(payload.month!=='2026-11'||!Array.isArray(payload.records)||!payload.records.length||payload.records.some(r=>!/^NOV26-[a-f0-9]{20}$/.test(r.id))){setBanner('الملف لا يطابق أرشيف تشرين الثاني 2026. لم نغيّر أي بيانات.','error');return;}
  const unique=new Set(payload.records.map(r=>r.id));
  if(unique.size!==payload.records.length){setBanner('الملف يحتوي معرّفات مكرّرة؛ يرجى مراجعته قبل الاستيراد.','error');return;}
  pendingImport=payload;
  $('fileNamePreview').textContent=file.name;
  $('fileSizePreview').textContent=readableSize(file.size);
  $('fileCountPreview').textContent=payload.records.length+' سجل';
  $('fileMonthPreview').textContent='تشرين الثاني 2026';
  $('importReviewDialog').showModal();
}
$('cancelImport').onclick=()=>{$('importReviewDialog').close();pendingImport=null;};
$('confirmImport').onclick=async()=>{
 const payload=pendingImport;if(!payload)return;
 $('importReviewDialog').close();pendingImport=null;
 const button=$('importNovember'),progress=$('archiveImportProgress');button.disabled=true;progress.hidden=false;progress.className='banner info';
 let created=0,exists=0,failed=[];
 for(let i=0;i<payload.records.length;i++){
   const rec=payload.records[i];progress.textContent='جارٍ استيراد السجل '+(i+1)+' من '+payload.records.length+'…';
   try{const result=await api('import-november',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({record:rec})});if(result.alreadyExists)exists++;else created++;}
   catch(e){failed.push((rec.sourceFile||rec.id)+': '+e.message);}
 }
 progress.textContent='اكتمل الاستيراد: '+created+' جديد، '+exists+' محفوظ مسبقاً.'+(failed.length?' تعذّر '+failed.length+' سجل.\n'+failed.join('\n'):'');
 progress.className='banner '+(failed.length?'error':'success');button.disabled=false;await refresh();
};
$('showInvite').onclick=()=>$('inviteDialog').showModal();$('closeInvite').onclick=()=>$('inviteDialog').close();
$('inviteForm').onsubmit=async event=>{
  event.preventDefault();const button=$('inviteSubmit');button.disabled=true;
  try{const result=await api('invite',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(event.currentTarget)))});$('inviteDialog').close();event.currentTarget.reset();await refresh();setBanner(result.emailSent?'تم إنشاء التقييم وإرسال الرابط':'تم إنشاء التقييم؛ خدمة البريد غير جاهزة. احفظ الرابط من المنظومة بعد إعداد البريد.',result.emailSent?'success':'info');}
  catch(e){alert(e.message);}finally{button.disabled=false;}
};
$('print').onclick=()=>window.print();
function csvCell(value){let s=String(value??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
$('export').onclick=()=>{
  const cols=[['المعلم','teacherName'],['اسم الملف الأصلي','sourceFile'],['المادة','subject'],['المرحلة','stage'],['المنسق','coordinatorName'],['مشرف المرحلة','stageSupervisorName'],['الشهر','month'],['السنة الدراسية','academicYear'],['الحالة','status'],['العلامة المحسوبة للمراجعة','calculatedTotal'],['المراجعة','reviewFlags']];
  const data='\uFEFF'+[cols.map(c=>csvCell(c[0])).join(','),...filtered.map(r=>cols.map(([,key])=>csvCell(key==='reviewFlags'?flags(r).join('؛ '):(key==='teacherName'?displayName(r):field(r,key)))).join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='jinan-teacher-evaluations-review.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
};
for(const stage of STAGES)$('inviteStage').add(new Option(stage,stage));
for(const name of SUPERVISORS)$('inviteSupervisor').add(new Option(name,name));
const parts=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'Asia/Beirut'}).formatToParts(new Date());
$('inviteMonth').value=parts.find(p=>p.type==='year').value+'-'+parts.find(p=>p.type==='month').value;

// ---------------- STAFF DIRECTORY ----------------
// The staff list is kept in a server-side Firestore collection. Never bundle private names into GitHub files.
function normalizedPersonName(value){
  return String(value||'').normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g,'')
    .replace(/^(?:أ\s*\.|ا\s*\.|الأستاذة?\s+|الاستاذة?\s+|استاذة?\s+)/i,'')
    .replace(/[إأٱآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
    .replace(/[^\u0621-\u064a\s]/g,' ').replace(/\s+/g,' ').trim();
}
const staffCategoryLabels={teacher:'معلم',admin:'إداري',worker:'عامل'};
const contractLabels={full_time:'متفرغ',contract:'متعاقد',unspecified:'غير محدد'};
function staffAliases(person){return [person.name,...(Array.isArray(person.aliases)?person.aliases:[])].map(normalizedPersonName).filter(Boolean);}
function matchingEvaluation(person,month){
  const names=new Set(staffAliases(person));
  return allRows.some(row=>row.month===month&&row.teacherName&&names.has(normalizedPersonName(row.teacherName)));
}
function monthsForCoverage(){
  const el=$('missingMonth'),old=el.value||'2026-11';
  const opts=[...new Set(['2026-11',...allRows.map(r=>r.month).filter(x=>/^20\d\d-(0[1-9]|1[0-2])$/.test(x||''))])].sort().reverse();
  el.replaceChildren();
  for(const m of opts)el.add(new Option(m=== '2026-11'?'تشرين الثاني 2026':m,m));
  el.value=opts.includes(old)?old:'2026-11';
}
function renderMissing(){
  const root=$('missingRows');root.replaceChildren();
  if(!staffLoaded){$('missingNotice').textContent='قائمة الموظفين لم تُحمّل بعد. افتح سجل الموظفين لاستيراد بيانات المعلمين.';return;}
  const month=$('missingMonth').value||'2026-11';
  const teachers=staffRecords.filter(p=>p.category==='teacher'&&p.active!==false);
  const missing=teachers.filter(p=>!matchingEvaluation(p,month)).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
  $('coverageTeachers').textContent=teachers.length;
  $('coverageMatched').textContent=teachers.length-missing.length;
  $('coverageMissing').textContent=missing.length;
  if(!teachers.length){$('missingNotice').textContent='لا توجد أسماء معلمين في دليل الموظفين. اختر «سجل الموظفين» ثم استورد ملف المعلمين.';return;}
  $('missingNotice').textContent=missing.length?
    'هذه أسماء لم يظهر لها تقييم بالاسم المطابق في الشهر المختار. إذا كان اسم التقييم مكتوباً بطريقة أخرى، أضف الاسم البديل في سجل الموظف بعد التحقق.':'كل معلمي القائمة لديهم تقييم مطابق لهذا الشهر.';
  const nameQuery=normalizedPersonName($('missingSearch').value);
  for(const person of missing.filter(p=>!nameQuery||normalizedPersonName(p.name).includes(nameQuery))){
    const item=node('div',root,undefined,'missing-person');node('strong',item,person.name);
    if(person.subject)node('small',item,person.subject);
    const btn=node('button',item,'＋ إنشاء تقييم','small outline');btn.type='button';
    btn.onclick=()=>{
      const form=$('inviteForm');form.reset();form.elements.teacherName.value=person.name;
      form.elements.subject.value=person.subject||'';$('inviteMonth').value=month;
      $('inviteDialog').showModal();
    };
  }
}
function renderStaff(){
  const rows=$('staffRows');rows.replaceChildren();
  const active=staffRecords.filter(s=>s.active!==false);
  $('staffTotal').textContent=active.length;
  $('staffTeachers').textContent=active.filter(s=>s.category==='teacher').length;
  $('staffOthers').textContent=active.filter(s=>s.category==='admin'||s.category==='worker').length;
  const q=normalizedPersonName($('staffSearch').value),cat=$('staffCategory').value,act=$('staffActivity').value;
  const found=staffRecords.filter(s=>{
    if(q&&!normalizedPersonName(s.name+' '+(s.subject||'')+' '+(s.aliases||[]).join(' ')).includes(q))return false;
    if(cat&&s.category!==cat)return false;
    if(act==='active'&&s.active===false)return false;
    if(act==='inactive'&&s.active!==false)return false;
    return true;
  }).sort((a,b)=>a.name.localeCompare(b.name,'ar'));
  $('staffCount').textContent=found.length+' موظف من أصل '+staffRecords.length;
  if(!found.length){const tr=node('tr',rows);const td=node('td',tr,'لا توجد أسماء مطابقة.');td.colSpan=6;td.className='staff-empty';return;}
  for(const s of found){
    const tr=node('tr',rows);const name=node('td',tr,undefined,'staff-name');node('span',name,s.name);
    if(s.aliases?.length)node('small',name,'أسماء بديلة: '+s.aliases.join('، '));
    node('td',tr,staffCategoryLabels[s.category]||'—');node('td',tr,s.subject||'—');
    node('td',tr,contractLabels[s.contractType]||'غير محدد');
    const status=node('td',tr);node('span',status,s.active!==false?'نشط':'غير نشط','chip '+(s.active!==false?'ok':'warn'));
    const action=node('td',tr);const btn=node('button',action,'تعديل','small outline');btn.onclick=()=>openStaffDialog(s);
  }
}
async function loadStaff(showError=true){
  const request=++staffRequest;
  try{
    const r=await api('staff-list');if(request!==staffRequest)return;
    staffRecords=Array.isArray(r.staff)?r.staff:[];staffLoaded=true;
    monthsForCoverage();renderStaff();renderMissing();
    if(showError)$('staffImportProgress').textContent='تم تحميل '+staffRecords.length+' موظفاً من Firebase.';
  }catch(e){
    if(request!==staffRequest)return;
    staffLoaded=false;staffRecords=[];
    $('missingNotice').textContent='تعذّر قراءة دليل الموظفين: '+e.message;
    $('staffImportProgress').textContent='تعذّر قراءة دليل الموظفين: '+e.message;
    if(showError)setBanner('خدمة الموظفين غير جاهزة: '+e.message,'error');
  }
}
function setActiveTab(tab){
  const staff=tab==='staff';
  $('staffArea').hidden=!staff;$('evaluationsArea').hidden=staff;
  $('tabStaff').classList.toggle('active',staff);$('tabEvaluations').classList.toggle('active',!staff);
  if(staff&&!staffLoaded)loadStaff(true);
}
$('tabEvaluations').onclick=()=>setActiveTab('evaluations');
$('tabStaff').onclick=()=>setActiveTab('staff');
$('missingMonth').onchange=renderMissing;
$('missingSearch').oninput=renderMissing;
$('staffSearch').oninput=renderStaff;
$('staffCategory').onchange=renderStaff;
$('staffActivity').onchange=renderStaff;
$('reloadStaff').onclick=()=>loadStaff(true);
function openStaffDialog(record){
  const form=$('staffForm');form.reset();
  $('staffDialogTitle').textContent=record?'تعديل بيانات الموظف':'إضافة موظف';
  form.elements.id.value=record?.id||'';
  form.elements.name.value=record?.name||'';
  form.elements.category.value=record?.category||'teacher';
  form.elements.subject.value=record?.subject||'';
  form.elements.contractType.value=record?.contractType||'unspecified';
  form.elements.academicYear.value=record?.academicYear||'2026-2027';
  form.elements.active.value=record?.active===false?'false':'true';
  form.elements.aliases.value=(record?.aliases||[]).join('\n');
  $('staffDialog').showModal();
}
$('addStaff').onclick=()=>openStaffDialog(null);
$('staffCancel').onclick=()=>$('staffDialog').close();
$('staffCancelBottom').onclick=()=>$('staffDialog').close();
$('staffForm').onsubmit=async e=>{
  e.preventDefault();const btn=$('staffSubmit');btn.disabled=true;
  const f=new FormData(e.currentTarget);const id=String(f.get('id')||'');
  const record={name:String(f.get('name')||'').trim(),category:f.get('category'),
    subject:String(f.get('subject')||'').trim(),contractType:f.get('contractType'),
    active:f.get('active')==='true',academicYear:f.get('academicYear'),
    aliases:String(f.get('aliases')||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean)};
  if(id)record.id=id;
  try{
    await api('staff-save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({record})});
    $('staffDialog').close();await loadStaff(false);setBanner('تم حفظ الموظف في Firebase.','success');
  }catch(err){alert(err.message);}finally{btn.disabled=false;}
};
$('chooseStaffFile').onclick=()=>$('staffFile').click();
$('staffFile').onchange=async e=>{
  const input=e.currentTarget,file=input.files?.[0];input.value='';if(!file)return;
  let records;
  try{
    if(!file.name.toLowerCase().endsWith('.json'))throw Error('يجب اختيار ملف JSON فقط.');
    const payload=JSON.parse(await file.text());
    if(payload.academicYear!=='2026-2027'||!Array.isArray(payload.records)||!payload.records.length||payload.records.length>500||
      payload.records.some(x=>!/^STAFF26-[a-f0-9]{20}$/.test(String(x?.id||''))||x.category!=='teacher'))
      throw Error('الملف غير مطابق لقائمة معلمي العام الدراسي 2026–2027.');
    const ids=new Set(payload.records.map(x=>x.id));
    if(ids.size!==payload.records.length)throw Error('الملف يحتوي سجلات مكرّرة.');
    records=payload.records;
  }catch(err){$('staffImportProgress').textContent=err.message;return;}
  if(!window.confirm('تمت قراءة '+records.length+' اسم معلم من '+file.name+'.\nهل تريد استيرادها إلى سجل الموظفين؟ الأسماء الموجودة لن تُستبدل.'))return;
  const button=$('chooseStaffFile');button.disabled=true;
  let created=0,exists=0,errors=[];
  for(let i=0;i<records.length;i++){
    $('staffImportProgress').textContent='جاري حفظ '+(i+1)+' من '+records.length+'…';
    try{
      const r=await api('staff-import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({record:records[i]})});
      if(r.alreadyExists)exists++;else created++;
    }catch(err){errors.push(records[i].name+': '+err.message);}
  }
  button.disabled=false;
  $('staffImportProgress').textContent='نتيجة الاستيراد: '+created+' جديد، '+exists+' موجود مسبقاً، '+errors.length+' خطأ.'+(errors.length?'\n'+errors.slice(0,12).join('\n'):'');
  await loadStaff(false);
};
setActiveTab(new URLSearchParams(location.search).get('tab')==='staff'?'staff':'evaluations');

refresh();
})();
