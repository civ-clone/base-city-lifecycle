import City from '@civ-clone/core-city/City';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import CityYield from '@civ-clone/core-city/Rules/Yield';
import CanBeWorked from '@civ-clone/core-city/Rules/CanBeWorked';
import Criterion from '@civ-clone/core-rule/Criterion';
import Moved from '@civ-clone/core-unit/Rules/Moved';
import ProcessYield from '@civ-clone/core-city/Rules/ProcessYield';
import CitizensIdle from '../Rules/CitizensIdle';
import FreeSpecialists from '../Rules/FreeSpecialists';
import SpecialistAvailable from '../Rules/SpecialistAvailable';
import TileReassigned from '@civ-clone/core-city/Rules/TileReassigned';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import Unit from '@civ-clone/core-unit/Unit';
import UnitDestroyed from '@civ-clone/core-unit/Rules/Destroyed';
import { CityRulesOptions, cityRules } from '../lib/cityRules';
import Build from '@civ-clone/core-city-build/Rules/Build';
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
import { TopologyId } from '@civ-clone/core-world/Topology';
import World from '@civ-clone/core-world/World';
import { expect } from 'chai';

class Plain extends Terrain {}
class Mine extends TileImprovement {}
class Road extends TileImprovement {}
class Idler extends Specialist {}
class Foot extends Land {}
class Ship extends Unit {}
class Shrine extends CityImprovement {}

class FedUnit extends Food {
  private fed: Unit;

  constructor(fed: Unit) {
    super(-1);

    this.fed = fed;
  }

  unit(): Unit {
    return this.fed;
  }
}

const SIZE = 10;

