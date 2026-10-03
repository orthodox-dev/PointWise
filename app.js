const MARKS = [
  { points: 35, label: "Minimum order" },
  { points: 39, label: "Half shipping" },
  { points: 44, label: "Free shipping" },
];

const CART_KEY = "pointwise.cart.v1";
const favStore = window.PointwiseLists.load(localStorage);

const state = {
  products: [],
  query: "",
  section: "",
  category: "",
  primary: "",
  topic: "",
  refineOpen: false,
  pointsOpen: false,
  menuOpen: false,
  sort: "value",
  dir: "asc",
  cart: loadCart(),
  favorites: new Set(window.PointwiseLists.activeList(favStore).items),
  favoritesOnly: false,
  addingList: false,
  deleteArmed: false,
  cartOpen: false,
  openDeals: {},
};

const els = {
  q: document.getElementById("q"),
  sort: document.getElementById("sort"),
  rail: document.getElementById("rail"),
  rows: document.getElementById("rows"),
  count: document.getElementById("count"),
  cart: document.getElementById("cart"),
};

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
    const cart = {};
    for (const [item, qty] of Object.entries(raw)) {
      const n = Number(qty);
      if (Number.isFinite(n) && n > 0) cart[item] = Math.floor(n);
    }
    return cart;
  } catch {
    return {};
  }
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
}

function syncFavorites() {
  state.favorites = new Set(window.PointwiseLists.activeList(favStore).items);
}

function saveFavorites() {
  window.PointwiseLists.save(localStorage, favStore);
  syncFavorites();
}

function reconcileFavorites() {
  const known = state.products.map((product) => product.item);
  const dropped = window.PointwiseLists.reconcile(favStore, known);
  if (dropped) saveFavorites();
  else {
    window.PointwiseLists.mirror(localStorage, favStore);
    syncFavorites();
  }
}

function listTitle() {
  return window.PointwiseLists.activeList(favStore).title;
}

function isFavorite(item) {
  return state.favorites.has(item);
}

function toggleFavorite(item) {
  window.PointwiseLists.toggle(favStore, item);
  saveFavorites();
  renderRail();
  renderTable();
}

function recordCatalogHistory() {
  if (!window.PointwiseHistory) return;
  const lanes = window.PointwiseHistory.loadLanes(localStorage);
  const lines = [];
  for (const product of state.products) {
    const qty = cartQty(product.item);
    if (!qty) continue;
    lines.push({
      item: product.item,
      qty: qty,
      points: pointsOf(product) || 0,
      memberPrice: Number(product.memberPrice) || 0,
    });
  }
  window.PointwiseHistory.append(localStorage, window.PointwiseHistory.snapshot(lines, lanes, Date.now()));
}

