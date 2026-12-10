# PointWise

PointWise is a local catalog and cart for planning orders around points. It uses the June 2026 Melaleuca US Product Price List. It runs on your own computer in the browser and stores your cart and favorites in that browser.

> **Unofficial.** PointWise is a personal tool. It is not affiliated with, endorsed by, or connected to Melaleuca. It does not open the Melaleuca website, scrape it, sign in to an account, or place orders.

## Built with Grok

PointWise is built iteratively with Grok Build (CLI + editor) and Cursor. I plan in markdown first, then let the agent implement, test, and refine.

**How I plan**

- Write what the app should do, how to run it, and what is not built yet in markdown before changing code.
- Log each build step as it happens.

**Markdown files in this repo**

- `START_HERE.md`: the brief for a new session: how to run it, what each page does, the data, and what is not built.
- `LOG.md`: the append-only build log.
- `README.md`: features, setup, and the update history.

**How the work moves**

- Develop on `bot-pointwise`, check it locally, then fast-forward `main`, which the live site deploys from.

**Agent routing**

- A primary Grok Bot routes work to specialist bots: `coder-v1` for code, `astro-review` for the review pass before a commit, `ui-taste` for UI advice, and `ticket-router` for tickets.

## Update history

Newest first. Each entry is one commit on `main` (date and short hash). The full build notes are in [LOG.md](LOG.md).

- **2026-10-02 · `f2e6e68`** — Phone layout: a bottom page bar and a collapsed points key, so the catalog, cart bar, and charts fit a phone.
- **2026-10-02 · `52de583`** — Eight primary categories (Supplements, Cleaning and Laundry, Personal Care, Beauty, Healthy Food and Drinks, Medicines and Treatments, Home Fragrance, Essential Oils) with a Refine view for topics and line names.
- **2026-10-02 · `27e0ebc`** — Fix: package deals nest under the single item they include (143 nested on the June 2026 list, 80 left as their own rows).
- **2026-10-02 · `d2e059e`** — Ideas can pull recommended items from your favorites.
- **2026-10-02 · `56917f4`** — Friendlier charts and category-weighted suggestions.
- **2026-10-02 · `eb36853`** — Ideas page: suggest a cart from chosen categories that reaches 35, 39, or 44, with Shuffle and Add these.
- **2026-10-02 · `0d14a90`** — Compact catalog layout.
- **2026-10-02 · `1086c47`** — Compared phone layouts and grouped bundle items.
- **2026-10-02 · `e930eb0`** — Fix: the catalog fits on a phone (under 800px).
- **2026-10-02 · `4756347`** — Catalog, Cart desk, and Charts as one row of page pills; "cheapest on a mark" targets each point mark.
- **2026-10-02 · `6d05d9c`** — Titled favorite lists and the Charts page (points over time, points by category, member dollars).
- **2026-10-02 · `b671197`** — Cart desk: split cart dollars that count toward 35 / 39 / 44 from dollars that don't, plus member price corrections.
- **2026-10-02 · `42accfb`** — Favorites, keyed by item number, kept across product-list updates.
- **2026-10-02 · `cf9e9b2`** — Saved the June 2026 price list PDF in `data/`.
- **2026-10-02 · `e54536d`** — First build: catalog of 905 products from the June 2026 price list, with search, sort, and a cart with point marks.
## Features

PointWise has four pages, linked from the header (or the bottom bar on a phone): **Catalog**, **Cart desk**, **Ideas**, and **Charts**.

### Catalog (`index.html`)

- Search by name, item number, or category.
- Browse by category in the left rail (chips on a narrow window). The price-list categories are grouped into eight primary categories: Supplements, Cleaning and Laundry, Personal Care, Beauty, Healthy Food and Drinks, Medicines and Treatments, Home Fragrance, and Essential Oils.
- Sort by best member dollars per point (the default), name, non-member price, member price, or points. Rows with 0 points stay at the bottom of the dollars-per-point sort.
- Package deals (names with "N-Pack", "Bundle", or "Includes") are nested under the single item they include, so you can compare them. On the June 2026 list, 143 deals are nested this way and 80 stay as their own rows.
- Star a product to save it to a favorite list. You can keep more than one titled favorite list (for example, for yourself, a spouse, or a parent) and switch between them.
- Add products to a cart. The cart keeps a running point total and shows a track with three marks: **35** Minimum order, **39** Half shipping, and **44** Free shipping.

