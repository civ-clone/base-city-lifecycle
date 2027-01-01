import { cityHas, deriveBuildRules } from '../lib/deriveBuildRules';
import Advance from '@civ-clone/core-science/Advance';
import Barbarian from '@civ-clone/base-civilization-barbarian/Barbarian';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import { Requirement } from '@civ-clone/core-requirement/Requirement';
import TerrainFeature from '@civ-clone/core-terrain-feature/TerrainFeature';
import { expect } from 'chai';

class Masonry extends Advance {}
class Courthouse extends CityImprovement {}
// A kind of Courthouse.
class Ziggurat extends Courthouse {}
class Theatre extends CityImprovement {}
class Iron extends TerrainFeature {}
class Coal extends TerrainFeature {}

const setUp = ({
  advances = [] as (typeof Advance)[],
  buildings = [] as (typeof CityImprovement)[],
  near = [] as (typeof TerrainFeature)[],
  supplies = [] as (typeof TerrainFeature)[],
  civilization = class Roman {} as Function,
} = {}) => {
  const player = { civilization: () => Object.create(civilization.prototype) },
    city = {
      player: () => player,
      tiles: () => ({ entries: () => [{ terrain: () => 'here' }] }),
    } as any,
    has = cityHas(
      {
        cityImprovements: {
          getByCity: () =>
            buildings.map(({ prototype }) => Object.create(prototype)),
        },
        playerResearch: {
          getByPlayer: () => ({
            completed: (Known: typeof Advance) => advances.includes(Known),
          }),
        },
        terrainFeatures: {
          getByTerrain: () =>
            near.map(({ prototype }) => Object.create(prototype)),
        },
      } as any,
      (_, Resource) => supplies.includes(Resource)
    );

  return {
    city,
    has,
    allowed: (
      entry: Requirement,
      BuildItem: unknown = entry.subject,
      barbariansToo?: boolean
    ): boolean[] =>
      deriveBuildRules(has, { barbariansToo })(entry)
        .filter((rule: any) => rule.validate(city, BuildItem))
        .map((rule: any) => rule.process(city, BuildItem).validate()),
  };
};

const needs = (targets: any[], more = {}): Requirement =>
  new Requirement({
    id: 'test:needs',
    subject: Theatre,
    relation: 'requires',
    targets,
    ...more,
  } as any);

describe('cityHas', (): void => {
  it('should know what its player has learnt, and what’s built there or in its place', (): void => {
    const { city, has } = setUp({ advances: [Masonry], buildings: [Ziggurat] });

    expect(has(city, Masonry, 'player')).to.equal(true);
    expect(has(city, Courthouse, 'city')).to.equal(true);
    expect(has(city, Theatre, 'city')).to.equal(false);
  });

  it('should tell a resource it’s supplied with from one that lies near it', (): void => {
    const { city, has } = setUp({ near: [Coal], supplies: [Iron] });

    expect(has(city, Iron, 'city')).to.equal(true);
    expect(has(city, Coal, 'city')).to.equal(false);
    expect(has(city, Iron, 'tile')).to.equal(false);
    expect(has(city, Coal, 'tile')).to.equal(true);
  });
});

describe('deriveBuildRules', (): void => {
  it('should let a city build a thing once it has all it requires, or any of it', (): void => {
    const { allowed } = setUp({ advances: [Masonry] });

    expect(allowed(needs([Masonry]))).to.eql([true]);
    expect(allowed(needs([Masonry, Courthouse]))).to.eql([false]);
    expect(allowed(needs([Masonry, Courthouse], { mode: 'any' }))).to.eql([
      true,
    ]);
    expect(allowed(needs([Courthouse]), Courthouse)).to.eql([]);
  });

  it('should let it until what makes the thing obsolete', (): void => {
    const entry = needs([Masonry], { relation: 'obsoletedBy' });

    expect(setUp().allowed(entry)).to.eql([true]);
    expect(setUp({ advances: [Masonry] }).allowed(entry)).to.eql([false]);
  });

  it('should ask nothing of the barbarians, and make no rule of what only describes', (): void => {
    expect(setUp({ civilization: Barbarian }).allowed(needs([Masonry]))).to.eql(
      []
    );
    expect(
      deriveBuildRules(() => true)(needs([Masonry], { relation: 'grants' }))
    ).to.eql([]);
  });

  it('should ask as much of barbarians who learn', (): void => {
    const entry = needs([Masonry]),
      { allowed } = setUp({ civilization: Barbarian });

    expect(allowed(entry, Theatre, true)).to.eql([false]);
    expect(
      setUp({ advances: [Masonry], civilization: Barbarian }).allowed(
        entry,
        Theatre,
        true
      )
    ).to.eql([true]);
  });
});
