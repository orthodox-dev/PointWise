# LOG

## 2026-10-02

Built PointWise as a local catalog from the published June 2026 US product price list PDF only.

URL used: https://cdnsc1.melaleuca.com/na/documents/help-center/price-list/pricelist--en-US.pdf

Saved the file as `data/pricelist-en-US-2026-06.pdf` (1,098,938 bytes).

Extracted 905 rows into `data/products.json`.

Fields read from the PDF:

- item number
- product name
- non-member price
- member price
- points
- category, from the green section headings

No requested column was missing. Every row has a name, both prices, a points number, and a category. 55 rows print 0 points (pumps, bottles, samples, brushes, and similar accessories). Those zeros are what the PDF prints. Item 63931 prints member price and points in one cell (`$239.39` and `106`); both were kept. The SplasH2O heading prints the `2` on its own line between H and O; the category is stored as SplasH2O.

The page does not call Melaleuca and does not place orders.

## Future ideas (not built)

- Viewing someone's checkout cart on the site
- Recommendations based on point values for the current month
- Direct website integration

## Favorites

Scope: a user can mark products as favorites in this browser. The choice persists in localStorage and is keyed by the stable item number (`item` in `data/products.json`), not by row index or name. Replacing the product list later must not wipe favorites.

What shipped: a star on each row (text color, leaf green only when that item is a favorite) and a Favorites chip at the top of the category rail that shows only favorites. The empty favorites view is one sentence. Cart math, the 35 / 39 / 44 marks, and the default sort (best member dollars per point) are unchanged.

On load, favorites reconcile against the current list. A favorite whose item number is still present stays, and the row shows that item's current points and prices from the file. A favorite id that is no longer in the list is dropped. Favorites are not cleared just because `products.json` changed.

## Later: replace the product list (not built)

This phase does not scrape Melaleuca and does not add an API.

When a newer catalog is ready:

1. Replace `data/products.json` with the new list. Keep the same shape: a `products` array whose rows use a stable `item` id, plus name, non-member price, member price, points, category, and section.
2. Reload the page. The reconcile already in the app keeps favorite ids that still exist and drops ids that do not. Do not clear the `pointwise.favorites.v1` localStorage key when the file changes.
3. Points and prices for a kept favorite come from the new file. The app does not store a price snapshot with the favorite.

How that file is produced (a future scrape or an API) is a separate phase and is not built here.


## Cart desk

Scope: a second page, `cart.html`, linked from the catalog header as Cart desk. Search, price write-back, and counts versus covered. The catalog stays usable. Its sticky cart still totals every point in `pointwise.cart.v1`. The desk is where a point either counts toward 35, 39, and 44 or does not. No deploy.

What shipped:

- One search field on the desk: "Find it while you're on the site". It matches a name or item number from `data/products.json`. Add stores quantity on `pointwise.cart.v1`. Enter adds the only visible match.
- Click a member price, type, then Enter or blur saves. Escape cancels. A finite price of 0 or more that differs from the file is stored in `pointwise.priceOverrides.v1` and posted to `POST /api/price` on this page's port. The server binds 127.0.0.1 only and replaces that one `memberPrice` in `data/products.json` without rewriting the other rows. If the post fails, the override stays and the page says the list file was not written. If it succeeds, the page says the list was updated. On every load, an override wins until the file price equals it, then that override is dropped. Points stay as stored.
- Counts is the smallest set of whole lines that reaches the highest of 35, 39, and 44 the whole cart can reach. Tie breaks are least leftover points, then best points per member dollar, then fewest lines. A 0-point line cannot fill a target. Under 35, every line stays in Counts and nothing is Covered. The track on this page uses Counts points only. Moving a line does not reshuffle the others. Restore suggestion puts that split back.

Producing a new products.json from a scrape or an API is still not built. Do not deploy. Preview stays node server.js 8737.

A future list update must keep stable item ids, must not clear pointwise.cart.v1, pointwise.favorites.v1, or pointwise.priceOverrides.v1, and must merge or reapply price overrides after replace.


## Favorite lists

Scope: more than one titled list of item numbers. A person might keep a list for themselves, a spouse, or a parent. Stars on the catalog still toggle only the active list. The Favorites chip shows that list's title once you are looking at it, and filters to it. Switching a list shows its saved rows immediately.

Storage is `pointwise.favoriteLists.v1`: `{ activeId, lists: [{ id, title, items }] }`. On the first load, if that key is missing, one list titled Favorites is created from `pointwise.favorites.v1`. That older key is kept equal to the active list so earlier code still sees it. Item numbers that are no longer in the product file are dropped from every list, and storage is rewritten only when something was dropped. Prices and points still come from the current row.

## Cart charts

Scope: `charts.html`, linked from the catalog header and from the cart desk. The charts are not inside the cart desk columns. History is `pointwise.cartHistory.v1`, up to 60 points of `{ t, countsPoints, coveredPoints, countsDollars }`. A new point is stored when the desk loads and when quantity, lane, or price changes there, and when the catalog changes a quantity. The same three numbers are not stored twice in a row. The desk also remembers which lane each cart item is in under `pointwise.cartLanes.v1` so the category chart can show counts versus covered. Counts means dollars that move the marks. Covered means Melaleuca points or free dollars that do not.

