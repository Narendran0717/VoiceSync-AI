# Deployment and access

The public studio is https://voicesync-studio-ari.azuretang8192.chatgpt.site. Its audience is public, so anyone with the link can open the application without owner approval. Each browser processes its own project.

## Current architecture

- Build with npm ci and npm run build. The application serves dist at the origin root. The managed source repository tracks .openai/hosting.json. The portable backup excludes that binding. For a separate host, publish only dist.
- The builder fetches eight English files from a pinned repository revision and verifies SHA-256. Visitors load model parts of at most 12,000,000 bytes from the same site. No runtime dependency on Hugging Face CORS or third-party script CDNs.
- Serve JavaScript modules as JavaScript and .wasm as application/wasm. Preserve byte contents and binary URLs. A custom CSP must allow same-origin scripts, WASM compilation, same-origin fetch, workers from self and blob, blob media and React styles. Avoid rewriting absent binaries to index.html. CPU WASM uses one thread without SharedArrayBuffer, COOP or COEP.
- Preserve the public audience on releases. Confirm that the signed-out URL loads the current production assets.
- Verify after changes using TEST_RESULTS.md. Keep the previous working deployment until a replacement is confirmed. Revert to a prior verified version if needed.

## Alternatives checked 15 December 2026

[Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/) list 25 MiB per asset and 500 monthly builds on Free. [Static requests](https://developers.cloudflare.com/pages/functions/pricing/) are free and unlimited for assets served without Functions. These are Pages terms, not a promise about managed Sites. Independent Pages deployment needs account access and separate private access controls. [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) has a soft 100 GB monthly bandwidth limit. At 146 MB per cold model load plus the runtime, bandwidth matters. Neither alternative was deployed.

Managed hosting was selected because private access and a verified release path were available. No external inference bill, API key, app generation counter or fixed video duration. Hosting availability, access policies, storage quotas, bandwidth, third-party licensing and future free terms are outside the application's control.
