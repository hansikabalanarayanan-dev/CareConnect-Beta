// CareConnect search. One file, used by the backend, the tests and the web page.
// It understands plain words in six languages, typos, cities and ZIP codes: "dentista en Huntersvile", "طبيب أطفال", "28078".
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make()
  else root.CareFinder = make()
})(typeof self !== 'undefined' ? self : this, function () {
  // id, pattern on the official specialty name, and everyday words for it (en es fr ru ar zh)
  const CATEGORIES = [
    ['family', /^(Family Medicine|General Practice|Internal Medicine$|Nurse Practitioner(, (Family|Primary Care|Adult Health))?$|Clinic\/Center, (Primary Care|Community Health|Federally)|Preventive Medicine)/,
      'family doctor|family medicine|family practice|primary care|general doctor|general practice|regular doctor|internal medicine|checkup|médico de familia|médico general|medicina familiar|atención primaria|médecin de famille|médecin généraliste|généraliste|семейный врач|терапевт|طبيب أسرة|طبيب عائلة|طبيب عام|家庭医生|全科医生|内科'],
    ['child', /^(?!.*(Therapist|Dentist|Pharmacist)).*(Pediatric|Child Neurology|Neonatal)/, "children's doctor|childrens doctor|kids doctor|child doctor|baby doctor|pediatrics|pediatrician|pediatra|pediatría|médico de niños|pédiatre|pédiatrie|педиатр|детский врач|طبيب أطفال|儿科|儿科医生"],
    ['dentist', /Dent(ist|al)|Orthodont/, 'dentist|dental|teeth|tooth|toothache|orthodontist|dentista|dientes|muela|dentiste|dents|стоматолог|зубной врач|зуб|طبيب أسنان|أسنان|牙医|牙科|牙'],
    ['women', /Obstetrics|Women's Health/, "women's health|womens health|pregnancy|pregnant|prenatal|gynecologist|gynecology|obgyn|ob gyn|obstetrics gynecology|ginecólogo|ginecóloga|ginecología|embarazo|embarazada|gynécologue|grossesse|enceinte|гинеколог|беременность|طبيبة نساء|طبيب نساء|حمل|توليد|妇科|妇产科|怀孕|产检"],
    ['mental', /Psychiatry$|Psychiatry &.*(Child|Addiction|Geriatric)|Psycholog|Counselor|Social Worker|Mental Health|Behavioral Health|Marriage/, 'mental health|therapist|therapy|counselor|counseling|psychiatrist|psychiatry|psychologist|depression|anxiety|social worker|salud mental|terapeuta|consejero|psiquiatra|psicólogo|depresión|ansiedad|santé mentale|psychiatre|psychologue|психиатр|психолог|психическое здоровье|صحة نفسية|طبيب نفسي|معالج نفسي|心理健康|心理医生|精神科|心理咨询'],
    ['urgent', /Urgent Care/, 'urgent care|walk in clinic|walk in|urgencias|atención urgente|cuidado urgente|soins urgents|soins immédiats|неотложная помощь|رعاية عاجلة|紧急护理|急诊诊所'],
    ['therapy', /Physical Therap|Occupational Therap|Rehabilitation/, 'physical therapy|physical therapist|physiotherapy|occupational therapy|rehab|terapia física|fisioterapia|fisioterapeuta|kinésithérapeute|физиотерапевт|физиотерапия|علاج طبيعي|物理治疗|康复'],
    ['brain', /Neurolog|Epilepsy|Sleep Medicine/, 'neurologist|neurology|seizures|epilepsy|migraine|neurólogo|neurología|neurologue|невролог|طبيب أعصاب|神经科'],
    ['heart', /Cardio/, 'heart doctor|cardiologist|cardiology|heart|cardiólogo|corazón|cardiologue|cœur|кардиолог|طبيب قلب|心脏科'],
    ['pharmacy', /Pharma/, 'pharmacy|pharmacist|farmacia|farmacéutico|pharmacie|pharmacien|аптека|фармацевт|صيدلية|药房|药剂师'],
    ['addiction', /Addiction|Methadone/, 'addiction|substance use|drug treatment|alcohol treatment|methadone|adicción|drogas|dépendance|наркология|зависимость|إدمان|戒毒|成瘾']
  ].map(([id, match, words]) => ({ id, match, words: words.split('|').map(norm) }))
  const FILLER = new Set('a an and at by for from i in me my need near nearby find looking of on or the to with want doctor clinic around please en de la el los las un una para cerca necesito busco dans près du des le les je cherche в во на рядом мне нужен нужна около'.split(' ').map(norm))

  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/ł/g, 'l').replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  }
  // letters to change to turn one word into the other, giving up past `max`. A swapped pair counts as one.
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1
    let p2 = null, p = Array.from({ length: b.length + 1 }, (_, j) => j)
    for (let i = 1; i <= a.length; i++) {
      const c = [i]; let best = i
      for (let j = 1; j <= b.length; j++) {
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1)
        best = Math.min(best, c[j])
      }
      if (best > max) return max + 1
      p2 = p; p = c
    }
    return p[b.length]
  }
  const slack = w => w.length < 5 ? 0 : w.length < 9 ? 1 : 2
  const close = (a, b) => a === b || (slack(b) > 0 && a[0] === b[0] && distance(a, b, slack(b)) <= slack(b))
  const spaceless = /[\p{Script=Han}]/u

  // Find a phrase inside the typed words. Returns [start, length, typos] or null.
  function locate(words, phrase) {
    const w = phrase.split(' ')
    for (let i = 0; i + w.length <= words.length; i++)
      if (w.every((x, k) => close(words[i + k], x))) return [i, w.length, w.filter((x, k) => words[i + k] !== x).length]
    return null
  }

  function create(rows) {
    const people = rows.map(r => ({ r, name: norm(r.name), words: norm(r.name).split(' '), spec: norm(r.specialty), cats: CATEGORIES.filter(c => c.match.test(r.specialty || '')).map(c => c.id) }))
    const cities = [...new Set(rows.map(r => norm(r.city)).filter(Boolean))].sort((a, b) => b.split(' ').length - a.split(' ').length || b.length - a.length)

    function understand(text) {
      let left = norm(text); const out = { category: null, city: null, zip: null, words: [] }
      if (spaceless.test(left)) for (const c of CATEGORIES) {        // Chinese has no spaces between words
        const hit = c.words.filter(w => spaceless.test(w) && left.includes(w)).sort((a, b) => b.length - a.length)[0]
        if (hit) { out.category = c.id; left = left.replace(hit, ' ').replace(/\p{Script=Han}+/gu, ' ').trim(); break }
      }
      let words = left.split(' ').filter(Boolean)
      const z = words.findIndex(w => /^\d{5}$/.test(w)); if (z >= 0) { out.zip = words[z]; words.splice(z, 1) }
      if (!out.category) {
        let best = null
        for (const c of CATEGORIES) for (const w of c.words) {
          const at = locate(words, w); if (!at) continue
          const score = at[1] * 10 + w.length / 10 - at[2] * 5
          if (!best || score > best.score) best = { score, id: c.id, at }
        }
        if (best) { out.category = best.id; words.splice(best.at[0], best.at[1]) }
      }
      let hit = null
      for (const c of cities) { const at = locate(words, c); if (at && (!hit || at[2] < hit.at[2])) { hit = { c, at }; if (!at[2]) break } }
      if (hit) { out.city = hit.c; words.splice(hit.at[0], hit.at[1]) }
      out.words = words.filter(w => !FILLER.has(w)); return out
    }

    function search(opts) {
      const o = opts || {}, u = understand(o.q), limit = o.limit || 50
      if (o.category) u.category = o.category
      const place = understand(o.city); u.city = place.city || u.city; u.zip = o.zip || place.zip || u.zip
      const unknownPlace = !!o.city && !place.city && !place.zip
      let hits = people
      if (u.category) hits = hits.filter(p => p.cats.includes(u.category))
      if (u.words.length) hits = hits.map(p => {
        let typos = 0
        for (const w of u.words) {
          if (p.name.includes(w) || p.spec.includes(w)) continue
          if (p.words.some(x => close(w, x)) || p.spec.split(' ').some(x => close(w, x))) typos++; else return null
        }
        return { ...p, typos }
      }).filter(Boolean)
      const all = hits; let nearby = false
      if (u.zip) hits = all.filter(p => p.r.zip === u.zip)
      else if (u.city) hits = all.filter(p => norm(p.r.city) === u.city)
      else if (unknownPlace) hits = []
      if (!hits.length && all.length && (u.zip || u.city)) {          // nobody there: widen to the same mail area (first 3 ZIP digits)
        const areas = u.zip ? [u.zip.slice(0, 3)] : [...new Set(rows.filter(r => norm(r.city) === u.city).map(r => r.zip.slice(0, 3)))]
        hits = all.filter(p => areas.includes((p.r.zip || '').slice(0, 3))); nearby = hits.length > 0
      }
      const asked = u.category || u.words.length || u.city || u.zip
      if (!asked) hits = []
      hits = hits.slice().sort((a, b) => (a.typos || 0) - (b.typos || 0) || !a.r.phone - !b.r.phone || !!b.r.org - !!a.r.org || a.name.localeCompare(b.name))
      return { total: hits.length, results: hits.slice(0, limit).map(p => p.r), nearby, unknownPlace, understood: { category: u.category, city: u.city, zip: u.zip, words: u.words } }
    }
    return { search, understand, cities }
  }
  return { create, norm, distance, categories: CATEGORIES.map(c => c.id) }
})