function money(n) {
  if (n == null || n === "") return "";
  return Number(n).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

function pointsOf(product) {
  const n = Number(product.points);
  return Number.isFinite(n) ? n : null;
}

function valueOf(product) {
  const pts = pointsOf(product);
  if (!pts) return null;
  return product.memberPrice / pts;
}

function leafOf(product) {
  const prefix = product.section + " · ";
  if (product.category.startsWith(prefix)) return product.category.slice(prefix.length);
  return "";
}

function sections() {
  const order = [];
  const map = new Map();
  for (const product of state.products) {
    if (!map.has(product.section)) {
      map.set(product.section, new Map());
      order.push(product.section);
    }
    const leaf = leafOf(product);
    const bucket = map.get(product.section);
    const key = leaf || "";
    bucket.set(key, (bucket.get(key) || 0) + 1);
  }
  return order.map((section) => ({
    section,
    total: [...map.get(section).values()].reduce((a, b) => a + b, 0),
    leaves: [...map.get(section).entries()].filter(([name]) => name),
  }));
}

function productMatches(product) {
  const q = state.query.trim().toLowerCase();
  if (state.favoritesOnly && !isFavorite(product.item)) return false;
  const place = window.PointwiseCatalog && window.PointwiseCatalog.place(product.category);
  if (state.category && product.category !== state.category) return false;
  if (!state.category && state.topic) {
    if (!place || place.primary !== state.primary || place.topic !== state.topic) return false;
  } else if (!state.category && state.primary) {
    if (!place || place.primary !== state.primary) return false;
  } else if (!state.category && state.section && product.section !== state.section) return false;
  if (!q) return true;
  return (
    product.name.toLowerCase().includes(q) ||
    product.item.toLowerCase().includes(q) ||
    product.category.toLowerCase().includes(q)
  );
}

function filtered() {
  return state.products.filter(productMatches);
}

function catalogView() {
  const groupsApi = window.PointwiseGroups;
  if (!groupsApi || typeof groupsApi.group !== "function") {
    return { tops: sorted(state.products.filter(productMatches)), dealsByParent: {} };
  }
  const grouped = groupsApi.group(state.products);
  const tops = grouped.top.filter(function (product) {
    if (productMatches(product)) return true;
    const deals = grouped.dealsByParent[String(product.item)] || [];
    return deals.some(productMatches);
  });
  return { tops: sorted(tops), dealsByParent: grouped.dealsByParent };
}

function sorted(list) {
  const dir = state.dir === "desc" ? -1 : 1;
  const copy = list.slice();
  copy.sort((a, b) => {
    if (state.sort === "value") {
      const av = valueOf(a);
      const bv = valueOf(b);
      if (av == null && bv == null) return a.name.localeCompare(b.name);
      if (av == null) return 1;
      if (bv == null) return -1;
      if (av !== bv) return (av - bv) * dir;
      return a.name.localeCompare(b.name);
    }
    let cmp = 0;
    if (state.sort === "name") cmp = a.name.localeCompare(b.name);
    else if (state.sort === "non") cmp = a.nonMemberPrice - b.nonMemberPrice;
    else if (state.sort === "member") cmp = a.memberPrice - b.memberPrice;
    else if (state.sort === "points") cmp = pointsOf(a) - pointsOf(b);
    if (cmp === 0) cmp = a.name.localeCompare(b.name);
    return cmp * dir;
  });
  return copy;
}

function cartQty(item) {
  return state.cart[item] || 0;
}

function cartPoints() {
  let total = 0;
  for (const product of state.products) {
    const qty = cartQty(product.item);
    if (!qty) continue;
    const pts = pointsOf(product);
    if (pts) total += pts * qty;
  }
  return total;
}

function nextWords(total) {
  const next = MARKS.find((mark) => total < mark.points);
  if (!next) return "Free shipping is met.";
  const remain = next.points - total;
  const noun = remain === 1 ? "point" : "points";
  return remain + " " + noun + " to " + next.label + ".";
}

function renderListControls() {
  const box = document.createElement("div");
  box.className = "list-box";
  const switcher = document.createElement("div");
  switcher.className = "list-switch";
  for (const list of favStore.lists) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.listId = list.id;
    btn.className = list.id === favStore.activeId ? "on" : "";
    btn.setAttribute("aria-pressed", list.id === favStore.activeId ? "true" : "false");
    btn.textContent = list.title;
    switcher.append(btn);
  }
  box.append(switcher);

  const titleLabel = document.createElement("label");
  titleLabel.className = "list-rename";
  titleLabel.textContent = "Title";
  const titleInput = document.createElement("input");
  titleInput.className = "list-title";
  titleInput.value = listTitle();
  titleInput.setAttribute("aria-label", "List title");
  titleInput.addEventListener("change", () => {
    if (!window.PointwiseLists.renameActive(favStore, titleInput.value)) {
      renderRail();
      return;
    }
    saveFavorites();
    renderRail();
    renderTable();
  });
  titleInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      titleInput.blur();
    }
  });
  titleLabel.append(titleInput);
  box.append(titleLabel);

  const addToggle = document.createElement("button");
  addToggle.type = "button";
  addToggle.dataset.listAction = "add-toggle";
  addToggle.textContent = state.addingList ? "Close" : "New list";
  box.append(addToggle);
  if (state.addingList) {
    const row = document.createElement("div");
    row.className = "list-add";
    const input = document.createElement("input");
    input.className = "list-name";
    input.placeholder = "Title";
    input.setAttribute("aria-label", "New list title");
    const add = document.createElement("button");
    add.type = "button";
    add.dataset.listAction = "add";
    add.textContent = "Add";
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        createList(input.value);
      } else if (event.key === "Escape") {
        state.addingList = false;
        renderRail();
      }
    });
    row.append(input, add);
    box.append(row);
    setTimeout(() => input.focus(), 0);
  }
  if (favStore.lists.length > 1) {
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "list-delete";
    remove.dataset.listAction = "delete";
    remove.textContent = state.deleteArmed ? "Delete " + listTitle() + " now" : "Delete list";
    box.append(remove);
    if (state.deleteArmed) {
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.dataset.listAction = "cancel-delete";
      cancel.textContent = "Cancel";
      box.append(cancel);
    }
  }
  return box;
}

