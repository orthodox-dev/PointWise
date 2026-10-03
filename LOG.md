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
