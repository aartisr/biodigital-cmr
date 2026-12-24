import { mkdir, writeFile } from 'node:fs/promises';
import { discovery } from './discoverability.config.mjs';

const parsed = new URL(discovery.origin);
if (parsed.protocol !== 'https:' || parsed.pathname !== '/' || parsed.search || parsed.hash) {
  throw new Error('SITE_ORIGIN must be an HTTPS origin without a path, query, or fragment.');
}
const origin = parsed.origin;
const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const pages = [
  {
    path: '/learn/index.html',
    title: 'How BD-CMR works: cardiac MRI to research simulation',
    description: 'A five-step guide to reading an EMIDEC MRI case and separating supplied annotations from schematic and simulated outputs.',
    heading: 'One case, five steps, three evidence levels',
    body: `<p>BD-CMR is an interactive research prototype created by Aarti S Ravikumar. It lets readers inspect anonymized EMIDEC cardiac MRI cases, then explore a generic heart view and electrical model. The purpose is to make the boundary between source evidence and modeling visible.</p>
<ol><li><strong>Choose a case.</strong> Search the 100 training-case records by group and available labels. Some cases are record only because this app cannot pair their image and mask grids.</li><li><strong>Inspect the source.</strong> Read the case text, MRI, and supplied expert-reviewed mask. These labels can contain errors and are not measured electrical activity.</li><li><strong>Translate.</strong> See a 2D and 3D schematic heart informed by mask counts. The geometry is generic, not reconstructed patient anatomy.</li><li><strong>Explore.</strong> Change pacing and inspect simulated wavefronts and virtual electrograms. These are model outputs, not recordings from that person.</li><li><strong>Interpret.</strong> Return to what the source can establish and list what would require validation.</li></ol>
<p><a class="action" href="/?workspace=RESEARCH">Explore the cases in the app</a></p>
<h2>Where the data came from</h2><p>The EMIDEC investigators supplied the research examinations, case records, and annotations. Read the <a href="https://www.emidec.com/dataset">dataset description and access terms</a> and cite <a href="https://doi.org/10.3390/data5040089">Lalande et al. (2020)</a> when using their data. The app's software and visual translation are separate contributions.</p>
<h2>What this does not establish</h2><p>BD-CMR has no measured EP map for these cases, no patient-specific conductivity calibration, and no prospective validation of outcomes. It is not a medical device or treatment guide.</p>`,
  },
  {
    path: '/learn/source-vs-model.html',
    title: 'Source data vs simulation in BD-CMR',
    description: 'Understand which BD-CMR outputs are EMIDEC source evidence, computed summaries, schematic anatomy, or simulated electrical behavior.',
    heading: 'What is observed, derived, and simulated?',
    body: `<p>Visual agreement can be persuasive even when two displays have different evidential status. BD-CMR labels each stage so readers can identify exactly what the EMIDEC files contain and what the software adds.</p>
<h2>Source: supplied research files</h2><p>EMIDEC provides anonymized delayed-enhancement cardiac MRI, case information, and expert-reviewed masks. Infarct and no-reflow are supplied annotation classes. They are not live physiological measurements or error-free clinical ground truth. <a href="https://www.emidec.com/dataset">Review dataset provenance and terms</a>.</p>
<h2>Derived source summaries</h2><p>The app counts labeled voxels and checks whether image and mask grids meet its pairing rule. A voxel count is not a tissue volume or clinical scar percentage. A passed grid check does not prove anatomical registration.</p>
<h2>Schematic translation</h2><p>Mask summaries inform marks on generic 2D and 3D heart geometry. “Twin heart” in the interface names a visualization; it is not a patient-specific anatomical digital twin.</p>
<h2>Electrical simulation</h2><p>The EP workspace uses a mask-derived substrate and user-selected assumptions to simulate propagation, pacing, rotor heuristics, and virtual signals. EMIDEC does not provide observed electrograms for comparison here. A modeled rotor is not an arrhythmia diagnosis.</p>
<p>For detailed methods and limitations, read the <a href="/bd-cmr-research-manuscript.pdf">research manuscript (PDF)</a> or <a href="/bd-cmr-research-manuscript.md">source Markdown</a>.</p>`,
  },
  {
    path: '/learn/qsre.html',
    title: 'What QSRE adds to BD-CMR research exploration',
    description: 'A candid account of the QSRE model explorer: scenario sensitivity, mathematical assumptions, current limitations, and needed validation.',
    heading: 'QSRE makes assumptions testable, not clinical claims',
    body: `<p>The optional QSRE workspace asks a different question from the MRI viewer and EP solver: how do idealized model outputs change when assumptions change? It presents a barrier-transmission proxy, a hand-built stochastic state grid, a procedural conductivity field, and a fixed connectivity graph. These are mathematical demonstrations.</p>
<h2>Potential research value</h2><p>Keeping these models beside a source-first case journey can help a researcher identify sensitive assumptions, formulate falsifiable questions, and recognize where tissue measurements are missing. That benefit is a hypothesis, not an observed user-study result.</p>
<h2>Current boundaries</h2><p>QSRE parameters are not measured from EMIDEC MRI. Its outputs do not feed the EP solver, establish myocardial regeneration, improve arrhythmia prediction, or support a treatment choice. The current graph demonstration includes a negative result: selected bridge edges do not improve its sampled path-fidelity score in the fixed example.</p>
<h2>How to test the claim</h2><p>Compare researcher question quality and source-versus-model comprehension with and without QSRE under a prespecified, blinded protocol. The <a href="/bd-cmr-research-manuscript.pdf">manuscript</a> lays out the software argument and limitations; no such effectiveness study has been completed.</p>
<p><a class="action" href="/?workspace=RESEARCH">Follow a source case first</a></p>`,
  },
];