### Cart desk (`cart.html`)

- Split the cart into two lanes: **Counts**, paid with your own dollars, whose points move the 35 / 39 / 44 marks, and **Covered**, paid with Melaleuca points or free dollars, whose points do not.
- The desk suggests a Counts set: the smallest set of whole lines that reaches the highest mark the whole cart can reach. **Restore suggestion** puts that split back.
- Pick a mark to put the lowest-dollar whole lines that reach it into Counts, or see how many points are still short.
- Correct a member price by clicking it. The correction is saved in the browser and, when the local server accepts it, written to that one product in `data/products.json`.

### Ideas (`ideas.html`)

- Choose categories, then use **Recommend** to build one whole-line cart that reaches 35, 39, or 44. It prefers the lowest member dollars, then the least leftover points, then the best points per member dollar, and it skips 0-point rows.
- **Shuffle** shows a different valid mix, or says when only one mix exists.
- Nothing is added to your cart until you press **Add these**.

### Charts (`charts.html`)

- Points over time, drawn from saved cart snapshots, with the 35 / 39 / 44 marks.
- Points by category for the current cart, showing Counts versus Covered.
- Member dollars.
- The charts are drawn with plain inline graphics, with no chart library.

## Tech stack

- Plain HTML, CSS, and JavaScript in the browser. No framework and no build step.
- A small Node.js server (`server.js`) that uses only Node's built-in modules (`http`, `fs`, `path`). There is no `package.json` and nothing to install with npm.
- Browser `localStorage` for the cart, favorite lists, price corrections, cart lanes, and cart history.
- Node.js test scripts for the core logic.

## Run locally

You need [Node.js](https://nodejs.org/).

From the repository folder:

```
node server.js 8737
```

Then open http://127.0.0.1:8737/ in your browser.

The server listens on `127.0.0.1` only, so it is not reachable from other devices. If no port is given, it uses 8737. If 8737 is taken, pass another free port.

Pages:

- Catalog: http://127.0.0.1:8737/
- Cart desk: http://127.0.0.1:8737/cart.html
- Ideas: http://127.0.0.1:8737/ideas.html
- Charts: http://127.0.0.1:8737/charts.html

### Tests

```
node test-cart-split.js
node test-catalog-groups.js
node test-categories.js
node test-favorite-lists.js
node test-ideas.js
```

## Project structure

```
PointWise/
├── index.html            Catalog page
├── cart.html             Cart desk page
├── ideas.html            Ideas page
├── charts.html           Charts page
├── styles.css            Styles for all pages
├── app.js                Catalog page logic
├── cart.js               Cart desk page logic
├── ideas.js              Ideas page logic
├── charts.js             Charts page logic
├── categories.js         Maps price-list categories to eight primary categories
├── catalog-groups.js     Nests package deals under the single items they include
├── cart-split.js         Splits the cart into Counts and Covered against 35 / 39 / 44
├── ideas-engine.js       Builds recommended carts for Ideas
├── favorite-lists.js     Titled favorite lists
├── price-overrides.js    Member price corrections
├── cart-history.js       Cart snapshots for Charts and cart lanes
├── server.js             Local static server and POST /api/price
├── data/
│   ├── products.json     905 products extracted from the price list
│   └── pricelist-en-US-2026-06.pdf   The source price list
├── test-*.js             Tests for the core logic
├── START_HERE.md         Notes for picking up the project
└── LOG.md                Build log and future ideas
```

## Data source

The product data comes from the published Melaleuca US Product Price List for June 2026:

https://cdnsc1.melaleuca.com/na/documents/help-center/price-list/pricelist--en-US.pdf

The PDF is saved in the repo as `data/pricelist-en-US-2026-06.pdf`. From it, 905 product rows were extracted into `data/products.json`. Each row has an item number, product name, non-member price, member price, points, and the category from the PDF's headings. No rows were added by hand. 55 rows show 0 points, which is what the PDF prints.

The data is a snapshot of that edition. Updating it from a newer price list is not built.

## Privacy

PointWise runs locally. Your cart, favorites, price corrections, and cart history are kept in your browser's `localStorage`. The only write the server makes is saving a member price correction to `data/products.json` when you edit a price on the Cart desk.

## Branches

- `main` is the stable branch.
- `bot-pointwise` is where development happens.