# Smart Restaurant POS

## Deploy to GitHub Pages

1. In GitHub, open **Settings → Pages** for `Dangkhai675/ReactNative24cntt1a`.
2. Set **Build and deployment → Source** to **GitHub Actions**.
3. The workflow builds from branch `dkhai` and deploys the site to
   `https://dangkhai675.github.io/ReactNative24cntt1a/` whenever files in
   `restaurant-pos/` are pushed.

The workflow is in `.github/workflows/deploy-restaurant-pos.yml`. It builds
with `npm run build` and publishes `restaurant-pos/dist`.

Guests can order or book from the customer view. After staff sign in, the same
app provides tabs for customer, cashier/manager, and kitchen views.

## Project presentation demo

Open the deployed site at
`https://dangkhai675.github.io/ReactNative24cntt1a/`.

Staff portal: `https://dangkhai675.github.io/ReactNative24cntt1a/?admin=1`

Demo accounts:

| Role | Username | Password |
| --- | --- | --- |
| Cashier | `admin` | `admin123` |
| Manager (cashier + kitchen) | `manager` | `manager123` |
| Kitchen | `kitchen` | `bep123` |

Suggested presentation flow:

1. Open the customer view and the staff portal in separate tabs of the same
   browser profile.
2. Log in to the staff portal with a manager account.
3. In the customer tab, add a menu item to the cart and send it to the kitchen.
4. In the staff tab, open cashier to show the table/order, then kitchen to
   update its preparation status.
5. Return to cashier to show the updated order status.

The starter data includes 12 tables, sample menu items, bookings, invoices,
and kitchen tickets so dashboards are populated at first launch.

Operational data (tables, bookings, menu availability, kitchen orders, stock,
invoices, shifts, and restaurant settings) is stored in browser local storage
and synchronized between tabs of the same browser profile. Open the customer,
cashier, and kitchen views from the same browser profile to share updates.

Use Node.js 20.19+ or 22.12+. For local development, run `npm ci` and
`npm run dev` from this directory. Production build: `npm ci` followed by
`npm run build`.

This is a presentation demo, not a production POS: data does not synchronize
between devices or browser profiles, and client-side demo accounts are not
secure authentication. Connect a protected backend and shared database before
using it with real customers, staff accounts, or payment information.
