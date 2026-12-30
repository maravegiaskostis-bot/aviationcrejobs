// Aviation Crew Jobs — Cloudflare Worker
// Builds a page for every job (for Google and shareable links), category pages and the sitemap,
// straight from jobs.json and the airline jobs in Supabase. Nothing to run by hand: new jobs
// get their page the moment they are live. Everything else is served from the static files.

const SITE = 'https://aviationcrewjobs.com';
const SUPABASE_URL = 'https://ddmzxithlbjnoegiafvv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ZqI5nM9FQSrP0vkOge85Pg_hJ0ip3C7'; // public key, read-only by the database rules

const CATEGORY_PAGES = {
  'pilot-jobs': { cats: ['pilot'], h1: 'Pilot Jobs', title: 'Pilot Jobs 2027 – Airline Captain & First Officer Jobs Worldwide', guide: ['how-to-become-airline-pilot', 'How to become an airline pilot'],
    faq: [['Can I get a pilot job without a type rating?', 'Yes. Many airlines hire non-type-rated first officers and train them on the A320, B737 or another type. Look for jobs marked "non-type rated" and tick that filter on the homepage.'],
      ['How many hours do I need for my first airline job?', 'In Europe many airlines hire first officers with a frozen ATPL and around 200 hours. In the US airline first officers normally need an ATP certificate, which usually means 1,500 hours.'],
      ['Do I apply through Aviation Crew Jobs?', 'No. Every job links to the airline\'s own careers page, and you always apply directly with the airline. Real airlines never ask you to pay to be considered for a job.'],
      ['Which aircraft types are hiring most?', 'Airbus A320 family and Boeing 737 jobs are the most common, followed by the B787, A330, ATR and Embraer. Use the aircraft filter on the homepage to see each type.']],
    intro: 'Airline pilot jobs for captains, first officers and cadets: type-rated and non-type-rated roles on Airbus, Boeing, Embraer, ATR and more, at airlines across Europe, the Middle East and Asia.' },
  'flight-attendant-jobs': { cats: ['cabin'], h1: 'Flight Attendant Jobs', title: 'Flight Attendant Jobs – Airlines Hiring Now Worldwide', guide: ['how-to-become-cabin-crew', 'How to become a flight attendant'],
    intro: 'Flight attendant jobs at airlines hiring now: open days, recruitment events and permanent and seasonal contracts, from Emirates and Qatar Airways to Ryanair, Wizz Air and VIP business jets.',
    faq: [['Is a flight attendant the same as cabin crew?', 'Yes. "Flight attendant" is the usual word in the US, while airlines in Europe, the Middle East and Asia say "cabin crew". The job is the same: passenger safety first, then service.'],
      ['Do I need experience to become a flight attendant?', 'Usually not. Most airlines train new flight attendants themselves. Customer service experience in hotels, restaurants or retail helps a lot.'],
      ['What are the usual requirements?', 'Typically a minimum age of 18 or 21, fluent English, the ability to swim, a passport that lets you travel freely, and reaching the overhead lockers (often an arm-reach test around 208–212 cm).'],
      ['How do I apply?', 'Click the job you want and apply directly on the airline\'s own website. Many airlines invite you to an open day or assessment day after your online application.']] },
  'cabin-crew-jobs': { cats: ['cabin'], h1: 'Cabin Crew Jobs', title: 'Cabin Crew Jobs – Flight Attendant Vacancies & Open Days', guide: ['how-to-become-cabin-crew', 'How to become cabin crew'],
    intro: 'Cabin crew and flight attendant jobs, senior cabin crew roles and recruitment days at airlines around the world, with the minimum requirements for each.' },
  'aircraft-engineer-jobs': { cats: ['mechanic'], h1: 'Aircraft Engineer & Technician Jobs', title: 'Aircraft Engineer Jobs – B1, B2 & Technician Vacancies',
    intro: 'Licensed aircraft engineer (B1/B2), mechanic, technician and maintenance planning jobs at airlines and MROs worldwide.' },
  'airline-operations-jobs': { cats: ['occ'], h1: 'Airline Operations Jobs', title: 'Airline Operations Jobs – OCC, Dispatch & Crew Control',
    intro: 'Operations control, flight dispatch, crew control and maintenance control jobs at airlines worldwide.' },
  'ground-handling-jobs': { cats: ['ground'], h1: 'Ground Handling Jobs', title: 'Ground Handling Jobs – Ramp, Check-in & Airport Jobs',
    intro: 'Airport ground handling jobs: ramp agents, check-in agents, aircraft loaders, GSE operators and drivers, many with full training and no experience needed.' },
  'air-traffic-controller-jobs': { cats: ['atc'], h1: 'Air Traffic Controller Jobs', title: 'Air Traffic Controller Jobs – Trainee ATC Programmes',
    intro: 'Trainee air traffic controller programmes and ATC jobs worldwide. Most need no aviation experience – training is paid.' },
  'helicopter-pilot-jobs': { cats: ['pilot'], ac: ['H125','H135','H145','H160','AW109','AW139','AW169','AW189','S76','S92','S61','Bell','Robinson','Helicopter'], h1: 'Helicopter Pilot Jobs', title: 'Helicopter Pilot Jobs – HEMS, Offshore, SAR & Utility',
    intro: 'Helicopter pilot jobs: HEMS air ambulance, offshore, search and rescue, firefighting and instructor roles on the H135, H145, AW139, AW169, S-92 and more.' },
  'aviation-jobs-greece': { cats: ['pilot','cabin','mechanic','occ','ground','atc','administrative','other'], where: 'Greece|Athens|Thessaloniki|Mykonos|Skiathos|Kavala|Heraklion|Rhodes|Corfu|Chania', h1: 'Aviation Jobs in Greece', title: 'Aviation Jobs in Greece – Cabin Crew, Pilot & Airport Jobs',
    intro: 'Aviation jobs in Greece: cabin crew, pilot, engineer, operations and airport ground handling jobs in Athens, Mykonos, Skiathos, Kavala and the Greek islands, at airlines such as Aegean, SKY express and Marathon and handling companies such as Goldair.',
    faq: [['How do I become cabin crew in Greece?', 'Aegean Airlines and SKY express recruit cabin crew in Athens. Some, like SKY express, hire candidates without an EASA cabin crew attestation and train them. You usually need to be at least 18, speak Greek and English, and be able to work in the EU.'],
      ['Do I need to speak Greek?', 'For cabin crew and airport jobs in Greece, Greek and English are usually both required. Some pilot and business jet roles only ask for English.'],
      ['Are there seasonal airport jobs in Greece?', 'Yes. Ground handling companies hire ramp agents, check-in agents, aircraft loaders and GSE operators every summer for the islands, for example Mykonos, Skiathos and Kavala. Many of these jobs include training.'],
      ['How do I apply?', 'Click the job and apply directly on the airline\'s or company\'s own website. Applying is always free.']] },
  'cabin-crew-jobs-middle-east': { cats: ['cabin'], where: 'Middle East|UAE|Dubai|Abu Dhabi|Sharjah|Doha|Qatar|Saudi|Riyadh|Jeddah|Dammam|Bahrain|Kuwait|Oman|Muscat', h1: 'Cabin Crew Jobs in the Middle East', title: 'Cabin Crew Jobs in Dubai & the Middle East – Emirates, Qatar, Etihad',
    intro: 'Cabin crew jobs and open days for airlines based in Dubai, Abu Dhabi, Doha, Sharjah and Riyadh, including Emirates, Etihad, flydubai, Air Arabia, Riyadh Air and Qatar.',
    faq: [['Do I need experience to become cabin crew in Dubai?', 'Usually not. Emirates, flydubai, Etihad and Air Arabia train new cabin crew themselves. Customer service experience, for example in hotels or restaurants, helps.'],
      ['What are the usual requirements?', 'Typically a minimum age of 21, fluent English, a minimum arm reach (often 210–212 cm on tiptoes), no visible tattoos in uniform, and being able to live in the UAE, Qatar or Saudi Arabia.'],
      ['Is accommodation included?', 'Most Gulf airlines provide free shared accommodation or a housing allowance, plus transport to the airport. Salaries in the UAE and Qatar are usually tax-free.'],
      ['What is a cabin crew open day?', 'An open day is a recruitment event in a city outside the Gulf. You bring your CV and photos, and the airline runs group tasks and interviews the same day. Many airlines now ask you to apply online first.']] },
  'business-jet-jobs': { cats: ['pilot','cabin'], ac: ['Global','Challenger','Gulfstream','Falcon','Citation','Phenom','Praetor','PC24','HondaJet','Learjet','ACJ','BizJet'], h1: 'Business Jet Jobs', title: 'Business Jet Pilot & Cabin Host Jobs',
    intro: 'Business aviation jobs: corporate and charter pilots on the Global, Challenger, Gulfstream, Falcon, Citation and Phenom, plus VIP cabin hosts.' }
};
const CAT_LABEL = { pilot: 'Flight Crew', cabin: 'Cabin Crew', mechanic: 'Maintenance & Engineering', occ: 'Operations Control', ground: 'Ground Handling', atc: 'Air Traffic Control', administrative: 'Administrative', other: 'Other' };
const CAT_PAGE = { pilot: 'pilot-jobs', cabin: 'cabin-crew-jobs', mechanic: 'aircraft-engineer-jobs', occ: 'airline-operations-jobs', ground: 'ground-handling-jobs', atc: 'air-traffic-controller-jobs' };
const AIRCRAFT = { A320: 'Airbus A320 Family', B737: 'Boeing 737', B787: 'Boeing 787', B777: 'Boeing 777', B747: 'Boeing 747', B767: 'Boeing 757/767',
  Embraer: 'Embraer E-Jets', E2: 'Embraer E2', ATR: 'ATR 42/72', Dash8: 'Dash 8 / Q400', CRJ: 'CRJ', Widebody: 'Widebody', Helicopter: 'Helicopter',
  A220: 'Airbus A220', A330: 'Airbus A330', A350: 'Airbus A350', A380: 'Airbus A380', PC12: 'Pilatus PC-12', KingAir: 'Beechcraft King Air',
  Global: 'Bombardier Global', Challenger: 'Bombardier Challenger', Gulfstream: 'Gulfstream', Falcon: 'Dassault Falcon', Citation: 'Cessna Citation',
  Phenom: 'Embraer Phenom', Praetor: 'Embraer Praetor / Legacy', PC24: 'Pilatus PC-24', HondaJet: 'HondaJet', Learjet: 'Learjet', ACJ: 'ACJ / BBJ', BizJet: 'Business Jet',
  H125: 'Airbus H125 / AS350', H135: 'Airbus H135', H145: 'Airbus H145', H160: 'Airbus H160 / H175', AW109: 'Leonardo AW109', AW139: 'Leonardo AW139',
  AW169: 'Leonardo AW169', AW189: 'Leonardo AW189', S76: 'Sikorsky S-76', S92: 'Sikorsky S-92', S61: 'Sikorsky S-61', Bell: 'Bell helicopter', Robinson: 'Robinson helicopter' };
