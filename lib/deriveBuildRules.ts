import { Build, IBuildCriterion } from '@civ-clone/core-city-build/Rules/Build';
import {
  Requirement,
  Target,
  met,
} from '@civ-clone/core-requirement/Requirement';
import Advance from '@civ-clone/core-science/Advance';
import City from '@civ-clone/core-city/City';
import CityImprovement from '@civ-clone/core-city-improvement/CityImprovement';
import Criterion from '@civ-clone/core-rule/Criterion';
import { Deriver } from '@civ-clone/core-requirement/RequirementRegistry';
import Effect from '@civ-clone/core-rule/Effect';
import { Game } from '@civ-clone/core-game';
import { IConstructor } from '@civ-clone/core-registry/Registry';
import TerrainFeature from '@civ-clone/core-terrain-feature/TerrainFeature';
import isBarbarian from '@civ-clone/base-civilization-barbarian/isBarbarian';

export type Has = (
  city: City,
  target: Target,
  range: Requirement['range']
) => boolean;

const extendsType = (Type: Function, target: Target): boolean =>
  Object.prototype.isPrototypeOf.call(Type, target);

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
export const cityHas =
  (game: HasGame, supplied: Supplied): Has =>
  (city, target, range): boolean => {
    if (extendsType(Advance, target)) {
      return game.playerResearch
        .getByPlayer(city.player())
        .completed(target as typeof Advance);
    }

    if (extendsType(TerrainFeature, target)) {
      const Resource = target as typeof TerrainFeature;

      return range === 'tile'
        ? city
            .tiles()
            .entries()
            .some((tile) =>
              game.terrainFeatures
                .getByTerrain(tile.terrain())
                .some((feature) => feature instanceof Resource)
            )
        : supplied(city, Resource);
    }

    if (extendsType(CityImprovement, target)) {
      return game.cityImprovements
        .getByCity(city)
        .some(
          (improvement) =>
            improvement instanceof (target as typeof CityImprovement)
        );
    }

    return false;
  };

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
export const deriveBuildRules =
  (has: Has, { barbariansToo = false }: BuildRulesOptions = {}): Deriver =>
  (entry: Requirement): Build[] => {
    if (entry.relation !== 'requires' && entry.relation !== 'obsoletedBy') {
      return [];
    }

    const obsolete = entry.relation === 'obsoletedBy';

    return [
      new Build(
        entry.id,
        entry.subject,
        new Criterion(
          (city: City): boolean => barbariansToo || !isBarbarian(city.player())
        ),
        new Criterion(
          (city: City, BuildItem: IConstructor): boolean =>
            BuildItem === entry.subject
        ),
        new Effect(
          (city: City): IBuildCriterion =>
            new Criterion(
              (): boolean =>
                met(entry, (target: Target): boolean =>
                  has(city, target, entry.range)
                ) !== obsolete
            )
        )
      ),
    ];
  };

export default deriveBuildRules;
