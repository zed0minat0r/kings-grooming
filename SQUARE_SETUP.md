# Connecting the shop to Square (about 10 minutes)

The shop at /shop already builds the bag, checks every price on the server, and opens Square's own
checkout page. It only needs two values from the owner's Square account.

## 1. Get the two values from Square
1. Sign in at https://developer.squareup.com with the owner's Square login.
2. Applications > **+** > name it "Kings Website" > Save.
3. Switch the toggle at the top from Sandbox to **Production**.
4. **Credentials** > copy the **Production Access token**.
5. **Locations** (left menu) > copy the **Location ID** of the shop.

## 2. Paste them into Vercel
Vercel > project **kings-grooming** > Settings > Environment Variables > add, for Production:

| Name | Value |
|---|---|
| `SQUARE_ACCESS_TOKEN` | the Production access token |
| `SQUARE_LOCATION_ID` | the Location ID |

Optional:

| Name | Value |
|---|---|
| `SHIPPING_FEE_CENTS` | flat shipping per order in cents, e.g. `599` for $5.99 |
| `SALES_TAX_PERCENT` | e.g. `6`. Only charged on `TAXABLE_CATEGORIES` (default `Decals`; PA does not tax most clothing). Confirm with his accountant. |
| `SQUARE_ENV` | `sandbox` only when testing with a Sandbox token |
| `SUPPORT_EMAIL` | email shown to buyers on Square's checkout page for order questions |
| `SQUARE_WALLETS` | `off` to hide Apple Pay / Google Pay (on by default; falls back to card-only if the account cannot offer them) |

Then redeploy (Deployments > ... > Redeploy, or `npx vercel deploy --prod --yes`).

## 3. Check it
Open https://kings-grooming.vercel.app/api/square-status

- `"ok": true` with the location name = connected. Do one real $3 decal purchase and refund it.
- Anything else comes back with a `fix` line saying exactly what to change. The token is never shown.

## What happens on an order
- The customer pays on Square's checkout page, which asks for their shipping address.
- The order lands in the Square Dashboard under Orders with a `WEB-XXXXXXXX` reference and the color and size on each line.
- Afterwards the customer returns to /shop with a thank-you message and an empty bag.

## Not automatic yet
- Print-on-demand: Square does not send these orders to Printify. Until a Printify hand-off is built, place each print order by hand from the Square order.
- Changing prices or products means editing `shop/catalog.json` (the server reads prices from there).
