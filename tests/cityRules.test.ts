import City from '@civ-clone/core-city/City';
import { CityRulesOptions, cityRules } from '../lib/cityRules';
import CostRule from '@civ-clone/core-city-growth/Rules/Cost';
import Effect from '@civ-clone/core-rule/Effect';
import { Food } from '@civ-clone/base-terrain-yield-food/Food';
import { Game } from '@civ-clone/core-game';
import Generator from '@civ-clone/core-world-generator/Generator';
import { Land } from '@civ-clone/base-unit-type-land/Land';
import Player from '@civ-clone/core-player/Player';
import PlayerWorld from '@civ-clone/core-player-world/PlayerWorld';
import { Production } from '@civ-clone/base-terrain-yield-production/Production';
import Removed from '@civ-clone/core-tile-improvement/Rules/Removed';
import Specialist from '@civ-clone/core-city/Specialist';
import Terrain from '@civ-clone/core-terrain/Terrain';
import TileImprovement from '@civ-clone/core-tile-improvement/TileImprovement';
import World from '@civ-clone/core-world/World';
import { expect } from 'chai';

class Plain extends Terrain {}
class Mine extends TileImprovement {}
class Road extends TileImprovement {}
class Idler extends Specialist {}
class Foot extends Land {}

const SIZE = 9;

const setUp = async (options: Partial<CityRulesOptions> = {}) => {
  class Flat extends Generator {
    constructor() {
      super(SIZE, SIZE);
    }

    generate(): Promise<Terrain[]> {
      return Promise.resolve(
        Array(SIZE * SIZE)
          .fill(0)
          .map(() => new Plain())
      );
    }
  }

  const game = new Game(),
    produced: number[] = [],
    told: string[] = [],
    rules = cityRules('test', game as any, {
      autoBuildable: () => true,
      isHuman: () => true,
      produce: (production) => {
        produced.push(production.value());
      },
      ...options,
    });

  game.rules.register(
    ...(Object.values(rules).flat() as any[]),
    new CostRule('test:cost', new Effect(() => 20)) as any,
    new Removed(
      'test:removed',
      new Effect((tile, improvement) =>
        game.tileImprovements.unregister(improvement)
      )
    )
  );
  game.availableSpecialists.register(Idler);

  const world = new World(new Flat(), game.rules, game.landMasses);

  await world.build();

  const [player, rival] = [0, 1].map(() => {
    const player = new Player(game.rules),
      known = new PlayerWorld(player, world);

    world.entries().forEach((tile) => known.register(tile));
    game.players.register(player);
    game.playerWorlds.register(known);

    return player;
  });

  [
    'city:created',
    'city:grow',
    'city:shrink',
    'city:captured',
    'city:destroyed',
    'city:lost',
    'city:food-storage-exhausted',
  ].forEach((name) => game.engine.on(name as any, () => told.push(name)));

  return {
    at: (x: number, y: number) => world.get(x, y),
    found: (x = 4, y = 4) =>
      new City(player, world.get(x, y), 'City', game.rules, game.workedTiles),
    game,
    player,
    produced,
    rival,
    rules,
    told,
  };
};

