import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

let server;
let localization;
let help;
let requests;
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

function storage(initial = {}) {
    const values = new Map(Object.entries(initial));
    return {
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, String(value)),
    };
}

before(async () => {
    server = await createServer({ server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true }, appType: "custom" });
    localization = await server.ssrLoadModule("/Localization.ts");
    help = await server.ssrLoadModule("/Help.ts");
});

beforeEach(() => {
    requests = [];
    globalThis.window = {
        localStorage: storage(),
        sessionStorage: storage(),
        location: { origin: "https://example.test" },
    };
    globalThis.document = { documentElement: { lang: "" } };
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: { language: "en-US" } });
});

after(async () => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.fetch;
    if (originalNavigator) Object.defineProperty(globalThis, "navigator", originalNavigator);
    else delete globalThis.navigator;
    await server?.close();
});

function respond(language, entries) {
    globalThis.fetch = async url => {
        requests.push(url);
        return Response.json(requests.length === 1 ? `/locale/${language}.json?v=1` : entries);
    };
}

test("saved German locale takes precedence and localizes arcade messages and dates", async () => {
    window.localStorage.setItem("locale", "de-DE");
    window.sessionStorage.setItem("locale", "en-US");
    respond("de", { INFO_SCORE_1: "Punkte: {0}" });

    await localization.initializeLocale();

    assert.deepEqual(requests, ["/api/pwdman/locale/url/de-DE", "https://example.test/locale/de.json?v=1"]);
    assert.equal(localization.translate("INFO_SCORE_1", 42), "Punkte: 42");
    assert.equal(localization.translate("ARCADE_REMAINING", 3), "Verbleibend: 3");
    assert.equal(localization.translate("ARCADE_CONGRATS"), "Glückwunsch!");
    assert.equal(localization.formatDate("2026-01-02T12:00:00Z"), new Date("2026-01-02T12:00:00Z").toLocaleString("de-DE"));
    assert.equal(window.sessionStorage.getItem("locale"), "de-DE");
    assert.equal(document.documentElement.lang, "de");
});

test("browser English locale is used when no language is saved", async () => {
    respond("en", { INFO_SCORE_1: "Score: {0}" });

    await localization.initializeLocale();

    assert.equal(requests[0], "/api/pwdman/locale/url/en-US");
    assert.equal(localization.translate("INFO_SCORE_1", 42), "Score: 42");
    assert.equal(localization.translate("ARCADE_REMAINING", 3), "Remaining: 3");
    assert.equal(localization.translate("ARCADE_CONGRATS"), "Congrats!");
    assert.equal(window.localStorage.getItem("locale"), "en-US");
    assert.equal(document.documentElement.lang, "en");
});

test("portal display locale takes precedence and help uses the resolved language", async () => {
    window.sessionStorage.setItem("portal-display-locale", "de-DE");
    window.localStorage.setItem("locale", "en-US");
    window.sessionStorage.setItem("locale", "fr-FR");
    respond("en", {});

    await localization.initializeLocale();

    assert.equal(requests[0], "/api/pwdman/locale/url/de-DE");
    assert.equal(localization.getLanguage(), "en");
    assert.equal(document.documentElement.lang, "en");
    assert.equal(window.localStorage.getItem("locale"), "de-DE");
    assert.equal(window.sessionStorage.getItem("locale"), "de-DE");
    assert.match(help.getHelpText(localization.getLanguage()), /Goal and levels/);
    assert.match(help.getHelpText("de"), /Spielziel und Level/);
});

test("invalid locale responses and missing translations are reported", async () => {
    respond("en", { INFO_SCORE_1: 42 });
    await assert.rejects(localization.initializeLocale(), /expected translation strings/);

    requests.length = 0;
    respond("en", {});
    await localization.initializeLocale();
    assert.throws(() => localization.translate("INFO_SCORE_1"), /Missing translation/);
});