function switchList(id) {
  if (!window.PointwiseLists.setActive(favStore, id)) return;
  state.deleteArmed = false;
  state.section = "";
  state.category = "";
  state.primary = "";
  state.topic = "";
  state.refineOpen = false;
  state.favoritesOnly = true;
  saveFavorites();
  renderRail();
  renderTable();
}

function createList(title) {
  const list = window.PointwiseLists.addList(favStore, title);
  if (!list) return;
  state.addingList = false;
  state.deleteArmed = false;
  state.section = "";
  state.category = "";
  state.primary = "";
  state.topic = "";
  state.refineOpen = false;
  state.favoritesOnly = true;
  saveFavorites();
  renderRail();
  renderTable();
}

function armOrDeleteList() {
  if (favStore.lists.length < 2) return;
  if (!state.deleteArmed) {
    state.deleteArmed = true;
    renderRail();
    return;
  }
  window.PointwiseLists.deleteActive(favStore);
  state.deleteArmed = false;
  state.favoritesOnly = true;
  saveFavorites();
  renderRail();
  renderTable();
}


function renderCategoryPick() {
  const pick = document.createElement("div");
  pick.className = "cat-pick";
  const favBtn = document.createElement("button");
  favBtn.type = "button";
  favBtn.className = "fav-chip" + (state.favoritesOnly ? " on" : "");
  favBtn.dataset.favorites = "1";
  favBtn.setAttribute("aria-pressed", state.favoritesOnly ? "true" : "false");
  favBtn.append(textSpan(listTitle()), countSpan(state.favorites.size));
  pick.append(favBtn);

  const catalog = window.PointwiseCatalog;
  const primaries = catalog ? catalog.PRIMARIES : [];
  const row = document.createElement("div");
  row.className = "primary-row";
  const all = document.createElement("button");
  all.type = "button";
  all.className = "primary-btn" + (!state.primary ? " active" : "");
  all.dataset.nav = "all";
  all.textContent = "All products";
  all.setAttribute("aria-pressed", !state.primary ? "true" : "false");
  row.append(all);
  primaries.forEach(function (name) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "primary-btn" + (state.primary === name ? " active" : "");
    btn.dataset.primary = name;
    btn.textContent = name;
    btn.setAttribute("aria-pressed", state.primary === name ? "true" : "false");
    row.append(btn);
  });
  pick.append(row);

  const refine = document.createElement("button");
  refine.type = "button";
  refine.className = "refine-toggle";
  refine.dataset.refine = "toggle";
  refine.textContent = "Refine";
  refine.disabled = !state.primary;
  refine.setAttribute("aria-expanded", state.refineOpen ? "true" : "false");
  pick.append(refine);

  const panel = document.createElement("div");
  panel.className = "refine-panel";
  if (!state.refineOpen || !state.primary || !catalog) panel.hidden = true;
  else if (!state.topic) {
    catalog.topics(state.primary).forEach(function (topic) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.topic = topic;
      btn.textContent = topic;
      panel.append(btn);
    });
  } else {
    const back = document.createElement("button");
    back.type = "button";
    back.dataset.refine = "topics";
    back.textContent = "Topics";
    panel.append(back);
    catalog.linesFor(state.primary, state.topic).forEach(function (line) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.line = line;
      btn.className = state.category === line ? "active" : "";
      btn.textContent = line;
      panel.append(btn);
    });
  }
  pick.append(panel);
  return pick;
}

