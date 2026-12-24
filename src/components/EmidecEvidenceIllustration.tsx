/** A small, self-contained explanation of the source-to-model handoff. */
export function EmidecEvidenceIllustration() {
  return <figure className="mt-6 max-w-2xl rounded-2xl border border-slate-600/50 bg-slate-950/45 px-3 py-3 sm:px-5 sm:py-4">
    <svg className="block h-auto w-full" viewBox="0 0 600 128" role="img" aria-labelledby="home-flow-title home-flow-description" xmlns="http://www.w3.org/2000/svg">
      <title id="home-flow-title">From a source MRI to a simulated electrical question</title>
      <desc id="home-flow-description">An abstract MRI slice and supplied annotation lead to a generic heart drawing, then to a simulated electrical wave. This is a workflow illustration, not a patient image or measured signal.</desc>

      {/* Source MRI and supplied mask, drawn as an abstract slice. */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <rect x="18" y="9" width="132" height="108" rx="16" fill="#08252d" stroke="#2dd4bf" strokeOpacity=".6" />
        <rect x="29" y="20" width="110" height="86" rx="11" fill="#0b1726" stroke="#5eead4" strokeOpacity=".25" />
        <path d="M53 65c0-21 11-33 30-33 18 0 34 14 34 33 0 20-15 32-34 32-19 0-30-13-30-32Z" fill="#244452" stroke="#81a5ae" strokeWidth="3" />
        <path d="M67 64c0-12 6-20 17-20 11 0 20 8 20 20 0 12-9 20-20 20-11 0-17-8-17-20Z" fill="#0b1726" stroke="#a5c5cb" strokeWidth="2" />
        <path d="M55 76c4 11 13 18 25 20" stroke="#fbbf24" strokeWidth="7" strokeOpacity=".9" />
        <circle cx="67" cy="88" r="3" fill="#fb7185" stroke="none" />

        {/* The links describe provenance, not measured propagation. */}
        <path className="home-evidence-link" d="M155 63H223" stroke="#64d8d3" strokeWidth="2" strokeDasharray="1" pathLength="1" />
        <path d="m216 57 8 6-8 6" stroke="#64d8d3" strokeWidth="2" />

        {/* Generic schematic heart. */}
        <rect x="232" y="9" width="136" height="108" rx="16" fill="#0b2139" stroke="#38bdf8" strokeOpacity=".6" />
        <path d="M300 101c-17-12-42-30-42-52 0-15 10-23 23-23 9 0 15 4 19 12 4-8 10-12 19-12 13 0 23 8 23 23 0 22-25 40-42 52Z" fill="#143650" stroke="#7dd3fc" strokeWidth="3" />
        <path d="M270 51c12 4 47 4 60 0M280 75c12-5 28-5 40 0M300 38v53" stroke="#7dd3fc" strokeOpacity=".55" strokeWidth="1.5" />
        <path d="M277 69c5 4 9 6 15 7" stroke="#fbbf24" strokeWidth="6" />

        <path className="home-evidence-link home-evidence-link--second" d="M373 63H441" stroke="#a78bfa" strokeWidth="2" strokeDasharray="1" pathLength="1" />
        <path d="m434 57 8 6-8 6" stroke="#a78bfa" strokeWidth="2" />

        {/* A single modeled wave trace, drawn once on load. */}
        <rect x="450" y="9" width="132" height="108" rx="16" fill="#1b193a" stroke="#a78bfa" strokeOpacity=".6" />
        <path d="M465 64H567" stroke="#8e83ba" strokeOpacity=".35" strokeWidth="1.5" />
        <path className="home-evidence-wave" d="M466 64h18l9-13 10 28 11-38 11 34 8-11h33" stroke="#c4b5fd" strokeWidth="3" strokeDasharray="1" pathLength="1" />
        <circle cx="522" cy="38" r="3" fill="#ddd6fe" stroke="none" />
      </g>
    </svg>
    <figcaption className="mt-2 grid grid-cols-3 gap-2 text-center text-[10px] font-semibold leading-tight sm:text-xs">
      <span className="text-teal-200">Source MRI + mask</span>
      <span className="text-sky-200">Schematic heart</span>
      <span className="text-violet-200">Simulated wave</span>
      <span className="col-span-3 mt-1 font-normal text-slate-400">Workflow illustration · no patient image or measured signal</span>
    </figcaption>
  </figure>;
}
