const CART_KEY = "pointwise.cart.v1";
const MARKS = [
  { points: 35, label: "Minimum order" },
  { points: 39, label: "Half shipping" },
  { points: 44, label: "Free shipping" },
];

const state = {
  products: [],
  filePrices: {},
  cart: loadCart(),
  lanes: {},
  moved: false,
  markSort: false,
  markMiss: null,
  query: "",
  priceNote: "",
  priceSeq: {},
  dragItem: "",
};

const findInput = document.getElementById("find");

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
    const cart = {};
    for (const item of Object.keys(raw)) {
      const n = Number(raw[item]);
      if (Number.isFinite(n) && n > 0) cart[item] = Math.floor(n);
    }
    return cart;
  } catch (err) {
    return {};
  }
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
}

function money(n) {
  return Number(n).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

function productByItem(item) {
  for (let i = 0; i < state.products.length; i++) {
    if (state.products[i].item === item) return state.products[i];
  }
  return null;
}

function linesFromCart() {
  const lines = [];
  for (let i = 0; i < state.products.length; i++) {
    const product = state.products[i];
    const qty = state.cart[product.item];
    if (!qty) continue;
    lines.push({
      item: product.item,
      name: product.name,
      qty: qty,
      points: Number(product.points) || 0,
      memberPrice: Number(product.memberPrice),
      category: (window.PointwiseCatalog && window.PointwiseCatalog.place(product.category) || {}).primary || product.category || "Other",
    });
  }
  return lines;
}

function applySuggestion() {
  const result = window.PointwiseSplit.splitCart(linesFromCart());
  const lanes = {};
  const lines = linesFromCart();
  for (let i = 0; i < lines.length; i++) {
    const row = result.items[lines[i].item];
    lanes[lines[i].item] = row && row.countsQty > 0 ? "counts" : "covered";
  }
  state.lanes = lanes;
  state.moved = false;
  state.markSort = false;
  state.markMiss = null;
}

function commitQty(item, qty) {
  const existed = (state.cart[item] || 0) > 0;
  if (qty <= 0) delete state.cart[item];
  else state.cart[item] = qty;
  saveCart();
  const lines = linesFromCart();
  if (!lines.length) {
    state.moved = false;
    state.lanes = {};
  } else if (!state.moved) {
    applySuggestion();
  } else if (qty <= 0) {
    delete state.lanes[item];
  } else if (!existed) {
    state.lanes[item] = "counts";
  }
  recordDeskHistory();
}

function totalsFromLanes() {
  const counts = [];
  const covered = [];
  let countsPoints = 0;
  let coveredPoints = 0;
  const lines = linesFromCart();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lane = state.lanes[line.item] === "covered" ? "covered" : "counts";
    const pts = line.qty * line.points;
    if (lane === "covered") {
      covered.push(line);
      coveredPoints += pts;
    } else {
      counts.push(line);
      countsPoints += pts;
    }
  }
  if (state.markSort) {
    counts.sort(function (a, b) {
      return dollarsPerPointLine(a) - dollarsPerPointLine(b) || String(a.item).localeCompare(String(b.item));
    });
  }
  return { counts: counts, covered: covered, countsPoints: countsPoints, coveredPoints: coveredPoints };
}

function dollarsPerPointLine(line) {
  if (!(line.points > 0)) return Infinity;
  return line.memberPrice / line.points;
}

function shortfallWords(miss) {
  const noun = miss.shortfall === 1 ? "point" : "points";
  return miss.shortfall + " " + noun + " short of " + miss.mark + ".";
}

function cheapestButton(mark, withNumber) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "cheapest";
  btn.textContent = withNumber ? "Cheapest " + mark.points : "Cheapest";
  btn.setAttribute("aria-label", "Cheapest lines for " + mark.points + " " + mark.label);
  btn.addEventListener("click", function () { applyMark(mark.points); });
  return btn;
}

function applyMark(mark) {
  const result = window.PointwiseSplit.splitToMark(linesFromCart(), mark);
  if (!result.reached) {
    state.markMiss = { mark: mark, shortfall: result.shortfall };
    renderDesk();
    return;
  }
  const chosen = {};
  for (let i = 0; i < result.counts.length; i++) chosen[result.counts[i]] = true;
  const lanes = {};
  const lines = linesFromCart();
  for (let i = 0; i < lines.length; i++) {
    lanes[lines[i].item] = chosen[lines[i].item] ? "counts" : "covered";
  }
  state.lanes = lanes;
  state.moved = true;
  state.markSort = true;
  state.markMiss = null;
  recordDeskHistory();
  renderDesk();
}

function cartPointTotal() {
  const lines = linesFromCart();
  let total = 0;
  for (let i = 0; i < lines.length; i++) total += lines[i].qty * lines[i].points;
  return total;
}

