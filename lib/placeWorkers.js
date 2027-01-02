"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.placeWorkers = void 0;
const WorkedTile_1 = require("@civ-clone/core-city/WorkedTile");
/**
 * Puts those of `city`'s citizens who work the land where they do the most good: with at least `foodWanted` left over
 *  each turn, where its tiles have it, and beyond that where they make the most of everything else, as `judge` weighs
 *  what a tile gives. `foodLeft` is what the city has left over as they are now. As many go on working as did, and
 *  specialists and the city's own tile are left as they are. For a computer player's cities: citizens placed as they come
 *  (`assignWorkers`) are placed for food first.
 */
const placeWorkers = (city, { foodLeft, foodWanted, judge, }, { playerWorlds, workedTiles }) => {
    const now = workedTiles
        .getByCity(city)
        .filter((worked) => worked.tile() !== city.tile()), seen = playerWorlds.getByPlayer(city.player()), rules = city.tileYieldRules(), placeOf = (tile) => ({
        tile,
        ...judge(city.tileYields(tile, rules), tile),
    }), places = city
        .tiles()
        .entries()
        .filter((tile) => {
        var _a;
        return tile !== city.tile() &&
            (((_a = workedTiles.getByTile(tile)) === null || _a === void 0 ? void 0 : _a.city()) === city ||
                (workedTiles.tileCanBeWorkedBy(tile, city) && seen.includes(tile)));
    })
        .map(placeOf)
        .sort((a, b) => b.worth - a.worth || b.food - a.food), foods = new Map(places.map(({ food, tile }) => [tile, food])), foodOf = (tile) => { var _a; return (_a = foods.get(tile)) !== null && _a !== void 0 ? _a : placeOf(tile).food; }, working = places.slice(0, now.length), idle = places.slice(now.length);
    // What the food is short by, if they all worked the best of the rest.
    let short = foodWanted -
        foodLeft +
        now.reduce((total, worked) => total + foodOf(worked.tile()), 0) -
        working.reduce((total, { food }) => total + food, 0);
    // One at a time, whichever change costs the least for the food it brings.
    while (short > 0) {
        let best = null;
        working.forEach((from, index) => idle.forEach((to, other) => {
            const food = Math.min(to.food - from.food, short), cost = (from.worth - to.worth) / food;
            if (food > 0 && (best === null || cost < best[3])) {
                best = [index, other, to.food - from.food, cost];
            }
        }));
        if (best === null) {
            break;
        }
        const [index, other, food] = best;
        [working[index], idle[other]] = [idle[other], working[index]];
        short -= food;
    }
    const chosen = new Set(working.map(({ tile }) => tile)), leaves = now.filter((worked) => !chosen.has(worked.tile())), kept = new Set(now.map((worked) => worked.tile()));
    if (leaves.length === 0) {
        return;
    }
    workedTiles.unregister(...leaves);
    workedTiles.register(...[...chosen]
        .filter((tile) => !kept.has(tile))
        .map((tile) => new WorkedTile_1.default(tile, city)));
};
exports.placeWorkers = placeWorkers;
exports.default = exports.placeWorkers;
//# sourceMappingURL=placeWorkers.js.map