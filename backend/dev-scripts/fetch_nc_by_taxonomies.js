const fs = require('fs');
const path = require('path');
const https = require('https');

const JSON_PATH = path.join(__dirname, '..', 'data', 'providers.json');
const MAX_TARGET = 2000;
const PAGE_SIZE = 200;

const taxonomies = [
    'Family Medicine', 'Internal Medicine', 'Pediatrics', 'Psychiatry', 'Cardiology', 'Obstetrics & Gynecology',
    'Nurse Practitioner', 'Physician Assistant', 'General Practice', 'Urgent Care', 'Clinic/Center, Primary Care', 'Emergency Medicine',
    'Physical Therapist', 'Social Worker', 'Psychologist', 'Counselor, Mental Health', 'Dentist', 'Dermatology', 'Surgery',
    'Oncology', 'Endocrinology', 'Geriatric Medicine', 'Orthopaedic Surgery', 'Otolaryngology', 'Anesthesiology', 'Radiology'
];

function fetchTaxonomy(taxonomy) {
    const qs = `?taxonomy_description=${encodeURIComponent(taxonomy)}&state=NC&limit=${PAGE_SIZE}&version=2.1`;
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
    console.log('Starting NC taxonomy fetch (target', MAX_TARGET, 'providers)');
    let existing = { providers: [] };
    if (fs.existsSync(JSON_PATH)) {
        try { existing = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8') || '{"providers":[]}'); } catch (e) { existing = { providers: [] }; }
    }
    const map = new Map();
    existing.providers.forEach(p => map.set(p.npi, p));

    for (const tax of taxonomies) {
        if (map.size >= MAX_TARGET) break;
        console.log('fetching taxonomy=', tax);
        let page = [];
        try {
            page = await fetchTaxonomy(tax);
        } catch (e) {
            console.error('fetchTaxonomy error for', tax, e && e.message || e);
            continue;
        }
        if (!page || page.length === 0) {
            console.log('no results for', tax);
            continue;
        }
        for (const r of page) {
            const p = normalize(r);
            if ((p.state || '').toUpperCase() !== 'NC') continue;
            if (!map.has(p.npi)) map.set(p.npi, p);
        }
        console.log('collected so far=', map.size);
        await new Promise(r => setTimeout(r, 500));
    }

    const providers = Array.from(map.values());
    fs.writeFileSync(JSON_PATH, JSON.stringify({ providers }, null, 2), 'utf8');
    console.log('Done. providers.json written. total providers:', providers.length);
})();
