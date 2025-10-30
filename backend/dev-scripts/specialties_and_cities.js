const fs = require('fs');
const path = require('path');

const DATA_PATH = path.join(__dirname, '..', 'data', 'providers.json');
const OUT_SPEC = path.join(__dirname, '..', 'data', 'specialties_suggestions.json');
const OUT_CITY = path.join(__dirname, '..', 'data', 'city_alias_suggestions.json');

function slugKey(s) {
    if (!s) return '';
    return String(s)
        .toLowerCase()
        .normalize('NFKD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
}

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function writeJSON(p, o) { fs.writeFileSync(p, JSON.stringify(o, null, 2), 'utf8'); }

function main() {
    if (!fs.existsSync(DATA_PATH)) {
        console.error('providers.json not found at', DATA_PATH);
        process.exit(1);
    }
    const data = readJSON(DATA_PATH);
    const providers = Array.isArray(data.providers) ? data.providers : [];
    const specs = new Set();
    const cities = new Set();
    providers.forEach(p => {
        if (p.specialty) specs.add(String(p.specialty).trim());
        if (p.city) cities.add(String(p.city).trim());
    });

    const specArr = Array.from(specs).sort((a, b) => a.localeCompare(b));
    const cityArr = Array.from(cities).sort((a, b) => a.localeCompare(b));

    const suggestions = {};
    specArr.forEach(s => {
        const key = slugKey(s) || ('spec_' + Math.random().toString(36).slice(2, 8));
        let uniqueKey = key;
        let i = 1;
        while (suggestions[uniqueKey]) {
            uniqueKey = `${key}_${i++}`;
        }
        suggestions[uniqueKey] = s;
    });

    writeJSON(OUT_SPEC, suggestions);
    writeJSON(OUT_CITY, cityArr);
    console.log(`Wrote ${Object.keys(suggestions).length} specialties to ${OUT_SPEC}`);
    console.log(`Wrote ${cityArr.length} cities to ${OUT_CITY}`);
}

main();
