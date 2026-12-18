/**
 * Regex PII scrubber for free-text survey answers (English + Traditional Chinese, Hong Kong formats).
 * Runs before anything is stored or sent to an LLM.
 */

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
// HKID e.g. A123456(7), AB987654(A), A1234567
const HKID = /\b[A-Z]{1,2}\d{6}\s?(?:\(\s?[0-9A]\s?\)|[0-9A])/gi;
// HK phone: optional +852 / 852, 8 digits starting 2-9, optional space/dash in the middle
const HK_PHONE = /(?:\+?852[\s-]?)?(?<!\d)[2-9]\d{3}[\s-]?\d{4}(?!\d)/g;
// Generic international phone numbers (at least 8 digits)
const INTL_PHONE = /\+\d{1,3}[\s-]?(?:\(?\d+\)?[\s-]?){2,}\d+/g;
const URL_WITH_HANDLE = /(?:wa\.me|t\.me|instagram\.com|facebook\.com)\/[\w.]+/gi;

// English names: titles, "my name is X", relation + Name, and given + surname
const EN_TITLE_WORDS = "will|would|can|could|should|shall|may|might|must|is|are|was|were|be|am|has|have|had|do|does|did|and|or|but|the|a|an|of|to|in|on|at|for|with|from|by|as|that|this|these|those|he|she|it|we|they|i|you|me|him|her|us|them|my|your|his|its|our|their|not|no|so|if|then|when|who|whom|which|what|why|how|pray|prayed|prays|praying|lead|leads|leading|visit|visits|visited|said|says|say|told|asked|gave|went|came|go|goes|come|comes|wants|want|needs|need|feels|feel";
const EN_TITLE_NAME = new RegExp(
  `\\b(Mr|Mrs|Ms|Miss|Dr|Pastor|Rev|Brother|Sister|Bro|Sis|Auntie|Uncle)\\.?\\s+(?!(?:${EN_TITLE_WORDS})\\b)[A-Za-z][a-z]+(?:\\s+(?!(?:${EN_TITLE_WORDS})\\b)[A-Za-z][a-z]+)?`,
  "gi",
);
const EN_INTRO_NAME = /\b(my name is|i am called|i'm called|call me|name's)\s+([A-Za-z][a-z]+(?:\s+[A-Za-z][a-z]+)?)/gi;
const EN_RELATION_NAME =
  /\b(my|our)\s+(wife|husband|son|daughter|friend|boss|colleague|mum|mom|dad|father|mother|brother|sister|boyfriend|girlfriend|partner|cousin|grandma|grandpa|neighbour|neighbor)\s+[A-Z][a-z]+/gi;
const EN_NAME_STOPWORDS = new Set([
  "The","This","That","These","Those","There","Then","They","Their","Them",
  "Please","Thank","Thanks","God","Lord","Jesus","Christ","Holy","Spirit","Bible","Church","Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday",
  "January","February","March","April","May","June","July","August","September","October","November","December",
  "I","We","He","She","It","You","My","Our","Your","His","Her","Its","In","On","At","For","And","But","Or","So","If","When","While","After","Before","Because","Dear","Hi","Hello","Also","Just","Still","Not","No","Yes","Amen",
  "Pastor","Reverend","Brother","Sister","Doctor","Uncle","Auntie","Mr","Mrs","Ms","Dr",
  "Good","Morning","Evening","Night","To","With","From","By","As","Do","Does","Did","Have","Has","Had","Will","Would","Can","Could","Should","Shall","May","Might","Must","Am","Is","Are","Was","Were","Be","Being","Been","Serve","Serves","Serving","Hong","Kong","China","Chinese","English","Cantonese","Traditional","New","Old","Testament","Open","Up","Small","Group","Care","Study","Season","Spring","Summer","Autumn","Winter","Work","Family","Friends","Pray","Prayer","Today","Tomorrow","Yesterday",
]);
const EN_FULL_NAME = /\b([A-Z][a-z]{1,})\s+([A-Z][a-z]{1,})\b/g;

// Chinese names
const ZH_SURNAMES =
  "陳李張黃何林梁劉吳郭王鄭謝羅曾周蔡許朱馮葉潘彭蘇呂盧袁蔣楊胡鄧余趙鍾徐孫馬高溫江麥莫譚歐方唐韓姚區石文伍麥嚴";
