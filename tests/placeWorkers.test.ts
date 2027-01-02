import City from '@civ-clone/core-city/City';
import RuleRegistry from '@civ-clone/core-rule/RuleRegistry';
import Tile from '@civ-clone/core-world/Tile';
import WorkedTile from '@civ-clone/core-city/WorkedTile';
import WorkedTileRegistry from '@civ-clone/core-city/WorkedTileRegistry';
import { expect } from 'chai';
import placeWorkers from '../lib/placeWorkers';

/** What a tile is to the city: the food it gives, and what the rest is worth. */
interface Land {
  name: string;
  food: number;
  worth: number;
}

// A city whose citizens work the `working` of `land`, on a map its player knows all of but the `unseen`.
const found = (
  land: Land[],
  working: string[],
  unseen: string[] = [],
  taken: string[] = []
) => {
  const worked = new WorkedTileRegistry(new RuleRegistry()),
    player = {},
    centre = { name: 'centre', food: 2, worth: 99 },
    all = [centre, ...land] as unknown as (Tile & Land)[],
    city = {
      player: () => player,
      tile: () => centre,
      tileYieldRules: () => [],
      tileYields: () => [],
      tiles: () => ({ entries: () => [...all] }),
    } as unknown as City,
    workedTiles = Object.assign(worked, {
      tileCanBeWorkedBy: (tile: Tile) =>
        !taken.includes((tile as Tile & Land).name),
    });

  worked.register(
    ...all
      .filter((tile) => tile.name === 'centre' || working.includes(tile.name))
      .map((tile) => new WorkedTile(tile, city))
  );

  return (foodLeft: number, foodWanted: number): string[] => {
    placeWorkers(
      city,
      {
        foodLeft,
        foodWanted,
        judge: (yields, tile) => tile as Tile & Land,
      },
      {
        playerWorlds: {
          getByPlayer: () => ({
            includes: (tile: Land) => !unseen.includes(tile.name),
          }),
        },
        workedTiles,
      } as any
    );

    return worked
      .getByCity(city)
      .map((job) => (job.tile() as Tile & Land).name)
      .filter((name) => name !== 'centre')
      .sort();
  };
};

const farm = { name: 'farm', food: 3, worth: 1 },
  field = { name: 'field', food: 2, worth: 2 },
  mine = { name: 'mine', food: 0, worth: 6 },
  town = { name: 'town', food: 1, worth: 4 };

describe('placeWorkers', (): void => {
  it('should put citizens where they make the most, with enough food already', (): void => {
    expect(found([farm, field, mine, town], ['farm', 'field'])(5, 0)).to.eql([
      'mine',
      'town',
    ]);
  });

  it('should give up as little as it can for the food that is wanted', (): void => {
    // The best two leave 1 of the 5 that `farm` and `field` bring, 1 short of the 2 wanted: a `field` for the `town`
    //  costs 2 for it, and a `farm` for the `mine` would cost 5.
    expect(found([farm, field, mine, town], ['farm', 'field'])(5, 2)).to.eql([
      'field',
      'mine',
    ]);
  });

  it('should feed the city as best it can where there isn’t enough', (): void => {
    expect(found([farm, field, mine, town], ['mine', 'town'])(-4, 9)).to.eql([
      'farm',
      'field',
    ]);
  });

  it('should keep as many citizens at work, and leave well alone', (): void => {
    expect(found([farm, field, mine], [])(2, 0)).to.eql([]);
    expect(found([farm, mine], ['mine'])(0, 0)).to.eql(['mine']);
  });

  it('should send nobody to a tile its player doesn’t know', (): void => {
    expect(found([farm, mine], ['farm'], ['mine'])(3, 0)).to.eql(['farm']);
  });

  it('should send nobody to a tile somebody else has', (): void => {
    expect(found([farm, mine], ['farm'], [], ['mine'])(3, 0)).to.eql(['farm']);
  });
});