function suggestionSentence(totalPoints) {
  if (totalPoints >= 44) return "Cash items clear free shipping (44).";
  if (totalPoints >= 39) return "Cash items clear half shipping (39).";
  if (totalPoints >= 35) return "Cash items clear the minimum order (35).";
  const short = 35 - totalPoints;
  const noun = short === 1 ? "point" : "points";
  return "Minimum order needs 35 of your own points. You are short " + short + " " + noun + ".";
}

function nextWords(countsPoints) {
  const next = MARKS.find(function (mark) { return countsPoints < mark.points; });
  if (!next) return "Free shipping is met.";
  const remain = next.points - countsPoints;
  const noun = remain === 1 ? "point" : "points";
  return remain + " " + noun + " to " + next.label + ".";
}


function recordDeskHistory() {
  if (!window.PointwiseHistory) return;
  const lines = linesFromCart();
  const lanes = {};
  for (let i = 0; i < lines.length; i++) {
    lanes[lines[i].item] = state.lanes[lines[i].item] === "covered" ? "covered" : "counts";
  }
  localStorage.setItem(window.PointwiseHistory.LANES_KEY, JSON.stringify(lanes));
  window.PointwiseHistory.append(localStorage, window.PointwiseHistory.snapshot(lines, lanes, Date.now()));
}
function moveLine(item, lane) {
  if (!state.cart[item]) return;
  const current = state.lanes[item] === "covered" ? "covered" : "counts";
  if (current === lane) return;
  state.lanes[item] = lane;
  state.moved = true;
  state.markMiss = null;
  recordDeskHistory();
  renderDesk();
}

function parsePrice(text) {
  const cleaned = String(text).trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function renderNote() {
  const note = document.getElementById("price-note");
  note.textContent = state.priceNote || "";
}

function savePrice(item, price) {
  const product = productByItem(item);
  if (!product) return;
  const filePrice = state.filePrices[item];
  const overrides = window.PointwisePrices.load(localStorage);
  if (price === filePrice) delete overrides[item];
  else overrides[item] = price;
  window.PointwisePrices.save(localStorage, overrides);
  product.memberPrice = price;
  recordDeskHistory();
  renderHits();
  renderDesk();
  if (price !== filePrice) writePrice(item, price);
}

function writePrice(item, price) {
  const seq = (state.priceSeq[item] || 0) + 1;
  state.priceSeq[item] = seq;
  fetch("/api/price", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ item: item, memberPrice: price }),
  }).then(function (res) {
    if (!res.ok) throw new Error("not written");
    return res.json();
  }).then(function (body) {
    if (!body || !body.ok) throw new Error("not written");
    if (state.priceSeq[item] !== seq) return;
    const product = productByItem(item);
    if (!product || product.memberPrice !== price) return;
    state.filePrices[item] = price;
    const overrides = window.PointwisePrices.load(localStorage);
    if (overrides[item] === price) {
      delete overrides[item];
      window.PointwisePrices.save(localStorage, overrides);
    }
    state.priceNote = "The list was updated.";
    renderNote();
    renderHits();
    renderDesk();
  }).catch(function () {
    if (state.priceSeq[item] !== seq) return;
    state.priceNote = "The list file was not written.";
    renderNote();
  });
}

function beginPriceEdit(button, item) {
  const product = productByItem(item);
  if (!product) return;
  const input = document.createElement("input");
  input.className = "price-input";
  input.type = "text";
  input.inputMode = "decimal";
  input.value = String(product.memberPrice);
  input.setAttribute("aria-label", "Price on the site");
  input.autocomplete = "off";
  let closed = false;
  function finish(save) {
    if (closed) return;
    closed = true;
    if (!save) {
      renderDesk();
      return;
    }
    const parsed = parsePrice(input.value);
    if (parsed == null) {
      renderDesk();
      return;
    }
    savePrice(item, parsed);
  }
  input.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener("blur", function () { finish(true); });
  button.replaceWith(input);
  input.focus();
  input.select();
  const row = input.closest(".desk-row");
  if (row) row.draggable = false;
}

function pointsLabel(line) {
  if (line.qty > 1) return line.qty + " \u00d7 " + line.points + " pts";
  return String(line.qty * line.points) + " pts";
}

