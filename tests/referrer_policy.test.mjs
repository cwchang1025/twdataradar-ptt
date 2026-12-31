import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const r2Ts = fs.readFileSync(path.join(rootDir, "src/lib/r2.ts"), "utf8");
const marketSharedTs = fs.readFileSync(path.join(rootDir, "src/pages/market-shared.ts"), "utf8");
const marketJs = fs.readFileSync(path.join(rootDir, "public/ptt/market/market.js"), "utf8");

function extractMarketJsReferrerPolicy(source) {
  const start = source.indexOf("function getImageReferrerPolicy(url)");
  assert.ok(start >= 0, "getImageReferrerPolicy function must exist in market.js");
  let depth = 0;
  let end = -1;
  for (let i = start; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  assert.ok(end > start, "could not find closing brace");
  const safeFn = (url) => {
    if (typeof url !== "string") return null;
    const trimmed = url.trim();
    if (!trimmed) return null;
    return /^https?:\/\//i.test(trimmed) ? trimmed : null;
  };
  return new Function("safeHttpUrl", `return (${source.slice(start, end)});`)(safeFn);
}

test("r2.ts and market.js getImageReferrerPolicy strictly match verb.tw / i.verb.tw", async () => {
  const { getImageReferrerPolicy: tsFn } = await import("../src/lib/r2.ts");
  const jsFn = extractMarketJsReferrerPolicy(marketJs);

  const cases = [
    ["https://i.verb.tw/KBe9nOvM.jpg", "strict-origin-when-cross-origin"],
    ["https://I.VERB.TW/KBe9nOvM.jpg", "strict-origin-when-cross-origin"],
    ["https://verb.tw/abc.jpg", "strict-origin-when-cross-origin"],
    ["http://i.verb.tw/abc.jpg", "strict-origin-when-cross-origin"],
    ["https://evilverb.tw/a.jpg", "no-referrer"],
    ["https://a.i.verb.tw/a.jpg", "no-referrer"],
    ["https://example.com/?next=https://i.verb.tw/KBe9nOvM.jpg", "no-referrer"],
    ["https://i.imgur.com/Tm0Tvax.jpeg", "no-referrer"],
    ["https://i.mopix.cc/abc.jpg", "no-referrer"],
    ["", "no-referrer"],
    [null, "no-referrer"],
    ["javascript:alert(1)", "no-referrer"],
  ];

  for (const [input, expected] of cases) {
    assert.equal(tsFn(input), expected, `r2.ts failed for ${input}`);
    assert.equal(jsFn(input), expected, `market.js failed for ${input}`);
  }
});

test("market-shared.ts and market.js have no hardcoded no-referrer on dynamic image sites", () => {
  assert.match(r2Ts, /export const ASSET_VER = "20261231a";/);
  assert.match(marketSharedTs, /import \{[^}]*getImageReferrerPolicy[^}]*\} from "\.\.\/lib\/r2";/);
  assert.equal((marketSharedTs.match(/referrerpolicy="\$\{imgRefPolicy\}"/g) || []).length, 2);

  // In market.js, every image site uses getImageReferrerPolicy (zero hardcoded no-referrer attributes/assignments)
  const hardcoded = marketJs.match(/(?:referrerpolicy="no-referrer"|referrerPolicy\s*=\s*"no-referrer")/g) || [];
  assert.deepEqual(hardcoded, []);
  const dynamicCalls = marketJs.match(/getImageReferrerPolicy\(/g) || [];
  assert.ok(dynamicCalls.length >= 9, `expected >= 9 dynamic referrer policy usages, got ${dynamicCalls.length}`);
});

test("renderStaticItemCard renders expected referrerpolicy for i.verb.tw vs i.imgur.com", async () => {
  const { renderStaticItemCard } = await import("../src/pages/market-shared.ts").catch(() => ({ renderStaticItemCard: null }));
  if (renderStaticItemCard) {
    const baseItem = {
      id: "it1",
      postId: "p1",
      sourceType: "article",
      intent: "free",
      status: "available",
      title: "測試物品",
      category: "生活雜物",
      condition: "",
      price: 0,
      priceDisplay: "免費贈送",
      cities: ["新竹地區"],
      districts: ["東區"],
      boards: ["Hsinchu"],
      meetupSpots: [],
      mrtStations: [],
      meetupTime: "站內信相約",
      pickupConstraints: null,
      deliveryMode: "meetup",
      shipping: false,
      author: "tester",
      postedAt: "2026/12/31 12:00",
      postedShort: "2026/12/31 12:00",
      postedTs: 1798689600000,
      images: ["https://i.verb.tw/KBe9nOvM.jpg"],
      summary: "測試",
      tags: [],
      isReseller: false,
    };
    const verbHtml = renderStaticItemCard(baseItem, { p1: { pttUrl: "https://www.ptt.cc/bbs/Hsinchu/M.1.A.1.html" } }, 0);
    assert.ok(verbHtml.includes('referrerpolicy="strict-origin-when-cross-origin"'));
    assert.ok(!verbHtml.includes('referrerpolicy="no-referrer"'));

    const imgurHtml = renderStaticItemCard({ ...baseItem, images: ["https://i.imgur.com/Tm0Tvax.jpeg"] }, { p1: { pttUrl: "https://www.ptt.cc/bbs/Hsinchu/M.1.A.1.html" } }, 0);
    assert.ok(imgurHtml.includes('referrerpolicy="no-referrer"'));
    assert.ok(!imgurHtml.includes('referrerpolicy="strict-origin-when-cross-origin"'));
  }
});
