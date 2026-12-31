import { describe, it, expect } from 'bun:test';
import { LocationConflation } from '../src/location-conflation.ts';
import type { HasLocationSet, Vec2 } from '../src/types.ts';
import * as sample from './features.sample.ts';


describe('registerLocationSets', () => {

  it('assigns locationSetID to each object', () => {
    const loco = new LocationConflation(sample.featureCollection);
    const objects = loco.registerLocationSets([
      { locationSet: { include: ['de'] } },
      { locationSet: { include: ['us'] } },
    ]);

    expect(objects[0]!.locationSetID).toBe('+[Q183]');
    expect(objects[1]!.locationSetID).toBe('+[Q30]');
  });

  it('handles objects without locationSet (defaults to world)', () => {
    const loco = new LocationConflation(sample.featureCollection);
    const objects = loco.registerLocationSets([{ id: 'no-locationset' } as HasLocationSet]);

    expect(objects[0]!.locationSetID).toBe('+[Q2]');
  });

  it('handles locationSet with empty include (defaults to world)', () => {
    const loco = new LocationConflation(sample.featureCollection);
    const objects = loco.registerLocationSets([{ locationSet: { include: [] } }]);

    expect(objects[0]!.locationSetID).toBe('+[Q2]');
  });

  it('handles locationSet with include and exclude', () => {
    const loco = new LocationConflation(sample.featureCollection);
    // de-berlin.geojson is not in our fixture features, so registerLocationSets skips it silently
    const objects = loco.registerLocationSets([{ locationSet: { include: ['de'], exclude: ['de-berlin.geojson'] } }]);

    expect(objects[0]!.locationSetID).toBeTruthy();
  });

  it('preserves other properties on objects', () => {
    const loco = new LocationConflation(sample.featureCollection);
    const objects = loco.registerLocationSets([{ id: 'preset-1', name: 'Cafe', locationSet: { include: ['de'] } }]);

    expect(objects[0]!.id).toBe('preset-1');
    expect(objects[0]!.name).toBe('Cafe');
    expect(objects[0]!.locationSetID).toBe('+[Q183]');
  });

  it('accumulates across multiple calls', () => {
    const loco = new LocationConflation(sample.featureCollection);
    const batch1 = [{ locationSet: { include: ['de'] } }];
    const batch2 = [{ locationSet: { include: ['us'] } }];

    loco.registerLocationSets(batch1);
    loco.registerLocationSets(batch2);

    // Both should be in the index (locationSetsAt should return both)
    const results = loco.locationSetsAt([8.68, 49.42]);  // Karlsruhe, Germany
    expect(results.has('+[Q183]')).toBeTruthy();       // Germany
    expect(results.has('+[Q30]')).toBeFalsy();         // US should not match Germany point
  });

  it('returns the objects with locationSetID guaranteed', () => {
    const loco = new LocationConflation(sample.featureCollection);
    const objects: HasLocationSet[] = [{ locationSet: { include: ['fr'] } }];

    const result = loco.registerLocationSets(objects);

    expect(result[0]!.locationSetID).toBe('+[Q142]');
    expect(result[0] === objects[0]).toBe(true);  // same reference, mutated in place
  });

  it('silently handles an empty array', () => {
    const loco = new LocationConflation();
    loco.registerLocationSets([]);
  });
});


describe('registerLocationSets without geometry', () => {

  it('does not resolve country-coder locations', () => {
    const loco = new LocationConflation(sample.featureCollection);
    loco.registerLocationSets([
      { locationSet: { include: ['de', '150'], exclude: ['fr', '039'] } },   // 150 = Europe, 039 = Southern Europe
      { locationSet: { include: ['philly_metro.geojson', [8.67039, 49.41882]] } }
    ]);

    // Only the world, the custom .geojson, and the point (which the spatial index needs) are in the cache.
    const countryCoderIDs = [...loco._cache.keys()].filter(id => /^Q/.test(id));
    expect(countryCoderIDs).toEqual(['Q2']);
    expect(loco._cache.has('[8.67039,49.41882]')).toBe(true);
  });

  it('gives the same area whether or not the location was resolved before', () => {
    const include = ['150'];
    const before = new LocationConflation();
    const resolvedArea = before.resolveLocation('150').feature.properties.area;
    before.registerLocationSets([{ locationSet: { include } }]);
    const after = new LocationConflation();
    after.registerLocationSets([{ locationSet: { include } }]);

    const area = after.getLocationSetArea('+[Q46]')!;
    expect(before.getLocationSetArea('+[Q46]')).toBe(area);
    expect(Math.abs(area - resolvedArea) / resolvedArea).toBeLessThan(0.0001);   // sum of the members, not their union
  });

  it('gives exactly the resolved area for a country without members', () => {
    const loco = new LocationConflation();
    loco.registerLocationSets([{ locationSet: { include: ['de'] } }]);
    expect(loco.getLocationSetArea('+[Q183]')).toBe(loco.resolveLocation('de').feature.properties.area);
  });
});


