(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PointwiseLists = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const LISTS_KEY = "pointwise.favoriteLists.v1";
  const FAV_KEY = "pointwise.favorites.v1";

  function createId() {
    return "list-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function readJson(storage, key) {
    try {
      return JSON.parse(storage.getItem(key) || "null");
    } catch (err) {
      return null;
    }
  }

  function normalizeItems(items) {
    const out = [];
    const seen = {};
    const rows = Array.isArray(items) ? items : [];
    for (let i = 0; i < rows.length; i++) {
      const id = rows[i];
      if (typeof id !== "string" || id === "" || seen[id]) continue;
      seen[id] = true;
      out.push(id);
    }
    return out;
  }

  function cleanTitle(title, fallback) {
    const name = String(title == null ? "" : title).trim().slice(0, 40);
    return name || fallback;
  }

  function sanitize(raw) {
    const lists = [];
    const seen = {};
    const source = raw && Array.isArray(raw.lists) ? raw.lists : [];
    for (let i = 0; i < source.length; i++) {
      const row = source[i];
      if (!row || typeof row.id !== "string" || row.id === "" || seen[row.id]) continue;
      seen[row.id] = true;
      lists.push({
        id: row.id,
        title: cleanTitle(row.title, "Favorites"),
        items: normalizeItems(row.items),
      });
    }
    if (!lists.length) return null;
    const activeId = lists.some(function (list) { return list.id === raw.activeId; }) ? raw.activeId : lists[0].id;
    return { activeId: activeId, lists: lists };
  }

  function activeList(store) {
    for (let i = 0; i < store.lists.length; i++) {
      if (store.lists[i].id === store.activeId) return store.lists[i];
    }
    return store.lists[0];
  }

  function save(storage, store) {
    storage.setItem(LISTS_KEY, JSON.stringify(store));
    mirror(storage, store);
  }

  function mirror(storage, store) {
    storage.setItem(FAV_KEY, JSON.stringify(activeList(store).items));
  }

  function load(storage) {
    const parsed = readJson(storage, LISTS_KEY);
    const clean = sanitize(parsed);
    if (clean) {
      if (JSON.stringify(clean) !== JSON.stringify(parsed)) save(storage, clean);
      else mirror(storage, clean);
      return clean;
    }
    const legacy = normalizeItems(readJson(storage, FAV_KEY));
    const store = {
      activeId: "list-favorites",
      lists: [{ id: "list-favorites", title: "Favorites", items: legacy }],
    };
    save(storage, store);
    return store;
  }

  function reconcile(store, known) {
    const set = known instanceof Set ? known : new Set(known || []);
    let dropped = false;
    for (let i = 0; i < store.lists.length; i++) {
      const list = store.lists[i];
      const next = list.items.filter(function (id) { return set.has(id); });
      if (next.length !== list.items.length) {
        list.items = next;
        dropped = true;
      }
    }
    return dropped;
  }

  function toggle(store, item) {
    if (typeof item !== "string" || item === "") return;
    const list = activeList(store);
    const index = list.items.indexOf(item);
    if (index >= 0) list.items.splice(index, 1);
    else list.items.push(item);
  }

  function setActive(store, id) {
    if (!store.lists.some(function (list) { return list.id === id; })) return false;
    store.activeId = id;
    return true;
  }

  function addList(store, title, id) {
    const name = String(title == null ? "" : title).trim().slice(0, 40);
    if (!name) return null;
    const list = { id: id || createId(), title: name, items: [] };
    store.lists.push(list);
    store.activeId = list.id;
    return list;
  }

  function renameActive(store, title) {
    const name = String(title == null ? "" : title).trim().slice(0, 40);
    if (!name) return false;
    activeList(store).title = name;
    return true;
  }

  function deleteActive(store) {
    if (store.lists.length < 2) return false;
    let index = 0;
    for (let i = 0; i < store.lists.length; i++) {
      if (store.lists[i].id === store.activeId) index = i;
    }
    store.lists.splice(index, 1);
    const next = store.lists[Math.max(0, index - 1)];
    store.activeId = next.id;
    return true;
  }

  return {
    LISTS_KEY: LISTS_KEY,
    FAV_KEY: FAV_KEY,
    load: load,
    save: save,
    mirror: mirror,
    activeList: activeList,
    reconcile: reconcile,
    toggle: toggle,
    setActive: setActive,
    addList: addList,
    renameActive: renameActive,
    deleteActive: deleteActive,
  };
});