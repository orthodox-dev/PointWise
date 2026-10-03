const assert = require("assert");
const fs = require("fs");
const { splitCart, splitToMark } = require("./cart-split.js");
const { applyMemberPriceText } = require("./server.js");
const prices = require("./price-overrides.js");

function lane(result, item) {
  const row = result.items[item];
  assert.ok(row, item);
  return row.countsQty > 0 ? "counts" : "covered";
}

function assertWhole(result, lines) {
  for (const line of lines) {
    const row = result.items[line.item];
    assert.strictEqual(row.countsQty + row.coveredQty, line.qty, line.item);
    assert.ok(row.countsQty === 0 || row.countsQty === line.qty, line.item);
    assert.ok(row.coveredQty === 0 || row.coveredQty === line.qty, line.item);
  }
}

{
  const lines = [
    { item: "tight", qty: 1, points: 44, memberPrice: 30 },
    { item: "deal", qty: 1, points: 16, memberPrice: 1 },
  ];
  const result = splitCart(lines);
  assert.strictEqual(result.target, 44);
  assert.strictEqual(lane(result, "tight"), "counts");
  assert.strictEqual(lane(result, "deal"), "covered");
  assert.strictEqual(result.countsPoints, 44);
  assert.strictEqual(result.coveredPoints, 16);
  assert.strictEqual(result.countsPoints + result.coveredPoints, 60);
  assertWhole(result, lines);
}

{
  const lines = [
    { item: "bulk", qty: 1, points: 50, memberPrice: 5 },
    { item: "exact", qty: 1, points: 44, memberPrice: 40 },
  ];
  const result = splitCart(lines);
  assert.strictEqual(lane(result, "exact"), "counts");
  assert.strictEqual(lane(result, "bulk"), "covered");
  assert.strictEqual(result.countsPoints, 44);
  assert.strictEqual(result.coveredPoints, 50);
}

{
  const lines = [
    { item: "solo", qty: 1, points: 44, memberPrice: 40 },
    { item: "left", qty: 1, points: 20, memberPrice: 5 },
    { item: "right", qty: 1, points: 24, memberPrice: 5 },
  ];
  const result = splitCart(lines);
  assert.strictEqual(result.countsPoints, 44);
  assert.strictEqual(lane(result, "solo"), "covered");
  assert.strictEqual(lane(result, "left"), "counts");
  assert.strictEqual(lane(result, "right"), "counts");
  assert.strictEqual(result.countsDollars, 10);
  assert.strictEqual(result.coveredDollars, 40);
}

{
  const lines = [
    { item: "one", qty: 1, points: 44, memberPrice: 20 },
    { item: "halfA", qty: 1, points: 22, memberPrice: 10 },
    { item: "halfB", qty: 1, points: 22, memberPrice: 10 },
  ];
  const result = splitCart(lines);
  assert.strictEqual(lane(result, "one"), "counts");
  assert.strictEqual(lane(result, "halfA"), "covered");
  assert.strictEqual(lane(result, "halfB"), "covered");
  assert.strictEqual(result.countsPoints, 44);
}

{
  const lines = [
    { item: "pair", qty: 2, points: 22, memberPrice: 5 },
    { item: "single", qty: 1, points: 44, memberPrice: 20 },
  ];
  const result = splitCart(lines);
  assert.strictEqual(lane(result, "pair"), "counts");
  assert.strictEqual(result.items.pair.countsQty, 2);
  assert.strictEqual(result.items.pair.coveredQty, 0);
  assert.strictEqual(lane(result, "single"), "covered");
  assert.strictEqual(result.countsPoints, 44);
  assert.strictEqual(result.countsDollars, 10);
  assertWhole(result, lines);
}

{
  const lines = [
    { item: "pack", qty: 2, points: 30, memberPrice: 5 },
    { item: "exact", qty: 1, points: 44, memberPrice: 100 },
  ];
  const result = splitCart(lines);
  assert.strictEqual(result.items.pack.countsQty, 0);
  assert.strictEqual(result.items.pack.coveredQty, 2);
  assert.strictEqual(lane(result, "exact"), "counts");
  assertWhole(result, lines);
}

{
  const lines = [
    { item: "earned", qty: 1, points: 44, memberPrice: 10 },
    { item: "zero", qty: 1, points: 0, memberPrice: 1 },
  ];
  const result = splitCart(lines);
  assert.strictEqual(result.target, 44);
  assert.strictEqual(lane(result, "earned"), "counts");
  assert.strictEqual(lane(result, "zero"), "covered");
  assert.strictEqual(result.countsPoints, 44);
  assert.strictEqual(result.coveredPoints, 0);
  assert.strictEqual(result.coveredDollars, 1);
}

