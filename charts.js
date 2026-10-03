const NS = "http://www.w3.org/2000/svg";
const LEAF = "#0F6E56";
const MUTED = "#5C6560";
const TEXT = "#1A1F1C";
const LINE = "#D9DED9";
const MARKS = [
  { points: 35, label: "Minimum order" },
  { points: 39, label: "Half shipping" },
  { points: 44, label: "Free shipping" },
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
      category: product.category || "Other",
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
  const big = document.createElement("p");
  big.className = "chart-figure";
  big.textContent = figure;
  const p = document.createElement("p");
  p.className = "chart-copy";
  p.textContent = copy;
  block.append(h, big, p);
  return block;
}

function shorten(text, max) {
  const value = String(text || "");
  if (value.length <= max) return value;
  return value.slice(0, max - 1) + "\u2026";
}

function pointsChart(history, live) {
  const block = section(
    "Points over time",
    String(live.countsPoints),
    "Counts are the points that move the marks. Covered points are not on this line."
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
  svg.append(svgEl("path", { d: d.trim(), fill: "none", stroke: LEAF, "stroke-width": 2 }));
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
    String(pointed),
    "Counts move the marks. Covered is Melaleuca points or free dollars and does not."
  );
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
  if (!rows.length) {
    const note = document.createElement("p");
    note.className = "chart-note";
    note.textContent = "No pointed items in this cart.";
    block.append(note);
    return block;
  }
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
    svg.append(svgEl("rect", { class: "bar", x: labelW, y: y, width: countsW, height: 12, fill: LEAF }));
    svg.append(svgEl("rect", { class: "bar", x: labelW, y: y + 16, width: coveredW, height: 12, fill: MUTED }));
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
    money(Math.round(sum * 100) / 100),
    "This is dollars, not points. Each bar is the member price times quantity."
  );
  const rows = priceRows(lines);
  const any = rows.some(function (row) { return row.dollars > 0; });
  if (!any) {
    const note = document.createElement("p");
    note.className = "chart-note";
    note.textContent = "No member dollars in this cart.";
    block.append(note);
    return block;
  }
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
    svg.append(svgEl("rect", { class: "bar", x: labelW, y: y, width: width, height: 16, fill: TEXT }));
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
  const lines = currentLines(products);
  if (!lines.length) {
    mount.replaceChildren();
    empty.hidden = false;
    return;
  }
  empty.hidden = true;
  const lanes = {};
  for (let i = 0; i < lines.length; i++) lanes[lines[i].item] = lines[i].lane;
  const live = window.PointwiseHistory.snapshot(lines, lanes, Date.now());
  const history = window.PointwiseHistory.read(localStorage);
  mount.replaceChildren(pointsChart(history, live), categoryChart(lines), dollarsChart(lines));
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