function isPhone() {
  return window.matchMedia("(max-width: 800px)").matches;
}

function sheetTitle(text) {
  const heading = document.createElement("h2");
  heading.className = "sheet-title";
  heading.textContent = text;
  return heading;
}

function renderRecentCarts() {
  const box = document.createElement("div");
  let history = [];
  if (window.PointwiseHistory) history = window.PointwiseHistory.read(localStorage).slice(-5).reverse();
  if (!history.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No recent carts.";
    box.append(empty);
    return box;
  }
  const list = document.createElement("ul");
  list.className = "recent-carts";
  history.forEach(function (point) {
    const li = document.createElement("li");
    li.textContent = new Date(point.t).toLocaleString() + " ? " + point.countsPoints + " points";
    list.append(li);
  });
  box.append(list);
  return box;
}

function renderFiner() {
  const box = document.createElement("div");
  box.className = "finer";
  const catalog = window.PointwiseCatalog;
  if (!catalog || !state.primary) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Pick a category first.";
    box.append(empty);
    return box;
  }
  if (!state.topic) {
    catalog.topics(state.primary).forEach(function (topic) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.topic = topic;
      btn.textContent = topic;
      box.append(btn);
    });
    return box;
  }
  const back = document.createElement("button");
  back.type = "button";
  back.dataset.refine = "topics";
  back.textContent = "Topics";
  box.append(back);
  catalog.linesFor(state.primary, state.topic).forEach(function (line) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.line = line;
    if (state.category === line) btn.className = "active";
    btn.textContent = line;
    box.append(btn);
  });
  return box;
}

function markPhrase(mark) {
  if (!mark) return "44 free shipping met";
  if (mark.points === 35) return "next 35 min";
  if (mark.points === 39) return "next 39 half shipping";
  return "next 44 free shipping";
}

function renderPointsKey(total) {
  const host = document.getElementById("points-key");
  if (!host) return;
  host.replaceChildren();
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "points-key-toggle";
  const next = MARKS.find(function (mark) { return total < mark.points; });
  toggle.textContent = total + " points ? " + markPhrase(next);
  toggle.setAttribute("aria-expanded", state.pointsOpen ? "true" : "false");
  host.append(toggle);
  if (!state.pointsOpen) return;
  const panel = document.createElement("div");
  panel.className = "points-key-panel";
  const marks = document.createElement("ul");
  MARKS.forEach(function (mark) {
    const li = document.createElement("li");
    const phrase = mark.points === 35 ? "35 min" : mark.points === 39 ? "39 half shipping" : "44 free shipping";
    li.textContent = phrase + (total >= mark.points ? " ? met" : "");
    if (next && next.points === mark.points) li.className = "is-next";
    marks.append(li);
  });
  panel.append(marks);
  const picked = state.products.filter(function (product) { return cartQty(product.item) > 0; });
  if (!picked.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Nothing picked yet.";
    panel.append(empty);
  } else {
    const list = document.createElement("ul");
    picked.forEach(function (product) {
      const li = document.createElement("li");
      li.textContent = product.name + " ? " + cartQty(product.item);
      list.append(li);
    });
    panel.append(list);
  }
  host.append(panel);
}

