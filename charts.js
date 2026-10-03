const NS = "http://www.w3.org/2000/svg";
const LEAF = "#0F6E56";
const MUTED = "#5C6560";
const TEXT = "#1A1F1C";
const PAGE = "#F7F8F6";
const LINE = "#D9DED9";
const MARKS = [
  { points: 35, label: "Minimum order" },
  { points: 39, label: "Half shipping" },
  { points: 44, label: "Free shipping" },
];

function mixHex(a, b, t) {
  let out = "#";
  for (let i = 0; i < 3; i++) {
    const av = parseInt(a.slice(1 + i * 2, 3 + i * 2), 16);
    const bv = parseInt(b.slice(1 + i * 2, 3 + i * 2), 16);
    const v = Math.round(av * (1 - t) + bv * t);
    out += v.toString(16).padStart(2, "0");
  }
  return out;
}

const SLICES = [
  LEAF,
  mixHex(LEAF, PAGE, 0.42),
  MUTED,
  mixHex(TEXT, LEAF, 0.4),
  mixHex(MUTED, PAGE, 0.4),
  mixHex(LEAF, TEXT, 0.45),
  mixHex(TEXT, PAGE, 0.55),
];

function svgEl(name, attrs) {
  const node = document.createElementNS(NS, name);
  const keys = Object.keys(attrs || {});
  for (let i = 0; i < keys.length; i++) node.setAttribute(keys[i], attrs[keys[i]]);
  return node;
}

function money(n) {
  return Number(n).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem("pointwise.cart.v1") || "{}");
    const cart = {};
    const keys = Object.keys(raw);
    for (let i = 0; i < keys.length; i++) {
      const n = Number(raw[keys[i]]);
      if (Number.isFinite(n) && n > 0) cart[keys[i]] = Math.floor(n);
    }
    return cart;
  } catch (err) {
    return {};
  }
}

function activeFavoriteIds() {
  try {
    const raw = JSON.parse(localStorage.getItem("pointwise.favoriteLists.v1") || "null");
    if (!raw || !Array.isArray(raw.lists) || !raw.lists.length) return [];
    let list = raw.lists[0];
    for (let i = 0; i < raw.lists.length; i++) {
      if (raw.lists[i] && raw.lists[i].id === raw.activeId) list = raw.lists[i];
    }
    return Array.isArray(list.items) ? list.items : [];
  } catch (err) {
    return [];
  }
}

function primaryLabel(name) {
  if (window.PointwiseCatalog) {
    const place = window.PointwiseCatalog.place(name);
    if (place) return place.primary;
    if (window.PointwiseCatalog.PRIMARIES.indexOf(name) >= 0) return name;
  }
  return name || "Other";
}

function currentLines(products) {
  const cart = loadCart();
  const lanes = window.PointwiseHistory.loadLanes(localStorage);
  const lines = [];
  for (let i = 0; i < products.length; i++) {
    const product = products[i];
    const qty = cart[product.item];
    if (!qty) continue;
    lines.push({
      item: product.item,
      name: product.name,
      category: primaryLabel(product.category),
      qty: qty,
      points: Number(product.points) || 0,
      memberPrice: Number(product.memberPrice) || 0,
      lane: lanes && lanes[product.item] === "covered" ? "covered" : "counts",
    });
  }
  return lines;
}

function section(title, figure, copy) {
  const block = document.createElement("section");
  block.className = "chart-block";
  const h = document.createElement("h2");
  h.textContent = title;
  block.append(h);
  if (figure) {
    const big = document.createElement("p");
    big.className = "chart-figure";
    big.textContent = figure;
    block.append(big);
  }
  const p = document.createElement("p");
  p.className = "chart-copy";
  p.textContent = copy;
  block.append(p);
  return block;
}

function oneLine(block, text) {
  const note = document.createElement("p");
  note.className = "chart-note";
  note.textContent = text;
  block.append(note);
  return block;
}

function shorten(text, max) {
  const value = String(text || "");
  if (value.length <= max) return value;
  return value.slice(0, max - 1) + "\u2026";
}

