(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PointwiseHistory = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const HISTORY_KEY = "pointwise.cartHistory.v1";
  const LANES_KEY = "pointwise.cartLanes.v1";
  const CAP = 60;

  function roundMoney(n) {
    const value = Number(n);
    if (!Number.isFinite(value)) return null;
    return Math.round(value * 100) / 100;
  }

  function read(storage) {
    try {
      const raw = JSON.parse(storage.getItem(HISTORY_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      const out = [];
      for (let i = 0; i < raw.length; i++) {
        const point = raw[i];
        if (!point) continue;
        const t = Number(point.t);
        const countsPoints = Number(point.countsPoints);
        const coveredPoints = Number(point.coveredPoints);
        const countsDollars = roundMoney(point.countsDollars);
        if (!Number.isFinite(t) || !Number.isFinite(countsPoints) || !Number.isFinite(coveredPoints) || countsDollars == null) continue;
        out.push({ t: t, countsPoints: countsPoints, coveredPoints: coveredPoints, countsDollars: countsDollars });
      }
      return out.slice(-CAP);
    } catch (err) {
      return [];
    }
  }

  function loadLanes(storage) {
    try {
      const raw = JSON.parse(storage.getItem(LANES_KEY) || "null");
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
      return raw;
    } catch (err) {
      return null;
    }
  }

  function snapshot(lines, lanes, t) {
    const useLanes = !!(lanes && typeof lanes === "object" && !Array.isArray(lanes));
    let countsPoints = 0;
    let coveredPoints = 0;
    let countsDollars = 0;
    const rows = lines || [];
    for (let i = 0; i < rows.length; i++) {
      const line = rows[i];
      const qty = Number(line.qty) || 0;
      const points = Number(line.points) || 0;
      const price = Number(line.memberPrice) || 0;
      const covered = useLanes && lanes[line.item] === "covered";
      if (covered) coveredPoints += qty * points;
      else {
        countsPoints += qty * points;
        countsDollars += qty * price;
      }
    }
    return {
      t: t,
      countsPoints: countsPoints,
      coveredPoints: useLanes ? coveredPoints : 0,
      countsDollars: roundMoney(countsDollars),
    };
  }

  function sameNumbers(a, b) {
    return a.countsPoints === b.countsPoints && a.coveredPoints === b.coveredPoints && a.countsDollars === b.countsDollars;
  }

  function append(storage, point) {
    const history = read(storage);
    const countsDollars = roundMoney(point && point.countsDollars);
    const nextPoint = {
      t: Number(point && point.t),
      countsPoints: Number(point && point.countsPoints),
      coveredPoints: Number(point && point.coveredPoints),
      countsDollars: countsDollars,
    };
    if (!Number.isFinite(nextPoint.t) || !Number.isFinite(nextPoint.countsPoints) || !Number.isFinite(nextPoint.coveredPoints) || countsDollars == null) {
      return history;
    }
    const last = history[history.length - 1];
    if (last && sameNumbers(last, nextPoint)) return history;
    history.push(nextPoint);
    while (history.length > CAP) history.shift();
    storage.setItem(HISTORY_KEY, JSON.stringify(history));
    return history;
  }

  return {
    HISTORY_KEY: HISTORY_KEY,
    LANES_KEY: LANES_KEY,
    read: read,
    loadLanes: loadLanes,
    snapshot: snapshot,
    append: append,
  };
});