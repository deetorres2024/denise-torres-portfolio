import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders Denise Torres portfolio content and metadata", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Denise Torres \| Operations Leader · AI Automation · Systems Architect<\/title>/i);
  assert.match(html, /I'm an operator who builds with AI\./);
  assert.match(html, /Core Competencies/);
  assert.match(html, /Multi-venue operations across 500\+ events per year/);
  assert.match(html, /Book a Call\./);
  assert.match(html, /Denise-Torres-Resume-2026\.pdf/);
  assert.doesNotMatch(html, /786-338-8180|AI Orchestrator|Get In Touch|codex-preview/);
});

test("ships the resume and social card without starter assets", async () => {
  const [page, layout] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    access(new URL("../public/Denise-Torres-Resume-2026.pdf", import.meta.url)),
    access(new URL("../public/og.png", import.meta.url)),
  ]);

  assert.match(page, /min-height: 100svh/);
  assert.match(page, /minmax\(min\(340px, 100%\), 1fr\)/);
  assert.match(page, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(page, /mobile-nav-row/);
  assert.match(page, /\.hero \{ min-height: auto; padding-top: clamp\(140px, 15vh, 180px\)/);
  assert.doesNotMatch(page, /contact-card|minHeight: "620px"/);
  assert.match(layout, /index:\s*true/);
  assert.match(layout, /images:\s*\[\{ url: "\/og\.png"/);
  await assert.rejects(access(new URL("../app/_sites-preview/SkeletonPreview.tsx", import.meta.url)));
});

test("portfolio links and public project claims stay in sync", async () => {
  const response = await render();
  const html = await response.text();
  for (const profile of ["deetorres2024", "e9ventures"]) {
    assert.ok(html.includes('href="https://github.com/' + profile + '"'));
  }
  assert.match(html, /id="research"/);
  assert.match(html, /Preregistered study/);
  const studyLinks = [...html.matchAll(/href="https:\/\/osf\.io\/8qpek\/overview\?view_only=[a-f0-9]{32}"/g)];
  assert.equal(studyLinks.length, 1);
  assert.match(html, /View preregistration on OSF/);
  assert.match(html, /For a peptide company/);
  assert.match(html, /shortlisted eight/);
  assert.doesNotMatch(html, /agent-security|App Releases Shipped/);
  for (const metric of [
    "270+ screen", "29 TestFlight builds", "200+ source files",
    "one orchestrator and 33 child chats", "11 work areas",
    "200+ tasks", "67,361 provider records", "6,363", "706-practice pilot",
  ]) {
    assert.ok(html.includes(metric), metric);
  }
  for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) {
    assert.ok(html.includes('id="' + anchor + '"'), anchor);
  }
});
