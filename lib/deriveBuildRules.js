"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deriveBuildRules = exports.cityHas = void 0;
const Build_1 = require("@civ-clone/core-city-build/Rules/Build");
const Requirement_1 = require("@civ-clone/core-requirement/Requirement");
const Advance_1 = require("@civ-clone/core-science/Advance");
const CityImprovement_1 = require("@civ-clone/core-city-improvement/CityImprovement");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const TerrainFeature_1 = require("@civ-clone/core-terrain-feature/TerrainFeature");
const isBarbarian_1 = require("@civ-clone/base-civilization-barbarian/isBarbarian");
const extendsType = (Type, target) => Object.prototype.isPrototypeOf.call(Type, target);
/**
 * Whether a city has `target`, whatever sort of thing it is: an advance its player knows; a building it has; or a
 *  resource it is `supplied` with, or, for an entry whose range is the tile, one lying within the tiles it can work.
 */
const cityHas = (game, supplied) => (city, target, range) => {
    if (extendsType(Advance_1.default, target)) {
        return game.playerResearch
            .getByPlayer(city.player())
            .completed(target);
    }
    if (extendsType(TerrainFeature_1.default, target)) {
        const Resource = target;
        return range === 'tile'
            ? city
                .tiles()
                .entries()
                .some((tile) => game.terrainFeatures
                .getByTerrain(tile.terrain())
                .some((feature) => feature instanceof Resource))
            : supplied(city, Resource);
    }
    if (extendsType(CityImprovement_1.default, target)) {
        return game.cityImprovements
            .getByCity(city)
            .some((improvement) => improvement instanceof target);
    }
    return false;
};
exports.cityHas = cityHas;
/**
 * What makes the rule each entry is played by, for units, buildings and Wonders alike: a city may build the entry's
 *  subject only while it has what the entry `requires`, and only until it has what the entry is `obsoletedBy`. Any other
 *  relation only describes, so makes none. A barbarian city has no advances to be asked for, unless it's in a game where
 *  barbarians learn as anybody does (`barbariansToo`).
 */
const deriveBuildRules = (has, { barbariansToo = false } = {}) => (entry) => {
    if (entry.relation !== 'requires' && entry.relation !== 'obsoletedBy') {
        return [];
    }
    const obsolete = entry.relation === 'obsoletedBy';
    return [
        new Build_1.Build(entry.id, entry.subject, new Criterion_1.default((city) => barbariansToo || !(0, isBarbarian_1.default)(city.player())), new Criterion_1.default((city, BuildItem) => BuildItem === entry.subject), new Effect_1.default((city) => new Criterion_1.default(() => (0, Requirement_1.met)(entry, (target) => has(city, target, entry.range)) !== obsolete))),
    ];
};
exports.deriveBuildRules = deriveBuildRules;
exports.default = exports.deriveBuildRules;
//# sourceMappingURL=deriveBuildRules.js.map