# Smart Restaurant POS

## Deploy to Cloudflare Pages

1. Sign in to Cloudflare and open **Workers & Pages**.
2. Create a Pages application and connect the GitHub repository
   `Dangkhai675/ReactNative24cntt1a`.
3. Select production branch `dkhai`.
4. Set the project root to `restaurant-pos`.
5. Set the build command to `npm run build` and the output directory to `dist`.
6. Deploy. Cloudflare will provide a public `*.pages.dev` URL and build again
   whenever new code is pushed to the selected branch.

The site is a static demo. POS data is stored in each visitor's browser and
does not synchronize between devices; do not use it as a shared production POS
or store real customer/payment data in it.
