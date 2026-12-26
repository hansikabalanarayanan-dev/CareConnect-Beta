// Turns the raw NPPES download (data/providers.json) into the short list that search uses.
// Kept: active providers who PRACTICE in North Carolina. The raw file also holds people who only get mail here or moved away.
const fs = require('fs')
const path = require('path')
const SOURCE = path.join(__dirname, '..', 'data', 'providers.json')
const SKIP = /^(Student in an Organized|Behavior Technician|Legal Medicine|Local Education Agency|Foster Care Agency|Durable Medical)/
const LOWER = new Set(['of', 'and', 'the', 'for', 'at', 'in']), UPPER = new Set(['PA', 'PC', 'PLLC', 'LLC', 'LLP', 'MD', 'DDS', 'DMD', 'NC', 'VA', 'ER', 'PLC', 'II', 'III', 'NP', 'UNC'])
const title = s => String(s || '').toLowerCase().replace(/[\p{L}\d'’]+/gu, (w, i) => UPPER.has(w.toUpperCase()) ? w.toUpperCase() : i && LOWER.has(w) ? w : w[0].toUpperCase() + w.slice(1)).replace(/\bMc([a-z])/g, (_, c) => 'Mc' + c.toUpperCase())
const phone = s => { const d = String(s || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : '' }

function build() {
  const out = [], seen = new Set()
  for (const p of JSON.parse(fs.readFileSync(SOURCE, 'utf8')).providers) {
    const raw = JSON.parse(p.raw), at = raw.addresses.find(a => a.address_purpose === 'LOCATION')
    if (!at || at.state !== 'NC' || raw.basic.status !== 'A' || !p.specialty || SKIP.test(p.specialty)) continue
    const org = raw.enumeration_type === 'NPI-2'
    const key = [p.name, at.address_1, at.city, p.specialty].join('|')          // big hospitals register the same desk several times
    if (seen.has(key)) continue
    seen.add(key)
    out.push({
      npi: p.npi, name: title(p.name).trim(), specialty: p.specialty, city: title(at.city), zip: String(at.postal_code || '').slice(0, 5), phone: phone(at.telephone_number || p.phone), org,
      // a person's listed address can be their home, so only organizations keep a street address
      address: org ? title([at.address_1, at.address_2].filter(Boolean).join(', ')) : ''
    })
  }
  return out
}
module.exports = { build }