function shareRows(pairs) {
  const rows = pairs.filter(function (row) { return row.count > 0; }).sort(function (a, b) {
    return b.count - a.count || a.label.localeCompare(b.label);
  });
  const total = rows.reduce(function (sum, row) { return sum + row.count; }, 0);
  if (!total) return [];
  const raw = rows.map(function (row) {
    const exact = (row.count / total) * 100;
    return { label: row.label, count: row.count, exact: exact, pct: Math.floor(exact) };
  });
  let left = 100 - raw.reduce(function (sum, row) { return sum + row.pct; }, 0);
  const order = raw.map(function (row, index) {
    return { index: index, frac: row.exact - row.pct };
  }).sort(function (a, b) { return b.frac - a.frac; });
  for (let i = 0; i < left; i++) raw[order[i % order.length].index].pct += 1;
  return raw;
}

function pieChart(title, copy, pairs, emptyText) {
  const block = section(title, "", copy);
  const rows = shareRows(pairs);
  if (!rows.length) return oneLine(block, emptyText);
  let start = 0;
  const stops = [];
  const legend = document.createElement("ul");
  legend.className = "slice-legend";
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const color = SLICES[i % SLICES.length];
    const end = start + row.exact;
    stops.push(color + " " + start.toFixed(2) + "% " + end.toFixed(2) + "%");
    start = end;
    const li = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = color;
    const name = document.createElement("span");
    name.className = "slice-name";
    name.textContent = row.label;
    const pct = document.createElement("span");
    pct.className = "slice-pct";
    pct.textContent = row.pct + "%";
    li.append(swatch, name, pct);
    legend.append(li);
  }
  const pie = document.createElement("div");
  pie.className = "pie";
  pie.style.background = "conic-gradient(" + stops.join(", ") + ")";
  pie.setAttribute("role", "img");
  pie.setAttribute("aria-label", title);
  block.append(pie, legend);
  return block;
}

function buyingPairs(lines) {
  const groups = new Map();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    groups.set(line.category, (groups.get(line.category) || 0) + line.qty);
  }
  return Array.from(groups.keys()).map(function (label) {
    return { label: label, count: groups.get(label) };
  });
}

function savingPairs(products) {
  const byItem = {};
  for (let i = 0; i < products.length; i++) byItem[products[i].item] = primaryLabel(products[i].category);
  const groups = new Map();
  const ids = activeFavoriteIds();
  for (let i = 0; i < ids.length; i++) {
    const category = byItem[ids[i]];
    if (!category) continue;
    groups.set(category, (groups.get(category) || 0) + 1);
  }
  return Array.from(groups.keys()).map(function (label) {
    return { label: label, count: groups.get(label) };
  });
}

function savedNotBuying(products, lines) {
  const cart = new Map();
  for (let i = 0; i < lines.length; i++) {
    cart.set(lines[i].category, (cart.get(lines[i].category) || 0) + lines[i].qty);
  }
  const saved = new Map();
  const pairs = savingPairs(products);
  for (let i = 0; i < pairs.length; i++) saved.set(pairs[i].label, pairs[i].count);
  const rows = [];
  saved.forEach(function (count, label) {
    const bought = cart.get(label) || 0;
    if (count > 0 && bought * 2 < count) rows.push({ label: label, saved: count, bought: bought });
  });
  rows.sort(function (a, b) {
    return (b.saved - b.bought) - (a.saved - a.bought) || a.label.localeCompare(b.label);
  });
  return rows;
}

function gapChart(products, lines) {
  const block = section(
    "Saved, not in the cart",
    "",
    "Categories you save, that barely show up in this cart."
  );
  const rows = savedNotBuying(products, lines);
  if (!rows.length) return oneLine(block, "Nothing you save is missing from the cart.");
  const list = document.createElement("ul");
  list.className = "plain-list";
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = row.label;
    const detail = document.createElement("span");
    detail.className = "slice-pct";
    detail.textContent = "saved " + row.saved + ", in cart " + row.bought;
    li.append(name, detail);
    list.append(li);
  }
  block.append(list);
  return block;
}