const COUNTRY = { greece: 'GR', cyprus: 'CY', uae: 'AE', 'united arab emirates': 'AE', uk: 'GB', 'united kingdom': 'GB', 'channel islands': 'GB',
  germany: 'DE', france: 'FR', spain: 'ES', portugal: 'PT', italy: 'IT', netherlands: 'NL', ireland: 'IE', poland: 'PL', lithuania: 'LT', latvia: 'LV',
  estonia: 'EE', bulgaria: 'BG', romania: 'RO', hungary: 'HU', austria: 'AT', switzerland: 'CH', denmark: 'DK', norway: 'NO', sweden: 'SE', finland: 'FI',
  iceland: 'IS', croatia: 'HR', serbia: 'RS', albania: 'AL', malta: 'MT', 'czech republic': 'CZ', slovakia: 'SK', turkey: 'TR', 'saudi arabia': 'SA',
  qatar: 'QA', egypt: 'EG', morocco: 'MA', pakistan: 'PK', india: 'IN', 'sri lanka': 'LK', malaysia: 'MY', singapore: 'SG', thailand: 'TH', japan: 'JP',
  'hong kong': 'HK', 'chinese mainland': 'CN', china: 'CN', cambodia: 'KH', australia: 'AU', 'new zealand': 'NZ', kazakhstan: 'KZ', usa: 'US', 'united states': 'US', canada: 'CA' };

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path === '/api/scan-logbook') return scanLogbook(request, env);
    if (path === '/api/alerts/unsubscribe') return unsubscribeAlert(request, env, url);
    try {
      if (path === '/sitemap.xml') return await sitemap(request, env);
      if (path === '/jobs') return await jobsIndex(request, env);
      if (path.startsWith('/jobs/')) return await jobPage(request, env, decodeURIComponent(path.slice(6)));
      const cat = CATEGORY_PAGES[path.slice(1)];
      if (cat) return await categoryPage(request, env, path.slice(1), cat);
    } catch (e) {
      return html(page('Something went wrong', '<p>Please try again in a moment, or <a href="/">see all jobs</a>.</p>', { robots: 'noindex' }), 500);
    }
    return env.ASSETS.fetch(request);
  },
  // Runs once a day (see "triggers" in wrangler.jsonc): emails pilots before a licence, medical or check expires
  async scheduled(event, env, ctx) {
    ctx.waitUntil(sendReminders(env));
    // Job alerts go out once a week, on Mondays
    if (new Date(event.scheduledTime || Date.now()).getUTCDay() === 1) ctx.waitUntil(sendJobAlerts(env));
  }
};

