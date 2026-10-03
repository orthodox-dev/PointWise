(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PointwisePrices = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const KEY = "pointwise.priceOverrides.v1";

  function sanitize(raw) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    const keys = Object.keys(raw);
    for (let i = 0; i < keys.length; i++) {
      const item = keys[i];
      if (typeof item !== "string" || item === "") continue;
      const price = raw[item];
      const n = typeof price === "number" ? price : Number(price);
      if (!Number.isFinite(n) || n < 0) continue;
      out[item] = n;
    }
    return out;
  }

  function load(storage) {
    try {
      return sanitize(JSON.parse(storage.getItem(KEY) || "{}"));
    } catch (err) {
      return {};
    }
  }

  function save(storage, overrides) {
    storage.setItem(KEY, JSON.stringify(sanitize(overrides)));
  }

  function apply(products, overrides) {
    const filePrices = {};
    const next = sanitize(overrides);
    let dropped = false;
    const rows = products || [];
    for (let i = 0; i < rows.length; i++) {
      const product = rows[i];
      const item = String(product.item);
      const filePrice = Number(product.memberPrice);
      filePrices[item] = filePrice;
      if (!Object.prototype.hasOwnProperty.call(next, item)) continue;
      if (next[item] === filePrice) {
        delete next[item];
        dropped = true;
      } else {
        product.memberPrice = next[item];
      }
    }
    return { overrides: next, filePrices: filePrices, dropped: dropped };
  }

  return { KEY: KEY, sanitize: sanitize, load: load, save: save, apply: apply };
});