function cheapestRows(lines) {
  const groups = new Map();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!groups.has(line.category)) groups.set(line.category, { label: line.category, dollars: 0, points: 0 });
    const group = groups.get(line.category);
    group.dollars += line.qty * line.memberPrice;
    group.points += line.qty * line.points;
  }
  const rows = [];
  groups.forEach(function (group) {
    if (!(group.points > 0)) return;
    rows.push({ label: group.label, rate: group.dollars / group.points });
  });
  rows.sort(function (a, b) { return a.rate - b.rate || a.label.localeCompare(b.label); });
  return rows;
}

function cheapestChart(lines) {
  const block = section(
    "Cheapest points",
    "",
    "Where a point costs the least member dollars in this cart."
  );
  if (!lines.length) return oneLine(block, "Nothing in the cart yet.");
  const rows = cheapestRows(lines);
  if (!rows.length) return oneLine(block, "No pointed items in this cart.");
  const best = rows[0].rate || 0.01;
  const rowH = 32;
  const w = 680;
  const h = rows.length * rowH + 8;
  const labelW = 168;
  const svg = svgEl("svg", { viewBox: "0 0 " + w + " " + h, role: "img" });
  const title = svgEl("title", {});
  title.textContent = "Cheapest points";
  svg.append(title);
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const y = 6 + i * rowH;
    const name = svgEl("text", { x: 0, y: y + 16, fill: TEXT, "font-size": 13 });
    name.textContent = shorten(row.label, 22);
    const width = Math.max(4, (best / row.rate) * (w - labelW - 92));
    svg.append(name);
    svg.append(svgEl("rect", { class: "bar", x: labelW, y: y, width: width, height: 16, rx: 8, fill: i === 0 ? LEAF : MUTED }));
    const num = svgEl("text", { x: labelW + width + 6, y: y + 13, fill: MUTED, "font-size": 12 });
    num.textContent = money(row.rate) + " / pt";
    svg.append(num);
  }
  block.append(svg);
  return block;
}

function recentPairs() {
  const history = window.PointwiseHistory.read(localStorage).slice(-60);
  const groups = new Map();
  let any = false;
  for (let i = 0; i < history.length; i++) {
    const categories = history[i].categories;
    if (!categories) continue;
    any = true;
    const names = Object.keys(categories);
    for (let c = 0; c < names.length; c++) {
      const n = Number(categories[names[c]]);
      if (!(n > 0)) continue;
      const label = primaryLabel(names[c]);
      groups.set(label, (groups.get(label) || 0) + n);
    }
  }
  if (!any) return null;
  return Array.from(groups.keys()).map(function (label) {
    return { label: label, count: groups.get(label) };
  });
}

function recentChart() {
  const block = section(
    "Recent carts",
    "",
    "How the last saved carts split across categories."
  );
  const pairs = recentPairs();
  if (!pairs) return oneLine(block, "No saved carts with categories yet.");
  const rows = shareRows(pairs);
  if (!rows.length) return oneLine(block, "No saved carts with categories yet.");
  const list = document.createElement("ul");
  list.className = "plain-list";
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const li = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = SLICES[i % SLICES.length];
    const name = document.createElement("span");
    name.className = "slice-name";
    name.textContent = row.label;
    const pct = document.createElement("span");
    pct.className = "slice-pct";
    pct.textContent = row.pct + "%";
    li.append(swatch, name, pct);
    list.append(li);
  }
  block.append(list);
  return block;
}

