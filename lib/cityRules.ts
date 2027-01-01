import { AutoBuildInclude } from '@civ-clone/base-city-auto-build/lib/autoBuild';
import {
  autoBuildAtTurnStart,
  autoBuildOnCancelled,
  autoBuildOnComplete,
} from '@civ-clone/base-city-auto-build/lib/autoBuildRules';
import {
  UnitYieldType,
  emitFoodStorageExhausted,
  emptyFoodStore,
  foodSupportedUnit,
  loseFoodSupportedUnit,
  shrinkFromFamine,
} from './famine';
import {
  addSpecialist,
  assignWorker,
  assignWorkers,
  ownCitizenCount,
  reassignWorkers,
  releaseCitizens,
  settleCitizens,
  workingCitizens,
} from './assignWorkers';
import { buildWithProduction, storeFood } from './processYield';
import {
  changeProductionActions,
  changeSpecialistActions,
  changeWorkedTileActions,
  chooseProductionActions,
  hasCity,
  hasCityToChangeProduction,
  hasCityToChooseProduction,
  hasSpecialist,
} from './playerActions';
import { clearCapturedBuild } from './captured';
import {
  emitBuildingCancelled,
  emitBuildingHeld,
  emitTileReleased,
  emitTileWorked,
} from './events';
import {
  enemyWorkedTile,
  releaseEnemyWorkedTile,
  releaseOccupiedWorkedTiles,
} from './occupiedTiles';
import { exhaustFood, hasFoodToGrow, isFoodExhausted } from './foodStorage';
import {
  isNotAnotherCity,
  isNotOccupiedByEnemy,
  isNotWorked,
} from './canBeWorked';
import { registerCityBuild, registerCityGrowth, workCityTile } from './created';
import PlayerAction from '@civ-clone/core-player/Rules/Action';
import Action from '@civ-clone/core-unit/Action';
import BuildingCancelled from '@civ-clone/core-city-build/Rules/BulidingCancelled';
import BuildingComplete from '@civ-clone/core-city-build/Rules/BulidingComplete';
import BuildingHeld from '@civ-clone/core-city-build/Rules/BuildingHeld';
import CanBeWorked from '@civ-clone/core-city/Rules/CanBeWorked';
import Captured from '@civ-clone/core-city/Rules/Captured';
import CitizensIdle from '../Rules/CitizensIdle';
import FreeSpecialists from '../Rules/FreeSpecialists';
import City from '@civ-clone/core-city/City';
import CityGrowth from '@civ-clone/core-city-growth/CityGrowth';
import CivilDisorder from '@civ-clone/core-city-happiness/Rules/CivilDisorder';
import CityBuild, {
  CityBuildClearedReason,
} from '@civ-clone/core-city-build/CityBuild';
import Created from '@civ-clone/core-city/Rules/Created';
import Criterion from '@civ-clone/core-rule/Criterion';
import Destroyed from '@civ-clone/core-city/Rules/Destroyed';
import Effect from '@civ-clone/core-rule/Effect';
import { Food } from '@civ-clone/base-terrain-yield-food/Food';
import FoodExhausted from '@civ-clone/core-city-growth/Rules/FoodExhausted';
import FoodStorage from '@civ-clone/core-city-growth/Rules/FoodStorage';
import { Game } from '@civ-clone/core-game';
import Grow from '@civ-clone/core-city-growth/Rules/Grow';
import { Land } from '@civ-clone/base-unit-type-land/Land';
import Lost from '@civ-clone/core-city/Rules/Lost';
import Low from '@civ-clone/core-rule/Priorities/Low';
import Moved from '@civ-clone/core-unit/Rules/Moved';
import Player from '@civ-clone/core-player/Player';
import Priority from '@civ-clone/core-rule/Priority';
import ProcessYield from '@civ-clone/core-city/Rules/ProcessYield';
import { Production } from '@civ-clone/base-terrain-yield-production/Production';
import Removed from '@civ-clone/core-tile-improvement/Rules/Removed';
import Renamed from '@civ-clone/core-city/Rules/Renamed';
import Shrink from '@civ-clone/core-city-growth/Rules/Shrink';
import Tile from '@civ-clone/core-world/Tile';
import TileImprovement from '@civ-clone/core-tile-improvement/TileImprovement';
import TileReassigned from '@civ-clone/core-city/Rules/TileReassigned';
import TileReleased from '@civ-clone/core-city/Rules/TileReleased';
import TileWorked from '@civ-clone/core-city/Rules/TileWorked';
import Tiles from '@civ-clone/core-city/Rules/Tiles';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import Unit from '@civ-clone/core-unit/Unit';
import UnitRegistry from '@civ-clone/core-unit/UnitRegistry';
import Unsupported from '@civ-clone/core-unit/Rules/Unsupported';
import Yield from '@civ-clone/core-yield/Yield';
import { claimName } from './claimName';
import { disbandUnsupported } from './unsupported';
import {
  fatCross,
  fatCrossRadius,
} from '@civ-clone/base-city-tiles-fat-cross/lib/fatCross';
import { isA } from '@civ-clone/core-unit/traits';
import { rings, ringsCount } from '@civ-clone/base-city-tiles-rings/lib/rings';

