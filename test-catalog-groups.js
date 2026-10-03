const assert = require("assert");
const groups = require("./catalog-groups.js");
const data = require("./data/products.json");

{
  const rows = [
    { item: "1", name: "Gold Bar" },
    { item: "2", name: "Gold Bar 2-Pack Save an additional $1.00*" },
    { item: "3", name: "Silver Bar" },
    { item: "4", name: "Other Silver Bar" },
    { item: "5", name: "Silver Bar 2-Pack" },
    { item: "6", name: "Light" },
    { item: "7", name: "Light" },
    { item: "8", name: "Light 2-Pack" },
    { item: "9", name: "Soap" },
    { item: "10", name: "Kit Bundle-Includes Soap" },
    { item: "11", name: "Diamond Brite Gel + Rinse Aid Save an additional $1.50*" }
  ];
  const grouped = groups.group(rows);
  assert.strictEqual(grouped.dealsByParent["1"][0].item, "2");
  assert.strictEqual(grouped.dealsByParent["3"][0].item, "5");
  const topItems = grouped.top.map(function (row) { return row.item; });
  assert.ok(topItems.indexOf("5") === -1);
  assert.ok(topItems.indexOf("8") !== -1);
  assert.ok(topItems.indexOf("2") === -1);
  assert.ok(topItems.indexOf("10") !== -1);
  assert.strictEqual(groups.isPackageDeal(rows[10].name), false);
  assert.strictEqual(groups.isPackageDeal("Soap 2-Pack"), true);
  assert.strictEqual(groups.isPackageDeal("Care Bundle"), true);
  assert.strictEqual(groups.isPackageDeal("Pack Includes Soap"), true);
}

{
  const mark = "\u00AE";
  const rows = [
    { item: "1", name: "Florify" + mark + " Daily" },
    { item: "2", name: "Florify" + mark + " Daily 2-Pack" },
    { item: "3", name: "Florify" + mark + " Daily Probiotic" }
  ];
  const grouped = groups.group(rows);
  assert.strictEqual(grouped.dealsByParent["1"][0].item, "2");
  assert.ok(!grouped.dealsByParent["3"]);
}

{
  const grouped = groups.group(data.products);
  const deals = data.products.filter(function (row) { return groups.isPackageDeal(row.name); });
  assert.strictEqual(grouped.nested + grouped.leftAlone, deals.length);
  assert.strictEqual(grouped.top.length, data.products.length - grouped.nested);
  const seen = {};
  grouped.top.forEach(function (row) {
    assert.ok(!seen[row.item]);
    seen[row.item] = true;
  });
  Object.keys(grouped.dealsByParent).forEach(function (id) {
    const parent = data.products.filter(function (row) { return String(row.item) === id; });
    assert.strictEqual(parent.length, 1);
    assert.strictEqual(groups.isPackageDeal(parent[0].name), false);
    grouped.dealsByParent[id].forEach(function (deal) {
      assert.strictEqual(groups.dealStem(deal.name), groups.normalizeName(parent[0].name));
      assert.notStrictEqual(deal.item, parent[0].item);
    });
  });
}

console.log("catalog group tests passed");
console.log("nested", groups.group(data.products).nested, "leftAlone", groups.group(data.products).leftAlone);
