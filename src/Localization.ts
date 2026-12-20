let locale: string;
let resolvedLanguage: "de" | "en" | undefined;
let translations = new Map<string, string>();
const memoryStorage = new Map<string, string>();

function readStorage(scope: "localStorage" | "sessionStorage", key: string): string | null {
    try {
        return window[scope].getItem(key);
    } catch (error) {
        console.error(`Cannot read ${scope}:`, error);
        return memoryStorage.get(`${scope}:${key}`) ?? null;
    }
}

function writeStorage(scope: "localStorage" | "sessionStorage", key: string, value: string): void {
    try {
        window[scope].setItem(key, value);
    } catch (error) {
        console.error(`Cannot update ${scope}:`, error);
        memoryStorage.set(`${scope}:${key}`, value);
    }
}

async function fetchJson(url: string): Promise<unknown> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`);
    return response.json();
}

export async function initializeLocale(): Promise<void> {
    const language = readStorage("sessionStorage", "portal-display-locale") || readStorage("localStorage", "locale") ||
        readStorage("sessionStorage", "locale") || navigator.language;
    const localeUrl = await fetchJson(`/api/pwdman/locale/url/${encodeURIComponent(language)}`);
    if (typeof localeUrl !== "string") throw new Error("Invalid locale response: expected a URL.");
    const url = new URL(localeUrl, window.location.origin);
    const entries = await fetchJson(url.href);
    if (typeof entries !== "object" || entries === null || Array.isArray(entries)) {
        throw new Error("Invalid locale response: expected an object.");
    }
    const values = Object.entries(entries).map(([key, value]): [string, string] => {
        if (typeof value !== "string") throw new Error("Invalid locale response: expected translation strings.");
        return [key, value];
    });
    const languageFromUrl = url.pathname.match(/\/([^/]+)\.json$/)?.[1];
    if (languageFromUrl !== "de" && languageFromUrl !== "en") {
        throw new Error(`Unsupported locale file: ${url.pathname}`);
    }
    translations = new Map(values);
    translations.set("ARCADE_REMAINING", languageFromUrl === "de" ? "Verbleibend: {0}" : "Remaining: {0}");
    translations.set("ARCADE_CONGRATS", languageFromUrl === "de" ? "Glückwunsch!" : "Congrats!");
    locale = language;
    resolvedLanguage = languageFromUrl;
    writeStorage("sessionStorage", "locale", language);
    writeStorage("localStorage", "locale", language);
    document.documentElement.lang = resolvedLanguage;
}

export function getLanguage(): "de" | "en" {
    if (!resolvedLanguage) throw new Error("Locale has not been initialized.");
    return resolvedLanguage;
}

export function translate(key: string, ...args: (string | number)[]): string {
    const template = translations.get(key);
    if (template === undefined) throw new Error(`Missing translation: ${key}`);
    return template.replace(/\{(\d+)\}/g, (placeholder, index: string) => {
        const value = args[Number(index)];
        return value === undefined ? placeholder : String(value);
    });
}

export function formatDate(date: string): string {
    return new Date(date).toLocaleString(locale);
}
