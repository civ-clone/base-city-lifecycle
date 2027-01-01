"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CitizensIdle = void 0;
const Rule_1 = require("@civ-clone/core-rule/Rule");
/**
 * How many of a city's citizens do nothing, as Civilization IV's angry ones don't: they work no tile and are no
 *  specialists, but are still counted in its size, and still eat. What each rule whose criteria are met answers is added
 *  up. With no rule, everybody works.
 *
 * `lib/assignWorkers` asks it whenever it places or releases a city's citizens. Nothing says when the answer changes, so
 *  a ruleset calls `settleCitizens` when what it goes by does.
 */
class CitizensIdle extends Rule_1.default {
}
exports.CitizensIdle = CitizensIdle;
exports.default = CitizensIdle;
//# sourceMappingURL=CitizensIdle.js.map