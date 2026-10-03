const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname);
const productsPath = path.join(root, "data", "products.json");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".md": "text/markdown; charset=utf-8"
};

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(data)
  });
  res.end(data);
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatMemberPrice(price) {
  if (Object.is(price, -0)) return "0";
  const text = String(price);
  if (!Number.isFinite(Number(text)) || Number(text) !== price) return null;
  return text;
}

function applyMemberPriceText(text, item, memberPrice) {
  if (typeof text !== "string") return { ok: false, error: "missing item" };
  if (item == null || String(item).trim() === "") return { ok: false, error: "missing item" };
  if (typeof memberPrice !== "number" || !Number.isFinite(memberPrice) || memberPrice < 0) {
    return { ok: false, error: "non-numeric price" };
  }
  const priceText = formatMemberPrice(memberPrice);
  if (priceText == null) return { ok: false, error: "non-numeric price" };

  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return { ok: false, error: "missing item" };
  }
  const products = data && data.products;
  if (!Array.isArray(products)) return { ok: false, error: "missing item" };
  const key = String(item);
  const matches = products.filter(function (product) {
    return product && String(product.item) === key;
  });
  if (matches.length !== 1) return { ok: false, error: "missing item" };
  if (Number(matches[0].memberPrice) === memberPrice) return { ok: true, text: text };

  const itemRe = new RegExp('"item"\\s*:\\s*"' + escapeRegExp(key) + '"', "g");
  const found = itemRe.exec(text);
  if (!found || itemRe.exec(text)) return { ok: false, error: "missing item" };
  const objStart = text.lastIndexOf("{", found.index);
  const objEnd = text.indexOf("}", found.index);
  if (objStart < 0 || objEnd < 0 || objEnd < objStart) return { ok: false, error: "missing item" };
  const slice = text.slice(objStart, objEnd);
  const priceRe = /"memberPrice"\s*:\s*(-?(?:\d+\.\d+|\d+|\.\d+)(?:[eE][+-]?\d+)?)/;
  const priceMatch = priceRe.exec(slice);
  if (!priceMatch) return { ok: false, error: "missing item" };
  const numberStart = objStart + priceMatch.index + priceMatch[0].lastIndexOf(priceMatch[1]);
  const numberEnd = numberStart + priceMatch[1].length;
  const next = text.slice(0, numberStart) + priceText + text.slice(numberEnd);

  let parsed;
  try {
    parsed = JSON.parse(next);
  } catch (err) {
    return { ok: false, error: "non-numeric price" };
  }
  if (!parsed || !Array.isArray(parsed.products) || parsed.products.length !== products.length) {
    return { ok: false, error: "missing item" };
  }
  for (let i = 0; i < products.length; i++) {
    const before = products[i];
    const after = parsed.products[i];
    const fields = Object.keys(before);
    if (fields.length !== Object.keys(after).length) return { ok: false, error: "missing item" };
    for (let f = 0; f < fields.length; f++) {
      const field = fields[f];
      if (field === "memberPrice" && String(before.item) === key) continue;
      if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) {
        return { ok: false, error: "missing item" };
      }
    }
  }
  const updated = parsed.products.find(function (product) {
    return String(product.item) === key;
  });
  if (!updated || Number(updated.memberPrice) !== Number(priceText)) {
    return { ok: false, error: "non-numeric price" };
  }
  return { ok: true, text: next };
}

function handlePricePost(req, res) {
  const chunks = [];
  let size = 0;
  req.on("data", function (chunk) {
    size += chunk.length;
    if (size > 1000000) {
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on("end", function () {
    let body;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch (err) {
      sendJson(res, 400, { ok: false, error: "non-numeric price" });
      return;
    }
    if (!body || typeof body !== "object" || Array.isArray(body) || !Object.prototype.hasOwnProperty.call(body, "item")) {
      sendJson(res, 400, { ok: false, error: "missing item" });
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(body, "memberPrice") || typeof body.memberPrice !== "number") {
      sendJson(res, 400, { ok: false, error: "non-numeric price" });
      return;
    }
    let current;
    try {
      current = fs.readFileSync(productsPath, "utf8");
    } catch (err) {
      sendJson(res, 400, { ok: false, error: "missing item" });
      return;
    }
    const result = applyMemberPriceText(current, body.item, body.memberPrice);
    if (!result.ok) {
      sendJson(res, 400, result);
      return;
    }
    if (result.text !== current) {
      fs.writeFileSync(productsPath, result.text);
    }
    sendJson(res, 200, { ok: true });
  });
  req.on("error", function () {
    sendJson(res, 400, { ok: false, error: "non-numeric price" });
  });
}

function createServer() {
  return http.createServer(function (req, res) {
    let urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    if (req.method === "POST" && urlPath === "/api/price") {
      handlePricePost(req, res);
      return;
    }
    if (urlPath === "/") urlPath = "/index.html";
    const file = path.resolve(root, "." + urlPath);
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(403);
      res.end("no");
      return;
    }
    fs.readFile(file, function (err, data) {
      if (err) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
}

if (require.main === module) {
  const port = Number(process.argv[2] || 8737);
  createServer().listen(port, "127.0.0.1", function () {
    console.log("http://127.0.0.1:" + port + "/");
  });
}

module.exports = { applyMemberPriceText: applyMemberPriceText };