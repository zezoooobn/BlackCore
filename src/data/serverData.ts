export const SERVER_INFO = {
  name: 'BlackCore',
  ip: 'blackcore.playsmp.lol',
  bedrockPort: '40265',
  launchDate: '2/12/2026',
  onlinePlayers: 0,
  pingMs: 51,
  discordUrl: 'https://discord.gg/dFq5GtfXjr',
  tagline: 'أول سيرفر عربي بفكرة الـ 5 أرواح والإنعاش',
  platforms: ['Java Edition', 'Bedrock Edition', 'كراك وأصلية', 'جميع الإصدارات'],
};

export interface StoreProduct {
  id: 'vip_rank';
  name: string;
  badge: string;
  priceEgp: number;
  priceUsd: number;
  billingLabel: string;
  subtitle: string;
  perks: string[];
}

export const STORE_PRODUCTS: Record<'vip_rank', StoreProduct> = {
  vip_rank: {
    id: 'vip_rank',
    name: 'رتبة VIP',
    badge: '[VIP]',
    priceEgp: 150,
    priceUsd: 3,
    billingLabel: 'دفع مرة واحدة — مدى الحياة',
    subtitle: 'ميّز حسابك في ماينكرافت والديسكورد بخصائص VIP الكاملة',
    perks: [
      'شارة واسم [VIP] ذهبي يظهر فوق اسمك في ماينكرافت وفي الشات',
      'رتبة [VIP] تلقائياً فوق اسمك وفي رومات الديسكورد المربوطة',
      'زيادة الحد الأقصى للمنازل (/sethome) إلى 3 منازل بدلاً من 2',
      'تفعيل فوري وأوتوماتيك داخل السيرفر بعد تأكيد الدفع',
    ],
  },
};

export const PAYMENT_METHODS_INFO = [
  {
    id: 'google_pay' as const,
    title: 'Google Pay',
    subtitle: 'دفع فوري عبر جوجل باي',
    currencyLabel: '150 EGP',
  },
  {
    id: 'card' as const,
    title: 'Visa / Mastercard',
    subtitle: 'بطاقات بنكية وميزة',
    currencyLabel: '150 EGP',
  },
  {
    id: 'fawry' as const,
    title: 'فوري (Fawry)',
    subtitle: 'كود دفع من أي ماكينة فوري',
    currencyLabel: '150 EGP',
  },
  {
    id: 'wallet' as const,
    title: 'محفظة إلكترونية',
    subtitle: 'فودافون كاش / أورنج / اتصالات',
    currencyLabel: '150 EGP',
  },
  {
    id: 'paypal' as const,
    title: 'PayPal',
    subtitle: 'دفع دولي عبر باي بال',
    currencyLabel: '$3.00 USD',
  },
];

export interface RoleApplicationData {
  id: 'admin' | 'developer' | 'streamer';
  titleAr: string;
  titleEn: string;
  badge: string;
  accent: string;
  glow: string;
  summary: string;
  requirements: { id: string; text: string }[];
  responsibilities: string[];
  perks?: string[];
  templateLabel: string;
}

