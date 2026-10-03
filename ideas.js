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

  function selectedLines() {
    const names = selectedNames();
    if (!window.PointwiseCatalog) return names;
    const lines = {};
    state.products.forEach(function (product) {
      const place = window.PointwiseCatalog.place(product.category);
      if (!place || names.indexOf(place.primary) < 0) return;
      lines[product.category] = true;
    });
    return Object.keys(lines);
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

  function favoriteIds() {
    try {
      const raw = JSON.parse(localStorage.getItem("pointwise.favoriteLists.v1") || "null");
      if (!raw || !Array.isArray(raw.lists) || !raw.lists.length) return [];
      let list = raw.lists[0];
      for (let i = 0; i < raw.lists.length; i++) {
        if (raw.lists[i] && raw.lists[i].id === raw.activeId) list = raw.lists[i];
      }
      return Array.isArray(list.items) ? list.items.map(String) : [];
    } catch (err) {
      return [];
    }
  }

  function pullOn() {
    const box = document.getElementById("pull-recommended");
    return !box || box.checked;
  }

  function suggestionOptions() {
    if (!pullOn()) return { shuffle: true };
    let history = [];
    if (window.PointwiseHistory) history = window.PointwiseHistory.read(localStorage);
    let cart = {};
    try {
      cart = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
    } catch (err) {
      cart = {};
    }
    const favs = favoriteIds();
    return {
      pull: true,
      favoriteItems: favs,
      weights: window.PointwiseIdeas.categorySignals(state.products, cart, favs, history)
    };
  }

  function runPlans() {
    return window.PointwiseIdeas.plans(state.products, selectedLines(), state.mark, suggestionOptions());
  }

  function showResult(result, which) {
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
    if (result.shuffled) {
      state.carts = result.carts;
      state.shuffleAt = 0;
      showCart(result.carts[0], which === "shuffle" ? "Another mix." : "A new mix.");
      return;
    }
    state.carts = result.carts;
    if (which === "shuffle") {
      if (result.carts.length < 2) {
        state.shuffleAt = 0;
        showCart(result.carts[0], "Only one mix reaches " + state.mark + ".");
        return;
      }
      state.shuffleAt = (state.shuffleAt % (result.carts.length - 1)) + 1;
      showCart(result.carts[state.shuffleAt], "Another mix that still reaches " + state.mark + ".");
      return;
    }
    state.shuffleAt = 0;
    showCart(result.carts[0], "");
  }

  document.getElementById("recommend").addEventListener("click", function () {
    showResult(runPlans(), "recommend");
  });

  document.getElementById("shuffle").addEventListener("click", function () {
    showResult(runPlans(), "shuffle");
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
    const names = window.PointwiseCatalog ? window.PointwiseCatalog.PRIMARIES.slice() : [];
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