// ---------------------------------------------------------------------------------------------
// Logbook: expiry reminders (needs the secrets SUPABASE_SERVICE_KEY and BREVO_API_KEY)
// ---------------------------------------------------------------------------------------------
const DOC_KIND = { medical1: 'Medical – Class 1', medical2: 'Medical – Class 2', licence: 'Licence', type: 'Type rating', ir: 'Instrument rating',
  class: 'Class rating', lpc: 'LPC', opc: 'OPC', line: 'Line check', english: 'English proficiency', crm: 'CRM / recurrent training',
  dg: 'Dangerous goods', sep: 'Safety & emergency procedures (SEP)', passport: 'Passport', visa: 'Visa', id: 'Crew ID / airside pass', other: 'Document' };
// New-style Supabase secret keys (sb_secret_...) go in the apikey header only; older service_role keys also go in Authorization
const svc = env => ({ apikey: env.SUPABASE_SERVICE_KEY, 'Content-Type': 'application/json',
  ...(String(env.SUPABASE_SERVICE_KEY).startsWith('sb_') ? {} : { Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY }) });
const escH = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

async function sendReminders(env) {
  if (!env.SUPABASE_SERVICE_KEY || !env.BREVO_API_KEY) return { skipped: 'missing secrets' };
  const res = await fetch(SUPABASE_URL + '/rest/v1/rpc/due_reminders', { method: 'POST', headers: svc(env), body: '{}' });
  if (!res.ok) return { error: 'due_reminders ' + res.status };
  const due = await res.json();
  const byEmail = {};
  for (const d of due) (byEmail[d.email] = byEmail[d.email] || []).push(d);
  let sent = 0;
  for (const [email, docs] of Object.entries(byEmail)) {
    docs.sort((a, b) => a.days_left - b.days_left);
    const line = d => {
      const name = escH((DOC_KIND[d.kind] || 'Document') + (d.label ? ' (' + d.label + ')' : ''));
      const when = new Date(d.expires_on + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
      const status = d.days_left < 0 ? '<b style="color:#be123c">expired</b> on ' + when
        : d.days_left === 0 ? '<b style="color:#be123c">expires today</b>'
        : 'expires in <b>' + d.days_left + ' day' + (d.days_left === 1 ? '' : 's') + '</b>, on ' + when;
      return '<li style="margin:0 0 8px">' + name + ' ' + status + '</li>';
    };
    const first = docs[0];
    const subject = docs.length > 1 ? docs.length + ' of your documents need renewing soon'
      : (DOC_KIND[first.kind] || 'Document') + (first.days_left < 0 ? ' has expired' : first.days_left === 0 ? ' expires today' : ' expires in ' + first.days_left + ' day' + (first.days_left === 1 ? '' : 's'));
    const htmlContent = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:auto;color:#0f294a">'
      + '<div style="background:#0f294a;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0;font-weight:bold;font-size:18px">Aviation Crew Jobs · Pilot logbook</div>'
      + '<div style="background:#f8fafc;padding:22px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 12px 12px">'
      + '<p style="margin:0 0 14px">Hi, this is a reminder from your logbook:</p><ul style="padding-left:18px;margin:0 0 18px">' + docs.map(line).join('') + '</ul>'
      + '<p style="margin:0 0 20px"><a href="' + SITE + '/logbook.html" style="background:#0f294a;color:#fff;text-decoration:none;padding:11px 18px;border-radius:10px;font-weight:bold;display:inline-block">Open my logbook</a></p>'
      + '<p style="font-size:12px;color:#64748b;margin:0">You get these emails because you added expiry dates to your logbook on aviationcrewjobs.com. '
      + 'You can turn them off on your <a href="' + SITE + '/logbook.html" style="color:#0369a1">logbook page</a>. Always check dates against your official documents.</p></div></div>';
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'Aviation Crew Jobs', email: 'no-reply@aviationcrewjobs.com' }, replyTo: { email: 'info@aviationcrewjobs.com' }, to: [{ email }], subject, htmlContent })
    });
    if (!r.ok) continue;
    sent++;
    for (const d of docs) {
      await fetch(SUPABASE_URL + '/rest/v1/pilot_documents?id=eq.' + encodeURIComponent(d.doc_id), {
        method: 'PATCH', headers: { ...svc(env), Prefer: 'return=minimal' }, body: JSON.stringify({ reminded_stage: d.expires_on + ':' + d.stage })
      });
    }
  }
  return { due: due.length, sent };
}