export const APPLICATION_ROLES: RoleApplicationData[] = [
  {
    id: 'admin',
    titleAr: 'رتبة الأدمن',
    titleEn: 'Admin',
    badge: 'أساس الحماية والتنظيم',
    accent: 'from-red-600 to-rose-500',
    glow: 'shadow-red-600/25',
    summary:
      'أنت خط الدفاع الأول عن نزاهة السيرفر، المسؤول عن تطبيق القوانين وتنظيم الإيفنتات وحماية اللاعبين.',
    requirements: [
      { id: 'admin-hours', text: 'أكثر من 10 ساعات لعب فعلية داخل سيرفر BlackCore' },
      { id: 'admin-commands', text: 'فهم كامل بأوامر الإدارة والعقوبات في ماينكرافت' },
      { id: 'admin-discord', text: 'متواجد ونشط داخل سيرفر الديسكورد الرسمي' },
    ],
    responsibilities: [
      'إعطاء عقوبات (Ban / Kick / Mute) للمخالفين بعد التأكد من الدليل',
      'أساس الحماية والمراقبة داخل السيرفر ضد أي تخريب أو تجاوزات',
      'المساعدة المباشرة في تنظيم الإيفنتات والسحب وتطبيق القوانين',
    ],
    templateLabel: 'نموذج تقديم Admin جاهز للنسخ في الديسكورد',
  },
  {
    id: 'developer',
    titleAr: 'رتبة الديفلوبر',
    titleEn: 'Developer',
    badge: 'التطوير والدعم التقني',
    accent: 'from-amber-500 to-red-600',
    glow: 'shadow-amber-500/20',
    summary:
      'العقل التقني والإبداعي للسيرفر؛ مسؤول عن الاستضافة، إصلاح الأخطاء، وبناء وتطوير الإيفنتات.',
    requirements: [
      { id: 'dev-host', text: 'فهم وخبرة في التعامل مع الـ Server Host وإعدادات السيرفر' },
      { id: 'dev-active', text: 'متفاعل ومستعد للاستجابة السريعة للمشاكل التقنية' },
      { id: 'dev-hours', text: 'أكثر من 15 ساعة لعب فعلية داخل سيرفر BlackCore' },
    ],
    responsibilities: [
      'تنظيم الإيفنتات من ناحية البناء والأفكار والتصميمات الإبداعية',
      'إصلاح أي باج (Bug) أو مشكلة تقنية يتم الإبلاغ عنها في السيرفر',
      'الرد على تذاكر الدعم الفني في الديسكورد وفهم مشاكل اللاعبين وحلها',
      'العمل المستمر على تطوير السيرفر وإضافة تحسينات جديدة',
    ],
    templateLabel: 'نموذج تقديم Developer جاهز للنسخ في الديسكورد',
  },
  {
    id: 'streamer',
    titleAr: 'رتبة الاستريمر',
    titleEn: 'Streamer',
    badge: 'صنّاع المحتوى والشركاء',
    accent: 'from-fuchsia-500 to-red-600',
    glow: 'shadow-fuchsia-500/20',
    summary:
      'واجهتنا الإعلامية وصانع المتعة في السيرفر، مع لقب مميز وصلاحيات حصرية لتجربة التحديثات قبل الجميع.',
    requirements: [
      { id: 'str-videos', text: 'نشر 3 فيديوهات على الأقل عن السيرفر وتوضيح السيرفر بشكل إيجابي' },
      { id: 'str-views', text: 'تحقيق مجموع 15,000 مشاهدة على الأقل عبر أي منصة (يوتيوب، تيك توك، إلخ)' },
      { id: 'str-hours', text: 'أكثر من 5 ساعات لعب فعلية داخل سيرفر BlackCore' },
    ],
    responsibilities: [
      'صناعة محتوى إيجابي وممتع يبرز مميزات وفكرة السيرفر',
      'التفاعل مع المتابعين والمجتمع داخل السيرفر والديسكورد',
    ],
    perks: [
      'لقب [Streamer] مميز بجانب اسمك داخل اللعبة وفي الديسكورد',
      'أول شخص يعرف ويجرّب أي تحديث جديد قبل نزوله للجميع',
      'مميزات وصلاحيات إضافية حصرية في الديسكورد وداخل اللعبة',
    ],
    templateLabel: 'نموذج تقديم Streamer جاهز للنسخ في الديسكورد',
  },
];

export interface RuleItem {
  title: string;
  description: string;
  type: 'ban' | 'allowed' | 'respect';
}

export const SERVER_RULES: RuleItem[] = [
  {
    title: 'ممنوع الشتائم في الشات أو الديسكورد',
    description: 'أي إساءة أو سباب في شات اللعبة أو قنوات الديسكورد يؤدي إلى البان الفوري عند التأكيد.',
    type: 'ban',
  },
  {
    title: 'ممنوع الـ X-Ray أو أي نوع من الهاكات',
    description: 'استخدام Speed أو Fly أو Aimbot أو Freecam أو ESP أو X-Ray يعرضك للباند الدائم من نظام الحماية.',
    type: 'ban',
  },
  {
    title: 'ممنوع السب في المايك (اللعبة أو الديسكورد)',
    description: 'الفويس شات للمتعة والتواصل؛ أي سباب أو إزعاج صوتي متعمد يعرضك للعقوبة.',
    type: 'ban',
  },
  {
    title: 'تدمير البيوت وقتل اللاعبين مسموح!',
    description: 'السيرفر قائم على البقاء والمنافسة (Lifesteal & Raiding)؛ سرقة وتدمير البيوت والـ PvP مسموح بالكامل.',
    type: 'allowed',
  },
  {
    title: 'التعامل باحترام مع فريق الدعم',
    description: 'فريق الدعم والإدارة متواجد لمساعدتك وحل مشاكلك؛ برجاء التعامل باحترام أثناء فتح التذاكر.',
    type: 'respect',
  },
];
