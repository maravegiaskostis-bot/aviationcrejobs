// Supabase connection for airline accounts.
// Paste your project's URL and publishable (anon) key below. Both are safe to be public:
// the security rules in the database decide what each visitor can do.
window.SUPABASE_URL = 'https://ddmzxithlbjnoegiafvv.supabase.co';
window.SUPABASE_ANON_KEY = 'sb_publishable_ZqI5nM9FQSrP0vkOge85Pg_hJ0ip3C7';

window.supabaseReady = function () {
    return window.supabase && !String(window.SUPABASE_URL).startsWith('PASTE_') && !String(window.SUPABASE_ANON_KEY).startsWith('PASTE_');
};
window.getSupabase = function () {
    if (!window.supabaseReady()) return null;
    if (!window._sb) window._sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    return window._sb;
};

// Shared lists (keep in step with the admin panel)
window.ACJ = {
    AIRCRAFT: [
        ['Airbus', [['A220','A220'], ['A320','A320 Family'], ['A330','A330'], ['A350','A350'], ['A380','A380']]],
        ['Boeing', [['B737','737 NG / MAX'], ['B747','747'], ['B767','757 / 767'], ['B777','777'], ['B787','787']]],
        ['Embraer', [['Embraer','E-Jets (E170–E195)'], ['E2','E-Jets E2']]],
        ['Turboprops', [['ATR','ATR 42 / 72'], ['Dash8','Dash 8 / Q400'], ['PC12','Pilatus PC-12'], ['KingAir','Beechcraft King Air']]],
        ['Bombardier', [['CRJ','CRJ Series']]],
        ['Business Jets', [['Global','Bombardier Global'], ['Challenger','Bombardier Challenger'], ['Gulfstream','Gulfstream'], ['Falcon','Dassault Falcon'], ['Citation','Cessna Citation'], ['Phenom','Embraer Phenom'], ['Praetor','Embraer Praetor / Legacy'], ['PC24','Pilatus PC-24'], ['HondaJet','HondaJet'], ['Learjet','Learjet'], ['ACJ','ACJ / BBJ (VIP airliners)'], ['BizJet','Other Business Jet']]],
        ['Helicopters', [['H125','Airbus H125 / AS350'], ['H135','Airbus H135 / EC135'], ['H145','Airbus H145 / EC145'], ['H160','Airbus H160 / H175'], ['AW109','Leonardo AW109'], ['AW139','Leonardo AW139'], ['AW169','Leonardo AW169'], ['AW189','Leonardo AW189'], ['S76','Sikorsky S-76'], ['S92','Sikorsky S-92'], ['S61','Sikorsky S-61'], ['Bell','Bell 206 / 407 / 412'], ['Robinson','Robinson R22 / R44 / R66'], ['Helicopter','Other Helicopter']]],
        ['Other', [['Widebody','Other Widebody']]]
    ],
    CATEGORIES: [['pilot','Pilot / Flight Crew'], ['cabin','Cabin Crew'], ['mechanic','Maintenance & Engineering'], ['occ','Operations Control (OCC)'], ['ground','Ground Handling'], ['atc','Air Traffic Control'], ['administrative','Administrative & Office'], ['other','Other']],
    REGIONS: ['Europe', 'Middle East', 'North America', 'Central Asia', 'Asia-Pacific', 'Africa'],
    LICENSES: ['EASA', 'FAA', 'UK CAA', 'GCAA', 'CASA', 'CAA NZ', 'JCAB', 'CAAT', 'CAAM', 'CAAS', 'CAD HK', 'DGCA', 'ICAO'],
    MONTHS: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
    fmtDate: function (iso) {
        if (!iso) return '';
        const d = new Date(iso);
        if (isNaN(d)) return '';
        return d.getDate() + ' ' + window.ACJ.MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    },
    // Logo box: the airline's image if uploaded, otherwise its letters
    logoHtml: function (job, cls) {
        const e = s => String(s ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
        if (job.logoUrl) return `<img src="${e(job.logoUrl)}" alt="${e(job.company)} logo" class="${cls} object-contain bg-white p-1" loading="lazy">`;
        return '';
    },
    // A stable key for saving a job
    jobKey: function (job) { return job.id || ('url:' + job.applyUrl + '|' + job.title); },
    snapshot: function (job) {
        return { title: job.title, company: job.company, base: job.base, applyUrl: job.applyUrl, closes: job.closes || '' };
    },
    // Convert an airline_jobs row (with airlines joined) into the site's job format
    toSiteJob: function (r) {
        const a = r.airlines || {};
        return {
            id: 'aj:' + r.id, featured: !!r.featured, category: r.category, company: a.name || '', logoCode: a.logo_code || '', logoUrl: a.logo_url || '',
            companySlug: a.slug || '', title: r.title, base: r.base, region: r.region,
            aircraft: r.aircraft || [], license: r.license || '', contract: r.contract || '', salary: r.salary || '',
            posted: window.ACJ.fmtDate(r.created_at), closes: window.ACJ.fmtDate(r.closes),
            requirements: r.requirements || [], extraInfo: r.extra_info || '', applyUrl: r.apply_url, source: 'airline'
        };
    }
};