export type CityRulesGame = Pick<
  Game,
  | 'availableCityBuildItems'
  | 'availableSpecialists'
  | 'cities'
  | 'cityBuilds'
  | 'cityGrowth'
  | 'cityNames'
  | 'engine'
  | 'playerWorlds'
  | 'rules'
  | 'specialists'
  | 'tileImprovements'
  | 'units'
  | 'workedTiles'
>;

export interface CityRulesOptions {
  /** What a city on Auto may choose by itself. */
  autoBuildable: AutoBuildInclude;
  isHuman: (player: Player) => boolean;
  /** What's on a tile that a city takes the place of, and what goes with it when it's gone. */
  clearedByCity?: (improvement: TileImprovement) => boolean;
  clearedWithCity?: (improvement: TileImprovement) => boolean;
  /** What a city gives its own tile, and for which cities, if not all. */
  givenToTile?: [typeof TileImprovement, ((city: City) => boolean)?][];
  /** Whether `unit`, on a tile of `player`'s, keeps their cities from working it. By default anybody else's does. */
  inTheWay?: (unit: Unit, player: Player) => boolean;
  /** Whether a city just taken loses a citizen, and whether one that only has the one outlasts it. */
  shrinksWhenCaptured?: (city: City, captor: Player, cause: unknown) => boolean;
  outlastsCapture?: (city: City, captor: Player) => boolean;
  /** What a city that grows keeps of its food, and what keeps it. */
  keptOnGrowth?: (cityGrowth: CityGrowth) => [number, string] | null;
  /** Whether a city can't grow for now: it's kept full, so that it does as soon as it can. */
  cannotGrow?: (cityGrowth: CityGrowth) => boolean;
  /** Whether a city that has just grown does so again. */
  growsAgain?: (cityGrowth: CityGrowth) => boolean;
  /** How many citizens there are tiles for. Any beyond those are born specialists. */
  mostWorkers?: number;
  /** What units a city feeds, and what they cost it to build and keep, if they do. */
  UnitSupportFood?: UnitYieldType;
  /** What a turn's production does: `produceWithSupport` where a city pays for its units with it. */
  produce: (production: Production, city: City, yields: Yield[]) => void;
  /**
   * Whether a city is in disorder, when it stores no food, though what's short is still taken. Only of food: `produce`
   *  decides for production, and `produceWithSupport` asks the `CivilDisorder` rules, as this does by default.
   */
  inDisorder?: (city: City, yields: Yield[]) => boolean;
}

/** `produce` for a city whose units are supported by it, each a `UnitSupportProduction` yield. */
export const produceWithSupport =
  (
    UnitSupportProduction: UnitYieldType,
    { cityBuilds, rules }: Pick<Game, 'cityBuilds' | 'rules'>
  ): CityRulesOptions['produce'] =>
  (production, city, yields) =>
    buildWithProduction(
      production,
      city,
      yields,
      UnitSupportProduction,
      cityBuilds,
      rules
    );

/**
 * The rules of a city's life that any of the games has: it's founded, puts its citizens to work, grows, goes hungry,
 *  builds, is taken, and is gone. Each has the id `<prefix>:city/…`. What differs is in `options`, and what a game adds
 *  (what its buildings give, what it takes to grow) is for rules of its own.
 */