// ---------------------------------------------------------------------------------------------
// Weekly job alerts (needs SUPABASE_SERVICE_KEY and BREVO_API_KEY). People create alerts on the
// homepage while logged in; every Monday each active alert gets the new matching jobs by email.
// ---------------------------------------------------------------------------------------------
const DAY = 86400000;
function alertMatches(a, j) {
  if ((a.categories || []).length && !a.categories.includes(j.category || 'other')) return false;
  if ((a.aircraft || []).length && !(j.aircraft || []).some(x => a.aircraft.includes(x))) return false;
  if ((a.regions || []).length && !a.regions.includes(j.region)) return false;
  const k = String(a.keyword || '').trim().toLowerCase();
  if (k && ![j.title, j.company, j.base, j.license].join(' ').toLowerCase().includes(k)) return false;
  return true;
}
// Jobs posted after the day of the last email (or in the last 7 days for a new alert)
function newJobsFor(a, jobs, now) {
  const last = a.last_sent_at ? new Date(a.last_sent_at) : null;
  const lastDay = last ? Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate()) : now - 7 * DAY;
  return jobs.filter(j => { const p = parseDate(j.posted); return p && (last ? p.getTime() > lastDay : p.getTime() >= lastDay) && alertMatches(a, j); });
}
function alertSummary(a) {
  const parts = [];
  if ((a.categories || []).length) parts.push(a.categories.map(c => CAT_LABEL[c] || c).join(', '));
  if ((a.aircraft || []).length) parts.push(a.aircraft.map(x => AIRCRAFT[x] || x).join(', '));
  parts.push((a.regions || []).length ? a.regions.join(', ') : 'worldwide');
  if (a.keyword) parts.push('"' + a.keyword + '"');
  return parts.join(' · ');
}
function alertEmail(a, list) {
  const unsub = SITE + '/api/alerts/unsubscribe?t=' + encodeURIComponent(a.unsub_token);
  const show = list.slice(0, 20);
  const rows = show.map(j => '<tr><td style="padding:12px 0;border-bottom:1px solid #e2e8f0">'
    + '<a href="' + SITE + '/jobs/' + encodeURIComponent(j.slug) + '" style="color:#0f294a;font-weight:bold;font-size:15px;text-decoration:none">' + escH(j.title) + '</a>'
    + '<div style="color:#475569;font-size:13px;margin-top:3px">' + escH(j.company) + ' · ' + escH(j.base) + (j.closes ? ' · <span style="color:#be123c">closes ' + escH(j.closes) + '</span>' : '') + '</div></td></tr>').join('');
  const more = list.length > show.length ? '<p style="margin:14px 0 0;font-size:14px">+ ' + (list.length - show.length) + ' more on the website.</p>' : '';
  return '<div style="font-family:Arial,Helvetica,sans-serif;max-width:580px;margin:auto;color:#0f294a">'
    + '<div style="background:#0f294a;color:#fff;padding:18px 22px;border-radius:12px 12px 0 0;font-weight:bold;font-size:18px">Aviation Crew Jobs · Your job alert</div>'
    + '<div style="background:#ffffff;padding:22px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 12px 12px">'
    + '<p style="margin:0 0 4px">' + list.length + ' new job' + (list.length === 1 ? '' : 's') + ' this week for your alert' + (a.name ? ' <b>' + escH(a.name) + '</b>' : '') + ':</p>'
    + '<p style="margin:0 0 10px;color:#64748b;font-size:13px">' + escH(alertSummary(a)) + '</p>'
    + '<table style="width:100%;border-collapse:collapse">' + rows + '</table>' + more
    + '<p style="margin:20px 0"><a href="' + SITE + '/" style="background:#fbbf24;color:#0b1f3a;text-decoration:none;padding:11px 18px;border-radius:10px;font-weight:bold;display:inline-block">See all jobs</a></p>'
    + '<p style="font-size:12px;color:#64748b;margin:0">You get this email because you set up a job alert on aviationcrewjobs.com. Always apply on the employer\'s own website; real airlines never ask you to pay to be considered. '
    + '<a href="' + SITE + '/?alerts=1" style="color:#0369a1">Manage your alerts</a> · <a href="' + unsub + '" style="color:#0369a1">Unsubscribe from this alert</a></p></div></div>';
}
async function sendJobAlerts(env, opts = {}) {
  if (!env.SUPABASE_SERVICE_KEY || !env.BREVO_API_KEY) return { skipped: 'missing secrets' };
  const now = opts.now || Date.now();
  const res = await fetch(SUPABASE_URL + '/rest/v1/job_alerts?select=*&active=eq.true', { headers: svc(env) });
  if (!res.ok) return { error: 'job_alerts ' + res.status };
  const alerts = await res.json();
  const jobs = await loadJobs(new Request(SITE + '/'), env);
  let sent = 0, empty = 0;
  for (const a of alerts) {
    if (a.last_sent_at && now - new Date(a.last_sent_at).getTime() < 6 * DAY) continue;   // never more than once a week
    const list = newJobsFor(a, jobs, now);
    if (!list.length) { empty++; continue; }   // nothing new: no email this week
    const unsub = SITE + '/api/alerts/unsubscribe?t=' + encodeURIComponent(a.unsub_token);
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'Aviation Crew Jobs', email: 'no-reply@aviationcrewjobs.com' }, replyTo: { email: 'info@aviationcrewjobs.com' },
        to: [{ email: a.email }], subject: list.length + ' new job' + (list.length === 1 ? '' : 's') + (a.name ? ' for "' + a.name + '"' : ' for your alert') + ' – Aviation Crew Jobs',
        htmlContent: alertEmail(a, list), headers: { 'List-Unsubscribe': '<' + unsub + '>' } })
    });
    if (!r.ok) continue;
    sent++;
    await fetch(SUPABASE_URL + '/rest/v1/job_alerts?id=eq.' + encodeURIComponent(a.id), {
      method: 'PATCH', headers: { ...svc(env), Prefer: 'return=minimal' }, body: JSON.stringify({ last_sent_at: new Date(now).toISOString() })
    });
  }
  return { alerts: alerts.length, sent, empty };
}
async function unsubscribeAlert(request, env, url) {
  const t = url.searchParams.get('t') || '';
  let ok = false;
  if (/^[0-9a-f-]{36}$/i.test(t) && env.SUPABASE_SERVICE_KEY) {
    const r = await fetch(SUPABASE_URL + '/rest/v1/job_alerts?unsub_token=eq.' + t, {
      method: 'PATCH', headers: { ...svc(env), Prefer: 'return=representation' }, body: JSON.stringify({ active: false })
    });
    ok = r.ok && (await r.json()).length > 0;
  }
  const body = ok ? '<h1>You are unsubscribed</h1><p class="lead">You will not get emails for this job alert any more.</p><p><a class="btn" href="/?alerts=1">Manage my alerts</a> <a class="btn ghost" href="/">See all jobs</a></p>'
    : '<h1>Link not valid</h1><p class="lead">This unsubscribe link is not valid or has already been used. You can manage your alerts after logging in.</p><p><a class="btn" href="/?alerts=1">Manage my alerts</a></p>';
  return html(page(ok ? 'Unsubscribed from job alert' : 'Unsubscribe', body, { robots: 'noindex' }));
}

// ---------------------------------------------------------------------------------------------
// Logbook: AI scan of a paper logbook page (needs ANTHROPIC_API_KEY and SUPABASE_SERVICE_KEY)
// ---------------------------------------------------------------------------------------------
const SCAN_LIMIT_PER_DAY = 20;
const SCAN_FIELDS = ['date', 'dep', 'off_block', 'arr', 'on_block', 'ac_type', 'ac_reg', 'se', 'me', 'multi_pilot', 'total', 'pic_name',
  'takeoffs_day', 'takeoffs_night', 'landings_day', 'landings_night', 'night', 'ifr', 'pic', 'copilot', 'dual', 'instructor', 'fstd_type', 'fstd_time', 'remarks'];
const SCAN_HEADER = ['Date', 'From', 'Off-block', 'To', 'On-block', 'Aircraft type', 'Registration', 'SE', 'ME', 'Multi-pilot time', 'Total time',
  'Name of PIC', 'Takeoffs day', 'Takeoffs night', 'Landings day', 'Landings night', 'Night', 'IFR', 'PIC', 'Co-pilot', 'Dual', 'Instructor', 'FSTD type', 'FSTD time', 'Remarks'];
