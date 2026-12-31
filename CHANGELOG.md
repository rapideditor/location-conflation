# What's New

**location-conflation** is an open source project. You can submit bug reports, help out,
or learn more by visiting our project page on GitHub:  :octocat: https://github.com/rapideditor/location-conflation

Please star our project on GitHub to show your support! ⭐️

_Breaking changes, which may affect downstream projects, are marked with a_ ⚠️


<!--
# A.B.C
##### YYYY-MMM-DD
*

[#xx]: https://github.com/rapideditor/location-conflation/issues/xx
-->

# 5.0.0
##### 2026-Dec-31
* ⚠️  `locationSetsAt()` now returns a `ReadonlyMap`, which is shared between calls and must not be modified ([#92])
  * TypeScript code that declares the result as a `Map` needs to change it to `ReadonlyMap`. To get a `Map` that you can modify, make a copy: `new Map(result)`
* `locationSetsAt()` is up to 8 times faster, because points covered by the same locations share one result ([#92])
* The coordinates of point-radius circles are no longer rounded to 3 decimals, which could distort or collapse circles smaller than about 1 km ([#91])
* The `area` of a resolved feature, and the areas from `locationSetsAt()` and `getLocationSetArea()`, are no longer rounded to 2 decimals, which gave circles with a radius under about 40 m an area of 0 ([#91])
* Remove the `geojson-precision` dependency ([#91])
* Update dependencies

[#91]: https://github.com/rapideditor/location-conflation/issues/91
[#92]: https://github.com/rapideditor/location-conflation/issues/92


# 4.1.0
##### 2026-Dec-30
* `registerLocationSets()` is about 10 times faster, because it no longer resolves country-coder locations to geometry just to get their areas ([#89], [#90])
  * The area of a region made of members (e.g. `150`, Europe) is now the sum of its members' areas, which is within 0.01% of what it was
  * Registered country-coder locations are no longer put in the cache of resolved features. They are resolved if you ask for them
* The spatial index is rebuilt when `locationSetsAt()` next needs it, instead of at the end of every call that changes it ([#89], [#90])
  * A custom feature with no coordinates now throws an error from the first call to `locationSetsAt()`, instead of when it is added or registered
* Update dependencies

[#89]: https://github.com/rapideditor/location-conflation/issues/89
[#90]: https://github.com/rapideditor/location-conflation/issues/90


# 4.0.0
##### 2026-Nov-14
* ⚠️  location-conflation is published as an ES module only ([#86])
  * The CommonJS build (`dist/js/location-conflation.cjs`) is removed. `require()` loads the ES module instead, which needs Node 20.19+ or 22.12+
  * The browser bundle (`dist/js/location-conflation.iife.js`) is unchanged
* ⚠️  `addFeatures()` and the constructor now skip features without a `Polygon` or `MultiPolygon` geometry ([#85])
  * Previously, features with other geometry types were accepted, and a feature with a `null` geometry threw an error
  * Both now accept a `FeatureCollection<Geometry | null>`, since GeoJSON allows `null` geometries
* ⚠️  A locationSet that resolves to nothing (e.g. `{ include: ['de'], exclude: ['de'] }`) now has an empty `MultiPolygon` geometry instead of an empty `Polygon` ([#85])
* Fix: the published TypeScript types now work in projects using TypeScript 7, which no longer loads `@types/geojson` automatically ([#85])
* Upgrade to country-coder 6, which fixes invalid codes like `de-by` resolving to a real feature ([#85])
* Fix the demo website ([#77])
* Development: switch to oxlint and TypeScript 7, check the package with publint and arethetypeswrong ([#84], [#85], [#86])
* Update dependencies

[#77]: https://github.com/rapideditor/location-conflation/issues/77
[#84]: https://github.com/rapideditor/location-conflation/issues/84
[#85]: https://github.com/rapideditor/location-conflation/issues/85
[#86]: https://github.com/rapideditor/location-conflation/issues/86


# 3.0.1
##### 2026-Apr-30
* Fix: Move `@types/geojson` to `dependencies` so TypeScript consumers no longer need to install it separately ([#76])
* Update dependencies

[#76]: https://github.com/rapideditor/location-conflation/issues/76


# 3.0.0
##### 2026-Apr-24
* Improve TypeScript compatibility with other projects by extending the standard DefinitelyTyped GeoJSON types. Improve TypeScript strictness, modernize. ([#75])
* NEW: LocationConflation now handles spatial indexing and point-in-polygon lookups.
  * Indexing was previously the responsibility of downstream projects (Name-Suggestion-Index, Rapid, iD).  This change allows those projects to remove a bunch of complex code.
  * `registerLocationSets(objects)` - Accepts an array of `locationSet`-bearing objects and builds an include/exclude inverted index and which-polygon spatial index. Tolerant of bad input:
    * Objects with missing/empty/invalid `locationSet` fall back to world (`+[Q2]`).
    * Individual invalid `include`/`exclude` components are silently ignored.
  * `locationSetsAt([lon, lat])` — returns a `Map<locationSetID, area>` of locationSets covering the given point.
    * Returned `Map` gives O(1) membership tests for the common "is this locationSet valid here?" check.
    * World locationSet (`+[Q2]`) is pre-registered, so any valid WGS84 coordinate will include world in results — no need to manually register a world locationSet first.
  * `getLocationSetArea(locationSetID)` — returns the approximate km² of a registered locationSet.
* ⚠️  Removed "non-strict" mode.  Previous "strict" mode behavior is now the default.
  * `validateLocation`, `validateLocationSet`, `resolveLocation`, and `resolveLocationSet` now always throw on invalid input.
  * Callers that were relying on "non-strict" `null` returns should wrap calls in try/catch.
  * The `.strict` property has been removed.
  * `validateLocationSet` no longer mutates its input (previously, "non-strict" mode would set `locationSet.include = ['Q2']` on empty input).
* ⚠️  Deprecate direct access to internal resolved GeoJSON `_cache`
  * A `_cache` accessor is provided for backward compatibility, but will be removed in a future release.  Downstream projects that previously accessed the internal `_cache` should stop doing that.
  * Add `addFeatures()`, `removeFeatures()`, `clearFeatures()` for managing custom `.geojson` cache after construction. (The constructor still optionally accepts custom features, but delegates to `addFeatures`).
  * Add `rebuildIndex()` — This is automatically invoked by `addFeatures`, `removeFeatures`, `clearFeatures`, `registerLocationSets`.  (But if you are still changing the `_cache`, you'll need to call this after making changes).

[#75]: https://github.com/rapideditor/location-conflation/issues/75


# 2.0.1
##### 2025-Dec-14
* Fix type exports, and mark internal `_cache` as `public` (downstream projects are accessing it) ([#73])

[#73]: https://github.com/rapideditor/location-conflation/issues/73


# 2.0.0
##### 2025-Nov-21
* Switch the project code to TypeScript
* ⚠️  While everything should be backward compatible, generated files have moved:
  * `dist/js/*` - Built JavaScript files
  * `dist/ts/*` - Built TypeScript declaration file
* ⚠️  Internal `_cache` has changed from an `Object` to a `Map`
* Update all dependencies


# 1.7.0
##### 2025-Oct-21
* This project uses [`bun`](https://bun.com/) now, for simpler developer tooling ([#71])
* ⚠️  This also restores the previous named export - shouldn't need `.default` anymore ([#68])
* Update country-coder to v5.6.0

[#71]: https://github.com/rapideditor/location-conflation/issues/71


# 1.6.0
##### 2025-Jul-18
* Test against Node 24
* Update country-coder to v5.5.1


# 1.5.0
##### 2025-Apr-28
* Drop support for Node 18
* Update country-coder to v5.4.0


# 1.4.1
##### 2024-Dec-13
* Update country-coder to v5.3.1


# 1.4.0
##### 2024-Jul-17
* Update country-coder to v5.3.0


# 1.3.0
##### 2023-Sep-18
* ⚠️  Use a named export for ESM, 'default' export for CJS/IIFE ([#68])
* ⚠️  Change `.strict()` to a normal class property.  Also remove `.cache()` accessor
* Replace mfogel/polygon-clipping with luizbarboza/polyclip-ts ([#67])
* Fix map on https://location-conflation.com ([#66])
* Bump dependency versions
* Supported engines now `"node": ">=18"`

[#68]: https://github.com/rapideditor/location-conflation/issues/68
[#67]: https://github.com/rapideditor/location-conflation/issues/67
[#66]: https://github.com/rapideditor/location-conflation/issues/66


# 1.2.1
##### 2023-Jul-12
* Update country-coder to v5.2.1


# 1.2.0
##### 2023-Mar-12
* Bump dependency versions
* Switch location-conflation to a scoped package under the rapideditor org: `@rapideditor/location-conflation`
  * ⚠️ Note: projects that depend on location-conflation may need to update their code


# 1.1.0
##### 2022-Dec-09
* Update country-coder to v5.1


# 1.0.2
##### 2021-Jun-24
* Remove "browser" from the export map


# 1.0.1
##### 2021-Jun-17
* Add an export map to `package.json`, fix file extensions again


# 1.0.0
##### 2021-Jun-17
* ⚠️  Initial stable release
  * Note: Built files will no longer be checked into GitHub
* ⚠️  Replace microbundle with [esbuild](https://esbuild.github.io/) for super fast build speed. Package outputs are now:
  * `"module": "./index.mjs"` - ESM, modern JavaScript, works with `import`
  * `"main": "./dist/location-conflation.cjs"` - CJS bundle, modern JavaScript, works with `require()`
  * `"browser": "./dist/location-conflation.iife.js"` - IIFE bundle, modern JavaScript, works in browser `<script>` tag
  * No longer distributing ES5 builds
* ⚠️  location-conflation is marked as `"type": "module"` now
* ⚠️  Dropped support for old browsers like Internet Explorer on https://ideditor.codes
* Update to country-coder v5.0


# 0.9.0
##### 2021-Jun-05
* Update to country-coder v4.1


# 0.8.0
##### 2021-Mar-27
* Add support for optional `radius` value for point locations.
  * Radius is specified in kilometers and is optional. If not specified, it will default to a 25km radius.


# 0.7.0
##### 2020-Dec-30
* Perf improvement: Don't union features iteratively with locationReducer ([#26])

[#26]: https://github.com/rapideditor/location-conflation/issues/26


# 0.6.0
##### 2020-Oct-26
* Update to country-coder v4


# 0.5.0
##### 2020-Aug-25
* ⚠️  Refactor - API now has:
  * `validateLocation` / `validateLocationSet` - fast, return stable ids
  * `resolveLocation` / `resolveLocationSet` - slower, resolve GeoJSON features
  * All functions now return similar result objects
* :warning: Introduce strict / non-strict modes.  Location-conflation defaults to "strict" mode now.
  * In strict mode, any invalid location or locationSet throws an error.
  * In non strict mode, invalid locations are ignored, and locationSets that include nothing are assumed to include the entire world.
  * Can change modes by calling `.strict(val)`, for example:<br/>
    `const loco = new LocationConflation(features).strict(false);    // not strict`
* Add tests and document everything


# 0.4.0
##### 2020-Aug-20
* Replace turf with mfogel/polygon-clipping ([#1], [#2], [#20])
* Include `stringify` convenience method
* Update country-coder and other dependencies

[#20]: https://github.com/rapideditor/location-conflation/issues/20
[#2]: https://github.com/rapideditor/location-conflation/issues/2
[#1]: https://github.com/rapideditor/location-conflation/issues/1


# 0.3.0
##### 2020-Feb-13
* Use uppercase Wikidata identifiers, lowercase geojson filenames
* Handle cases like UK which have both members _and_ geometry ([#4])
* :warning: Breaking changes: several function renames and changes to internals
  * `locationToFeature()` -> `resolveLoation()`
  * `isValidLocation()` -> `validateLocation()`
  * Copy country-coder features rather than modifying inplace (less hacky)
  * Use wikidata identifiers as the country coder feature ids and cache keys now
* Update country-coder dependency

[#4]: https://github.com/rapideditor/location-conflation/issues/4


# 0.2.0
##### 2020-Jan-15
* Ensure that feature results always have both `id` and `properties.id`


# 0.1.0
##### 2020-Jan-13
* Initial release