{
  const lines = [
    { item: "short", qty: 1, points: 20, memberPrice: 5 },
    { item: "zero", qty: 1, points: 0, memberPrice: 9 },
  ];
  const result = splitCart(lines);
  assert.strictEqual(result.target, null);
  assert.strictEqual(lane(result, "short"), "counts");
  assert.strictEqual(lane(result, "zero"), "counts");
  assert.strictEqual(result.coveredPoints, 0);
  assert.strictEqual(result.coveredDollars, 0);
  assert.strictEqual(result.countsPoints, 20);
  assertWhole(result, lines);
}

{
  const under = splitCart([
    { item: "a", qty: 1, points: 10, memberPrice: 1 },
    { item: "b", qty: 1, points: 24, memberPrice: 1 },
  ]);
  assert.strictEqual(under.target, null);
  assert.strictEqual(under.coveredPoints, 0);
  assert.strictEqual(lane(under, "a"), "counts");
  assert.strictEqual(lane(under, "b"), "counts");

  const at35 = splitCart([{ item: "m", qty: 1, points: 35, memberPrice: 8 }]);
  assert.strictEqual(at35.target, 35);
  const at38 = splitCart([{ item: "m", qty: 1, points: 38, memberPrice: 8 }]);
  assert.strictEqual(at38.target, 35);
  const at39 = splitCart([{ item: "m", qty: 1, points: 39, memberPrice: 8 }]);
  assert.strictEqual(at39.target, 39);
  const at43 = splitCart([{ item: "m", qty: 1, points: 43, memberPrice: 8 }]);
  assert.strictEqual(at43.target, 39);
  const at44 = splitCart([{ item: "m", qty: 1, points: 44, memberPrice: 8 }]);
  assert.strictEqual(at44.target, 44);
}

{
  const lines = [
    { item: "b", qty: 1, points: 44, memberPrice: 5 },
    { item: "a", qty: 1, points: 44, memberPrice: 5 },
  ];
  const forward = splitCart(lines);
  const backward = splitCart(lines.slice().reverse());
  assert.strictEqual(lane(forward, "a"), "counts");
  assert.strictEqual(lane(forward, "b"), "covered");
  assert.strictEqual(lane(backward, "a"), "counts");
  assert.strictEqual(lane(backward, "b"), "covered");
}

{
  const lines = [
    { item: "free", qty: 1, points: 44, memberPrice: 0 },
    { item: "paid", qty: 1, points: 44, memberPrice: 5 },
  ];
  const result = splitCart(lines);
  assert.strictEqual(lane(result, "free"), "counts");
  assert.strictEqual(lane(result, "paid"), "covered");
  assert.strictEqual(result.countsDollars, 0);
}

{
  const lines = [];
  for (let i = 0; i < 15; i++) {
    lines.push({ item: "c" + i, qty: 1, points: 3, memberPrice: 1 });
  }
  lines.push({ item: "x1", qty: 1, points: 3, memberPrice: 100 });
  lines.push({ item: "x2", qty: 1, points: 3, memberPrice: 100 });
  const result = splitCart(lines);
  assert.strictEqual(result.target, 44);
  assert.strictEqual(result.countsPoints, 45);
  assert.strictEqual(result.coveredPoints, 6);
  assert.strictEqual(result.countsDollars, 15);
  assert.strictEqual(lane(result, "x1"), "covered");
  assert.strictEqual(lane(result, "x2"), "covered");
  for (let i = 0; i < 15; i++) assert.strictEqual(lane(result, "c" + i), "counts");
  assertWhole(result, lines);
}

{
  const storage = {
    data: {},
    getItem(key) { return Object.prototype.hasOwnProperty.call(this.data, key) ? this.data[key] : null; },
    setItem(key, value) { this.data[key] = String(value); },
  };
  storage.setItem(prices.KEY, JSON.stringify({ "400": 12, "401": 14.99, "missing": 3, "bad": "nope" }));
  const loaded = prices.load(storage);
  assert.strictEqual(loaded["400"], 12);
  assert.strictEqual(loaded["401"], 14.99);
  assert.strictEqual(loaded.missing, 3);
  assert.strictEqual(loaded.bad, undefined);
  const products = [
    { item: "400", memberPrice: 14.99 },
    { item: "401", memberPrice: 14.99 },
  ];
  const applied = prices.apply(products, loaded);
  assert.strictEqual(products[0].memberPrice, 12);
  assert.strictEqual(products[1].memberPrice, 14.99);
  assert.strictEqual(applied.overrides["400"], 12);
  assert.strictEqual(applied.overrides["401"], undefined);
  assert.strictEqual(applied.overrides.missing, 3);
  assert.strictEqual(applied.dropped, true);
  assert.strictEqual(applied.filePrices["400"], 14.99);
}