function renderRail() {
  const frag = document.createDocumentFragment();
  frag.append(renderCategoryPick());
  if (!isPhone()) {
    frag.append(renderListControls());
  } else {
    const menu = document.createElement("button");
    menu.type = "button";
    menu.className = "menu-toggle";
    menu.dataset.menu = "toggle";
    menu.setAttribute("aria-expanded", state.menuOpen ? "true" : "false");
    menu.textContent = state.menuOpen ? "Close menu" : "Menu";
    frag.append(menu);
    const sheet = document.createElement("div");
    sheet.className = "phone-sheet";
    sheet.hidden = !state.menuOpen;
    sheet.append(sheetTitle("Favorite lists"));
    sheet.append(renderListControls());
    sheet.append(sheetTitle("Recent carts"));
    sheet.append(renderRecentCarts());
    sheet.append(sheetTitle("Finer categories"));
    sheet.append(renderFiner());
    frag.append(sheet);
  }
  els.rail.replaceChildren(frag);
}

function textSpan(value) {
  const span = document.createElement("span");
  span.textContent = value;
  return span;
}

function countSpan(n) {
  const span = document.createElement("span");
  span.className = "n";
  span.textContent = String(n);
  return span;
}

function renderTable() {
  const view = catalogView();
  const list = view.tops;
  const frag = document.createDocumentFragment();
  for (const product of list) {
    const deals = view.dealsByParent[String(product.item)] || [];
    const parentMatches = productMatches(product);
    const forcedOpen = !parentMatches && deals.some(productMatches);
    const open = !!state.openDeals[String(product.item)] || forcedOpen;
    appendProductRow(frag, product, { deals: deals, open: open });
    if (open) {
      for (const deal of deals) {
        if (forcedOpen && !productMatches(deal)) continue;
        appendProductRow(frag, deal, { packageRow: true });
      }
    }
  }
  if (!list.length) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 6;
    td.textContent = state.favoritesOnly && state.favorites.size === 0
      ? "Nothing saved in " + listTitle() + "."
      : "No products match.";
    tr.append(td);
    frag.append(tr);
  }
  els.rows.replaceChildren(frag);
  const noun = list.length === 1 ? "product" : "products";
  els.count.textContent = list.length + " " + noun;
  markSortHeaders();
}