function buildRow(line) {
  const lane = state.lanes[line.item] === "covered" ? "covered" : "counts";
  const row = document.createElement("article");
  row.className = "desk-row";
  row.draggable = true;
  row.dataset.item = line.item;

  row.addEventListener("dragstart", function (event) {
    if (event.target.closest("button, input")) {
      event.preventDefault();
      return;
    }
    state.dragItem = line.item;
    event.dataTransfer.setData("text/plain", line.item);
    event.dataTransfer.effectAllowed = "move";
  });

  const main = document.createElement("div");
  const name = document.createElement("div");
  name.className = "name";
  name.textContent = line.name;
  const points = document.createElement("div");
  points.className = "row-points";
  points.textContent = pointsLabel(line);
  const priceBtn = document.createElement("button");
  priceBtn.type = "button";
  priceBtn.className = "price-btn";
  priceBtn.textContent = money(line.memberPrice);
  priceBtn.setAttribute("aria-label", "Price on the site for " + line.name);
  priceBtn.addEventListener("click", function () { beginPriceEdit(priceBtn, line.item); });
  main.append(name, priceBtn);
  if (state.filePrices[line.item] !== line.memberPrice) {
    const was = document.createElement("span");
    was.className = "was";
    was.textContent = "was " + money(state.filePrices[line.item]);
    main.append(was);
  }
  main.append(points);

  const side = document.createElement("div");
  side.className = "row-actions";
  const stepper = document.createElement("div");
  stepper.className = "stepper";
  const minus = document.createElement("button");
  minus.type = "button";
  minus.className = "minus";
  minus.textContent = "\u2212";
  minus.setAttribute("aria-label", "Remove one " + line.name);
  minus.addEventListener("click", function () { commitQty(line.item, line.qty - 1); renderDesk(); });
  const qty = document.createElement("span");
  qty.className = "qty-plain";
  qty.textContent = String(line.qty);
  const plus = document.createElement("button");
  plus.type = "button";
  plus.className = "plus";
  plus.textContent = "+";
  plus.setAttribute("aria-label", "Add another " + line.name);
  plus.addEventListener("click", function () { commitQty(line.item, line.qty + 1); renderDesk(); });
  stepper.append(minus, qty, plus);
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "desk-remove";
  remove.textContent = "Remove";
  remove.addEventListener("click", function () { commitQty(line.item, 0); renderDesk(); });
  const move = document.createElement("button");
  move.type = "button";
  move.className = "move";
  move.textContent = lane === "counts" ? "Move to Covered" : "Move to Counts";
  move.addEventListener("click", function () {
    moveLine(line.item, lane === "counts" ? "covered" : "counts");
  });
  side.append(stepper, remove, move);
  row.append(main, side);
  return row;
}

function buildLane(lane, title, rule, lines) {
  const section = document.createElement("section");
  section.className = "lane " + lane;
  section.dataset.lane = lane;
  const heading = document.createElement("h2");
  heading.textContent = title;
  const words = document.createElement("p");
  words.className = "rule";
  words.textContent = rule;
  const list = document.createElement("div");
  list.className = "lane-list";
  for (let i = 0; i < lines.length; i++) list.append(buildRow(lines[i]));
  section.append(heading, words, list);
  return section;
}

