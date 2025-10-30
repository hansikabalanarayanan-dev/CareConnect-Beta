const fs = require('fs');
const path = require('path');

const DATA = path.join(__dirname, '..', 'data', 'providers.json');
const OUT = path.join(__dirname, '..', '..', 'src', 'app', 'data', 'city_aliases.json');

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function writeJSON(p, o) { fs.writeFileSync(p, JSON.stringify(o, null, 2), 'utf8'); }

function main() {
    if (!fs.existsSync(DATA)) {
        console.error('providers.json not found at', DATA); process.exit(1);
    }
    const raw = readJSON(DATA);
    const providers = Array.isArray(raw.providers) ? raw.providers : [];
    const cities = new Set();
    providers.forEach(p => {
        const state = (p.state || p.region || p.state_code || '').toString().trim().toUpperCase();
        if (state === 'NC' || state === 'NORTH CAROLINA') {
            const city = (p.city || '').toString().trim();
            if (city) cities.add(city.toUpperCase());
        }
    });
    const arr = Array.from(cities).sort((a, b) => a.localeCompare(b));
    writeJSON(OUT, arr);
    console.log(`Wrote ${arr.length} NC cities to ${OUT}`);
}

main();
