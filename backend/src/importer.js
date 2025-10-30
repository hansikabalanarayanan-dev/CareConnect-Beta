const fs = require('fs');
const path = require('path');
const fetch = require('node-fetch');
const { getDb } = require('./db');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

async function fetchNpiByTaxonomy(taxonomy, limit = 200) {
    const base = 'https://npiregistry.cms.hhs.gov/api/';
    const qs = `?taxonomy_description=${encodeURIComponent(taxonomy)}&limit=${limit}&version=2.1`;
    const url = base + qs;
    console.log('Fetching NPI sample for', taxonomy, '->', url);
    const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
    if (!res.ok) throw new Error(`NPI API ${res.status}`);
    const json = await res.json();
    return json.results || [];
}

function normalizeNpiRecord(r) {
    const basic = {
        npi: r.number,
        name: r.basic?.organization_name || `${r.basic?.first_name || ''} ${r.basic?.last_name || ''}`.trim(),
        first_name: r.basic?.first_name || null,
        last_name: r.basic?.last_name || null,
        organization_name: r.basic?.organization_name || null,
        taxonomies: JSON.stringify(r.taxonomies || []),
        specialty: (r.taxonomies && r.taxonomies[0] && r.taxonomies[0].desc) || null,
        city: r.addresses && r.addresses[0] && r.addresses[0].city || null,
        state: r.addresses && r.addresses[0] && r.addresses[0].state || null,
        postal_code: r.addresses && r.addresses[0] && r.addresses[0].postal_code || null,
        phone: r.addresses && r.addresses[0] && r.addresses[0].telephone_number || null,
        raw: JSON.stringify(r)
    };
    return basic;
}

async function run() {
    try {
        const dbHandle = getDb();

        const taxonomies = ['Family Medicine', 'Internal Medicine', 'Pediatrics', 'Psychiatry', 'Cardiology'];
        let total = 0;

        if (dbHandle.type === 'sqlite') {
            const db = dbHandle.db;
            const insert = db.prepare(`INSERT INTO providers (
        npi,name,first_name,last_name,organization_name,specialty,taxonomies,city,state,postal_code,phone,raw
      ) VALUES (@npi,@name,@first_name,@last_name,@organization_name,@specialty,@taxonomies,@city,@state,@postal_code,@phone,@raw)`);
            for (const tax of taxonomies) {
                const results = await fetchNpiByTaxonomy(tax, 200);
                for (const r of results) {
                    const row = normalizeNpiRecord(r);
                    try { insert.run(row); total++; } catch (e) { }
                }
            }
            console.log(`Imported ${total} provider rows into SQLite at ${path.join(DATA_DIR, 'providers.db')}`);
            db.close();
        } else {
            const store = dbHandle.rawStore;
            for (const tax of taxonomies) {
                const results = await fetchNpiByTaxonomy(tax, 200);
                for (const r of results) {
                    const row = normalizeNpiRecord(r);
                    if (!store.providers.some(p => p.npi === row.npi)) {
                        store.providers.push(row);
                        total++;
                    }
                }
            }
            dbHandle.write();
            console.log(`Imported ${total} provider rows into JSON store at ${path.join(DATA_DIR, 'providers.json')}`);
        }
    } catch (err) {
        console.error('Import failed', err);
        process.exit(1);
    }
}

if (require.main === module) run();

module.exports = { run };
