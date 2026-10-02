# LOG

## 2026-10-02

Built PointWise as a local catalog from the published June 2026 US product price list PDF only.

URL used: https://cdnsc1.melaleuca.com/na/documents/help-center/price-list/pricelist--en-US.pdf

Extracted 905 rows into `data/products.json`.

Fields read from the PDF:

- item number
- product name
- non-member price
- member price
- points
- category, from the green section headings

No requested column was missing. Every row has a name, both prices, a points number, and a category. 55 rows print 0 points (pumps, bottles, samples, brushes, and similar accessories). Those zeros are what the PDF prints. Item 63931 prints member price and points in one cell (`$239.39` and `106`); both were kept. The SplasH2O heading prints the `2` on its own line between H and O; the category is stored as SplasH2O.

The original PDF file is not in this folder. This PC's download of that URL was blocked by a Cloudflare challenge. The row extract still came from that file.

The page does not call Melaleuca and does not place orders.

## Future ideas (not built)

- Viewing someone's checkout cart on the site
- Marking favorites
- Recommendations based on point values for the current month
- Direct website integration