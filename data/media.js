/* بيانات استوديو التعلّم.
   لكل دورة: دروس (فيديو) وبودكاست (صوت). أضف عناصر داخل lessons أو podcast.items.

   مثال على درس:
   { id:'amazing-l1', title:'عنوان الدرس', duration:'12:30', description:'سطر واحد يشرح الدرس',
     type:'youtube', src:'رابط الفيديو أو معرّفه', poster:'' , status:'ready' }

   type: youtube | vimeo | file (mp4 أو mp3 داخل content/media/) | embed (رابط iframe مثل Spotify)
   status: ready (جاهز) أو soon (يظهر «قريبًا» ولا يُشغَّل)
   transcript (اختياري): نص ما يُقال في الدرس أو الحلقة؛ إن أُضيف صار البحث يصل إلى ما داخل المحتوى
   للفيديو الطويل استخدم يوتيوب (غير مدرج) بدل رفع الملف إلى المستودع. */
window.AR=window.AR||{};
AR.media={paths:[
 {id:'amazing',title:'أميزنق',subtitle:'دروس تدريبية يتبعها بودكاست أميزنق',
  lessons:[
   {id:'amazing-l1',title:'الدرس الأول: رحلة العناية بالجسم',duration:'02:00',description:'أربع خطوات: نظّف، قشّر، رطّب، عطّر.',
    type:'file',src:'content/media/amazing-l1.mp4',poster:'content/media/amazing-l1.webp',status:'ready'},
   {id:'amazing-l2',title:'الدرس الثاني: حقيبة أميزنق',duration:'03:00',description:'التشكيلات الخمس والمبرد ومقشر القدم والعدسات والمحلول.',
    type:'file',src:'content/media/amazing-l2.mp4',poster:'content/media/amazing-l2.webp',status:'ready'}],
  podcast:{title:'أميزنق',items:[
   {id:'amazing-p1',title:'ملخص أميزنق',duration:'04:19',description:'',
    type:'file',src:'content/media/amazing-podcast-summary.mp3',status:'ready'}]}},
 {id:'perfume-course',title:'الدورة التدريبية للعطور',subtitle:'الدرس التدريبي وبجانبه بودكاست عالم العطور',
  lessons:[
   {id:'perfumes-l1',title:'الدرس الأول: تعريف العطر والهرم العطري',duration:'01:54',description:'ما هو العطر، وأنواعه حسب تركيز الزيت.',
    type:'file',src:'content/media/perfumes-l1.mp4',poster:'content/media/perfumes-l1.webp',status:'ready'}],
  podcast:{title:'عالم العطور',items:[
   {id:'perfumes-p1',title:'الحلقة الأولى',duration:'03:30',description:'تعريف العطر والهرم العطري',
    type:'file',src:'content/media/perfumes-podcast-1.mp3',status:'ready'}]}},
 {id:'sales-secrets',title:'أسرار عالم المبيعات',subtitle:'دروس مبيعات يرافقها بودكاست أسرار عالم المبيعات',
  lessons:[
   {id:'sales-l1',title:'متوسط الفاتورة ـ عدد القطع',duration:'11:49',description:'لماذا متوسط الفاتورة مهم؟ وطريقان لرفعه: زيادة عدد القطع ورفع سعر القطعة.',
    type:'file',src:'content/media/sales-l1.mp4',poster:'content/media/sales-l1.webp',status:'ready'}],
  podcast:{title:'أسرار عالم المبيعات',items:[
   {id:'sales-p1',title:'متوسط الفاتورة',duration:'06:01',description:'',
    type:'file',src:'content/media/sales-podcast-1.m4a',status:'ready'}]}}
]};
