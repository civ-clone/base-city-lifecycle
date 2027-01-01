import City from '@civ-clone/core-city/City';
import Rule from '@civ-clone/core-rule/Rule';
import Specialist from '@civ-clone/core-city/Specialist';
/**
 * The most specialists of a kind a city may have at once, as a Library has room for two Scientists in Civilization IV.
 *  The least that any rule whose criteria are met answers is the limit; with no rule for a kind, there's none. Whether it
 *  may have any at all is for `SpecialistAvailable`, though a limit of 0 comes to the same.
 *
 * `lib/assignWorkers` asks it whenever it makes a citizen a specialist or changes a specialist's kind. One of more than
 *  there's now room for becomes one of another kind, as one of a kind that's no longer available does, or stays
 *  as they are if every kind is full.
 */
export declare class SpecialistLimit extends Rule<
  [City, typeof Specialist],
  number
> {}
export default SpecialistLimit;
