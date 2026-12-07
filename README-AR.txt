تحديث Super Admin — ثانوية الجنان

1) استبدل index.html و firebase-bridge.js في مستودع GitHub بالملفين المرفقين.
2) أنشئ حساب بريد وكلمة مرور في Firebase Authentication، ثم أنشئ users/{UID} في Firestore بالقيم:
   role: super_admin (string)
   active: true (boolean)
   department: "" (string)
3) قواعد Firestore الحالية يجب تعديلها للسماح لدور super_admin بالقراءة والكتابة اللازمة. لا تستبدل القواعد كاملة دون مراجعة قواعدك الحالية.
   مثال دالة ضمن rules_version = '2':
   function isSuperAdmin() { return request.auth != null && exists(/databases/$(database)/documents/users/$(request.auth.uid)) && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.active == true && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'super_admin'; }
   ثم أضف isSuperAdmin() إلى شروط السماح المناسبة في المجموعات المعنية. لا تفتح الوصول للعامة.
4) يجب حماية users/{UID}: لا تسمح للمستخدم بمنح نفسه دور super_admin. منح هذا الدور يتم من Firebase Console بواسطة مالك المشروع الموثوق فقط.
5) ملاحظة: تبديل الدور في أعلى الصفحة هو تبديل للواجهة فقط، ويبقى الدور الحقيقي super_admin في Firebase؛ سجلات updatedBy تحتفظ بالـ UID الحقيقي.
6) Cloudflare Worker الحالي قد يتطلب تعديل تحقق director إن أردت استخدام الذكاء الاصطناعي بحساب Super Admin.
7) اختبر على نسخة احتياطية أولاً، خاصةً نماذج التقارير وأذونات البيانات الحساسة.
