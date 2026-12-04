## Bottom line

The machinery that catches this is not a lint rule and not an instruction-counting service. Counting
is measurably not expressible in Biome's GritQL, and CodSpeed's default instrument excludes by
design the syscall wait that _is_ this suite's cost. What is available is three things at three
different price points: `timeout-minutes` as a free hard ceiling that every surveyed repo commits and
this one does not; `--concurrency` plus `--affected` on `turbo run test` as the structural fix for
eight Vitest schedulers contending over 4 vCPU, keeping the per-package cache fully intact; and a
paired base-vs-head comparison with a bootstrap confidence interval and an explicit `inconclusive`
verdict — Effect's committed method, which is the only surveyed approach whose robustness comes from
statistics rather than from special hardware. The prior art is unanimous on the negative result too:
no repo surveyed commits a timing budget for its own test suite, and the one repo that built a
rigorous regression detector with a `--fail-on-regression` flag runs it by hand. Bound the resource,
narrow what runs, and keep the statistically honest comparison as a tool rather than a gate.