const SCAN_PROMPT = `This is a photo of a page from a pilot's flight logbook (usually EASA or FAA layout, printed or handwritten).
Read every flight line on the page and return ONLY a JSON object, no other text:
{"flights":[{${SCAN_FIELDS.map(f => '"' + f + '":""').join(',')}}],"notes":""}
Rules:
- One object per flight line, top to bottom. Skip empty lines and the "total this page / previous pages / total time" rows.
- "date": YYYY-MM-DD. EASA logbooks write day/month, FAA logbooks month/day. If the year is not written on the line, use the year written elsewhere on the page; if there is none, leave the year out (DD/MM or MM/DD as written).
- All times as h:mm (e.g. "1:35"). FAA decimal hours like 1.6 become "1:36". Clock times (off/on block) as HH:MM.
- "pic","copilot","dual","instructor" are pilot-function times; "se"/"me" single-pilot single/multi-engine time; "multi_pilot" multi-pilot time.
- "takeoffs_day","takeoffs_night","landings_day","landings_night" as whole numbers ("" if the logbook has no takeoff columns). SE/ME columns may hold a tick (✓): then put "✓" in "se" or "me".
- A simulator (FSTD) session line (column 12 in EASA logbooks): put the device type in "fstd_type" (e.g. "A320 FFS") and the session time in "fstd_time", and leave the flight time columns empty.
- "pic_name": the name written in the PIC column ("SELF" if written).
- If a value cannot be read with confidence, use "" for it. Never invent values.
- "notes": one short sentence about anything unclear (or "").`;

async function scanLogbook(request, env) {
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  if (!env.ANTHROPIC_API_KEY || !env.SUPABASE_SERVICE_KEY) return json({ error: 'The AI scan is not switched on yet.' }, 503);
  // 1) Who is asking? (must be logged in)
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Please log in first.' }, 401);
  const who = await fetch(SUPABASE_URL + '/auth/v1/user', { headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token } });
  if (!who.ok) return json({ error: 'Please log in again.' }, 401);
  const user = await who.json();
  if (!user || !user.id) return json({ error: 'Please log in again.' }, 401);
  // 2) Daily limit
  const since = new Date(Date.now() - 864e5).toISOString();
  const cnt = await fetch(SUPABASE_URL + '/rest/v1/logbook_scans?select=id&user_id=eq.' + user.id + '&created_at=gte.' + encodeURIComponent(since),
    { headers: { ...svc(env), Prefer: 'count=exact', Range: '0-0' } });
  const used = parseInt(((cnt.headers.get('content-range') || '').split('/')[1]) || '0', 10) || 0;
  if (used >= SCAN_LIMIT_PER_DAY) return json({ error: 'You have reached today’s limit of ' + SCAN_LIMIT_PER_DAY + ' scanned pages. Please try again tomorrow.' }, 429);
  // 3) The photo
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'Could not read the photo.' }, 400); }
  const data = String(body.image || '').replace(/^data:[^,]+,/, '');
  const media = ['image/jpeg', 'image/png', 'image/webp'].includes(body.media_type) ? body.media_type : 'image/jpeg';
  if (!data || data.length > 7_000_000) return json({ error: 'The photo is missing or too large.' }, 400);
  // 4) Ask the AI to read it
  const ai = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 8000,
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: media, data } }, { type: 'text', text: SCAN_PROMPT }] }]
    })
  });
  if (!ai.ok) return json({ error: 'The AI could not read this page right now. Please try again in a minute.' }, 502);
  const out = await ai.json();
  const text = (out.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  let parsed;
  try { parsed = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); } catch (e) { return json({ error: 'The AI could not read this page. Try a sharper, straighter photo in good light.' }, 422); }
  const flights = Array.isArray(parsed.flights) ? parsed.flights.slice(0, 60) : [];
  await fetch(SUPABASE_URL + '/rest/v1/logbook_scans', { method: 'POST', headers: { ...svc(env), Prefer: 'return=minimal' }, body: JSON.stringify({ user_id: user.id }) });
  return json({
    header: SCAN_HEADER,
    rows: flights.map(f => SCAN_FIELDS.map(k => String(f[k] ?? '').slice(0, 120))),
    notes: String(parsed.notes || '').slice(0, 300),
    left: SCAN_LIMIT_PER_DAY - used - 1
  });
}

// ---------- data ----------
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function parseDate(s) {
  const m = String(s || '').trim().match(/^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\s+(\d{4})$/);
  if (!m) return null;
  const mi = MONTHS.findIndex(x => x.toLowerCase() === m[2].toLowerCase());
  return mi < 0 ? null : new Date(Date.UTC(+m[3], mi, +m[1]));
}
const fmt = iso => { const d = iso ? new Date(iso) : null; return d && !isNaN(d) ? d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear() : ''; };
const isOpen = j => { const d = parseDate(j.closes); return !d || d.getTime() + 86400000 > Date.now(); };

// Same slug rule as index.html (keep both in step)
function jobSlug(j) {
  if (j.id) return slugify(j.company + ' ' + j.title) + '-' + String(j.id).replace(/[^a-z0-9]/gi, '').toLowerCase();
  let h = 5381; const s = (j.applyUrl || '') + '|' + j.title;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return slugify(j.company + ' ' + j.title) + '-' + h.toString(36).slice(0, 5);
}
function slugify(s) {
  return String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
}

async function loadJobs(request, env) {
  const res = await env.ASSETS.fetch(new Request(new URL('/jobs.json', request.url)));
  const data = await res.json();
  let airline = [];
  try {
    const r = await fetch(SUPABASE_URL + '/rest/v1/airline_jobs?select=*,airlines(name,logo_code,slug,logo_url)&status=eq.open&order=created_at.desc',
      { headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + SUPABASE_KEY }, cf: { cacheTtl: 300 } });
    if (r.ok) airline = (await r.json()).map(r => {
      const a = r.airlines || {};
      return { id: 'aj' + r.id, category: r.category, company: a.name || '', logoUrl: a.logo_url || '', companySlug: a.slug || '', title: r.title,
        base: r.base, region: r.region, aircraft: r.aircraft || [], license: r.license || '', contract: r.contract || '', salary: r.salary || '',
        posted: fmt(r.created_at), closes: fmt(r.closes), requirements: r.requirements || [], extraInfo: r.extra_info || '', applyUrl: r.apply_url };
    });
  } catch (e) { /* airline jobs unavailable: carry on with the rest */ }
  const jobs = [...airline, ...(data.jobs || [])].filter(j => j.title && isOpen(j));
  const seen = new Set();
  jobs.forEach(j => { let s = jobSlug(j), n = 2; while (seen.has(s)) s = jobSlug(j) + '-' + n++; seen.add(s); j.slug = s; });
  return jobs;
}

