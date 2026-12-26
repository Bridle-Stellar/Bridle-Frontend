# Lighthouse CI

`Bridle-Frontend` runs Lighthouse CI (`.github/workflows/lighthouse.yml` + `.lighthouserc.json`) on pull requests and pushes to `main` against the built `dist/` bundle.

## Thresholds
- **Accessibility:** `>= 0.90` (`error` — fails the build)
- **Performance:** `>= 0.80` (`warn`)
- **Best Practices:** `>= 0.90` (`warn`)

## Reports
Reports are written to `.lighthouseci/` and uploaded as the `lighthouse-report` GitHub Actions artifact on every run.