describe('locationSetsAt', () => {

  it('returns world (+[Q2]) before registerLocationSets is called', () => {
    const loco = new LocationConflation();
    const results = loco.locationSetsAt([8.68, 49.42]);
    expect(results).toBeInstanceOf(Map);
    expect(results.has('+[Q2]')).toBeTruthy();
  });

  it('returns locationSetIDs for a point in Germany', () => {
    const loco = new LocationConflation(sample.featureCollection);
    loco.registerLocationSets([
      { locationSet: { include: ['de'] } },    // Germany
      { locationSet: { include: ['us'] } },    // United States
      { locationSet: { include: ['001'] } },   // World (by UN M49 code)
    ]);

    const results = loco.locationSetsAt([8.68, 49.42]);  // Karlsruhe

    expect(results.has('+[Q183]')).toBeTruthy();   // Germany
    expect(results.has('+[Q2]')).toBeTruthy();     // World
    expect(results.has('+[Q30]')).toBeFalsy();     // not US
  });

  it('returns world (+[Q2]) for any valid point', () => {
    const loco = new LocationConflation();

    const results1 = loco.locationSetsAt([8.68, 49.42]);
    expect(results1.has('+[Q2]')).toBeTruthy();

    const results2 = loco.locationSetsAt([-118.24, 34.05]);  // Los Angeles
    expect(results2.has('+[Q2]')).toBeTruthy();

    // Even if CountryCoder returns no administrative coverage here,
    // valid coordinates should still include world.
    const results3 = loco.locationSetsAt([0, -90]);
    expect(results3.has('+[Q2]')).toBeTruthy();
  });

  it('returns an empty Map for out-of-range coordinates', () => {
    const loco = new LocationConflation();
    const results = loco.locationSetsAt([200, 95]);
    expect(results.size).toBe(0);
  });

  it('does not re-add world when world is explicitly excluded', () => {
    const loco = new LocationConflation();
    loco.registerLocationSets([
      { locationSet: { include: ['Q2'], exclude: ['Q2'] } },
    ]);

    const results = loco.locationSetsAt([8.68, 49.42]);
    expect(results.has('+[Q2]-[Q2]')).toBeFalsy();
  });

  it('applies exclusions correctly', () => {
    const loco = new LocationConflation(sample.featureCollection);
    // Germany minus dc_metro (silly but tests the mechanism with known fixtures)
    // Let's instead use a real exclusion: index two sets - de, and de minus philly_metro (which is in US, so de minus it = de effectively)
    // For a proper exclusion test with these fixtures, let's try: include world, exclude germany
    loco.registerLocationSets([
      { locationSet: { include: ['Q2'], exclude: ['de'] } },  // world except Germany
    ]);

    const karlsruhe = loco.locationSetsAt([8.68, 49.42]);  // in Germany
    // This locationSet excludes Germany, so a point in Germany should NOT be in results
    // The exclude check fires because Germany (Q183) is a CC match for Karlsruhe,
    // and Q183 is in _setsExcluding → removes the locationSetID from results
    expect(karlsruhe.has('+[Q2]-[Q183]')).toBeFalsy();

    const la = loco.locationSetsAt([-118.24, 34.05]);  // LA, not in Germany
    expect(la.has('+[Q2]-[Q183]')).toBeTruthy();
  });

  it('resolves custom .geojson features correctly', () => {
    const loco = new LocationConflation(sample.featureCollection);  // includes dc_metro.geojson and philly_metro.geojson
    loco.registerLocationSets([
      { locationSet: { include: ['dc_metro.geojson'] } },
      { locationSet: { include: ['philly_metro.geojson'] } },
      { locationSet: { include: ['us'] } },
    ]);

    // Point in DC metro area (roughly)
    const dcPoint: Vec2 = [-77.0, 38.9];  // inside dc_metro fixture polygon
    const dcResults = loco.locationSetsAt(dcPoint);

    expect(dcResults.has('+[dc_metro.geojson]')).toBeTruthy();
    expect(dcResults.has('+[Q30]')).toBeTruthy();          // also in US
    expect(dcResults.has('+[philly_metro.geojson]')).toBeFalsy();
  });

  it('returns each locationSetID mapped to its approximate area in km²', () => {
    const loco = new LocationConflation(sample.featureCollection);
    loco.registerLocationSets([
      { locationSet: { include: ['Q2'] } },    // world (~510M km²)
      { locationSet: { include: ['de'] } },    // Germany (~357k km²)
    ]);

    const results = loco.locationSetsAt([8.68, 49.42]);

    const germanyArea = results.get('+[Q183]');
    const worldArea = results.get('+[Q2]');

    expect(germanyArea).toBeGreaterThan(0);
    expect(worldArea).toBeGreaterThan(0);
    // Germany should have a smaller area than world
    expect(germanyArea!).toBeLessThan(worldArea!);
  });
});


