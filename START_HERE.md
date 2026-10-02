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

Add puts a row in the cart. Quantity and remove are on the row and in the cart. The cart point total is live. The track is labeled 35 Minimum order, 39 Half shipping, and 44 Free shipping. Met marks are leaf green. The next unmet mark is named in words and is not amber. Amber is only for rows already in the cart.

## Data

905 product rows. Each row has a name, non-member price, member price, points, and a category taken from the PDF headings. Item numbers are stored because the PDF prints them. No row was invented. 55 rows print 0 points.

## Not in this build

See LOG.md. Favorites, monthly point recommendations, viewing a checkout cart on the site, and any website integration are notes only.