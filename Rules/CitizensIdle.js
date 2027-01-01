"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CitizensIdle = void 0;
const Rule_1 = require("@civ-clone/core-rule/Rule");
/**
 * How many of a city's citizens do nothing, as Civilization IV's angry ones don't: they work no tile and are no
 *  specialists, but are still counted in its size, and still eat. What each rule whose criteria are met answers is added
 *  up, and is taken as nobody below 0 and everybody beyond the city's size. With no rule, everybody works.
 *
 * `lib/assignWorkers` asks it whenever it places or releases a city's citizens. `cityRules`
 *  sees to everybody as a city grows or shrinks. When anything else the answer goes by changes, the ruleset calls
 *  `settleCitizens`.
 */
class CitizensIdle extends Rule_1.default {
}
exports.CitizensIdle = CitizensIdle;
exports.default = CitizensIdle;
//# sourceMappingURL=CitizensIdle.js.map