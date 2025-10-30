




const specialties: Record<string, string> = require('../app/data/specialties_map.json');

function normalize(s?: string) {
    if (!s) return '';
    return String(s)
        .toLowerCase()
        .normalize('NFKD')
        .replace(/\p{Diacritic}/gu, '')
        .replace(/[^a-z0-9]+/g, '')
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


const canonicalList = Object.values(specialties);
const canonicalNorm = canonicalList.map(c => normalize(c));

export function mapInputToCanonical(input?: string): string | undefined {
    if (!input) return undefined;
    const n = normalize(input);
    if (!n) return undefined;

    
    for (let i = 0; i < canonicalNorm.length; i++) {
        if (canonicalNorm[i] === n) return canonicalList[i];
    }

    
    for (let i = 0; i < canonicalNorm.length; i++) {
        if (canonicalNorm[i].startsWith(n) || canonicalNorm[i].includes(n)) return canonicalList[i];
    }

    
    const keys = Object.keys(specialties);
    for (let k of keys) {
        if (normalize(k) === n) return specialties[k];
    }

    
    let bestIdx = -1;
    let bestScore = Infinity;
    for (let i = 0; i < canonicalNorm.length; i++) {
        const dist = levenshtein(n, canonicalNorm[i]);
        const norm = dist / Math.max(1, canonicalNorm[i].length);
        if (norm < bestScore) {
            bestScore = norm;
            bestIdx = i;
        }
    }
    
    if (bestIdx >= 0 && bestScore <= 0.35) return canonicalList[bestIdx];

    
    const tokens = n.split(/[^a-z0-9]+/).filter(Boolean);
    for (let token of tokens) {
        for (let i = 0; i < canonicalNorm.length; i++) {
            if (canonicalNorm[i].includes(token)) return canonicalList[i];
        }
    }

    return undefined;
}

export default {
    mapInputToCanonical,
};
