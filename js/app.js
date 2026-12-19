
// ---------------------------------------------------------------
// Mini runtime: renders the templates in index.html with Preact.
// Supports {{holes}}, <sc-for>, <sc-if>, onClick/onChange and
// <dc-import name="Thobe">.
// ---------------------------------------------------------------
const { h, render, Component } = window.preact;

class DCLogic {
  constructor(props) { this.props = props || {}; this.state = this.state || {}; }
  setState(patch) { Object.assign(this.state, patch); if (this._rerender) this._rerender(); }
  forceUpdate() { if (this._rerender) this._rerender(); }
}

const COMPONENTS = {};

function parseTemplate(id) {
  const src = document.getElementById(id).textContent;
  const doc = new DOMParser().parseFromString('<body>' + src + '</body>', 'text/html');
  return Array.from(doc.body.childNodes);
}

function lookup(path, scope) {
  path = path.trim();
  if (path === 'true') return true;
  if (path === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(path)) return Number(path);
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), scope);
}

const WHOLE = /^\s*\{\{([^}]+)\}\}\s*$/;
function value(str, scope) {
  const m = str.match(WHOLE);
  if (m) return lookup(m[1], scope);
  return str.replace(/\{\{([^}]+)\}\}/g, (_, p) => { const v = lookup(p, scope); return v == null ? '' : String(v); });
}

const EVENT = { onclick: 'onClick', onchange: 'onChange', oninput: 'onInput' };
const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

function toVNodes(nodes, scope) {
  const out = [];
  for (const n of nodes) {
    const v = toVNode(n, scope);
    if (Array.isArray(v)) out.push(...v); else if (v != null) out.push(v);
  }
  return out;
}

function toVNode(node, scope) {
  if (node.nodeType === 3) {
    const t = node.textContent;
    return t.includes('{{') ? value(t, scope) : t;
  }
  if (node.nodeType !== 1) return null;
  const tag = node.localName;
  if (tag === 'sc-for') {
    const list = value(node.getAttribute('list'), scope) || [];
    const as = node.getAttribute('as');
    const kids = Array.from(node.childNodes);
    return list.flatMap((item, i) => toVNodes(kids, Object.assign(Object.create(scope), { [as]: item, $index: i })));
  }
  if (tag === 'sc-if') {
    return value(node.getAttribute('value'), scope) ? toVNodes(Array.from(node.childNodes), scope) : null;
  }
  if (tag === 'dc-import') {
    const name = node.getAttribute('name');
    const props = {};
    for (const a of Array.from(node.attributes)) {
      if (a.name === 'name' || a.name.startsWith('hint-')) continue;
      props[camel(a.name)] = value(a.value, scope);
    }
    return renderComponent(name, props);
  }
  const props = {};
  for (const a of Array.from(node.attributes)) {
    if (a.name.startsWith('hint-')) continue;
    let key = a.name;
    if (EVENT[key]) {
      key = EVENT[key];
      const isText = (tag === 'input' && node.getAttribute('type') !== 'checkbox') || tag === 'textarea';
      if (key === 'onChange' && isText) key = 'onInput';
    }
    props[key] = value(a.value, scope);
  }
  return h(tag, props, ...toVNodes(Array.from(node.childNodes), scope));
}

function renderComponent(name, props) {
  const def = COMPONENTS[name];
  const logic = new def.Logic(props);
  return toVNodes(def.nodes, logic.renderVals());
}

class App extends Component {
  constructor() {
    super();
    this.logic = new COMPONENTS.Main.Logic({});
    this.logic._rerender = () => this.forceUpdate();
  }
  componentDidMount() { if (this.logic.componentDidMount) this.logic.componentDidMount(); }
  componentWillUnmount() { if (this.logic.componentWillUnmount) this.logic.componentWillUnmount(); }
  render() { return h('div', null, ...toVNodes(COMPONENTS.Main.nodes, this.logic.renderVals())); }
}