// ---------- pages ----------
async function jobPage(request, env, slug) {
  const jobs = await loadJobs(request, env);
  const j = jobs.find(x => x.slug === slug);
  if (!j) {
    return html(page('This job is no longer available', `<h1>This job is no longer available</h1>
      <p class="muted">It may have closed or been filled. Here are the latest openings instead.</p>${list(jobs.slice(0, 12))}
      <p><a class="btn" href="/">See all jobs</a></p>`, { robots: 'noindex' }), 404);
  }
  const ac = (j.aircraft || []).map(a => AIRCRAFT[a] || a).join(', ');
  const place = (j.base || '').trim();
  const title = `${j.title} – ${j.company}${place ? ' – ' + place.split(/[,(]/)[0].trim() : ''}`;
  const desc = `${j.company} is hiring: ${j.title}${place ? ' in ' + place : ''}.${(j.requirements || []).length ? ' Requirements: ' + j.requirements.slice(0, 3).join('; ') + '.' : ''}`;
  const related = jobs.filter(x => x !== j && x.category === j.category).sort((a, b) => (b.company === j.company) - (a.company === j.company)).slice(0, 6);
  const catPage = CAT_PAGE[j.category];
  const body = `
    <nav class="crumbs"><a href="/">All jobs</a>${catPage ? ` › <a href="/${catPage}">${esc(CATEGORY_PAGES[catPage].h1)}</a>` : ''}</nav>
    <article class="card">
      <p class="eyebrow">${esc(j.company)} · ${esc(CAT_LABEL[j.category] || 'Aviation')}</p>
      <h1>${esc(j.title)}</h1>
      <div class="tags">
        ${place ? `<span>📍 ${esc(place)}</span>` : ''}${ac ? `<span>✈️ ${esc(ac)}</span>` : ''}${j.license ? `<span>${esc(j.license)}</span>` : ''}
        ${j.contract ? `<span>${esc(j.contract)}</span>` : ''}${j.salary ? `<span>💶 ${esc(j.salary)}</span>` : ''}
      </div>
      <p class="muted">${j.posted ? 'Posted ' + esc(j.posted) : ''}${j.closes ? ' · <strong class="closes">Closes ' + esc(j.closes) + '</strong>' : ''}</p>
      ${(j.requirements || []).length ? `<h2>Minimum requirements</h2><ul>${j.requirements.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
      ${j.extraInfo ? `<h2>More about the role</h2><p>${esc(j.extraInfo)}</p>` : ''}
      <a class="btn big" href="${esc(j.applyUrl)}" target="_blank" rel="noopener nofollow">Apply on ${esc(j.company)}'s site ↗</a>
      <p class="muted small">You apply directly with the employer. Aviation Crew Jobs never charges candidates.</p>
    </article>
    ${promo()}
    ${related.length ? `<h2>Similar jobs</h2>${list(related)}` : ''}
    <p><a class="btn ghost" href="/">← Back to all ${jobs.length} jobs</a></p>`;
  return html(page(title, body, { desc, img: ogImg(j), canonical: `${SITE}/jobs/${j.slug}`, jsonld: jobPosting(j, desc) }));
}

async function categoryPage(request, env, key, cat) {
  const where = cat.where ? new RegExp(cat.where, 'i') : null;
  const jobs = (await loadJobs(request, env)).filter(j => cat.cats.includes(j.category || 'other') && (!cat.ac || (j.aircraft || []).some(a => cat.ac.includes(a))) && (!where || where.test((j.base || '') + ' ' + (j.region || ''))));
  const byCompany = [...new Set(jobs.map(j => j.company))].slice(0, 20).join(', ');
  const body = `<nav class="crumbs"><a href="/">All jobs</a></nav>
    <h1>${esc(cat.h1)} <span class="count">${jobs.length}</span></h1>
    <p class="lead">${esc(cat.intro)}${byCompany ? ' Currently hiring: ' + esc(byCompany) + '.' : ''}</p>
    ${promo()}
    ${list(jobs)}
    <p><a class="btn ghost" href="/">Filter by aircraft, licence and rank on the homepage →</a></p>
    ${cat.guide ? `<p>📚 Read our guide: <a href="/guides/${cat.guide[0]}">${esc(cat.guide[1])}</a></p>` : ''}
    ${cat.faq ? `<h2>Frequently asked questions</h2>${cat.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}` : ''}`;
  const jsonld = cat.faq ? JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: cat.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }).replace(/</g, '\\u003c') : null;
  return html(page(cat.title, body, { desc: cat.intro, img: key.startsWith('helicopter') ? 'helicopter' : key.startsWith('business') ? 'bizjet' : (cat.cats.length === 1 ? (OG_CAT[cat.cats[0]] || 'jobs') : 'jobs'), canonical: `${SITE}/${key}`, jsonld }));
}

async function jobsIndex(request, env) {
  const jobs = await loadJobs(request, env);
  const sections = Object.entries(CAT_LABEL).map(([c, label]) => {
    const js = jobs.filter(j => (j.category || 'other') === c);
    return js.length ? `<h2>${esc(label)} <span class="count">${js.length}</span></h2>${list(js)}` : '';
  }).join('');
  return html(page('All Aviation Jobs – Pilots, Cabin Crew, Engineers & Operations', `<nav class="crumbs"><a href="/">Home</a></nav>
    <h1>All aviation jobs <span class="count">${jobs.length}</span></h1>${sections}`,
    { desc: `${jobs.length} open pilot, cabin crew, aircraft engineer and airline operations jobs.`, canonical: `${SITE}/jobs` }));
}

const GUIDES = ['how-to-become-airline-pilot', 'how-to-become-cabin-crew', 'non-type-rated-first-officer-jobs', 'airline-pilot-assessment', 'pilot-cadet-programmes', 'easa-vs-faa-pilot-licence', 'pilot-logbook-easa-fcl-050'];
async function sitemap(request, env) {
  const jobs = await loadJobs(request, env);
  const today = new Date().toISOString().slice(0, 10);
  const iso = s => { const d = parseDate(s); return d ? d.toISOString().slice(0, 10) : today; };
  const urls = [['/', today, '1.0'], ['/jobs', today, '0.8'], ...Object.keys(CATEGORY_PAGES).map(k => ['/' + k, today, '0.8']),
    ['/training.html', today, '0.7'], ['/logbook.html', null, '0.6'], ['/guides/', today, '0.7'], ...GUIDES.map(g => ['/guides/' + g, today, '0.6']), ['/about.html', null, '0.3'], ['/contact.html', null, '0.3'], ['/privacy.html', null, '0.2'],
    ...jobs.map(j => ['/jobs/' + j.slug, iso(j.posted), '0.6'])];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(([u, d, p]) => `  <url><loc>${SITE}${encodeURI(u)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}<priority>${p}</priority></url>`).join('\n') + '\n</urlset>\n';
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=900' } });
}

// ---------- pieces ----------

// Turn a salary text like "€3,000–5,800 gross/month" into Google's baseSalary (only when it is clear)
function baseSalary(txt) {
  if (!txt) return undefined;
  const t = String(txt);
  const cur = /AED/i.test(t) ? 'AED' : /€|EUR/i.test(t) ? 'EUR' : /£|GBP/i.test(t) ? 'GBP' : /USD|US\$|\$/i.test(t) ? 'USD' : /DKK/i.test(t) ? 'DKK' : /CHF/i.test(t) ? 'CHF' : /PLN/i.test(t) ? 'PLN' : '';
  const at = re => { const m = t.search(re); return m < 0 ? Infinity : m; };
  const pos = { MONTH: at(/month|\/mo\b/i), YEAR: at(/year|\/yr|annual|p\.a\./i), HOUR: at(/hour|\/h\b/i) };
  const best = Object.entries(pos).sort((a, b) => a[1] - b[1])[0];
  const unit = best[1] === Infinity ? '' : best[0];
  if (!cur || !unit) return undefined;
  const first = t.split(/[(+]| then | incl/i)[0];
  const nums = (first.match(/\d[\d,.]*/g) || []).map(n => Number(n.replace(/,/g, ''))).filter(n => n >= 100);
  const curCount = (first.match(/AED|€|EUR|£|GBP|USD|\$|DKK|NOK|SEK|CHF|PLN/gi) || []).map(x => x.toUpperCase().replace('€', 'EUR').replace('£', 'GBP').replace('$', 'USD'));
  if (new Set(curCount).size > 1) nums.splice(1);
  if (!nums.length) return undefined;
  const value = { '@type': 'QuantitativeValue', unitText: unit };
  if (nums.length >= 2 && nums[1] > nums[0]) { value.minValue = nums[0]; value.maxValue = nums[1]; }
  else if (/up to/i.test(first)) value.maxValue = nums[0];
  else if (/from|starting/i.test(first)) value.minValue = nums[0];
  else value.value = nums[0];
  return { '@type': 'MonetaryAmount', currency: cur, value };
}
function jobPosting(j, desc) {
  const parts = (j.base || '').split(/,(?![^(]*\))/).map(s => s.replace(/\(.*?\)/g, '').trim()).filter(Boolean);
  const countryName = (parts[parts.length - 1] || '').split(/[–-]/)[0].trim();
  const EXTRA = { 'türkiye': 'TR', turkey: 'TR', belgium: 'BE', jordan: 'JO', bulgaria: 'BG', romania: 'RO', latvia: 'LV', italy: 'IT', italian: 'IT', fiumicino: 'IT', rome: 'IT',
    'gdańsk': 'PL', gdansk: 'PL', warsaw: 'PL', bergen: 'NO', stockholm: 'SE', zagreb: 'HR', zadar: 'HR', uk: 'GB', german: 'DE', germany: 'DE', argentina: 'AR', chile: 'CL',
    luxembourg: 'LU', ethiopia: 'ET', brunei: 'BN', vietnam: 'VN', indonesia: 'ID', 'salt lake city': 'US', auckland: 'NZ',
    armenia: 'AM', philippines: 'PH', kuwait: 'KW', nigeria: 'NG', georgia: 'GE', moldova: 'MD', "côte d'ivoire": 'CI', "cote d'ivoire": 'CI' };
  const lowBase = (j.base || '').toLowerCase();
  const code = COUNTRY[countryName.toLowerCase()] || EXTRA[countryName.toLowerCase()] ||
    Object.entries({ ...COUNTRY, ...EXTRA }).find(([k]) => k.length > 2 && new RegExp('\\b' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(lowBase))?.[1];
  const posted = parseDate(j.posted) || new Date();
  const closes = parseDate(j.closes);
  const valid = closes || new Date(posted.getTime() + 60 * 86400000);
  const contract = (j.contract || '').toLowerCase();
  const type = [/part/.test(contract) && 'PART_TIME', /seasonal|temporary|fixed/.test(contract) && 'TEMPORARY', /cadet|intern|programme|program/.test(contract) && 'INTERN',
    /contract/.test(contract) && 'CONTRACTOR', (!contract || /full|permanent/.test(contract)) && 'FULL_TIME'].filter(Boolean);
  const description = `<p>${esc(j.company)} is hiring: ${esc(j.title)}${j.base ? ' (' + esc(j.base) + ')' : ''}.</p>` +
    ((j.requirements || []).length ? `<p><strong>Minimum requirements</strong></p><ul>${j.requirements.map(r => `<li>${esc(r)}</li>`).join('')}</ul>` : '') +
    (j.extraInfo ? `<p>${esc(j.extraInfo)}</p>` : '') + (j.contract ? `<p>Contract: ${esc(j.contract)}</p>` : '');
  const data = {
    '@context': 'https://schema.org/', '@type': 'JobPosting', title: j.title, description,
    datePosted: posted.toISOString().slice(0, 10), validThrough: valid.toISOString().slice(0, 10) + 'T23:59',
    employmentType: type.length ? type : 'FULL_TIME',
    hiringOrganization: { '@type': 'Organization', name: j.company, ...(j.logoUrl ? { logo: j.logoUrl } : {}) },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', ...((j.base || '').trim() ? { streetAddress: (/\([A-Z]{3}\)|airport/i.test(j.base) ? j.base.split(/,(?![^(]*\))/)[0] : (parts[0] || j.base)).trim() } : {}), addressLocality: parts[0] || j.base || '', ...(code ? { addressCountry: code } : {}) } },
    ...(baseSalary(j.salary) ? { baseSalary: baseSalary(j.salary) } : {}),
    industry: 'Aviation', occupationalCategory: CAT_LABEL[j.category] || 'Aviation',
    url: `${SITE}/jobs/${j.slug}`, directApply: false
  };
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

// Small "also on Aviation Crew Jobs" strip, so visitors who land on a job page from Google find the rest of the site
function promo() {
  return `<div class="promo"><p class="ptitle">Also free on Aviation Crew Jobs</p><div class="pgrid">
    <a href="/logbook.html"><b>📘 Pilot logbook</b><span>EASA or FAA format. Print it, upload it, or scan your paper pages.</span></a>
    <a href="/logbook.html"><b>⏰ Expiry reminders</b><span>An email before your licence, medical or checks run out.</span></a>
    <a href="/training.html"><b>🏫 Training &amp; medical</b><span>Flight schools, type ratings and aviation medical centres.</span></a>
  </div></div>`;
}

function list(jobs) {
  if (!jobs.length) return '<p class="muted">No open jobs here right now. New jobs are added every week.</p>';
  return `<ul class="list">${jobs.map(j => `<li><a href="/jobs/${esc(j.slug)}"><strong>${esc(j.title)}</strong>
    <span>${esc(j.company)}${j.base ? ' · ' + esc(j.base) : ''}</span></a></li>`).join('')}</ul>`;
}

const OG_CAT = { pilot: 'pilot', cabin: 'cabin', mechanic: 'mechanic', occ: 'occ', ground: 'ground', atc: 'atc' };
const HELI = ['H125','H135','H145','H160','AW109','AW139','AW169','AW189','S76','S92','S61','Bell','Robinson','Helicopter'];
const BIZ = ['Global','Challenger','Gulfstream','Falcon','Citation','Phenom','Praetor','PC24','HondaJet','Learjet','ACJ','BizJet'];
function ogImg(j) {
  const ac = j.aircraft || [];
  if (j.category === 'pilot' && ac.some(a => HELI.includes(a))) return 'helicopter';
  if ((j.category === 'pilot' || j.category === 'cabin') && ac.length && ac.every(a => BIZ.includes(a))) return 'bizjet';
  return OG_CAT[j.category] || 'jobs';
}

function page(title, body, o = {}) {
  const t = esc(title) + ' | Aviation Crew Jobs';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t}</title>${o.desc ? `<meta name="description" content="${esc(o.desc.slice(0, 160))}">` : ''}
${o.canonical ? `<link rel="canonical" href="${o.canonical}"><meta property="og:url" content="${o.canonical}">` : ''}
${o.robots ? `<meta name="robots" content="${o.robots}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="Aviation Crew Jobs"><meta property="og:title" content="${esc(title)}"><meta property="og:image" content="${SITE}/og-${o.img || 'jobs'}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="627"><meta name="twitter:card" content="summary_large_image">
${o.desc ? `<meta property="og:description" content="${esc(o.desc.slice(0, 200))}">` : ''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
${o.jsonld ? `<script type="application/ld+json">${o.jsonld}</script>` : ''}
<style>
*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f1f5f9;color:#0f172a;line-height:1.55}
a{color:#0369a1}header{background:#fff;border-bottom:1px solid #e2e8f0}header .in{max-width:880px;margin:auto;padding:14px 20px;display:flex;align-items:center;justify-content:space-between}
.nav{display:flex;gap:4px}.nav a{color:#0f294a;font-weight:600;font-size:14px;text-decoration:none;padding:8px 10px;border-radius:10px}.nav a:hover{background:#f1f5f9}@media(max-width:480px){.nav a{padding:7px 6px;font-size:13px}.logo{font-size:15px}.logo img{width:28px;height:28px}}.logo{display:flex;align-items:center;gap:10px;font-weight:800;color:#0f294a;text-decoration:none;font-size:18px}.logo img{width:34px;height:34px}
main{max-width:880px;margin:auto;padding:24px 20px 48px}.crumbs{font-size:13px;color:#64748b;margin-bottom:14px}
h1{font-size:28px;line-height:1.2;margin:4px 0 12px;color:#0f294a}h2{font-size:18px;margin:28px 0 10px;color:#0f294a}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:18px;padding:26px}.eyebrow{margin:0;color:#0369a1;font-weight:600;font-size:14px}
.tags{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 10px}.tags span{background:#f1f5f9;border-radius:8px;padding:4px 10px;font-size:13px}
.muted{color:#64748b;font-size:14px}.small{font-size:12px}.closes{color:#be123c}.lead{color:#334155}
ul{padding-left:20px}li{margin:4px 0}.count{font-size:13px;background:#e2e8f0;border-radius:999px;padding:2px 9px;vertical-align:middle;color:#334155}
.btn{display:inline-block;background:#0f294a;color:#fff;text-decoration:none;font-weight:700;padding:11px 18px;border-radius:12px;margin-top:10px}
.btn.big{font-size:16px;padding:14px 22px;margin-top:20px}.btn.ghost{background:#fff;color:#0f294a;border:1px solid #cbd5e1}
.list{list-style:none;padding:0;display:grid;gap:10px}.list a{display:block;background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:14px 16px;text-decoration:none;color:#0f172a}
.list a:hover{border-color:#38bdf8}.list span{display:block;color:#64748b;font-size:13px;margin-top:2px}
.promo{margin:22px 0 6px;background:linear-gradient(90deg,#0b1f3a,#0f294a 55%,#0c4a6e);border-radius:16px;padding:14px}
.ptitle{margin:0 0 10px;color:#7dd3fc;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
.pgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.pgrid a{display:block;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.15);border-radius:12px;padding:10px 12px;text-decoration:none;color:#fff}
.pgrid a:hover{background:rgba(255,255,255,.16)}.pgrid b{font-size:14px}.pgrid span{display:block;color:#cbd5e1;font-size:12px;margin-top:3px;line-height:1.35}
@media(max-width:600px){.pgrid{grid-template-columns:1fr}.pgrid span{display:none}}
footer{text-align:center;color:#94a3b8;font-size:12px;padding:24px}
</style></head><body>
<header><div class="in"><a class="logo" href="/"><img src="/favicon.svg" alt="">Aviation Crew Jobs</a><nav class="nav"><a href="/">Jobs</a><a href="/training.html">Training</a><a href="/logbook.html">Logbook</a></nav></div></header>
<main>${body}</main>
<footer>Aviation Crew Jobs · <a href="/pilot-jobs">Pilot jobs</a> · <a href="/cabin-crew-jobs">Cabin crew jobs</a> · <a href="/aircraft-engineer-jobs">Engineer jobs</a> · <a href="/airline-operations-jobs">Operations jobs</a> · <a href="/ground-handling-jobs">Ground handling jobs</a> · <a href="/flight-attendant-jobs">Flight attendant jobs</a> · <a href="/air-traffic-controller-jobs">Air traffic controller jobs</a> · <a href="/helicopter-pilot-jobs">Helicopter jobs</a> · <a href="/aviation-jobs-greece">Jobs in Greece</a> · <a href="/cabin-crew-jobs-middle-east">Cabin crew Middle East</a> · <a href="/business-jet-jobs">Business jet jobs</a> · <a href="/guides/">Career guides</a> · <a href="/privacy.html">Privacy</a> · <a href="https://www.linkedin.com/company/aviation-crew-jobs/" target="_blank" rel="noopener"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="display:inline;vertical-align:-2px"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg> LinkedIn</a> · <a href="mailto:info@aviationcrewjobs.com">info@aviationcrewjobs.com</a></footer>
<!-- Cloudflare Web Analytics --><script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "24543fe7fa394bf89953540a20150945"}'></script><!-- End Cloudflare Web Analytics --></body></html>`;
}

function html(s, status = 200) {
  return new Response(s, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600' } });
}
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
