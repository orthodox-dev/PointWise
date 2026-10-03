# PointWise

Local catalog of the June 2026 US product price list. It reads `data/products.json`, which was extracted from `data/pricelist-en-US-2026-06.pdf`. It does not open Melaleuca, scrape the site, or place an order.

## Open it

From this folder:

```
node server.js 8737
```

Then open http://127.0.0.1:8737/

If that port is taken, pass another free port that is not 4000, 5173, or 5190.

## What the page does

Search sits on top. Categories are the left rail (they wrap into chips on a narrow window). The table sorts by member dollars per point by default: member price divided by points. Rows with 0 points stay at the bottom of that sort.

A star on the row saves a favorite. It is the text color until saved, then leaf green. It is not amber. Amber stays only for items already in the cart. The Favorites chip at the top of the category rail shows only saved items. If none are saved, that view says so in one sentence. Favorites are stored in this browser under the item number and stay when `products.json` is replaced, then reconcile on load (keep ids still in the list, drop the rest, show current points and prices).

Add puts a row in the cart. Quantity and remove are on the row and in the cart. The cart point total is live. The track is labeled 35 Minimum order, 39 Half shipping, and 44 Free shipping. Met marks are leaf green. The next unmet mark is named in words and is not amber. Amber is only for rows already in the cart.

## Data

905 product rows. Each row has a name, non-member price, member price, points, and a category taken from the PDF headings. Item numbers are stored because the PDF prints them. No row was invented. 55 rows print 0 points.

## Not in this build

See LOG.md. Monthly point recommendations, viewing a checkout cart on the site, and any website integration are notes only. Favorites shipped in their own phase. Replacing the product list is a later phase and is not built.

## Later: replace the product list (not built)

Do not scrape the site for this. When a new catalog exists, replace `data/products.json` (same `products` shape and stable `item` ids), then reload. The favorites reconcile keeps an id that is still in the list and shows that item's new points and prices. It drops ids that are gone. Do not reset the favorites key when the file changes. Producing that file from a scrape or an API is a later phase and is not built.



## Cart desk

From the catalog header, open Cart desk, or go to http://127.0.0.1:8737/cart.html while `node server.js 8737` is running. Do not deploy. Preview stays node server.js 8737.

The desk searches the same list and splits the cart. Counts are paid with their own dollars. Only those points move 35 Minimum order, 39 Half shipping, and 44 Free shipping. Covered is paid with Melaleuca points or free dollars, and those points do not move the marks. The catalog cart still shows the full point total.

A member price can be corrected on the desk. The correction is kept in `pointwise.priceOverrides.v1`. When the local server accepts it, the same price is written to that one product in `data/products.json`.

Producing a new products.json from a scrape or an API is still not built.

A future list update must keep stable item ids, must not clear pointwise.cart.v1, pointwise.favorites.v1, or pointwise.priceOverrides.v1, and must merge or reapply price overrides after replace.


## Favorite lists and charts

The catalog can hold more than one titled favorite list. The active list is what the star and the filter use. Open Charts from the catalog header or from the cart desk. Charts are a separate page: counts points over time, points by category, and member dollars. Do not deploy. Preview remains node server.js 8737.

Producing a new products.json from a scrape or an API is still not built.

A future products.json replace must keep stable item ids and must not clear pointwise.favoriteLists.v1, pointwise.favorites.v1, pointwise.cart.v1, pointwise.priceOverrides.v1, or pointwise.cartHistory.v1.
