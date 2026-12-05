# InferenceLab AI — public site

Static showcase site for **InferenceLab AI v1.0.0**, a local open-weight LLM inference serving and
benchmarking project (MLX and Metal-accelerated llama.cpp on a single Apple M5). The inference
project itself is private; this repository contains only the website and a curated, generated
summary of its committed evidence.

Live site: <https://inferencelab-ai-site.vercel.app> (Vercel Hobby, static export).

## Data

The site reads exactly one data file, `data/benchmarks.json`, plus its digest
`data/benchmarks.sha256`. No benchmark number is typed into a component.

`scripts/generate_data.py` produces both files. It runs inside the source project's environment
and imports the project's own validity, completeness and report logic, so run selection,
configuration completeness and quality accounting are not re-implemented here. It refuses to run
unless the source checkout is the clean `v1.0.0` release and the source's own report check passes,
and it fails if the generated values do not reproduce the source report's tables exactly.

The output is an allowlist of aggregate fields: no raw samples, model outputs, request ids, local
paths, model revisions or source-repository commit hashes. It is deterministic (sorted keys, and
`generated_at` is the release time rather than the wall clock), so regeneration is byte-identical.

```bash
INFERENCELAB_SRC=/path/to/source npm run data:generate   # write data/
INFERENCELAB_SRC=/path/to/source npm run data:verify     # regenerate and diff; writes nothing
```

CI cannot reach the private source, so it checks the committed data instead: the SHA-256, the
evidence invariants (one reportable run, `valid_with_caveats`; 7B quality not collected and unranked;
separate memory measurements; privacy) and a scan of the built site.

## Develop

```bash
npm ci
npm run dev        # http://localhost:3000
npm run typecheck && npm run lint && npm test && npm run build && npm run scan:public
```

`npm run build` writes a static export to `out/`. There is no server, API or database.

## Source test rerun

`data/rerun.json` records a separate rerun of the source project's own test suites, made for this
site from a clean copy of the `v1.0.0` tag with the fake runtime. The page shows it next to, never
in place of, the test counts the source project documents.

## Page

Hero (compute die driven by measured decode rates), overview, architecture explorer, benchmark
laboratory with methodology, quantization explorer, reliability and the five documented limitations,
verified figures and stacks, milestone journey. Every chart has a data table and a provenance line
(run, configuration, evidence status, data SHA-256, generation time).

## Checks

```bash
npm run build && npm run test:e2e   # Playwright + axe (WCAG 2.2 AA) at 360, 768 and 1280 px
npm run preview                     # serves out/ on http://127.0.0.1:4173 with brotli, like the host
```

`scripts/serve-static.mjs` compresses text responses so local Lighthouse runs measure realistic
transfer sizes.

## Licensing

- **Website source code** (everything in this repository except `data/`): MIT, see
  [`LICENSE`](LICENSE). The licence covers this website only.
- **Not covered:** the private InferenceLab AI engine and its source, which are not in this
  repository and are not licensed here; the model weights; and any third-party material.
- **Benchmark evidence in `data/`:** generated summaries of measurements made with the
  InferenceLab AI v1.0.0 release, licensed under
  [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).
  You may share and adapt them, including commercially, if you give credit to
  "InferenceLab AI v1.0.0, run 348c59", link to the licence and say if you changed anything.
  They are not placed under the MIT licence.
- **Third-party material keeps its own terms.** Model names refer to Qwen2.5 models from their
  publishers (licensed by them, Apache-2.0 according to the configurations measured). MLX,
  llama.cpp, Next.js, React and the other dependencies are under their own licences. Inter and
  JetBrains Mono are under the SIL Open Font License 1.1 and are bundled into the build by
  `next/font`. Product names are used only to identify what was measured.
