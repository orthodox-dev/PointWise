(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PointwiseGroups = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function isPackageDeal(name) {
    const text = String(name || "");
    return /\d+-Pack/.test(text) || /\bBundle\b/.test(text) || /Includes/.test(text);
  }

  function normalizeName(name) {
    return String(name || "")
      .replace(/[\u2122\u00AE\u00A9]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function dealStem(name) {
    let text = String(name || "").replace(/[\u2122\u00AE\u00A9]/g, "");
    text = text.replace(/\s+\d+-Pack\b[\s\S]*$/i, "");
    text = text.replace(/\s+Bundle\b[\s\S]*$/i, "");
    text = text.replace(/\s*[\u2014\u2013-]\s*Includes[\s\S]*$/i, "");
    text = text.replace(/\s+Includes[\s\S]*$/i, "");
    return normalizeName(text);
  }

  function group(products) {
    const rows = Array.isArray(products) ? products : [];
    const singles = [];
    for (let i = 0; i < rows.length; i++) {
      if (!isPackageDeal(rows[i] && rows[i].name)) singles.push(rows[i]);
    }
    const byName = {};
    for (let i = 0; i < singles.length; i++) {
      const key = normalizeName(singles[i].name);
      if (!byName[key]) byName[key] = [];
      byName[key].push(singles[i]);
    }
    const dealsByParent = {};
    const attached = {};
    let nested = 0;
    let leftAlone = 0;
    for (let i = 0; i < rows.length; i++) {
      const deal = rows[i];
      if (!isPackageDeal(deal && deal.name)) continue;
      const hits = byName[dealStem(deal.name)] || [];
      if (hits.length === 1) {
        const id = String(hits[0].item);
        if (!dealsByParent[id]) dealsByParent[id] = [];
        dealsByParent[id].push(deal);
        attached[String(deal.item)] = true;
        nested += 1;
      } else {
        leftAlone += 1;
      }
    }
    const top = [];
    for (let i = 0; i < rows.length; i++) {
      if (!attached[String(rows[i].item)]) top.push(rows[i]);
    }
    return { top: top, dealsByParent: dealsByParent, nested: nested, leftAlone: leftAlone };
  }

  return {
    isPackageDeal: isPackageDeal,
    normalizeName: normalizeName,
    dealStem: dealStem,
    group: group
  };
});
