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
        points: points,
        category: product.category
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

  function weightOf(category, weights) {
    if (!weights || category == null) return 0;
    const n = Number(weights[category]);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function adjustedPrice(item, weights) {
    const price = item.memberPrice;
    const w = weightOf(item.category, weights);
    if (!(w > 0)) return price;
    return price / (1 + w);
  }

  function efficiency(item, weights) {
    const price = adjustedPrice(item, weights);
    if (price === 0) return Infinity;
    return item.points / price;
  }

  function bestSet(items, mark, weights) {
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
      const price = adjustedPrice(items[i], weights);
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
        qty: 1,
        category: item.category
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

  function cartAdjusted(cart, weights) {
    let sum = 0;
    for (let i = 0; i < cart.lines.length; i++) {
      sum += adjustedPrice(cart.lines[i], weights) * cart.lines[i].qty;
    }
    return sum;
  }

  function copyLine(item) {
    return {
      item: item.item,
      name: item.name,
      memberPrice: item.memberPrice,
      points: item.points,
      qty: 1,
      category: item.category
    };
  }

  function forceExtra(lines, extras) {
    if (!extras || !extras.length) return lines;
    const ids = {};
    for (let i = 0; i < extras.length; i++) ids[extras[i].item] = true;
    for (let i = 0; i < lines.length; i++) {
      if (ids[lines[i].item]) return lines;
    }
    const next = lines.slice();
    next.push(copyLine(extras[0]));
    return next;
  }

  function splitFavorites(items, favoriteItems) {
    const favSet = {};
    const favs = Array.isArray(favoriteItems) ? favoriteItems : [];
    for (let i = 0; i < favs.length; i++) favSet[String(favs[i])] = true;
    const kept = [];
    const others = [];
    for (let i = 0; i < items.length; i++) {
      if (favSet[items[i].item]) kept.push(items[i]);
      else others.push(items[i]);
    }
    return { kept: kept, others: others };
  }

  function pickExtras(kept, others, weights, mark) {
    const ranked = others.slice().sort(function (a, b) {
      const diff = efficiency(b, weights) - efficiency(a, weights);
      if (diff) return diff;
      return a.item < b.item ? -1 : a.item > b.item ? 1 : 0;
    });
    if (!ranked.length) return [];
    let have = 0;
    for (let i = 0; i < kept.length; i++) have += kept[i].points;
    const out = [];
    let extraPoints = 0;
    for (let i = 0; i < ranked.length; i++) {
      out.push(ranked[i]);
      extraPoints += ranked[i].points;
      const meets = have + extraPoints >= mark;
      if (meets && out.length >= 1 && (have >= mark || out.length >= 3 || out.length >= 8)) break;
    }
    return out;
  }

  function shuffleItems(items, random) {
    const order = items.slice();
    const rnd = typeof random === "function" ? random : Math.random;
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }
    return order;
  }

  function shuffledPlan(items, minimum, random) {
    const order = shuffleItems(items, random);
    const lines = [];
    let got = 0;
    for (let i = 0; i < order.length && got < minimum; i++) {
      lines.push(copyLine(order[i]));
      got += order[i].points;
    }
    const sum = totals(lines);
    if (sum.points < minimum) {
      return { ok: false, reason: "short", short: minimum - sum.points, total: sum.points };
    }
    return {
      ok: true,
      shuffled: true,
      carts: [{ sig: signature(lines), lines: lines, points: sum.points, dollars: sum.dollars }]
    };
  }

  function plans(products, categories, mark, options) {
    const minimum = Number(mark);
    const opts = options && typeof options === "object" ? options : null;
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
    const pull = !!(opts && opts.pull);
    const weights = opts && opts.weights && !(opts.shuffle && !pull) ? opts.weights : null;
    if (opts && opts.shuffle && !pull) return shuffledPlan(items, minimum, opts.random);
    let working = items;
    let extras = [];
    let favRanked = [];
    if (pull) {
      const split = splitFavorites(items, opts.favoriteItems);
      favRanked = split.kept.slice().sort(function (a, b) {
        return efficiency(b, weights) - efficiency(a, weights);
      });
      extras = pickExtras(split.kept, split.others, weights, minimum);
      working = split.kept.concat(extras);
      let pulledPoints = 0;
      for (let i = 0; i < working.length; i++) pulledPoints += working[i].points;
      if (pulledPoints < minimum) {
        return { ok: false, reason: "short", short: minimum - pulledPoints, total: pulledPoints };
      }
    }
    const pool = [];
    const best = bestSet(working, minimum, weights);
    addCart(pool, best, minimum);
    if (best) {
      for (let i = 0; i < best.length; i++) {
        const without = [];
        for (let j = 0; j < working.length; j++) {
          if (working[j].item !== best[i].item) without.push(working[j]);
        }
        addCart(pool, bestSet(without, minimum, weights), minimum);
      }
    }
    const ranked = working.slice().sort(function (a, b) {
      return efficiency(b, weights) - efficiency(a, weights);
    });
    const greedy = [];
    let got = 0;
    for (let i = 0; i < ranked.length && got < minimum; i++) {
      greedy.push(copyLine(ranked[i]));
      got += ranked[i].points;
    }
    addCart(pool, greedy, minimum);
    const limit = Math.min(12, ranked.length);
    for (let i = 0; i < limit; i++) {
      const without = [];
      for (let j = 0; j < working.length; j++) {
        if (working[j].item !== ranked[i].item) without.push(working[j]);
      }
      addCart(pool, bestSet(without, minimum, weights), minimum);
    }
    if (pull && extras.length) {
      const mixed = [];
      for (let i = 0; i < pool.length; i++) {
        const lines = forceExtra(forceExtra(pool[i].lines, extras), favRanked);
        const sum = totals(lines);
        if (sum.points < minimum) continue;
        const sig = signature(lines);
        let seen = false;
        for (let j = 0; j < mixed.length; j++) {
          if (mixed[j].sig === sig) seen = true;
        }
        if (!seen) mixed.push({ sig: sig, lines: lines, points: sum.points, dollars: sum.dollars });
      }
      pool.length = 0;
      for (let i = 0; i < mixed.length; i++) pool.push(mixed[i]);
    }
    pool.sort(function (a, b) {
      const adjA = cartAdjusted(a, weights);
      const adjB = cartAdjusted(b, weights);
      if (adjA !== adjB) return adjA - adjB;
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

  function categorySignals(products, cart, favoriteItems, history) {
    const byItem = {};
    const rows = Array.isArray(products) ? products : [];
    for (let i = 0; i < rows.length; i++) {
      const product = rows[i];
      if (!product || product.item == null || !product.category) continue;
      byItem[String(product.item)] = product.category;
    }
    const weights = {};
    function add(category, n) {
      if (!category || !(n > 0)) return;
      weights[category] = (weights[category] || 0) + n;
    }
    const source = cart && typeof cart === "object" ? cart : {};
    const keys = Object.keys(source);
    for (let i = 0; i < keys.length; i++) {
      const qty = Number(source[keys[i]]);
      if (!(qty > 0)) continue;
      add(byItem[String(keys[i])], qty);
    }
    const favs = Array.isArray(favoriteItems) ? favoriteItems : [];
    for (let i = 0; i < favs.length; i++) add(byItem[String(favs[i])], 1);
    const saved = Array.isArray(history) ? history.slice(-60) : [];
    for (let i = 0; i < saved.length; i++) {
      const categories = saved[i] && saved[i].categories;
      if (!categories || typeof categories !== "object" || Array.isArray(categories)) continue;
      const names = Object.keys(categories);
      for (let c = 0; c < names.length; c++) {
        const n = Number(categories[names[c]]);
        if (n > 0) add(names[c], n);
      }
    }
    return weights;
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

  return {
    eligible: eligible,
    plans: plans,
    mergeCart: mergeCart,
    categorySignals: categorySignals
  };
});
