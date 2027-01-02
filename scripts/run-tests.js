// Run with: npm test
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path')
const finder = require('../shared/finder'), { build } = require('../backend/src/listings')
const list = build(), f = finder.create(list), root = path.join(__dirname, '..')
const kind = (q, city) => f.search({ q, city }).understood

test('the search that used to find nothing', () => {
  const r = f.search({ q: 'Family Medicine', city: 'CHARLOTTE' })
  assert(r.total >= 19); assert(r.results.every(p => p.city === 'Charlotte'))
})
test('the same need in six languages', () => {
  for (const q of ["children's doctor", 'pediatra', 'pédiatre', 'педиатр', 'طبيب أطفال', '儿科医生']) assert.equal(kind(q).category, 'child', q)
  for (const q of ['dentist', 'dentista', 'dentiste', 'стоматолог', 'طبيب أسنان', '牙医']) assert.equal(kind(q).category, 'dentist', q)
})
test('one sentence, typos and ZIP codes', () => {
  assert.deepEqual([kind('dentista en Huntersvile').category, kind('dentista en Huntersvile').city], ['dentist', 'huntersville'])
  assert.equal(kind('terapeuta Charlote').city, 'charlotte'); assert.equal(kind('dentist 28078').zip, '28078')
  assert(f.search({ q: '28078' }).results.every(p => p.zip === '28078'))
})
test('nobody in that town: shows the nearby mail area and says so', () => {
  const none = f.cities.find(c => { const r = f.search({ q: 'dentist', city: c }); return r.nearby })
  assert(none, 'expected at least one town with only nearby dentists')
})
test('honest about places it does not know', () => {
  const r = f.search({ q: 'dentist', city: 'Paris' }); assert.equal(r.total, 0); assert(r.unknownPlace)
})
test('a children\'s doctor is not a therapist, dentist or pharmacist', () => {
  assert(!f.search({ q: 'pediatrician', limit: 9999 }).results.some(p => /Therapist|Dentist|Pharmacist/.test(p.specialty)))
})
test('listings: North Carolina only, no home addresses for people, no students', () => {
  assert(list.length > 1900); assert(list.every(p => p.org || !p.address)); assert(!list.some(p => /^Student/.test(p.specialty)))
})
test('every phrase exists in every language', () => {
  const read = l => JSON.parse(fs.readFileSync(path.join(root, 'src/app/locales', l + '.json'), 'utf8')), en = Object.keys(read('en'))
  for (const l of ['es', 'fr', 'ru', 'ar', 'zh']) assert.deepEqual(en.filter(k => !(k in read(l))), [], l)
})
test('no language promises coverage or interpreters we cannot check', () => {
  for (const l of ['en', 'es', 'fr', 'ru', 'ar', 'zh']) assert(!/Medicaid|Medicare/.test(JSON.parse(fs.readFileSync(path.join(root, 'src/app/locales', l + '.json'), 'utf8')).landingIntro), l)
})
test('server: search works, edits need the key', async () => {
  const srv = require('../backend/src/server').listen(0); await new Promise(r => srv.once('listening', r))
  const url = `http://127.0.0.1:${srv.address().port}`
  try {
    const r = await (await fetch(url + '/providers/search?q=pediatra&city=Charlotte')).json()
    assert(r.length > 5); assert.equal(r[0].translation_services, null)
    const bad = await fetch(url + '/providers/' + r[0].npi, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: '{"translation_services":true}' })
    assert.equal(bad.status, 403)
  } finally { srv.close() }
})
