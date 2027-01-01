"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cityRules = exports.produceWithSupport = void 0;
const autoBuildRules_1 = require("@civ-clone/base-city-auto-build/lib/autoBuildRules");
const famine_1 = require("./famine");
const assignWorkers_1 = require("./assignWorkers");
const processYield_1 = require("./processYield");
const playerActions_1 = require("./playerActions");
const captured_1 = require("./captured");
const events_1 = require("./events");
const occupiedTiles_1 = require("./occupiedTiles");
const foodStorage_1 = require("./foodStorage");
const canBeWorked_1 = require("./canBeWorked");
const created_1 = require("./created");
const Action_1 = require("@civ-clone/core-player/Rules/Action");
const BulidingCancelled_1 = require("@civ-clone/core-city-build/Rules/BulidingCancelled");
const BulidingComplete_1 = require("@civ-clone/core-city-build/Rules/BulidingComplete");
const BuildingHeld_1 = require("@civ-clone/core-city-build/Rules/BuildingHeld");
const CanBeWorked_1 = require("@civ-clone/core-city/Rules/CanBeWorked");
const Captured_1 = require("@civ-clone/core-city/Rules/Captured");
const CitizensIdle_1 = require("../Rules/CitizensIdle");
const FreeSpecialists_1 = require("../Rules/FreeSpecialists");
const CivilDisorder_1 = require("@civ-clone/core-city-happiness/Rules/CivilDisorder");
const Created_1 = require("@civ-clone/core-city/Rules/Created");
const Criterion_1 = require("@civ-clone/core-rule/Criterion");
const Destroyed_1 = require("@civ-clone/core-city/Rules/Destroyed");
const Effect_1 = require("@civ-clone/core-rule/Effect");
const Food_1 = require("@civ-clone/base-terrain-yield-food/Food");
const FoodExhausted_1 = require("@civ-clone/core-city-growth/Rules/FoodExhausted");
const FoodStorage_1 = require("@civ-clone/core-city-growth/Rules/FoodStorage");
const Grow_1 = require("@civ-clone/core-city-growth/Rules/Grow");
const Land_1 = require("@civ-clone/base-unit-type-land/Land");
const Lost_1 = require("@civ-clone/core-city/Rules/Lost");
const Low_1 = require("@civ-clone/core-rule/Priorities/Low");
const Moved_1 = require("@civ-clone/core-unit/Rules/Moved");
const Priority_1 = require("@civ-clone/core-rule/Priority");
const ProcessYield_1 = require("@civ-clone/core-city/Rules/ProcessYield");
const Production_1 = require("@civ-clone/base-terrain-yield-production/Production");
const Removed_1 = require("@civ-clone/core-tile-improvement/Rules/Removed");
const Renamed_1 = require("@civ-clone/core-city/Rules/Renamed");
const Shrink_1 = require("@civ-clone/core-city-growth/Rules/Shrink");
const TileReassigned_1 = require("@civ-clone/core-city/Rules/TileReassigned");
const TileReleased_1 = require("@civ-clone/core-city/Rules/TileReleased");
const TileWorked_1 = require("@civ-clone/core-city/Rules/TileWorked");
const Tiles_1 = require("@civ-clone/core-city/Rules/Tiles");
const TurnStart_1 = require("@civ-clone/core-player/Rules/TurnStart");
const Unsupported_1 = require("@civ-clone/core-unit/Rules/Unsupported");
const claimName_1 = require("./claimName");
const unsupported_1 = require("./unsupported");
const fatCross_1 = require("@civ-clone/base-city-tiles-fat-cross/lib/fatCross");
const traits_1 = require("@civ-clone/core-unit/traits");
const rings_1 = require("@civ-clone/base-city-tiles-rings/lib/rings");
/** `produce` for a city whose units are supported by it, each a `UnitSupportProduction` yield. */
const produceWithSupport = (UnitSupportProduction, { cityBuilds, rules }) => (production, city, yields) => (0, processYield_1.buildWithProduction)(production, city, yields, UnitSupportProduction, cityBuilds, rules);
exports.produceWithSupport = produceWithSupport;
/**
 * The rules of a city's life that any of the games has: it's founded, puts its citizens to work, grows, goes hungry,
 *  builds, is taken, and is gone. Each has the id `<prefix>:city/…`. What differs is in `options`, and what a game adds
 *  (what its buildings give, what it takes to grow) is for rules of its own.
 */