function appendProductRow(frag, product, rowOpts) {
  rowOpts = rowOpts || {};
  const deals = rowOpts.deals || [];
  const open = !!rowOpts.open;
  const qty = cartQty(product.item);
  const tr = document.createElement("tr");
  tr.dataset.item = product.item;
  const classes = [];
  if (rowOpts.packageRow) classes.push("package-row");
  if (qty) classes.push("in-cart");
  if (classes.length) tr.className = classes.join(" ");
    const favored = isFavorite(product.item);
    const favTd = document.createElement("td");
    favTd.className = "fav";
    const star = document.createElement("button");
    star.type = "button";
    star.className = "star" + (favored ? " on" : "");
    star.dataset.op = "fav";
    star.setAttribute("aria-pressed", favored ? "true" : "false");
    star.setAttribute("aria-label", favored ? "Remove " + product.name + " from favorites" : "Save " + product.name);
    star.textContent = favored ? "\u2605" : "\u2606";
    favTd.append(star);

    const nameTd = document.createElement("td");
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = product.name;
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = "Item " + product.item + " · " + product.category;
    nameTd.append(name, meta);
    if (deals.length) {
      const dealBtn = document.createElement("button");
      dealBtn.type = "button";
      dealBtn.className = "deal-toggle";
      dealBtn.dataset.op = "deals";
      dealBtn.setAttribute("aria-expanded", open ? "true" : "false");
      const noun = deals.length === 1 ? "package deal" : "package deals";
      dealBtn.textContent = (open ? "Hide " : "Show ") + deals.length + " " + noun;
      nameTd.append(dealBtn);
    }

    const non = document.createElement("td");
    non.className = "num non";
    non.textContent = money(product.nonMemberPrice);

    const member = document.createElement("td");
    member.className = "num member";
    member.textContent = money(product.memberPrice);
    const ratio = valueOf(product);
    if (ratio != null) {
      const per = document.createElement("span");
      per.className = "per";
      per.textContent = ratio.toLocaleString("en-US", { style: "currency", currency: "USD" }) + " / pt";
      member.append(per);
    }

    const pts = document.createElement("td");
    pts.className = "num";
    const pval = pointsOf(product);
    pts.textContent = pval == null ? "" : String(pval);

    const act = document.createElement("td");
    act.className = "act";
    if (!qty) {
      const add = document.createElement("button");
      add.type = "button";
      add.className = "add";
      add.dataset.op = "add";
      add.textContent = "Add";
      act.append(add);
    } else {
      const stepper = document.createElement("div");
      stepper.className = "stepper";
      const minus = document.createElement("button");
      minus.type = "button";
      minus.className = "minus";
      minus.dataset.op = "dec";
      minus.setAttribute("aria-label", "Remove one " + product.name);
      minus.textContent = "−";
      const q = document.createElement("span");
      q.className = "qty-n";
      q.textContent = String(qty);
      const plus = document.createElement("button");
      plus.type = "button";
      plus.className = "plus";
      plus.dataset.op = "inc";
      plus.setAttribute("aria-label", "Add another " + product.name);
      plus.textContent = "+";
      stepper.append(minus, q, plus);
      const label = document.createElement("p");
      label.className = "in-label";
      label.textContent = "In cart";
      act.append(stepper, label);
    }

    tr.append(favTd, nameTd, non, member, pts, act);
  frag.append(tr);
}


function markSortHeaders() {
  document.querySelectorAll("th[data-sort]").forEach((th) => {
    if (th.dataset.sort === state.sort) {
      th.setAttribute("aria-sort", state.dir === "desc" ? "descending" : "ascending");
    } else {
      th.removeAttribute("aria-sort");
    }
  });
}


function placeCart(body, total) {
  const bar = document.createElement("button");
  bar.type = "button";
  bar.className = "cart-bar";
  bar.setAttribute("aria-expanded", state.cartOpen ? "true" : "false");
  const totalEl = document.createElement("span");
  totalEl.className = "cart-bar-total";
  totalEl.textContent = String(total) + " points";
  const nextEl = document.createElement("span");
  nextEl.className = "cart-bar-next";
  const mark = MARKS.find(function (item) { return total < item.points; });
  nextEl.textContent = mark ? "Next " + mark.points : "44 met";
  bar.append(totalEl, nextEl);
  els.cart.classList.toggle("is-open", !!state.cartOpen);
  els.cart.replaceChildren(body, bar);
  renderPointsKey(total);
}