const setUp = async (
  options: Partial<CityRulesOptions> = {},
  topologyId?: TopologyId
) => {
  class Flat extends Generator {
    constructor() {
      super(SIZE, SIZE, topologyId === undefined ? {} : { topologyId });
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
    toldOf: { [name: string]: unknown[][] } = {},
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
    new UnitDestroyed(
      'test:unit-destroyed',
      new Effect((unit) => unit.setDestroyed())
    ),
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
  ].forEach((name) =>
    game.engine.on(name as any, (...args: unknown[]) => {
      told.push(name);
      (toldOf[name] ??= []).push(args);
    })
  );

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
    toldOf,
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
        game.rules.process(ProcessYield, new Food(value), growth.city(), []);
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
      growth = game.cityGrowth.getByCity(city);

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

  it('should run its rules in the order, and at the priorities, that each needs', async (): Promise<void> => {
    const { rules } = await setUp({ UnitSupportFood: FedUnit as any }),
      // Those that aren't at the usual priority.
      special = (Object.values(rules).flat() as any[])
        .filter((rule) => rule.priority().value() !== 2000)
        .map((rule) => [rule.id(), rule.priority().value()]);

    expect(special).to.eql([
      ['test:city/lost/destroy-ships-and-aircraft', 3000],
      ['test:player/turn-start/release-occupied-worked-tiles', 0],
    ]);
    expect(rules.captured.map((rule) => rule.id()!.split('/').pop())).to.eql([
      'reset-build-progress',
      'stop-auto',
      'clear-build',
      'keep-build',
      'shrink',
      'set-growth-cost',
      'emit',
      'reassign-workers',
    ]);
  });

  it('should have a city that’s taken build what its new owner would, or can', async (): Promise<void> => {
    let human = true,
      allowed = true;
    const { found, game, rival, toldOf } = await setUp({
      isHuman: () => human,
      shrinksWhenCaptured: () => false,
    });

    game.availableCityBuildItems.register(Shrine as any, Foot as any);
    game.rules.register(
      new Build(
        'test:allowed',
        Shrine as any,
        new Effect(() => new Criterion(() => allowed))
      ) as any
    );

    const city = found(),
      build = game.cityBuilds.getByCity(city),
      [player] = game.players.entries(),
      start = (): void => {
        build.build(Shrine as any);
        build.progress().set(9);
        build.setAuto(true);
      };

    start();
    city.capture(rival, 'conquest' as any);
    expect(build.building()?.item() === (Shrine as any)).to.equal(true);
    expect([build.progress().value(), build.auto()]).to.eql([0, false]);
    expect(toldOf['city:captured'][0][1] === rival).to.equal(true);
    expect(toldOf['city:captured'][0][3]).to.equal('conquest');

    // What they can't build goes...
    start();
    allowed = false;
    city.capture(player);
    expect(build.building()).to.equal(null);

    // ...and a computer player chooses for itself.
    allowed = true;
    start();
    human = false;
    city.capture(rival);
    expect(build.building()).to.equal(null);
    expect(build.cleared()?.reason).to.equal('captured');
  });

  it('should lose the ships in a city that’s destroyed, but not those on foot', async (): Promise<void> => {
    const { at, found, game, player, rival, toldOf } = await setUp({
        clearedWithCity: (improvement) => improvement instanceof Mine,
        outlastsCapture: () => outlasts,
      }),
      city = found(),
      foot = new Foot(city, player, city.tile(), game.rules),
      ship = new Ship(city, player, city.tile(), game.rules);
    let outlasts = true;

    game.units.register(foot, ship);
    game.tileImprovements.register(new Mine(at(4, 4), game.rules));
    game.specialists.register(new Idler(city));
    city.capture(rival);
    expect([foot.destroyed(), ship.destroyed()]).to.eql([false, false]);
    expect(toldOf['city:lost'][0].slice(-1)).to.eql([false]);

    outlasts = false;
    city.capture(player);
    expect([foot.destroyed(), ship.destroyed()]).to.eql([false, true]);
    expect(foot.city()).to.equal(null);
    expect(game.specialists.getByCity(city)).lengthOf(0);
    expect(game.tileImprovements.getByTile(at(4, 4))).lengthOf(0);

    const [lost, whose, by, gone] = toldOf['city:lost'][1];

    expect([lost === city, whose === rival, by === player, gone]).to.eql([
      true,
      true,
      true,
      true,
    ]);
  });

  it('should lose a unit it feeds, rather than a citizen, when it goes hungry', async (): Promise<void> => {
    const { found, game, player } = await setUp({
        UnitSupportFood: FedUnit as any,
      }),
      city = found(),
      growth = game.cityGrowth.getByCity(city),
      foot = new Foot(city, player, city.tile(), game.rules);

    growth.grow();
    game.rules.register(
      new CityYield(
        'test:fed',
        new Criterion(() => !foot.destroyed()),
        new Effect(() => new FedUnit(foot))
      ) as any
    );
    game.rules.process(ProcessYield, new Food(-1), city, []);
    expect([growth.size(), foot.destroyed()]).to.eql([2, true]);
    game.rules.process(ProcessYield, new Food(-1), city, []);
    expect(growth.size()).to.equal(1);
  });

  it('should read what’s kept before it’s gone, and grow again only if it still can', async (): Promise<void> => {
    const { found, game, toldOf } = await setUp({
        cannotGrow: (cityGrowth) => cityGrowth.size() === 2,
        growsAgain: () => true,
        keptOnGrowth: (cityGrowth) => [
          cityGrowth.progress().value() / 2,
          'Half',
        ],
        mostWorkers: 2,
      }),
      city = found(),
      growth = game.cityGrowth.getByCity(city);

    game.rules.process(ProcessYield, new Food(24), city, []);
    expect([growth.size(), growth.progress().value()]).to.eql([2, 12]);
    growth.grow('hut' as any);
    // No tiles for any more, so they're born specialists.
    expect(game.workedTiles.getByCity(city)).lengthOf(3);
    expect(game.specialists.getByCity(city)).lengthOf(1);
    expect(toldOf['city:grow'][1][1]).to.equal('hut');
  });

  it('should turn a specialist the city may no longer have into one this game has', async (): Promise<void> => {
    class Grand extends Specialist {}

    const { found, game } = await setUp(),
      city = found(),
      growth = game.cityGrowth.getByCity(city);

    game.availableSpecialists.register(Grand);
    game.rules.register(
      new SpecialistAvailable(
        'test:grand',
        new Criterion((_, SpecialistType) => SpecialistType === Grand),
        new Effect(() => growth.size() > 2)
      ) as any
    );
    growth.grow();
    growth.grow();
    game.workedTiles
      .getByCity(city)
      .filter((workedTile) => workedTile.tile() !== city.tile())
      .slice(1)
      .forEach((workedTile) => game.workedTiles.unregister(workedTile));
    game.specialists.register(new Grand(city), new Grand(city));
    growth.shrink();
    expect(
      game.specialists.getByCity(city).map(({ constructor }) => constructor)
    ).to.eql([Idler]);
  });

  it('should give no job to a citizen who won’t work', async (): Promise<void> => {
    let idle = 1;

    const { found, game } = await setUp(),
      city = found(),
      growth = game.cityGrowth.getByCity(city),
      placed = (): number[] => [
        game.workedTiles.getByCity(city).length - 1,
        game.specialists.getByCity(city).length,
      ];

    expect(placed()).to.eql([1, 0]);
    game.rules.register(new CitizensIdle(new Effect(() => idle)) as any);
    growth.grow();
    expect(placed()).to.eql([1, 0]);
    // Growing can set off others.
    idle = 3;
    growth.grow();
    expect(placed()).to.eql([0, 0]);
    // Everybody's willing again with a citizen fewer, and all three have work.
    idle = 0;
    growth.shrink();
    expect(growth.size()).to.equal(2);
    expect(placed()).to.eql([2, 0]);

    idle = 1;
    growth.grow();
    idle = 0;
    growth.grow();
    expect(placed()).to.eql([4, 0]);
  });

  it('should let those go who won’t work for a city’s captor, specialists first', async (): Promise<void> => {
    const { found, game, rival } = await setUp({
        shrinksWhenCaptured: () => false,
      }),
      city = found(),
      growth = game.cityGrowth.getByCity(city);

    growth.grow();
    growth.grow();
    growth.grow();
    game.workedTiles
      .getByCity(city)
      .filter((workedTile) => workedTile.tile() !== city.tile())
      .slice(1)
      .forEach((workedTile) => {
        game.workedTiles.unregister(workedTile);
        game.specialists.register(new Idler(city));
      });
    game.rules.register(
      new CitizensIdle(
        new Effect((asked) => (asked.player() === rival ? 3 : 0))
      ) as any
    );
    city.capture(rival);
    expect(game.workedTiles.getByCity(city)).lengthOf(2);
    expect(game.specialists.getByCity(city)).lengthOf(0);
  });

  it('should have a city’s captor work the land with those who are no longer free', async (): Promise<void> => {
    const { found, game, player, rival } = await setUp({
        shrinksWhenCaptured: () => false,
      }),
      city = found(),
      growth = game.cityGrowth.getByCity(city),
      placed = (): number[] => [
        game.workedTiles.getByCity(city).length - 1,
        game.specialists.getByCity(city).length,
      ];

    game.rules.register(
      new FreeSpecialists(
        new Effect((asked) => (asked.player() === player ? 2 : 0))
      ) as any
    );
    growth.grow();
    growth.grow();
    expect(placed()).to.eql([3, 2]);
    city.capture(rival);
    expect(placed()).to.eql([3, 0]);
  });

  it('should have those free with a bigger city, whoever’s idle in it', async (): Promise<void> => {
    const { found, game } = await setUp(),
      city = found(),
      growth = game.cityGrowth.getByCity(city);

    game.rules.register(
      new CitizensIdle(new Effect(() => growth.size() - 1)) as any,
      new FreeSpecialists(new Effect(() => growth.size() - 1)) as any
    );
    growth.grow();
    expect([
      game.workedTiles.getByCity(city).length - 1,
      game.specialists.getByCity(city).length,
    ]).to.eql([1, 1]);
  });

  it('should take a tile from a city as somebody in the way moves onto it', async (): Promise<void> => {
    let hostile = false;
    const { at, found, game, player, rival } = await setUp({
        inTheWay: (unit, other) => unit.player() !== other && hostile,
      }),
      city = found(),
      worked = game.workedTiles
        .getByCity(city)
        .find((workedTile) => workedTile.tile() !== city.tile())!
        .tile(),
      foot = new Foot(null, rival, worked, game.rules),
      action = { to: () => worked },
      works = (): boolean =>
        game.workedTiles.getByTile(worked)?.city() === city,
      canWork = (): boolean =>
        game.rules
          .process(CanBeWorked, worked, city)
          .every((result: boolean): boolean => result);

    game.units.register(foot);
    game.rules.process(Moved, foot, action as any);
    expect(works()).to.equal(true);
    hostile = true;
    game.rules.process(Moved, foot, action as any);
    expect(works()).to.equal(false);
    expect(canWork()).to.equal(false);
    hostile = false;
    expect(canWork()).to.equal(true);
    // Nor another city's own tile.
    game.cities.register(
      Object.assign(Object.create(City.prototype), { tile: () => worked })
    );
    expect(canWork()).to.equal(false);
    expect(player === city.player()).to.equal(true);
  });

  it('should give a city that’s gone no tile', async (): Promise<void> => {
    const { found, game } = await setUp(),
      city = found();

    city.destroy();
    game.rules.process(TileReassigned, city, city.tile());
    expect(game.workedTiles.getByCity(city)).lengthOf(0);
  });

  it('should have a city work the tiles near it, whatever shape they are', async (): Promise<void> => {
    expect((await setUp()).found().tiles().entries()).lengthOf(21);
    expect((await setUp({}, 'hex-odd-r')).found().tiles().entries()).lengthOf(
      19
    );
  });

  it('should claim the name a city is given', async (): Promise<void> => {
    const { found, game } = await setUp(),
      city = found();

    city.setName('Town');
    expect(game.cityNames.taken().map((name) => name.name())).to.include(
      'Town'
    );
  });
});
