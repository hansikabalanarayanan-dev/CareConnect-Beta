const fs = require('fs');
const path = require('path');
const https = require('https');

const JSON_PATH = path.join(__dirname, '..', 'data', 'providers.json');
const MAX_TARGET = 2000; 
const PAGE_SIZE = 200; 

function fetchPage(skip) {
    const qs = `?state=NC&limit=${PAGE_SIZE}&skip=${skip}&version=2.1`;
    const url = `https://npiregistry.cms.hhs.gov/api/${qs}`;
    return new Promise((resolve, reject) => {
        https.get(url, (res) => {
            let raw = '';
            res.on('data', (c) => raw += c);
            res.on('end', () => {
                try {
                    const j = JSON.parse(raw);
                    resolve(j.results || []);
                } catch (e) {
                    reject(e);
                }
            });
        }).on('error', reject);
    });
}

function normalize(r) {
    return {
        npi: r.number,
        name: r.basic && r.basic.organization_name ? r.basic.organization_name : `${(r.basic && r.basic.first_name) || ''} ${(r.basic && r.basic.last_name) || ''}`.trim(),
        first_name: r.basic && r.basic.first_name || null,
        last_name: r.basic && r.basic.last_name || null,
        organization_name: r.basic && r.basic.organization_name || null,
        taxonomies: JSON.stringify(r.taxonomies || []),
        specialty: (r.taxonomies && r.taxonomies[0] && (r.taxonomies[0].desc || r.taxonomies[0].taxonomy_description)) || '',
        city: (r.addresses && r.addresses.find(a => a.address_purpose === 'LOCATION') && r.addresses.find(a => a.address_purpose === 'LOCATION').city) || (r.addresses && r.addresses[0] && r.addresses[0].city) || '',
        state: (r.addresses && r.addresses.find(a => a.address_purpose === 'LOCATION') && r.addresses.find(a => a.address_purpose === 'LOCATION').state) || (r.addresses && r.addresses[0] && r.addresses[0].state) || '',
        postal_code: (r.addresses && r.addresses[0] && r.addresses[0].postal_code) || '',
        phone: (r.addresses && r.addresses[0] && r.addresses[0].telephone_number) || null,
        raw: JSON.stringify(r)
    };
}

(async () => {
    console.log('Starting NC NPI fetch (target', MAX_TARGET, 'providers)');
    let existing = { providers: [] };
    if (fs.existsSync(JSON_PATH)) {
        try { existing = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8') || '{"providers":[]}'); } catch (e) { existing = { providers: [] }; }
    }
    const map = new Map();
    existing.providers.forEach(p => map.set(p.npi, p));

    let skip = 0;
    let totalFetched = 0;
    while (map.size < MAX_TARGET) {
        console.log('fetching skip=', skip);
        let page = [];
        try {
            page = await fetchPage(skip);
        } catch (e) {
            console.error('fetchPage error', e && e.message || e);
            break;
        }
        if (!page || page.length === 0) {
            console.log('no more results from API; stopping');
            break;
        }
        for (const r of page) {
            const p = normalize(r);
            if ((p.state || '').toUpperCase() !== 'NC') continue;
            if (!map.has(p.npi)) map.set(p.npi, p);
        }
        totalFetched += page.length;
        console.log('collected map size=', map.size);
        if (page.length < PAGE_SIZE) break;
        skip += PAGE_SIZE;
        await new Promise(r => setTimeout(r, 400));
    }

    const providers = Array.from(map.values());
    fs.writeFileSync(JSON_PATH, JSON.stringify({ providers }, null, 2), 'utf8');
    console.log('Done. providers.json written. total providers:', providers.length, 'api rows fetched:', totalFetched);
})();
