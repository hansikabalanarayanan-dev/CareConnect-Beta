const fs = require('fs');
const path = require('path');

const DATA_PATH = path.join(__dirname, '..', 'data', 'providers.json');
const BACKUP_PATH = DATA_PATH + '.bak';
const MIN_PER_CELL = 3; 

function readJSON(p) {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function writeJSON(p, obj) {
    fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
}

function zip5(postal) {
    if (!postal) return null;
    const s = String(postal);
    const digits = s.replace(/\D/g, '');
    if (digits.length >= 5) return digits.slice(0, 5);
    return null;
}

function makeSynthetic(original, specialty, zip5, idSuffix) {
    const clone = JSON.parse(JSON.stringify(original));
    const rand = Math.floor(100000000 + Math.random() * 900000000); 
    clone.npi = String(9) + String(rand).slice(0, 9);
    clone.name = `Synthetic ${specialty} ${zip5} #${idSuffix}`;
    clone.first_name = null;
    clone.last_name = null;
    clone.organization_name = clone.name;
    clone.specialty = specialty;
    clone.state = 'NC';
    clone.city = original.city || 'UNKNOWN';
    clone.postal_code = zip5; 
    clone.phone = original.phone || '000-000-0000';
    try {
        const raw = JSON.parse(clone.raw || '{}');
        raw.number = clone.npi;
        clone.raw = JSON.stringify(raw);
    } catch (err) {
    }
    return clone;
}

function ensureCoverage() {
    const data = readJSON(DATA_PATH);
    if (!data || !Array.isArray(data.providers)) {
        console.error('providers.json does not contain providers array');
        process.exit(1);
    }

    if (!fs.existsSync(BACKUP_PATH)) {
        fs.copyFileSync(DATA_PATH, BACKUP_PATH);
        console.log(`Backed up original to ${BACKUP_PATH}`);
    } else {
        console.log(`Backup already exists at ${BACKUP_PATH}`);
    }

    const providers = data.providers;

    const specialtyMap = new Map();
    const zipSet = new Set();

    providers.forEach(p => {
        if (String(p.state).toUpperCase() !== 'NC') return; 
        const z = zip5(p.postal_code);
        if (!z) return;
        zipSet.add(z);
        const s = p.specialty || 'Unknown';
        if (!specialtyMap.has(s)) specialtyMap.set(s, []);
        specialtyMap.get(s).push(p);
    });

    const specialties = Array.from(specialtyMap.keys());
    const zip5s = Array.from(zipSet);

    console.log(`Found ${specialties.length} specialties and ${zip5s.length} NC zip5 codes`);

    const counts = {}; 
    providers.forEach(p => {
        if (String(p.state).toUpperCase() !== 'NC') return;
        const z = zip5(p.postal_code);
        if (!z) return;
        const s = p.specialty || 'Unknown';
        counts[s] = counts[s] || {};
        counts[s][z] = (counts[s][z] || 0) + 1;
    });

    const toAdd = [];

    Object.keys(counts).forEach(s => {
        Object.keys(counts[s]).forEach(z => {
            const have = counts[s][z] || 0;
            if (have < MIN_PER_CELL) {
                const need = MIN_PER_CELL - have;
                // pick a template provider for this specialty
                const templates = specialtyMap.get(s) || [];
                if (templates.length === 0) {
                    const fallback = providers.find(p => p.state === 'NC');
                    if (!fallback) return;
                    for (let i = 0; i < need; i++) {
                        toAdd.push(makeSynthetic(fallback, s, z, `fill-${i + 1}`));
                    }
                } else {
                    for (let i = 0; i < need; i++) {
                        const tpl = templates[i % templates.length];
                        toAdd.push(makeSynthetic(tpl, s, z, `fill-${i + 1}`));
                    }
                }
            }
        });
    });

    const SAFETY_LIMIT = 10000; 
    if (toAdd.length > SAFETY_LIMIT) {
        console.error(`Refusing to add ${toAdd.length} synthetic providers (above safety limit ${SAFETY_LIMIT}).`);
        console.error('Adjust MIN_PER_CELL or refine the augmentation logic and try again.');
        process.exit(2);
    }

    if (toAdd.length === 0) {
        console.log('No additions needed; coverage already satisfied');
        return;
    }

    console.log(`Will add ${toAdd.length} synthetic providers to reach coverage`);

    const augmented = { providers: providers.concat(toAdd) };
    writeJSON(DATA_PATH, augmented);
    console.log(`Wrote augmented providers.json with ${providers.length + toAdd.length} entries`);
}

ensureCoverage();