function renderCart(bump) {
  const total = cartPoints();
  const body = document.createElement("div");
  body.className = "cart-body";

  const big = document.createElement("p");
  big.className = "point-total" + (bump ? " bump" : "");
  big.textContent = String(total);
  const cap = document.createElement("p");
  cap.className = "point-caption";
  cap.textContent = "points";

  const track = document.createElement("div");
  track.className = "track";
  const fill = document.createElement("div");
  fill.className = "track-fill";
  const capPoints = MARKS[MARKS.length - 1].points;
  fill.style.width = Math.min(100, (total / capPoints) * 100) + "%";
  track.append(fill);

  const list = document.createElement("ul");
  list.className = "mark-list";
  const next = MARKS.find((mark) => total < mark.points);
  for (const mark of MARKS) {
    const li = document.createElement("li");
    if (total >= mark.points) li.className = "met";
    else if (next && mark.points === next.points) li.className = "is-next";
    const name = document.createElement("span");
    name.textContent = mark.points + " " + mark.label;
    const flag = document.createElement("span");
    flag.textContent = total >= mark.points ? "Met" : "";
    li.append(name, flag);
    list.append(li);
  }

  const words = document.createElement("p");
  words.className = "next-words";
  words.textContent = nextWords(total);

  body.append(big, cap, track, list, words);

  const lines = state.products.filter((product) => cartQty(product.item) > 0);
  if (!lines.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "Nothing picked yet. Add a row and the point total moves.";
    body.append(empty);
    placeCart(body, total);
    return;
  }

  const ul = document.createElement("ul");
  ul.className = "lines";
  for (const product of lines) {
    const qty = cartQty(product.item);
    const pts = pointsOf(product) || 0;
    const li = document.createElement("li");
    const name = document.createElement("div");
    name.className = "line-name";
    name.textContent = product.name;
    const meta = document.createElement("div");
    meta.className = "line-meta";
    meta.textContent = "Qty " + qty + " · " + money(product.memberPrice) + " member";
    const linePts = document.createElement("div");
    linePts.className = "line-pts";
    const amber = document.createElement("span");
    amber.textContent = String(pts * qty);
    linePts.append(amber, document.createTextNode(" pts"));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove";
    remove.dataset.remove = product.item;
    remove.textContent = "Remove";
    li.append(name, linePts, meta, remove);
    ul.append(li);
  }
  const clear = document.createElement("button");
  clear.type = "button";
  clear.className = "clear";
  clear.id = "clear";
  clear.textContent = "Clear cart";
  body.append(ul, clear);
  placeCart(body, total);
}

function floater(anchor, label) {
  if (!anchor) return;
  const el = document.createElement("span");
  el.className = "floater";
  el.textContent = label;
  const rect = anchor.getBoundingClientRect();
  el.style.left = rect.left + rect.width / 2 + "px";
  el.style.top = rect.top + "px";
  document.body.append(el);
  setTimeout(() => el.remove(), 700);
}

function setQty(item, qty, anchor) {
  const before = cartPoints();
  if (qty <= 0) delete state.cart[item];
  else state.cart[item] = qty;
  saveCart();
  recordCatalogHistory();
  const product = state.products.find((row) => row.item === item);
  const delta = cartPoints() - before;
  if (delta > 0 && anchor) floater(anchor, "+" + delta);
  renderTable();
  renderCart(delta !== 0);
  renderRail();
}

function defaultDir(sort) {
  if (sort === "points") return "desc";
  return "asc";
}

els.q.addEventListener("input", () => {
  state.query = els.q.value;
  renderTable();
});

els.sort.addEventListener("change", () => {
  state.sort = els.sort.value;
  state.dir = defaultDir(state.sort);
  renderTable();
});

document.querySelector("thead").addEventListener("click", (event) => {
  const th = event.target.closest("th[data-sort]");
  if (!th) return;
  const key = th.dataset.sort;
  if (state.sort === key) state.dir = state.dir === "asc" ? "desc" : "asc";
  else {
    state.sort = key;
    state.dir = defaultDir(key);
  }
  els.sort.value = key;
  renderTable();
});

