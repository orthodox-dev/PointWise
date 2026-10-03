const assert = require("assert");
const ideas = require("./ideas-engine.js");

{
  const products = [
    { item: "a", name: "Zero", category: "Soap", points: 0, memberPrice: 1 },
    { item: "b", name: "Small", category: "Soap", points: 10, memberPrice: 2 },
    { item: "c", name: "Other", category: "Tea", points: 40, memberPrice: 1 }
  ];
  const result = ideas.plans(products, ["Soap"], 35);
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.reason, "short");
  assert.strictEqual(result.short, 25);
}

{
  const products = [
    { item: "a", name: "Pricey", category: "Soap", points: 35, memberPrice: 10 },
    { item: "b", name: "Half", category: "Soap", points: 20, memberPrice: 4 },
    { item: "c", name: "Half again", category: "Soap", points: 20, memberPrice: 4 },
    { item: "z", name: "Skip", category: "Soap", points: 0, memberPrice: 0.1 }
  ];
  const result = ideas.plans(products, ["Soap"], 35);
  assert.strictEqual(result.ok, true);
  assert.ok(result.carts.length >= 2);
  const ids = result.carts[0].lines.map(function (line) { return line.item; }).sort();
  assert.deepStrictEqual(ids, ["b", "c"]);
  assert.notStrictEqual(result.carts[0].sig, result.carts[1].sig);
  result.carts[0].lines.forEach(function (line) {
    assert.notStrictEqual(line.item, "z");
  });
}

{
  const products = [
    { item: "a", name: "Exact", category: "Soap", points: 44, memberPrice: 9 },
    { item: "b", name: "Over", category: "Soap", points: 50, memberPrice: 9 }
  ];
  const result = ideas.plans(products, ["Soap"], 44);
  assert.strictEqual(result.carts[0].lines.length, 1);
  assert.strictEqual(result.carts[0].lines[0].item, "a");
  assert.strictEqual(result.carts[0].points, 44);
}

{
  const products = [{ item: "only", name: "Only", category: "Soap", points: 44, memberPrice: 8 }];
  const result = ideas.plans(products, ["Soap"], 44);
  assert.strictEqual(result.carts.length, 1);
}

{
  const merged = ideas.mergeCart({ "1": 2, "9": 1 }, [
    { item: "1", qty: 1 },
    { item: "2", qty: 1 }
  ]);
  assert.strictEqual(merged["1"], 3);
  assert.strictEqual(merged["2"], 1);
  assert.strictEqual(merged["9"], 1);
}

console.log("ideas tests passed");