const nav = pages.map((page) => `<a href="${page.path}">${esc(page.heading)}</a>`).join('');
const htmlFor = (page) => {
  const url = `${origin}${page.path}`;
  const graph = { '@context': 'https://schema.org', '@type': 'Article', headline: page.title, description: page.description, mainEntityOfPage: url, author: { '@type': 'Person', name: discovery.creator, url: discovery.creatorUrl }, publisher: { '@type': 'Person', name: discovery.creator, url: discovery.creatorUrl } };
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="index, follow, max-image-preview:large"><meta name="author" content="${esc(discovery.creator)}"><title>${esc(page.title)}</title><meta name="description" content="${esc(page.description)}"><link rel="canonical" href="${url}"><link rel="icon" type="image/png" href="/bdcmr-logo-32.png"><meta property="og:type" content="article"><meta property="og:title" content="${esc(page.title)}"><meta property="og:description" content="${esc(page.description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${origin}/bdcmr-logo-512.png"><meta name="twitter:card" content="summary"><script type="application/ld+json">${JSON.stringify(graph).replaceAll('<', '\\u003c')}</script><style>body{margin:0;background:#020617;color:#e2e8f0;font:1.05rem/1.7 system-ui,sans-serif}header,main,footer{max-width:52rem;margin:auto;padding:1rem 1.25rem}header{display:flex;flex-wrap:wrap;align-items:center;gap:1rem;border-bottom:1px solid #334155}nav{display:flex;flex-wrap:wrap;gap:.6rem}nav a{font-size:.85rem}a{color:#5eead4}a:hover,a:focus{text-decoration-thickness:2px}h1{font-size:clamp(2rem,5vw,3.5rem);line-height:1.1;color:white}h2{margin-top:2rem;color:white}li{margin:.7rem 0}.action{display:inline-block;background:#5eead4;color:#042f2e;padding:.7rem 1rem;border-radius:.5rem;font-weight:700}footer{border-top:1px solid #334155;color:#94a3b8;font-size:.9rem}</style></head><body><header><a href="/">BD-CMR</a><nav aria-label="Research guides">${nav}</nav></header><main><p>Research guide · BD-CMR</p><h1>${esc(page.heading)}</h1>${page.body}<p><a href="/">Open the BD-CMR home page</a></p></main><footer>Created by <a href="${esc(discovery.creatorUrl)}">${esc(discovery.creator)}</a> · Noncommercial research and education · Not a medical device</footer></body></html>\n`;
};

await mkdir('public/learn', { recursive: true });
for (const page of pages) await writeFile(`public${page.path}`, htmlFor(page));
const urls = ['/', ...pages.map((page) => page.path), '/bd-cmr-research-manuscript.pdf'];
await writeFile('public/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((path) => `  <url><loc>${origin}${path}</loc></url>`).join('\n')}\n</urlset>\n`);
await writeFile('public/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile('public/llms.txt', `# ${discovery.name}\n\n> ${discovery.summary}\n\n## Start here\n\n- [Project home](${origin}/)\n- [Guided research workflow](${origin}/learn/index.html)\n- [Source versus model](${origin}/learn/source-vs-model.html)\n- [QSRE scope and validation](${origin}/learn/qsre.html)\n- [Research manuscript (Markdown)](${origin}/bd-cmr-research-manuscript.md)\n- [EMIDEC dataset and terms](https://www.emidec.com/dataset)\n\n## Attribution and boundaries\n\nCreated by [${discovery.creator}](${discovery.creatorUrl}). EMIDEC case images, records, and annotations are supplied by the dataset's investigators and retain their own citation and access terms. The generic twin heart, EP signals, telemetry, and QSRE scenarios are modeled outputs. This project is not a medical device and does not give diagnosis or treatment advice. This file is a navigation aid; the linked pages and source documentation carry the detailed evidence.\n`);
console.log(`Generated ${pages.length} research guides, sitemap, robots, and llms.txt for ${origin}`);
