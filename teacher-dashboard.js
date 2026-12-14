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
// Verified against the November 2026 PDF source text. Display fallback only.
const VERIFIED_PDF_META={
 'NOV26-013332e156d1c74cd771':{teacherName:'هند المصري',subject:'اللغة العربية'},
 'NOV26-146dea083bc3600dad93':{teacherName:'آلاء الزعبي',subject:'اللغة العربية'},
 'NOV26-ae8f8ed618788e831e1f':{teacherName:'بشرى حلبي',subject:'اللغة العربية'},
 'NOV26-f599f56b732fcc506e9d':{teacherName:'Rayan Rifai',subject:'اللغة الإنكليزية'},
 'NOV26-3b7ff5a850ddb8b3834b':{teacherName:'Nawal Hassan',subject:'اللغة الإنكليزية'},
 'NOV26-bbd5320b4fc7b2b82c9e':{teacherName:'آلاء رضوان',subject:'اللغة العربية'}
};
const PDF_VISUAL_PATCH={"NOV26-bbd5320b4fc7b2b82c9e": {"sourceFile": "تقييم شهري - آلاء رضوان-1.pdf", "teacherName": "آلاء رضوان", "subject": "اللغة العربية", "stage": "الروضات", "monthOriginal": "تشرين الثاني", "coordinatorName": "رحمة كبارة", "stageSupervisorName": "ماجدة حداد", "coordinatorCriteria": [{"criterion": "الالتزام بالخطة السنوية للمادة", "score": 2}, {"criterion": "الالتزام بالتحضير اليومي وفق النموذج المعتمد وإرسال المفكرات", "score": 2}, {"criterion": "توحيد أدوات التقويم", "score": 2}, {"criterion": "تحليل نتائج المتعلمين", "score": 2}, {"criterion": "التعاون المهني مع الزملاء وإجراء الزيارات التبادلية", "score": 1}, {"criterion": "تنفيذ توصيات الشهر السابق", "score": 2}], "stageCriteria": [{"criterion": "الالتزام بالحضور واستلام الحصص", "score": 2}, {"criterion": "إدارة الصف والانضباط", "score": 2}, {"criterion": "حل المشاكل السلوكية ومتابعتها", "score": 2}, {"criterion": "الالتزام بالتعاميم والأنظمة", "score": 2}, {"criterion": "الالتزام ببرامج المناوبة وبالدور المنوط به بحسب البرنامج", "score": 2}, {"criterion": "تنظيم المتعلمين عند الاصطفاف الصباحي والفرص والانصراف", "score": 2}], "coordinatorTotalOriginal": 11, "stageTotalOriginal": 12, "coordinatorTotalCalculated": 11, "stageTotalCalculated": 12, "calculatedTotal": 23, "calculatedPercentage": 95.83, "coordinatorNotes": "تتميز المعلمة بالكفاءة العالية والقدرة على إيصال المعلومات بأسلوب واضح ومبسط. تحرص على التطوير المهني المستمر ومواكبة الأساليب التعليمية الحديثة.", "stageNotes": "هادئة تتمتع بكفاءة عالية وطريقة مبسطة في إيصال المعلومات تضبط الصف بشكل رائع أداؤها ممتاز ومتعاونة جدا", "pedagogicalAnalysis": [["أبرز جوانب التحسن", "-"], ["جوانب بحاجة متابعة", "-"]], "pedagogicalNotes": "لا ملاحظات", "paperNextAction": "لا إجراء", "paperApprovalDate": "", "reviewFlags": [], "pdfVisualReviewed": true}, "NOV26-ae8f8ed618788e831e1f": {"sourceFile": "تقييم شهري - بشرى حلبي-1.pdf", "teacherName": "بشرى حلبي", "subject": "اللغة العربية", "stage": "الروضات", "monthOriginal": "تشرين الثاني", "coordinatorName": "رحمة كبارة", "stageSupervisorName": "ماجدة حداد", "coordinatorCriteria": [{"criterion": "الالتزام بالخطة السنوية للمادة", "score": 2}, {"criterion": "الالتزام بالتحضير اليومي وفق النموذج المعتمد وإرسال المفكرات", "score": 2}, {"criterion": "توحيد أدوات التقويم", "score": 2}, {"criterion": "تحليل نتائج المتعلمين", "score": 2}, {"criterion": "التعاون المهني مع الزملاء وإجراء الزيارات التبادلية", "score": 1}, {"criterion": "تنفيذ توصيات الشهر السابق", "score": 2}], "stageCriteria": [{"criterion": "الالتزام بالحضور واستلام الحصص", "score": 2}, {"criterion": "إدارة الصف والانضباط", "score": 2}, {"criterion": "حل المشاكل السلوكية ومتابعتها", "score": 2}, {"criterion": "الالتزام بالتعاميم والأنظمة", "score": 2}, {"criterion": "الالتزام ببرامج المناوبة وبالدور المنوط به بحسب البرنامج", "score": 1}, {"criterion": "تنظيم المتعلمين عند الاصطفاف الصباحي والفرص والانصراف", "score": 2}], "coordinatorTotalOriginal": 11, "stageTotalOriginal": 12, "coordinatorTotalCalculated": 11, "stageTotalCalculated": 11, "calculatedTotal": 22, "calculatedPercentage": 91.67, "coordinatorNotes": "تتصف بالصبر والمرونة والقدرة على التعامل مع المواقف المختلفة. تخلق بيئة تعليمية آمنة وإيجابية ومحفزة على التعلم. تحتاج متابعة في تكثيف الاستراتيجيات.", "stageNotes": "تعالج سلوكيات المتعلمين وتنمي القيم فيهم وصبورة", "pedagogicalAnalysis": [["أبرز جوانب التحسن", "-"], ["جوانب بحاجة متابعة", "التكثيف من استراتيجيات التعلم النشط"]], "pedagogicalNotes": "متابعة من المنسقة وتقديم تغذية راجعة", "paperNextAction": "لا إجراء", "paperApprovalDate": "", "reviewFlags": ["اختلاف مجموع مشرف المرحلة: المكتوب 12، المحسوب 11؛ يحتاج اعتماداً."], "pdfVisualReviewed": true}, "NOV26-f599f56b732fcc506e9d": {"sourceFile": "تقييم شهري - ريان-1.pdf", "teacherName": "Rayan Rifai", "subject": "اللغة الإنكليزية", "stage": "الروضات", "monthOriginal": "November", "coordinatorName": "Nermine Khalaf", "stageSupervisorName": "Majida haddad", "coordinatorCriteria": [{"criterion": "الالتزام بالخطة السنوية للمادة", "score": 2}, {"criterion": "الالتزام بالتحضير اليومي وفق النموذج المعتمد وإرسال المفكرات", "score": 2}, {"criterion": "توحيد أدوات التقويم", "score": 2}, {"criterion": "تحليل نتائج المتعلمين", "score": 1.5}, {"criterion": "التعاون المهني مع الزملاء وإجراء الزيارات التبادلية", "score": 2}, {"criterion": "تنفيذ توصيات الشهر السابق", "score": 1.5}], "stageCriteria": [{"criterion": "الالتزام بالحضور واستلام الحصص", "score": 0}, {"criterion": "إدارة الصف والانضباط", "score": 2}, {"criterion": "حل المشاكل السلوكية ومتابعتها", "score": 1.5}, {"criterion": "الالتزام بالتعاميم والأنظمة", "score": 1.5}, {"criterion": "الالتزام ببرامج المناوبة وبالدور المنوط به بحسب البرنامج", "score": 1}, {"criterion": "تنظيم المتعلمين عند الاصطفاف الصباحي والفرص والانصراف", "score": 1}], "coordinatorTotalOriginal": 11.0, "stageTotalOriginal": 7, "coordinatorTotalCalculated": 11.0, "stageTotalCalculated": 7.0, "calculatedTotal": 18.0, "calculatedPercentage": 75.0, "coordinatorNotes": "تتميز المعلمة بنشاطها وحرصها على تنفيذ العديد من الأنشطة الحسية والتفاعلية التي تساعد التلاميذ على اكتساب الحروف والأرقام وترسيخها بطريقة ممتعة وفعالة. كما تولي اهتمامًا خاصًا بمتابعة التلاميذ الضعفاء وتقديم الدعم اللازم لهم لتحسين مستواهم التعليمي. وتتمتع بقدرة جيدة على إدارة الصف وضبطه، مما يساهم في توفير بيئة تعليمية منظمة ومحفزة على التعلم والمشاركة.", "stageNotes": "تتأخر صباحا وعند الانصراف تتأخر في النزول تطلب إذن للخروج من الصف باستمرار. تضبط بشكل كامل وعطاؤها جيد", "pedagogicalAnalysis": [["أبرز جوانب التحسن", "-"], ["جوانب بحاجة متابعة", "الالتزام بالمهام الإدارية"]], "pedagogicalNotes": "لا ملاحظات تربوية - تحتاج إلى متابعة دقيقة في الأمور الإدارية من قبل الموارد البشرية", "paperNextAction": "إدراج ضمن خطة دعم فردية", "paperApprovalDate": "22/10/26", "reviewFlags": [], "pdfVisualReviewed": true}, "NOV26-3b7ff5a850ddb8b3834b": {"sourceFile": "تقييم شهري - نوال الحسن-1.pdf", "teacherName": "Nawal Hassan", "subject": "اللغة الإنكليزية", "stage": "الروضات", "monthOriginal": "November", "coordinatorName": "Nermine Khalaf", "stageSupervisorName": "Majida haddad", "coordinatorCriteria": [{"criterion": "الالتزام بالخطة السنوية للمادة", "score": 2}, {"criterion": "الالتزام بالتحضير اليومي وفق النموذج المعتمد وإرسال المفكرات", "score": 2}, {"criterion": "توحيد أدوات التقويم", "score": 2}, {"criterion": "تحليل نتائج المتعلمين", "score": 2}, {"criterion": "التعاون المهني مع الزملاء وإجراء الزيارات التبادلية", "score": 2}, {"criterion": "تنفيذ توصيات الشهر السابق", "score": 1}], "stageCriteria": [{"criterion": "الالتزام بالحضور واستلام الحصص", "score": 2}, {"criterion": "إدارة الصف والانضباط", "score": 2}, {"criterion": "حل المشاكل السلوكية ومتابعتها", "score": 2}, {"criterion": "الالتزام بالتعاميم والأنظمة", "score": 2}, {"criterion": "الالتزام ببرامج المناوبة وبالدور المنوط به بحسب البرنامج", "score": 2}, {"criterion": "تنظيم المتعلمين عند الاصطفاف الصباحي والفرص والانصراف", "score": 2}], "coordinatorTotalOriginal": 11, "stageTotalOriginal": 12, "coordinatorTotalCalculated": 11, "stageTotalCalculated": 12, "calculatedTotal": 23, "calculatedPercentage": 95.83, "coordinatorNotes": "تتميز المعلمة بالنشاط والالتزام في أداء مهامها التربوية، وتحرص على تنفيذ جميع الأنشطة المطلوبة منها بكفاءة واهتمام. كما تتمتع بمهارات تنظيمية عالية وقدرة مميزة على إدارة الصف وضبطه، مما يساهم في توفير بيئة تعليمية منظمة ومحفزة للتعلم. وتظهر تعاونًا مستمرًا واستعدادًا لتقديم المساعدة عند الحاجة، بالإضافة إلى اهتمامها بمتابعة التلاميذ المقصرين والضعفاء أكاديميًا، والعمل على تحسين مستواهم من خلال الدعم والمتابعة المستمرة. كما تلتزم بالخطة الدراسية المقررة والتوزيع الزمني لمحتوى الكتب، وتحرص على إنجاز الدروس ضمن المواعيد المحددة. وتحقق نتائج تعليمية متميزة مع التلاميذ، مما يعكس كفاءتها المهنية وجهودها المستمرة وتفانيها في العمل", "stageNotes": "مميزة في أدائها حريصة في إتقان عملها متعاونة مع الجميع عندها أسلوب في إيصال المعلومات مع ضبط للصف. نشاطاتها متميزة في كل صفوفها عندها اندفاعية وحب لعملها", "pedagogicalAnalysis": [["أبرز جوانب التحسن", "-"], ["جوانب بحاجة متابعة", "-"]], "pedagogicalNotes": "لا ملاحظات - تقييم ممتاز", "paperNextAction": "لا إجراء", "paperApprovalDate": "22/10/26", "reviewFlags": [], "pdfVisualReviewed": true}, "NOV26-013332e156d1c74cd771": {"sourceFile": "تقييم شهري- هند المصري-1.pdf", "teacherName": "هند المصري", "subject": "اللغة العربية", "stage": "الروضات", "monthOriginal": "تشرين الثاني", "coordinatorName": "رحمة كبارة", "stageSupervisorName": "ماجدة حداد", "coordinatorCriteria": [{"criterion": "الالتزام بالخطة السنوية للمادة", "score": 2}, {"criterion": "الالتزام بالتحضير اليومي وفق النموذج المعتمد وإرسال المفكرات", "score": 2}, {"criterion": "توحيد أدوات التقويم", "score": 2}, {"criterion": "تحليل نتائج المتعلمين", "score": 2}, {"criterion": "التعاون المهني مع الزملاء وإجراء الزيارات التبادلية", "score": 1}, {"criterion": "تنفيذ توصيات الشهر السابق", "score": 2}], "stageCriteria": [{"criterion": "الالتزام بالحضور واستلام الحصص", "score": 1.5}, {"criterion": "إدارة الصف والانضباط", "score": 2}, {"criterion": "حل المشاكل السلوكية ومتابعتها", "score": 2}, {"criterion": "الالتزام بالتعاميم والأنظمة", "score": 2}, {"criterion": "الالتزام ببرامج المناوبة وبالدور المنوط به بحسب البرنامج", "score": 1}, {"criterion": "تنظيم المتعلمين عند الاصطفاف الصباحي والفرص والانصراف", "score": 2}], "coordinatorTotalOriginal": 11, "stageTotalOriginal": 10.5, "coordinatorTotalCalculated": 11, "stageTotalCalculated": 10.5, "calculatedTotal": 21.5, "calculatedPercentage": 89.58, "coordinatorNotes": "تتميز المعلمة بالكفاءة العالية والقدرة على إيصال المعلومات بأسلوب واضح ومبسط. تحرص على تنويع استراتيجيات التدريس بما يتناسب مع احتياجات المتعلمين.", "stageNotes": "منظمة ومرتبة في صفوفها مندفعة في تنفيذ النشاطات التي تميزها عن غيرها لا يوجد فوضى في حصصها مما يخلق بيئة تعليمية جيدة.", "pedagogicalAnalysis": [["أبرز جوانب التحسن", "-"], ["جوانب بحاجة متابعة", "-"]], "pedagogicalNotes": "لا ملاحظات", "paperNextAction": "لا إجراء", "paperApprovalDate": "", "reviewFlags": [], "pdfVisualReviewed": true}, "NOV26-146dea083bc3600dad93": {"sourceFile": "نسخ تقييم شهري - آلاء الزعبي-1.pdf", "teacherName": "آلاء الزعبي", "subject": "اللغة العربية", "stage": "الروضات", "monthOriginal": "تشرين الثاني", "coordinatorName": "رحمة كبارة", "stageSupervisorName": "ماجدة حداد", "coordinatorCriteria": [{"criterion": "الالتزام بالخطة السنوية للمادة", "score": 2}, {"criterion": "الالتزام بالتحضير اليومي وفق النموذج المعتمد وإرسال المفكرات", "score": 2}, {"criterion": "توحيد أدوات التقويم", "score": 2}, {"criterion": "تحليل نتائج المتعلمين", "score": 1}, {"criterion": "التعاون المهني مع الزملاء وإجراء الزيارات التبادلية", "score": 1}, {"criterion": "تنفيذ توصيات الشهر السابق", "score": 2}], "stageCriteria": [{"criterion": "الالتزام بالحضور واستلام الحصص", "score": 2}, {"criterion": "إدارة الصف والانضباط", "score": 1}, {"criterion": "حل المشاكل السلوكية ومتابعتها", "score": 1}, {"criterion": "الالتزام بالتعاميم والأنظمة", "score": 2}, {"criterion": "الالتزام ببرامج المناوبة وبالدور المنوط به بحسب البرنامج", "score": 2}, {"criterion": "تنظيم المتعلمين عند الاصطفاف الصباحي والفرص والانصراف", "score": 1}], "coordinatorTotalOriginal": 10, "stageTotalOriginal": 9, "coordinatorTotalCalculated": 10, "stageTotalCalculated": 9, "calculatedTotal": 19, "calculatedPercentage": 79.17, "coordinatorNotes": "تلتزم بالخطة التعليمية وتحرص على تحقيق الأهداف التربوية. تستخدم أساليب تعليمية محفزة تشجع على المشاركة والتفاعل. تحتاج متابعة في ضبط الصف أثناء سرد القصة + مطلوب منها الاستمرار في تنمية المهارات المهنية والتربوية", "stageNotes": "تلتزم بالمطلوب متعاونة ولكن إدارة الصف بحاجة إلى تحسين حتى تتمكن من إيصال المعلومات.", "pedagogicalAnalysis": [["أبرز جوانب التحسن", "-"], ["جوانب بحاجة متابعة", "إدارة الصف"]], "pedagogicalNotes": "ضرورة الالتحاق بدورات تدريبية عن الأنشطة الصفية التربوية وعن الإدارة الصفية", "paperNextAction": "", "paperApprovalDate": "", "reviewFlags": [], "pdfVisualReviewed": true}};
function applyPdfVisual(r){
 const v=PDF_VISUAL_PATCH[r?.id];if(!v||!isArchive(r)||r.sourceFile!==v.sourceFile||r.month!=='2026-11'||r.pdfVisualReviewed)return r;
 const next={...r,...v};
 if(r.metadataReviewedAt)for(const k of ['teacherName','subject','stage','coordinatorName','stageSupervisorName'])if(r[k])next[k]=r[k];
 return next;
}
function isPdf(r){return r?.sourceType==='pdf'||/\.pdf$/i.test(r?.sourceFile||'');}
function verifiedPdf(r){return isArchive(r)&&isPdf(r)?VERIFIED_PDF_META[r.id]:undefined;}
function displayName(r){
 return r?.teacherName||verifiedPdf(r)?.teacherName||((isArchive(r)&&isPdf(r))?nameFromFilename(r.sourceFile):'')||'اسم غير محدد';
}
function isInvalidPdfField(r,key){
 if(!isArchive(r)||!isPdf(r)||r.metadataReviewedAt)return false;
 const v=String(r[key]||'');
 return (key==='subject'&&/المعلم\s+اسم|اسم\s+المعلم/.test(v)) ||
 (key==='stage'&&/المرحلة\s+مشرف|المنسق/.test(v)) ||
 (key==='coordinatorName'&&/المنسق\s+تقييم/.test(v));
}
// Canonical subject labels; preserve unknown labels and multi-subject assignments.
const SUBJECT_GROUPS=[
 ['اللغة العربية','عربي','عربية','لغة عربية','لغةة عربية','اللغة العربية وآدابها','Arabic','Arabe'],
 ['اللغة الإنكليزية','انجليزي','انكليزي','إنجليزية','إنكليزية','لغة انجليزية','لغة انكليزية','اللغة الإنجليزية','English','Anglais','Eng'],
 ['اللغة الفرنسية','فرنسي','فرنسية','لغة فرنسية','Frs','Fr','French','Français','Francais'],
 ['الرياضيات','رياضيات','Math','Maths','Mathematics','Mathématiques','Mathematiques','math (level 1)','Msths'],
 ['العلوم','علوم','Science','Sciences','ساينس','سيانس'],
 ['الفيزياء','فيزياء','Physics','Physique'],['الكيمياء','كيمياء','Chemistry','Chimie'],
 ['علم الأحياء','أحياء','علم الاحياء','Biology','Biologie','SVT'],
 ['المعلوماتية','معلوماتية','Informatique','Computer Science','ICT','IT'],
 ['التكنولوجيا','تكنولوجيا','Technology','Technologie'],
 ['التاريخ','تاريخ','History','Histoire'],['الجغرافيا','جغرافيا','Geography','Géographie'],
 ['التربية الوطنية','تربية وطنية','Civics','Education civique'],
 ['التربية الدينية','تربية دينية','Religion','Religious Education','دين'],
 ['القرآن الكريم','قرآن','قرآن كريم','Quran','Coran'],['القيم','قيم','Values'],
 ['التربية الرياضية','رياضة','تربية رياضية','Sport','Sports','PE','EPS','P.E.','E.P.S.','Physical Education','Education physique','Éducation physique et sportive','تربية بدنية','التربية البدنية','التربية البدنية والرياضية','سبورت'],
 ['التربية الفنية','فنون','فن','تربية فنية','Art','Arts'],
 ['الاقتصاد','اقتصاد','Economics','Economie','eco'],['علم الاجتماع','اجتماع','Sociology','Sociologie','socio'],
 ['الفلسفة','فلسفة','Philosophy','Philosophie'],['جميع المواد','جميع المواد الدراسية','All subjects']
];
// Pedagogical display order only; no changes to stored evaluations or scores.
const SUBJECT_CATEGORIES=[
 ['اللغات',['اللغة العربية','اللغة الإنكليزية','اللغة الفرنسية']],
 ['المواد العلمية',['الرياضيات','العلوم','الفيزياء','الكيمياء','علم الأحياء']],
 ['المواد التقنية',['المعلوماتية','التكنولوجيا']],
 ['المواد الإنسانية والاجتماعية',['التاريخ','الجغرافيا','التربية الوطنية','الاقتصاد','علم الاجتماع','الفلسفة']],
 ['المواد الدينية والقيمية',['التربية الدينية','القرآن الكريم','القيم']],
 ['المواد الرياضية والفنية',['التربية الرياضية','التربية الفنية']],
 ['أخرى',['جميع المواد']]
];
const SUBJECT_ORDER=SUBJECT_CATEGORIES.flatMap(([,labels])=>labels);
const subjectRanks=new Map(SUBJECT_ORDER.map((label,i)=>[label,i]));
function subjectRank(label){return subjectRanks.get(label)??SUBJECT_ORDER.length;}
function compareSubjects(a,b){return subjectRank(a)-subjectRank(b)||String(a).localeCompare(String(b),'ar');}
function rowSubject(r){return subjectParts(field(r,'subject')).sort(compareSubjects)[0]||'';}
function subjectKey(v){return String(v??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/ـ/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').toLowerCase().trim().replace(/\s+/g,' ');}
const subjectAliases=new Map(SUBJECT_GROUPS.flatMap(([label,...aliases])=>[label,...aliases].map(v=>[subjectKey(v),label])));
function subjectParts(value){
 const raw=String(value??'').trim().replace(/[.،,;؛]+$/g,'');if(!raw)return [];
 const whole=subjectAliases.get(subjectKey(raw));if(whole)return [whole];
 const parts=raw.replace(/تربية دينية\s+(?:و\s*)?قرآن/g,'تربية دينية، قرآن').split(/\s*(?:[،,;؛/+&.]|\s+و\s+|\s+and\s+|\s+et\s+)\s*/i).map(v=>v.trim()).filter(Boolean);
 return [...new Set(parts.map(v=>subjectAliases.get(subjectKey(v))||v))];
}
function normalizeSubject(v){return subjectParts(v).sort(compareSubjects).join('، ');}

function field(r,key){const raw=isInvalidPdfField(r,key)?'':r[key];const v=String(raw??'').trim()?raw:verifiedPdf(r)?.[key];return key==='subject'?normalizeSubject(v):v;}
function reviewNeeded(r){return isArchive(r)&&flags(r).length>0;}
function valueOrDash(v){return v===null||v===undefined||v===''?'—':String(v);}
function numText(v){return typeof v==='number'&&Number.isFinite(v)?String(v):valueOrDash(v);}
const filterFields={year:'academicYear',month:'month',subject:'subject',stage:'stage',coordinator:'coordinatorName',supervisor:'stageSupervisorName'};
function filterValue(r,id){return field(r,filterFields[id])||'';}
function setOptions(id,values){
  const select=$(id),old=select.value;select.replaceChildren();select.add(new Option(id==='subject'?'جميع المواد':'الجميع',''));
  const unique=[...new Set(values.filter(v=>v!=null&&String(v).trim()))];
  if(id==='subject'){
    unique.sort(compareSubjects).forEach(v=>select.add(new Option(v,v)));
  }else unique.sort((a,b)=>String(a).localeCompare(String(b),'ar')).forEach(v=>select.add(new Option(v,v)));
  if([...select.options].some(o=>o.value===old))select.value=old;
}
function buildFilters(){for(const id of Object.keys(filterFields))setOptions(id,allRows.flatMap(r=>id==='subject'?subjectParts(field(r,'subject')):[filterValue(r,id)]));}
function sortRatio(r){const v=isArchive(r)?r.calculatedPercentage:r.percentage;const n=Number(v);return v==null||v===''||!Number.isFinite(n)?null:n;}
function apply(){
  const query=$('search').value.trim().toLocaleLowerCase();const type=$('recordType').value,review=$('reviewState').value;
  filtered=allRows.filter(r=>{
    if(query&&![displayName(r),r.teacherName,r.sourceFile,r.subject,field(r,'subject')].join(' ').toLocaleLowerCase().includes(query))return false;
    if(type==='archive'&&!isArchive(r)||type==='electronic'&&isArchive(r))return false;
    if(review==='needs'&&!reviewNeeded(r)||review==='clean'&&reviewNeeded(r))return false;
    return Object.keys(filterFields).every(id=>!$(id).value||(id==='subject'?subjectParts(field(r,'subject')).includes($(id).value):String(filterValue(r,id))===$(id).value));
  });
  const order=$('sort').value;
  if(order==='subject')filtered.sort((a,b)=>compareSubjects(rowSubject(a),rowSubject(b))||displayName(a).localeCompare(displayName(b),'ar'));
  else if(order==='teacher')filtered.sort((a,b)=>displayName(a).localeCompare(displayName(b),'ar'));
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
  const tbody=$('rows');tbody.replaceChildren();
  if(!filtered.length){const tr=node('tr',tbody),td=node('td',tr,'لا توجد سجلات مطابقة للبحث.');td.colSpan=7;td.style.textAlign='center';return;}
  for(const r of filtered){
    const tr=node('tr',tbody);const nameCell=node('td',tr,undefined,'col-teacher');
    node('span',nameCell,displayName(r));
    if(!r.teacherName){node('small',nameCell,verifiedPdf(r)?'اسم مستخرج من أصل PDF — غير محفوظ':'اسم مقترح من الملف — غير مدقّق');}
    if(isPdf(r))node('span',nameCell,'PDF · المصدر محفوظ','cell-sub');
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
  try{const result=await api('list');allRows=Array.isArray(result.rows)?result.rows.map(applyPdfVisual):[];buildFilters();apply();$('app').hidden=false;setBanner('تم تحميل '+allRows.length+' تقييماً. اختر «عرض التقييم» لمشاهدة التفاصيل أو إضافة التوصيات.','success');}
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
  kv(sec,[['اسم المعلم',d.teacherName||verifiedPdf(d)?.teacherName||pdf.teacherName],['المادة',field(d,'subject')||normalizeSubject(pdf.subject)],['المرحلة',field(d,'stage')||pdf.stage],['الشهر',d.month],['السنة الدراسية',d.academicYear],['المنسق',field(d,'coordinatorName')||pdf.coordinatorName],['مشرف المرحلة',d.stageSupervisorName||pdf.stageSupervisorName]]);
  if(isArchive(d)&&isPdf(d)&&!d.metadataReviewedAt&&!d.pdfVisualReviewed)warning(sec,'تنبيه: بعض حقول PDF لم تُقرأ بالترتيب الصحيح. المعروض في الخانات الفارغة اقتراح مستخرج من نص المستند أو اسمه، وليس تصحيحاً محفوظاً. راجع الأصل قبل الحفظ.');
  if(d.pdfVisualReviewed)node('p',sec,'تم تفريغ الجداول بصرياً من PDF؛ بيانات العرض المصححة لا تعني اعتماداً رسمياً.','hint');
  if(d.metadataReviewedAt)node('p',sec,'تمت مراجعة البيانات الأساسية في '+d.metadataReviewedAt,'hint');
  if(isArchive(d)){const details=node('details',sec,undefined,'source-detail');node('summary',details,'مراجعة / تصحيح البيانات الأساسية');
    const frm=node('form',details);const fields=['teacherName','subject','stage','coordinatorName','stageSupervisorName'];const labels=['اسم المعلم','المادة','المرحلة','المنسق','مشرف المرحلة'];const grid=node('div',frm,undefined,'meta-edit');
    fields.forEach((key,i)=>{const label=node('label',grid);node('span',label,labels[i]);const input=node('input',label);input.name=key;input.maxLength=200;input.value=(!field(d,key)?pdf[key]:field(d,key))||'';if(key==='subject'){input.value=normalizeSubject(input.value);input.setAttribute('list','subjectChoices');}});
    node('p',frm,'راجع المستند الأصلي قبل تعديل هذه الحقول. لن يتغير نص المصدر أو العلامات أو ملاحظات الموارد البشرية.','hint');
    const actions=node('div',frm,undefined,'form-actions'),btn=node('button',actions,'حفظ التصحيح في Firebase');btn.type='submit';
    frm.onsubmit=async ev=>{ev.preventDefault();if(!confirm('هل راجعت البيانات الجديدة مع المستند الأصلي وتريد حفظها؟'))return;btn.disabled=true;
      try{const data={id:d.id,...Object.fromEntries(new FormData(frm))};data.subject=normalizeSubject(data.subject);await api('archive-metadata',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});setBanner('تم حفظ البيانات الأساسية بعد التدقيق','success');$('detailsDialog').close();await refresh();}catch(e){alert(e.message)}finally{btn.disabled=false;}
    };
  }
}
function archiveSection(root,d,kind){
  const coordinator=kind==='coordinator',title=coordinator?'تقييم المنسق وفق النموذج الورقي':'تقييم مشرف المرحلة وفق النموذج الورقي';const sec=section(root,title),key=coordinator?'coordinator':'stage',tot=legacyTotal(d,key);
  kv(sec,[[coordinator?'المنسق':'مشرف المرحلة',coordinator?d.coordinatorName:d.stageSupervisorName],['المجموع المكتوب في الأصل',d[key+'TotalOriginalText']||tot.orig],['المجموع المحسوب للمراجعة / 12',tot.calc]]);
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
  if(d.pdfVisualReviewed){paragraph(sec,'الإجراء المحدد في المستند',d.paperNextAction||'لم يُحدد');paragraph(sec,'تاريخ اعتماد المنسق كما ورد',d.paperApprovalDate);}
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
// Expand the existing same-origin iframe without reloading it or losing Firebase auth.
let expandedFrame=null;
let readerLocks=[];
function lockScroll(el){
  if(!el||readerLocks.some(x=>x.el===el))return;
  const props=['overflow-x','overflow-y','overscroll-behavior','scrollbar-gutter'];
  readerLocks.push({el,top:el.scrollTop,left:el.scrollLeft,props:props.map(k=>[k,el.style.getPropertyValue(k),el.style.getPropertyPriority(k)])});
  el.style.setProperty('overflow-x','hidden','important');
  el.style.setProperty('overflow-y','hidden','important');
  el.style.setProperty('overscroll-behavior','none','important');
  el.style.setProperty('scrollbar-gutter','auto','important');
}
function expandReader(){
  if(readerLocks.length)return;
  lockScroll(document.documentElement);lockScroll(document.body);
  try{
    const frame=window.frameElement;if(!frame)return;
    const previous=frame.getAttribute('style');
    expandedFrame={frame,previous};
    const doc=frame.ownerDocument;
    lockScroll(doc.documentElement);lockScroll(doc.body);
    for(let el=frame.parentElement;el;el=el.parentElement){
      const css=doc.defaultView.getComputedStyle(el);
      if(/auto|scroll|overlay/.test(css.overflowY+' '+css.overflowX))lockScroll(el);
    }
    for(const [key,value] of Object.entries({position:'fixed',inset:'0',width:'100%',height:'100%',minHeight:'0',maxHeight:'none',maxWidth:'none',margin:'0',border:'0',zIndex:'2147483000',background:'#f2f6fa'}))frame.style.setProperty(key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()),value,'important');
  }catch(e){restoreReader();}
}
function restoreReader(){
  if(expandedFrame){
    const {frame,previous}=expandedFrame;expandedFrame=null;
    if(previous===null)frame.removeAttribute('style');else frame.setAttribute('style',previous);
  }
  const locks=readerLocks;readerLocks=[];
  for(const {el,props} of locks.reverse())for(const [k,v,priority] of props){if(v)el.style.setProperty(k,v,priority);else el.style.removeProperty(k);}
  for(const {el,top,left} of locks){el.scrollTop=top;el.scrollLeft=left;}
}
window.addEventListener('pagehide',restoreReader);
async function showDetails(id){
  const dialog=$('detailsDialog'),root=$('detailContent'),request=++detailRequest;
  root.replaceChildren();node('p',root,'جارٍ تحميل سجل التقييم...');$('detailsTitle').textContent='تفاصيل تقييم المعلم';$('detailsSubtitle').textContent='';
  $('detailsNav').replaceChildren();$('detailsNav').hidden=true;
  if(!dialog.open){expandReader();try{dialog.showModal();}catch(e){restoreReader();throw e;}}
  root.scrollTop=0;
  try{
    const d=applyPdfVisual((await api('detail?'+new URLSearchParams({id}))).evaluation);if(request!==detailRequest||!dialog.open)return;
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
      const nav=$('detailsNav');nav.hidden=false;
      sections[2]?.classList.add('side-evaluation');sections[3]?.classList.add('side-evaluation');
      const group=[['معلومات المعلم',0],['النتيجة',1],['تقييم المنسق',2],['تقييم المرحلة',3],['التحليل',4],['التوصيات',sections.findIndex(s=>s.querySelector('textarea'))]];
      for(const [label,index] of group){if(index<0||!sections[index])continue;const b=document.createElement('button');b.type='button';b.className='nav-pill';b.textContent=label;b.onclick=()=>root.scrollTo({top:root.scrollTop+sections[index].getBoundingClientRect().top-root.getBoundingClientRect().top-12,behavior:'smooth'});nav.appendChild(b);}
      root.scrollTop=0;
    }
  }catch(e){if(request!==detailRequest)return;root.replaceChildren();node('div',root,e.message,'banner error');}
}
$('toggleFilters').onclick=()=>{const advanced=$('advancedFilters');advanced.hidden=!advanced.hidden;$('toggleFilters').setAttribute('aria-expanded',String(!advanced.hidden));$('toggleFilters').textContent=advanced.hidden?'إظهار فلاتر إضافية':'إخفاء الفلاتر الإضافية';};
$('closeDetails').onclick=()=>{$('detailsDialog').close();detailRequest++;restoreReader();};
$('detailsDialog').addEventListener('close',()=>{detailRequest++;restoreReader();});
$('refresh').onclick=refresh;
$('reset').onclick=()=>{$('search').value='';for(const id of Object.keys(filterFields))$(id).value='';$('recordType').value='';$('reviewState').value='';$('sort').value='subject';apply();};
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
  try{const result=await api('invite',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(event.currentTarget)),subject:normalizeSubject(event.currentTarget.elements.subject.value)})});$('inviteDialog').close();event.currentTarget.reset();await refresh();setBanner(result.emailSent?'تم إنشاء التقييم وإرسال الرابط':'تم إنشاء التقييم؛ خدمة البريد غير جاهزة. احفظ الرابط من المنظومة بعد إعداد البريد.',result.emailSent?'success':'info');}
  catch(e){alert(e.message);}finally{button.disabled=false;}
};
$('print').onclick=()=>window.print();
function csvCell(value){let s=String(value??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
$('export').onclick=()=>{
  const cols=[['المعلم','teacherName'],['اسم الملف الأصلي','sourceFile'],['المادة','subject'],['المرحلة','stage'],['المنسق','coordinatorName'],['مشرف المرحلة','stageSupervisorName'],['الشهر','month'],['السنة الدراسية','academicYear'],['الحالة','status'],['العلامة المحسوبة للمراجعة','calculatedTotal'],['المراجعة','reviewFlags']];
  const data='\uFEFF'+[cols.map(c=>csvCell(c[0])).join(','),...filtered.map(r=>cols.map(([,key])=>csvCell(key==='reviewFlags'?flags(r).join('؛ '):(key==='teacherName'?displayName(r):field(r,key)))).join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='jinan-teacher-evaluations-review.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
};
for(const label of SUBJECT_ORDER)$('subjectChoices').appendChild(new Option(label,label));
for(const stage of STAGES)$('inviteStage').add(new Option(stage,stage));
for(const name of SUPERVISORS)$('inviteSupervisor').add(new Option(name,name));
const parts=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'Asia/Beirut'}).formatToParts(new Date());
$('inviteMonth').value=parts.find(p=>p.type==='year').value+'-'+parts.find(p=>p.type==='month').value;
refresh();
})();
