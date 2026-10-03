(function () {
  const CART_KEY = "pointwise.cart.v1";
  const chipsEl = document.getElementById("chips");
  const statusEl = document.getElementById("idea-status");
  const totalEl = document.getElementById("idea-total");
  const linesEl = document.getElementById("idea-lines");
  const addBtn = document.getElementById("add-these");
  const state = {
    products: [],
    selected: {},
    mark: 35,
    carts: [],
    shuffleAt: 0,
    preview: null
  };

  function money(n) {
    return Number(n).toLocaleString("en-US", { style: "currency", currency: "USD" });
  }

  function selectedNames() {
    return Object.keys(state.selected).filter(function (name) { return state.selected[name]; });
  }

  function clearPreview() {
    state.preview = null;
    state.carts = [];
    state.shuffleAt = 0;
    linesEl.replaceChildren();
    totalEl.textContent = "";
    addBtn.hidden = true;
  }

  function showCart(cart, note) {
    state.preview = cart.lines;
    statusEl.textContent = note || "";
    const points = cart.points;
    const met = points >= state.mark;
    totalEl.textContent = points + " of " + state.mark + " points. " + money(cart.dollars) + " member. " + (met ? "Mark met." : "");
    const frag = document.createDocumentFragment();
    cart.lines.forEach(function (line) {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.className = "idea-name";
      name.textContent = line.name;
      const price = document.createElement("span");
      price.className = "idea-price";
      price.textContent = money(line.memberPrice);
      const pts = document.createElement("span");
      pts.className = "idea-pts";
      pts.textContent = line.points + " pts";
      li.append(name, price, pts);
      frag.append(li);
    });
    linesEl.replaceChildren(frag);
    addBtn.hidden = false;
  }

  function runPlans() {
    return window.PointwiseIdeas.plans(state.products, selectedNames(), state.mark);
  }

  document.getElementById("recommend").addEventListener("click", function () {
    const result = runPlans();
    if (!result.ok && result.reason === "empty") {
      clearPreview();
      statusEl.textContent = "Pick at least one category.";
      return;
    }
    if (!result.ok && result.reason === "short") {
      clearPreview();
      statusEl.textContent = "These categories are " + result.short + " points short of " + state.mark + ".";
      return;
    }
    state.carts = result.carts;
    state.shuffleAt = 0;
    showCart(result.carts[0], "");
  });

  document.getElementById("shuffle").addEventListener("click", function () {
    const result = runPlans();
    if (!result.ok && result.reason === "empty") {
      clearPreview();
      statusEl.textContent = "Pick at least one category.";
      return;
    }
    if (!result.ok && result.reason === "short") {
      clearPreview();
      statusEl.textContent = "These categories are " + result.short + " points short of " + state.mark + ".";
      return;
    }
    if (result.carts.length < 2) {
      state.carts = result.carts;
      state.shuffleAt = 0;
      showCart(result.carts[0], "Only one mix reaches " + state.mark + ".");
      return;
    }
    state.carts = result.carts;
    state.shuffleAt = (state.shuffleAt % (result.carts.length - 1)) + 1;
    showCart(result.carts[state.shuffleAt], "Another mix that still reaches " + state.mark + ".");
  });

  addBtn.addEventListener("click", function () {
    if (!state.preview) return;
    let existing = {};
    try {
      existing = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
    } catch (err) {
      existing = {};
    }
    const merged = window.PointwiseIdeas.mergeCart(existing, state.preview);
    localStorage.setItem(CART_KEY, JSON.stringify(merged));
    statusEl.textContent = "Added these to the cart. Other lines were kept.";
  });

  document.querySelectorAll("input[name=mark]").forEach(function (input) {
    input.addEventListener("change", function () {
      if (!input.checked) return;
      state.mark = Number(input.value);
      clearPreview();
      statusEl.textContent = "";
    });
  });

  function renderChips() {
    const names = [];
    const seen = {};
    state.products.forEach(function (product) {
      if (!product.category || seen[product.category]) return;
      seen[product.category] = true;
      names.push(product.category);
    });
    names.sort(function (a, b) { return a.localeCompare(b); });
    const frag = document.createDocumentFragment();
    names.forEach(function (name) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "idea-chip" + (state.selected[name] ? " on" : "");
      btn.textContent = name;
      btn.setAttribute("aria-pressed", state.selected[name] ? "true" : "false");
      btn.addEventListener("click", function () {
        state.selected[name] = !state.selected[name];
        clearPreview();
        statusEl.textContent = "";
        renderChips();
      });
      frag.append(btn);
    });
    chipsEl.replaceChildren(frag);
  }

  fetch("data/products.json")
    .then(function (res) {
      if (!res.ok) throw new Error("Could not load products.json");
      return res.json();
    })
    .then(function (data) {
      state.products = data.products || [];
      if (window.PointwisePrices) {
        const loaded = PointwisePrices.load(localStorage);
        PointwisePrices.apply(state.products, loaded);
      }
      renderChips();
    })
    .catch(function (err) {
      statusEl.textContent = err.message;
    });
})();