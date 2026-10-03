const assert = require("assert");
const lists = require("./favorite-lists.js");
const history = require("./cart-history.js");

function memory(initial) {
  const data = Object.assign({}, initial || {});
  return {
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); },
    data: data,
  };
}

{
  const storage = memory({ "pointwise.favorites.v1": JSON.stringify(["400", "nope", "400"]) });
  const store = lists.load(storage);
  assert.strictEqual(store.lists.length, 1);
  assert.strictEqual(store.lists[0].title, "Favorites");
  assert.deepStrictEqual(store.lists[0].items, ["400", "nope"]);
  assert.strictEqual(storage.getItem(lists.FAV_KEY), JSON.stringify(["400", "nope"]));
  assert.ok(storage.getItem(lists.LISTS_KEY));
}

{
  const storage = memory();
  storage.setItem(lists.LISTS_KEY, JSON.stringify({
    activeId: "b",
    lists: [
      { id: "a", title: "Me", items: ["1", "gone", "2"] },
      { id: "b", title: "Parent", items: ["gone", "3"] },
    ],
  }));
  const store = lists.load(storage);
  const dropped = lists.reconcile(store, ["1", "2", "3"]);
  assert.strictEqual(dropped, true);
  assert.deepStrictEqual(store.lists[0].items, ["1", "2"]);
  assert.deepStrictEqual(store.lists[1].items, ["3"]);
  lists.save(storage, store);
  const again = lists.reconcile(store, ["1", "2", "3"]);
  assert.strictEqual(again, false);
}

{
  const storage = memory();
  const store = lists.load(storage);
  lists.addList(store, "Spouse", "spouse");
  lists.toggle(store, "10");
  assert.deepStrictEqual(lists.activeList(store).items, ["10"]);
  lists.setActive(store, "list-favorites");
  lists.toggle(store, "11");
  assert.deepStrictEqual(store.lists.find((list) => list.id === "spouse").items, ["10"]);
  assert.deepStrictEqual(lists.activeList(store).items, ["11"]);
  lists.save(storage, store);
  assert.strictEqual(storage.getItem(lists.FAV_KEY), JSON.stringify(["11"]));
  lists.setActive(store, "spouse");
  lists.save(storage, store);
  assert.strictEqual(storage.getItem(lists.FAV_KEY), JSON.stringify(["10"]));
  assert.strictEqual(lists.renameActive(store, "  Partner  "), true);
  assert.strictEqual(lists.activeList(store).title, "Partner");
  assert.strictEqual(lists.renameActive(store, "   "), false);
  assert.strictEqual(lists.deleteActive(store), true);
  assert.strictEqual(store.lists.length, 1);
  assert.strictEqual(lists.deleteActive(store), false);
  assert.strictEqual(store.lists[0].items.length, 1);
  assert.strictEqual(lists.addList(store, "   "), null);
}

{
  const storage = memory();
  const point = { t: 1, countsPoints: 20, coveredPoints: 0, countsDollars: 10 };
  assert.strictEqual(history.append(storage, point).length, 1);
  assert.strictEqual(history.append(storage, { t: 2, countsPoints: 20, coveredPoints: 0, countsDollars: 10 }).length, 1);
  const changed = history.append(storage, { t: 3, countsPoints: 20, coveredPoints: 4, countsDollars: 10 });
  assert.strictEqual(changed.length, 2);
  for (let i = 0; i < 70; i++) {
    history.append(storage, { t: 100 + i, countsPoints: i, coveredPoints: 0, countsDollars: i });
  }
  const capped = history.read(storage);
  assert.strictEqual(capped.length, 60);
  assert.strictEqual(capped[capped.length - 1].countsPoints, 69);
}

{
  const withLanes = history.snapshot(
    [{ item: "a", qty: 2, points: 10, memberPrice: 5 }, { item: "b", qty: 1, points: 4, memberPrice: 3 }],
    { a: "counts", b: "covered" },
    5
  );
  assert.strictEqual(withLanes.countsPoints, 20);
  assert.strictEqual(withLanes.coveredPoints, 4);
  assert.strictEqual(withLanes.countsDollars, 10);
  const unseen = history.snapshot(
    [{ item: "a", qty: 1, points: 12, memberPrice: 2 }],
    null,
    6
  );
  assert.strictEqual(unseen.countsPoints, 12);
  assert.strictEqual(unseen.coveredPoints, 0);
}


{
  const catSnap = history.snapshot(
    [{ item: "a", qty: 2, points: 10, memberPrice: 5, category: "Soap" }],
    null,
    7
  );
  assert.deepStrictEqual(catSnap.categories, { Soap: 2 });
  const storage = { data: {}, getItem: function (k) { return this.data[k] || null; }, setItem: function (k, v) { this.data[k] = v; } };
  history.append(storage, catSnap);
  const readBack = history.read(storage);
  assert.deepStrictEqual(readBack[0].categories, { Soap: 2 });
  assert.strictEqual(history.snapshot([{ item: "a", qty: 1, points: 1, memberPrice: 1 }], null, 8).categories, undefined);
}

console.log("favorite list and history tests passed");