{
  const original = fs.readFileSync("data/products.json", "utf8");
  const same = applyMemberPriceText(original, "400", 14.99);
  assert.strictEqual(same.ok, true);
  assert.strictEqual(same.text, original);

  const changed = applyMemberPriceText(original, "401", 10.5);
  assert.strictEqual(changed.ok, true);
  assert.notStrictEqual(changed.text, original);
  const before = JSON.parse(original);
  const after = JSON.parse(changed.text);
  assert.strictEqual(after.products.length, before.products.length);
  for (let i = 0; i < before.products.length; i++) {
    const left = before.products[i];
    const right = after.products[i];
    for (const field of Object.keys(left)) {
      if (left.item === "401" && field === "memberPrice") continue;
      assert.strictEqual(JSON.stringify(left[field]), JSON.stringify(right[field]), left.item + " " + field);
    }
  }
  assert.strictEqual(after.products.find((row) => row.item === "401").memberPrice, 10.5);
  assert.strictEqual(after.products.find((row) => row.item === "400").memberPrice, 14.99);
  const leftAt = changed.text.indexOf('"item": "400"');
  const rightAt = changed.text.indexOf('"item": "402"');
  assert.ok(changed.text.slice(leftAt, rightAt).includes('"memberPrice": 14.99'));
  assert.ok(changed.text.slice(rightAt > 0 ? changed.text.indexOf('"item": "401"') : 0).includes('"memberPrice": 10.5'));

  assert.strictEqual(applyMemberPriceText(original, "nope", 1).ok, false);
  assert.strictEqual(applyMemberPriceText(original, "nope", 1).error, "missing item");
  assert.strictEqual(applyMemberPriceText(original, "400", "12").error, "non-numeric price");
  assert.strictEqual(applyMemberPriceText(original, "400", -1).error, "non-numeric price");
  assert.strictEqual(applyMemberPriceText(original, "400", Number.NaN).error, "non-numeric price");
  assert.strictEqual(applyMemberPriceText(original, "", 1).error, "missing item");
  assert.strictEqual(fs.readFileSync("data/products.json", "utf8"), original);
}


{
  const lines = [
    { item: "ship", qty: 1, points: 44, memberPrice: 40 },
    { item: "a", qty: 1, points: 18, memberPrice: 2 },
    { item: "b", qty: 1, points: 18, memberPrice: 2 },
  ];
  const full = splitCart(lines);
  assert.strictEqual(full.target, 44);
  assert.strictEqual(lane(full, "ship"), "counts");
  assert.strictEqual(full.countsDollars, 40);
  const cheap = splitToMark(lines, 35);
  assert.strictEqual(cheap.reached, true);
  assert.strictEqual(cheap.shortfall, 0);
  assert.deepStrictEqual(cheap.counts.slice().sort(), ["a", "b"]);
}

{
  const lines = [
    { item: "low", qty: 1, points: 30, memberPrice: 4 },
    { item: "zero", qty: 1, points: 0, memberPrice: 1 },
  ];
  const miss = splitToMark(lines, 39);
  assert.strictEqual(miss.reached, false);
  assert.strictEqual(miss.shortfall, 9);
  assert.deepStrictEqual(miss.counts, []);
}

{
  const lines = [
    { item: "exact", qty: 1, points: 35, memberPrice: 20 },
    { item: "spend", qty: 1, points: 40, memberPrice: 3 },
  ];
  assert.deepStrictEqual(splitToMark(lines, 35).counts, ["spend"]);
}

{
  const lines = [
    { item: "one", qty: 1, points: 36, memberPrice: 10 },
    { item: "l", qty: 1, points: 18, memberPrice: 5 },
    { item: "r", qty: 1, points: 18, memberPrice: 5 },
  ];
  assert.deepStrictEqual(splitToMark(lines, 35).counts, ["one"]);
}

console.log("cart-split tests passed");