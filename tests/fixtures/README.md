# Test-Fixtures

- `echarts-5.5.1.min.cjs`: vendored copy of the pinned CDN bundle
  `https://cdn.jsdelivr.net/npm/echarts@5.5.1/dist/echarts.min.js`
  (Apache ECharts 5.5.1, same bytes; `.cjs` suffix so Node can `require` it
  under the repo's ESM package type). SHA-256:
  `e84270bd0cd5bdf60fefc26d00c2a391cb2e81f4d26a7a9ee16185a54773a3cf`.
  Used only by TC-SUB-212 (parallel-ribbon smoke test); C-004 applies to the
  shipped page, not to test fixtures.
