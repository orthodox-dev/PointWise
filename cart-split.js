(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PointwiseSplit = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const MARKS = [35, 39, 44];

  function splitCart(input) {
    const lines = normalize(input);
    const totalPoints = lines.reduce(function (sum, line) {
      return sum + line.linePoints;
    }, 0);
    let target = null;
    for (let i = 0; i < MARKS.length; i++) {
      if (totalPoints >= MARKS[i]) target = MARKS[i];
    }

    const items = {};
    if (target == null) {
      for (let i = 0; i < lines.length; i++) items[lines[i].item] = whole(lines[i], "counts");
    } else {
      const fillers = [];
      for (let i = 0; i < lines.length; i++) {
        if (!(lines[i].linePoints > 0)) items[lines[i].item] = whole(lines[i], "covered");
        else fillers.push(lines[i]);
      }
      const chosen = {};
      const picked = chooseCounts(fillers, target);
      for (let i = 0; i < picked.length; i++) chosen[picked[i]] = true;
      for (let i = 0; i < fillers.length; i++) {
        items[fillers[i].item] = whole(fillers[i], chosen[fillers[i].item] ? "counts" : "covered");
      }
    }

    let countsPoints = 0;
    let coveredPoints = 0;
    let countsDollars = 0;
    let coveredDollars = 0;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lane = items[line.item];
      countsPoints += lane.countsQty * line.points;
      coveredPoints += lane.coveredQty * line.points;
      countsDollars += lane.countsQty * line.memberPrice;
      coveredDollars += lane.coveredQty * line.memberPrice;
    }

    return {
      target: target,
      countsPoints: countsPoints,
      coveredPoints: coveredPoints,
      countsDollars: countsDollars,
      coveredDollars: coveredDollars,
      items: items,
    };
  }

  function whole(line, lane) {
    if (lane === "covered") return { countsQty: 0, coveredQty: line.qty };
    return { countsQty: line.qty, coveredQty: 0 };
  }

  function normalize(input) {
    const lines = [];
    const rows = input || [];
    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i];
      if (!raw || raw.item == null || String(raw.item) === "") continue;
      const qty = Math.floor(Number(raw.qty));
      const points = Number(raw.points);
      const memberPrice = Number(raw.memberPrice);
      if (!Number.isFinite(qty) || qty <= 0) continue;
      if (!Number.isFinite(points) || !Number.isFinite(memberPrice)) continue;
      lines.push({
        item: String(raw.item),
        qty: qty,
        points: points,
        memberPrice: memberPrice,
        linePoints: qty * points,
        lineCents: Math.round(qty * memberPrice * 100),
      });
    }
    return lines;
  }

  function idsFrom(node) {
    const ids = [];
    let cur = node;
    while (cur && cur.item != null) {
      ids.push(cur.item);
      cur = cur.parent;
    }
    ids.sort();
    return ids;
  }

  function withKey(node) {
    node.key = idsFrom(node).join("\0");
    return node;
  }

  function betterNode(a, b) {
    if (a.cents !== b.cents) return a.cents < b.cents;
    if (a.count !== b.count) return a.count < b.count;
    return a.key < b.key;
  }

  // Smallest point total at or above the target, then most points per member
  // dollar (lower cents at that total), then fewest lines. States below the
  // target are the only ones extended, so this stays exact without 2^n sets.
  function chooseCounts(lines, target) {
    let states = new Map();
    states.set(0, withKey({ cents: 0, count: 0, parent: null, item: null }));
    let bestPts = null;
    let best = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const additions = [];
      for (const pair of states) {
        const pts = pair[0];
        const node = pair[1];
        const npts = pts + line.linePoints;
        const next = withKey({
          cents: node.cents + line.lineCents,
          count: node.count + 1,
          parent: node,
          item: line.item,
        });
        if (npts >= target) {
          if (bestPts == null || npts < bestPts || (npts === bestPts && betterNode(next, best))) {
            bestPts = npts;
            best = next;
          }
        } else {
          additions.push([npts, next]);
        }
      }
      for (let j = 0; j < additions.length; j++) {
        const pts = additions[j][0];
        const node = additions[j][1];
        const prev = states.get(pts);
        if (!prev || betterNode(node, prev)) states.set(pts, node);
      }
    }

    return best ? idsFrom(best) : [];
  }


  function splitToMark(input, mark) {
    const lines = normalize(input);
    const target = Number(mark);
    let positive = 0;
    const fillers = [];
    for (let i = 0; i < lines.length; i++) {
      if (!(lines[i].linePoints > 0)) continue;
      positive += lines[i].linePoints;
      fillers.push(lines[i]);
    }
    if (!(positive >= target)) {
      return { reached: false, shortfall: target - positive, counts: [] };
    }
    return { reached: true, shortfall: 0, counts: chooseCheapest(fillers, target) };
  }

  function betterCheap(a, b) {
    if (a.cents !== b.cents) return a.cents < b.cents;
    if (a.leftover !== b.leftover) return a.leftover < b.leftover;
    if (a.count !== b.count) return a.count < b.count;
    return a.key < b.key;
  }

  function betterBuild(a, b) {
    if (a.cents !== b.cents) return a.cents < b.cents;
    if (a.count !== b.count) return a.count < b.count;
    return a.key < b.key;
  }

  // Lowest member dollars at or above the mark, then least leftover points,
  // then fewest lines. 0-point lines are not passed in.
  function chooseCheapest(lines, target) {
    let states = new Map();
    states.set(0, withKey({ cents: 0, count: 0, parent: null, item: null }));
    let best = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const additions = [];
      for (const pair of states) {
        const pts = pair[0];
        const node = pair[1];
        const npts = pts + line.linePoints;
        const next = withKey({
          cents: node.cents + line.lineCents,
          count: node.count + 1,
          parent: node,
          item: line.item,
        });
        if (npts >= target) {
          const candidate = {
            cents: next.cents,
            leftover: npts - target,
            count: next.count,
            key: next.key,
            node: next,
          };
          if (!best || betterCheap(candidate, best)) best = candidate;
        } else {
          additions.push([npts, next]);
        }
      }
      for (let j = 0; j < additions.length; j++) {
        const pts = additions[j][0];
        const node = additions[j][1];
        const prev = states.get(pts);
        if (!prev || betterBuild(node, prev)) states.set(pts, node);
      }
    }

    return best ? idsFrom(best.node) : [];
  }

  return { splitCart: splitCart, splitToMark: splitToMark };
});