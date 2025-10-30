const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const { getDb, JSON_PATH } = require('./db');

const app = express();
app.use(bodyParser.json());

app.get('/providers/search', (req, res) => {
    const q = (req.query.q || '').trim();
    const specialty = (req.query.specialty || '').trim();
    const city = (req.query.city || '').trim();
    const forcedState = 'NC';
    const state = forcedState;
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const dbHandle = getDb();
    try {
        const OVERRIDES_PATH = path.join(__dirname, '..', 'data', 'overrides.json');
        let overrides = {};
        try {
            if (fs.existsSync(OVERRIDES_PATH)) overrides = JSON.parse(fs.readFileSync(OVERRIDES_PATH, 'utf8') || '{}');
        } catch (e) {
            console.warn('Could not load overrides:', e && e.message);
            overrides = {};
        }

        if (dbHandle.type === 'sqlite') {
            const db = dbHandle.db;
            const where = [];
            const params = {};
            if (q) { where.push('(UPPER(name) LIKE @q OR npi LIKE @q)'); params['q'] = `%${q.toUpperCase()}%`; }
            if (specialty) { where.push('UPPER(specialty) LIKE @specialty'); params['specialty'] = `%${specialty.toUpperCase()}%`; }
            if (city) { where.push('UPPER(city) LIKE @city'); params['city'] = `%${city.toUpperCase()}%`; }
            if (state) { where.push('UPPER(state) = @state'); params['state'] = state.toUpperCase(); }
            const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
            const sql = `SELECT id,npi,name,specialty,city,state,postal_code,phone FROM providers ${whereSql} LIMIT ${limit}`;
            const rows = db.prepare(sql).all(params).map(r => {
                const ov = overrides[r.npi] || {};
                return Object.assign({}, r, { translation_services: ov.translation_services || false, accepts_insurance: ov.accepts_insurance || [] });
            });
            res.json(rows);
            db.close();
        } else {
            const store = dbHandle.rawStore;
            let rows = store.providers.slice();
            if (q) rows = rows.filter(r => (r.name || '').toLowerCase().includes(q.toLowerCase()) || (r.npi || '').includes(q));
            if (specialty) rows = rows.filter(r => (r.specialty || '').toLowerCase().includes(specialty.toLowerCase()));
            if (city) rows = rows.filter(r => (r.city || '').toLowerCase().includes(city.toLowerCase()));
            rows = rows.filter(r => ((r.state || '').toUpperCase() === (state || '').toUpperCase()));
            rows = rows.slice(0, limit).map(r => {
                const ov = overrides[r.npi] || {};
                return ({ id: r.npi, npi: r.npi, name: r.name, specialty: r.specialty, city: r.city, state: r.state, postal_code: r.postal_code, phone: r.phone, translation_services: ov.translation_services || false, accepts_insurance: ov.accepts_insurance || [] });
            });
            res.json(rows);
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: String(err) });
    }
});

app.get('/providers/autocomplete', (req, res) => {
    const q = (req.query.query || '').trim();
    const limit = Math.min(50, parseInt(req.query.limit) || 10);
    if (!q) return res.json([]);
    const dbHandle = getDb();
    try {
        const OVERRIDES_PATH = path.join(__dirname, '..', 'data', 'overrides.json');
        let overrides = {};
        try {
            if (fs.existsSync(OVERRIDES_PATH)) overrides = JSON.parse(fs.readFileSync(OVERRIDES_PATH, 'utf8') || '{}');
        } catch (e) { overrides = {}; }
        if (dbHandle.type === 'sqlite') {
            const db = dbHandle.db;
            const rows = db.prepare(`SELECT id,npi,name,specialty FROM providers WHERE (UPPER(name) LIKE @q OR UPPER(specialty) LIKE @q) AND UPPER(state)=@state LIMIT ${limit}`).all({ q: `%${q.toUpperCase()}%`, state: 'NC' }).map(r => ({ id: r.npi, npi: r.npi, name: r.name, specialty: r.specialty, translation_services: (overrides[r.npi] && overrides[r.npi].translation_services) || false }));
            res.json(rows);
            db.close();
        } else {
            const store = dbHandle.rawStore;
            const rows = store.providers.filter(r => ((r.name || '').toLowerCase().includes(q.toLowerCase()) || (r.specialty || '').toLowerCase().includes(q.toLowerCase())) && ((r.state || '').toUpperCase() === 'NC')).slice(0, limit).map(r => ({ id: r.npi, npi: r.npi, name: r.name, specialty: r.specialty, translation_services: (overrides[r.npi] && overrides[r.npi].translation_services) || false }));
            res.json(rows);
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: String(err) });
    }
});

app.get('/providers/:npi', (req, res) => {
    const npi = req.params.npi;
    const dbHandle = getDb();
    const OVERRIDES_PATH = path.join(__dirname, '..', 'data', 'overrides.json');
    let overrides = {};
    try { if (fs.existsSync(OVERRIDES_PATH)) overrides = JSON.parse(fs.readFileSync(OVERRIDES_PATH, 'utf8') || '{}'); } catch (e) { overrides = {}; }
    try {
        if (dbHandle.type === 'sqlite') {
            const db = dbHandle.db;
            const row = db.prepare(`SELECT id,npi,name,specialty,city,state,postal_code,phone,raw FROM providers WHERE npi = @npi LIMIT 1`).get({ npi });
            db.close();
            if (!row) return res.status(404).json({ error: 'not found' });
            // enforce NC-only
            if ((row.state || '').toUpperCase() !== 'NC') return res.status(404).json({ error: 'not found' });
            const ov = overrides[npi] || {};
            return res.json(Object.assign({}, row, { translation_services: ov.translation_services || false, accepts_insurance: ov.accepts_insurance || [] }));
        } else {
            const store = dbHandle.rawStore;
            const row = store.providers.find(p => p.npi === npi);
            if (!row) return res.status(404).json({ error: 'not found' });
            if (((row.state || '').toUpperCase() !== 'NC')) return res.status(404).json({ error: 'not found' });
            const ov = overrides[npi] || {};
            return res.json(Object.assign({}, row, { translation_services: ov.translation_services || false, accepts_insurance: ov.accepts_insurance || [] }));
        }
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: String(err) });
    }
});

app.patch('/providers/:npi', (req, res) => {
    const npi = req.params.npi;
    const body = req.body || {};
    const allowed = ['translation_services', 'accepts_insurance'];
    const update = {};
    for (const k of allowed) if (Object.prototype.hasOwnProperty.call(body, k)) update[k] = body[k];
    if (Object.keys(update).length === 0) return res.status(400).json({ error: 'no editable fields provided' });
    const OVERRIDES_PATH = path.join(__dirname, '..', 'data', 'overrides.json');
    let overrides = {};
    try { if (fs.existsSync(OVERRIDES_PATH)) overrides = JSON.parse(fs.readFileSync(OVERRIDES_PATH, 'utf8') || '{}'); } catch (e) { overrides = {}; }
    const existing = overrides[npi] || {};
    const merged = Object.assign({}, existing, update, { updated_at: new Date().toISOString(), source: 'crowd' });
    overrides[npi] = merged;
    try {
        fs.writeFileSync(OVERRIDES_PATH, JSON.stringify(overrides, null, 2));
        res.json({ ok: true, npi, override: merged });
    } catch (e) {
        console.error('could not write overrides:', e && e.message);
        res.status(500).json({ error: 'could not persist override' });
    }
});

app.get('/health', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 8888;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Provider backend listening on port ${PORT}`);
});
