const fs = require('fs');
const path = require('path');

const JSON_PATH = path.join(__dirname, '..', 'data', 'providers.json');
if (!fs.existsSync(JSON_PATH)) {
    console.error('providers.json not found at', JSON_PATH);
    process.exit(2);
}

const raw = fs.readFileSync(JSON_PATH, 'utf8');
let store;
try {
    store = JSON.parse(raw);
} catch (e) {
    console.error('failed to parse JSON:', e.message);
    process.exit(2);
}
if (!Array.isArray(store.providers)) {
    console.error('unexpected format: providers key not an array');
    process.exit(2);
}

const before = store.providers.length;
const filtered = store.providers.filter(p => (p.state || '').toString().trim().toUpperCase() === 'NC');
const after = filtered.length;

fs.writeFileSync(JSON_PATH, JSON.stringify({ providers: filtered }, null, 2), 'utf8');
console.log(`Filtered providers.json: before=${before}, after=${after}, removed=${before - after}`);