els.rail.addEventListener("click", (event) => {
  if (event.target.closest(".list-box")) {
    const btn = event.target.closest("button");
    if (!btn) return;
    if (btn.dataset.listId) switchList(btn.dataset.listId);
    else if (btn.dataset.listAction === "add-toggle") {
      state.addingList = !state.addingList;
      state.deleteArmed = false;
      renderRail();
    } else if (btn.dataset.listAction === "add") {
      const input = btn.parentElement.querySelector(".list-name");
      createList(input ? input.value : "");
    } else if (btn.dataset.listAction === "delete") armOrDeleteList();
    else if (btn.dataset.listAction === "cancel-delete") {
      state.deleteArmed = false;
      renderRail();
    }
    return;
  }
  const btn = event.target.closest("button");
  if (!btn) return;
  if (btn.dataset.menu === "toggle") {
    state.menuOpen = !state.menuOpen;
    renderRail();
    return;
  }
  if (btn.dataset.favorites === "1") {
    state.favoritesOnly = !state.favoritesOnly;
    renderRail();
    renderTable();
    return;
  }
  if (btn.dataset.nav === "all") {
    state.primary = "";
    state.topic = "";
    state.category = "";
    state.section = "";
    state.refineOpen = false;
    renderRail();
    renderTable();
    return;
  }
  if (btn.dataset.primary) {
    state.primary = btn.dataset.primary;
    state.topic = "";
    state.category = "";
    state.section = "";
    state.refineOpen = false;
    renderRail();
    renderTable();
    return;
  }
  if (btn.dataset.refine === "toggle") {
    if (!state.primary) return;
    state.refineOpen = !state.refineOpen;
    renderRail();
    return;
  }
  if (btn.dataset.topic) {
    state.topic = btn.dataset.topic;
    state.category = "";
    renderRail();
    renderTable();
    return;
  }
  if (btn.dataset.refine === "topics") {
    state.topic = "";
    state.category = "";
    renderRail();
    renderTable();
    return;
  }
  if (btn.dataset.line) {
    state.category = btn.dataset.line;
    renderRail();
    renderTable();
    return;
  }
  state.section = btn.dataset.section || "";
  state.category = btn.dataset.category || "";
  renderRail();
  renderTable();
});

els.rows.addEventListener("click", (event) => {
  const btn = event.target.closest("button");
  if (!btn) return;
  const tr = btn.closest("tr");
  const item = tr && tr.dataset.item;
  if (!item) return;
  if (btn.dataset.op === "deals") {
    const key = String(item);
    if (state.openDeals[key]) delete state.openDeals[key];
    else state.openDeals[key] = true;
    renderTable();
    return;
  }
  if (btn.dataset.op === "fav") {
    toggleFavorite(item);
    return;
  }
  const qty = cartQty(item);
  if (btn.dataset.op === "add" || btn.dataset.op === "inc") setQty(item, qty + 1, btn);
  if (btn.dataset.op === "dec") setQty(item, qty - 1, btn);
});

els.cart.addEventListener("click", (event) => {
  const bar = event.target.closest(".cart-bar");
  if (bar) {
    state.cartOpen = !state.cartOpen;
    els.cart.classList.toggle("is-open", state.cartOpen);
    bar.setAttribute("aria-expanded", state.cartOpen ? "true" : "false");
    return;
  }
  const remove = event.target.closest("[data-remove]");
  if (remove) {
    setQty(remove.dataset.remove, 0);
    return;
  }
  if (event.target.id === "clear") {
    state.cart = {};
    saveCart();
    recordCatalogHistory();
    renderTable();
    renderCart(true);
  }
});


function applyStoredPrices() {
  if (!window.PointwisePrices) return;
  const loaded = PointwisePrices.load(localStorage);
  const applied = PointwisePrices.apply(state.products, loaded);
  if (applied.dropped) PointwisePrices.save(localStorage, applied.overrides);
}
fetch("data/products.json")
  .then((res) => {
    if (!res.ok) throw new Error("Could not load products.json");
    return res.json();
  })
  .then((data) => {
    state.products = data.products;
    applyStoredPrices();
    reconcileFavorites();
    renderRail();
    renderTable();
    renderCart(false);
  })
  .catch((err) => {
    els.count.textContent = err.message;
  });

const pointsKey = document.getElementById("points-key");
if (pointsKey) {
  pointsKey.addEventListener("click", function (event) {
    if (!event.target.closest(".points-key-toggle")) return;
    state.pointsOpen = !state.pointsOpen;
    renderPointsKey(cartPoints());
  });
}
window.matchMedia("(max-width: 800px)").addEventListener("change", function () {
  renderRail();
});
