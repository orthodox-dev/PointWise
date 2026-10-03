const assert = require("assert");
const catalog = require("./categories.js");
const data = require("./data/products.json");
assert.deepStrictEqual(catalog.PRIMARIES, [
  "Supplements",
  "Cleaning and Laundry",
  "Personal Care",
  "Beauty",
  "Healthy Food and Drinks",
  "Medicines and Treatments",
  "Home Fragrance",
  "Essential Oils"
]);
const counts = {};
catalog.PRIMARIES.forEach(function (name) { counts[name] = 0; });
const lines = {};
data.products.forEach(function (product) {
  const place = catalog.place(product.category);
  assert.ok(place, "unmapped " + product.category);
  assert.strictEqual(place.category, product.category);
  assert.ok(catalog.PRIMARIES.indexOf(place.primary) >= 0);
  assert.ok(place.topic);
  counts[place.primary] += 1;
  lines[product.category] = place;
});
assert.strictEqual(data.products.length, 905);
let sum = 0;
catalog.PRIMARIES.forEach(function (name) {
  assert.ok(counts[name] > 0);
  sum += counts[name];
  assert.ok(catalog.topics(name).length > 0);
});
assert.strictEqual(sum, 905);
assert.ok(catalog.linesFor("Beauty", "Brushes").indexOf("Sei Bella\u00ae Accessories") >= 0);
console.log("category map tests passed");
catalog.PRIMARIES.forEach(function (name) { console.log(counts[name], name); });
