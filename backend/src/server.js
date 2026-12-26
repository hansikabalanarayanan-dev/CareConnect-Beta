const express = require('express')
const fs = require('fs')
const path = require('path')
const { build } = require('./listings')
const finder = require('../../shared/finder')

const OVERRIDES = path.join(__dirname, '..', 'data', 'overrides.json')
const ADMIN_KEY = process.env.CARECONNECT_ADMIN_KEY || ''
const listings = build()                                    // read once at start, not on every request
const byNpi = new Map(listings.map(p => [p.npi, p]))
const find = finder.create(listings)

function overrides() {
  try { return JSON.parse(fs.readFileSync(OVERRIDES, 'utf8')) } catch (e) { return {} }
}
// null means "we do not know". Never show it as "no" or, worse, "yes".
function view(p, all) {
  const o = all[p.npi] || {}
  return { id: p.npi, npi: p.npi, name: p.name, specialty: p.specialty, city: p.city, state: 'NC', postal_code: p.zip, phone: p.phone, address: p.address || undefined,
    translation_services: o.translation_services ?? null, accepts_insurance: o.accepts_insurance ?? null }
}
const text = v => typeof v === 'string' ? v.trim().slice(0, 120) : ''

const app = express()
app.use(express.json({ limit: '20kb' }))

app.get('/providers/search', (req, res) => {
  const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 20)), all = overrides()
  const q = [text(req.query.q), text(req.query.specialty)].filter(Boolean).join(' ')
  const r = find.search({ q, city: text(req.query.city), limit })
  res.set('X-Total-Count', String(r.total)); res.set('X-Nearby', String(r.nearby))
  res.json(r.results.map(p => view(p, all)))
})

app.get('/providers/autocomplete', (req, res) => {
  const q = text(req.query.query), all = overrides()
  if (!q) return res.json([])
  res.json(find.search({ q, limit: Math.max(1, Math.min(50, parseInt(req.query.limit, 10) || 10)) }).results.map(p => view(p, all)))
})

app.get('/providers/:npi', (req, res) => {
  const p = byNpi.get(req.params.npi)
  if (!p) return res.status(404).json({ error: 'not found' })
  res.json(view(p, overrides()))
})

// Says whether a clinic has interpreters or takes an insurance. People will act on it, so only someone with the key may change it.
app.patch('/providers/:npi', (req, res) => {
  if (!ADMIN_KEY || req.get('x-admin-key') !== ADMIN_KEY) return res.status(403).json({ error: 'not allowed' })
  if (!byNpi.has(req.params.npi)) return res.status(404).json({ error: 'not found' })
  const b = req.body || {}, update = {}
  if (typeof b.translation_services === 'boolean') update.translation_services = b.translation_services
  if (Array.isArray(b.accepts_insurance) && b.accepts_insurance.every(x => typeof x === 'string')) update.accepts_insurance = b.accepts_insurance.slice(0, 30)
  if (!Object.keys(update).length) return res.status(400).json({ error: 'no editable fields provided' })
  const all = overrides(); all[req.params.npi] = { ...all[req.params.npi], ...update, updated_at: new Date().toISOString() }
  fs.writeFileSync(OVERRIDES, JSON.stringify(all, null, 2)); res.json({ ok: true, npi: req.params.npi, override: all[req.params.npi] })
})

app.get('/health', (req, res) => res.json({ ok: true, listings: listings.length }))

if (require.main === module) {
  const PORT = process.env.PORT || 8888
  app.listen(PORT, '0.0.0.0', () => console.log(`CareConnect backend on port ${PORT}, ${listings.length} listings`))
}
module.exports = app
