import { AutoBuildInclude } from '@civ-clone/base-city-auto-build/lib/autoBuild';
import { UnitYieldType } from './famine';
import PlayerAction from '@civ-clone/core-player/Rules/Action';
import BuildingCancelled from '@civ-clone/core-city-build/Rules/BulidingCancelled';
import BuildingComplete from '@civ-clone/core-city-build/Rules/BulidingComplete';
import BuildingHeld from '@civ-clone/core-city-build/Rules/BuildingHeld';
import CanBeWorked from '@civ-clone/core-city/Rules/CanBeWorked';
import Captured from '@civ-clone/core-city/Rules/Captured';
import City from '@civ-clone/core-city/City';
import CityGrowth from '@civ-clone/core-city-growth/CityGrowth';
import Created from '@civ-clone/core-city/Rules/Created';
import Destroyed from '@civ-clone/core-city/Rules/Destroyed';
import FoodExhausted from '@civ-clone/core-city-growth/Rules/FoodExhausted';
import FoodStorage from '@civ-clone/core-city-growth/Rules/FoodStorage';
import { Game } from '@civ-clone/core-game';
import Grow from '@civ-clone/core-city-growth/Rules/Grow';
import Lost from '@civ-clone/core-city/Rules/Lost';
import Moved from '@civ-clone/core-unit/Rules/Moved';
import Player from '@civ-clone/core-player/Player';
import ProcessYield from '@civ-clone/core-city/Rules/ProcessYield';
import { Production } from '@civ-clone/base-terrain-yield-production/Production';
import Renamed from '@civ-clone/core-city/Rules/Renamed';
import Shrink from '@civ-clone/core-city-growth/Rules/Shrink';
import TileImprovement from '@civ-clone/core-tile-improvement/TileImprovement';
import TileReassigned from '@civ-clone/core-city/Rules/TileReassigned';
import TileReleased from '@civ-clone/core-city/Rules/TileReleased';
import TileWorked from '@civ-clone/core-city/Rules/TileWorked';
import Tiles from '@civ-clone/core-city/Rules/Tiles';
import TurnStart from '@civ-clone/core-player/Rules/TurnStart';
import Unit from '@civ-clone/core-unit/Unit';
import Unsupported from '@civ-clone/core-unit/Rules/Unsupported';
import Yield from '@civ-clone/core-yield/Yield';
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
export declare const produceWithSupport: (
  UnitSupportProduction: UnitYieldType,
  { cityBuilds, rules }: Pick<Game, 'cityBuilds' | 'rules'>
) => CityRulesOptions['produce'];
/**
 * The rules of a city's life that any of the games has: it's founded, puts its citizens to work, grows, goes hungry,
 *  builds, is taken, and is gone. Each has the id `<prefix>:city/…`. What differs is in `options`, and what a game adds
 *  (what its buildings give, what it takes to grow) is for rules of its own.
 */
export declare const cityRules: (
  prefix: string,
  game: CityRulesGame,
  {
    autoBuildable,
    isHuman,
    clearedByCity,
    clearedWithCity,
    givenToTile,
    inTheWay,
    shrinksWhenCaptured,
    outlastsCapture,
    keptOnGrowth,
    cannotGrow,
    growsAgain,
    mostWorkers,
    UnitSupportFood,
    produce,
    inDisorder,
  }: CityRulesOptions
) => {
  created: Created[];
  captured: Captured[];
  destroyed: Destroyed[];
  lost: Lost[];
  buildingCancelled: BuildingCancelled[];
  buildingComplete: BuildingComplete[];
  buildingHeld: BuildingHeld[];
  canBeWorked: CanBeWorked[];
  foodStorage: FoodStorage[];
  foodExhausted: FoodExhausted[];
  grow: Grow[];
  shrink: Shrink[];
  processYield: ProcessYield[];
  renamed: Renamed[];
  tiles: Tiles[];
  tileReassigned: TileReassigned[];
  tileReleased: TileReleased[];
  tileWorked: TileWorked[];
  playerAction: PlayerAction[];
  turnStart: TurnStart[];
  unitMoved: Moved[];
  unitUnsupported: Unsupported[];
};
export default cityRules;