// ---------------- Thobe / shirt drawing ----------------
class ThobeLogic extends DCLogic {
  renderVals() {
    const p = this.props;
    const kind = p.kind ?? 'thobe';
    const isShirt = kind === 'shirt';
    const idp = p.idp ?? 't';
    const collar = p.collar ?? 'plain';
    const closure = isShirt ? 'buttons' : (p.closure ?? 'buttons');
    const thobeD = 'M165 76 L112 98 L128 190 L110 734 Q200 746 290 734 L272 190 L288 98 L235 76 Q200 92 165 76 Z';
    const shirtD = 'M165 76 L112 98 L126 190 L122 418 Q150 438 200 428 Q250 438 278 418 L274 190 L288 98 L235 76 Q200 92 165 76 Z';
    const ys = isShirt ? [110, 160, 210, 260, 310, 360, 404] : [108, 140, 172, 204];
    const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;
    return {
      w: num(p.w, 340), h: num(p.h, 646), vb: p.vb ?? '0 0 400 760',
      color: p.color ?? '#F4F1EA',
      label: isShirt ? 'رسم قميص حسب اختيارك' : 'رسم ثوب حسب اختيارك',
      idB: idp + 'B', idS: idp + 'S', idL: idp + 'L', idF: idp + 'F', idC: idp + 'C', idCL: idp + 'CL', idCR: idp + 'CR',
      bodyD: isShirt ? shirtD : thobeD,
      hemD: isShirt ? 'M126 410 Q160 428 200 419 Q240 428 274 410' : 'M114 724 Q200 736 286 724',
      placketH: isShirt ? 330 : 156,
      isThobe: !isShirt,
      showButtons: closure === 'buttons', showZip: closure === 'zip', showHidden: closure === 'hidden',
      buttons: ys.map(y => ({ y })),
      pocket: p.pocket ?? true,
      cufflinks: p.cufflinks ?? true,
      collarPlain: collar === 'plain', collarPoint: collar === 'qallab' || collar === 'buttondown',
      collarBD: collar === 'buttondown', collarRound: collar === 'round',
      sx: num(p.sx, 1), sy: num(p.sy, 1), ss: num(p.ss, 1)
    };
  }
}

