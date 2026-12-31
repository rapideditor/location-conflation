# Decisions

## Ship ESM only (2026-11, v4)

v4 dropped the CommonJS build. The `require` condition in `exports` points at the same `.mjs` as `import`, and `require()` loads it on Node 20.19+ and 22.12+.

- **Why**: Node 18 and 20 are past end of life, and one build means one set of output with no dual-package hazards. country-coder 6 went ESM-only at the same time, so a CommonJS build would have had to `require()` an ES module anyway.
- **No `engines.node`**: Yarn 1 fails the install on a mismatch, even for a devDependency. The minimum Node version is in the README instead.
- **Keep it loadable by `require()`**: no top-level `await` in `src/`, and `require` must stay before `browser` in `exports`, or bundlers targeting browsers pick the IIFE, which has no exports.
- **IIFE bundle unchanged**: `dist/js/location-conflation.iife.js` keeps its path, because CDN users and the demo site load it by URL.

## Registering doesn't resolve country-coder locations (2026-12)

`registerLocationSets()` needs the id and rough area of each location, not its geometry. Resolving a region made of members unions them (73 ms for Europe), and that was most of the time it took.

- **Area**: the sum of the members' areas. Members hardly overlap: over all of country-coder's regions the worst is 0.0045% (Northern America). A region without members gets exactly the area it resolves to.
- **`getLocationSetArea()` always uses that sum**, even if the location was resolved before, so the area doesn't depend on the order of calls. The `area` of a resolved feature is still measured from its geometry, so the two can differ by that much.
- **Points and `.geojson` are still resolved**, since `rebuildIndex()` needs their polygons and they're cheap.
- **The index is rebuilt lazily**: anything that changes it only sets a flag, and `locationSetsAt()` rebuilds it. A rebuild takes about 1 ms, so there's no check for whether a change really affects the index.
- **A bad polygon** (e.g. no coordinates) now throws from the first lookup, not from registering. `rebuildIndex()` clears the flag first, so it throws once instead of on every lookup.

## `locationSetsAt()` results are shared (2026-12, v5)

The result depends only on which locations cover the point, so `locationSetsAt()` keeps one `Map` for each list of locations, and returns the same one for every point they cover. A place like Seattle is covered by about 9 locations, and its `Map` has about 500 entries. Building that was most of the time a lookup took.

- **Read-only by type**: the return type is `ReadonlyMap`, so TypeScript stops a caller from changing a shared result. That broke callers that declare a `Map`, hence v5. Nothing checks at runtime: copying the `Map` on every call would be safe, but it takes about three quarters of the time that building it does.
- **`rebuildIndex()` empties it**, so it follows the same stale flag as the index, and has no rules of its own. A result that a caller kept isn't changed by that.
- **No size limit**: with all of the name-suggestion-index's data registered, 20,000 points around the world had only about 600 different lists.

## World locationSet is always registered (2026-04)

LocationConflation pre-registers the world location (`Q2`) and the locationSet `+[Q2]` on construction, and again after `clearFeatures()`, so the index never starts empty. `locationSetsAt()` returns `+[Q2]` for any valid point, even before callers register anything.

- **Why**: our world means any valid WGS84 coordinate (±180° lon, ±90° lat). CountryCoder's world is an aggregation of administrative boundaries, so it has gaps in open ocean and at the poles. We guarantee coverage for every valid point.
- **How**: `_setupWorld()` puts our own world polygon in `_resolved` for `Q2`, which replaces CountryCoder's. `locationSetsAt()` checks the point with `_isValidPoint()`, and out-of-range coordinates match nothing. Otherwise it adds `+[Q2]` unless that locationSet was explicitly excluded.
- **Defensive lookup**: `CountryCoder.featuresContaining()` returns `[]` for unmapped areas rather than throwing, but `locationSetsAt()` wraps it in try/catch anyway because the check is cheap.
- **Accepted edge case**: a locationSet like `+[Q2]-[Q2]` validates and is indexed, but never matches any point. It's semantically valid, just useless, so we don't reject it.