function pointsChart(history, live) {
  const block = section(
    "Points over time",
    String(live.countsPoints),
    "Counts are the points that move the marks. Covered points stay off this line."
  );
  const series = history.length ? history : [live];
  if (history.length === 0) {
    const note = document.createElement("p");
    note.className = "chart-note";
    note.textContent = "No saved snapshots yet. This is the current counts total.";
    block.append(note);
  } else if (history.length === 1) {
    const note = document.createElement("p");
    note.className = "chart-note";
    note.textContent = "One snapshot so far.";
    block.append(note);
  }
  const w = 680;
  const h = 240;
  const padL = 40;
  const padR = 130;
  const padT = 16;
  const padB = 28;
  let top = Math.max(44, live.countsPoints);
  for (let i = 0; i < series.length; i++) top = Math.max(top, series[i].countsPoints);
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const yOf = function (value) { return padT + (1 - value / top) * plotH; };
  const xOf = function (index) {
    if (series.length === 1) return padL + plotW / 2;
    return padL + (index / (series.length - 1)) * plotW;
  };
  const svg = svgEl("svg", { viewBox: "0 0 " + w + " " + h, role: "img" });
  const title = svgEl("title", {});
  title.textContent = "Counts points over time";
  svg.append(title);
  for (let i = 0; i < MARKS.length; i++) {
    const mark = MARKS[i];
    const y = yOf(mark.points);
    svg.append(svgEl("line", { x1: padL, y1: y, x2: w - padR, y2: y, stroke: LINE, "stroke-width": 1 }));
    const label = svgEl("text", { x: w - padR + 8, y: y + 4, fill: MUTED, "font-size": 12 });
    label.textContent = mark.points + " " + mark.label;
    svg.append(label);
  }
  let d = "";
  for (let i = 0; i < series.length; i++) {
    const x = xOf(i);
    const y = yOf(series[i].countsPoints);
    d += (i === 0 ? "M" : "L") + x + " " + y + " ";
    svg.append(svgEl("circle", { cx: x, cy: y, r: series.length === 1 ? 6 : 3.5, fill: LEAF }));
  }
  svg.append(svgEl("path", { d: d.trim(), fill: "none", stroke: LEAF, "stroke-width": 2.5, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  const now = svgEl("text", { x: padL, y: h - 8, fill: TEXT, "font-size": 13 });
  now.textContent = "Current counts total " + live.countsPoints;
  svg.append(now);
  block.append(svg);
  return block;
}

function categoryChart(lines) {
  let pointed = 0;
  for (let i = 0; i < lines.length; i++) pointed += lines[i].qty * lines[i].points;
  const block = section(
    "Points by category",
    lines.length ? String(pointed) : "",
    "Counts move the marks. Covered is Melaleuca points or free dollars and does not."
  );
  if (!lines.length) return oneLine(block, "Nothing in the cart yet.");
  const groups = new Map();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const pts = line.qty * line.points;
    if (!(pts > 0)) continue;
    if (!groups.has(line.category)) groups.set(line.category, { category: line.category, counts: 0, covered: 0 });
    const group = groups.get(line.category);
    if (line.lane === "covered") group.covered += pts;
    else group.counts += pts;
  }
  const rows = Array.from(groups.values()).sort(function (a, b) {
    return (b.counts + b.covered) - (a.counts + a.covered) || a.category.localeCompare(b.category);
  });
  if (!rows.length) return oneLine(block, "No pointed items in this cart.");
  const legend = document.createElement("p");
  legend.className = "chart-legend";
  const countsKey = document.createElement("span");
  countsKey.className = "key-counts";
  countsKey.textContent = "Counts";
  const coveredKey = document.createElement("span");
  coveredKey.className = "key-covered";
  coveredKey.textContent = "Covered";
  legend.append(countsKey, document.createTextNode(" "), coveredKey);
  block.append(legend);
  const rowH = 42;
  const w = 680;
  const h = rows.length * rowH + 8;
  const labelW = 168;
  let max = 1;
  for (let i = 0; i < rows.length; i++) max = Math.max(max, rows[i].counts, rows[i].covered);
  const svg = svgEl("svg", { viewBox: "0 0 " + w + " " + h, role: "img" });
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const y = 8 + i * rowH;
    const name = svgEl("text", { x: 0, y: y + 16, fill: TEXT, "font-size": 13 });
    name.textContent = shorten(row.category, 22);
    svg.append(name);
    const countsW = (row.counts / max) * (w - labelW - 48);
    const coveredW = (row.covered / max) * (w - labelW - 48);
    svg.append(svgEl("rect", { class: "bar", x: labelW, y: y, width: countsW, height: 12, rx: 6, fill: LEAF }));
    svg.append(svgEl("rect", { class: "bar", x: labelW, y: y + 16, width: coveredW, height: 12, rx: 6, fill: MUTED }));
    const countsText = svgEl("text", { x: labelW + countsW + 6, y: y + 11, fill: TEXT, "font-size": 12 });
    countsText.textContent = String(row.counts);
    const coveredText = svgEl("text", { x: labelW + coveredW + 6, y: y + 27, fill: MUTED, "font-size": 12 });
    coveredText.textContent = String(row.covered);
    svg.append(countsText, coveredText);
  }
  block.append(svg);
  return block;
}

function priceRows(lines) {
  const rows = [];
  for (let i = 0; i < lines.length; i++) {
    const dollars = Math.round(lines[i].qty * lines[i].memberPrice * 100) / 100;
    rows.push({ label: lines[i].name, dollars: dollars });
  }
  if (rows.length <= 10) return rows;
  const bins = [
    { label: "$0 to $10", min: 0, max: 10, dollars: 0 },
    { label: "$10 to $25", min: 10, max: 25, dollars: 0 },
    { label: "$25 to $50", min: 25, max: 50, dollars: 0 },
    { label: "$50 to $100", min: 50, max: 100, dollars: 0 },
    { label: "$100 and up", min: 100, max: Infinity, dollars: 0 },
  ];
  for (let i = 0; i < rows.length; i++) {
    const dollars = rows[i].dollars;
    for (let b = 0; b < bins.length; b++) {
      if (dollars >= bins[b].min && dollars < bins[b].max) {
        bins[b].dollars += dollars;
        break;
      }
    }
  }
  return bins.filter(function (bin) { return bin.dollars > 0; });
}

function dollarsChart(lines) {
  let sum = 0;
  for (let i = 0; i < lines.length; i++) sum += lines[i].qty * lines[i].memberPrice;
  const block = section(
    "Member dollars",
    lines.length ? money(Math.round(sum * 100) / 100) : "",
    "Dollars, not points. Each bar is the member price times how many you have."
  );
  if (!lines.length) return oneLine(block, "Nothing in the cart yet.");
  const rows = priceRows(lines);
  const any = rows.some(function (row) { return row.dollars > 0; });
  if (!any) return oneLine(block, "No member dollars in this cart.");
  const rowH = 32;
  const w = 680;
  const h = rows.length * rowH + 8;
  const labelW = 188;
  let max = 0.01;
  for (let i = 0; i < rows.length; i++) max = Math.max(max, rows[i].dollars);
  const svg = svgEl("svg", { viewBox: "0 0 " + w + " " + h, role: "img" });
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const y = 6 + i * rowH;
    const name = svgEl("text", { x: 0, y: y + 16, fill: TEXT, "font-size": 13 });
    name.textContent = shorten(row.label, 26);
    const width = (row.dollars / max) * (w - labelW - 72);
    svg.append(name);
    svg.append(svgEl("rect", { class: "bar", x: labelW, y: y, width: width, height: 16, rx: 8, fill: LEAF }));
    const num = svgEl("text", { x: labelW + width + 6, y: y + 13, fill: MUTED, "font-size": 12 });
    num.textContent = money(row.dollars);
    svg.append(num);
  }
  block.append(svg);
  return block;
}

