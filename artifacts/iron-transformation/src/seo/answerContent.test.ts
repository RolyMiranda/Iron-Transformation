import assert from "node:assert/strict";
import { test } from "node:test";
import { HELP_ANSWERS, HELP_INTRO, faqStructuredData } from "./answerContent";
import { renderSeoHtml } from "./seoShell";

const template = '<html><head><title>Default</title></head><body><div id="root"></div></body></html>';

function schema(html: string, name: string) {
  const match = html.match(new RegExp(`<script[^>]*data-seo-${name}-schema="true"[^>]*>(.*?)</script>`, "s"));
  assert.ok(match, `Missing ${name} schema`);
  return JSON.parse(match[1]);
}

test("help HTML exposes the same ten answers as its structured data before JavaScript", () => {
  const html = renderSeoHtml(template, "/help", "/");
  const faq = schema(html, "faq");
  assert.equal(faq.mainEntity.length, 10);
  assert.ok(html.includes(HELP_INTRO.en));
  HELP_ANSWERS.en.forEach(({ question, answer }, index) => {
    assert.equal(faq.mainEntity[index].name, question);
    assert.equal(faq.mainEntity[index].acceptedAnswer.text, answer);
    const escaped = answer.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    assert.ok(html.includes(`<p>${escaped}</p>`), question);
  });
});

test("both languages have complete direct answers with matching JSON-LD", () => {
  for (const language of ["en", "es"] as const) {
    const data = faqStructuredData(HELP_ANSWERS[language], "https://irontransformation.com/help", language);
    assert.equal(data.inLanguage, language);
    assert.equal(data.mainEntity.length, 10);
    assert.ok(data.mainEntity.every((entry) => entry.name.length > 10 && entry.acceptedAnswer.text.length > 60));
  }
});

test("service entities and pages are distinct and point to the same business", () => {
  for (const path of ["/gates", "/iron-doors", "/railings", "/fencing", "/stairs"]) {
    const html = renderSeoHtml(template, path, "/");
    const page = schema(html, "route");
    const service = schema(html, "service");
    assert.equal(page["@type"], "WebPage");
    assert.equal(page.mainEntity["@id"], service["@id"]);
    assert.equal(service.provider["@id"], "https://irontransformation.com#local-business");
    assert.deepEqual(service.areaServed, { "@type": "State", name: "Florida" });
    assert.equal(service.mainEntityOfPage["@id"], page["@id"]);
    assert.ok(!html.includes('data-seo-faq-schema="true"'), "Admin-editable FAQs must not claim stale structured answers");
  }
});

test("rendering twice does not duplicate structured data", () => {
  const first = renderSeoHtml(template, "/gates", "/");
  const twice = renderSeoHtml(first, "/gates", "/");
  assert.equal((twice.match(/data-seo-service-schema="true"/g) ?? []).length, 1);
  assert.equal((twice.match(/data-seo-site-schema="true"/g) ?? []).length, 1);
});
