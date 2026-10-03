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

  function stripComparable(name) {
    let text = normalizeName(name);
    text = text.replace(/\s+save an additional[\s\S]*$/i, "").trim();
    while (/\([^)]*\)\s*$/.test(text)) {
      text = text.replace(/\s*\([^)]*\)\s*$/, "").trim();
    }
    return text;
  }

  function leftBoundary(text, index) {
    if (index <= 0) return true;
    return !/[a-z0-9+\-]/i.test(text.charAt(index - 1));
  }

  function rightBoundary(text, index) {
    if (index >= text.length) return true;
    return !/[a-z0-9+\-]/i.test(text.charAt(index));
  }

  function findSpans(hay, needle) {
    const spans = [];
    if (!needle || needle.length < 4 || !hay) return spans;
    let from = 0;
    while (from <= hay.length - needle.length) {
      const at = hay.indexOf(needle, from);
      if (at < 0) break;
      const end = at + needle.length;
      if (leftBoundary(hay, at) && rightBoundary(hay, end) && endsAtListBreak(hay, end)) spans.push({ start: at, end: end });
      from = at + 1;
    }
    return spans;
  }

  function endsAtListBreak(text, end) {
    const rest = text.slice(end);
    if (/^\s*$/.test(rest)) return true;
    if (/^\s*[,.(]/.test(rest)) return true;
    if (/^\s+and\b/i.test(rest)) return true;
    if (/^\s+or\b/i.test(rest)) return true;
    return false;
  }

  function overlaps(a, b) {
    return a.start < b.end && b.start < a.end;
  }

  const VARIANT_TESTS = [
    { id: "women", re: /\bwomen\b/i },
    { id: "men", re: /\bmen\b/i },
    { id: "50+", re: /50\+/ },
    { id: "prenatal", re: /\bprenatal\b/i },
    { id: "kids", re: /\bkids\b/i }
  ];

  function variantsIn(text) {
    const found = [];
    for (let i = 0; i < VARIANT_TESTS.length; i++) {
      if (VARIANT_TESTS[i].re.test(text)) found.push(VARIANT_TESTS[i].id);
    }
    return found;
  }

  function coreHasVariant(core, id) {
    for (let i = 0; i < VARIANT_TESTS.length; i++) {
      if (VARIANT_TESTS[i].id === id) return VARIANT_TESTS[i].re.test(core);
    }
    return false;
  }

  function includesText(name) {
    const match = /\bIncludes\b([\s\S]*)$/i.exec(String(name || ""));
    if (!match) return "";
    return stripComparable(match[1]);
  }

  function listFragments(text) {
    const parts = [];
    const re = /\s*,\s*/g;
    let last = 0;
    let match;
    while ((match = re.exec(text))) {
      parts.push({ text: text.slice(last, match.index), start: last, end: match.index });
      last = match.index + match[0].length;
    }
    parts.push({ text: text.slice(last), start: last, end: text.length });
    return parts;
  }

  function cleanFragment(text) {
    let cleaned = String(text || "").trim();
    let previous;
    do {
      previous = cleaned;
      cleaned = cleaned.replace(/^(?:choice of|choose from|choose|either|and)\s+/i, "").trim();
      cleaned = cleaned.replace(/\s*\([^)]*\)\s*$/i, "").trim();
    } while (cleaned !== previous);
    return cleaned;
  }

  function isWordPrefix(fragment, core) {
    if (!fragment || fragment.length < 4 || !core || core.length < 4) return false;
    if (core === fragment) return true;
    if (core.indexOf(fragment) !== 0) return false;
    return rightBoundary(core, fragment.length);
  }

  function isWordSuffix(fragment, core) {
    if (!fragment || fragment.length < 8 || !core || core.length <= fragment.length) return false;
    if (fragment.indexOf(" ") < 0 && fragment.length < 12) return false;
    if (core.slice(core.length - fragment.length) !== fragment) return false;
    return leftBoundary(core, core.length - fragment.length);
  }

  function group(products) {
    const rows = Array.isArray(products) ? products : [];
    const singles = [];
    for (let i = 0; i < rows.length; i++) {
      if (!isPackageDeal(rows[i] && rows[i].name)) singles.push(rows[i]);
    }

    const byCore = {};
    for (let i = 0; i < singles.length; i++) {
      const key = stripComparable(singles[i].name);
      if (!byCore[key]) byCore[key] = [];
      byCore[key].push(singles[i]);
    }

    const unique = [];
    const coreKeys = Object.keys(byCore);
    for (let i = 0; i < coreKeys.length; i++) {
      if (coreKeys[i].length < 4) continue;
      if (byCore[coreKeys[i]].length !== 1) continue;
      unique.push({ row: byCore[coreKeys[i]][0], core: coreKeys[i] });
    }

    const dealsByParent = {};
    const attached = {};
    let nested = 0;
    let leftAlone = 0;

    for (let i = 0; i < rows.length; i++) {
      const deal = rows[i];
      if (!isPackageDeal(deal && deal.name)) continue;
      const parentIds = parentsForDeal(deal, unique);
      if (parentIds.length) {
        for (let p = 0; p < parentIds.length; p++) {
          const id = parentIds[p];
          if (!dealsByParent[id]) dealsByParent[id] = [];
          dealsByParent[id].push(deal);
        }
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

  function parentsForDeal(deal, unique) {
    const name = deal && deal.name;
    const stem = stripComparable(dealStem(name));
    const includes = includesText(name);
    const dealVariants = variantsIn(normalizeName(name));
    const chosen = {};
    const order = [];

    function add(row) {
      const id = String(row.item);
      if (chosen[id]) return;
      chosen[id] = true;
      order.push(id);
    }

    if (stem.length >= 4) {
      for (let i = 0; i < unique.length; i++) {
        if (unique[i].core === stem) add(unique[i].row);
      }
    }

    const spans = [];
    for (let i = 0; i < unique.length; i++) {
      const found = findSpans(includes, unique[i].core);
      for (let s = 0; s < found.length; s++) {
        spans.push({
          start: found[s].start,
          end: found[s].end,
          len: unique[i].core.length,
          row: unique[i].row
        });
      }
    }
    spans.sort(function (a, b) {
      return b.len - a.len || a.start - b.start;
    });
    const kept = [];
    for (let i = 0; i < spans.length; i++) {
      let blocked = false;
      for (let k = 0; k < kept.length; k++) {
        if (overlaps(spans[i], kept[k])) blocked = true;
      }
      if (blocked) continue;
      kept.push(spans[i]);
      add(spans[i].row);
    }

    const fragments = listFragments(includes);
    for (let f = 0; f < fragments.length; f++) {
      let covered = false;
      for (let k = 0; k < kept.length; k++) {
        if (overlaps(fragments[f], kept[k])) covered = true;
      }
      if (covered) continue;
      function pickFor(raw) {
        const text = cleanFragment(raw);
        if (text.length < 4) return [];
        const prefixHits = [];
        const suffixHits = [];
        for (let n = 0; n < unique.length; n++) {
          if (isWordPrefix(text, unique[n].core)) prefixHits.push(unique[n]);
          else if (isWordSuffix(text, unique[n].core)) suffixHits.push(unique[n]);
        }
        const hits = prefixHits.length ? prefixHits : suffixHits;
        if (hits.length === 1) return hits;
        if (hits.length > 1 && dealVariants.length) {
          const narrowed = [];
          for (let h = 0; h < hits.length; h++) {
            let same = false;
            for (let v = 0; v < dealVariants.length; v++) {
              if (coreHasVariant(hits[h].core, dealVariants[v])) same = true;
            }
            if (same) narrowed.push(hits[h]);
          }
          if (narrowed.length === 1) return narrowed;
        }
        if (/\sand\s/i.test(text)) {
          const bits = text.split(/\s+and\s+/i);
          const fromBits = [];
          for (let b = 0; b < bits.length; b++) {
            const bitHits = pickFor(bits[b]);
            for (let q = 0; q < bitHits.length; q++) fromBits.push(bitHits[q]);
          }
          return fromBits;
        }
        return [];
      }
      const picked = pickFor(fragments[f].text);
      for (let p = 0; p < picked.length; p++) add(picked[p].row);
    }

    return order;
  }

  return {
    isPackageDeal: isPackageDeal,
    normalizeName: normalizeName,
    dealStem: dealStem,
    group: group
  };
});