describe('cityRules', (): void => {
  it('should give every rule an id of its own, with the prefix it’s given', async (): Promise<void> => {
    const { rules } = await setUp({
        givenToTile: [[Road]],
        UnitSupportFood: class extends Food {
          unit() {
            return null;
          }
        } as any,
      }),
      ids = (Object.values(rules).flat() as { id(): string | null }[]).map(
        (rule) => rule.id()
      );

    expect(ids.filter((id) => !id?.startsWith('test:'))).to.eql([]);
    expect(new Set(ids).size).to.equal(ids.length);
  });

  it('should have a new city ready to grow and to build, with its citizen at work', async (): Promise<void> => {
    const { at, found, game, told } = await setUp({
      clearedByCity: (improvement) => improvement instanceof Mine,
      givenToTile: [[Road], [Mine, () => false]],
    });

    game.tileImprovements.register(new Mine(at(4, 4), game.rules));

    const city = found();

    expect(game.cities.getByTile(at(4, 4)) === city).to.equal(true);
    expect(game.cityGrowth.getByCity(city).size()).to.equal(1);
    expect(game.cityBuilds.getByCity(city).cleared()?.reason).to.equal(
      'created'
    );
    expect(game.workedTiles.getByCity(city)).lengthOf(2);
    expect(
      game.tileImprovements
        .getByTile(at(4, 4))
        .map(({ constructor }) => constructor.name)
    ).to.eql(['Road']);
    expect(told).to.eql(['city:created']);
  });

  it('should grow when its food is full, keep what it’s let, and wait if it can’t', async (): Promise<void> => {
    let full = true;
    const { found, game, told } = await setUp({
        cannotGrow: () => full,
        growsAgain: (cityGrowth) => cityGrowth.size() === 2,
        keptOnGrowth: () => [7, 'Granary'],
      }),
      growth = game.cityGrowth.getByCity(found()),
      eat = (value: number): void => {
        game.rules.process(
          ...([
            require('@civ-clone/core-city/Rules/ProcessYield').default,
            new Food(value),
            growth.city(),
            [],
          ] as unknown as [any, ...unknown[]])
        );
      };

    eat(25);
    expect([growth.size(), growth.progress().value()]).to.eql([1, 20]);
    full = false;
    eat(0);
    // Twice at once.
    expect([growth.size(), growth.progress().value()]).to.eql([3, 7]);
    expect(game.workedTiles.getByCity(growth.city())).lengthOf(4);
    expect(told.filter((name) => name === 'city:grow')).lengthOf(2);

    eat(-8);
    expect([growth.size(), growth.progress().value()]).to.eql([2, 0]);
    eat(-1);
    eat(-1);
    // The last never starves.
    expect(growth.size()).to.equal(1);
    expect(growth.city().destroyed()).to.equal(false);
    expect(game.workedTiles.getByCity(growth.city())).lengthOf(2);
  });

  it('should store nothing in disorder, but still go short', async (): Promise<void> => {
    const { found, game, produced } = await setUp({ inDisorder: () => true }),
      city = found(),
      growth = game.cityGrowth.getByCity(city),
      ProcessYield = require('@civ-clone/core-city/Rules/ProcessYield').default;

    growth.progress().set(5);
    game.rules.process(ProcessYield, new Food(3), city, []);
    expect(growth.progress().value()).to.equal(5);
    game.rules.process(ProcessYield, new Food(-3), city, []);
    expect(growth.progress().value()).to.equal(2);
    game.rules.process(ProcessYield, new Production(4), city, []);
    expect(produced).to.eql([4]);
  });

  it('should lose a citizen as it’s taken, and be gone with its last unless it’s let be', async (): Promise<void> => {
    const { found, game, rival, told } = await setUp({
        outlastsCapture: (city) => city.name() === 'City' && outlasts,
        shrinksWhenCaptured: (city, captor, cause) => cause !== 'revolt',
      }),
      city = found(),
      growth = game.cityGrowth.getByCity(city);
    let outlasts = true;

    growth.grow();
    growth.grow();
    city.capture(rival, 'revolt' as any);
    expect(growth.size()).to.equal(3);
    city.capture(game.players.entries()[0]);
    expect(growth.size()).to.equal(2);
    city.capture(rival);
    city.capture(game.players.entries()[0]);
    expect([growth.size(), city.destroyed()]).to.eql([1, false]);
    expect(game.cityBuilds.getByCity(city).cleared()?.reason).to.equal(
      'captured'
    );

    outlasts = false;
    city.capture(rival);
    expect(city.destroyed()).to.equal(true);
    expect(game.workedTiles.getByCity(city)).lengthOf(0);
    expect(told).to.include.members(['city:destroyed', 'city:lost']);
  });

  it('should work no tile somebody’s in the way on', async (): Promise<void> => {
    const { at, found, game, player, rival } = await setUp({
        inTheWay: (unit, other) => unit.player() !== other && hostile,
      }),
      city = found(),
      TurnStart = require('@civ-clone/core-player/Rules/TurnStart').default,
      worked = game.workedTiles
        .getByCity(city)
        .find((workedTile) => workedTile.tile() !== city.tile())!
        .tile();
    let hostile = false;

    game.units.register(new Foot(null, rival, worked, game.rules));
    game.rules.process(TurnStart, player);
    expect(game.workedTiles.getByTile(worked)?.city() === city).to.equal(true);

    hostile = true;
    game.rules.process(TurnStart, player);
    expect(game.workedTiles.getByTile(worked)).to.equal(null);
    expect(game.workedTiles.getByCity(city)).lengthOf(2);
    expect(at(4, 4) === city.tile()).to.equal(true);
  });
});
