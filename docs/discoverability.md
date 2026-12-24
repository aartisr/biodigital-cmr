# Discoverability and attribution

## What this repository publishes

The homepage includes a readable initial-HTML summary and links to three standalone, crawlable research guides. The browser app replaces that summary when JavaScript loads. These guides explain the five-step case journey, distinguish EMIDEC source data from schematic and simulated output, and define QSRE's current scope and validation gap. They link to the app, the research manuscript, the EMIDEC dataset and paper, and each other.

`scripts/generate-discoverability.mjs` generates the guides, `public/sitemap.xml`, `public/robots.txt`, and `public/llms.txt` from one configuration in `scripts/discoverability.config.mjs`. The build runs it automatically. Each guide has its own title, description, canonical URL, social metadata, and factual Article JSON-LD. The homepage has WebSite, SoftwareApplication, and Person JSON-LD and a share image. Aarti S Ravikumar is credited as creator with a link to <https://ai-aarti.com>. EMIDEC's investigators remain credited for the dataset; project authorship is not dataset authorship.

Vercel marks the raw `/emidec/` data files `noindex, nofollow` through an HTTP header. The useful public entry points are the case browser and explanatory pages, not standalone NIfTI downloads. This header is an indexing instruction, not access control or a substitute for dataset-use review.

The structured data describes research and education software. Do not add clinical efficacy claims, ratings, review stars, fake FAQ markup, or patient-specific claims without evidence. The guide text is intentionally useful to a reader without visiting the app.

The repository also contains a [live GitHub Pages orientation guide](https://aartisr.github.io/biodigital-cmr/) sourced from `/pages` and a [live GitHub Wiki](https://github.com/aartisr/biodigital-cmr/wiki) sourced from `/wiki`. Each page links prominently to `https://bdcmr.ai-aarti.com/`. The Pages guide has its own canonical URL because it is a distinct orientation page; the main site remains the destination for the interactive experience and current manuscript. The Pages workflow deploys `/pages` after a push to `main`. Wiki publication uses GitHub's separate Wiki Git repository: changes in `/wiki` must also be committed and pushed to that repository.

## Reuse and deployment

The default canonical origin is `https://bdcmr.ai-aarti.com`. To build for a different verified HTTPS origin:

```bash
SITE_ORIGIN=https://your-domain.example npm run build
```

The same origin is used for the generated guides and sitemap and substituted into the built homepage metadata. `SITE_ORIGIN` must be an HTTPS origin without a path. When adapting the generator for another research site, edit the config **and the guide content**; verify every dataset, feature, creator, and safety claim. The generated files are committed for the default origin so a static deployment can serve them without a build-time content service.

After deployment, verify that `/`, `/learn/index.html`, `/learn/source-vs-model.html`, `/learn/qsre.html`, `/robots.txt`, `/sitemap.xml`, and `/llms.txt` return the intended content and canonical host over HTTPS. Check the generated HTML source, not only the JavaScript-rendered screen. Both the main site and GitHub Pages were reachable during the IndexNow submission; search indexing remains a separate engine decision.

## Search and answer-engine operations

1. Verify the property in Google Search Console and Bing Webmaster Tools. Submit the sitemap and inspect the canonical URLs. This requires site-owner access; the repository cannot complete verification itself.
2. Check indexing, crawl errors, snippets, and queries after deployment. Fix real access and content issues. Do not fabricate `lastmod` timestamps or bulk-submit unchanged URLs.
3. Link to the guides from the public project site, the author's site, and relevant genuine research references where appropriate. The homepage already links to them.
4. Validate the JSON-LD against the rendered page and use rich-result tests only for supported types. No rich display is guaranteed.
5. Revisit the guides whenever the software, dataset access terms, or evidence changes. Keep the manuscript and public summary aligned.
6. After changing an indexable page, use the IndexNow workflow below to notify participating engines. Do not repeatedly submit unchanged pages.

### IndexNow submission

The main-site key file is in `public/`; the GitHub Pages key file is in `pages/`. Each host has its own key and `keyLocation` in `scripts/indexnow.config.json`. The Pages key is scoped to `/biodigital-cmr/` on the shared `aartisr.github.io` host. The reusable script reads each site's sitemap, rejects URLs outside that key's host and path, checks that the deployed key file and pages are live, and sends one batch per site to `https://api.indexnow.org/indexnow`.

```bash
npm run submit:indexnow -- --dry-run
npm run submit:indexnow
# Or just one site after its deployment:
npm run submit:indexnow -- --site=pages
```

For another site, pass `--config=path/to/config.json` with its own sitemap, publicly hosted key file, and HTTPS key location. Do not submit GitHub Wiki pages: they are on `github.com`, whose IndexNow verification file this project cannot control. A response of 200 means URLs were received; 202 means key validation is pending. Neither guarantees crawling or indexing. See the [IndexNow protocol](https://www.indexnow.org/documentation) and [FAQ](https://www.indexnow.org/faq).

On 2026-12-23, the script verified both deployed key files and all six submitted URLs. The global endpoint returned HTTP 202 for the five main-site URLs and HTTP 202 for the GitHub Pages URL. Check Bing Webmaster Tools for later key-validation and crawl status; do not infer indexing from these receipts.

Google's [AI optimization guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) says foundational search practices and original, helpful content matter for AI search; it does not require `llms.txt` or special AI markup. Bing's [webmaster guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a) emphasize crawlable links, canonical sitemaps, accurate metadata, and content quality for search and grounding. `llms.txt` is a convenience navigation file for systems that choose to read it, not an indexing guarantee.

No repository change can guarantee rankings, citations, virality, or a particular AI answer. The goal here is accurate, accessible, citable public material and a measurable way to improve it.
