import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createServer as createHttpServer } from "node:http";
import { createServer } from "vite";

let server;
let httpServer;
let SoftDropAction;

before(async () => {
    httpServer = createHttpServer();
    server = await createServer({ server: { middlewareMode: true, hmr: { server: httpServer } }, appType: "custom" });
    ({ SoftDropAction } = await server.ssrLoadModule("/GameActions.ts"));
});

after(async () => {
    await server?.close();
    httpServer?.close();
});

test("stopping fast drop with a one-shot rotation clears the pending touch or gamepad flag", () => {
    const context = { keyPressed: "ArrowUp", canvasArrowUp: true };
    const next = new SoftDropAction().execute(context);
    assert.equal(next.getState(), "MOVEDOWN");
    assert.equal(context.keyPressed, undefined);
    assert.equal(context.canvasArrowUp, false);
});
