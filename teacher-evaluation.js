/* Public stage form. The URL is a bearer capability. Only the Cloudflare
   server can validate and advance the current stage; no Firebase keys here. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const COORDINATOR_CRITERIA=[
    'الالتزام بالتخطيط والتحضير التربوي',
    'الالتزام بالخطة التعليمية وتوزيع المنهج',
    'جودة أساليب التعليم والاستراتيجيات المعتمدة',
    'جودة إعداد أدوات التقييم والاختبارات',
    'متابعة نتائج المتعلمين ومعالجة نقاط الضعف',
    'التعاون مع المنسق وتنفيذ التوجيهات التربوية'
  ];
  const STAGE_CRITERIA=[
    'الالتزام بالدوام والمواعيد والتعليمات',
    'إدارة الصف وضبط المتعلمين',
    'التعامل التربوي مع المتعلمين',
    'المشاركة في الأنشطة والمهام المدرسية',
    'التعاون مع الإدارة والزملاء',
    'الالتزام بالسلوك المهني والمسؤوليات'
  ];
  const STAGES=['coordinator','stageSupervisor','educationalSupervisor','hr'];
  const names={coordinator:'تقييم المنسق',stageSupervisor:'تقييم مشرف المرحلة',educationalSupervisor:'تحليل المشرف التربوي',hr:'متابعة الموارد البشرية'};
  const params=new URLSearchParams(location.search);
  const id=params.get('id'),token=params.get('token');
  let data=null;
  function error(message,type='error'){$('message').textContent=message;$('message').className='notice '+type;}
  function span(parent,tag,text,cls){const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=String(text??'—');parent.append(el);return el;}
  function row(parent,label,value){const d=document.createElement('div');span(d,'strong',label+': ');span(d,'span',value??'—');parent.append(d);}
  function textarea(name,label){const wrapper=document.createElement('label');wrapper.textContent=label;const t=document.createElement('textarea');t.name=name;t.maxLength=4000;wrapper.append(t);$('formFields').append(wrapper);}
  function select(name,label,options){const l=document.createElement('label');l.textContent=label;const s=document.createElement('select');s.name=name;s.required=true;const choose=document.createElement('option');choose.value='';choose.textContent='اختر';s.append(choose);options.forEach(v=>s.add(new Option(v,v)));l.append(s);$('formFields').append(l);}
  function makeCriteria(labels,prefix){$('scorePanel').hidden=false;labels.forEach((name,i)=>{
    const card=span($('criteria'),'div','', 'criterion');span(card,'div',`${i+1}. ${name}`,'criterion-title');const options=span(card,'div','','options');
    [[0,'0 – بحاجة إلى تحسين'],[1,'1 – مقبول'],[2,'2 – جيد']].forEach(([value,title])=>{
      const l=document.createElement('label');const inp=document.createElement('input');inp.type='radio';inp.name=prefix+(i+1);inp.value=value;inp.required=true;inp.addEventListener('change',updateTotal);const visual=span(l,'span',title);l.prepend(inp);options.append(l);
    });
  });}
  function updateTotal(){const fd=new FormData($('stageForm'));const prefix=data.step==='coordinator'?'c':'s';let total=0;for(let i=1;i<=6;i++)total+=Number(fd.get(prefix+i)||0);$('total').textContent=`${total} / 12`;$('progressBar').style.width=(total/12*100)+'%';}
  function displayResults(){if(data.grandTotal===null||data.grandTotal===undefined)return;const r=$('results');r.hidden=false;const grid=span(r,'div','','results');[['علامة المنسق',data.coordinatorTotal+' / 12'],['علامة مشرف المرحلة',data.stageTotal+' / 12'],['المجموع',data.grandTotal+' / 24'],['النسبة المئوية',data.percentage+'%']].forEach(([name,value])=>{const c=span(grid,'div',name,'result');span(c,'b',value);});const cls=data.percentage>=85?'good':data.percentage>=70?'medium':'low';span(r,'div',data.classification,'classification '+cls);}
  function render(){
    $('message').hidden=true;$('evaluationCard').hidden=false;$('stageTitle').textContent=names[data.step];
    const stepIndex=STAGES.indexOf(data.step);
    document.querySelectorAll('.step').forEach((el,i)=>el.classList.add(i<stepIndex?'done':i===stepIndex?'active':'inactive'));
    [['اسم المعلم',data.teacherName],['المادة التعليمية',data.subject],['المرحلة التعليمية',data.stage],['شهر التقييم',data.month],['اسم المنسق',data.coordinatorName],['مشرف المرحلة',data.stageSupervisorName],['حالة التقييم',data.status]].forEach(([k,v])=>row($('basicInfo'),k,v));
    if(data.step!=='coordinator'&&data.coordinatorNotes)row($('basicInfo'),'ملاحظات المنسق',data.coordinatorNotes);
    if(['educationalSupervisor','hr'].includes(data.step)&&data.stageSupervisorNotes)row($('basicInfo'),'ملاحظات مشرف المرحلة',data.stageSupervisorNotes);
    if(data.step==='hr'){
      if(data.improvementPoints)row($('basicInfo'),'نقاط التحسين',data.improvementPoints);
      row($('basicInfo'),'يحتاج متابعة',data.needsFollowUp);
      row($('basicInfo'),'الإجراء التالي',data.nextAction);
      if(data.educationalSupervisorNotes)row($('basicInfo'),'ملاحظات المشرف التربوي',data.educationalSupervisorNotes);
    }
    if(data.step==='coordinator'){makeCriteria(COORDINATOR_CRITERIA,'c');textarea('coordinatorNotes','ملاحظات المنسق');}
    else if(data.step==='stageSupervisor'){makeCriteria(STAGE_CRITERIA,'s');textarea('stageSupervisorNotes','ملاحظات مشرف المرحلة');}
    else if(data.step==='educationalSupervisor'){
      displayResults();textarea('improvementPoints','نقاط التحسين المطلوبة');select('needsFollowUp','هل يحتاج المعلم إلى متابعة؟',['نعم','لا']);select('nextAction','الإجراء التالي',['لا إجراء إضافي','متابعة تربوية','زيارة صفية','اجتماع مع المعلم','خطة تحسين فردية','تدريب وتطوير مهني','إحالة إلى الإدارة']);textarea('educationalSupervisorNotes','ملاحظات المشرف التربوي');
    }else if(data.step==='hr'){displayResults();textarea('hrNotes','ملاحظات الموارد البشرية');}
    $('submitBtn').textContent=data.step==='hr'?'حفظ الملاحظات وإغلاق التقييم':'حفظ التقييم وإرساله إلى المرحلة التالية';
  }
  async function api(path,options){const r=await fetch('https://jinan-teacher-evaluations.s-hallak-school.workers.dev/api/teacher/'+path,{cache:'no-store',...options});let body;try{body=await r.json();}catch{throw Error('استجابة غير صالحة من الخادم');}if(!r.ok)throw Error(body.error||'فشل الاتصال بالخادم');return body;}
  async function load(){
    if(!id||!token){error('رابط التقييم غير مكتمل. افتح الرابط الذي أُرسل إلى بريدك الإلكتروني.');return;}
    try{const response=await api('public?'+new URLSearchParams({id,token}));data=response.evaluation;render();}catch(e){error(e.message);}
  }
  $('stageForm').addEventListener('submit',async event=>{
    event.preventDefault();if(!data)return;
    $('submitBtn').disabled=true;error('جارٍ حفظ التقييم والتحقق من المرحلة...');$('message').hidden=false;
    const form=Object.fromEntries(new FormData(event.currentTarget));
    try{
      const result=await api('submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,token,form})});
      $('evaluationCard').hidden=true;
      error(result.completed?'تم إغلاق تقييم المعلم وأرشفته بنجاح.':result.emailSent?'تم حفظ التقييم بنجاح وإرسال رابط الاستكمال إلى المسؤول التالي.':'تم حفظ التقييم بنجاح، لكن تعذر إرسال البريد إلى المسؤول التالي. يُرجى إبلاغ الإدارة لإعادة إرسال الرابط.',result.emailSent?'success':'');
      history.replaceState({},'',location.pathname); // Remove spent capability from visible URL.
    }catch(e){error(e.message);$('submitBtn').disabled=false;}
  });
  load();
})();
