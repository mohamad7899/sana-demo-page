// Presentation belongs to a single turn. A reference can point to an existing
// answer or a specific visual without requesting a new search.
export function normalize(value) {
  return String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[ً-ْـٔ]/g,'')
    .replace(/[\u200c\u200d،؛؟?!.,:«»"()[\]]/g,' ')
    .replace(/(توضیحات|عکسش?|فیلمش?|متنش?|فرمولش?)(رو|را)(?=\s|$)/g,'$1 $2')
    .replace(/(فرمول|متن|فیلم|عکس|تصویر|ویدیو|ویدئو|توضیح)(بده|بگو|بفرست|بنویس)(?=\s|$)/g,'$1 $2')
    .replace(/دیفرانسل(?=\s|$)/g,'دیفرانسیل').replace(/متنشک(?=\s|$)/g,'متنش').replace(/\s+/g,' ').trim();
}

const picture=/(?:^| )(?:عکس(?:ها|ی|ش|ا|اش|شو|شم|اشو|هاش|هاشو)?|تصویر(?:ش|شو|شم|ی|ها)?|تصاویر(?:ش|شو)?|فوتو|images?|photos?|pictures?)(?= |$)/;
const movie=/(?:^| )(?:فیلم(?:ی|ش|شو|شم|ا|ها|هاش|هاشو)?|وید[یئ]و(?:ی|ش|شو|ها|شم)?|کلیپ(?:ش|شو|ی|ها)?|هایلایت|خلاصه (?:بازی|دیدار|مسابقه)|videos?|clips?|highlights?)(?= |$)/;
const send=/(?:^| )(?:بفرست(?:ی|ید)?|بد[هی]|بذار|بزار|نشون(?:م)? بده|نشان(?:م)? بده|نمایش بده|پخش کن|ببینم|بیار|بدهید|می ?خوا[هم]|ارسال|پیدا کن|show|send|play|watch|find)(?= |$)/;
const explain=/(?:توضیح(?:ات)?(?:ش|شو|اش|م|و)?(?: رو| را)? (?:بده|بدی|بگو|میخوام|بنویس)|توضیح(?:ش|ات)?$|تحلیل(?:ش|شو)?|بررسی کن|تشریح کن|شرح بده|تفسیر کن|نظرت|نظر بده|چی می ?بینی|چی نوشته|چی نشون|چه خبره|چیکار می ?کن|چی کار می ?کن|explain|describe|analy[sz]e)/;
const reference=/(?:^| )(?:این|همین|اون|همون|آن|قبلی|بالایی|فعلی|اولی|دومی|سومی|چهارمی|صحنه|دربارش|درباره اش|راجع بهش|در موردش|توضیحش|تحلیلش|this|that|previous)(?= |$)/;
const readAloud=/(?:^| )(?:بگو|بخون(?:ش)?|بخوان(?:ش)?|صوتی|با صدا|با صدات|بلند بخون|شفاهی|حرف بزن|صحبت کن|صداش[وم]?|speak|aloud|read out)(?= |$)/;
const transcription=/^(?:(?:بابا|داداش|سانا|نه|لطفا|خب|پس|حالا|فقط|همون|همین|هم|و|این|اون|جواب(?:ت|ش|تو|شو)?|پاسخ(?:ت|ش|تو|شو)?|قبلی|آخری|رو|را|برام|به من|کامل|به صورت|به شکل|متن(?:ی|ش|شو|شم|شک|و)?|نوشته|کتبی|بده|بفرست|ارسال کن|بنویس(?:ش)?|تایپ کن|نمایش بده|بگو|بخون(?:ش)?|صوتی|دیگه|write it|text|please)(?: |$))+$/;
const justExplain=/^(?:(?:سانا|حالا|خب|لطفا|پس|داداش|بابا|این|همین|همون|اون|اونو|اینو|درباره|در مورد|راجع بهش|در موردش|دربارش|درباره اش|رو|را|بیشتر|بهم|برام|کامل|دقیق|ساده|هم|و|یه|یک|توضیح(?:ات)?(?:ش|شو|و)?|بده|بگو|بنویس|متن(?:ی|ش|شم|شو)?|فقط|صوتی|با صدا|با صدات|تحلیل(?:ش|شو)?|کن|explain|it|describe)(?: |$))+$/;

// Quoted commands belong to the input. Only a separate delivery clause after
// the source can change the default mode of a colon-delimited translation.
const delivery=/^(?:لطفا )?(?:فقط )?(?:(?:(?:متن|ترجمه|خلاصه|بازنویسی|جواب|پاسخ|نتیجه)(?:ش|شو| اش)?(?: رو| را)? )?(?:(?:به صورت )?(?:کتبی|صوتی|متنی|با صدا|بدون صدا) )?(?:بنویس|بگو|بفرست|بده|بخون|تایپ کن|ارسال کن)|متن|کتبی|صوتی|بدون صدا|هم بگو هم بنویس|هم بنویس هم بگو)$/;
function deliveryAfter(source){
  const trimmed=source.trim().replace(/[،؛.؟?!\s]+$/u,'');
  const clause=/(?:[،؛.؟?!\n]+[ \t]*|(?<=نقل)\s+|\s+(?=فقط (?:متن|کتبی|صوتی)|هم بگو هم بنویس|بدون صدا))([^،؛.؟?!\n]{1,84})$/u.exec(trimmed);
  if(!clause||!trimmed.slice(0,clause.index).trim())return '';
  const end=normalize(clause[1]);
  return delivery.test(end)?' '+end:'';
}

function instructionOf(value){
  const raw=String(value||'');
  const outer=raw.replace(/«[^»]*»|“[^”]*”|"[^"]*"/gu,' نقل ');
  const textTask=/(?:ترجمه|بازنویسی|خلاصه کن|رسمی کن|ویرایش کن|(?:شکل|صورت|لحن|نگارش|معادل|بیان|نمونه|نسخه) (?:رسمی|غیر ?رسمی|محاوره ای|ادبی|گفتاری|نوشتاری|عامیانه)|به (?:انگلیسی|فارسی|عربی|فرانسوی|آلمانی)|معنی|معنای|واژه|کلمه|جمله با|منظور از|از بین نقل|(?:در|توی|تو|از) (?:جمله|عبارت|متن|فهرست|لیست) نقل|(?:روی|تو) (?:بلیت|تابلو|برگه) نوشته نقل|(?:متن|نوشته|جمله|عبارت).*توضیح بده|translate|rewrite|summarize)/i;
  const split=outer.search(/[:：\n]/);
  const head=normalize(split>0?outer.slice(0,split):outer);
  const supplied=split>0&&outer.slice(split+1).trim()&&textTask.test(head);
  if(supplied){
    return {s:head+' نقل'+deliveryAfter(outer.slice(split+1)),inline:true};
  }
  const extraction=/(?:^| )(?:توی|تو|در|از) نقل(?: |$)/.test(head)&&/چه کسی|کی |کدوم|کدام|فعل|رنگ|صفت|مکان|فاعل/.test(head);
  if(raw!==outer&&(textTask.test(head)||extraction))return {s:normalize(outer),inline:true};
  return {s:normalize(raw),inline:false};
}

// "تفاوت عکس و فیلم" is a subject. "این فیلم رو توضیح بده" selects an
// existing item. Leave explicit fetch requests and media buttons intact.
const selectedMedia=/(?:^| )(?:این|همین|اون|همون|آن) (?:عکس|فیلم|وید[یئ]و|تصویر|کلیپ)(?: |$)|(?:عکس|فیلم|تصویر|وید[یئ]و)(?:ش|شو|شم| (?:اول|دوم|سوم|چهارم|پنجم|قبلی|فعلی))(?= |$)/;
function asksAboutMedia(s){
  if(/(?:^| )(?:عکس العمل|فیلم برداری|فیلم سازی|عکس برداری)(?: |$)/.test(s)&&!/(?:بفرست|پخش کن)/.test(s))return true;
  if(/(?:^| )(?:بفرست|ارسال کن|نشونم? بده|نشانم? بده|پخش کن|بیار|ببینم|پیدا کن|بذار|بزار|می ?خوام|show|send|play|watch)(?= |$)/.test(s))return false;
  if(/(?:اسم|نام|عنوان|خلاصه داستان|موضوع|محصول چه سالی|مدت زمان) (?:این )?(?:فیلم|کلیپ|وید[یئ]و)/.test(s))return true;
  return /(?:معنی|معنای|تعریف|منظور از|چیست|چیه|یعنی|کدام|کدوم|تفاوت|فرق |فرقی|چرا|چطور|چگونه|چه کسی|کی ساخت|کارگردان|بازیگر|نویسنده|تاریخچه|انگلیسی|ترجمه|بنویس|جمله با|در یک جمله|توی یک جمله)/.test(s);
}

export function readRequest(value,force='') {
  const {s,inline}=instructionOf(value);
  const calculation=/(?:مشتق|دیفرانسیل) (?:تابع |عبارت )?.*(?:\bx\b|ایکس|[xyf][=²0-9^]|[= ]\s*x)/.test(s)&&!/مفهوم|چرا|تعریف|فرق|تفاوت|یعنی/.test(s);
  const aboutFormulaWord=/(?:معنی|معنای|تعریف|مفهوم) (?:واژه |کلمه )?(?:فرمول|معادله)(?: |$)|(?:فرق|تفاوت) (?:بین )?(?:فرمول و معادله|معادله و فرمول)|(?:فرمول|معادله) (?:یعنی چه|یعنی چی|چیست|چیه)(?= |$)|فرمول (?:یک|۱|1|وان) (?:چیه|چیست|یعنی|کی|کجاست|چطور|چرا|ورزش|کدوم|چه سالی|برای چی|تاریخچه)(?= |$)/.test(s);
  const formula=!inline&&!aboutFormulaWord&&(calculation||/(?:^| )(?:فرمول(?:ها|های|ش|شو|شم|شون|و|ی)?|فرمل|فورمول|معادله(?:ش|شو)?|formula|equation)(?= |$)/.test(s))
    && !/فرمول (?:یک|۱|1|وان)(?: مسابقه| ماشین| خودرو| گرند| راننده|$)|فرمول (?:یعنی چی|چیست|چیه)$|بدون فرمول|فرمول (?:نمی ?خوام|نویسی)/.test(s);
  const refers=reference.test(s);
  const explanation=explain.test(s) || /(?:^| )(?:توضیح|توضیحات|شرح|تحلیل)(?: |$)/.test(s) && /بده|بگو|بنویس|کن/.test(s);
  const aboutText=!inline&&/(?:این|همین|اون|همون|درباره|راجع به|در مورد) (?:متن|نوشته|فرمول|معادله)|(?:متن|فرمول|معادله) (?:قبلی|بالا)|متن(?: رو| را)? توضیح/.test(s);
  const noVoice=/حرف نزن|نخون|نگو(?: |$)|صدا نمی ?خوام|صوتی نده|بدون صدا|بی صدا|فقط (?:متن|بنویس|کتبی|تایپ|فرمول)|text only/.test(s);
  const noText=/ننویس|متن (?:نمی ?خوام|نده|لازم نیست)|بدون متن|فقط (?:صوتی|با صدا|بگو|حرف بزن)|voice only/.test(s);
  const writing=!noText && (/بنویس|بنويس|تایپ کن|کتبی|نوشتاری|متنی(?: |$)|به صورت متن|به شکل متن|جواب متنی|written|write it|text only/.test(s)
    || /(?:^| )(?:متن(?:ش|شو|شم|و)?|تکست)(?: (?:رو|را|هم|برام|به من|لطفا|فقط))* (?:بده|بدی|بفرست|بیار|ارسال کن|می ?خوام|نشون|بذار|بزار|بدهید)/.test(s)
    || /(?:^| )(?:یه|یک) متن |^متن (?:برای|درباره|راجع به) |(?:^| )(?:متنش[مو]?|هم متن|و متن|با متن)$/.test(s)
    || /^(?:(?:فقط|هم|خب|حالا|بابا|لطفا) )*(?:متن|متنش|متنشو|تکست|text)$/.test(s));
  const spoken=readAloud.test(s);
  const previous=!inline&&(writing||spoken) && (transcription.test(s)||/^(?:بابا )?بنویس (?:همش|هی|چرا) /.test(s)||/^(?:همون|هر) چی گفتی (?:رو )?بنویس/.test(s));
  const formulaRef=formula && explanation && (refers ||
    /(?:^| )(?:فرمول|معادله)(?:ش|شو|و)?(?: رو| را)? (?:توضیح|شرح|تشریح|تحلیل)/.test(s) ||
    /(?:توضیح بده|توضیح می ?دی|شرح بده|تحلیل کن) (?:فرمول|معادله)(?:ش|شو|و)?(?: رو| را)?$/.test(s));
  // “Explain this text/formula” names the input, not a request for more text.
  const formulaOutput=formula&&!formulaRef;
  const text=!noText && (writing || formulaOutput || noVoice);
  const alsoWritten=/(?:هم|و|با) (?:متن|بنویس)|متنشم|متن(?:ش|شو)?(?: رو| را)? هم/.test(s);
  const voice=!noVoice && (!text || spoken || (explanation && (formulaOutput || alsoWritten)));
  const textOnly=/(?:^| )(?:فقط (?:متن|متنی|کتبی|نوشتاری|بنویس|تایپ)|به صورت متن|به شکل متن|text only)(?= |$)/.test(s);
  const mediaWord=picture.test(s)||movie.test(s);
  const subject=!force&&(inline||(!aboutText&&!selectedMedia.test(s)&&
    (textOnly||(mediaWord&&asksAboutMedia(s)))));
  let kind=force || (movie.test(s)?'video':picture.test(s)?'image':'');
  if(!kind && /(?:پخش کن|نشون بده|ببینم|نمایش بده|بفرست)/.test(s) && /گل |گلش|صحنه|مسابقه/.test(s))kind='video';
  if(!force && /(?:عکس|تصویر|فیلم|کلیپ|وید[یئ]و)(?: رو)? (?:نفرست|نمی ?خوام|پخش نکن|نشون نده)|بدون (?:عکس|فیلم|تصویر)/.test(s))kind='';
  if(subject)kind='';
  const visualWords=/(?:این|همین|اون|همون) (?:عکس|تصویر|فیلم|کلیپ|وید[یئ]و|صحنه)|(?:عکس|فیلم|تصویر|وید[یئ]و) (?:اول|دوم|سوم|چهارم|قبلی|فعلی)|(?:درباره|در مورد|راجع به) (?:عکس|فیلم|تصویر|وید[یئ]و)|صحنه/.test(s);
  const searchCommand=s.replace(/متن(?:شو|شم|ش)?(?: رو| را)?(?: هم)? (?:بفرست|ارسال کن|بده|نشون بده)/g,'');
  const show=!!force || /بفرست|ارسال|پخش کن|نشونم? بده|نشانم? بده|نمایش بده|بیار|ببینم|پیدا کن|بذار|بزار|show|send|play/.test(searchCommand) ||
    /(?:عکس|تصویر|فیلم|کلیپ|وید[یئ]و)(?:ش|شو|شم)?(?: رو| را)? (?:هم )?بده/.test(s);
  const current=!subject && !force && !show && !aboutText && (visualWords || !!kind && explanation
    || /^(?:اولی|دومی|سومی|چهارمی)(?:شو|ش|و)?(?: |$)/.test(s));
  const elaboration=/^(?:(?:خب|حالا|لطفا|اینو|همینو|همین رو|اون رو|این رو|برام|یه|یک|با|عددی|ساده|ساده تر|ساده ترش|کوتاه|خلاصه|کامل|بیشتر|مفصل|دقیق|دقیق تر|مرحله به مرحله|جزئیات|مثال|دیگه|هم|و|متنش|متن|رو|را|توضیح|بده|بگو|بزن|بیار|کن|بنویس)(?: |$))+$/.test(s)&&/مثال|ساده تر|خلاصه|مرحله به مرحله|بیشتر|مفصل|توضیح|جزئیات/.test(s);
  const follow=!inline && !kind && !aboutText && !formula && !previous && (elaboration||justExplain.test(s) && (explanation||spoken) || /^(?:اینو|اونو|این|این یکی) (?:چیه|چی هست|چی میگه)|^(?:چی می ?بینی|نظرت چیه|چی نوشته|توضیح بده|تحلیلش کن)$/.test(s));
  const factual=/نتیجه|چند چند|چند شد|گل ?زن|کی گل زد|چه کسی|چرا |چطور |چطوری|چیست|کیه|چی هست|بهم بگو|scorers?|score/.test(s);
  const mediaQuestion=factual||/چیه|چگونه|معنی|فرق|چی میشه|فیلم برداری|چی می ?دونی|تعریف|چطور|نقد |چی می ?دانی|تفاوت|یعنی/.test(s);
  const requestMedia=!!kind&&!current&&(show||send.test(s)||/هایلایت|خلاصه (?:بازی|دیدار)/.test(s)||(!mediaQuestion&&s.length<65));
  const ordinal=['اول','دوم','سوم','چهارم','پنجم'].findIndex((n,i)=>new RegExp('(?:^| )'+n+'ی?(?:ش|شو|و)?(?: |$)|(?:شماره|فرمول|عکس|مورد) ['+(i+1)+'۱۲۳۴۵'.charAt(i)+'](?: |$)').test(s));
  const drawing=!force&&!textOnly&&!inline&&!movie.test(s)&&!/عکس واقعی|تصویر واقعی|عکس از|رسم نکن|نکش|بدون نمودار|به شکل (?:متن|کتبی|صوتی|نوشتاری)/.test(s)&&
    (/(?:^| )(?:نمودار|شکل|دیاگرام|طرح)(?:ش|شو|شم|و)?(?: |$)/.test(s)&&/(?:بکش|(?:^| )رسم(?= |$)|نشون|بده|بیار|بفرست|نمایش|می ?خوام|^نمودار(?:ش|شو)?$|^نمودار (?:تابع |[xy]))/.test(s)&&!explanation||
      /(?:عکس|تصویر) (?:خود |همین |این )?(?:فرمول|معادله|نمودار)/.test(s)&&show);
  const aboutDrawing=/(?:این |همین |اون |^)(?:نمودار|شکل|دیاگرام)(?:ش|شو|و)?(?: |$)/.test(s)&&!drawing&&(explanation||/چیه|چی میگه|چرا|یعنی/.test(s));
  return {kind,current,inline,follow,requestMedia,previous,formula:formulaOutput,aboutText,formulaRef,
    text,voice,explanation,ordinal,factual,spoken,writing,drawing,aboutDrawing,
    mediaOnly:!!force||(!explanation&&!spoken&&!writing&&!formulaOutput&&!factual),
    ambiguous:!subject&&(!!kind&&!requestMedia&&!current || /(?:نشون|پخش کن|نمایش بده|ببینم|تصویری|ویدیو|صحنه|مکتوب|نوشتار|تایپ|رابطه ریاضی|نوشته شده|یادداشت کن|دستور محاسبه)/.test(s))};
}

// Only fall back to a public topic when the planner is offline. A bare “عکسش”
// should inherit the last subject rather than search for a Persian command.
export function mediaTerms(value) {
  return normalize(value)
    .replace(/(?:^| )(?:عکس(?:ها|ی|ش|ا|اش|شو|شم|اشو|هاش|هاشو)?|تصویر(?:ش|شو|شم|ی|ها)?|تصاویر|فیلم(?:ی|ش|شو|شم|ها|هاش|هاشو)?|وید[یئ]و(?:ی|ش|شو|ها|شم)?|کلیپ(?:ش|شو|ی|ها)?|هایلایت|فرمول(?:ش|شو)?|معادله|photo|picture|image|video|clip)(?= |$)/g,' ')
    .replace(/(?:^| )(?:به من|بهم|برام|برای من|لطفا|یه دونه|یک دونه|می ?خوام|نشونم? بده|نشانم? بده|نمایش بده|پیدا کن|پخش کن|پخش|بیار|بده|بفرست|ارسال کن|نشون|نشان|ببینم|لینک|ازش|در مورد|درباره|حالا|توضیحش? بده|توضیح|تحلیل کن|بگو|بنویس|متن(?:شم|شو|ش)?|کیه|چیه|چیست|همون|همین|هم|فقط|دیگه|قبلی|این|اون|آن|از|رو|را|یک|یه|بابا|سانا|داداش|و|show|give|send|me|please|watch|play|of|the|a|an)(?= |$)/g,' ')
    .trim().replace(/^(?:(?:آموزشی|مرتبط|دربارش|در موردش|براش|بهش|همین موضوع|همون موضوع|این موضوع|درباره اش|برای|راجع بهش|مربوط به|در این مورد|اونم)(?: |$))+$/,'')
    .replace(/\s+/g,' ').trim();
}
