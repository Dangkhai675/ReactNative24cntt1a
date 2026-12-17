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

Operational data (tables, bookings, menu availability, kitchen orders, stock,
invoices, shifts, and restaurant settings) is stored in browser local storage
and synchronized between tabs of the same browser profile. Open the customer,
cashier, and kitchen views from the same browser profile to share updates.

This is still a static demo, not a production POS: data does not synchronize
between devices or browser profiles, and client-side demo accounts are not
secure authentication. Connect a protected backend and shared database before
using it with real customers, staff accounts, or payment information.
