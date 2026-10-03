(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PointwiseIdeas = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function eligible(products, categories) {
    const chosen = {};
    const list = Array.isArray(categories) ? categories : [];
    for (let i = 0; i < list.length; i++) chosen[list[i]] = true;
    const rows = Array.isArray(products) ? products : [];
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const product = rows[i];
      if (!product || !chosen[product.category]) continue;
      const points = Number(product.points);
      if (!Number.isFinite(points) || points <= 0) continue;
      const memberPrice = Number(product.memberPrice);
      if (!Number.isFinite(memberPrice) || memberPrice < 0) continue;
      out.push({
        item: String(product.item),
        name: product.name,
        memberPrice: memberPrice,
        points: points
      });
    }
    return out;
  }

  function signature(lines) {
    return lines.map(function (line) { return line.item; }).sort().join(",");
  }

  function totals(lines) {
    let points = 0;
    let dollars = 0;
    for (let i = 0; i < lines.length; i++) {
      points += lines[i].points * lines[i].qty;
      dollars += lines[i].memberPrice * lines[i].qty;
    }
    return { points: points, dollars: dollars };
  }

  function bestSet(items, mark) {
    let maxPoints = 1;
    for (let i = 0; i < items.length; i++) {
      if (items[i].points > maxPoints) maxPoints = items[i].points;
    }
    const cap = mark + maxPoints;
    const dollars = new Array(cap + 1);
    const prev = new Array(cap + 1);
    const took = new Array(cap + 1);
    for (let i = 0; i <= cap; i++) {
      dollars[i] = Infinity;
      prev[i] = -1;
      took[i] = -1;
    }
    dollars[0] = 0;
    for (let i = 0; i < items.length; i++) {
      const points = items[i].points;
      const price = items[i].memberPrice;
      for (let pts = cap - points; pts >= 0; pts--) {
        if (dollars[pts] === Infinity) continue;
        const nextPts = pts + points;
        const nextDollars = dollars[pts] + price;
        if (nextDollars < dollars[nextPts]) {
          dollars[nextPts] = nextDollars;
          prev[nextPts] = pts;
          took[nextPts] = i;
        }
      }
    }
    let best = -1;
    for (let pts = mark; pts <= cap; pts++) {
      if (dollars[pts] === Infinity) continue;
      if (best < 0 || dollars[pts] < dollars[best] || (dollars[pts] === dollars[best] && pts < best)) best = pts;
    }
    if (best < 0) return null;
    const lines = [];
    let pts = best;
    const seen = {};
    while (pts > 0 && took[pts] >= 0 && !seen[pts]) {
      seen[pts] = true;
      const item = items[took[pts]];
      lines.push({
        item: item.item,
        name: item.name,
        memberPrice: item.memberPrice,
        points: item.points,
        qty: 1
      });
      pts = prev[pts];
    }
    lines.reverse();
    return lines;
  }

  function addCart(pool, lines, mark) {
    if (!lines || !lines.length) return;
    const sum = totals(lines);
    if (sum.points < mark) return;
    const sig = signature(lines);
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].sig === sig) return;
    }
    pool.push({ sig: sig, lines: lines, points: sum.points, dollars: sum.dollars });
  }

  function plans(products, categories, mark) {
    const minimum = Number(mark);
    if (!Array.isArray(categories) || categories.length === 0) {
      return { ok: false, reason: "empty" };
    }
    if (minimum !== 35 && minimum !== 39 && minimum !== 44) {
      return { ok: false, reason: "mark" };
    }
    const items = eligible(products, categories);
    let available = 0;
    for (let i = 0; i < items.length; i++) available += items[i].points;
    if (available < minimum) {
      return { ok: false, reason: "short", short: minimum - available, total: available };
    }
    const pool = [];
    const best = bestSet(items, minimum);
    addCart(pool, best, minimum);
    if (best) {
      for (let i = 0; i < best.length; i++) {
        const without = [];
        for (let j = 0; j < items.length; j++) {
          if (items[j].item !== best[i].item) without.push(items[j]);
        }
        addCart(pool, bestSet(without, minimum), minimum);
      }
    }
    const ranked = items.slice().sort(function (a, b) {
      const ae = a.memberPrice === 0 ? Infinity : a.points / a.memberPrice;
      const be = b.memberPrice === 0 ? Infinity : b.points / b.memberPrice;
      return be - ae;
    });
    const greedy = [];
    let got = 0;
    for (let i = 0; i < ranked.length && got < minimum; i++) {
      greedy.push({
        item: ranked[i].item,
        name: ranked[i].name,
        memberPrice: ranked[i].memberPrice,
        points: ranked[i].points,
        qty: 1
      });
      got += ranked[i].points;
    }
    addCart(pool, greedy, minimum);
    const limit = Math.min(12, ranked.length);
    for (let i = 0; i < limit; i++) {
      const without = [];
      for (let j = 0; j < items.length; j++) {
        if (items[j].item !== ranked[i].item) without.push(items[j]);
      }
      addCart(pool, bestSet(without, minimum), minimum);
    }
    pool.sort(function (a, b) {
      if (a.dollars !== b.dollars) return a.dollars - b.dollars;
      const leftA = a.points - minimum;
      const leftB = b.points - minimum;
      if (leftA !== leftB) return leftA - leftB;
      const effA = a.dollars === 0 ? Infinity : a.points / a.dollars;
      const effB = b.dollars === 0 ? Infinity : b.points / b.dollars;
      if (effA !== effB) return effB - effA;
      return a.sig < b.sig ? -1 : a.sig > b.sig ? 1 : 0;
    });
    return { ok: true, carts: pool };
  }

  function mergeCart(existing, lines) {
    const next = {};
    const source = existing && typeof existing === "object" ? existing : {};
    const keys = Object.keys(source);
    for (let i = 0; i < keys.length; i++) {
      const qty = Number(source[keys[i]]);
      if (Number.isFinite(qty) && qty > 0) next[keys[i]] = Math.floor(qty);
    }
    const rows = Array.isArray(lines) ? lines : [];
    for (let i = 0; i < rows.length; i++) {
      const id = String(rows[i].item);
      const add = Number(rows[i].qty);
      const extra = Number.isFinite(add) && add > 0 ? Math.floor(add) : 1;
      next[id] = (next[id] || 0) + extra;
    }
    return next;
  }

  return { eligible: eligible, plans: plans, mergeCart: mergeCart };
});