// ---------------- Main page logic ----------------
class MainLogic extends DCLogic {
  constructor(props) {
    super(props);
    const adult = { length: 148, shoulder: 47, chest: 112, sleeve: 63, neck: 41, waist: 100, cuffW: 26, hem: 64, shirtLen: 78 };
    this.adult = adult;
    this.state = {
      kind: 'thobe', thobeFabric: 'jp-cotton', shirtFabric: 'poplin', color: 'snow',
      collar: 'plain', closure: 'buttons', cuff: 'cufflinks', pocket: 'yes',
      sCollar: 'qallab', sCuff: 'plain', sPocket: 'yes',
      fabKind: 'thobe', season: 'all',
      profile: 0, adding: false, newName: '', saved: false,
      profiles: [
        { name: 'ملفي', m: { ...adult } },
        { name: 'فهد', m: { length: 132, shoulder: 41, chest: 96, sleeve: 56, neck: 37, waist: 84, cuffW: 23, hem: 56, shirtLen: 70 } },
        { name: 'سعود', m: { length: 120, shoulder: 37, chest: 84, sleeve: 50, neck: 34, waist: 74, cuffW: 21, hem: 50, shirtLen: 62 } }
      ],
      stamps: 6, slot: 1, district: 'الملقا', booked: false,
      repeated: false, groom: null, plan: null, copied: false,
      giftAmount: 1000, giftTo: '', giftFrom: '', giftMsg: '', giftSent: false,
      now: Date.now()
    };
  }
  componentDidMount() {
    let reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (!reduce) this.timer = setInterval(() => this.setState({ now: Date.now() }), 30000);
  }
  componentWillUnmount() { if (this.timer) clearInterval(this.timer); }
  renderVals() {
    const s = this.state;
    const sel = (on, dark) => dark
      ? { bg: on ? '#C9A86A' : 'transparent', fg: on ? '#0F0D0B' : '#F3EDE2' }
      : { bg: on ? '#1A1612' : 'transparent', fg: on ? '#F3EDE2' : '#1A1612' };
    const T = [
      { id: 'kr-blend', name: 'مزيج كوري عملي', origin: 'كوريا', desc: 'خفيف وسهل العناية، مناسب للدوام اليومي.', season: 'summer', price: 300, color: '#EDE8DD' },
      { id: 'eg-cotton', name: 'قطن مصري ناعم', origin: 'مصر', desc: 'ملمس ناعم ويتنفس في الحر.', season: 'summer', price: 480, color: '#F4F1EA' },
      { id: 'jp-cotton', name: 'قطن ياباني فاخر', origin: 'اليابان', desc: 'لمعة هادئة ويقاوم التجعّد طول اليوم.', season: 'summer', price: 650, color: '#F7F5EF' },
      { id: 'it-linen', name: 'كتان إيطالي', origin: 'إيطاليا', desc: 'طبيعي وخفيف، للصيف والسفر.', season: 'summer', price: 1200, color: '#E2D6BE' },
      { id: 'tr-wool', name: 'صوف تركي', origin: 'تركيا', desc: 'دافئ بوزن متوسط للبرد الخفيف.', season: 'winter', price: 600, color: '#8A8478' },
      { id: 'jp-winter', name: 'جوخ ياباني شتوي', origin: 'اليابان', desc: 'كثيف وناعم بانسدال مرتب.', season: 'winter', price: 780, color: '#5C5348' },
      { id: 'en-wool', name: 'صوف إنجليزي', origin: 'إنجلترا', desc: 'دافئ وفخم للمجالس والمناسبات.', season: 'winter', price: 950, color: '#3A3F4B' },
      { id: 'cashmere', name: 'كشمير مخلوط', origin: 'إيطاليا', desc: 'أنعم ما عندنا، دفء خفيف وفخامة.', season: 'winter', price: 1900, color: '#4A3B30' }
    ];
    const S = [
      { id: 'poplin', name: 'بوبلين قطني', origin: 'البرتغال', desc: 'ناعم ومرتب، مثالي للدوام.', season: 'summer', price: 300, color: '#F5F6F8' },
      { id: 'oxford', name: 'أكسفورد', origin: 'تركيا', desc: 'نسجة واضحة وطابع كاجوال أنيق.', season: 'summer', price: 380, color: '#DCE6F0' },
      { id: 'linen-s', name: 'كتان صيفي', origin: 'إيطاليا', desc: 'خفيف جداً للحر والإجازات.', season: 'summer', price: 600, color: '#E8DFCC' },
      { id: 'sea-island', name: 'قطن جزر البحر', origin: 'إنجلترا', desc: 'من أنعم الأقطان، لمعة فاخرة.', season: 'summer', price: 950, color: '#FAFAF7' },
      { id: 'flannel', name: 'فلانيل ناعم', origin: 'البرتغال', desc: 'دافئ ومريح لأيام الشتاء.', season: 'winter', price: 450, color: '#9A9488' },
      { id: 'twill', name: 'تويل إيطالي', origin: 'إيطاليا', desc: 'نسجة مائلة كثيفة تقاوم التجعّد.', season: 'winter', price: 520, color: '#4E5566' }
    ];
    const seasonL = { summer: 'صيفي', winter: 'شتوي' };
    const isShirt = s.kind === 'shirt';
    const fabSrc = s.fabKind === 'shirt' ? S : T;
    const fabrics = fabSrc.filter(f => s.season === 'all' || f.season === s.season).map(f => ({
      ...f, seasonLabel: seasonL[f.season],
      pick: () => this.setState(s.fabKind === 'shirt' ? { kind: 'shirt', shirtFabric: f.id } : { kind: 'thobe', thobeFabric: f.id })
    }));
    const curList = isShirt ? S : T;
    const curFab = curList.find(f => f.id === (isShirt ? s.shirtFabric : s.thobeFabric)) || curList[0];
    const colors = [
      { id: 'snow', name: 'أبيض ثلجي', hex: '#F7F5EF' }, { id: 'ivory', name: 'عاجي', hex: '#EFE3C8' },
      { id: 'sand', name: 'بيج رملي', hex: '#D6C3A0' }, { id: 'grey', name: 'رمادي فاتح', hex: '#C4C1BA' },
      { id: 'sky', name: 'سماوي', hex: '#CFE0EE' }, { id: 'navy', name: 'كحلي', hex: '#2E3748' },
      { id: 'brown', name: 'بني داكن', hex: '#5A4636' }
    ];
    const col = colors.find(c => c.id === s.color) || colors[0];
    const opt = (key, list) => list.map(([id, label]) => ({ label, selected: s[key] === id, ...sel(s[key] === id, false), pick: () => this.setState({ [key]: id }) }));
    let groups, extras = [], collar, closure, cufflinks, pocket, summaryParts;
    if (isShirt) {
      groups = [
        { label: 'الياقة', options: opt('sCollar', [['qallab', 'كلاسيك'], ['buttondown', 'بتن داون +30'], ['plain', 'ماندرين']]) },
        { label: 'الأكمام', options: opt('sCuff', [['plain', 'كم عادي'], ['cufflinks', 'كبك +50']]) },
        { label: 'جيب الصدر', options: opt('sPocket', [['yes', 'مع جيب'], ['no', 'بدون']]) }
      ];
      collar = s.sCollar; closure = 'buttons'; cufflinks = s.sCuff === 'cufflinks'; pocket = s.sPocket === 'yes';
      if (s.sCollar === 'buttondown') extras.push(['ياقة بتن داون', 30]);
      if (cufflinks) extras.push(['كبك', 50]);
      summaryParts = ['قميص ' + curFab.name, col.name, { qallab: 'ياقة كلاسيك', buttondown: 'ياقة بتن داون', plain: 'ياقة ماندرين' }[s.sCollar], cufflinks ? 'كبك' : 'كم عادي'];
    } else {
      groups = [
        { label: 'الياقة', options: opt('collar', [['plain', 'سعودية'], ['qallab', 'قلاب'], ['round', 'بدون ياقة']]) },
        { label: 'الإغلاق', options: opt('closure', [['buttons', 'أزرار'], ['zip', 'سحاب +40'], ['hidden', 'أزرار مخفية +60']]) },
        { label: 'الأكمام', options: opt('cuff', [['cufflinks', 'كبك +50'], ['plain', 'سادة']]) },
        { label: 'جيب الصدر', options: opt('pocket', [['yes', 'مع جيب'], ['no', 'بدون']]) }
      ];
      collar = s.collar; closure = s.closure; cufflinks = s.cuff === 'cufflinks'; pocket = s.pocket === 'yes';
      if (s.closure === 'zip') extras.push(['سحاب', 40]);
      if (s.closure === 'hidden') extras.push(['أزرار مخفية', 60]);
      if (cufflinks) extras.push(['كبك', 50]);
      summaryParts = ['ثوب ' + curFab.name, col.name, { plain: 'ياقة سعودية', qallab: 'ياقة قلاب', round: 'بدون ياقة' }[s.collar], { buttons: 'أزرار', zip: 'سحاب', hidden: 'أزرار مخفية' }[s.closure], cufflinks ? 'كبك' : 'كم سادة'];
    }
    if (pocket) summaryParts.push('جيب صدر');
    const total = curFab.price + extras.reduce((a, e) => a + e[1], 0);
    const priceLines = [{ label: 'القماش والتفصيل', amount: curFab.price + ' ر.س' }].concat(extras.map(e => ({ label: e[0], amount: '+' + e[1] + ' ر.س' })));

    // measurements
    const prof = s.profiles[s.profile] || s.profiles[0];
    const m = prof.m;
    const n = (v, d) => { const x = parseFloat(v); return isFinite(x) && x > 0 ? x : d; };
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const sx = clamp(0.5 * n(m.shoulder, 47) / 47 + 0.5 * n(m.chest, 112) / 112, 0.6, 1.35);
    const sy = isShirt ? clamp(n(m.shirtLen, 78) / 78, 0.6, 1.35) : clamp(n(m.length, 148) / 148, 0.6, 1.35);
    const ss = clamp((n(m.sleeve, 63) / 63) / sy, 0.6, 1.6);
    const fieldDefs = [['length', 'طول الثوب'], ['shirtLen', 'طول القميص'], ['shoulder', 'الكتف'], ['chest', 'الصدر'], ['sleeve', 'طول الكم'], ['neck', 'الرقبة'], ['waist', 'الوسط'], ['cuffW', 'عرض الكبك'], ['hem', 'وسع الأسفل']];
    const slotNames = ['٤:٠٠ م', '٦:٠٠ م', '٨:٠٠ م', '١٠:٠٠ م'];
    const stageNames = ['تم الاستلام', 'القصّ', 'تحت الخياطة', 'الكوي والتشطيب', 'جاهز للاستلام'];
    const current = 2;
    const st = s.stamps;
    const left = (iso) => {
      const ms = Math.max(0, new Date(iso).getTime() - s.now);
      const d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000), mi = Math.floor(ms % 3600000 / 60000);
      return [{ v: d, l: 'يوم' }, { v: h, l: 'ساعة' }, { v: mi, l: 'دقيقة' }];
    };
    const groomDefs = [
      { id: 'classic', name: 'الباقة الكلاسيكية', price: 2890, was: 3200, items: ['ثوب الملكة: قطن ياباني فاخر', '٣ ثياب قطن ياباني لأيام الزواج', 'قميصين بوبلين قطني للسفر'], perks: 'تسليم مضمون قبل الزواج بأسبوع · بروفة قبل التسليم' },
      { id: 'royal', name: 'الباقة الفاخرة', price: 5990, was: 6700, items: ['ثوب الملكة: كشمير مخلوط', '٣ ثياب قطن ياباني فاخر', '٣ قمصان قطن جزر البحر للسفر', 'كبك ذهبي لكل الثياب'], perks: 'زيارات منزلية مجانية للقياس والبروفة · أولوية في التفصيل · تغليف هدية' }
    ];
    const planDefs = [
      { id: 'basic', name: 'الأساسي', price: 149, items: ['٤ ثياب قطن مصري في السنة', 'كوي مجاني لثيابك كل شهر', 'مقاساتك محفوظة وتطلب بضغطة'], note: 'قيمة الثياب ١٩٢٠ ر.س سنوياً، وتدفع ١٧٨٨' },
      { id: 'premium', name: 'الفاخر', price: 249, items: ['٤ ثياب قطن ياباني فاخر في السنة', 'قميصين بوبلين قطني', 'كوي واستلام وتوصيل مجاني', 'أولوية في مواعيد العيد'], note: 'قيمة الثياب والقمصان ٣٢٠٠ ر.س سنوياً، وتدفع ٢٩٨٨' }
    ];
    const waText = 'جرّب التفصيل في دار الياقة، واستخدم كودي YAQA-F7K2 وتاخذ خصم ٥٠ ر.س على أول طلب';
    return {
      countdowns: [
        { title: 'رمضان', date: 'متوقع: الاثنين ٨ فبراير ٢٠٢٧', units: left('2027-02-08T00:00:00+03:00'), note: 'التفصيل ياخذ ١٠ إلى ١٤ يوم. احجز ثياب رمضان قبل الزحمة.', cta: 'احجز ثياب رمضان' },
        { title: 'عيد الفطر', date: 'متوقع: الثلاثاء ٩ مارس ٢٠٢٧', units: left('2027-03-09T00:00:00+03:00'), note: 'آخر يوم تطلب فيه ويوصلك قبل العيد: ١٥ رمضان (٢٢ فبراير).', cta: 'احجز ثوب العيد' }
      ],
      repeatLabel: s.repeated ? 'تم ✓ حمّلنا طلبك' : 'اطلب نفسه',
      repeatLast: () => this.setState({ kind: 'thobe', thobeFabric: 'en-wool', color: 'navy', collar: 'plain', closure: 'buttons', cuff: 'cufflinks', pocket: 'yes', profile: 0, repeated: true }),
      installment: Math.ceil(total / 4),
      payMethods: ['Apple Pay', 'مدى', 'فيزا', 'تابي', 'تمارا'].map(label => ({ label })),
      groomTiers: groomDefs.map(g => ({ ...g, items: g.items.map(t => ({ t })), save: g.was - g.price, border: s.groom === g.id ? '#C9A86A' : '#3A3128',
        btn: s.groom === g.id ? 'تم الاختيار ✓' : 'اختر الباقة', btnBg: s.groom === g.id ? '#C9A86A' : 'transparent', btnFg: s.groom === g.id ? '#0F0D0B' : '#C9A86A',
        pick: () => this.setState({ groom: g.id }) })),
      groomMsg: s.groom ? 'تم اختيار ' + (groomDefs.find(g => g.id === s.groom) || {}).name + '. بنتواصل معك على الواتساب نحدد موعد القياس.' : '',
      plans: planDefs.map(pl => ({ ...pl, items: pl.items.map(t => ({ t })), border: s.plan === pl.id ? '#C9A86A' : '#3A3128',
        btn: s.plan === pl.id ? 'تم الاشتراك ✓' : 'اشترك', btnBg: s.plan === pl.id ? '#C9A86A' : 'transparent', btnFg: s.plan === pl.id ? '#0F0D0B' : '#C9A86A',
        pick: () => this.setState({ plan: pl.id }) })),
      copyLabel: s.copied ? 'تم النسخ ✓' : 'انسخ الكود',
      copyCode: () => { try { navigator.clipboard.writeText('YAQA-F7K2'); } catch (e) {} this.setState({ copied: true }); },
      waLink: 'https://wa.me/?text=' + encodeURIComponent(waText),
      giftAmounts: [300, 500, 1000, 2000].map(a => ({ label: a + ' ر.س', selected: s.giftAmount === a, ...sel(s.giftAmount === a, true), pick: () => this.setState({ giftAmount: a, giftSent: false }) })),
      giftAmount: s.giftAmount, giftTo: s.giftTo, giftFrom: s.giftFrom, giftMsg: s.giftMsg,
      setGiftTo: (e) => this.setState({ giftTo: e.target.value, giftSent: false }),
      setGiftFrom: (e) => this.setState({ giftFrom: e.target.value, giftSent: false }),
      setGiftMsg: (e) => this.setState({ giftMsg: e.target.value, giftSent: false }),
      giftToShow: s.giftTo || '...', giftFromShow: s.giftFrom || '...', giftMsgShow: s.giftMsg || 'كل عام وأنت بخير',
      sendGift: () => this.setState({ giftSent: true }),
      giftBtn: s.giftSent ? 'تم ✓ بتوصله على الواتساب' : 'أرسل الهدية',
      heroW: 340, heroH: 646,
      fabKinds: [['thobe', 'ثياب'], ['shirt', 'قمصان']].map(([id, label]) => ({ label, selected: s.fabKind === id, ...sel(s.fabKind === id, true), pick: () => this.setState({ fabKind: id }) })),
      seasons: [['all', 'الكل'], ['summer', 'صيفي'], ['winter', 'شتوي']].map(([id, label]) => ({ label, selected: s.season === id, bg: s.season === id ? '#2A241D' : 'transparent', fg: s.season === id ? '#C9A86A' : '#CFC5B4', pick: () => this.setState({ season: id }) })),
      fabrics,
      kind: s.kind, kindWord: isShirt ? 'قميصك' : 'ثوبك',
      kinds: [['thobe', 'ثوب'], ['shirt', 'قميص']].map(([id, label]) => ({ label, selected: s.kind === id, ...sel(s.kind === id, false), pick: () => this.setState({ kind: id }) })),
      fabricChips: curList.map(f => ({ label: f.name + ' · ' + f.price, selected: f.id === curFab.id, ...sel(f.id === curFab.id, false), pick: () => this.setState(isShirt ? { shirtFabric: f.id } : { thobeFabric: f.id }) })),
      fabricHex: col.hex, colorName: col.name,
      swatches: colors.map(c => ({ name: c.name, hex: c.hex, selected: s.color === c.id, ring: s.color === c.id ? '0 0 0 3px #F3EDE2, 0 0 0 5px #1A1612' : 'none', pick: () => this.setState({ color: c.id }) })),
      groups, collar, closure, cufflinks, pocket,
      configVb: isShirt ? '-20 20 440 480' : '0 0 400 760', configW: 320, configH: 608,
      summary: summaryParts.join(' · '), priceLines, total,
      profiles: s.profiles.map((p, i) => ({ name: p.name, selected: s.profile === i, ...sel(s.profile === i, true), pick: () => this.setState({ profile: i, saved: false }) })),
      adding: s.adding, notAdding: !s.adding, newName: s.newName,
      startAdd: () => this.setState({ adding: true, newName: '' }),
      cancelAdd: () => this.setState({ adding: false }),
      typeName: (e) => this.setState({ newName: e.target.value }),
      addProfile: () => {
        const name = (s.newName || '').trim() || ('ملف ' + (s.profiles.length + 1));
        const profiles = s.profiles.concat([{ name, m: { ...this.adult } }]);
        this.setState({ profiles, profile: profiles.length - 1, adding: false, newName: '', saved: false });
      },
      fields: fieldDefs.map(([k, label]) => ({ label, value: m[k], change: (e) => {
        const ps = s.profiles.slice(); ps[s.profile] = { ...ps[s.profile], m: { ...ps[s.profile].m, [k]: e.target.value } };
        this.setState({ profiles: ps, saved: false });
      } })),
      saveMeasure: () => this.setState({ saved: true }),
      saveLabel: s.saved ? 'تم الحفظ ✓' : 'احفظ المقاسات',
      msx: sx, msy: sy, mss: ss, measureW: 320, measureH: 698,
      measureTitle: 'معاينة على مقاسات: ' + prof.name,
      measureCaption: (isShirt ? 'طول القميص ' + n(m.shirtLen, 78) : 'طول الثوب ' + n(m.length, 148)) + ' سم · الكتف ' + n(m.shoulder, 47) + ' · الصدر ' + n(m.chest, 112) + ' · الكم ' + n(m.sleeve, 63),
      stampSlots: Array.from({ length: 10 }, (_, i) => {
        const on = i < st, special = i === 4 || i === 9;
        return { n: String(i + 1), tag: i === 4 ? 'خصم ١٠٪' : (i === 9 ? 'ثوب مجاني' : ''),
          bg: on ? '#C9A86A' : 'transparent', fg: on ? '#0F0D0B' : (special ? '#C9A86A' : '#8F8472'), border: on || special ? '#C9A86A' : '#4A4034' };
      }),
      stampMsg: st >= 10 ? 'مبروك! ثوبك الجاي علينا' : (st >= 5 ? 'عندك خصم ١٠٪ على طلبك الجاي — باقي ' + (10 - st) + ' للثوب المجاني' : 'باقي ' + (5 - st) + ' أختام على خصم ١٠٪'),
      addStamp: () => this.setState({ stamps: Math.min(10, st + 1) }),
      resetStamps: () => this.setState({ stamps: 0 }),
      slots: slotNames.map((label, i) => ({ label, selected: s.slot === i, ...sel(s.slot === i, true), pick: () => this.setState({ slot: i }) })),
      pickDistrict: (e) => this.setState({ district: e.target.value }),
      book: () => this.setState({ booked: true }),
      unbook: () => this.setState({ booked: false }),
      booked: s.booked, notBooked: !s.booked,
      bookMsg: 'الخياط بيزورك في حي ' + s.district + ' الساعة ' + slotNames[s.slot] + '، ويوصلك تأكيد على الواتساب.',
      stages: stageNames.map((label, i) => ({
        n: '0' + (i + 1), label,
        state: i < current ? 'مكتمل' : (i === current ? 'جاري الآن' : 'قادم'),
        line: i <= current ? '#C9A86A' : '#3A3128',
        num: i <= current ? '#C9A86A' : '#8F8472',
        fg: i <= current ? '#F3EDE2' : '#8F8472'
      }))
    };
  }
}

COMPONENTS.Thobe = { Logic: ThobeLogic, nodes: parseTemplate('tpl-thobe') };
COMPONENTS.Main = { Logic: MainLogic, nodes: parseTemplate('tpl-main') };
render(h(App), document.getElementById('app'));
