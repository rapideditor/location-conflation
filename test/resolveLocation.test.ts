import { describe, it, expect } from 'bun:test';
import { LocationConflation } from '../src/location-conflation.ts';
import type { Vec2, Vec3 } from '../src/types.ts';
import type * as GeoJSON from 'geojson';
import * as sample from './features.sample.ts';

// Shared instance is safe here — these tests are read-only and do not mutate the cache.
const loco = new LocationConflation(sample.featureCollection);


describe('resolveLocation', () => {

  describe('points', () => {
    it('valid [lon, lat] Array returns a feature match', () => {
      const location: Vec2 = [0, 0];
      const result = loco.resolveLocation(location);
      expect(result.type).toBe('point');
      expect(result.location).toBe(location);
      expect(result.feature.id).toBe('[0,0]');
      expect(result.feature.properties.id).toBe('[0,0]');
      expect(result.feature.properties.area).toBe(Math.PI * 25 * 25);
    });

    it('valid [lon, lat, radius] Array returns a feature match', () => {
      const location: Vec3 = [0, 0, 100];
      const result = loco.resolveLocation(location);
      expect(result.type).toBe('point');
      expect(result.location).toBe(location);
      expect(result.feature.id).toBe('[0,0,100]');
      expect(result.feature.properties.id).toBe('[0,0,100]');
      expect(result.feature.properties.area).toBe(Math.PI * 100 * 100);
    });

    it('a very small circle keeps its shape', () => {
      const [lon, lat, radius]: Vec3 = [8.67039, 49.41882, 0.01];   // 10 m
      const result = loco.resolveLocation([lon, lat, radius]);
      const ring = (result.feature.geometry as GeoJSON.Polygon).coordinates[0]!;
      expect(ring).toHaveLength(11);    // 10 edges, closed
      expect(ring[10]).toEqual(ring[0]!);
      expect(new Set(ring.map(String)).size).toBe(10);

      // Every vertex should be `radius` away from the center.
      const kmPerDegree = 6378.137 * Math.PI / 180;
      for (const [x, y] of ring) {
        const dx = (x! - lon) * kmPerDegree * Math.cos(lat * Math.PI / 180);
        const dy = (y! - lat) * kmPerDegree;
        expect(Math.hypot(dx, dy)).toBeCloseTo(radius, 6);
      }
    });

    it('a very small circle has a nonzero area', () => {
      const result = loco.resolveLocation([8.67039, 49.41882, 0.01]);   // 10 m
      expect(result.feature.properties.area).toBeCloseTo(0.000314159, 9);
    });

    it('invalid [lon, lat] Array throws an error', () => {
      const location: number[] = [];
      expect(() => loco.resolveLocation(location as Vec2)).toThrow(/invalid location/i);
    });
  });


  describe('`.geojson` filenames', () => {
    it('known `.geojson` filename with id returns a feature match', () => {
      const location = 'dc_metro.geojson';
      const result = loco.resolveLocation(location);
      expect(result.type).toBe('geojson');
      expect(result.location).toBe(location);
      expect(result.feature.id).toBe('dc_metro.geojson');
      expect(result.feature.properties.id).toBe('dc_metro.geojson');
      expect(typeof result.feature.properties.area).toBe('number');
    });

    it('known `.geojson` filename with id property returns a feature match', () => {
      const location = 'philly_metro.geojson';
      const result = loco.resolveLocation(location);
      expect(result.type).toBe('geojson');
      expect(result.location).toBe(location);
      expect(result.feature.id).toBe('philly_metro.geojson');
      expect(result.feature.properties.id).toBe('philly_metro.geojson');
      expect(typeof result.feature.properties.area).toBe('number');
    });

    it('`.geojson` identifiers compare as lowercase', () => {
      const location = 'PHiLLy_MeTRo.GeoJSoN';
      const result = loco.resolveLocation(location);
      expect(result.type).toBe('geojson');
      expect(result.location).toBe(location);
      expect(result.feature.id).toBe('philly_metro.geojson');
      expect(result.feature.properties.id).toBe('philly_metro.geojson');
      expect(typeof result.feature.properties.area).toBe('number');
    });

    it('invalid `.geojson` filename throws an error', () => {
      const location = 'fake.geojson';
      expect(() => loco.resolveLocation(location)).toThrow(/invalid location/i);
    });
  });


  describe('country coder feature identifiers', () => {
    it('valid country coder feature identifier returns a feature match', () => {
      const location = 'gb';
      const result = loco.resolveLocation(location);
      expect(result.type).toBe('countrycoder');
      expect(result.location).toBe(location);
      expect(result.feature.id).toBe('Q145');
      expect(result.feature.properties.id).toBe('Q145');
      expect(typeof result.feature.properties.area).toBe('number');
    });

    it(`valid country coder world feature identifier returns our world feature, not country-coder's`, () => {
      const location = '001';
      const result = loco.resolveLocation(location);
      expect(result.type).toBe('countrycoder');
      expect(result.location).toBe(location);
      expect(result.feature.id).toBe('Q2');
      expect(result.feature.properties.id).toBe('Q2');
      expect(result.feature.geometry.coordinates).toEqual(
        [[[-180, -90], [180, -90], [180, 90], [-180, 90], [-180, -90]]]
      );
    });

    it('invalid country coder feature identifier throws an error', () => {
      const location = 'fake';
      expect(() => loco.resolveLocation(location)).toThrow(/invalid location/i);
    });
  });

});