describe('rebuildIndex', () => {

  it('updates the spatial index after addFeatures', () => {
    const loco = new LocationConflation();

    // Index a locationSet referencing a .geojson file not yet loaded
    // (it's skipped silently since the file isn't in cache)
    loco.addFeatures({
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        id: 'test_region.geojson',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [[[-10, -10], [10, -10], [10, 10], [-10, 10], [-10, -10]]],
        },
      }],
    });

    loco.registerLocationSets([
      { locationSet: { include: ['test_region.geojson'] } },
    ]);

    const results = loco.locationSetsAt([0, 0]);
    expect(results.has('+[test_region.geojson]')).toBeTruthy();
  });

  it('can be called explicitly to refresh after addFeatures post-indexing', () => {
    const loco = new LocationConflation();

    // Add a feature and index a locationSet referencing it
    loco.addFeatures({
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        id: 'region_a.geojson',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [[[-10, -10], [10, -10], [10, 10], [-10, 10], [-10, -10]]],
        },
      }],
    });
    loco.registerLocationSets([
      { locationSet: { include: ['region_a.geojson'] } },
    ]);

    let results = loco.locationSetsAt([0, 0]);
    expect(results.has('+[region_a.geojson]')).toBeTruthy();

    // Add another feature AFTER indexing, then rebuild so it joins the spatial index
    loco.addFeatures({
      type: 'FeatureCollection',
      features: [{
        type: 'Feature',
        id: 'region_b.geojson',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [[[-5, -5], [5, -5], [5, 5], [-5, 5], [-5, -5]]],
        },
      }],
    });
    // Index an object referencing the new feature, then rebuild
    loco.registerLocationSets([
      { locationSet: { include: ['region_b.geojson'] } },
    ]);
    // registerLocationSets calls rebuildIndex internally; but we can also call it explicitly
    loco.rebuildIndex();

    results = loco.locationSetsAt([0, 0]);
    expect(results.has('+[region_a.geojson]')).toBeTruthy();
    expect(results.has('+[region_b.geojson]')).toBeTruthy();
  });
});


describe('lazy index', () => {
  const ID = '+[region.geojson]';
  const square = (lon: number): GeoJSON.FeatureCollection => ({
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      id: 'region.geojson',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [[[lon, 0], [lon + 10, 0], [lon + 10, 10], [lon, 10], [lon, 0]]] }
    }]
  });

  it('locationSetsAt follows features as they are replaced, removed, added and cleared', () => {
    const loco = new LocationConflation(square(0));
    loco.registerLocationSets([{ locationSet: { include: ['region.geojson'] } }]);
    expect(loco.locationSetsAt([5, 5]).has(ID)).toBe(true);

    loco.addFeatures(square(20));   // replaces it
    expect(loco.locationSetsAt([5, 5]).has(ID)).toBe(false);
    expect(loco.locationSetsAt([25, 5]).has(ID)).toBe(true);

    loco.removeFeatures('region.geojson');
    expect(loco.locationSetsAt([25, 5]).has(ID)).toBe(false);

    loco.addFeatures(square(20));
    expect(loco.locationSetsAt([25, 5]).has(ID)).toBe(true);

    loco.clearFeatures();
    expect(loco.locationSetsAt([25, 5]).has(ID)).toBe(false);
  });

  it('rebuildIndex picks up a change made through `_cache`', () => {
    const loco = new LocationConflation(square(0));
    loco.registerLocationSets([{ locationSet: { include: ['region.geojson'] } }]);
    expect(loco.locationSetsAt([5, 5]).has(ID)).toBe(true);

    loco._cache.delete('region.geojson');
    loco.rebuildIndex();
    expect(loco.locationSetsAt([5, 5]).has(ID)).toBe(false);
  });

  it('a bad geometry only makes the first lookup throw', () => {
    const fc = square(0);
    (fc.features[0]!.geometry as GeoJSON.Polygon).coordinates = [];
    const loco = new LocationConflation(fc);
    loco.registerLocationSets([{ locationSet: { include: ['region.geojson'] } }]);
    expect(() => loco.locationSetsAt([5, 5])).toThrow();
    expect(loco.locationSetsAt([5, 5]).has('+[Q2]')).toBe(true);
  });
});