The page draws three inline pictures, with no chart library. Points over time is a line of counts points, with marks at 35 Minimum order, 39 Half shipping, and 44 Free shipping. One snapshot is said in one sentence and the current counts total is still shown against those marks. Category bars are points in the current cart only. Member-dollar bars are labeled as dollars, not points. An empty cart is one sentence.

Producing a new products.json from a scrape or an API is still not built. Do not deploy. Preview remains node server.js 8737.

A future products.json replace must keep stable item ids and must not clear pointwise.favoriteLists.v1, pointwise.favorites.v1, pointwise.cart.v1, pointwise.priceOverrides.v1, or pointwise.cartHistory.v1.

## Pages, mark targets, phone

Catalog, Cart desk, and Charts are one pill row. Cheapest on a mark puts the lowest-dollar whole lines that reach it in Counts, or says how many points are still short. Charts share one board of white cards. Under 800px the name, pills, chips, product blocks, cart bar, and chart cards fit a phone.


## Package deals in the catalog

A row is a package deal only if its name matches /\d+-Pack/ OR /\bBundle\b/ OR /Includes/ (Save an additional often accompanies these; it is not enough by itself).

A single item stays one top row. A package deal nests under each distinct single it names. Before compare, names are normalized, then a trailing parenthetical size and a trailing save-an-additional clause are dropped. The deal stem (before 2-Pack, Bundle, or Includes) must equal that single's core name, or an Includes fragment must equal it, be a word-boundary prefix of it, or be a word-boundary suffix of a longer branded name. A prefix or suffix shared by several singles is used only when a variant word in the deal (Women, Men, 50+, Prenatal, Kids) picks one. Cores shorter than 4 characters do not match, and two item numbers with the same core are not guessed. The longest name wins a span, so a shorter name inside an already matched longer name does not also take the deal. A deal that matches nobody stays on top. The same deal may sit under each different item it includes.

Collapsed row shows the single item's points and member price. Expanded deals show their own points, prices, and their own item numbers. Cart and favorites still key off item number.

On the June 2026 list this nests 143 package deals and leaves 80 package deals as their own rows. The other rows are single items.

## Ideas

`ideas.html` is a fourth page pill, not part of the cart desk. Category chips are the eight primaries. The price-list line name stays on each product. Refine, closed until opened, lists topics for the selected primary and then those line names. Charts and the cart desk use the same eight. Recommend builds one whole-line preview that reaches 35, 39, or 44. It prefers the lowest member dollars, then the least leftover points, then the best points per member dollar, and it skips 0-point rows. Shuffle shows a different valid mix, or says when only one mix exists. Nothing is written to `pointwise.cart.v1` until Add these, which adds those quantities onto the cart already there.

## Future phase: refresh the product list from the site (not built, 2026-10-02)

Research only. Nothing was downloaded in bulk, and no product API was called.

The public pages do not embed the catalog. sitemap.xml is an empty url set. robots.txt returns 404. The storefront loads JSON from https://depus-api.melaleuca.com. The script names category search, product-store search, and a top-products search. Product pages are /products/{id}. Member price is gated by a member-pricing flag (preferred price versus regular price). A signed-out page sets IsSignedIn to false. Product images are CDN addresses on each product record at cdnsc1.melaleuca.com, sized through the site's image tool. They are not a separate icon sheet, and the address is not guessable without the product id. Cloudflare sits in front of the site.

A later refresh would be one signed-in read, only if that API returns the whole list. That was not confirmed. Do not walk page by page. Replacing data/products.json stays a later phase and must keep stable item ids. Do not clear favorite lists, the cart, price overrides, or cart history.

## Future phase: live cart snapshot (not built, 2026-10-02)

Research and planning only. Do not sign into a personal Melaleuca account and do not read anyone's cart.

Goal: someone already signed in on their own account could give PointWise a snapshot of the active cart. PointWise runs the cart-desk split on that snapshot and shows which lines to pay in cash and which to pay with reward points, so the cash lines still reach 35 minimum order, 39 half shipping, and 44 free shipping.

How a later pass might read the cart:
- The public pages do not embed a cart. The same signed-in API host above is where the site asks for account data. The script also names shopping-list products, backup-order products, and recently purchased products. None of those was called.
- Watch the single cart request the site already makes after the member signs in themselves. Do not crawl the catalog to rebuild the cart.
- Each line needs an item number, name, quantity, member price, points, and whether it is paid with the member's own dollars or with reward points. Only own-dollar lines move 35, 39, and 44.

What the screen would do:
- Feed that snapshot into the existing cart desk. Do not write anything back to the Melaleuca cart.
- Say the next unmet mark in one sentence.
- Suggest reward points on the highest member dollars per point, and cash on the cheapest, and stop if cash points would fall under 35.
