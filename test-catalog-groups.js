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
    { item: "11", name: "Diamond Brite Gel + Rinse Aid Save an additional $1.50*" },
    { item: "12", name: "Alpha Cream" },
    { item: "13", name: "Beta Lotion" },
    { item: "14", name: "Day Bundle?Includes Alpha Cream and Beta Lotion" }
  ];
  const grouped = groups.group(rows);
  assert.strictEqual(grouped.dealsByParent["1"][0].item, "2");
  assert.strictEqual(grouped.dealsByParent["3"][0].item, "5");
  assert.ok(!grouped.dealsByParent["4"]);
  const topItems = grouped.top.map(function (row) { return row.item; });
  assert.ok(topItems.indexOf("5") === -1);
  assert.ok(topItems.indexOf("8") !== -1);
  assert.ok(topItems.indexOf("6") !== -1);
  assert.ok(topItems.indexOf("7") !== -1);
  assert.ok(topItems.indexOf("2") === -1);
  assert.ok(topItems.indexOf("10") === -1);
  assert.strictEqual(grouped.dealsByParent["9"][0].item, "10");
  assert.strictEqual(grouped.dealsByParent["12"][0].item, "14");
  assert.strictEqual(grouped.dealsByParent["13"][0].item, "14");
  assert.ok(topItems.indexOf("14") === -1);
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
  const rows = [
    { item: "1", name: "CellWise" },
    { item: "2", name: "CellWise Broad-Spectrum Antioxidant" },
    { item: "3", name: "Pack Bundle?Includes CellWise Broad-Spectrum Antioxidant" },
    { item: "4", name: "Clear" },
    { item: "5", name: "Clear Power Glass Cleaner" },
    { item: "6", name: "Home Bundle?Includes Clear Power Glass Cleaner" }
  ];
  const grouped = groups.group(rows);
  assert.strictEqual(grouped.dealsByParent["2"][0].item, "3");
  assert.ok(!grouped.dealsByParent["1"]);
  assert.strictEqual(grouped.dealsByParent["5"][0].item, "6");
  assert.ok(!grouped.dealsByParent["4"]);
}

{
  const rows = [
    { item: "1", name: "Multi Women" },
    { item: "2", name: "Multi Men" },
    { item: "3", name: "Pack Women?Includes Multi" },
    { item: "4", name: "Other Bundle?Includes Multi" }
  ];
  const grouped = groups.group(rows);
  assert.strictEqual(grouped.dealsByParent["1"][0].item, "3");
  assert.ok(!grouped.dealsByParent["2"]);
  const topItems = grouped.top.map(function (row) { return row.item; });
  assert.ok(topItems.indexOf("4") !== -1);
}

{
  const grouped = groups.group(data.products);
  const deals = data.products.filter(function (row) { return groups.isPackageDeal(row.name); });
  const nonDeals = data.products.filter(function (row) { return !groups.isPackageDeal(row.name); });
  assert.strictEqual(grouped.nested + grouped.leftAlone, deals.length);
  assert.strictEqual(grouped.top.length, data.products.length - grouped.nested);
  const placed = {};
  const topCount = {};
  grouped.top.forEach(function (row) {
    const id = String(row.item);
    assert.ok(!topCount[id]);
    topCount[id] = 1;
    placed[id] = true;
  });
  nonDeals.forEach(function (row) {
    assert.strictEqual(topCount[String(row.item)], 1);
  });
  Object.keys(grouped.dealsByParent).forEach(function (id) {
    const parent = data.products.filter(function (row) { return String(row.item) === id; });
    assert.strictEqual(parent.length, 1);
    assert.strictEqual(groups.isPackageDeal(parent[0].name), false);
    grouped.dealsByParent[id].forEach(function (deal) {
      assert.strictEqual(groups.isPackageDeal(deal.name), true);
      assert.notStrictEqual(String(deal.item), String(parent[0].item));
      placed[String(deal.item)] = true;
      assert.ok(!topCount[String(deal.item)]);
    });
  });
  data.products.forEach(function (row) {
    assert.ok(placed[String(row.item)], "dropped " + row.item);
  });
}

console.log("catalog group tests passed");
console.log("nested", groups.group(data.products).nested, "leftAlone", groups.group(data.products).leftAlone);
