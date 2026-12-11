(() => {
'use strict';
const $=id=>document.getElementById(id),text=(el,v)=>{el.textContent=v==null||v===''?'—':String(v);return el;};
const STAGES=['الروضات','الحلقة الأولى - إنكليزي','الحلقة الأولى - فرنسي','الحلقة الثانية','الحلقة الثالثة','المرحلة الثانوية'];
const SUPERVISORS=['أ. ماجدة حداد','أ. زينة ولي الدين','أ. محمد صهيوني','أ. ضحى المصري','أ. بشرى زيلع'];
const CRITERIA_C=['الالتزام بالتخطيط والتحضير التربوي','الالتزام بالخطة التعليمية وتوزيع المنهج','جودة أساليب التعليم والاستراتيجيات المعتمدة','جودة إعداد أدوات التقييم والاختبارات','متابعة نتائج المتعلمين ومعالجة نقاط الضعف','التعاون مع المنسق وتنفيذ التوجيهات التربوية'];
const CRITERIA_S=['الالتزام بالدوام والمواعيد والتعليمات','إدارة الصف وضبط المتعلمين','التعامل التربوي مع المتعلمين','المشاركة في الأنشطة والمهام المدرسية','التعاون مع الإدارة والزملاء','الالتزام بالسلوك المهني والمسؤوليات'];
let allRows=[],filtered=[],session=null;
function status(message,kind=''){const s=$('status');s.hidden=false;text(s,message);s.className='banner '+kind;}
async function authToken(){
  // Rendered as a same-origin iframe inside the already authenticated platform.
  let cloud;try{cloud=window.parent.JinanCloud;}catch{}
  if(!cloud?.ready||!['director','super_admin'].includes(cloud.profile?.role)||!cloud.auth?.currentUser)throw Error('افتح صفحة التقييم من داخل منظومة الجنان بحساب المدير العام.');
  return cloud.auth.currentUser.getIdToken();
}
async function api(path,options={}){
  const token=await authToken();
  const r=await fetch('https://jinan-teacher-evaluations.s-hallak-school.workers.dev/api/teacher/admin/'+path,{cache:'no-store',...options,headers:{Authorization:'Bearer '+token,...(options.headers||{})}});
  let result;try{result=await r.json();}catch{throw Error('تعذّر قراءة استجابة الخادم');}
  if(!r.ok)throw Error(result.error||'تعذّر الاتصال');return result;
}
function newEl(tag,parent,content,cls){const el=document.createElement(tag);if(cls)el.className=cls;if(content!==undefined)text(el,content);parent.append(el);return el;}
function optionList(id,values){const select=$(id),old=select.value;select.replaceChildren();select.add(new Option('الجميع',''));values.forEach(v=>select.add(new Option(v,v)));if(values.includes(old))select.value=old;}
const SORTABLE=['subject','stage','month','coordinator','supervisor','statusFilter','classification','followUp','year'];
const FIELDS={subject:'subject',stage:'stage',month:'month',coordinator:'coordinatorName',supervisor:'stageSupervisorName',statusFilter:'status',classification:'classification',followUp:'needsFollowUp',year:'academicYear'};
function buildFilters(){for(const id of SORTABLE){const vals=[...new Set(allRows.map(r=>r[FIELDS[id]]).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'ar'));optionList(id,vals);}}
function ratio(p){return p==null?-1:Number(p);}
function performance(p){return p==null?'':p>=85?'good':p>=70?'medium':'low';}
function apply(){
  const search=$('search').value.trim().toLowerCase();filtered=allRows.filter(r=>{
    if(!String(r.teacherName).toLowerCase().includes(search))return false;
    return SORTABLE.every(id=>!$(id).value||String(r[FIELDS[id]]||'')===$(id==='year'?$('year').value:$(id).value));
  });
  const order=$('sort').value;
  if(order==='teacher')filtered.sort((a,b)=>a.teacherName.localeCompare(b.teacherName,'ar'));
  else if(order==='highest'||order==='lowest')filtered.sort((a,b)=>{const x=ratio(a.percentage),y=ratio(b.percentage);if(x<0)return 1;if(y<0)return -1;return order==='highest'?y-x:x-y;});
  else filtered.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  $('statTotal').textContent=filtered.length;
  $('statEarly').textContent=filtered.filter(r=>['coordinator','stageSupervisor'].includes(r.step)).length;
  $('statEducational').textContent=filtered.filter(r=>r.step==='educationalSupervisor').length;
  $('statHR').textContent=filtered.filter(r=>r.step==='hr').length;
  $('statComplete').textContent=filtered.filter(r=>r.step==='completed').length;
  $('resultCount').textContent=`${filtered.length} من أصل ${allRows.length} تقييم`;
  const body=$('rows');body.replaceChildren();
  if(!filtered.length){const tr=newEl('tr',body),td=newEl('td',tr,'لا توجد تقييمات مطابقة للفلاتر');td.colSpan=13;td.style.textAlign='center';return;}
  filtered.forEach(r=>{
    const tr=newEl('tr',body);
    ['teacherName','subject','stage','month','coordinatorName','stageSupervisorName','coordinatorTotal','stageTotal','grandTotal','percentage','classification','status'].forEach(k=>{
      const cell=newEl('td',tr,k==='percentage'&&r[k]!=null?r[k]+'%':r[k]);if(k==='percentage'||k==='classification')cell.className=performance(r.percentage);
    });
    const cell=newEl('td',tr);cell.className='no-print';
    const detail=newEl('button',cell,'عرض');detail.onclick=()=>showDetails(r.id);
    if(r.step!=='completed'&&r.step!=='legacy_archive'){
      const send=newEl('button',cell,'إعادة إرسال','outline');send.onclick=()=>resend(r.id);
      const copy=newEl('button',cell,'نسخ الرابط','outline');copy.onclick=()=>copyLink(r.id);
    }
  });
}
async function refresh(){
  $('refresh').disabled=true;status('جارٍ قراءة تقييمات المعلمين من Firebase...');
  try{const result=await api('list');allRows=result.rows||[];buildFilters();apply();$('app').hidden=false;status('تم تحديث البيانات: '+new Date().toLocaleString('ar-LB',{timeZone:'Asia/Beirut'}),'success');}
  catch(e){status(e.message,'error');}finally{$('refresh').disabled=false;}
}
function fillFields(parent,heading,fields){newEl('h3',parent,heading,'detail-sub');const grid=newEl('div',parent,'','details');fields.forEach(([key,value])=>{const box=newEl('div',grid);newEl('b',box,key);newEl('span',box,value);});}
async function showDetails(id){
  const dlg=$('detailsDialog'),root=$('detailContent');root.replaceChildren();newEl('p',root,'جارٍ قراءة تفاصيل التقييم...');dlg.showModal();
  try{
    const d=(await api('detail?'+new URLSearchParams({id}))).evaluation;root.replaceChildren();
    fillFields(root,'البيانات الأساسية',[['المعلم',d.teacherName],['المادة',d.subject],['المرحلة',d.stage],['شهر التقييم',d.month],['السنة الدراسية',d.academicYear],['الحالة',d.status],['تاريخ الإنشاء',d.createdAt]]);
    fillFields(root,'تقييم المنسق',[['المنسق',d.coordinatorName],...CRITERIA_C.map((c,i)=>[c,d.coordinatorScores?.[i]]),['العلامة / 12',d.coordinatorTotal],['الملاحظات',d.coordinatorNotes],['التاريخ',d.coordinatorDate]]);
    fillFields(root,'تقييم مشرف المرحلة',[['المشرف',d.stageSupervisorName],...CRITERIA_S.map((c,i)=>[c,d.stageScores?.[i]]),['العلامة / 12',d.stageTotal],['الملاحظات',d.stageSupervisorNotes],['التاريخ',d.stageSupervisorDate]]);
    fillFields(root,'النتيجة',[['المجموع / 24',d.grandTotal],['النسبة',d.percentage==null?null:d.percentage+'%'],['التصنيف',d.classification]]);
    fillFields(root,'المشرف التربوي',[['نقاط التحسين',d.improvementPoints],['يحتاج متابعة',d.needsFollowUp],['الإجراء التالي',d.nextAction],['الملاحظات',d.educationalSupervisorNotes],['التاريخ',d.educationalSupervisorDate]]);
    fillFields(root,'الموارد البشرية',[['الملاحظات',d.hrNotes],['التاريخ',d.hrDate]]);
    if(d.step==='legacy_archive'){
      fillFields(root,'أرشيف التقييم الأصلي',[['اسم الملف',d.sourceFile],['نوع المستند',d.sourceType],['ملاحظات تحتاج مراجعة',(d.reviewFlags||[]).join('؛ ')],['مجموع المنسق المكتوب',d.coordinatorTotalOriginal],['مجموع مشرف المرحلة المكتوب',d.stageTotalOriginal],['مجموع المنسق المحسوب (للمراجعة فقط)',d.coordinatorTotalCalculated],['مجموع مشرف المرحلة المحسوب (للمراجعة فقط)',d.stageTotalCalculated]]);
      for(const [name,criteria] of [['بنود المنسق في الملف',d.coordinatorCriteria],['بنود مشرف المرحلة في الملف',d.stageCriteria]])if(Array.isArray(criteria)&&criteria.length)fillFields(root,name,criteria.map(x=>[x.criterion,x.score]));
      const src=d.source||{};
      if(src.tables)src.tables.forEach((rows,i)=>fillFields(root,'الجدول الأصلي '+(i+1),rows.map((r,j)=>['السطر '+(j+1),r.join(' | ')])));
      if(src.paragraphs)fillFields(root,'الفقرات الأصلية',src.paragraphs.map((t,i)=>['الفقرة '+(i+1),t]));
      if(src.pageText)fillFields(root,'نص صفحات PDF',src.pageText.map((t,i)=>['الصفحة '+(i+1),t]));
      const wrapper=newEl('section',root);newEl('h3',wrapper,'ملاحظات وتوصيات إضافية','detail-sub');
      const grid=newEl('div',wrapper,'','details');
      const fields=[['hrRecommendations','ملاحظات وتوصيات الموارد البشرية'],['directorRecommendations','ملاحظات وتوصيات المدير العام']];
      for(const [key,label] of fields){const box=newEl('label',grid);newEl('b',box,label);const field=newEl('textarea',box);field.dataset.key=key;field.value=d[key]||'';field.style.cssText='width:100%;min-height:110px;padding:9px;border:1px solid #cadbe5;border-radius:8px';}
      const save=newEl('button',wrapper,'حفظ الملاحظات والتوصيات في Firebase');save.onclick=async()=>{save.disabled=true;try{const data={id:d.id};for(const key of ['hrRecommendations','directorRecommendations'])data[key]=wrapper.querySelector('[data-key="'+key+'"]').value;await api('archive-notes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});status('حُفظت التوصيات في Firestore بنجاح','success');dlg.close();}catch(e){alert(e.message);}finally{save.disabled=false;}};
    }
  }catch(e){root.replaceChildren();newEl('p',root,e.message,'error');}
}
async function copyLink(id){
  try{const {url}=await api('link?'+new URLSearchParams({id}));await navigator.clipboard.writeText(url);status('تم نسخ رابط الاستكمال الخاص. لا تشاركه إلا مع الشخص المسؤول.','success');}
  catch(e){status('تعذر نسخ الرابط: '+e.message,'error');}
}
async function resend(id){if(!confirm('إعادة إرسال رابط المرحلة الحالية إلى البريد المسجل؟'))return;
  try{const r=await api('resend',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});status(r.emailSent?'تم إعادة إرسال رابط الاستكمال.':'حُفظ التقييم، لكن تعذّر إرسال البريد. يمكنك نسخ الرابط وتسليمه للمسؤول. ',r.emailSent?'success':'error');}
  catch(e){status(e.message,'error');}
}
$('inviteForm').addEventListener('submit',async event=>{
  event.preventDefault();const btn=$('inviteSubmit');btn.disabled=true;
  const data=Object.fromEntries(new FormData(event.currentTarget));
  try{
    const result=await api('invite',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    $('inviteDialog').close();event.currentTarget.reset();
    await refresh();status(result.emailSent?'تم إنشاء التقييم وإرسال رابط المنسق بنجاح.':'تم إنشاء التقييم في Firebase، لكن تعذر إرسال البريد. اضغط «نسخ الرابط» من سجل التقييمات.',result.emailSent?'success':'error');
  }catch(e){status(e.message,'error');$('inviteDialog').close();}
  finally{btn.disabled=false;}
});
$('importNovember').onclick=()=>$('novemberFile').click();
$('novemberFile').onchange=async event=>{
  const file=event.target.files?.[0];if(!file)return;
  let payload;try{payload=JSON.parse(await file.text());}catch{status('ملف JSON غير صالح','error');return;}
  if(payload.month!=='2026-11'||!Array.isArray(payload.records)||!payload.records.length||payload.records.some(r=>!/^NOV26-[a-f0-9]{20}$/.test(r.id))){status('ملف الأرشيف غير مطابق للنموذج','error');return;}
  if(!confirm('سيتم استيراد '+payload.records.length+' مستنداً إلى Firestore. ستُحفظ سجلات الأرشيف الورقي منفصلة عن التقييمات الإلكترونية. هل تريد المتابعة؟'))return;
  const button=$('importNovember'),progress=$('archiveImportProgress');button.disabled=true;progress.hidden=false;
  let ok=0,failed=[];
  for(let i=0;i<payload.records.length;i++){
    const r=payload.records[i];progress.textContent='استيراد أرشيف شهر 11: '+(i+1)+' / '+payload.records.length+' | المكتمل: '+ok;
    try{await api('import-november',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({record:r})});ok++;}catch(e){failed.push(r.sourceFile+': '+e.message);}
  }
  progress.textContent='تم استيراد '+ok+' من '+payload.records.length+' مستنداً. '+(failed.length?'تعذر استيراد '+failed.length+' ملفات:\n'+failed.join('\n'):'اكتمل الاستيراد.');
  button.disabled=false;event.target.value='';await refresh();
};
$('refresh').onclick=refresh;
$('showInvite').onclick=()=>{$('inviteDialog').showModal();};
$('closeInvite').onclick=()=>$('inviteDialog').close();$('closeDetails').onclick=()=>$('detailsDialog').close();
$('print').onclick=()=>window.print();
$('reset').onclick=()=>{$('search').value='';SORTABLE.forEach(id=>$(id).value='');$('sort').value='newest';apply();};
$('search').oninput=apply;$('sort').onchange=apply;SORTABLE.forEach(id=>$(id).onchange=apply);
function csvCell(value){let s=String(value??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
$('export').onclick=()=>{
  const columns=[['اسم المعلم','teacherName'],['المادة','subject'],['المرحلة','stage'],['الشهر','month'],['السنة الدراسية','academicYear'],['المنسق','coordinatorName'],['مشرف المرحلة','stageSupervisorName'],['علامة المنسق','coordinatorTotal'],['علامة المشرف','stageTotal'],['المجموع','grandTotal'],['النسبة المئوية','percentage'],['التصنيف','classification'],['الحالة','status'],['يحتاج متابعة','needsFollowUp'],['الإجراء التالي','nextAction']];
  const text='\uFEFF'+[columns.map(x=>csvCell(x[0])).join(','),...filtered.map(r=>columns.map(([,k])=>csvCell(r[k])).join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='jinan-teacher-evaluations.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
for(const stage of STAGES)$('inviteStage').add(new Option(stage,stage));
for(const name of SUPERVISORS)$('inviteSupervisor').add(new Option(name,name));
const dateParts=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'Asia/Beirut'}).formatToParts(new Date());
$('inviteMonth').value=dateParts.find(p=>p.type==='year').value+'-'+dateParts.find(p=>p.type==='month').value;
refresh();
})();
