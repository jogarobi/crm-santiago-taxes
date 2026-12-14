const has = (a, v) => Array.isArray(a) && a.includes(v);
const num = (v) =>
  v === '' || v == null || isNaN(Number(v)) ? null : Number(v);
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
const blank = (v) =>
  v == null ||
  (typeof v === 'string' && !v.trim()) ||
  (Array.isArray(v) && !v.length);
const pad = (n) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
};
const nowTime = () => {
  const d = new Date();
  let h = d.getHours(),
    ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return h + ':' + pad(d.getMinutes()) + ' ' + ap;
};
const usDate = (v) => {
  if (!v) return '';
  const [y, m, d] = v.split('-');
  return `${m}/${d}/${y}`;
};
const listText = (a) =>
  a.length <= 1
    ? a[0] || ''
    : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
let uidN = 0;
const uid = () => 'u' + Date.now().toString(36) + uidN++;

const BEN = ['EITC', 'CTC/ACTC/ODC', 'AOTC', 'HOH'];
const on = (s, b) => has(s.benefits, b);
const kidsOn = (s) => on(s, 'EITC') || on(s, 'CTC/ACTC/ODC') || on(s, 'HOH');
const REL = [
  'Son or daughter',
  'Adopted child',
  'Stepchild',
  'Foster child',
  'Grandchild',
  'Brother or sister',
  'Niece or nephew',
  'Other',
];
const own = (c) => c.rel === 'Son or daughter' || c.rel === 'Adopted child';
const MARITAL = [
  'Single',
  'Married filing jointly',
  'Married filing separately',
  'Divorced or legally separated',
  'Widowed',
];
const OTHERS = [
  'No one else',
  'Spouse',
  'Partner (boyfriend or girlfriend)',
  'Other parent of a child',
  'Taxpayer’s parent(s)',
  'Other relatives',
  'Roommate',
];
const INCOME = [
  'W-2 wages',
  'Self-employment',
  'Unemployment',
  'Social Security or pension',
  'Interest, dividends, or capital gains',
  'Rental income',
  'Other',
];
const DISC = [
  { k: 'EITC', b: 'EITC', label: 'EITC' },
  { k: 'CTC', b: 'CTC/ACTC/ODC', label: 'Child Tax Credit / ACTC / ODC' },
  { k: 'AOTC', b: 'AOTC', label: 'American Opportunity Tax Credit' },
];
const EFFECTS = [
  'No change – claim supported',
  'Benefit not claimed',
  'Return adjusted',
  'Waiting for documents – not filed yet',
];
const isInq = (x) =>
  x.risk !== 'Standard' && x.who !== 'prep' && x.type !== 'check';

