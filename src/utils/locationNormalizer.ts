// Lightweight location normalizer that uses a precomputed city list.
// The generator creates uppercase canonical city names. We normalize user input
// and attempt exact / prefix / simple fuzzy matching against that list.

const cities: string[] = require('../app/data/city_aliases.json');

function normalizeKey(s?: string) {
    if (!s) return '';
    return String(s)
        .toLowerCase()
        .normalize('NFKD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

function levenshtein(a: string, b: string) {
    const al = a.length, bl = b.length;
    if (al === 0) return bl;
    if (bl === 0) return al;
    const matrix = Array.from({ length: al + 1 }, (_, i) => Array(bl + 1).fill(0));
    for (let i = 0; i <= al; i++) matrix[i][0] = i;
    for (let j = 0; j <= bl; j++) matrix[0][j] = j;
    for (let i = 1; i <= al; i++) {
        for (let j = 1; j <= bl; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            matrix[i][j] = Math.min(
                matrix[i - 1][j] + 1,
                matrix[i][j - 1] + 1,
                matrix[i - 1][j - 1] + cost
            );
        }
    }
    return matrix[al][bl];
}

const cityNorm = cities.map(c => ({ orig: c, key: normalizeKey(c) }));

export function normalizeCity(input?: string): string | undefined {
    if (!input) return undefined;
    // if the input contains a comma, assume the city is the first token
    const raw = String(input).split(',')[0].trim();
    if (!raw) return undefined;
    const nk = normalizeKey(raw);
    if (!nk) return undefined;

    // 1) exact match
    for (let c of cityNorm) {
        if (c.key === nk) return c.orig;
    }

    // 2) prefix match
    for (let c of cityNorm) {
        if (c.key.startsWith(nk) || c.key.includes(nk)) return c.orig;
    }

    // 3) fuzzy match - best edit distance (allow small ratio)
    let best = { idx: -1, score: Infinity };
    for (let i = 0; i < cityNorm.length; i++) {
        const dist = levenshtein(nk, cityNorm[i].key);
        const ratio = dist / Math.max(1, cityNorm[i].key.length);
        if (ratio < best.score) best = { idx: i, score: ratio };
    }
    if (best.idx >= 0 && best.score <= 0.25) return cityNorm[best.idx].orig;

    return undefined;
}

export default { normalizeCity };
