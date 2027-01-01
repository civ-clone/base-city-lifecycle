"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FreeSpecialists = void 0;
const Rule_1 = require("@civ-clone/core-rule/Rule");
/**
 * How many specialists a city has besides its own citizens, as the Statue of Liberty gives each of its builder's cities
 *  one in Civilization IV: of whichever kinds its player likes, that the city may have and has room for. What each rule
 *  whose criteria are met answers is added up, and is taken as none below 0. With no rule, every specialist is a citizen.
 *
 * `lib/assignWorkers` asks it whenever it places or releases a city's citizens: that many of its specialists leave
 *  nobody the fewer to work the land. It asks as each is placed, so an answer that takes some working out is better kept. When what the answer goes by changes, the ruleset calls `settleCitizens`.
 */
class FreeSpecialists extends Rule_1.default {
}
exports.FreeSpecialists = FreeSpecialists;
exports.default = FreeSpecialists;
//# sourceMappingURL=FreeSpecialists.js.map