const ZH_HONORIFIC = "先生|小姐|太太|女士|姊妹|姐妹|弟兄|牧師|傳道|姑娘|老師|醫生|伯伯|姨姨|婆婆|伯母";
const ZH_SURNAME_NAME = new RegExp(`[${ZH_SURNAMES}][\\u4e00-\\u9fff]{0,2}(?=${ZH_HONORIFIC})`, "g");
const ZH_INTRO_NAME = /(我叫|我的名字是|名叫|叫做|我係)\s*[\u4e00-\u9fff]{2,3}/g;
const ZH_VERB =
  "會|來|去|說|話|講|問|答|想|要|有|是|在|同|與|和|幫|叫|做|返|搵|睇|食|買|走|坐|企|住|玩|學|教|唱|祈|禱|讀|寫|打|開|關|送|收|拎|帶|等|見|聽|知|覺|信|愛|怕|喊|笑|病|痛|死|生|老|細|大|好|壞|多|少|快|慢|早|晚|傾|鐘意|鍾意|覺得|諗|忙|累|開心|唔開心|嚟|黎|佢|他|她";
const ZH_VERB_PREFIX =
  "同埋|同|跟|見到|見|搵到|搵|叫|請|幫|問候|問|關心|探訪|探|陪同|陪|通知|約咗|約|等緊|等|係|有|認識|鍾意|愛|信|支持|安慰|鼓勵|多謝|感謝|讚|話";
const ZH_VERB_NAME = new RegExp(`(${ZH_VERB_PREFIX})([${ZH_SURNAMES}][\\u4e00-\\u9fff]{1,2}?)(?=${ZH_VERB}|[，。,.！？、\\s]|$)`, "g");
const ZH_AH_NAME = new RegExp(`阿[\\u4e00-\\u9fff]{1,2}?(?=${ZH_VERB}|[，。,.\s]|$)`, "g");

export interface ScrubResult {
  text: string;
  redactions: number;
}

export function scrubPII(input: string): ScrubResult {
  let redactions = 0;
  const rep = (label: string) => () => {
    redactions++;
    return label;
  };
  let text = input ?? "";
  text = text.replace(EMAIL, rep("[email]"));
  text = text.replace(URL_WITH_HANDLE, rep("[contact]"));
  text = text.replace(HKID, rep("[id]"));
  text = text.replace(INTL_PHONE, rep("[phone]"));
  text = text.replace(HK_PHONE, rep("[phone]"));
  text = text.replace(EN_INTRO_NAME, (m, intro: string, name: string) => {
    const first = name.split(" ")[0];
    if (EN_NAME_STOPWORDS.has(first[0].toUpperCase() + first.slice(1))) return m;
    redactions++;
    return `${intro} [name]`;
  });
  text = text.replace(EN_TITLE_NAME, (_m, title: string) => {
    redactions++;
    return `${title} [name]`;
  });
  text = text.replace(EN_RELATION_NAME, (_m, my: string, rel: string) => {
    redactions++;
    return `${my} ${rel} [name]`;
  });
  text = text.replace(EN_FULL_NAME, (m, first: string, second: string) => {
    if (EN_NAME_STOPWORDS.has(first) || EN_NAME_STOPWORDS.has(second)) return m;
    redactions++;
    return "[name]";
  });
  text = text.replace(ZH_INTRO_NAME, (_m, intro: string) => {
    redactions++;
    return `${intro}[姓名]`;
  });
  text = text.replace(ZH_SURNAME_NAME, rep("[姓名]"));
  text = text.replace(ZH_VERB_NAME, (_m, verb: string) => {
    redactions++;
    return `${verb}[姓名]`;
  });
  text = text.replace(ZH_AH_NAME, rep("[姓名]"));
  return { text, redactions };
}

/** Keyword fallback for the crisis classifier (used when no LLM is available, and as a safety net). */
const CRISIS_PATTERNS: RegExp[] = [
  /\bsuicid/i,
  /\bkill(ing)?\s+my\s*self\b/i,
  /\bend(ing)?\s+(it\s+all|my\s+life)\b/i,
  /\b(self[-\s]?harm|hurt(ing)?\s+myself|cut(ting)?\s+myself)\b/i,
  /\b(don'?t|do not)\s+want\s+to\s+(live|be alive|wake up)\b/i,
  /\bno\s+reason\s+to\s+live\b/i,
  /\b(he|she|they)\s+(hits?|beats?)\s+me\b/i,
  /自殺|輕生|想死|唔想生存|不想活|唔想活|自殘|傷害自己|結束生命|了結自己|家暴|被打/,
];

export function keywordCrisis(text: string): boolean {
  return CRISIS_PATTERNS.some((p) => p.test(text ?? ""));
}