const cityRules = (prefix, game, { autoBuildable, isHuman, clearedByCity = () => false, clearedWithCity = () => false, givenToTile = [], inTheWay = (unit, player) => unit.player() !== player, shrinksWhenCaptured = () => true, outlastsCapture = () => false, keptOnGrowth = () => null, cannotGrow = () => false, growsAgain = () => false, mostWorkers = 20, UnitSupportFood, produce, inDisorder = (city, yields) => game.rules
    .process(CivilDisorder_1.default, city, yields)
    .some((result) => result), }) => {
    const { availableCityBuildItems, availableSpecialists, cities, cityBuilds, cityGrowth: growths, cityNames, engine, playerWorlds, rules, specialists, tileImprovements, units, workedTiles, } = game, auto = { include: autoBuildable, prefix }, id = (name) => `${prefix}:${name}`, 
    // Only those in the way of `player`'s cities.
    unitsInTheWay = (player) => ({
        getByTile: (tile) => units.getByTile(tile).filter((unit) => inTheWay(unit, player)),
    }), clear = (city, cleared) => tileImprovements
        .getByTile(city.tile())
        .filter(cleared)
        // Through the `Removed` rules, so that the tile's yields are worked out again and whoever shows it is told.
        .forEach((improvement) => {
        rules.process(Removed_1.default, city.tile(), improvement);
    }), working = (cityGrowth) => (0, assignWorkers_1.workingCitizens)(cityGrowth.city(), cityGrowth, rules), citizens = (city) => (0, assignWorkers_1.ownCitizenCount)(city, workedTiles, specialists, rules), fedUnit = (cityGrowth) => UnitSupportFood === undefined
        ? null
        : (0, famine_1.foodSupportedUnit)(cityGrowth, UnitSupportFood), putToWork = (city) => {
        (0, assignWorkers_1.assignWorkers)(city, playerWorlds, growths, workedTiles, specialists, availableSpecialists, rules);
    }, changesWithSize = () => rules.get(CitizensIdle_1.default).length > 0 ||
        rules.get(FreeSpecialists_1.default).length > 0, settle = (cityGrowth) => (0, assignWorkers_1.settleCitizens)(cityGrowth.city(), playerWorlds, growths, workedTiles, specialists, availableSpecialists, rules), release = (cityGrowth) => {
        (0, assignWorkers_1.releaseCitizens)(cityGrowth.city(), cityGrowth, workedTiles, specialists, availableSpecialists, rules);
    };
    return {
        created: [
            new Created_1.default(id('city/created/clear-tile'), new Effect_1.default((city) => clear(city, clearedByCity))),
            ...givenToTile.map(([Improvement, when = () => true]) => new Created_1.default(id(`city/created/add-improvement/${Improvement.name}`), new Criterion_1.default((city) => tileImprovements
                .getByTile(city.tile())
                .every((improvement) => !(improvement instanceof Improvement))), new Criterion_1.default(when), new Effect_1.default((city) => tileImprovements.register(new Improvement(city.tile(), rules))))),
            new Created_1.default(id('city/created/register-city-build'), new Effect_1.default((city) => {
                (0, created_1.registerCityBuild)(city, cityBuilds, availableCityBuildItems, rules);
            })),
            new Created_1.default(id('city/created/register-city-growth'), new Effect_1.default((city) => {
                (0, created_1.registerCityGrowth)(city, growths, rules);
            })),
            new Created_1.default(id('city/created/register'), new Effect_1.default((city) => cities.register(city))),
            new Created_1.default(id('city/created/emit'), new Effect_1.default((city) => {
                engine.emit('city:created', city);
            })),
            new Created_1.default(id('city/created/work-city-tile'), new Effect_1.default((city) => (0, created_1.workCityTile)(city, rules, playerWorlds, growths, workedTiles, specialists, availableSpecialists))),
        ],
        captured: [
            new Captured_1.default(id('city/captured/reset-build-progress'), new Effect_1.default((city) => cityBuilds.getByCity(city).progress().set(0))),
            new Captured_1.default(
            // Auto is the previous owner's standing order, not the city's.
            id('city/captured/stop-auto'), new Effect_1.default((city) => cityBuilds.getByCity(city).setAuto(false))),
            // A computer player chooses the city's build again. After `stop-auto`, so that nothing chooses for the city.
            new Captured_1.default(id('city/captured/clear-build'), new Criterion_1.default((city, captor) => !isHuman(captor)), new Effect_1.default((city) => (0, captured_1.clearCapturedBuild)(cityBuilds.getByCity(city)))),
            new Captured_1.default(
            // A person keeps what the city was building, at their own price, if they can build it at all.
            id('city/captured/keep-build'), new Criterion_1.default((city, captor) => isHuman(captor)), new Effect_1.default((city) => {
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
            })),
            new Captured_1.default(id('city/captured/shrink'), new Criterion_1.default((city, captor, player, cause) => shrinksWhenCaptured(city, captor, cause)), new Effect_1.default((city, captor) => {
                const growth = growths.getByCity(city);
                if (growth.size() > 1 || !outlastsCapture(city, captor)) {
                    growth.shrink(Captured_1.default);
                }
            })),
            // The food box is the new owner's. Checked here and not as a `Criterion`, which is evaluated before any `Effect`:
            //  the city may be gone by now.
            new Captured_1.default(id('city/captured/set-growth-cost'), new Effect_1.default((city) => {
                if (!city.destroyed()) {
                    growths.getByCity(city).setCost();
                }
            })),
            new Captured_1.default(id('city/captured/emit'), 
            // The cause goes with it, so that a listener can tell a conquest from a revolt.
            new Effect_1.default((city, captor, player, cause) => {
                engine.emit('city:captured', city, captor, player, cause);
            })),
            new Captured_1.default(id('city/captured/reassign-workers'), new Effect_1.default((city) => {
                // A city that's gone has released its tiles, and would hold any it was given now for good.
                if (!city.destroyed()) {
                    (0, assignWorkers_1.reassignWorkers)(city, playerWorlds, growths, workedTiles, specialists, availableSpecialists, rules);
                }
            })),
        ],
        destroyed: [
            new Destroyed_1.default(id('city/destroyed/clear-tile'), new Effect_1.default((city) => clear(city, clearedWithCity))),
            new Destroyed_1.default(id('city/destroyed/emit'), new Effect_1.default((city, player) => {
                engine.emit('city:destroyed', city, player);
            })),
            new Destroyed_1.default(id('city/destroyed/release-units'), 
            // Its units outlast it.
            new Effect_1.default((city) => units
                .getByCity(city)
                .forEach((unit) => unit.setCity(null)))),
            new Destroyed_1.default(id('city/destroyed/release-worked-tiles'), new Effect_1.default((city) => workedTiles
                .getByCity(city)
                .forEach((workedTile) => workedTiles.unregister(workedTile)))),
            new Destroyed_1.default(id('city/destroyed/release-specialists'), new Effect_1.default((city) => specialists
                .getByCity(city)
                .forEach((specialist) => specialists.unregister(specialist)))),
        ],
        // A player lost a city, taken or destroyed, told once as theirs: with the city, whose loss it is, who took or
        //  destroyed it (or `null`), and whether the city is gone.
        lost: [
            new Lost_1.default(id('city/lost/emit'), new Effect_1.default((city, player, by, cause, destroyed) => {
                engine.emit('city:lost', city, player, by, destroyed);
            })),
            new Lost_1.default(id('city/lost/destroy-ships-and-aircraft'), new Low_1.default(), new Criterion_1.default((city, player, by, cause, destroyed) => destroyed), new Effect_1.default((city) => units
                .getByTile(city.tile())
                .filter((unit) => !(0, traits_1.isA)(unit, Land_1.Land))
                // One may have gone with the city's last defender, or with what carried it.
                .forEach((unit) => {
                if (!unit.destroyed()) {
                    unit.destroy();
                }
            }))),
        ],
        buildingCancelled: [
            // However it was dropped: told with the item and why, so a client can show the build as it is now.
            new BulidingCancelled_1.default(id('city/building-cancelled/emit'), new Effect_1.default((cityBuild, item, reason) => (0, events_1.emitBuildingCancelled)(cityBuild, item, reason, engine))),
            (0, autoBuildRules_1.autoBuildOnCancelled)({ ruleRegistry: rules }, auto),
        ],
        buildingComplete: [
            new BulidingComplete_1.default(id('city/building-complete/emit'), new Effect_1.default((cityBuild, built) => {
                engine.emit('city:building-complete', cityBuild, built);
            })),
            (0, autoBuildRules_1.autoBuildOnComplete)({ ruleRegistry: rules }, auto),
        ],
        buildingHeld: [
            // A build that's paid for and waiting: said each turn it waits, with the ids of the rules holding it.
            new BuildingHeld_1.default(id('city/building-held/emit'), new Effect_1.default((cityBuild, item, held) => (0, events_1.emitBuildingHeld)(cityBuild, item, held, engine))),
        ],
        canBeWorked: [
            new CanBeWorked_1.default(id('city/can-be-worked/not-already-worked'), new Effect_1.default((tile) => (0, canBeWorked_1.isNotWorked)(tile, workedTiles))),
            new CanBeWorked_1.default(id('city/can-be-worked/not-occupied-by-enemy'), new Effect_1.default((tile, city) => (0, canBeWorked_1.isNotOccupiedByEnemy)(tile, city, unitsInTheWay(city.player())))),
            new CanBeWorked_1.default(id('city/can-be-worked/not-another-city'), new Effect_1.default((tile, city) => (0, canBeWorked_1.isNotAnotherCity)(tile, city, cities))),
        ],
        foodStorage: [
            new FoodStorage_1.default(id('city/food-storage/grow'), new Criterion_1.default(foodStorage_1.hasFoodToGrow), new Effect_1.default((cityGrowth) => {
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
            })),
            new FoodStorage_1.default(id('city/food-storage/exhausted'), new Criterion_1.default(foodStorage_1.isFoodExhausted), new Effect_1.default((cityGrowth) => (0, foodStorage_1.exhaustFood)(cityGrowth, rules))),
        ],
        foodExhausted: [
            new FoodExhausted_1.default(id('city/food-exhausted/emit'), new Criterion_1.default((cityGrowth) => cityGrowth.size() > 1 || fedUnit(cityGrowth) !== null), new Effect_1.default((cityGrowth) => (0, famine_1.emitFoodStorageExhausted)(cityGrowth, fedUnit(cityGrowth), engine))),
            ...(UnitSupportFood === undefined
                ? []
                : [
                    // One, in place of a citizen, whatever the city's size.
                    new FoodExhausted_1.default(id('city/food-exhausted/lose-food-supported-unit'), new Criterion_1.default((cityGrowth) => fedUnit(cityGrowth) !== null), new Effect_1.default((cityGrowth) => (0, famine_1.loseFoodSupportedUnit)(cityGrowth, UnitSupportFood))),
                ]),
            new FoodExhausted_1.default(id('city/food-exhausted/shrink'), new Criterion_1.default((cityGrowth) => 
            // The last citizen never starves, so a city isn't lost to hunger.
            cityGrowth.size() > 1 && fedUnit(cityGrowth) === null), new Effect_1.default((cityGrowth) => (0, famine_1.shrinkFromFamine)(cityGrowth))),
            // Either way.
            new FoodExhausted_1.default(id('city/food-exhausted/empty-food-store'), new Effect_1.default((cityGrowth) => (0, famine_1.emptyFoodStore)(cityGrowth))),
        ],
        grow: [
            new Grow_1.default(id('city/grow/empty-food-store'), new Effect_1.default((cityGrowth) => {
                const kept = keptOnGrowth(cityGrowth);
                cityGrowth.empty();
                if (kept !== null) {
                    cityGrowth.progress().set(...kept);
                }
            })),
            new Grow_1.default(id('city/grow/set-growth-cost'), new Effect_1.default((cityGrowth) => cityGrowth.setCost())),
            new Grow_1.default(id('city/grow/assign-worker'), new Criterion_1.default((cityGrowth) => cityGrowth.size() <= mostWorkers && !changesWithSize()), new Criterion_1.default((cityGrowth) => citizens(cityGrowth.city()) < working(cityGrowth) + 1), new Effect_1.default((cityGrowth) => {
                (0, assignWorkers_1.assignWorker)(cityGrowth.city(), playerWorlds, growths, workedTiles, specialists, availableSpecialists, rules);
            })),
            // A change in size can change how many are idle by more than the one citizen, and how many specialists are nobody
            //  of the city's own, so where any can be, everybody's seen to.
            new Grow_1.default(id('city/grow/settle-citizens'), new Criterion_1.default((cityGrowth) => cityGrowth.size() > 0 && changesWithSize()), new Effect_1.default(settle)),
            new Grow_1.default(id('city/grow/born-entertainer'), new Criterion_1.default((cityGrowth) => cityGrowth.size() > mostWorkers && !changesWithSize()), new Criterion_1.default((cityGrowth) => citizens(cityGrowth.city()) < working(cityGrowth) + 1), new Effect_1.default((cityGrowth) => {
                (0, assignWorkers_1.addSpecialist)(cityGrowth.city(), specialists, availableSpecialists, rules);
            })),
            new Grow_1.default(id('city/grow/reduce-workers'), new Criterion_1.default((cityGrowth) => citizens(cityGrowth.city()) > working(cityGrowth) + 1), new Effect_1.default(release)),
            // Last, so a listener sees the city with its new citizen already at work, and is told why it grew.
            new Grow_1.default(id('city/grow/emit'), new Effect_1.default((cityGrowth, cause) => {
                engine.emit('city:grow', cityGrowth.city(), cause);
            })),
        ],
        shrink: [
            new Shrink_1.default(id('city/shrink/set-growth-cost'), new Criterion_1.default((cityGrowth) => cityGrowth.size() > 0), new Effect_1.default((cityGrowth) => cityGrowth.setCost())),
            new Shrink_1.default(id('city/shrink/reduce-workers'), new Criterion_1.default((cityGrowth) => cityGrowth.size() > 0), new Criterion_1.default((cityGrowth) => citizens(cityGrowth.city()) > working(cityGrowth) + 1), new Effect_1.default(release)),
            new Shrink_1.default(id('city/shrink/settle-citizens'), new Criterion_1.default((cityGrowth) => cityGrowth.size() > 0 && changesWithSize()), new Effect_1.default(settle)),
            // With what caused it, so a listener can tell Settlers built from a battle lost.
            new Shrink_1.default(id('city/shrink/emit'), new Criterion_1.default((cityGrowth) => cityGrowth.size() > 0), new Effect_1.default((cityGrowth, cause) => {
                engine.emit('city:shrink', cityGrowth.city(), cause);
            })),
            new Shrink_1.default(id('city/shrink/destroy-empty-city'), new Criterion_1.default((cityGrowth) => cityGrowth.size() <= 0), new Effect_1.default((cityGrowth) => cityGrowth.city().destroy())),
        ],
        processYield: [
            new ProcessYield_1.default(id('city/process-yield/food'), new Criterion_1.default((cityYield) => cityYield instanceof Food_1.Food), new Criterion_1.default((cityYield, city, yields) => cityYield.value() < 0 || !inDisorder(city, yields)), new Effect_1.default((cityYield, city) => (0, processYield_1.storeFood)(cityYield, city, growths))),
            new ProcessYield_1.default(id('city/process-yield/production'), new Criterion_1.default((cityYield) => cityYield instanceof Production_1.Production), new Effect_1.default(produce)),
        ],
        renamed: [
            new Renamed_1.default(id('city/renamed/claim-name'), new Effect_1.default((city) => (0, claimName_1.claimName)(city, cityNames))),
        ],
        tiles: [
            // The tiles within 2.5 of it by the world's own distance: on a square grid, the 21-tile "fat cross". A hexagonal
            //  one has no such axes, and the city works the 2 rings round it.
            new Tiles_1.default(id('city/tiles/fat-cross'), new Effect_1.default((city) => {
                const tile = city.tile(), topology = tile.map().topology();
                return typeof topology.logicalDelta !== 'function' ||
                    topology.logicalDelta(0, 0, 0, 0) !== null
                    ? (0, fatCross_1.fatCross)(tile, fatCross_1.fatCrossRadius)
                    : (0, rings_1.rings)(tile, rings_1.ringsCount);
            })),
        ],
        tileReassigned: [
            new TileReassigned_1.default(id('city/tile-reassigned/assign-workers'), 
            // A destroyed city can still be holding a tile (one founded on its site takes its centre back and processes
            //  this), but mustn't be given another.
            new Criterion_1.default((city) => !city.destroyed()), new Effect_1.default(putToWork)),
        ],
        tileReleased: [
            new TileReleased_1.default(id('city/tile-released/emit'), new Effect_1.default((city, tile) => (0, events_1.emitTileReleased)(city, tile, engine))),
        ],
        tileWorked: [
            new TileWorked_1.default(id('city/tile-worked/emit'), new Effect_1.default((city, tile) => (0, events_1.emitTileWorked)(city, tile, engine))),
        ],
        playerAction: [
            new Action_1.default(id('player/action/choose-production'), new Criterion_1.default((player) => (0, playerActions_1.hasCityToChooseProduction)(player, cities, cityBuilds)), new Effect_1.default((player) => (0, playerActions_1.chooseProductionActions)(player, cities, cityBuilds))),
            new Action_1.default(id('player/action/change-production'), new Criterion_1.default((player) => (0, playerActions_1.hasCityToChangeProduction)(player, cities, cityBuilds)), new Effect_1.default((player) => (0, playerActions_1.changeProductionActions)(player, cities, cityBuilds))),
            new Action_1.default(id('player/action/change-worked-tile'), new Criterion_1.default((player) => (0, playerActions_1.hasCity)(player, cities)), new Effect_1.default((player) => (0, playerActions_1.changeWorkedTileActions)(player, cities))),
            new Action_1.default(id('player/action/change-specialist'), new Criterion_1.default((player) => (0, playerActions_1.hasSpecialist)(player, cities, specialists)), new Effect_1.default((player) => (0, playerActions_1.changeSpecialistActions)(player, cities, specialists))),
        ],
        turnStart: [
            new TurnStart_1.default(id('player/turn-start/release-occupied-worked-tiles'), 
            // Before the cities' yields are processed.
            new Priority_1.default(0), // X High
            new Effect_1.default((player) => (0, occupiedTiles_1.releaseOccupiedWorkedTiles)(player, cities, unitsInTheWay(player), workedTiles, rules))),
            // A city on Auto that had nothing it would choose tries again each turn.
            (0, autoBuildRules_1.autoBuildAtTurnStart)({
                cityBuildRegistry: cityBuilds,
                cityRegistry: cities,
                ruleRegistry: rules,
            }, auto),
        ],
        unitMoved: [
            new Moved_1.default(id('unit/moved/release-occupied-worked-tile'), 
            // Whether or not the unit has moves left: one that stops here to fortify, sleep or wait is still in the way.
            new Criterion_1.default((unit, action) => {
                const worked = (0, occupiedTiles_1.enemyWorkedTile)(unit, action.to(), workedTiles);
                return worked !== null && inTheWay(unit, worked.city().player());
            }), 
            // Looked up again as it's released: an earlier effect can move others onto the same tile (a ship's cargo moves
            //  with it), and their own `Moved` rules release it first.
            new Effect_1.default((unit, action) => (0, occupiedTiles_1.releaseEnemyWorkedTile)(unit, action.to(), workedTiles, rules))),
        ],
        unitUnsupported: [
            new Unsupported_1.default(id('unit/unsupported/destroy'), new Effect_1.default((city, unit) => (0, unsupported_1.disbandUnsupported)(city, unit))),
        ],
    };
};
exports.cityRules = cityRules;
exports.default = exports.cityRules;
//# sourceMappingURL=cityRules.js.map