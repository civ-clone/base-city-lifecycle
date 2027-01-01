"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SpecialistLimit = void 0;
const Rule_1 = require("@civ-clone/core-rule/Rule");
/**
 * The most specialists of a kind a city may have at once, as a Library has room for two Scientists in Civilization IV.
 *  The least that any rule whose criteria are met answers is the limit; with no rule for a kind, there's none. Whether it
 *  may have any at all is for `SpecialistAvailable`, though a limit of 0 comes to the same.
 *
 * `lib/assignWorkers` asks it whenever it makes a citizen a specialist or changes a specialist's kind. One of more than
 *  there's now room for becomes one of another kind, as one of a kind that's no longer available does, or stays
 *  as they are if every kind is full.
 */
class SpecialistLimit extends Rule_1.default {
}
exports.SpecialistLimit = SpecialistLimit;
exports.default = SpecialistLimit;
//# sourceMappingURL=SpecialistLimit.js.map