export const cityRules = (
  prefix: string,
  game: CityRulesGame,
  {
    autoBuildable,
    isHuman,
    clearedByCity = () => false,
    clearedWithCity = () => false,
    givenToTile = [],
    inTheWay = (unit, player) => unit.player() !== player,
    shrinksWhenCaptured = () => true,
    outlastsCapture = () => false,
    keptOnGrowth = () => null,
    cannotGrow = () => false,
    growsAgain = () => false,
    mostWorkers = 20,
    UnitSupportFood,
    produce,
    inDisorder = (city, yields) =>
      game.rules
        .process(CivilDisorder, city, yields)
        .some((result: boolean): boolean => result),
  }: CityRulesOptions
) => {
  const {
      availableCityBuildItems,
      availableSpecialists,
      cities,
      cityBuilds,
      cityGrowth: growths,
      cityNames,
      engine,
      playerWorlds,
      rules,
      specialists,
      tileImprovements,
      units,
      workedTiles,
    } = game,
    auto = { include: autoBuildable, prefix },
    id = (name: string): string => `${prefix}:${name}`,
    // Only those in the way of `player`'s cities.
    unitsInTheWay = (player: Player): UnitRegistry =>
      ({
        getByTile: (tile: Tile): Unit[] =>
          units.getByTile(tile).filter((unit) => inTheWay(unit, player)),
      } as UnitRegistry),
    clear = (
      city: City,
      cleared: (improvement: TileImprovement) => boolean
    ): void =>
      tileImprovements
        .getByTile(city.tile())
        .filter(cleared)
        // Through the `Removed` rules, so that the tile's yields are worked out again and whoever shows it is told.
        .forEach((improvement): void => {
          rules.process(Removed, city.tile(), improvement);
        }),
    working = (cityGrowth: CityGrowth): number =>
      workingCitizens(cityGrowth.city(), cityGrowth, rules),
    citizens = (city: City): number =>
      ownCitizenCount(city, workedTiles, specialists, rules),
    fedUnit = (cityGrowth: CityGrowth): Unit | null =>
      UnitSupportFood === undefined
        ? null
        : foodSupportedUnit(cityGrowth, UnitSupportFood),
    putToWork = (city: City): void => {
      assignWorkers(
        city,
        playerWorlds,
        growths,
        workedTiles,
        specialists,
        availableSpecialists,
        rules
      );
    },
    changesWithSize = (): boolean =>
      rules.get(CitizensIdle).length > 0 ||
      rules.get(FreeSpecialists).length > 0,
    settle = (cityGrowth: CityGrowth): void =>
      settleCitizens(
        cityGrowth.city(),
        playerWorlds,
        growths,
        workedTiles,
        specialists,
        availableSpecialists,
        rules
      ),
    release = (cityGrowth: CityGrowth): void => {
      releaseCitizens(
        cityGrowth.city(),
        cityGrowth,
        workedTiles,
        specialists,
        availableSpecialists,
        rules
      );
    };

  return {
    created: [
      new Created(
        id('city/created/clear-tile'),
        new Effect((city: City): void => clear(city, clearedByCity))
      ),
      ...givenToTile.map(
        ([Improvement, when = () => true]) =>
          new Created(
            id(`city/created/add-improvement/${Improvement.name}`),
            new Criterion((city: City): boolean =>
              tileImprovements
                .getByTile(city.tile())
                .every((improvement) => !(improvement instanceof Improvement))
            ),
            new Criterion(when),
            new Effect((city: City): void =>
              tileImprovements.register(new Improvement(city.tile(), rules))
            )
          )
      ),
      new Created(
        id('city/created/register-city-build'),
        new Effect((city: City): void => {
          registerCityBuild(city, cityBuilds, availableCityBuildItems, rules);
        })
      ),
      new Created(
        id('city/created/register-city-growth'),
        new Effect((city: City): void => {
          registerCityGrowth(city, growths, rules);
        })
      ),
      new Created(
        id('city/created/register'),
        new Effect((city: City): void => cities.register(city))
      ),
      new Created(
        id('city/created/emit'),
        new Effect((city: City): void => {
          engine.emit('city:created', city);
        })
      ),
      new Created(
        id('city/created/work-city-tile'),
        new Effect((city: City): void =>
          workCityTile(
            city,
            rules,
            playerWorlds,
            growths,
            workedTiles,
            specialists,
            availableSpecialists
          )
        )
      ),
    ],

    captured: [
      new Captured(
        id('city/captured/reset-build-progress'),
        new Effect((city: City): void =>
          cityBuilds.getByCity(city).progress().set(0)
        )
      ),
      new Captured(
        // Auto is the previous owner's standing order, not the city's.
        id('city/captured/stop-auto'),
        new Effect((city: City): void =>
          cityBuilds.getByCity(city).setAuto(false)
        )
      ),
      // A computer player chooses the city's build again. After `stop-auto`, so that nothing chooses for the city.
      new Captured(
        id('city/captured/clear-build'),
        new Criterion(
          (city: City, captor: Player): boolean => !isHuman(captor)
        ),
        new Effect((city: City): void =>
          clearCapturedBuild(cityBuilds.getByCity(city))
        )
      ),
      new Captured(
        // A person keeps what the city was building, at their own price, if they can build it at all.
        id('city/captured/keep-build'),
        new Criterion((city: City, captor: Player): boolean => isHuman(captor)),
        new Effect((city: City): void => {
          const cityBuild = cityBuilds.getByCity(city);

          if (cityBuild.building() === null) {
            cityBuild.setCleared('captured');

            return;
          }

          // The previous owner's queue goes, as it does when the build is cleared, and so does what its new owner can't
          //  build.
          cityBuild.clearQueue();
          cityBuild.revalidate();

          if (cityBuild.building() !== null) {
            cityBuild.reprice();
          }
        })
      ),
      new Captured(
        id('city/captured/shrink'),
        new Criterion(
          (
            city: City,
            captor: Player,
            player: Player,
            cause: unknown
          ): boolean => shrinksWhenCaptured(city, captor, cause)
        ),
        new Effect((city: City, captor: Player): void => {
          const growth = growths.getByCity(city);

          if (growth.size() > 1 || !outlastsCapture(city, captor)) {
            growth.shrink(Captured);
          }
        })
      ),
      // The food box is the new owner's. Checked here and not as a `Criterion`, which is evaluated before any `Effect`:
      //  the city may be gone by now.
      new Captured(
        id('city/captured/set-growth-cost'),
        new Effect((city: City): void => {
          if (!city.destroyed()) {
            growths.getByCity(city).setCost();
          }
        })
      ),
      new Captured(
        id('city/captured/emit'),
        // The cause goes with it, so that a listener can tell a conquest from a revolt.
        new Effect(
          (
            city: City,
            captor: Player,
            player: Player,
            cause: unknown
          ): void => {
            engine.emit('city:captured', city, captor, player, cause);
          }
        )
      ),
      new Captured(
        id('city/captured/reassign-workers'),
        new Effect((city: City): void => {
          // A city that's gone has released its tiles, and would hold any it was given now for good.
          if (!city.destroyed()) {
            reassignWorkers(
              city,
              playerWorlds,
              growths,
              workedTiles,
              specialists,
              availableSpecialists,
              rules
            );
          }
        })
      ),
    ],

    destroyed: [
      new Destroyed(
        id('city/destroyed/clear-tile'),
        new Effect((city: City): void => clear(city, clearedWithCity))
      ),
      new Destroyed(
        id('city/destroyed/emit'),
        new Effect((city: City, player: Player | null): void => {
          engine.emit('city:destroyed', city, player);
        })
      ),
      new Destroyed(
        id('city/destroyed/release-units'),
        // Its units outlast it.
        new Effect((city: City): void =>
          units
            .getByCity(city)
            .forEach((unit: Unit): void => unit.setCity(null!))
        )
      ),
      new Destroyed(
        id('city/destroyed/release-worked-tiles'),
        new Effect((city: City): void =>
          workedTiles
            .getByCity(city)
            .forEach((workedTile) => workedTiles.unregister(workedTile))
        )
      ),
      new Destroyed(
        id('city/destroyed/release-specialists'),
        new Effect((city: City): void =>
          specialists
            .getByCity(city)
            .forEach((specialist) => specialists.unregister(specialist))
        )
      ),
    ],

    // A player lost a city, taken or destroyed, told once as theirs: with the city, whose loss it is, who took or
    //  destroyed it (or `null`), and whether the city is gone.
    lost: [
      new Lost(
        id('city/lost/emit'),
        new Effect(
          (
            city: City,
            player: Player,
            by: Player | null,
            cause: unknown,
            destroyed: boolean
          ): void => {
            engine.emit('city:lost', city, player, by, destroyed);
          }
        )
      ),
      new Lost(
        id('city/lost/destroy-ships-and-aircraft'),
        new Low(),
        new Criterion(
          (
            city: City,
            player: Player,
            by: Player | null,
            cause: unknown,
            destroyed: boolean
          ): boolean => destroyed
        ),
        new Effect((city: City): void =>
          units
            .getByTile(city.tile())
            .filter((unit: Unit): boolean => !isA(unit, Land))
            // One may have gone with the city's last defender, or with what carried it.
            .forEach((unit: Unit): void => {
              if (!unit.destroyed()) {
                unit.destroy();
              }
            })
        )
      ),
    ],

    buildingCancelled: [
      // However it was dropped: told with the item and why, so a client can show the build as it is now.
      new BuildingCancelled(
        id('city/building-cancelled/emit'),
        new Effect(
          (
            cityBuild: CityBuild,
            item: Parameters<typeof emitBuildingCancelled>[1],
            reason: CityBuildClearedReason
          ): void => emitBuildingCancelled(cityBuild, item, reason, engine)
        )
      ),
      autoBuildOnCancelled({ ruleRegistry: rules }, auto),
    ],

    buildingComplete: [
      new BuildingComplete(
        id('city/building-complete/emit'),
        new Effect((cityBuild: CityBuild, built: any): void => {
          engine.emit('city:building-complete', cityBuild, built);
        })
      ),
      autoBuildOnComplete({ ruleRegistry: rules }, auto),
    ],

    buildingHeld: [
      // A build that's paid for and waiting: said each turn it waits, with the ids of the rules holding it.
      new BuildingHeld(
        id('city/building-held/emit'),
        new Effect(
          (
            cityBuild: CityBuild,
            item: Parameters<typeof emitBuildingHeld>[1],
            held: (string | null)[]
          ): void => emitBuildingHeld(cityBuild, item, held, engine)
        )
      ),
    ],

    canBeWorked: [
      new CanBeWorked(
        id('city/can-be-worked/not-already-worked'),
        new Effect((tile: Tile): boolean => isNotWorked(tile, workedTiles))
      ),
      new CanBeWorked(
        id('city/can-be-worked/not-occupied-by-enemy'),
        new Effect((tile: Tile, city: City): boolean =>
          isNotOccupiedByEnemy(tile, city, unitsInTheWay(city.player()))
        )
      ),
      new CanBeWorked(
        id('city/can-be-worked/not-another-city'),
        new Effect((tile: Tile, city: City): boolean =>
          isNotAnotherCity(tile, city, cities)
        )
      ),
    ],

    foodStorage: [
      new FoodStorage(
        id('city/food-storage/grow'),
        new Criterion(hasFoodToGrow),
        new Effect((cityGrowth: CityGrowth): void => {
          if (cannotGrow(cityGrowth)) {
            cityGrowth
              .progress()
              .set(cityGrowth.cost().value(), 'growth-limit');

            return;
          }

          cityGrowth.grow();

          if (growsAgain(cityGrowth) && !cannotGrow(cityGrowth)) {
            cityGrowth.grow();
          }
        })
      ),
      new FoodStorage(
        id('city/food-storage/exhausted'),
        new Criterion(isFoodExhausted),
        new Effect((cityGrowth: CityGrowth): void =>
          exhaustFood(cityGrowth, rules)
        )
      ),
    ],

    foodExhausted: [
      new FoodExhausted(
        id('city/food-exhausted/emit'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean =>
            cityGrowth.size() > 1 || fedUnit(cityGrowth) !== null
        ),
        new Effect((cityGrowth: CityGrowth): void =>
          emitFoodStorageExhausted(cityGrowth, fedUnit(cityGrowth), engine)
        )
      ),
      ...(UnitSupportFood === undefined
        ? []
        : [
            // One, in place of a citizen, whatever the city's size.
            new FoodExhausted(
              id('city/food-exhausted/lose-food-supported-unit'),
              new Criterion(
                (cityGrowth: CityGrowth): boolean =>
                  fedUnit(cityGrowth) !== null
              ),
              new Effect((cityGrowth: CityGrowth): void =>
                loseFoodSupportedUnit(cityGrowth, UnitSupportFood)
              )
            ),
          ]),
      new FoodExhausted(
        id('city/food-exhausted/shrink'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean =>
            // The last citizen never starves, so a city isn't lost to hunger.
            cityGrowth.size() > 1 && fedUnit(cityGrowth) === null
        ),
        new Effect((cityGrowth: CityGrowth): void =>
          shrinkFromFamine(cityGrowth)
        )
      ),
      // Either way.
      new FoodExhausted(
        id('city/food-exhausted/empty-food-store'),
        new Effect((cityGrowth: CityGrowth): void => emptyFoodStore(cityGrowth))
      ),
    ],

    grow: [
      new Grow(
        id('city/grow/empty-food-store'),
        new Effect((cityGrowth: CityGrowth): void => {
          const kept = keptOnGrowth(cityGrowth);

          cityGrowth.empty();

          if (kept !== null) {
            cityGrowth.progress().set(...kept);
          }
        })
      ),
      new Grow(
        id('city/grow/set-growth-cost'),
        new Effect((cityGrowth: CityGrowth): void => cityGrowth.setCost())
      ),
      new Grow(
        id('city/grow/assign-worker'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean =>
            cityGrowth.size() <= mostWorkers && !changesWithSize()
        ),
        new Criterion(
          (cityGrowth: CityGrowth): boolean =>
            citizens(cityGrowth.city()) < working(cityGrowth) + 1
        ),
        new Effect((cityGrowth: CityGrowth): void => {
          assignWorker(
            cityGrowth.city(),
            playerWorlds,
            growths,
            workedTiles,
            specialists,
            availableSpecialists,
            rules
          );
        })
      ),
      // A change in size can change how many are idle by more than the one citizen, and how many specialists are nobody
      //  of the city's own, so where any can be, everybody's seen to.
      new Grow(
        id('city/grow/settle-citizens'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean =>
            cityGrowth.size() > 0 && changesWithSize()
        ),
        new Effect(settle)
      ),
      new Grow(
        id('city/grow/born-entertainer'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean =>
            cityGrowth.size() > mostWorkers && !changesWithSize()
        ),
        new Criterion(
          (cityGrowth: CityGrowth): boolean =>
            citizens(cityGrowth.city()) < working(cityGrowth) + 1
        ),
        new Effect((cityGrowth: CityGrowth): void => {
          addSpecialist(
            cityGrowth.city(),
            specialists,
            availableSpecialists,
            rules
          );
        })
      ),
      new Grow(
        id('city/grow/reduce-workers'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean =>
            citizens(cityGrowth.city()) > working(cityGrowth) + 1
        ),
        new Effect(release)
      ),
      // Last, so a listener sees the city with its new citizen already at work, and is told why it grew.
      new Grow(
        id('city/grow/emit'),
        new Effect((cityGrowth: CityGrowth, cause: unknown): void => {
          engine.emit('city:grow', cityGrowth.city(), cause);
        })
      ),
    ],

    shrink: [
      new Shrink(
        id('city/shrink/set-growth-cost'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean => cityGrowth.size() > 0
        ),
        new Effect((cityGrowth: CityGrowth): void => cityGrowth.setCost())
      ),
      new Shrink(
        id('city/shrink/reduce-workers'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean => cityGrowth.size() > 0
        ),
        new Criterion(
          (cityGrowth: CityGrowth): boolean =>
            citizens(cityGrowth.city()) > working(cityGrowth) + 1
        ),
        new Effect(release)
      ),
      new Shrink(
        id('city/shrink/settle-citizens'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean =>
            cityGrowth.size() > 0 && changesWithSize()
        ),
        new Effect(settle)
      ),
      // With what caused it, so a listener can tell Settlers built from a battle lost.
      new Shrink(
        id('city/shrink/emit'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean => cityGrowth.size() > 0
        ),
        new Effect((cityGrowth: CityGrowth, cause: unknown): void => {
          engine.emit('city:shrink', cityGrowth.city(), cause);
        })
      ),
      new Shrink(
        id('city/shrink/destroy-empty-city'),
        new Criterion(
          (cityGrowth: CityGrowth): boolean => cityGrowth.size() <= 0
        ),
        new Effect((cityGrowth: CityGrowth): void =>
          cityGrowth.city().destroy()
        )
      ),
    ],

    processYield: [
      new ProcessYield(
        id('city/process-yield/food'),
        new Criterion(
          (cityYield: Yield): cityYield is Food => cityYield instanceof Food
        ),
        new Criterion(
          (cityYield: Yield, city: City, yields: Yield[]): boolean =>
            cityYield.value() < 0 || !inDisorder(city, yields)
        ),
        new Effect((cityYield: Food, city: City): void =>
          storeFood(cityYield, city, growths)
        )
      ),
      new ProcessYield(
        id('city/process-yield/production'),
        new Criterion(
          (cityYield: Yield): cityYield is Production =>
            cityYield instanceof Production
        ),
        new Effect(produce)
      ),
    ],

    renamed: [
      new Renamed(
        id('city/renamed/claim-name'),
        new Effect((city: City): void => claimName(city, cityNames))
      ),
    ],

    tiles: [
      // The tiles within 2.5 of it by the world's own distance: on a square grid, the 21-tile "fat cross". A hexagonal
      //  one has no such axes, and the city works the 2 rings round it.
      new Tiles(
        id('city/tiles/fat-cross'),
        new Effect((city: City) => {
          const tile = city.tile(),
            topology = tile.map().topology();

          return typeof topology.logicalDelta !== 'function' ||
            topology.logicalDelta(0, 0, 0, 0) !== null
            ? fatCross(tile, fatCrossRadius)
            : rings(tile, ringsCount);
        })
      ),
    ],

    tileReassigned: [
      new TileReassigned(
        id('city/tile-reassigned/assign-workers'),
        // A destroyed city can still be holding a tile (one founded on its site takes its centre back and processes
        //  this), but mustn't be given another.
        new Criterion((city: City): boolean => !city.destroyed()),
        new Effect(putToWork)
      ),
    ],

    tileReleased: [
      new TileReleased(
        id('city/tile-released/emit'),
        new Effect((city: City, tile: Tile): void =>
          emitTileReleased(city, tile, engine)
        )
      ),
    ],

    tileWorked: [
      new TileWorked(
        id('city/tile-worked/emit'),
        new Effect((city: City, tile: Tile): void =>
          emitTileWorked(city, tile, engine)
        )
      ),
    ],

    playerAction: [
      new PlayerAction(
        id('player/action/choose-production'),
        new Criterion((player: Player): boolean =>
          hasCityToChooseProduction(player, cities, cityBuilds)
        ),
        new Effect((player: Player) =>
          chooseProductionActions(player, cities, cityBuilds)
        )
      ),
      new PlayerAction(
        id('player/action/change-production'),
        new Criterion((player: Player): boolean =>
          hasCityToChangeProduction(player, cities, cityBuilds)
        ),
        new Effect((player: Player) =>
          changeProductionActions(player, cities, cityBuilds)
        )
      ),
      new PlayerAction(
        id('player/action/change-worked-tile'),
        new Criterion((player: Player): boolean => hasCity(player, cities)),
        new Effect((player: Player) => changeWorkedTileActions(player, cities))
      ),
      new PlayerAction(
        id('player/action/change-specialist'),
        new Criterion((player: Player): boolean =>
          hasSpecialist(player, cities, specialists)
        ),
        new Effect((player: Player) =>
          changeSpecialistActions(player, cities, specialists)
        )
      ),
    ],

    turnStart: [
      new TurnStart(
        id('player/turn-start/release-occupied-worked-tiles'),
        // Before the cities' yields are processed.
        new Priority(0), // X High
        new Effect((player: Player): void =>
          releaseOccupiedWorkedTiles(
            player,
            cities,
            unitsInTheWay(player),
            workedTiles,
            rules
          )
        )
      ),
      // A city on Auto that had nothing it would choose tries again each turn.
      autoBuildAtTurnStart(
        {
          cityBuildRegistry: cityBuilds,
          cityRegistry: cities,
          ruleRegistry: rules,
        },
        auto
      ),
    ],

    unitMoved: [
      new Moved(
        id('unit/moved/release-occupied-worked-tile'),
        // Whether or not the unit has moves left: one that stops here to fortify, sleep or wait is still in the way.
        new Criterion((unit: Unit, action: Action): boolean => {
          const worked = enemyWorkedTile(unit, action.to(), workedTiles);

          return worked !== null && inTheWay(unit, worked.city().player());
        }),
        // Looked up again as it's released: an earlier effect can move others onto the same tile (a ship's cargo moves
        //  with it), and their own `Moved` rules release it first.
        new Effect((unit: Unit, action: Action): void =>
          releaseEnemyWorkedTile(unit, action.to(), workedTiles, rules)
        )
      ),
    ],

    unitUnsupported: [
      new Unsupported(
        id('unit/unsupported/destroy'),
        new Effect((city: City, unit: Unit) => disbandUnsupported(city, unit))
      ),
    ],
  };
};

export default cityRules;
