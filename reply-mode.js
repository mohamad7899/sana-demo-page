// Presentation belongs to a single turn. A reference can point to an existing
// answer or a specific visual without requesting a new search.
export function normalize(value) {
  return String(value || '').normalize('NFKC').toLowerCase()
    .replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[ً-ْـ]/g,'')
    .replace(/[\u200c\u200d،؛؟?!.,:«»"()[\]]/g,' ')
    .replace(/(توضیحات|عکسش?|فیلمش?|متنش?|فرمولش?)(رو|را)(?=\s|$)/g,'$1 $2')
    .replace(/(فرمول|متن|فیلم|عکس|تصویر|ویدیو|ویدئو|توضیح)(بده|بگو|بفرست|بنویس)(?=\s|$)/g,'$1 $2')
    .replace(/متنشک(?=\s|$)/g,'متنش').replace(/\s+/g,' ').trim();
}

const picture=/(?:^| )(?:عکس(?:ها|ی|ش|ا|اش|شو|شم|اشو|هاش|هاشو)?|تصویر(?:ش|شو|شم|ی|ها)?|تصاویر(?:ش|شو)?|فوتو|images?|photos?|pictures?)(?= |$)/;
const movie=/(?:^| )(?:فیلم(?:ی|ش|شو|شم|ا|ها|هاش|هاشو)?|وید[یئ]و(?:ی|ش|شو|ها|شم)?|کلیپ(?:ش|شو|ی|ها)?|هایلایت|خلاصه (?:بازی|دیدار|مسابقه)|videos?|clips?|highlights?)(?= |$)/;
const send=/(?:^| )(?:بفرست(?:ی|ید)?|بد[هی]|بذار|بزار|نشون(?:م)? بده|نشان(?:م)? بده|نمایش بده|پخش کن|ببینم|بیار|بدهید|می ?خوا[هم]|ارسال|پیدا کن|show|send|play|watch|find)(?= |$)/;
const explain=/(?:توضیح(?:ات)?(?:ش|شو|اش|م|و)?(?: رو| را)? (?:بده|بدی|بگو|میخوام|بنویس)|توضیح(?:ش|ات)?$|تحلیل(?:ش|شو)?|بررسی کن|تشریح کن|شرح بده|تفسیر کن|نظرت|نظر بده|چی می ?بینی|چی نوشته|چی نشون|چه خبره|چیکار می ?کن|چی کار می ?کن|explain|describe|analy[sz]e)/;
const reference=/(?:^| )(?:این|همین|اون|همون|آن|قبلی|بالایی|فعلی|اولی|دومی|سومی|چهارمی|صحنه|دربارش|درباره اش|راجع بهش|در موردش|توضیحش|تحلیلش|this|that|previous)(?= |$)/;
const readAloud=/(?:^| )(?:بگو|بخون(?:ش)?|بخوان(?:ش)?|صوتی|با صدا|با صدات|بلند بخون|شفاهی|حرف بزن|صحبت کن|صداش[وم]?|speak|aloud|read out)(?= |$)/;
const transcription=/^(?:(?:بابا|داداش|سانا|نه|لطفا|خب|پس|حالا|فقط|همون|همین|هم|و|این|اون|جواب(?:ت|ش|تو|شو)?|پاسخ(?:ت|ش|تو|شو)?|قبلی|آخری|رو|را|برام|به من|کامل|به صورت|به شکل|متن(?:ی|ش|شو|شم|شک|و)?|نوشته|کتبی|بده|بفرست|ارسال کن|بنویس(?:ش)?|تایپ کن|نمایش بده|بگو|بخون(?:ش)?|صوتی|دیگه|write it|text|please)(?: |$))+$/;
const justExplain=/^(?:(?:سانا|حالا|خب|لطفا|پس|داداش|بابا|این|همین|همون|اون|اونو|اینو|درباره|در مورد|راجع بهش|در موردش|دربارش|درباره اش|رو|را|بیشتر|بهم|برام|کامل|دقیق|ساده|هم|و|یه|یک|توضیح(?:ات)?(?:ش|شو|و)?|بده|بگو|بنویس|متن(?:ی|ش|شم|شو)?|فقط|صوتی|با صدا|با صدات|تحلیل(?:ش|شو)?|کن|explain|it|describe)(?: |$))+$/;

export function readRequest(value,force='') {
  const s=normalize(value);
  const formula=/(?:^| )(?:فرمول(?:ها|ش|شو|شم|شون|و|ی)?|فرمل|فورمول|معادله(?:ش|شو)?|formula|equation)(?= |$)/.test(s)
    && !/فرمول (?:یک|۱|1|وان)(?: مسابقه| ماشین| خودرو| گرند| راننده|$)|فرمول (?:یعنی چی|چیست|چیه)$|بدون فرمول|فرمول (?:نمی ?خوام|نویسی)/.test(s);
  const refers=reference.test(s);
  const explanation=explain.test(s) || /(?:^| )(?:توضیح|توضیحات|شرح|تحلیل)(?: |$)/.test(s) && /بده|بگو|بنویس|کن/.test(s);
  const aboutText=/(?:این|همین|اون|همون|درباره|راجع به|در مورد) (?:متن|نوشته|فرمول|معادله)|(?:متن|فرمول|معادله) (?:قبلی|بالا)|متن(?: رو| را)? توضیح/.test(s);
  const noVoice=/حرف نزن|نخون|نگو(?: |$)|صدا نمی ?خوام|صوتی نده|بدون صدا|بی صدا|فقط (?:متن|بنویس|کتبی|تایپ|فرمول)|text only/.test(s);
  const noText=/ننویس|متن (?:نمی ?خوام|نده|لازم نیست)|بدون متن|فقط (?:صوتی|با صدا|بگو|حرف بزن)|voice only/.test(s);
  const writing=!noText && (/بنویس|بنويس|تایپ کن|کتبی|نوشتاری|متنی(?: |$)|به صورت متن|به شکل متن|جواب متنی|written|write it|text only/.test(s)
    || /(?:^| )(?:متن(?:ش|شو|شم|و)?|تکست)(?: (?:رو|را|هم|برام|به من|لطفا|فقط))* (?:بده|بدی|بفرست|بیار|ارسال کن|می ?خوام|نشون|بذار|بزار|بدهید)/.test(s)
    || /(?:^| )(?:یه|یک) متن |^متن (?:برای|درباره|راجع به) |(?:^| )(?:متنش[مو]?|هم متن|و متن|با متن)$/.test(s)
    || /^(?:(?:فقط|هم|خب|حالا|بابا|لطفا) )*(?:متن|متنش|متنشو|تکست|text)$/.test(s));
  const spoken=readAloud.test(s);
  const previous=(writing||spoken) && (transcription.test(s)||/^(?:بابا )?بنویس (?:همش|هی|چرا) /.test(s)||/^(?:همون|هر) چی گفتی (?:رو )?بنویس/.test(s));
  const formulaRef=formula && explanation && (refers ||
    /(?:^| )(?:فرمول|معادله)(?:ش|شو|و)?(?: رو| را)? (?:توضیح|شرح|تشریح|تحلیل)/.test(s) ||
    /(?:توضیح بده|توضیح می ?دی|شرح بده|تحلیل کن) (?:فرمول|معادله)(?:ش|شو|و)?(?: رو| را)?$/.test(s));
  // “Explain this text/formula” names the input, not a request for more text.
  const formulaOutput=formula&&!formulaRef;
  const text=!noText && (writing || formulaOutput || noVoice);
  const alsoWritten=/(?:هم|و|با) (?:متن|بنویس)|متنشم|متن(?:ش|شو)?(?: رو| را)? هم/.test(s);
  const voice=!noVoice && (!text || spoken || (explanation && (formulaOutput || alsoWritten)));
  let kind=force || (movie.test(s)?'video':picture.test(s)?'image':'');
  if(!kind && /(?:پخش کن|نشون بده|ببینم|نمایش بده|بفرست)/.test(s) && /گل |گلش|صحنه|مسابقه/.test(s))kind='video';
  if(!force && /(?:عکس|تصویر|فیلم|کلیپ|وید[یئ]و)(?: رو)? (?:نفرست|نمی ?خوام|پخش نکن|نشون نده)|بدون (?:عکس|فیلم|تصویر)/.test(s))kind='';
  const visualWords=/(?:این|همین|اون|همون) (?:عکس|تصویر|فیلم|کلیپ|وید[یئ]و|صحنه)|(?:عکس|فیلم|تصویر|وید[یئ]و) (?:اول|دوم|سوم|چهارم|قبلی|فعلی)|(?:درباره|در مورد|راجع به) (?:عکس|فیلم|تصویر|وید[یئ]و)|صحنه/.test(s);
  const searchCommand=s.replace(/متن(?:شو|شم|ش)?(?: رو| را)?(?: هم)? (?:بفرست|ارسال کن|بده|نشون بده)/g,'');
  const show=!!force || /بفرست|ارسال|پخش کن|نشونم? بده|نشانم? بده|نمایش بده|بیار|ببینم|پیدا کن|بذار|بزار|show|send|play/.test(searchCommand) ||
    /(?:عکس|تصویر|فیلم|کلیپ|وید[یئ]و)(?:ش|شو|شم)?(?: رو| را)? (?:هم )?بده/.test(s);
  const current=!force && !show && !aboutText && (visualWords || !!kind && explanation
    || /^(?:اولی|دومی|سومی|چهارمی)/.test(s));
  const follow=!kind && !aboutText && !formula && !previous && (justExplain.test(s) && (explanation||spoken) || /^(?:اینو|اونو|این|این یکی) (?:چیه|چی هست|چی میگه)|^(?:چی می ?بینی|نظرت چیه|چی نوشته|توضیح بده|تحلیلش کن)$/.test(s));
  const factual=/نتیجه|چند چند|چند شد|گل ?زن|کی گل زد|چه کسی|چرا |چطور |چطوری|چیست|کیه|چی هست|بهم بگو|scorers?|score/.test(s);
  const mediaQuestion=factual||/چیه|چگونه|معنی|فرق|چی میشه|فیلم برداری|چی می ?دونی|تعریف|چطور|نقد |چی می ?دانی|تفاوت|یعنی/.test(s);
  const requestMedia=!!kind&&!current&&(show||send.test(s)||/هایلایت|خلاصه (?:بازی|دیدار)/.test(s)||(!mediaQuestion&&s.length<65));
  const ordinal=['اول','دوم','سوم','چهارم'].findIndex(n=>new RegExp('(?:^| )'+n+'ی?(?: |$)').test(s));
  return {kind,current,follow,requestMedia,previous,formula:formulaOutput,aboutText,formulaRef,
    text,voice,explanation,ordinal,factual,spoken,writing,
    mediaOnly:!!force||(!explanation&&!spoken&&!writing&&!formulaOutput&&!factual),
    ambiguous:!!kind&&!requestMedia&&!current || /(?:نشون|پخش کن|نمایش بده|ببینم|تصویری|ویدیو|صحنه|مکتوب|نوشتار|تایپ|رابطه ریاضی|نوشته شده|یادداشت کن|دستور محاسبه)/.test(s)};
}

// Only fall back to a public topic when the planner is offline. A bare “عکسش”
// should inherit the last subject rather than search for a Persian command.
export function mediaTerms(value) {
  return normalize(value)
    .replace(/(?:^| )(?:عکس(?:ها|ی|ش|ا|اش|شو|شم|اشو|هاش|هاشو)?|تصویر(?:ش|شو|شم|ی|ها)?|تصاویر|فیلم(?:ی|ش|شو|شم|ها|هاش|هاشو)?|وید[یئ]و(?:ی|ش|شو|ها|شم)?|کلیپ(?:ش|شو|ی|ها)?|هایلایت|فرمول(?:ش|شو)?|معادله|photo|picture|image|video|clip)(?= |$)/g,' ')
    .replace(/(?:^| )(?:به من|بهم|برام|برای من|لطفا|یه دونه|یک دونه|می ?خوام|نشونم? بده|نشانم? بده|نمایش بده|پیدا کن|پخش کن|پخش|بیار|بده|بفرست|ارسال کن|نشون|نشان|ببینم|لینک|ازش|در مورد|درباره|حالا|توضیحش? بده|توضیح|تحلیل کن|بگو|بنویس|متن(?:شم|شو|ش)?|کیه|چیه|چیست|همون|همین|هم|فقط|دیگه|قبلی|این|اون|آن|از|رو|را|یک|یه|بابا|سانا|داداش|و|show|give|send|me|please|watch|play|of|the|a|an)(?= |$)/g,' ')
    .replace(/\s+/g,' ').trim();
}