function renderDesk() {
  const desk = document.getElementById("desk");
  const empty = document.getElementById("empty");
  const lines = linesFromCart();
  if (!lines.length) {
    desk.replaceChildren();
    empty.hidden = false;
    empty.textContent = "Nothing in the cart yet.";
    return;
  }
  empty.hidden = true;
  const view = totalsFromLanes();
  const totalPoints = cartPointTotal();

  const summary = document.createElement("section");
  summary.className = "summary";

  const totals = document.createElement("div");
  totals.className = "totals";
  const countBlock = document.createElement("div");
  const big = document.createElement("p");
  big.className = "point-total";
  big.textContent = String(view.countsPoints);
  const countCap = document.createElement("p");
  countCap.className = "point-caption";
  countCap.textContent = "points";
  countBlock.append(big, countCap);
  const coveredBlock = document.createElement("div");
  const coveredNum = document.createElement("p");
  coveredNum.className = "covered-total";
  coveredNum.textContent = String(view.coveredPoints);
  const coveredCap = document.createElement("p");
  coveredCap.className = "point-caption";
  coveredCap.textContent = "not counted";
  coveredBlock.append(coveredNum, coveredCap);
  totals.append(countBlock, coveredBlock);

  const track = document.createElement("div");
  track.className = "track";
  const fill = document.createElement("div");
  fill.className = "track-fill";
  fill.style.width = Math.min(100, (view.countsPoints / 44) * 100) + "%";
  track.append(fill);

  const markList = document.createElement("ul");
  markList.className = "mark-list";
  const cheapRow = document.createElement("div");
  cheapRow.className = "cheapest-row";
  const next = MARKS.find(function (mark) { return view.countsPoints < mark.points; });
  for (let i = 0; i < MARKS.length; i++) {
    const mark = MARKS[i];
    const li = document.createElement("li");
    if (view.countsPoints >= mark.points) li.className = "met";
    else if (next && mark.points === next.points) li.className = "is-next";
    const name = document.createElement("span");
    name.className = "mark-name";
    name.textContent = mark.points + " " + mark.label;
    const flag = document.createElement("span");
    flag.textContent = view.countsPoints >= mark.points ? "Met" : "";
    li.append(name, cheapestButton(mark, false), flag);
    markList.append(li);
    cheapRow.append(cheapestButton(mark, true));
  }

  const words = document.createElement("p");
  words.className = "next-words";
  words.textContent = state.markMiss ? shortfallWords(state.markMiss) : nextWords(view.countsPoints);
  summary.append(totals, track, cheapRow, markList, words);

  const banner = document.createElement("p");
  banner.className = "banner-line";
  if (state.moved) {
    banner.append(document.createTextNode("You moved items "));
    const restore = document.createElement("button");
    restore.type = "button";
    restore.className = "restore";
    restore.textContent = "Restore suggestion";
    restore.addEventListener("click", function () {
      applySuggestion();
      renderDesk();
    });
    banner.append(restore);
  } else {
    banner.textContent = suggestionSentence(totalPoints);
  }

  const columns = document.createElement("div");
  columns.className = "split";
  const countsLane = buildLane(
    "counts",
    "Counts",
    "Paid with their own dollars. Only these points move 35, 39, and 44.",
    view.counts
  );
  const coveredLane = buildLane(
    "covered",
    "Covered",
    "Paid with Melaleuca points or free dollars. These points do not move the marks.",
    view.covered
  );
  columns.append(countsLane, coveredLane);
  [countsLane, coveredLane].forEach(function (lane) {
    lane.addEventListener("dragover", function (event) {
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    });
    lane.addEventListener("drop", function (event) {
      event.preventDefault();
      const item = (event.dataTransfer && event.dataTransfer.getData("text/plain")) || state.dragItem;
      state.dragItem = "";
      if (!item) return;
      moveLine(item, lane.dataset.lane);
    });
  });

  desk.replaceChildren(summary, banner, columns);
}

function dollarsPerPoint(product) {
  const pts = Number(product.points);
  if (!pts) return null;
  return Number(product.memberPrice) / pts;
}

function matchingProducts() {
  const q = state.query.trim().toLowerCase();
  if (!q) return [];
  return state.products.filter(function (product) {
    return product.name.toLowerCase().includes(q) || String(product.item).toLowerCase().includes(q);
  });
}

function addItem(item) {
  commitQty(item, (state.cart[item] || 0) + 1);
  renderHits();
  renderDesk();
}

function renderHits() {
  const list = document.getElementById("hits");
  const found = matchingProducts();
  list.replaceChildren();
  for (let i = 0; i < found.length; i++) {
    const product = found[i];
    const li = document.createElement("li");
    const name = document.createElement("div");
    const title = document.createElement("div");
    title.className = "name";
    title.textContent = product.name;
    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = "Item " + product.item;
    name.append(title, meta);
    const price = document.createElement("span");
    price.className = "hit-price";
    price.textContent = money(product.memberPrice);
    const pts = document.createElement("span");
    pts.className = "hit-pts";
    pts.textContent = String(Number(product.points) || 0) + " pts";
    const ratio = document.createElement("span");
    ratio.className = "hit-ratio";
    const per = dollarsPerPoint(product);
    ratio.textContent = per == null ? "" : money(per) + " / pt";
    const add = document.createElement("button");
    add.type = "button";
    add.className = "add";
    add.textContent = "Add";
    add.addEventListener("click", function () { addItem(product.item); });
    li.append(name, price, pts, ratio, add);
    list.append(li);
  }
}

findInput.addEventListener("input", function () {
  state.query = findInput.value;
  renderHits();
});

findInput.addEventListener("keydown", function (event) {
  if (event.key !== "Enter") return;
  const found = matchingProducts();
  if (found.length !== 1) return;
  event.preventDefault();
  addItem(found[0].item);
});

fetch("data/products.json")
  .then(function (res) {
    if (!res.ok) throw new Error("Could not load products.json");
    return res.json();
  })
  .then(function (data) {
    state.products = data.products;
    const loaded = window.PointwisePrices.load(localStorage);
    const applied = window.PointwisePrices.apply(state.products, loaded);
    if (applied.dropped) window.PointwisePrices.save(localStorage, applied.overrides);
    state.filePrices = applied.filePrices;
    applySuggestion();
    recordDeskHistory();
    renderHits();
    renderDesk();
    renderNote();
  })
  .catch(function (err) {
    const empty = document.getElementById("empty");
    empty.hidden = false;
    empty.textContent = err.message;
  });