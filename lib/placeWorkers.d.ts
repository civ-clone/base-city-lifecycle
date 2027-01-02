import City from '@civ-clone/core-city/City';
import { Game } from '@civ-clone/core-game';
import Tile from '@civ-clone/core-world/Tile';
import Yield from '@civ-clone/core-yield/Yield';
/** What a tile gives a city: the food, and what all the rest it gives is worth. */
export interface TileWorth {
  food: number;
  worth: number;
}
/**
 * Puts those of `city`'s citizens who work the land where they do the most good: with at least `foodWanted` left over
 *  each turn, where its tiles have it, and beyond that where they make the most of everything else, as `judge` weighs
 *  what a tile gives. `foodLeft` is what the city has left over as they are now. As many go on working as did, and
 *  specialists and the city's own tile are left as they are. For a computer player's cities: citizens placed as they come
 *  (`assignWorkers`) are placed for food first.
 */
export declare const placeWorkers: (
  city: City,
  {
    foodLeft,
    foodWanted,
    judge,
  }: {
    foodLeft: number;
    foodWanted: number;
    judge: (yields: Yield[], tile: Tile) => TileWorth;
  },
  { playerWorlds, workedTiles }: Pick<Game, 'playerWorlds' | 'workedTiles'>
) => void;
export default placeWorkers;