function render(products) {
  const empty = document.getElementById("empty");
  const mount = document.getElementById("charts");
  empty.hidden = true;
  const lines = currentLines(products);
  const lanes = {};
  for (let i = 0; i < lines.length; i++) lanes[lines[i].item] = lines[i].lane;
  const live = window.PointwiseHistory.snapshot(lines, lanes, Date.now());
  const history = window.PointwiseHistory.read(localStorage);
  mount.replaceChildren(
    pieChart("What you're buying", "Share of items in this cart, by category. Count of items, not points.", buyingPairs(lines), "Nothing in the cart yet."),
    pieChart("What you save", "Share of the active favorites list, by category.", savingPairs(products), "Nothing saved on this list yet."),
    gapChart(products, lines),
    cheapestChart(lines),
    recentChart(),
    pointsChart(history, live),
    categoryChart(lines),
    dollarsChart(lines)
  );
}

fetch("data/products.json")
  .then(function (res) {
    if (!res.ok) throw new Error("Could not load products.json");
    return res.json();
  })
  .then(function (data) {
    const products = data.products || [];
    const loaded = window.PointwisePrices.load(localStorage);
    const applied = window.PointwisePrices.apply(products, loaded);
    if (applied.dropped) window.PointwisePrices.save(localStorage, applied.overrides);
    render(products);
  })
  .catch(function (err) {
    const empty = document.getElementById("empty");
    empty.hidden = false;
    empty.textContent = err.message;
  });
