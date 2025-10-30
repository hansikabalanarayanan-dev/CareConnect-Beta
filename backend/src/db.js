const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '..', 'data', 'providers.db');
const JSON_PATH = path.join(__dirname, '..', 'data', 'providers.json');

function getDb() {
    try {
        const Database = require('better-sqlite3');
        const db = new Database(DB_PATH);
        db.exec(`
      CREATE TABLE IF NOT EXISTS providers (
        id INTEGER PRIMARY KEY,
        npi TEXT,
        name TEXT,
        first_name TEXT,
        last_name TEXT,
        organization_name TEXT,
        specialty TEXT,
        taxonomies TEXT,
        city TEXT,
        state TEXT,
        postal_code TEXT,
        phone TEXT,
        raw JSON
      );
      CREATE INDEX IF NOT EXISTS idx_providers_name ON providers(name);
      CREATE INDEX IF NOT EXISTS idx_providers_specialty ON providers(specialty);
      CREATE INDEX IF NOT EXISTS idx_providers_city ON providers(city);
    `);
        return { type: 'sqlite', db };
    } catch (err) {
        if (!fs.existsSync(JSON_PATH)) {
            fs.writeFileSync(JSON_PATH, JSON.stringify({ providers: [] }, null, 2));
        }
        const raw = fs.readFileSync(JSON_PATH, 'utf8');
        const store = JSON.parse(raw || '{"providers":[]}');
        return {
            type: 'json',
            read: () => store,
            write: () => fs.writeFileSync(JSON_PATH, JSON.stringify(store, null, 2)),
            rawStore: store
        };
    }
}

module.exports = { getDb, JSON_PATH };
