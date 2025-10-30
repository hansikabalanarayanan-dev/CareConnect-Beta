import { Platform } from "react-native";
import Constants from "expo-constants";

function getDefaultBaseUrl(): string {
    if (Platform.OS === "android") return "http://10.0.2.2:8888";

    const manifest: any = Constants.manifest || (Constants as any).expoConfig;
    const debuggerHost = manifest?.debuggerHost || manifest?.hostUri || manifest?.packagerOpts?.devClient?.host;
    if (typeof debuggerHost === "string") {
        const ip = debuggerHost.split(":")[0];
        if (ip && ip !== "localhost") return `http://${ip}:8888`;
    }
    return "http://localhost:8888";
}

export function getBaseUrl(): string {
    return getDefaultBaseUrl();
}

export async function searchClinics(input: string, opts?: { city?: string; state?: string; baseUrl?: string; timeoutMs?: number; retries?: number }): Promise<any[]> {
    const q = input || "";
    const city = opts?.city || "";
    const state = opts?.state || "";
    const urlBase = opts?.baseUrl || getDefaultBaseUrl();
    const timeoutMs = typeof opts?.timeoutMs === 'number' ? opts!.timeoutMs : 8000;
    const retries = typeof opts?.retries === 'number' ? opts!.retries : 2; 

    let url = `${urlBase.replace(/\/$/, "")}/providers/search?q=${encodeURIComponent(q)}&limit=50`;
    if (city) url += `&city=${encodeURIComponent(city)}`;
    if (state) url += `&state=${encodeURIComponent(state)}`;

    let attempt = 0;
    let lastErr: any = null;
    const attempts = retries + 1;
    for (; attempt < attempts; attempt++) {
        const controller = new AbortController();
        const id = setTimeout(() => controller.abort(), timeoutMs);
        try {
            console.log(`[searchClinics] attempt ${attempt + 1}/${attempts} url=${url} timeoutMs=${timeoutMs}`);
            const resp = await fetch(url, { signal: controller.signal } as any);
            clearTimeout(id);
            if (!resp.ok) {
                const text = await resp.text().catch(() => "");
                throw new Error(`providers.search failed ${resp.status}: ${text}`);
            }
            const data = await resp.json();
            if (Array.isArray(data)) return data;
            return [];
        } catch (err) {
            clearTimeout(id);
            lastErr = err;
            if (attempt === attempts - 1) break;
            const backoff = 500 * Math.pow(2, attempt); 
            console.warn(`[searchClinics] attempt ${attempt + 1} failed (${String(err)}), retrying in ${backoff}ms`);
            await new Promise((res) => setTimeout(res, backoff));
            continue;
        }
    }

    throw lastErr || new Error('providers.search failed');
}

export default { searchClinics };
