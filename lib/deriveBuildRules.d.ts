import { Requirement, Target } from '@civ-clone/core-requirement/Requirement';
import City from '@civ-clone/core-city/City';
import { Deriver } from '@civ-clone/core-requirement/RequirementRegistry';
import { Game } from '@civ-clone/core-game';
import TerrainFeature from '@civ-clone/core-terrain-feature/TerrainFeature';
export type Has = (
  city: City,
  target: Target,
  range: Requirement['range']
) => boolean;
export type HasGame = Pick<
  Game,
  'cityImprovements' | 'playerResearch' | 'terrainFeatures'
>;
/** Whether `city` is joined to a source of `Resource`, as the game has it. */
export type Supplied = (city: City, Resource: typeof TerrainFeature) => boolean;
/**
 * Whether a city has `target`, whatever sort of thing it is: an advance its player knows; a building it has; or a
 *  resource it is `supplied` with, or, for an entry whose range is the tile, one lying within the tiles it can work.
 */
export declare const cityHas: (game: HasGame, supplied: Supplied) => Has;
export interface BuildRulesOptions {
  /** Whether barbarians' cities are asked for what everybody else's are. They aren't, unless it's said. */
  barbariansToo?: boolean;
}
/**
 * What makes the rule each entry is played by, for units, buildings and Wonders alike: a city may build the entry's
 *  subject only while it has what the entry `requires`, and only until it has what the entry is `obsoletedBy`. Any other
 *  relation only describes, so makes none. A barbarian city has no advances to be asked for, unless it's in a game where
 *  barbarians learn as anybody does (`barbariansToo`).
 */
export declare const deriveBuildRules: (
  has: Has,
  { barbariansToo }?: BuildRulesOptions
) => Deriver;
export default deriveBuildRules;
