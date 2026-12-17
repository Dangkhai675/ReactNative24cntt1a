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

The site is a static demo. POS data is stored in each visitor's browser and
does not synchronize between devices; do not use it as a shared production POS
or store real customer/payment data in it.