// Interview rules and wording adapted from the supplied interview form.
// Each mounted interview keeps its answers in this closure until it closes.
export function mountInterview(root, client) {
  const byId = (id) => root.querySelector('#' + id);
  const scrollToTop = () => {
    byId('interview-scroll').scrollTop = 0;
    byId('view').focus({ preventScroll: true });
  };
  let s,
    step = 1,
    tried = false;
  function fresh() {
    return {
      client,
      year: '2026',
      date: today(),
      time: nowTime(),
      benefits: [],
      income: [],
      others: [],
      kids: [],
      students: [],
      ans: {},
      custom: [],
    };
  }
  s = fresh();

  /* ---------- field builders ---------- */
  const seg = (k, opts, multi, id) =>
    `<div class="seg${multi ? ' multi' : ''}" role="group" aria-labelledby="${id}-label" data-k="${k}"${id ? ` id="${id}"` : ''}>${opts.map((o) => `<button type="button" data-v="${esc(o)}" aria-pressed="false">${esc(o)}</button>`).join('')}</div>`;
  const F = (label, inner, { req = false, show = '', cls = '' } = {}) => {
    const id = inner.match(/ id="([^"]+)"/)?.[1];
    const classes = `l${req ? ' req' : ''}`;
    const caption = inner.startsWith('<div')
      ? `<span class="${classes}" id="${id}-label">${label}</span>`
      : `<label class="${classes}" for="${id}">${label}</label>`;
    return `<div class="f ${cls}"${show ? ` data-show="${show}"` : ''}>${caption}${inner}</div>`;
  };
  const inp = (k, type = 'text', id, extra = '') =>
    `<input type="${type}" data-k="${k}" id="${id || 'f-' + k}" autocomplete="off" ${extra}>`;
  const sel = (k, opts, id) =>
    `<select data-k="${k}" id="${id || 'f-' + k}"><option value="">Select</option>${opts.map((o) => `<option>${esc(o)}</option>`).join('')}</select>`;

  /* ---------- STEP 1 ---------- */
  function step1() {
    return `
  <section class="card"><h2>Interview</h2><p class="why">When, how, and from whom the information is obtained.</p>
    <div class="grid">
      ${F('Client or business name, or file number', inp('client'), { req: 1 })}
      ${F('Preparer', inp('preparer'), { req: 1 })}
      ${F('Interview date', inp('date', 'date'), { req: 1 })}
      ${F('Time', inp('time'))}
    </div>
    <div class="grid" style="margin-top:14px">
      ${F('Tax year', seg('year', ['2026', '2025', '2024'], 0, 'f-year'), { req: 1 })}
      ${F('Client type', seg('ctype', ['New client', 'Returning client'], 0, 'f-ctype'), { req: 1 })}
    </div>
    <div class="grid" style="margin-top:14px">
      ${F('Information provided by', seg('who', ['Taxpayer', 'Spouse', 'Someone else'], 0, 'f-who'), { req: 1 })}
      ${F('Interview method', seg('method', ['In person', 'Phone', 'Video', 'Other'], 0, 'f-method'), { req: 1 })}
    </div>
    <div class="grid" style="margin-top:14px">
      ${F('Name and relationship to the taxpayer', inp('whoName'), { req: 1, show: 'whoName' })}
      ${F('Describe the method', inp('methodOther'), { req: 1, show: 'methodOther' })}
    </div>
  </section>
  <section class="card"><h2>Benefits claimed</h2><p class="why">Questions in the next step depend on what you mark here.</p>${F('Select all that apply', seg('benefits', BEN, 1, 'f-benefits'), { req: 1 })}</section>
  <section class="card" data-show="anyBen"><h2>Taxpayer and household</h2>
    <div class="grid">
      ${F('Marital status on December 31', sel('marital', MARITAL), { req: 1 })}
      ${F('Taxpayer’s age on December 31', inp('clientAge', 'number', null, 'min="0" max="120" inputmode="numeric"'), { req: 1, show: 'eitc' })}
    </div>
    <div class="grid" style="margin-top:14px">
      ${F('Did the spouse live in the home during the last 6 months of the year?', seg('spouseHome', ['Yes', 'No'], 0, 'f-spouseHome'), { req: 1, show: 'mfs' })}
      ${F('Lived in the U.S. more than half the year?', seg('usHalf', ['Yes', 'No'], 0, 'f-usHalf'), { req: 1, show: 'eitc' })}
      ${F('Can anyone claim the taxpayer as a dependent?', seg('claimable', ['No', 'Yes', 'Not sure'], 0, 'f-claimable'), { req: 1 })}
    </div>
    <div style="margin-top:14px">${F('Who else lived in the home?', seg('others', OTHERS, 1, 'f-others'), { req: 1 })}</div>
    <div style="margin-top:14px">${F('Household costs (rent, utilities, food)', seg('housePaid', ['Taxpayer paid more than half', 'Others helped pay', 'Not sure'], 0, 'f-housePaid'), { req: 1, show: 'hoh' })}</div>
    <div style="margin-top:14px">${F('Income sources', seg('income', INCOME, 1, 'f-income'), { req: 1 })}</div>
    <div class="grid" style="margin-top:14px">
      ${F('Self-employment records', seg('seRecords', ['Complete records', 'Partial records', 'No records'], 0, 'f-seRecords'), { req: 1, show: 'se' })}
    </div>
    <div class="grid" style="margin-top:14px">
      ${F('Any IRS letters this year?', seg('letter', ['No', 'Yes'], 0, 'f-letter'), { req: 1 })}
      ${F('If audited, can the taxpayer provide documents to prove eligibility and the credit amounts?', seg('auditDocs', ['Yes', 'Some', 'No'], 0, 'f-auditDocs'), { req: 1 })}
    </div>
  </section>
  <section class="card" data-show="disCard"><h2>Prior reduction or disallowance</h2><p class="why">Required. Ask separately about each credit claimed. If a credit was reduced or disallowed, Form 8862 may be required.</p>
    ${DISC.map(
      (
        b,
      ) => `<div data-show="dis-${b.k}" style="margin-bottom:14px">${F(`Was the ${b.label} ever reduced or disallowed by the IRS?`, seg('dis' + b.k, ['No', 'Yes', 'Not sure'], 0, 'f-dis' + b.k), { req: 1 })}
      <div data-show="f8862-${b.k}" style="margin-top:8px">${F('Form 8862 (recertification)', seg('f8862' + b.k, ['Completed in TaxSlayer', 'Not required (explain in step 2)'], 0, 'f-f8862' + b.k), { req: 1 })}</div></div>`,
    ).join('')}
  </section>
  <section class="card" data-show="ssnCard"><h2>Taxpayer SSN eligibility</h2><p class="why">Required for the CTC/ACTC and the AOTC. Record the answer only, never the number.</p>
    <div class="grid">
      <div data-show="ctc">${F('CTC/ACTC: Does the taxpayer (or at least one spouse on a joint return) have an SSN valid for employment, issued by the return due date?', seg('tpSsnCtc', ['Yes', 'No'], 0, 'f-tpSsnCtc'), { req: 1 })}</div>
      <div data-show="aotc">${F('AOTC: Does the taxpayer (or spouse, on a joint return) have an SSN valid for employment, issued by the return due date?', seg('tpSsnAotc', ['Yes', 'No'], 0, 'f-tpSsnAotc'), { req: 1 })}</div>
    </div>
    <div style="margin-top:14px">${F('How did you determine this?', seg('ssnHow', ['Saw Social Security card', 'SSA letter or record', 'Returning client – verified before, no change', 'Other'], 0, 'f-ssnHow'), { req: 1 })}</div>
    <div style="margin-top:8px" data-show="ssnHowOther">${F('Describe', inp('ssnHowOther'), { req: 1 })}</div>
  </section>
  <section class="card" data-show="kids"><h2>Children and dependents</h2><p class="why">First names only. One card per child.</p><div id="kids"></div><button type="button" class="add" data-act="add-kid">Add a child or dependent</button></section>
  <section class="card" data-show="aotc"><h2>Students (AOTC)</h2><div id="students"></div><button type="button" class="add" data-act="add-stu">Add a student</button></section>
  <section class="card" data-show="anyBen"><h2>Documents relied on</h2><p class="why">List the documents provided by the taxpayer that you relied on, and keep a copy of each. A note that you saw a document is not enough. Leave blank if none.</p>
    <label class="l" for="f-docsText">Documents and how they were obtained</label>
    <textarea data-k="docsText" id="f-docsText" placeholder="e.g. School enrollment letter showing taxpayer’s address, provided by taxpayer in person; copy kept"></textarea>
  </section>`;
  }
  function kidsH() {
    return s.kids
      .map(
        (c, i) => `<div class="sub" data-kid="${i}">
    <div class="sub-head"><h3>${esc(c.name || 'Child ' + (i + 1))}</h3><button type="button" class="rm" data-act="rm-kid" data-i="${i}">Remove</button></div>
    <div class="grid">
      ${F('First name', inp('name', 'text', `k${i}-name`), { req: 1 })}
      ${F('Relationship', sel('rel', REL, `k${i}-rel`), { req: 1 })}
      ${F('Age on Dec 31', inp('age', 'number', `k${i}-age`, 'min="0" max="120" inputmode="numeric"'), { req: 1 })}
      ${F('Months lived with taxpayer', inp('months', 'number', `k${i}-months`, 'min="0" max="12" inputmode="numeric"'), { req: 1 })}
    </div>
    <div class="grid" style="margin-top:14px">
      ${F('SSN valid for employment?', seg('ssn', ['Yes', 'No'], 0, `k${i}-ssn`), { req: 1 })}
      ${F('Could anyone else claim this child?', seg('otherClaim', ['No', 'Yes', 'Not sure'], 0, `k${i}-otherClaim`), { req: 1 })}
      ${F('Custody order or Form 8332?', seg('custody', ['Yes', 'No'], 0, `k${i}-custody`), { req: 1, show: 'custody' })}
      ${F('Age 19 or older: student or disabled?', seg('stud', ['Full-time student', 'Permanently disabled', 'Neither'], 0, `k${i}-stud`), { req: 1, show: 'over19' })}
    </div>
  </div>`,
      )
      .join('');
  }
  function stuH() {
    return s.students
      .map(
        (c, i) => `<div class="sub" data-stu="${i}">
    <div class="sub-head"><h3>${esc(c.name || 'Student ' + (i + 1))}</h3><button type="button" class="rm" data-act="rm-stu" data-i="${i}">Remove</button></div>
    <div class="grid">
      ${F('Student’s first name', inp('name', 'text', `s${i}-name`), { req: 1 })}
      ${F('Student has an SSN valid for employment, issued by the due date?', seg('ssn', ['Yes', 'No'], 0, `s${i}-ssn`), { req: 1 })}
      ${F('Form 1098-T received?', seg('f1098', ['Yes', 'No'], 0, `s${i}-f1098`), { req: 1 })}
      ${F('At least half-time for one term?', seg('half', ['Yes', 'No'], 0, `s${i}-half`), { req: 1 })}
    </div>
    <div class="grid" style="margin-top:14px">
      ${F('In the first 4 years of college?', seg('first4', ['Yes', 'No'], 0, `s${i}-first4`), { req: 1 })}
      ${F('Earlier years AOTC was claimed', seg('prior', ['0', '1', '2', '3', '4 or more', 'Not sure'], 0, `s${i}-prior`), { req: 1 })}
      ${F('Felony drug conviction?', seg('drug', ['No', 'Yes'], 0, `s${i}-drug`), { req: 1 })}
    </div>
  </div>`,
      )
      .join('');
  }
  function vis1() {
    const SH = {
      whoName: s.who === 'Someone else',
      methodOther: s.method === 'Other',
      anyBen: s.benefits.length > 0,
      eitc: on(s, 'EITC'),
      mfs: s.marital === 'Married filing separately',
      hoh: on(s, 'HOH'),
      se: has(s.income, 'Self-employment') && on(s, 'EITC'),
      kids: kidsOn(s),
      aotc: on(s, 'AOTC'),
      ctc: on(s, 'CTC/ACTC/ODC'),
      disCard: DISC.some((b) => on(s, b.b)),
      ssnCard: on(s, 'CTC/ACTC/ODC') || on(s, 'AOTC'),
      ssnHowOther: s.ssnHow === 'Other',
      'dis-EITC': on(s, 'EITC'),
      'dis-CTC': on(s, 'CTC/ACTC/ODC'),
      'dis-AOTC': on(s, 'AOTC'),
      'f8862-EITC': on(s, 'EITC') && /Yes|Not sure/.test(s.disEITC || ''),
      'f8862-CTC': on(s, 'CTC/ACTC/ODC') && /Yes|Not sure/.test(s.disCTC || ''),
      'f8862-AOTC': on(s, 'AOTC') && /Yes|Not sure/.test(s.disAOTC || ''),
    };
    root.querySelectorAll('#view [data-show]').forEach((el) => {
      const k = el.dataset.show;
      const kid = el.closest('[data-kid]');
      if (kid) {
        const c = s.kids[+kid.dataset.kid];
        el.hidden =
          k === 'custody'
            ? !(
                c.otherClaim === 'Yes' ||
                c.otherClaim === 'Not sure' ||
                has(s.others, 'Other parent of a child')
              )
            : k === 'over19'
              ? !(num(c.age) !== null && num(c.age) >= 19)
              : false;
        return;
      }
      el.hidden = !SH[k];
    });
    root.querySelectorAll('[data-kid] h3').forEach((h) => {
      const c = s.kids[+h.closest('[data-kid]').dataset.kid];
      h.textContent =
        c.name || 'Child ' + (+h.closest('[data-kid]').dataset.kid + 1);
    });
    root.querySelectorAll('[data-stu] h3').forEach((h) => {
      const c = s.students[+h.closest('[data-stu]').dataset.stu];
      h.textContent =
        c.name || 'Student ' + (+h.closest('[data-stu]').dataset.stu + 1);
    });
  }
  function miss1() {
    const m = [],
      a = (id, t) => m.push([id, t]);
    if (blank(s.client)) a('f-client', 'client name or file number');
    if (blank(s.preparer)) a('f-preparer', 'preparer');
    if (blank(s.date)) a('f-date', 'interview date');
    if (blank(s.ctype)) a('f-ctype', 'client type');
    if (blank(s.who)) a('f-who', 'who provided the information');
    if (s.who === 'Someone else' && blank(s.whoName))
      a('f-whoName', 'name of the person providing information');
    if (blank(s.method)) a('f-method', 'interview method');
    if (s.method === 'Other' && blank(s.methodOther))
      a('f-methodOther', 'interview method');
    if (blank(s.benefits)) {
      a('f-benefits', 'benefits claimed');
      return m;
    }
    if (blank(s.marital)) a('f-marital', 'marital status');
    if (on(s, 'EITC') && blank(s.clientAge)) a('f-clientAge', 'taxpayer’s age');
    if (s.marital === 'Married filing separately' && blank(s.spouseHome))
      a('f-spouseHome', 'where the spouse lived');
    if (on(s, 'EITC') && blank(s.usHalf)) a('f-usHalf', 'U.S. residency');
    if (blank(s.claimable))
      a('f-claimable', 'whether anyone can claim the taxpayer');
    if (blank(s.others)) a('f-others', 'who else lived in the home');
    if (on(s, 'HOH') && blank(s.housePaid)) a('f-housePaid', 'household costs');
    if (blank(s.income)) a('f-income', 'income sources');
    if (on(s, 'EITC') && has(s.income, 'Self-employment') && blank(s.seRecords))
      a('f-seRecords', 'self-employment records');
    DISC.forEach((b) => {
      if (!on(s, b.b)) return;
      if (blank(s['dis' + b.k]))
        a('f-dis' + b.k, `prior reduction or disallowance of the ${b.label}`);
      else if (s['dis' + b.k] !== 'No' && blank(s['f8862' + b.k]))
        a('f-f8862' + b.k, `Form 8862 for the ${b.label}`);
    });
    if (on(s, 'CTC/ACTC/ODC') && blank(s.tpSsnCtc))
      a('f-tpSsnCtc', 'taxpayer SSN eligibility for the CTC/ACTC');
    if (on(s, 'AOTC') && blank(s.tpSsnAotc))
      a('f-tpSsnAotc', 'taxpayer SSN eligibility for the AOTC');
    if ((on(s, 'CTC/ACTC/ODC') || on(s, 'AOTC')) && blank(s.ssnHow))
      a('f-ssnHow', 'how the SSN eligibility was determined');
    if (
      (on(s, 'CTC/ACTC/ODC') || on(s, 'AOTC')) &&
      s.ssnHow === 'Other' &&
      blank(s.ssnHowOther)
    )
      a('f-ssnHowOther', 'how the SSN eligibility was determined');
    if (blank(s.auditDocs))
      a('f-auditDocs', 'whether the taxpayer can provide documents if audited');
    if (blank(s.letter)) a('f-letter', 'IRS letters');
    if (kidsOn(s)) {
      if (on(s, 'CTC/ACTC/ODC') && !s.kids.length)
        a(null, 'add the children or dependents claimed');
      s.kids.forEach((c, i) => {
        const n = c.name || 'Child ' + (i + 1);
        ['name', 'rel', 'age', 'months', 'ssn', 'otherClaim'].forEach((f) => {
          if (blank(c[f]))
            a(
              `k${i}-${f}`,
              `${n}: ${f === 'otherClaim' ? 'could anyone else claim' : f === 'ssn' ? 'SSN valid for employment' : f}`,
            );
        });
        if (
          (c.otherClaim === 'Yes' ||
            c.otherClaim === 'Not sure' ||
            has(s.others, 'Other parent of a child')) &&
          blank(c.custody)
        )
          a(`k${i}-custody`, `${n}: custody order`);
        if (num(c.age) !== null && num(c.age) >= 19 && blank(c.stud))
          a(`k${i}-stud`, `${n}: student or disabled`);
      });
    }
    if (on(s, 'AOTC')) {
      if (!s.students.length) a(null, 'add the student');
      s.students.forEach((c, i) =>
        ['name', 'ssn', 'f1098', 'half', 'first4', 'prior', 'drug'].forEach(
          (f) => {
            if (blank(c[f]))
              a(`s${i}-${f}`, `${c.name || 'Student ' + (i + 1)}: ${f}`);
          },
        ),
      );
    }
    root.querySelectorAll('#view input[type="number"]').forEach((field) => {
      if (!field.closest('[hidden]') && !field.validity.valid) {
        m.push([
          field.id,
          `a valid value for ${field.labels[0]?.textContent?.toLowerCase() || 'the numeric field'}`,
        ]);
      }
    });
    return m;
  }

  /* ---------- STEP 2: risk-based questions ---------- */
  function generate() {
    const Q = [],
      A = [],
      Y = s.year || 'the tax year',
      K = kidsOn(s);
    const q = (id, risk, tags, text, why, o = {}) =>
      Q.push(Object.assign({ id, risk, tags, q: text, why, type: 'text' }, o));
    const al = (t) => A.push(t);
    const age = num(s.clientAge);
    if (K)
      s.kids.forEach((c) => {
        const n = c.name || 'the child',
          a = num(c.age),
          m = num(c.months),
          t = ['EITC', 'CTC', 'HOH'].filter((x) =>
            x === 'CTC' ? on(s, 'CTC/ACTC/ODC') : on(s, x),
          );
        q(
          'res-' + c.uid,
          'Standard',
          t,
          `Where did ${n} live during ${Y}, and with whom? About how many nights did ${n} stay with you?`,
          'Residency must be asked every year.',
        );
        if (!own(c) && c.rel) {
          q(
            'rel-' + c.uid,
            s.ctype === 'Returning client' ? 'Standard' : 'High',
            t,
            `How exactly is ${n} related to you (for example, your daughter’s son)? Why is ${n} in your care?`,
            `${n} is not the taxpayer’s own child (${c.rel.toLowerCase()}).`,
          );
          q(
            'par-' + c.uid,
            'High',
            t,
            `Where do ${n}’s parents live? Did ${n} live with either parent for more than half of ${Y}? Why aren’t the parents claiming ${n}? Is your income higher than theirs?`,
            'A parent may have priority to claim the child.',
          );
        }
        if (c.rel === 'Foster child')
          q(
            'fos-' + c.uid,
            'High',
            t,
            `Which agency or court placed ${n} with you, and on what date?`,
            'Foster child must be placed by an authorized agency or court.',
          );
        if (m !== null && m <= 6)
          q(
            'mon-' + c.uid,
            'High',
            t,
            `${n} lived with you ${m} month${m === 1 ? '' : 's'}. Where did ${n} live the rest of the year? Was ${n} away only temporarily (school, hospital, detention)?`,
            'Residency test requires more than half the year.',
          );
        if (c.otherClaim === 'Yes' || c.otherClaim === 'Not sure')
          q(
            'oth-' + c.uid,
            'High',
            t,
            `Who else could claim ${n}? Do they plan to? How many nights did ${n} spend with you and with them? Whose income is higher?`,
            'Possible tie-breaker situation.',
          );
        if (
          c.custody === 'Yes' &&
          (c.otherClaim !== 'No' || has(s.others, 'Other parent of a child'))
        )
          q(
            'cus-' + c.uid,
            'Medium',
            t,
            `What does the custody order or Form 8332 say about who has custody of ${n} and who may claim ${n}?`,
            'Custody documents affect who may claim the child.',
          );
        if (a !== null && a >= 19 && c.stud === 'Full-time student')
          q(
            'stu-' + c.uid,
            'Medium',
            ['EITC'],
            `Which school did ${n} attend, and was ${n} a full-time student for at least 5 months of ${Y}?`,
            'Ages 19 to 23 must be full-time students for EITC.',
          );
        if (a !== null && a >= 19 && c.stud === 'Permanently disabled')
          q(
            'dis-' + c.uid,
            'Medium',
            ['EITC'],
            `Has a doctor determined that ${n}’s condition is permanent and that ${n} can’t work? Did ${n} work in ${Y}?`,
            'Disability must be permanent and total.',
          );
        if (
          c.rel === 'Son or daughter' &&
          age !== null &&
          a !== null &&
          age - a < 14
        )
          q(
            'gap-' + c.uid,
            'High',
            t,
            `Please confirm how you are related to ${n}. Is ${n} your biological child, adopted child, or stepchild?`,
            `Small age difference between taxpayer (${age}) and child (${a}).`,
          );
        if (
          on(s, 'EITC') &&
          a !== null &&
          a >= 19 &&
          a < 24 &&
          c.stud === 'Neither'
        )
          al(
            `${n} is ${a} and is neither a full-time student nor disabled: not a qualifying child for EITC.`,
          );
        if (
          on(s, 'EITC') &&
          a !== null &&
          a >= 24 &&
          c.stud !== 'Permanently disabled'
        )
          al(
            `${n} is ${a}: not a qualifying child for EITC unless permanently and totally disabled.`,
          );
        if (on(s, 'CTC/ACTC/ODC') && a !== null && a >= 17)
          al(
            `${n} is ${a}: not eligible for the Child Tax Credit. Check the Credit for Other Dependents.`,
          );
        if (c.ssn === 'No')
          al(
            `${n} has no SSN valid for employment: can’t be a qualifying child for EITC or CTC (may qualify for ODC).`,
          );
      });
    if (s.marital === 'Married filing separately') {
      if (s.spouseHome === 'Yes')
        q(
          'sp1',
          'High',
          ['HOH', 'EITC'],
          `Your spouse lived in your home during the last 6 months of ${Y}. Do you have a written separation agreement or decree? Where does your spouse live now?`,
          'Can’t file HOH; EITC is allowed only under the separated-spouse rules.',
        );
      else
        q(
          'sp2',
          'Medium',
          ['HOH', 'EITC'],
          `When did you and your spouse stop living together, and where does your spouse live?`,
          'Married taxpayer not filing jointly.',
        );
    }
    if (on(s, 'HOH')) {
      q(
        'hoh1',
        'Standard',
        ['HOH'],
        `About how much were rent or mortgage, utilities, repairs, insurance, and food eaten at home each month, and who paid them?`,
        'HOH requires paying more than half the cost of keeping up the home.',
      );
      q(
        'hoh2',
        'Standard',
        ['HOH'],
        `Who is your qualifying person for Head of Household, and did they live with you more than half the year?`,
        'HOH requires a qualifying person.',
      );
      if (s.housePaid && s.housePaid !== 'Taxpayer paid more than half')
        q(
          'hoh3',
          'High',
          ['HOH'],
          `Who else helped pay household costs, and about how much did each person pay?`,
          'Taxpayer may not have paid more than half.',
        );
    }
    if (K && has(s.others, 'Partner (boyfriend or girlfriend)'))
      q(
        'ptr',
        'Medium',
        ['EITC', 'CTC', 'HOH'],
        `Your partner lives in the home. Is your partner the parent of any of the children? Is your partner claiming anyone, and did they help pay household costs?`,
        'Another adult who may claim the children lives in the home.',
      );
    if (K && has(s.others, 'Other parent of a child'))
      q(
        'op',
        'High',
        ['EITC', 'CTC', 'HOH'],
        `The other parent of a child lives with you. Which of you will claim each child, and whose income is higher?`,
        'Tie-breaker rules apply when parents live together.',
      );
    if (
      K &&
      (has(s.others, 'Taxpayer’s parent(s)') ||
        has(s.others, 'Other relatives'))
    )
      q(
        'rel',
        'Medium',
        ['EITC', 'CTC', 'HOH'],
        `Is anyone else in your home claiming any of these children or filing as Head of Household?`,
        'Other relatives in the home may claim the same child.',
      );
    if (on(s, 'EITC') && s.usHalf === 'No')
      q(
        'us',
        'High',
        ['EITC'],
        `Where was your main home during ${Y}, and how long were you outside the United States?`,
        'EITC requires a main home in the U.S. for more than half the year.',
      );
    if (s.claimable === 'Yes' || s.claimable === 'Not sure')
      q(
        'clm',
        'High',
        ['EITC', 'CTC'],
        `Who could claim you as a dependent, and do they plan to?`,
        'Taxpayer may be someone else’s dependent or qualifying child.',
      );
    if (on(s, 'EITC') && has(s.income, 'Self-employment')) {
      q(
        'se1',
        'Standard',
        ['EITC'],
        `What kind of self-employment work do you do? How do customers find you and pay you? Do you have a business license, cards, or advertising?`,
        'Confirms the business is real.',
      );
      if (s.seRecords && s.seRecords !== 'Complete records')
        q(
          'se2',
          'High',
          ['EITC'],
          `How did you figure your business income and expenses without complete records? What can you show (bank or app statements, a notebook, invoices)?`,
          'Income and expenses must be reasonably reconstructed.',
        );
      q(
        'se3',
        'Standard',
        ['EITC'],
        'I explained to the taxpayer how to keep business records going forward.',
        'Preparer confirmation.',
        { type: 'check', who: 'prep' },
      );
    }
    if (on(s, 'EITC') && !s.kids.length)
      al(
        'EITC without a qualifying child: confirm the taxpayer (or spouse) meets the age requirement.',
      );
    if (on(s, 'AOTC'))
      s.students.forEach((c) => {
        const n = c.name || 'the student';
        q(
          'aot-' + c.uid,
          'Standard',
          ['AOTC'],
          `What school does ${n} attend, in what program, and does it lead to a degree or credential? Who paid the tuition and required books, and how much?`,
          'AOTC requires qualified expenses at an eligible school.',
        );
        if (c.f1098 === 'No')
          q(
            't98-' + c.uid,
            'High',
            ['AOTC'],
            `${n} has no Form 1098-T. What shows enrollment and payment (tuition statement, receipts)?`,
            'Form 1098-T is generally required.',
          );
        if (c.prior === 'Not sure')
          q(
            'pri-' + c.uid,
            'Medium',
            ['AOTC'],
            `In how many earlier years was the American Opportunity Credit claimed for ${n}?`,
            'AOTC is limited to 4 years.',
          );
        if (c.half === 'No')
          al(
            `${n} was not enrolled at least half-time: not eligible for AOTC.`,
          );
        if (c.first4 === 'No')
          al(
            `${n} already completed the first 4 years of college: not eligible for AOTC.`,
          );
        if (c.prior === '4 or more')
          al(`AOTC was already claimed 4 years for ${n}: not eligible.`);
        if (c.ssn === 'No')
          al(
            `${n} has no SSN valid for employment issued by the due date: not eligible for AOTC.`,
          );
        if (c.drug === 'Yes')
          al(`${n} has a felony drug conviction: not eligible for AOTC.`);
      });
    DISC.forEach((b) => {
      const v = s['dis' + b.k];
      if (!on(s, b.b) || !v || v === 'No') return;
      q(
        'dis-' + b.k,
        'High',
        [b.k],
        `For what year was the ${b.label} reduced or disallowed, and why? Is a 2-year or 10-year ban in effect? Has Form 8862 been filed and accepted since then?`,
        s['f8862' + b.k] === 'Completed in TaxSlayer'
          ? 'Prior reduction or disallowance; Form 8862 completed.'
          : 'Prior reduction or disallowance, and Form 8862 marked not required: record why.',
      );
    });
    if (on(s, 'CTC/ACTC/ODC') && s.tpSsnCtc === 'No')
      al(
        'Taxpayer SSN is not eligible for the CTC/ACTC: those credits can’t be claimed (check the Credit for Other Dependents).',
      );
    if (on(s, 'AOTC') && s.tpSsnAotc === 'No')
      al(
        'Taxpayer SSN is not eligible for the AOTC: the credit can’t be claimed.',
      );
    if (s.auditDocs === 'No')
      q(
        'aud',
        'Medium',
        ['Review'],
        'You said you couldn’t provide documents if the return is audited. What records do you have, and what could you get?',
        'Taxpayer may not be able to substantiate the claim.',
      );
    if (s.letter === 'Yes')
      q(
        'let',
        'Medium',
        ['Review'],
        `What IRS letter did you receive (letter number and tax year), and what did it ask for?`,
        'Open IRS correspondence.',
      );
    if (s.who === 'Someone else')
      q(
        'who',
        'Medium',
        ['Review'],
        `Why are you providing the information instead of the taxpayer?`,
        'Information is not coming from the taxpayer.',
      );
    if (s.method && s.method !== 'In person')
      q(
        'rem',
        'Medium',
        ['Review'],
        `How were the taxpayer’s documents received, and were copies saved to the file?`,
        'Interview not in person.',
        { who: 'prep' },
      );
    q(
      'more',
      'Standard',
      ['Review'],
      'Anything else that seemed incorrect, inconsistent, or incomplete? Write the question you asked and the answer.',
      'Optional.',
      { who: 'prep', optional: true },
    );
    const order = { High: 0, Medium: 1, Standard: 2 };
    Q.sort((x, y) => order[x.risk] - order[y.risk]);
    return { Q, A };
  }
  function speaker() {
    return s.who === 'Spouse'
      ? 'Spouse'
      : s.who === 'Someone else'
        ? s.whoName || 'Third party'
        : 'Taxpayer';
  }
  function step2() {
    const { Q, A } = generate(),
      hi = Q.filter((x) => x.risk === 'High').length,
      me = Q.filter((x) => x.risk === 'Medium').length;
    const level = hi ? 'High' : me ? 'Medium' : 'Standard';
    Q.forEach((x) => {
      if (!isInq(x)) return;
      if (s.ans[x.id + '_who'] == null) s.ans[x.id + '_who'] = speaker();
      if (s.ans[x.id + '_date'] == null) s.ans[x.id + '_date'] = s.date;
    });
    s.custom.forEach((c) => {
      if (c.who == null) c.who = speaker();
      if (c.date == null) c.date = s.date;
    });
    return `
  <section class="card"><h2>Follow-up questions</h2>
    <p class="why">Ask each question and write what ${esc(speaker().toLowerCase() === 'taxpayer' ? 'the taxpayer' : speaker())} said, in their words. High-risk questions are first.</p>
    <div class="risk"><span>Risk level:</span><span class="badge b-${level}">${level}</span><span class="badge b-High">${hi} high</span><span class="badge b-Medium">${me} medium</span></div>
    ${A.map((t) => `<div class="alert">⚠ ${esc(t)}</div>`).join('')}
  </section>
  ${Q.map((x) => {
    const id = 'q-' + x.id;
    if (x.type === 'check')
      return `<div class="qcard ${x.risk}"><div class="qmeta"><span class="badge b-${x.risk}">${x.risk}</span>${esc(x.tags.join(' · '))}</div><label class="check" id="${id}"><input type="checkbox" data-ans="${x.id}"><span class="req">${esc(x.q)}</span></label></div>`;
    return `<div class="qcard ${x.risk}"><div class="qmeta"><span class="badge b-${x.risk}">${x.risk}</span>${esc(x.tags.join(' · '))}${x.who === 'prep' ? ' · Preparer note' : ''}</div>
      <p class="qtext${x.optional ? '' : ' req'}">${esc(x.q)}</p><p class="qwhy">${esc(x.why)}</p>
      <label class="l" for="${id}">${x.who === 'prep' ? 'Preparer note' : 'Answer received'}</label><textarea id="${id}" data-ans="${x.id}"></textarea>${isInq(x) ? inqH(x.id) : ''}</div>`;
  }).join('')}
  <section class="card"><h2>Your own questions</h2><p class="why">Add any other question you asked.</p>
    <div id="custom">${s.custom
      .map(
        (
          c,
          i,
        ) => `<div class="sub" data-cus="${i}"><div class="sub-head"><h3>Question ${i + 1}</h3><button type="button" class="rm" data-act="rm-cus" data-i="${i}">Remove</button></div>
      <label class="l req" for="c${i}-q">Question asked</label><input type="text" id="c${i}-q" data-cq="${i}" autocomplete="off">
      <label class="l req" for="c${i}-d" style="margin-top:10px">What seemed incorrect, inconsistent, or incomplete?</label><input type="text" id="c${i}-d" data-cf="${i}|disc" autocomplete="off">
      <label class="l req" for="c${i}-a" style="margin-top:10px">Answer received</label><textarea id="c${i}-a" data-ca="${i}"></textarea>
      <div class="grid" style="margin-top:10px">
        <div class="f"><label class="l req" for="c${i}-w">Asked of</label><input type="text" id="c${i}-w" data-cf="${i}|who" autocomplete="off"></div>
        <div class="f"><label class="l req" for="c${i}-t">Date asked</label><input type="date" id="c${i}-t" data-cf="${i}|date"></div>
        <div class="f"><label class="l req" for="c${i}-e">Effect on the return</label><select id="c${i}-e" data-cf="${i}|eff"><option value="">Select</option>${EFFECTS.map((o) => `<option>${esc(o)}</option>`).join('')}</select></div>
      </div>
      <label class="l" for="c${i}-n" style="margin-top:10px">Explain the effect</label><input type="text" id="c${i}-n" data-cf="${i}|effN" autocomplete="off"></div>`,
      )
      .join('')}</div>
    <button type="button" class="add" data-act="add-cus">Add a question</button>
  </section>`;
  }
  function inqH(id) {
    return `<div class="grid" style="margin-top:10px">
  <div class="f"><label class="l req" for="q-${id}_who">Asked of</label><input type="text" id="q-${id}_who" data-ans="${id}_who" autocomplete="off"></div>
  <div class="f"><label class="l req" for="q-${id}_date">Date asked</label><input type="date" id="q-${id}_date" data-ans="${id}_date"></div>
  <div class="f"><label class="l req" for="q-${id}_eff">Effect on the return</label><select id="q-${id}_eff" data-ans="${id}_eff"><option value="">Select</option>${EFFECTS.map((o) => `<option>${esc(o)}</option>`).join('')}</select></div></div>
  <div class="f" style="margin-top:8px"><label class="l${s.ans[id + '_eff'] && s.ans[id + '_eff'] !== EFFECTS[0] ? ' req' : ''}" for="q-${id}_effN">Explain the effect</label><input type="text" id="q-${id}_effN" data-ans="${id}_effN" autocomplete="off"></div>`;
  }
  function miss2() {
    const m = [],
      { Q } = generate();
    Q.forEach((x) => {
      if (x.optional) return;
      const v = s.ans[x.id];
      if (x.type === 'check' ? !v : blank(v))
        m.push([
          'q-' + x.id,
          x.type === 'check' ? 'preparer confirmation' : 'answer to: ' + x.q,
        ]);
      if (isInq(x)) {
        const A = s.ans;
        if (blank(A[x.id + '_who']))
          m.push([`q-${x.id}_who`, 'who the question was asked of']);
        if (blank(A[x.id + '_date'])) m.push([`q-${x.id}_date`, 'date asked']);
        if (blank(A[x.id + '_eff']))
          m.push([`q-${x.id}_eff`, 'effect on the return']);
        else if (A[x.id + '_eff'] !== EFFECTS[0] && blank(A[x.id + '_effN']))
          m.push([`q-${x.id}_effN`, 'explanation of the effect on the return']);
      }
    });
    s.custom.forEach((c, i) => {
      if (blank(c.q)) m.push([`c${i}-q`, 'your question']);
      if (blank(c.disc)) m.push([`c${i}-d`, 'what seemed inconsistent']);
      if (blank(c.a)) m.push([`c${i}-a`, 'answer to your question']);
      if (blank(c.who)) m.push([`c${i}-w`, 'who the question was asked of']);
      if (blank(c.date)) m.push([`c${i}-t`, 'date asked']);
      if (blank(c.eff)) m.push([`c${i}-e`, 'effect on the return']);
      else if (c.eff !== EFFECTS[0] && blank(c.effN))
        m.push([`c${i}-n`, 'explanation of the effect on the return']);
    });
    return m;
  }

  /* ---------- STEP 3: notes ---------- */
  function buildNotes() {
    const S = speaker(),
      Y = s.year,
      L = [],
      { Q } = generate();
    const st = (t) => `${S} stated ${t}`;
    const me = s.who === 'Taxpayer',
      tp = me ? 'they' : 'the taxpayer',
      tps = me ? 'their' : 'the taxpayer’s',
      was = me ? 'were' : 'was',
      has_ = me ? 'have' : 'has';
    const meth =
      {
        'In person': 'in person',
        Phone: 'by phone',
        Video: 'by video call',
        Other: s.methodOther ? `by ${s.methodOther}` : 'by other means',
      }[s.method] || '';
    const from =
      s.who === 'Taxpayer'
        ? 'the taxpayer'
        : s.who === 'Spouse'
          ? 'the taxpayer’s spouse'
          : `${s.whoName || 'a third party'}`;
    const sec = (t, lines) => {
      if (lines.length) L.push({ h: t, lines });
    };
    sec('INTERVIEW', [
      `On ${usDate(s.date)}${s.time ? ' at ' + s.time : ''}, ${s.preparer} interviewed ${from} ${meth} regarding the ${Y} tax return for ${s.client} (${(s.ctype || '').toLowerCase()}). Benefits claimed: ${listText(s.benefits)}.`,
    ]);
    const f = [];
    f.push(
      st(
        `${tps} marital status on December 31, ${Y} was ${(s.marital || '').toLowerCase()}.`,
      ),
    );
    if (s.marital === 'Married filing separately')
      f.push(
        st(
          s.spouseHome === 'Yes'
            ? 'the spouse lived in the home during the last 6 months of the year.'
            : 'the spouse did not live in the home during the last 6 months of the year.',
        ),
      );
    if (on(s, 'EITC')) {
      if (!blank(s.clientAge))
        f.push(st(`${tp} ${was} ${s.clientAge} years old on December 31.`));
      f.push(
        st(
          s.usHalf === 'Yes'
            ? `${tps} main home was in the United States for more than half the year.`
            : `${tps} main home was NOT in the United States for more than half the year.`,
        ),
      );
    }
    f.push(
      st(
        s.claimable === 'No'
          ? `no one else can claim ${me ? 'them' : 'the taxpayer'} as a dependent.`
          : s.claimable === 'Yes'
            ? `someone else may be able to claim ${me ? 'them' : 'the taxpayer'} as a dependent.`
            : `they were not sure whether someone else can claim ${me ? 'them' : 'the taxpayer'}.`,
      ),
    );
    f.push(
      st(
        has(s.others, 'No one else')
          ? 'no other adults lived in the home.'
          : `the following also lived in the home: ${listText(s.others.map((x) => x.toLowerCase()))}.`,
      ),
    );
    if (on(s, 'HOH'))
      f.push(
        st(
          s.housePaid === 'Taxpayer paid more than half'
            ? `${tp} paid more than half the cost of keeping up the home.`
            : s.housePaid === 'Others helped pay'
              ? 'others helped pay household costs.'
              : 'they were not sure who paid more than half of household costs.',
        ),
      );
    f.push(
      st(
        `${tps} income came from: ${listText(s.income.map((x) => x.toLowerCase()))}.`,
      ),
    );
    if (on(s, 'EITC') && has(s.income, 'Self-employment'))
      f.push(
        st(
          `${tp} ${has_} ${(s.seRecords || '').toLowerCase()} for self-employment income and expenses.`,
        ),
      );
    if (kidsOn(s))
      s.kids.forEach((c) => {
        const bits = [
          `${c.name} (${(c.rel || '').toLowerCase()}, age ${c.age}) lived with ${me ? 'them' : 'the taxpayer'} ${c.months} month${c.months == 1 ? '' : 's'} in ${Y}`,
        ];
        bits.push(
          c.ssn === 'Yes'
            ? 'has an SSN valid for employment'
            : 'does NOT have an SSN valid for employment',
        );
        bits.push(
          c.otherClaim === 'No'
            ? 'no one else could claim them'
            : c.otherClaim === 'Yes'
              ? 'someone else could claim them'
              : 'they were not sure whether someone else could claim them',
        );
        if (!blank(c.custody))
          bits.push(
            c.custody === 'Yes'
              ? 'there is a custody order or Form 8332'
              : 'there is no custody order or Form 8332',
          );
        if (!blank(c.stud))
          bits.push(
            c.stud === 'Neither'
              ? 'they are neither a full-time student nor disabled'
              : `they are ${c.stud.toLowerCase()}`,
          );
        f.push(st(listText(bits) + '.'));
      });
    if (on(s, 'AOTC'))
      s.students.forEach((c) => {
        f.push(
          st(
            `${c.name} ${c.ssn === 'Yes' ? 'has' : 'does NOT have'} an SSN valid for employment issued by the due date, ${c.f1098 === 'Yes' ? 'received' : 'did NOT receive'} Form 1098-T, ${c.half === 'Yes' ? 'was' : 'was NOT'} enrolled at least half-time, ${c.first4 === 'Yes' ? 'is' : 'is NOT'} in the first 4 years of college, AOTC was claimed in ${c.prior === 'Not sure' ? 'an unknown number of' : c.prior} earlier year(s), and ${c.drug === 'Yes' ? 'HAS' : 'has no'} felony drug conviction.`,
          ),
        );
      });
    DISC.forEach((b) => {
      if (!on(s, b.b)) return;
      const v = s['dis' + b.k],
        f8 = (s['f8862' + b.k] || '')
          .replace(' (explain in step 2)', '')
          .toLowerCase();
      f.push(
        `Preparer asked whether the ${b.label} was previously reduced or disallowed. ` +
          st(
            v === 'No'
              ? 'it was not.'
              : v === 'Yes'
                ? `it was. Form 8862: ${f8}.`
                : `they were not sure. Form 8862: ${f8}.`,
          ),
      );
    });
    if (on(s, 'CTC/ACTC/ODC') || on(s, 'AOTC')) {
      const how =
        s.ssnHow === 'Other' ? (s.ssnHowOther || '').trim() : s.ssnHow || '';
      if (on(s, 'CTC/ACTC/ODC'))
        f.push(
          `Preparer determined the taxpayer’s SSN ${s.tpSsnCtc === 'Yes' ? 'IS' : 'is NOT'} eligible to claim the CTC/ACTC (valid for employment and issued by the return due date). Basis: ${how}.`,
        );
      if (on(s, 'AOTC'))
        f.push(
          `Preparer determined the taxpayer’s SSN ${s.tpSsnAotc === 'Yes' ? 'IS' : 'is NOT'} eligible to claim the AOTC (valid for employment and issued by the return due date). Basis: ${how}.`,
        );
    }
    f.push(
      `Preparer asked whether the taxpayer could provide documentation to substantiate eligibility and the credit amounts if the return is audited. ` +
        st(
          s.auditDocs === 'Yes'
            ? 'they could.'
            : s.auditDocs === 'Some'
              ? 'they could provide some documentation.'
              : 'they could not.',
        ),
    );
    f.push(
      st(
        s.letter === 'Yes'
          ? `${tp} received IRS letters this year.`
          : `${tp} did not receive IRS letters this year.`,
      ),
    );
    sec('INFORMATION PROVIDED', f);
    const fq = [];
    Q.forEach((x) => {
      const v = s.ans[x.id];
      if (x.type === 'check') {
        if (v) fq.push(`Preparer: ${x.q}`);
        return;
      }
      if (blank(v)) return;
      if (x.who === 'prep') {
        fq.push(`Preparer note (${x.q.replace(/\?.*$/, '?')}): ${v.trim()}`);
        return;
      }
      if (!isInq(x)) {
        fq.push(`Asked: ${x.q}\n${S} stated: ${v.trim()}`);
        return;
      }
      const A = s.ans,
        w = (A[x.id + '_who'] || S).trim();
      fq.push(
        `Discrepancy identified: ${x.why}\nAsked: ${x.q}\nAsked of: ${w}, on ${usDate(A[x.id + '_date'] || s.date)}\n${w} stated: ${v.trim()}\nEffect on return: ${A[x.id + '_eff'] || ''}${blank(A[x.id + '_effN']) ? '' : ' – ' + A[x.id + '_effN'].trim()}`,
      );
    });
    s.custom.forEach((c) => {
      if (blank(c.q) || blank(c.a)) return;
      const w = (c.who || S).trim();
      fq.push(
        `Discrepancy identified: ${(c.disc || '').trim()}\nAsked: ${c.q.trim()}\nAsked of: ${w}, on ${usDate(c.date || s.date)}\n${w} stated: ${c.a.trim()}\nEffect on return: ${c.eff || ''}${blank(c.effN) ? '' : ' – ' + c.effN.trim()}`,
      );
    });
    sec('FOLLOW-UP QUESTIONS', fq);
    const hi = Q.filter((x) => x.risk === 'High').length,
      md = Q.filter((x) => x.risk === 'Medium').length;
    sec('RISK REVIEW', [
      `Risk level: ${hi ? 'High' : md ? 'Medium' : 'Standard'} (${hi} high-risk and ${md} medium-risk items reviewed with follow-up questions above).`,
    ]);
    if (!blank(s.docsText)) sec('DOCUMENTS RELIED ON', [s.docsText.trim()]);
    return L;
  }
  const ATTEST =
    'Based on the information provided and the follow-up questions above, the preparer has no knowledge or reason to know that any information used to determine eligibility for, or the amount of, the benefits claimed is incorrect, inconsistent, or incomplete. These notes, including each question asked, whom it was asked of, when, the answer received, and its effect on the return, were recorded at the time of the interview.';
  const RET = () =>
    [
      [
        'r8867',
        'Form 8867 (Rev. November 2026) was completed in TaxSlayer; a copy is kept in the client file.',
      ],
      [
        'rWork',
        'The credit computation worksheets are kept in the client file.',
      ],
    ]
      .concat(
        blank(s.docsText)
          ? []
          : [
              [
                'rDocs',
                'Copies of the documents provided by the taxpayer that I relied on are kept in the client file.',
              ],
            ],
      )
      .concat([
        [
          'rSrc',
          'This record of how, when, and from whom the information was obtained is kept in the client file.',
        ],
        [
          'rInq',
          'These notes of the questions asked, the answers received, and any additional inquiries are kept in the client file.',
        ],
      ]);
  function notesText() {
    const L = buildNotes();
    let t = `SANTIAGO TAXES\nDUE DILIGENCE NOTES – ${s.client} – Tax year ${s.year}\n\n`;
    L.forEach((sec) => {
      t += sec.h + '\n' + sec.lines.join('\n\n') + '\n\n';
    });
    t += `RECORD RETENTION (3 years)\n${RET()
      .map(([k, l]) => (s[k] ? '[X] ' : '[ ] ') + l)
      .join(
        '\n',
      )}\n\nCONCLUSION\n${ATTEST}\nPreparer: ${s.sig || ''}   Date: ${usDate(s.date)}`;
    return t;
  }
  function step3() {
    return `
  <section class="card"><h2>Interview notes</h2><p class="why">Written from your answers. To change something, go Back and edit it.</p>
    <div class="notes" id="notes"></div>
    <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost" data-act="copy">Copy notes for TaxSlayer</button></div>
  </section>
  <section class="card"><h2>Record retention</h2><p class="why">Keep these records for 3 years.</p>
    ${RET()
      .map(
        ([k, l]) =>
          `<label class="check" id="f-${k}"><input type="checkbox" data-k="${k}"><span class="req">${esc(l)}</span></label>`,
      )
      .join('')}
  </section>
  <section class="card"><h2>Preparer conclusion</h2>
    <label class="check" id="f-attest"><input type="checkbox" data-k="attest"><span class="req">${esc(ATTEST)}</span></label>
    <div class="grid" style="margin-top:10px">${F('Preparer signature (type full name)', inp('sig'), { req: 1 })}</div>
    <p class="fine">Answers stay in this window until you close it. Download the PDF to keep a copy. Don’t write SSNs, ITINs, birth dates, or account numbers.</p>
  </section>`;
  }
  function miss3() {
    const m = [];
    RET()
      .map((x) => x[0])
      .concat(['attest'])
      .forEach((k) => {
        if (!s[k]) m.push(['f-' + k, 'all the checkboxes']);
      });
    if (blank(s.sig)) m.push(['f-sig', 'preparer signature']);
    return m;
  }

  /* ---------- PDF ---------- */
  function buildPdf(jsPDF) {
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const W = doc.internal.pageSize.getWidth(),
      H = doc.internal.pageSize.getHeight(),
      M = 54,
      CW = W - 2 * M;
    let y = M;
    const INK = [23, 23, 23],
      MUTED = [82, 82, 82],
      ACC = [98, 49, 145];
    const ensure = (h) => {
      if (y + h > H - M - 12) {
        doc.addPage();
        y = M;
      }
    };
    const text = (str, o = {}) => {
      const size = o.size || 10.5,
        ind = o.indent || 0;
      doc.setFont(
        'helvetica',
        o.bold ? 'bold' : o.italic ? 'italic' : 'normal',
      );
      doc.setFontSize(size);
      doc.setTextColor(...(o.color || INK));
      const lines = doc.splitTextToSize(String(str), CW - ind),
        lh = size * 1.35;
      lines.forEach((l) => {
        ensure(lh);
        doc.text(l, M + ind, y + size);
        y += lh;
      });
      y += o.gap ?? 4;
    };
    const head = (t) => {
      ensure(40);
      y += 4;
      text(t, { size: 10, bold: true, color: ACC, gap: 2 });
      doc.setDrawColor(...ACC);
      doc.setLineWidth(0.8);
      doc.line(M, y, W - M, y);
      y += 8;
    };
    doc.setProperties({ title: 'Due Diligence Interview Notes' });
    text('Santiago Taxes', { size: 11, bold: true, color: ACC, gap: 4 });
    text('Due Diligence Interview Notes', { size: 20, bold: true, gap: 8 });
    doc.setDrawColor(...ACC);
    doc.setLineWidth(1);
    doc.line(M, y, W - M, y);
    y += 12;
    text(
      `Client: ${s.client}     Tax year: ${s.year}     Preparer: ${s.preparer}     Date: ${usDate(s.date)}`,
      { size: 9.5, color: MUTED, gap: 8 },
    );
    buildNotes().forEach((sec) => {
      head(sec.h);
      sec.lines.forEach((line) => {
        if (line.includes('\n')) {
          const parts = line.split('\n');
          ensure(56);
          parts.forEach((p, i) => {
            const last = i === parts.length - 1;
            if (p.startsWith('Discrepancy identified: '))
              text(p, { size: 9.5, italic: true, color: MUTED, gap: 1 });
            else if (p.startsWith('Asked: '))
              text(p, { size: 10, bold: true, gap: 1 });
            else text(p, { size: 10.5, indent: 12, gap: last ? 8 : 1 });
          });
        } else text(line, { gap: 6 });
      });
    });
    head('RECORD RETENTION');
    RET().forEach(([k, t]) => text(`${s[k] ? '[X]' : '[ ]'} ${t}`, { gap: 3 }));
    const yy = parseInt(s.year, 10);
    if (!isNaN(yy)) {
      const d = new Date(
        Math.max(new Date(yy + 1, 3, 15).getTime(), Date.now()),
      );
      d.setFullYear(d.getFullYear() + 3);
      text(
        `Keep until at least ${d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}.`,
        { size: 9.5, color: MUTED, gap: 6 },
      );
    }
    head('PREPARER CONCLUSION');
    text(ATTEST, { gap: 10 });
    ensure(40);
    doc.setDrawColor(...MUTED);
    doc.line(M, y + 18, M + 240, y + 18);
    text(' ', { gap: 14 });
    text(`${s.sig}     ${usDate(s.date)}`, { bold: true, gap: 2 });
    text('Preparer signature (typed) and date', { size: 8.5, color: MUTED });
    const n = doc.getNumberOfPages(),
      stamp = 'Generated ' + new Date().toLocaleString('en-US');
    for (let p = 1; p <= n; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(
        `Santiago Taxes  |  Due diligence interview  |  ${stamp}`,
        M,
        H - 28,
      );
      doc.text(`Page ${p} of ${n}`, W - M, H - 28, { align: 'right' });
    }
    return doc.output('blob');
  }
  let disposed = false;
  async function savePdf() {
    const button = byId('nextBtn');
    button.disabled = true;
    msg('Preparing PDF…');
    try {
      const { jsPDF } = await import('jspdf');
      if (disposed) return;
      if (step !== 3 || miss3().length) {
        msg('Review the required fields before downloading.', 'err');
        return;
      }
      const url = URL.createObjectURL(buildPdf(jsPDF));
      const link = document.createElement('a');
      const safeName = s.client
        .trim()
        .replace(/[^\p{L}\p{N} _-]/gu, '')
        .replace(/\s+/g, '-')
        .slice(0, 60);
      link.href = url;
      link.download = `Due-Diligence_${safeName || 'client'}_${s.year}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      msg('PDF download started.', 'ok');
    } catch {
      if (!disposed) msg('Couldn’t download the PDF. Please try again.', 'err');
    } finally {
      if (!disposed) button.disabled = false;
    }
  }

  /* ---------- render & apply ---------- */
  function msg(t, k) {
    const m = byId('msg');
    m.textContent = t || '';
    m.className = k || '';
  }
  function render() {
    const v = byId('view');
    v.innerHTML = step === 1 ? step1() : step === 2 ? step2() : step3();
    if (step === 1) {
      byId('kids').innerHTML = kidsH();
      byId('students').innerHTML = stuH();
    }
    apply();
    if (step === 1) vis1();
    if (step === 3) byId('notes').textContent = notesText();
    root.querySelectorAll('.steps li').forEach((li) => {
      const n = +li.dataset.step;
      li.classList.toggle('on', n === step);
      li.classList.toggle('done', n < step);
      if (n === step) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
    byId('backBtn').hidden = step === 1;
    byId('nextBtn').textContent = step === 3 ? 'Download PDF' : 'Next';
    tried = false;
    msg('');
  }
  function ctx(el) {
    const k = el.closest('[data-kid]');
    if (k) return s.kids[+k.dataset.kid];
    const st = el.closest('[data-stu]');
    if (st) return s.students[+st.dataset.stu];
    return s;
  }
  function apply() {
    root.querySelectorAll('#view [data-k]').forEach((el) => {
      const c = ctx(el),
        v = c[el.dataset.k];
      if (el.classList.contains('seg'))
        el.querySelectorAll('button').forEach((b) =>
          b.setAttribute(
            'aria-pressed',
            String(
              Array.isArray(v) ? v.includes(b.dataset.v) : v === b.dataset.v,
            ),
          ),
        );
      else if (el.type === 'checkbox') el.checked = !!v;
      else el.value = v ?? '';
    });
    root.querySelectorAll('#view [data-ans]').forEach((el) => {
      const v = s.ans[el.dataset.ans];
      if (el.type === 'checkbox') el.checked = !!v;
      else el.value = v ?? '';
    });
    root
      .querySelectorAll('#view [data-cq]')
      .forEach((el) => (el.value = s.custom[+el.dataset.cq].q || ''));
    root
      .querySelectorAll('#view [data-ca]')
      .forEach((el) => (el.value = s.custom[+el.dataset.ca].a || ''));
    root.querySelectorAll('#view [data-cf]').forEach((el) => {
      const [i, f] = el.dataset.cf.split('|');
      el.value = s.custom[+i][f] || '';
    });
  }
  function missing() {
    return step === 1 ? miss1() : step === 2 ? miss2() : miss3();
  }
  function markBad() {
    root.querySelectorAll('.bad').forEach((e) => e.classList.remove('bad'));
    if (!tried) return;
    missing().forEach(([id]) => {
      const el = id && byId(id);
      if (el) el.classList.add('bad');
    });
  }
  function changed() {
    if (step === 1) vis1();
    if (tried) {
      markBad();
      const m = missing();
      if (!m.length) msg('');
    }
  }

  const onClick = (e) => {
    const a = e.target.closest('[data-act]');
    if (a) {
      const t = a.dataset.act;
      if (t === 'add-kid') {
        s.kids.push({ uid: uid() });
        byId('kids').innerHTML = kidsH();
        apply();
        vis1();
        root.querySelector(`#k${s.kids.length - 1}-name`).focus();
        return;
      }
      if (t === 'rm-kid') {
        s.kids.splice(+a.dataset.i, 1);
        byId('kids').innerHTML = kidsH();
        apply();
        vis1();
        return;
      }
      if (t === 'add-stu') {
        s.students.push({ uid: uid() });
        byId('students').innerHTML = stuH();
        apply();
        vis1();
        root.querySelector(`#s${s.students.length - 1}-name`).focus();
        return;
      }
      if (t === 'rm-stu') {
        s.students.splice(+a.dataset.i, 1);
        byId('students').innerHTML = stuH();
        apply();
        vis1();
        return;
      }
      if (t === 'add-cus') {
        s.custom.push({ q: '', a: '' });
        render();
        byId(`c${s.custom.length - 1}-q`).focus();
        return;
      }
      if (t === 'rm-cus') {
        s.custom.splice(+a.dataset.i, 1);
        render();
        return;
      }
      if (t === 'back') {
        step = Math.max(1, step - 1);
        render();
        scrollToTop();
        return;
      }
      if (t === 'next') {
        tried = true;
        const m = missing();
        markBad();
        if (m.length) {
          msg(
            'Missing: ' +
              m[0][1] +
              (m.length > 1 ? ` (+${m.length - 1} more)` : ''),
            'err',
          );
          const f = m.find((x) => x[0] && byId(x[0]));
          if (f) {
            const el = byId(f[0]);
            el.scrollIntoView({ block: 'center' });
            const fo = el.matches('input,textarea,select')
              ? el
              : el.querySelector('input,textarea,select,button');
            fo?.focus({ preventScroll: true });
          }
          return;
        }
        if (step < 3) {
          step++;
          render();
          scrollToTop();
        } else savePdf();
        return;
      }
      if (t === 'copy') {
        const txt = notesText();
        const done = () =>
          msg(
            'Notes copied. Paste them into the Due Diligence Notes field in TaxSlayer.',
            'ok',
          );
        if (navigator.clipboard && window.isSecureContext)
          navigator.clipboard
            .writeText(txt)
            .then(done, () => fallbackCopy(txt, done));
        else fallbackCopy(txt, done);
        return;
      }
    }
    const b = e.target.closest('#view .seg button');
    if (b) {
      const g = b.closest('.seg'),
        k = g.dataset.k,
        c = ctx(g),
        v = b.dataset.v;
      if (g.classList.contains('multi')) {
        let arr = Array.isArray(c[k]) ? c[k].slice() : [];
        const ex = v === 'No one else' || v === 'None provided';
        if (arr.includes(v)) arr = arr.filter((x) => x !== v);
        else if (ex) arr = [v];
        else
          arr = arr
            .filter((x) => x !== 'No one else' && x !== 'None provided')
            .concat(v);
        c[k] = arr;
      } else c[k] = c[k] === v ? '' : v;
      g.querySelectorAll('button').forEach((x) =>
        x.setAttribute(
          'aria-pressed',
          String(
            Array.isArray(c[k])
              ? c[k].includes(x.dataset.v)
              : c[k] === x.dataset.v,
          ),
        ),
      );
      changed();
    }
  };
  function fallbackCopy(t, done) {
    const ta = document.createElement('textarea');
    ta.value = t;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    root.appendChild(ta);
    ta.select();
    try {
      if (!document.execCommand('copy')) throw new Error();
      done();
    } catch {
      msg('Couldn’t copy. Select the notes and copy them manually.', 'err');
    }
    ta.remove();
  }
  const onEdit = (e) => {
    const el = e.target;
    if (el.dataset.k !== undefined) {
      const c = ctx(el);
      c[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value;
    } else if (el.dataset.ans !== undefined)
      s.ans[el.dataset.ans] = el.type === 'checkbox' ? el.checked : el.value;
    else if (el.dataset.cq !== undefined) s.custom[+el.dataset.cq].q = el.value;
    else if (el.dataset.ca !== undefined) s.custom[+el.dataset.ca].a = el.value;
    else if (el.dataset.cf !== undefined) {
      const [i, f] = el.dataset.cf.split('|');
      s.custom[+i][f] = el.value;
    } else return;
    changed();
  };
  root.addEventListener('click', onClick);
  root.addEventListener('input', onEdit);
  root.addEventListener('change', onEdit);
  render();

  return () => {
    disposed = true;
    root.removeEventListener('click', onClick);
    root.removeEventListener('input', onEdit);
    root.removeEventListener('change', onEdit);
    byId('view').replaceChildren();
  };
}
