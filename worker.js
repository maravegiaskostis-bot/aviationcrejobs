// Aviation Crew Jobs — Cloudflare Worker
// Builds a page for every job (for Google and shareable links), category pages and the sitemap,
// straight from jobs.json and the airline jobs in Supabase. Nothing to run by hand: new jobs
// get their page the moment they are live. Everything else is served from the static files.

const SITE = 'https://aviationcrewjobs.com';
const SUPABASE_URL = 'https://ddmzxithlbjnoegiafvv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_ZqI5nM9FQSrP0vkOge85Pg_hJ0ip3C7'; // public key, read-only by the database rules

const CATEGORY_PAGES = {
  'pilot-jobs': { cats: ['pilot'], h1: 'Pilot Jobs', title: 'Pilot Jobs – Captain & First Officer Vacancies Worldwide',
    intro: 'Airline pilot jobs for captains, first officers and cadets: type-rated and non-type-rated roles on Airbus, Boeing, Embraer, ATR and more, at airlines across Europe, the Middle East and Asia.' },
  'cabin-crew-jobs': { cats: ['cabin'], h1: 'Cabin Crew Jobs', title: 'Cabin Crew Jobs – Flight Attendant Vacancies & Open Days',
    intro: 'Cabin crew and flight attendant jobs, senior cabin crew roles and recruitment days at airlines around the world, with the minimum requirements for each.' },
  'aircraft-engineer-jobs': { cats: ['mechanic'], h1: 'Aircraft Engineer & Technician Jobs', title: 'Aircraft Engineer Jobs – B1, B2 & Technician Vacancies',
    intro: 'Licensed aircraft engineer (B1/B2), mechanic, technician and maintenance planning jobs at airlines and MROs worldwide.' },
  'airline-operations-jobs': { cats: ['occ'], h1: 'Airline Operations Jobs', title: 'Airline Operations Jobs – OCC, Dispatch & Crew Control',
    intro: 'Operations control, flight dispatch, crew control and maintenance control jobs at airlines worldwide.' }
};
const CAT_LABEL = { pilot: 'Flight Crew', cabin: 'Cabin Crew', mechanic: 'Maintenance & Engineering', occ: 'Operations Control', administrative: 'Administrative', other: 'Other' };
const CAT_PAGE = { pilot: 'pilot-jobs', cabin: 'cabin-crew-jobs', mechanic: 'aircraft-engineer-jobs', occ: 'airline-operations-jobs' };
const AIRCRAFT = { A320: 'Airbus A320 Family', B737: 'Boeing 737', B787: 'Boeing 787', B777: 'Boeing 777', B747: 'Boeing 747', B767: 'Boeing 757/767',
  Embraer: 'Embraer E-Jets', E2: 'Embraer E2', ATR: 'ATR 42/72', Dash8: 'Dash 8 / Q400', CRJ: 'CRJ', Widebody: 'Widebody', Helicopter: 'Helicopter' };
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
  }
};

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
    ${related.length ? `<h2>Similar jobs</h2>${list(related)}` : ''}
    <p><a class="btn ghost" href="/">← Back to all ${jobs.length} jobs</a></p>`;
  return html(page(title, body, { desc, canonical: `${SITE}/jobs/${j.slug}`, jsonld: jobPosting(j, desc) }));
}

async function categoryPage(request, env, key, cat) {
  const jobs = (await loadJobs(request, env)).filter(j => cat.cats.includes(j.category));
  const byCompany = [...new Set(jobs.map(j => j.company))].slice(0, 20).join(', ');
  const body = `<nav class="crumbs"><a href="/">All jobs</a></nav>
    <h1>${esc(cat.h1)} <span class="count">${jobs.length}</span></h1>
    <p class="lead">${esc(cat.intro)}${byCompany ? ' Currently hiring: ' + esc(byCompany) + '.' : ''}</p>
    ${list(jobs)}
    <p><a class="btn ghost" href="/">Filter by aircraft, licence and rank on the homepage →</a></p>`;
  return html(page(cat.title, body, { desc: cat.intro, canonical: `${SITE}/${key}` }));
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

async function sitemap(request, env) {
  const jobs = await loadJobs(request, env);
  const today = new Date().toISOString().slice(0, 10);
  const iso = s => { const d = parseDate(s); return d ? d.toISOString().slice(0, 10) : today; };
  const urls = [['/', today, '1.0'], ['/jobs', today, '0.8'], ...Object.keys(CATEGORY_PAGES).map(k => ['/' + k, today, '0.8']),
    ['/training.html', today, '0.7'], ['/about.html', null, '0.3'], ['/contact.html', null, '0.3'], ['/privacy.html', null, '0.2'],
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
    'gdańsk': 'PL', gdansk: 'PL', warsaw: 'PL', bergen: 'NO', stockholm: 'SE', zagreb: 'HR', zadar: 'HR', uk: 'GB', german: 'DE', germany: 'DE', argentina: 'AR', chile: 'CL' };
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

function list(jobs) {
  if (!jobs.length) return '<p class="muted">No open jobs here right now. New jobs are added every week.</p>';
  return `<ul class="list">${jobs.map(j => `<li><a href="/jobs/${esc(j.slug)}"><strong>${esc(j.title)}</strong>
    <span>${esc(j.company)}${j.base ? ' · ' + esc(j.base) : ''}</span></a></li>`).join('')}</ul>`;
}

function page(title, body, o = {}) {
  const t = esc(title) + ' | Aviation Crew Jobs';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t}</title>${o.desc ? `<meta name="description" content="${esc(o.desc.slice(0, 160))}">` : ''}
${o.canonical ? `<link rel="canonical" href="${o.canonical}"><meta property="og:url" content="${o.canonical}">` : ''}
${o.robots ? `<meta name="robots" content="${o.robots}">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="Aviation Crew Jobs"><meta property="og:title" content="${esc(title)}">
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
footer{text-align:center;color:#94a3b8;font-size:12px;padding:24px}
</style></head><body>
<header><div class="in"><a class="logo" href="/"><img src="/favicon.svg" alt="">Aviation Crew Jobs</a><nav class="nav"><a href="/">Jobs</a><a href="/training.html">Training</a><a href="/logbook.html">Logbook</a></nav></div></header>
<main>${body}</main>
<footer>Aviation Crew Jobs · <a href="/pilot-jobs">Pilot jobs</a> · <a href="/cabin-crew-jobs">Cabin crew jobs</a> · <a href="/aircraft-engineer-jobs">Engineer jobs</a> · <a href="/airline-operations-jobs">Operations jobs</a> · <a href="/privacy.html">Privacy</a> · <a href="mailto:info@aviationcrewjobs.com">info@aviationcrewjobs.com</a></footer>
<!-- Cloudflare Web Analytics --><script defer src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "24543fe7fa394bf89953540a20150945"}'></script><!-- End Cloudflare Web Analytics --></body></html>`;
}

function html(s, status = 200) {
  return new Response(s, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600' } });
}
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