describe('shared results', () => {
  const ID = '+[region.geojson]';
  const fc: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      id: 'region.geojson',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [[[8, 49], [9, 49], [9, 50], [8, 50], [8, 49]]] }
    }]
  };

  it('points covered by the same locations share one result', () => {
    const loco = new LocationConflation(fc);
    loco.registerLocationSets([{ locationSet: { include: ['de'] } }, { locationSet: { include: ['region.geojson'] } }]);
    const inside = loco.locationSetsAt([8.68, 49.42]);   // Heidelberg
    expect(loco.locationSetsAt([8.40, 49.01])).toBe(inside);   // Karlsruhe
    expect([...inside.keys()].sort()).toEqual(['+[Q183]', '+[Q2]', ID]);
  });

  it('points covered by different locations have their own results', () => {
    const loco = new LocationConflation(fc);
    loco.registerLocationSets([{ locationSet: { include: ['de'] } }, { locationSet: { include: ['region.geojson'] } }]);
    expect(loco.locationSetsAt([8.68, 49.42]).has(ID)).toBe(true);    // Heidelberg, in the region
    const outside = loco.locationSetsAt([13.4, 52.5]);                // Berlin, not in the region
    expect([...outside.keys()].sort()).toEqual(['+[Q183]', '+[Q2]']);
  });

  it('an out-of-range point matches nothing, even after a valid point that no location covers', () => {
    const loco = new LocationConflation();
    expect([...loco.locationSetsAt([-30, 0]).keys()]).toEqual(['+[Q2]']);   // mid-Atlantic
    expect(loco.locationSetsAt([200, 95]).size).toBe(0);
  });

  it('registering another locationSet gives a new result, and leaves the old one as it was', () => {
    const loco = new LocationConflation(fc);
    const before = loco.locationSetsAt([8.68, 49.42]);
    loco.registerLocationSets([{ locationSet: { include: ['de'] } }]);
    expect(loco.locationSetsAt([8.68, 49.42]).has('+[Q183]')).toBe(true);
    expect(before.has('+[Q183]')).toBe(false);
  });

  it('registering a locationSet that excludes a location is seen too', () => {
    const loco = new LocationConflation(fc);
    loco.registerLocationSets([{ locationSet: { include: ['region.geojson'] } }]);
    loco.locationSetsAt([8.68, 49.42]);
    loco.registerLocationSets([{ locationSet: { include: ['de'], exclude: ['region.geojson'] } }]);
    expect(loco.locationSetsAt([8.68, 49.42]).has('+[Q183]-[region.geojson]')).toBe(false);
    expect(loco.locationSetsAt([13.4, 52.5]).has('+[Q183]-[region.geojson]')).toBe(true);
  });
});


describe('getLocationSetArea', () => {

  it('returns the area of a registered locationSet', () => {
    const loco = new LocationConflation(sample.featureCollection);
    loco.registerLocationSets([{ locationSet: { include: ['de'] } }]);

    const area = loco.getLocationSetArea('+[Q183]');
    expect(typeof area === 'number').toBeTruthy();
    expect(area!).toBeGreaterThan(0);
  });

  it('returns undefined for a locationSet that has not been registered', () => {
    const loco = new LocationConflation(sample.featureCollection);
    expect(loco.getLocationSetArea('+[Q183]')).toBe(undefined);
  });

  it('sums component areas for multi-include locationSets', () => {
    const loco = new LocationConflation(sample.featureCollection);
    const registered = loco.registerLocationSets([
      { locationSet: { include: ['de'] } },
      { locationSet: { include: ['fr'] } },
      { locationSet: { include: ['de', 'fr'] } },
    ]);

    const deArea = loco.getLocationSetArea('+[Q183]');
    const frArea = loco.getLocationSetArea('+[Q142]');
    const bothArea = loco.getLocationSetArea(registered[2]!.locationSetID);

    expect(deArea && frArea && bothArea).toBeTruthy();
    expect(bothArea).toBe(deArea! + frArea!);
  });
});
